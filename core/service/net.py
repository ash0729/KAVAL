"""The only way out of KAVAL. A site check on a real address goes through this small gate on this computer.
The gate looks a name up once, refuses anything that is not a public address, and keeps a list of who was contacted."""
import asyncio,hashlib,http.client,ipaddress,json,os,re,socket,ssl,time,urllib.error,urllib.request,zlib
from datetime import datetime,timezone
from urllib.parse import urlsplit
PORTS={80,443,8000,8080,8443,8888};MOST=60_000_000;LINES=400
class Refused(OSError): pass
def public(host,port):
    """Every address behind the name must be on the public internet, or none is used. Returns IPv4 first."""
    try: found={i[4][0] for i in socket.getaddrinfo(host,port,type=socket.SOCK_STREAM)}
    except (OSError,UnicodeError): return []
    ips=[ipaddress.ip_address(a.split('%')[0]) for a in found]
    if any(not i.is_global or i.is_multicast or getattr(i,'ipv4_mapped',None) or getattr(i,'sixtofour',None) for i in ips): raise Refused('private')
    return [str(i) for i in sorted(ips,key=lambda i:(i.version,int(i)))]
class Gate:
    """A small proxy for the test browser. It lives only as long as one check."""
    def __init__(self,lookup=public): self.lookup=lookup;self.hosts={};self.refused=set();self.used=0;self.open=0;self.kept={}
    async def __aenter__(self): self.server=await asyncio.start_server(self._serve,'127.0.0.1',0,limit=65536);self.port=self.server.sockets[0].getsockname()[1];return self
    async def __aexit__(self,*_): self.server.close()
    async def _where(self,host,port):
        if port not in PORTS: raise Refused('port')
        if (host,port) not in self.kept: self.kept[host,port]=await asyncio.to_thread(self.lookup,host,port)
        if not self.kept[host,port]: raise Refused('no such name')
        return self.kept[host,port]
    async def _serve(self,r,w):
        host='';self.open+=1
        try:
            if self.open>LINES or self.used>MOST: raise Refused('too much')
            head=await asyncio.wait_for(r.readuntil(b'\r\n\r\n'),15);first,_,rest=head.partition(b'\r\n');method,target,_=first.decode('latin1').split(' ',2);tunnel=method=='CONNECT'
            u=urlsplit(('//' if tunnel else '')+target);host=(u.hostname or '').lower();port=u.port or 80;ips=await self._where(host,port)
            for ip in ips[:3]:
                try: rr,ww=await asyncio.wait_for(asyncio.open_connection(ip,port,limit=65536),8);break
                except (OSError,asyncio.TimeoutError): continue
            else: raise Refused('no answer')
            seen=self.hosts.setdefault(host,{'host':host,'ip':ip,'bytes':0})
            if tunnel: w.write(b'HTTP/1.1 200 OK\r\n\r\n');await w.drain()
            else:
                if method not in ('GET','HEAD'): ww.close();raise Refused('method')
                keep=[l for l in rest.split(b'\r\n') if l and not l.lower().startswith((b'proxy-',b'connection:'))]
                ww.write(f'{method} {u.path or "/"}{"?"+u.query if u.query else ""} HTTP/1.1\r\n'.encode('latin1')+b'\r\n'.join(keep)+b'\r\nConnection: close\r\n\r\n');await ww.drain()
            async def pipe(a,b,count):
                try:
                    while self.used<=MOST:
                        d=await asyncio.wait_for(a.read(65536),30)
                        if not d: break
                        if count: seen['bytes']+=len(d);self.used+=len(d)
                        b.write(d);await b.drain()
                except (OSError,asyncio.TimeoutError): pass
                finally:
                    try: b.close()
                    except OSError: pass
            await asyncio.gather(pipe(r,ww,False),pipe(rr,w,True))
        except (Refused,OSError,ValueError,asyncio.TimeoutError,asyncio.IncompleteReadError,asyncio.LimitOverrunError) as x:
            if isinstance(x,Refused) and host and str(x) in('private','port','method'): self.refused.add(host)
            try: w.write(b'HTTP/1.1 502 Refused\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');await w.drain()
            except OSError: pass
        finally:
            self.open-=1
            try: w.close()
            except OSError: pass
# ---- The public record of new certificates. Every new secure website is written down there, by name (RFC 9162, static-ct-api). ----
RECORD=('mon.willow.ct.letsencrypt.org','mon.sycamore.ct.letsencrypt.org');PAGE=re.compile(r'/\d{4}h[12]/(?:checkpoint|tile/names/(?:x\d{3}/)*\d{3})')
class Slower(OSError):
    """The record asked for fewer questions."""
class RecordLine(http.client.HTTPSConnection):
    """One open line to the public record. It knows two addresses and two kinds of small files there, and can ask for nothing else."""
    def __init__(self,host,lookup=public):
        if host not in RECORD: raise Refused('not the public record')
        super().__init__(host,443,timeout=20,context=ssl.create_default_context());self.lookup=lookup;self.used=0
    def connect(self):
        for ip in self.lookup(self.host,443)[:3]:
            s=None
            try: s=socket.create_connection((ip,443),10);s.settimeout(20);self.sock=self._context.wrap_socket(s,server_hostname=self.host);return
            except OSError: s and s.close()
        raise OSError('no answer from the public record')
    def page(self,path):
        """The words of one small file, or None when the record does not have it. Never follows a link to another place.
        OSError: no answer. ValueError: an answer that cannot be used."""
        if not PAGE.fullmatch(path): raise Refused('not a page of the record')
        for again in (True,False):
            try: self.request('GET',path,headers={'User-Agent':'Mozilla/5.0 (compatible; certificate-name-reader)','Accept-Encoding':'gzip'});r=self.getresponse();body=r.read(2_000_001);break
            except (http.client.HTTPException,OSError):
                self.close() # a line that was open for long may be closed on the other side
                if not again: raise OSError('no answer from the public record') from None
        if r.status in(429,503): self.close();raise Slower('slower')
        if r.status==404: return None
        if r.status!=200: self.close();raise OSError(f'the public record answered {r.status}')
        if len(body)>2_000_000: self.close();raise ValueError('a file that is far too large')
        self.used+=len(body)
        if body[:2]!=b'\x1f\x8b': return body
        try: z=zlib.decompressobj(31);text=z.decompress(body,16_000_000)
        except zlib.error: raise ValueError('a broken file') from None
        if z.unconsumed_tail: raise ValueError('a file that is far too large')
        return text
# ---- Who holds the name, and who hosts it? The registries answer this for everyone (RDAP, RFC 9083). ----
ASK={'in':'https://rdap.nixiregistry.in/rdap/','com':'https://rdap.verisign.com/com/v1/','net':'https://rdap.verisign.com/net/v1/','org':'https://rdap.publicinterestregistry.org/rdap/'};_book={'at':0,'map':{}}
HIDDEN=re.compile(r'redacted|privacy|private|proxy|whois ?guard|protect|not disclosed|withheld|identity shield|gdpr|masked|data removed',re.I)
def _json(url,timeout,limit=2_000_000):
    r=urllib.request.Request(url,headers={'Accept':'application/rdap+json, application/json','User-Agent':'Mozilla/5.0 (compatible; site-check)'})
    with urllib.request.urlopen(r,timeout=timeout) as f: return json.loads(f.read(limit))
def _registry(tld):
    if tld in ASK: return ASK[tld]
    if time.time()-_book['at']>86400:
        d=_json('https://data.iana.org/rdap/dns.json',6);_book.update(at=time.time(),map={t.lower():next((u for u in urls if u.startswith('https:')),'') for ts,urls in d['services'] for t in ts})
    return _book['map'].get(tld,'')
def _day(text):
    try: when=datetime.fromisoformat(re.sub(r'\.\d+','',text).replace('Z','+00:00'));return when if when.tzinfo else when.replace(tzinfo=timezone.utc)
    except (ValueError,TypeError,AttributeError): return None
def _cards(d,roles=()):
    """Every contact card in a registry answer, however deep: [(its roles and those above it, {field: words})]."""
    out=[]
    for e in d.get('entities') or []:
        if not isinstance(e,dict): continue
        mine=(*roles,*(str(r) for r in e.get('roles') or []));card={}
        for f in (e.get('vcardArray') or [None,[]])[1] or []:
            v=f[3] if len(f)>3 else '';v=' '.join(str(x) for x in v if isinstance(x,str)) if isinstance(v,list) else str(v or '')
            if v.strip(): card.setdefault(str(f[0]),v.strip()[:160])
        out.append((mine,card));out+=_cards(e,mine)
    return out
MAIL=lambda c:(c.get('email','').removeprefix('mailto:') if re.fullmatch(r'(?:mailto:)?[\w.+-]+@[\w.-]+\.\w+',c.get('email','')) else '')
def read_registration(d,who,today=None):
    """Turns one registry answer into the few facts an officer needs. Anything missing stays missing."""
    today=today or datetime.now(timezone.utc);on={str(e.get('eventAction')):_day(e.get('eventDate')) for e in d.get('events') or []};cards=_cards(d);made,ends=on.get('registration'),on.get('expiration');state=[str(s)[:60] for s in d.get('status') or []]
    pick=lambda role,last=False:next((c for r,c in cards if role in (r[-1:] if last else r)),{})
    holder=pick('registrant',True);name=holder.get('org') or holder.get('fn') or '';name='' if HIDDEN.search(name) else name;boss=pick('registrar',True);bad=next((MAIL(c) for r,c in cards if 'abuse' in r and MAIL(c)),'');legal=next((MAIL(c) for r,c in cards if r and r[-1] in('administrative','legal','registrant') and MAIL(c) and not HIDDEN.search(MAIL(c))),'')
    return {'age':{'on':made.date().isoformat(),'days':max(0,(today-made).days),'who':who} if made else {'why':'How old the site is. The registry gave no date.'},'registrar':(boss.get('org') or boss.get('fn') or '')[:100],'registrant':name[:100],'private':not name,'updated':on['last changed'].date().isoformat() if on.get('last changed') else '','expires':ends.date().isoformat() if ends else '','expired':bool(ends and ends<today) or any(re.search('redemption|pending ?delete',s,re.I) for s in state),'state':state[:8],'abuse':bad,'contact':legal,'ns':sorted({str(n.get('ldhName','')).lower().rstrip('.') for n in d.get('nameservers') or [] if n.get('ldhName')})[:12]}
def registration(name,free=False):
    """What the registry says about a name. Not knowing is never treated as old."""
    no=lambda why:{'age':{'why':why}}
    if free: return no('How old the page is. Free pages have no registration date.')
    if not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+',name): return no('How old the site is.')
    try:
        base=_registry(name.rsplit('.',1)[-1])
        if not base: return no('How old the site is. This registry does not share dates.')
        return read_registration(_json(base.rstrip('/')+'/domain/'+name,7),urlsplit(base).hostname)
    except urllib.error.HTTPError as x: return no('How old the site is. The registry does not know this name.' if x.code==404 else 'How old the site is. The registry did not answer.')
    except (OSError,ValueError,KeyError,TypeError,IndexError): return no('How old the site is. The registry did not answer.')
# ---- The address book of the internet (DNS), asked through Windows itself, so nobody new sees the question ----
KIND={'NS':2,'CNAME':5,'MX':15,'TXT':16}
def records(name,kind):
    """The records behind a name, or None when nobody could say."""
    if os.name!='nt' or not re.fullmatch(r'[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+',name): return None
    import ctypes
    from ctypes import wintypes as w
    class Data(ctypes.Union):
        class Mx(ctypes.Structure): _fields_=[('name',w.LPWSTR),('order',w.WORD),('pad',w.WORD)]
        class Text(ctypes.Structure): _fields_=[('count',w.DWORD),('first',w.LPWSTR*1)]
        _fields_=[('name',w.LPWSTR),('mx',Mx),('text',Text)]
    class Record(ctypes.Structure): pass
    Record._fields_=[('next',ctypes.POINTER(Record)),('owner',w.LPWSTR),('type',w.WORD),('size',w.WORD),('flags',w.DWORD),('ttl',w.DWORD),('reserved',w.DWORD),('data',Data)]
    dll=ctypes.WinDLL('dnsapi');dll.DnsQuery_W.argtypes=[w.LPCWSTR,w.WORD,w.DWORD,ctypes.c_void_p,ctypes.POINTER(ctypes.POINTER(Record)),ctypes.c_void_p];dll.DnsQuery_W.restype=ctypes.c_long;dll.DnsFree.argtypes=[ctypes.c_void_p,ctypes.c_int]
    head=ctypes.POINTER(Record)();said=dll.DnsQuery_W(name,KIND[kind],0,None,ctypes.byref(head),None)
    if said in (9501,9003): return [] # no such record, no such name
    if said: return None
    out=[];p=head
    try:
        while p:
            r=p.contents
            if r.type==KIND[kind]:
                if kind=='MX': out.append((r.data.mx.order,(r.data.mx.name or '').lower().rstrip('.')))
                elif kind=='TXT': out.append(''.join(x or '' for x in (w.LPWSTR*min(r.data.text.count,50)).from_address(ctypes.addressof(r.data.text.first)))[:600])
                else: out.append((r.data.name or '').lower().rstrip('.'))
            p=r.next
    finally: dll.DnsFree(head,1)
    return [n for _,n in sorted(out) if n] if kind=='MX' else sorted(out)
# ---- Who owns the server address? ----
CDN=[('Cloudflare',r'cloudflare'),('Akamai',r'akamai|edgekey|edgesuite'),('Fastly',r'fastly'),('Amazon CloudFront',r'cloudfront'),('Google',r'ghs\.google|googlehosted|firebase'),('Microsoft Azure',r'azureedge|azurefd|t-msedge'),('Imperva',r'incapsula|imperva|impervadns'),('Sucuri',r'sucuri'),('Bunny',r'b-cdn|bunny'),('Vercel',r'vercel'),('Netlify',r'netlify'),('Gcore',r'gcore|g-core')]
def owner_of(ip):
    """The network, its number and the company behind an address, from public lists. Nothing is sent to the site itself."""
    a=ipaddress.ip_address(ip);out={};flip='.'.join(reversed(str(a).split('.'))) if a.version==4 else '.'.join(reversed(a.exploded.replace(':','')))
    line=next(iter(records(flip+('.origin' if a.version==4 else '.origin6')+'.asn.cymru.com','TXT') or []),'').split('|')
    if len(line)>2 and line[0].split():
        n=line[0].split()[0];out.update(asn='AS'+n,range=line[1].strip(),country=line[2].strip());said=next(iter(records(f'AS{n}.asn.cymru.com','TXT') or []),'').split('|')
        if len(said)>4: out['network']=said[-1].strip()[:100]
    try:
        d=_json('https://rdap.arin.net/registry/ip/'+ip,7);cards=_cards(d);org=next((c.get('org') or c.get('fn') for r,c in cards if r[-1:]==('registrant',) and (c.get('org') or c.get('fn'))),'');out['hosting']=(org or str(d.get('name') or ''))[:100];out['hostAbuse']=next((MAIL(c) for r,c in cards if 'abuse' in r and MAIL(c)),'')
        if not out.get('country') and d.get('country'): out['country']=str(d['country'])[:2]
    except (OSError,ValueError,KeyError,TypeError,IndexError): pass
    return out
def certificate_of(host,ip,port=443):
    """Only the greeting of a secure connection. No page is asked for. Returns the print of the certificate and every name on it."""
    for strict in (True,False):
        c=ssl.create_default_context()
        if not strict: c.check_hostname=False;c.verify_mode=ssl.CERT_NONE
        try:
            with socket.create_connection((ip,port),5) as s,c.wrap_socket(s,server_hostname=host) as t:
                d=t.getpeercert() or {};out={'sha256':hashlib.sha256(t.getpeercert(True)).hexdigest()}
                if d: out.update(names=sorted({v.lower() for k,v in d.get('subjectAltName',()) if k=='DNS'})[:60],since=time.strftime('%Y-%m-%d',time.gmtime(ssl.cert_time_to_seconds(d['notBefore']))),until=time.strftime('%Y-%m-%d',time.gmtime(ssl.cert_time_to_seconds(d['notAfter']))),issuer=next((v for x in d.get('issuer',()) for k,v in x if k=='organizationName'),'')[:80])
                return out
        except ssl.SSLError: continue
        except (OSError,ValueError): return {}
    return {}
def about(host,name,ips=(),free=False,port=443):
    """Everything public about one site: its registration, address records, hosting company and certificate. Asked only after a yes."""
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as x:
        jobs={'reg':x.submit(registration,name,free),'ns':x.submit(records,name,'NS'),'mx':x.submit(records,name,'MX'),'also':x.submit(records,host,'CNAME')}
        if ips: jobs['who']=x.submit(owner_of,ips[0]);jobs['cert']=x.submit(certificate_of,host,ips[0],port if port not in (80,8000,8080,8888) else 443)
        got={}
        for k,j in jobs.items():
            try: got[k]=j.result()
            except Exception: got[k]=None # one silent helper must not stop the check
    out={**(got['reg'] or {'age':{'why':'How old the site is.'}}),'ips':list(ips)[:6],**(got.get('who') or {}),'mx':(got['mx'] or [])[:8]};out['ns']=(got['ns'] or out.get('ns') or [])[:12]
    if got.get('cert'): out['cert']=got['cert']
    if got['also']: out['also']=got['also'][0]
    said=' '.join([out.get('network',''),*(got['also'] or [])]).lower();out['cdn']=next((n for n,r in CDN if re.search(r,said)),'')
    out['missing']=[t for t,bad in (('Name servers',got['ns'] is None and not out['ns']),('Mail servers',got['mx'] is None),('The hosting company',not out.get('hosting') and not out.get('network')),('The registrar',not out.get('registrar'))) if bad]
    return out
