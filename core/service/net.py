"""The only way out of KAVAL. A site check on a real address goes through this small gate on this computer.
The gate looks a name up once, refuses anything that is not a public address, and keeps a list of who was contacted."""
import asyncio,ipaddress,json,re,socket,time,urllib.error,urllib.request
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
# ---- When was the name registered? The registries answer this for everyone (RDAP, RFC 9083). ----
ASK={'in':'https://rdap.nixiregistry.in/rdap/','com':'https://rdap.verisign.com/com/v1/','net':'https://rdap.verisign.com/net/v1/','org':'https://rdap.publicinterestregistry.org/rdap/'};_book={'at':0,'map':{}}
def _json(url,timeout,limit=2_000_000):
    r=urllib.request.Request(url,headers={'Accept':'application/rdap+json, application/json','User-Agent':'Mozilla/5.0 (compatible; site-check)'})
    with urllib.request.urlopen(r,timeout=timeout) as f: return json.loads(f.read(limit))
def _registry(tld):
    if tld in ASK: return ASK[tld]
    if time.time()-_book['at']>86400:
        d=_json('https://data.iana.org/rdap/dns.json',6);_book.update(at=time.time(),map={t.lower():next((u for u in urls if u.startswith('https:')),'') for ts,urls in d['services'] for t in ts})
    return _book['map'].get(tld,'')
def age(name,free=False):
    """{'days','on','who'} or {'why'} when nobody could say. Not knowing is never treated as old."""
    if free: return {'why':'How old the page is. Free pages have no registration date.'}
    if not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+',name): return {'why':'How old the site is.'}
    try:
        base=_registry(name.rsplit('.',1)[-1])
        if not base: return {'why':'How old the site is. This registry does not share dates.'}
        d=_json(base.rstrip('/')+'/domain/'+name,7);on=next((e['eventDate'] for e in d.get('events',[]) if e.get('eventAction')=='registration'),None)
        if not on: return {'why':'How old the site is. The registry gave no date.'}
        when=datetime.fromisoformat(re.sub(r'\.\d+','',on).replace('Z','+00:00'));when=when if when.tzinfo else when.replace(tzinfo=timezone.utc)
        return {'on':when.date().isoformat(),'days':max(0,(datetime.now(timezone.utc)-when).days),'who':urlsplit(base).hostname}
    except urllib.error.HTTPError as x: return {'why':'How old the site is. The registry does not know this name.' if x.code==404 else 'How old the site is. The registry did not answer.'}
    except (OSError,ValueError,KeyError,TypeError): return {'why':'How old the site is. The registry did not answer.'}
