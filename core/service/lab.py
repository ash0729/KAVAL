"""Site check. Opens one address twice at the same time, as a desktop scanner and as an Android phone, then compares.
Practice sites are answered from practice_sites.py and stay offline. Real sites need a clear yes for every visit
and can only be reached through net.py. KAVAL reads pages. It never types, signs in, downloads or passes a captcha."""
import asyncio,base64,gzip,hashlib,io,json,re,sys,uuid
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit
from . import net,practice_sites,rules
from .whispers import ODD,talks_to_ai
from .store import now
class LabError(ValueError):
    def __init__(self,message,code='not-allowed'): super().__init__(message);self.code=code
PROFILES={
 'scanner':dict(viewport={'width':1280,'height':800},user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Safari/537.36 SiteScanner/1.0'),
 'phone':dict(viewport={'width':390,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Mobile Safari/537.36')}
TALL={'scanner':1500,'phone':1900}
READ=r"""()=>{
 const seen=[],hidden=[],marks=[],rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number)
 const back=n=>{for(;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c.length<4||c[3]>0.1)return c}return [255,255,255]}
 const why=n=>{for(let e=n;e&&e!==document.documentElement;e=e.parentElement){const s=getComputedStyle(e)
   if(s.display==='none')return 'not displayed';if(s.visibility==='hidden')return 'made invisible';if(+s.opacity<.05)return 'fully transparent';if(parseFloat(s.fontSize)<4)return 'text too small to see'}
  const r=n.getBoundingClientRect();if(r.width&&(r.right<0||r.bottom+scrollY<0||r.left>innerWidth*3))return 'placed off the screen'
  const st=getComputedStyle(n),a=rgb(st.color),b=back(n),img=n.closest&&(()=>{for(let e=n;e;e=e.parentElement)if(getComputedStyle(e).backgroundImage!=='none')return true;return false})();if(a.length&&!img&&Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<24)return 'same colour as the background';return ''}
 const mark=(kind,text,r)=>{if(r&&r.width>4&&r.height>4&&marks.length<30)marks.push({kind,text:text.slice(0,80),x:Math.round(r.left+scrollX),y:Math.round(r.top+scrollY),w:Math.round(r.width),h:Math.round(r.height)})}
 const walk=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_COMMENT);let t,n=0
 while((t=walk.nextNode())&&n++<9000){const text=t.data.replace(/\s+/g,' ').trim(),tag=t.parentElement?.tagName||'';if(!text||/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(tag))continue
  if(t.nodeType===8){hidden.push({text,how:'inside a code comment'});continue}
  const h=why(t.parentElement);if(h)hidden.push({text,how:h});else{seen.push(text)
   for(const m of t.data.matchAll(/[\w.\-]{2,}@[a-z]{2,}\b(?!\.[a-z])/gi)){const g=document.createRange();g.setStart(t,m.index);g.setEnd(t,m.index+m[0].length);mark('pay',m[0],g.getBoundingClientRect())}}}
 for(const m of document.querySelectorAll('meta[content],img[alt],[aria-label]'))hidden.push({text:(m.content||m.alt||m.getAttribute('aria-label')||'').slice(0,600),how:'inside the page code'})
 const shown=i=>{const r=i.getBoundingClientRect();return i.type!=='hidden'&&r.width>8&&r.height>8&&!['not displayed','made invisible','fully transparent'].includes(why(i))}
 const fields=[...document.querySelectorAll('input,select,textarea')].filter(i=>!/^(submit|button|image|reset|checkbox|radio)$/.test(i.type)&&shown(i)).slice(0,40).map(i=>{const r=i.getBoundingClientRect();return {label:(i.closest('label')?.innerText||(i.id&&document.querySelector(`label[for="${CSS.escape(i.id)}"]`)?.innerText)||i.placeholder||i.getAttribute('aria-label')||i.name||i.type).trim().slice(0,60),type:i.type,name:(i.name+' '+i.id).trim().slice(0,80),fill:i.autocomplete,box:[r.left+scrollX,r.top+scrollY,r.width,r.height].map(Math.round)}})
 const host=u=>{try{const x=new URL(u,location.href);return /^https?:$/.test(x.protocol)?x.hostname.replace(/^www\./,''):''}catch{return ''}}
 const links=[...document.querySelectorAll('a[href]')],apps=links.filter(a=>/\.apk(?:$|[?#])/i.test(a.href)&&shown(a));for(const a of apps.slice(0,4))mark('app',a.innerText||a.href,a.getBoundingClientRect())
 // Ways to pay: buttons that open a payment app or site, frames and scripts from payment companies, and square pictures that may be a QR code.
 const PAY=/\b(?:pay|buy|deposit|donate|checkout|recharge|upi)\b|செலுத்த/i,FIRM=/razorpay|rzp\.io|payu|cashfree|cfre\.in|ccavenue|billdesk|paytm|phonepe|instamojo|imojo|easebuzz|stripe|paypal|pay\.google/i
 const pays=[...document.querySelectorAll('a[href]')].filter(a=>shown(a)&&(/^upi:/i.test(a.href)||/^https?:/.test(a.href)&&(PAY.test(a.innerText)||FIRM.test(a.hostname)))).slice(0,12).map(a=>({url:a.href.slice(0,500),host:/^upi:/i.test(a.href)?'':host(a.href),text:a.innerText.trim().slice(0,60)}))
 const from=(sel,at)=>[...new Set([...document.querySelectorAll(sel)].map(x=>host(x[at])).filter(Boolean))].slice(0,30)
 const squares=[...document.querySelectorAll('img,canvas,svg')].filter(shown).map(x=>{const r=x.getBoundingClientRect(),hint=/qr|scan|upi|pay/i.test((x.alt||'')+' '+(x.src||'').slice(0,200)+' '+(x.id||'')+' '+(x.getAttribute('class')||''));return {r,hint}}).filter(({r})=>r.width>=70&&r.width<=720&&r.width/r.height>.82&&r.width/r.height<1.22).sort((a,b)=>b.hint-a.hint||b.r.width-a.r.width).slice(0,8).map(({r})=>[r.left+scrollX,r.top+scrollY,r.width,r.height].map(Math.round))
 const m=n=>document.querySelector(`meta[name="${n}" i],meta[property="${n}" i]`)?.content?.slice(0,300)||''
 return {pays,frames:from('iframe[src]','src'),scripts:from('script[src]','src'),squares,about:{language:document.documentElement.lang.slice(0,12),description:m('description'),generator:m('generator'),siteName:m('og:site_name'),canonical:(document.querySelector('link[rel=canonical]')?.href||'').slice(0,300)},title:document.title.slice(0,200),text:seen.join('\n').slice(0,20000),hidden:hidden.map(h=>({...h,text:h.text.slice(0,600)})).slice(0,3000),fields,marks,
  formsTo:[...new Set([...document.forms].filter(f=>f.getAttribute('action')).map(f=>host(f.action)).filter(Boolean))].slice(0,10),apps:[...new Set(apps.map(a=>a.href))].slice(0,5),linksTo:[...new Set(links.map(a=>host(a.href)).filter(Boolean))].slice(0,40),
  size:[document.documentElement.clientWidth,Math.max(innerHeight,document.documentElement.scrollHeight)]}}"""
SECRET=re.compile(r'\b(?:otp|cvv2?|cvc|mpin|upi[\s_-]*pin|atm[\s_-]*pin|tpin|debit[\s_-]*card|credit[\s_-]*card|card[\s_-]*(?:number|no|num|details)|one[\s_-]*time|cc-(?:number|csc|exp)|net[\s_-]*banking|seed[\s_-]*phrase|recovery[\s_-]*phrase|private[\s_-]*key|aadhaa?r)|\bpin\b(?![\s_-]*code)|\bcard\b(?=\s*$|\W)',re.I)
CONTACT=re.compile(r'\b(?:mobile|phone|whats\s?app|e-?mail|full name|account)',re.I)
def parse(url):
    """Returns (address, site, practice). Raises LabError when it is not a web address at all.
    The site is the host, or the single page when a big service such as Google Sites carries it."""
    url=(url or '').strip()
    if '://' not in url: url='https://'+url
    try: u=urlsplit(url);host=(u.hostname or '').rstrip('.').lower();port=u.port
    except ValueError: raise LabError('This is not a web address.')
    if u.scheme not in ('http','https') or not host or len(url)>2000 or re.search(r'[\s\\<>"]',url) or '.' not in host and ':' not in host: raise LabError('This is not a web address.')
    try: host=host.encode('ascii').decode()
    except UnicodeError:
        try: host=host.encode('idna').decode()
        except UnicodeError: raise LabError('This name is written in letters KAVAL cannot read.')
    clean=urlunsplit((u.scheme,('['+host+']' if ':' in host else host)+(f':{port}' if port else ''),u.path or '/',u.query,''))
    host=host.removeprefix('www.')
    if re.sub(r'^(?:m|mobile|web|mbasic)\.','',host) in rules.shared_hosts(): host=rules.call('siteName',clean)
    return clean,host,host in practice_sites.SITES
def check_url(url): return parse(url)[:2]
def words(text): return set(re.findall(r'[^\W\d_]{3,}',text.lower()))
def practice_door(agent,refused,turn=0):
    async def serve(route):
        try: u=urlsplit(route.request.url);reply=practice_sites.answer(u.hostname or '',u.path,agent,turn)
        except Exception: u,reply=None,None
        if reply is None: refused.add(u.hostname or u.scheme if u else 'unreadable address');await route.abort()
        elif 300<=reply[0]<400: await route.fulfill(status=200,headers={'content-type':'text/html'},body='<!doctype html><script>location.replace('+json.dumps(reply[1]['location'])+')</script>') # the test browser does not follow an answered redirect
        else: await route.fulfill(status=reply[0],headers=reply[1],body=reply[2])
    return serve
def real_door(refused,blocked):
    async def serve(route):
        q=route.request
        try:
            if q.url.split(':',1)[0] not in ('http','https','data','blob') or q.method not in ('GET','HEAD','OPTIONS') or q.resource_type in ('media','websocket'):
                if q.method not in ('GET','HEAD','OPTIONS'): blocked.add(urlsplit(q.url).hostname or '')
                await route.abort()
            else: await route.continue_()
        except Exception: pass # the page closed while this request was waiting
    return serve
CERT={'ERR_CERT_DATE_INVALID':'Its certificate has expired.','ERR_CERT_COMMON_NAME_INVALID':'Its certificate belongs to a different name.','ERR_CERT_AUTHORITY_INVALID':'Nobody trusted has signed its certificate.','ERR_CERT_REVOKED':'Its certificate was cancelled.'}
WHY={'ERR_NAME_NOT_RESOLVED':'No site with this name was found.','ERR_TUNNEL_CONNECTION_FAILED':'The site did not answer.','ERR_CONNECTION':'The site did not answer.','ERR_HTTP2':'The site turned the visit away.','ERR_EMPTY_RESPONSE':'The site did not answer.','ERR_TIMED_OUT':'The site took too long.','Timeout':'The site took too long.','ERR_ABORTED':'The address gave a file, not a page. KAVAL does not download files.','Download':'The address gave a file, not a page. KAVAL does not download files.','ERR_TOO_MANY_REDIRECTS':'The site keeps sending visitors in a circle.'}
def codes_on(png,squares,scale,shots):
    """Cuts each square picture out of the screenshot and lets the rules read it as a QR code."""
    if not squares: return []
    from PIL import Image
    whole=Image.open(io.BytesIO(png)).convert('RGB');im=whole.convert('L');cuts=[];kept=[]
    for x,y,w,h in squares:
        box=(max(0,int((x-6)*scale)),max(0,int((y-6)*scale)),min(im.width,int((x+w+6)*scale)),min(im.height,int((y+h+6)*scale)))
        if box[2]-box[0]<60 or box[3]-box[1]<60: continue
        c=im.crop(box)
        if c.width>460: c=c.resize((460,round(460*c.height/c.width)),Image.LANCZOS)
        cuts.append({'w':c.width,'h':c.height,'data':base64.b64encode(c.tobytes()).decode()});kept.append(([x,y,w,h],box))
    out=[]
    for t,(b,box) in zip(rules.call('readCodes',cuts),kept) if cuts else []:
        if t is None: continue
        f=io.BytesIO();whole.crop(box).save(f,'PNG');sha=hashlib.sha256(f.getvalue()).hexdigest();(Path(shots)/(sha+'.png')).write_bytes(f.getvalue());out.append({'says':t[:600],'box':b,'sha256':sha}) # the code is evidence of its own
    return out
async def look(browser,name,url,shots,practice,step,trust=False,again=True,turn=0):
    """One visit with one identity. Nothing is typed or clicked."""
    from playwright.async_api import Error
    profile=PROFILES[name];refused,blocked=set(),set();out={'ok':False}
    context=await browser.new_context(offline=practice,service_workers='block',accept_downloads=False,permissions=[],locale='en-IN',timezone_id='Asia/Kolkata',ignore_https_errors=trust,**profile)
    try:
        await context.route('**/*',practice_door(profile['user_agent'],refused,turn) if practice else real_door(refused,blocked));page=await context.new_page();page.set_default_timeout(8000 if practice else 12000)
        context.on('page',lambda p:asyncio.ensure_future(p.close()) if p is not page else None)
        hops=[];page.on('response',lambda r:hops.append({'url':r.url[:500],'status':r.status}) if r.request.is_navigation_request() and r.request.frame==page.main_frame and len(hops)<12 else None)
        response=await page.goto(url,wait_until='load' if practice else 'domcontentloaded',timeout=8000 if practice else 25000)
        if practice: await page.wait_for_timeout(250)
        else:
            for state,most in (('load',5000),('networkidle',1500)):
                try: await page.wait_for_load_state(state,timeout=most)
                except Error: pass
            await page.wait_for_timeout(300)
        w=profile['viewport']['width'];h=profile['viewport']['height']
        for tries in range(3):
            try:
                # The window is made as tall as the picture. A picture beyond the window hangs on very long pages.
                tall=min(TALL[name],max(h,await page.evaluate('document.documentElement.scrollHeight')))
                if tall!=h: await page.set_viewport_size({'width':w,'height':tall});h=tall;await page.wait_for_timeout(200)
                seen=await page.evaluate(READ);break
            except Error: # the page was moving on to another address
                if tries==2: raise
                await page.wait_for_timeout(900)
        try: png=await page.screenshot(animations='disabled',timeout=9000)
        except Error: png=await page.screenshot(timeout=9000)
        sha=hashlib.sha256(png).hexdigest();(shots/(sha+'.png')).write_bytes(png)
        try: code=(await page.content()).encode()[:2_000_000]
        except Error: code=b''
        source=hashlib.sha256(code).hexdigest() if code else ''
        if code: (shots/(source+'.html.gz')).write_bytes(gzip.compress(code,6,mtime=0)) # kept packed, so nobody opens it by accident
        seen['qr']=await asyncio.to_thread(codes_on,png,seen.pop('squares'),profile.get('device_scale_factor',1),shots);seen['marks']+=[{'kind':'qr','text':q['says'][:80],**dict(zip('xywh',q['box']))} for q in seen['qr']]
        asks=[]
        for f in seen['fields']:
            kind='secret' if SECRET.search(' '.join([f['label'],f['name'].replace('_',' '),f['fill']])) else 'password' if f['type']=='password' else 'contact' if f['type'] in('tel','email') or CONTACT.search(f['label']+' '+f['name']) else ''
            if kind:
                asks.append({'kind':kind,'label':f['label'].split('\n')[0],'name':f['name'][:40]})
                if kind!='contact': seen['marks'].append({'kind':'secret' if kind=='secret' else 'password','text':f['label'].split('\n')[0],**dict(zip('xywh',f['box']))})
        told=[x for x in seen['hidden'] if talks_to_ai(x['text'])];odd=[x for x in seen['hidden'] if x not in told and len(x['text'].split())>3 and ODD.search(x['text'])];seen['hidden']=told[:10]+odd[:8]+[x for x in seen['hidden'] if x not in told and x not in odd[:8] and x['how'] not in('inside the page code','inside a code comment','not displayed')][:12]
        cert=None
        if not practice:
            d=await response.security_details() if response else None
            cert={'ok':True,'issuer':d.get('issuer','')[:80],'until':d.get('validTo',0)} if d and not trust else None if trust or page.url.startswith('https:') else {'ok':None,'why':'The page came without a secure connection.'}
        del seen['size'];out={**seen,'ok':True,'status':response.status if response else 0,'finalUrl':page.url[:2000],'hops':hops,'sha256':sha,'pageSha256':source,'bytes':len(png),'view':[w,h],'asks':asks,'marks':[m for m in seen['marks'] if m['y']<h],'textSha256':hashlib.sha256(seen['text'].encode()).hexdigest()}
        if cert: out['certificate']=cert
    except Error as x:
        said=str(x).split('\n')[0];bad=next((v for k,v in CERT.items() if k in said),'Its certificate is broken.' if 'ERR_CERT' in said or 'ERR_SSL' in said else '')
        if bad and not trust and not practice:
            out=await look(browser,name,url,shots,practice,step,True,turn=turn);out['certificate']={'ok':False,'why':bad};return out
        if again and not practice and re.search('ERR_(CONNECTION|EMPTY|TUNNEL|SSL_PROTOCOL)',said): return await look(browser,name,url,shots,practice,step,trust,False,turn)
        out={'ok':False,'error':next((v for k,v in WHY.items() if k in said),'The page could not be opened.')}
        if bad: out['certificate']={'ok':False,'why':bad}
    finally: await context.close()
    out['refused']=sorted(refused)[:20]
    if blocked: out['kept']=sorted(blocked)[:20]
    return out
async def _open(url,shots,practice,step,lookup,turn=0):
    from playwright.async_api import async_playwright
    async with async_playwright() as p,net.Gate(lookup or net.public) as gate:
        extra={} if practice else dict(chromium_sandbox=True,proxy={'server':f'http://127.0.0.1:{gate.port}'},args=['--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-background-networking','--dns-prefetch-disable'])
        browser=await p.chromium.launch(**extra)
        async def one(name):
            step(name,'now','')
            try: v=await asyncio.wait_for(look(browser,name,url,shots,practice,step,turn=turn),70)
            except asyncio.TimeoutError: v={'ok':False,'error':'The site took too long.','refused':[]}
            step(name,'ok' if v['ok'] else 'warn',(v['title'] or 'The page has no title')[:90] if v['ok'] else v['error']);return name,v
        try: views=dict(await asyncio.gather(*(one(n) for n in PROFILES)))
        finally: await browser.close()
        return views,{'hosts':sorted(gate.hosts.values(),key=lambda h:-h['bytes'])[:40],'count':len(gate.hosts),'bytes':gate.used,'refused':sorted(gate.refused)[:20]}
def _run(job):
    """The test browser needs its own event loop. On Windows it must be the kind that can start programs."""
    loop=asyncio.ProactorEventLoop() if sys.platform=='win32' else asyncio.new_event_loop()
    try: return loop.run_until_complete(job)
    finally:
        try:
            left=asyncio.all_tasks(loop)
            for t in left: t.cancel()
            if left: loop.run_until_complete(asyncio.gather(*left,return_exceptions=True))
            loop.run_until_complete(loop.shutdown_asyncgens())
        finally: loop.close()
def visit(url,shots,online=False,step=lambda id,state,text:None,lookup=None,weights=None,ask=net.about,turn=0):
    """The whole check, without the local AI. online: the officer said yes to opening this real site now. turn: how often it was checked before."""
    clean,host,practice=parse(url);shots=Path(shots);shots.mkdir(parents=True,exist_ok=True);step('address','now','');typed=url if '://' in (url or '') else clean;a=rules.call('inspectAddress',typed)
    if not practice:
        if host.endswith(('.example','.test','.invalid','.localhost')) or host=='localhost': raise LabError('Names like this are kept for examples. No real site can use them.')
        if not online: raise LabError('This is a real website. Say yes to opening it first.','needs-yes')
        port=urlsplit(clean).port or 443;find=lookup or net.public
        try:
            found=find(urlsplit(clean).hostname,port)
            if not found and '/' not in host and host.count('.')<3 and not urlsplit(clean).hostname.startswith('www.'): # many sites answer only with www. in front
                found=find('www.'+host,port)
                if found: clean=clean.replace('://','://www.',1)
        except net.Refused: raise LabError('This address is inside a private network, so KAVAL will not open it.')
        if (urlsplit(clean).port or 443) not in net.PORTS: raise LabError('This address uses an unusual door number. KAVAL will not open it.')
    step('address','warn' if a.get('signs') else 'ok',a['signs'][0]['label'] if a.get('signs') else a['owner']['why'] if a.get('owner') else 'Nothing odd in the address itself')
    network=None
    if practice: views,_=_run(_open(clean,shots,True,step,None,turn));about=practice_sites.about(host,turn)
    else:
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(1) as x:
            step('age','now','');later=x.submit(ask,urlsplit(clean).hostname,a.get('registered',host),found or [],bool(a.get('page')) or any(s['id']=='free' for s in a.get('signs',[])),urlsplit(clean).port or 443)
            if not found: views={n:{'ok':False,'error':'No site with this name was found.','refused':[]} for n in PROFILES};[step(n,'warn','No site with this name was found.') for n in PROFILES]
            else:
                views,network=_run(_open(clean,shots,False,step,lookup))
                if not any(v['ok'] for v in views.values()) and clean.startswith('https:') and '://' not in url:
                    plain='http'+clean[5:];v,n=_run(_open(plain,shots,False,step,lookup)) # nobody typed https, and the site may not have it
                    if any(x['ok'] for x in v.values()): clean,views,network=plain,v,n
            about=later.result();age=about['age'];step('age','ok' if 'on' in age else 'warn','. '.join(t for t in (('Registered on '+age['on']) if 'on' in age else 'The registry could not say',('hosted by '+(about.get('hosting') or about['network'])) if about.get('hosting') or about.get('network') else '') if t))
    step('compare','now','')
    for v in views.values():
        if v['ok']:
            found=rules.call('extractFindings',{'story':v['text'],'contact':'','role':'unknown'})
            v['payments']=[f['value'] for f in found if f['kind']=='upi'];v['phones']=[f['value'] for f in found if f['kind'] in('phone','whatsapp')][:12]
            v['marks']=[m for m in v['marks'] if m['kind']!='pay' or m['text'].lower() in v['payments']]
            for q in v['qr']:
                u=rules.call('upiLink',q['says'])
                if u and u['id'] not in v['payments']: v['payments'].append(u['id'])
            v['signs']=rules.call('warningSigns',{'story':v['text'],'payee':'','findings':found})
    c={'id':'V-'+uuid.uuid4().hex[:12],'url':clean if a.get('ok') is False or '@' not in typed.split('/')[2] else a['url'],'host':host,'at':now(),'real':not practice,'views':views,'result':compare(views),'live':any(v['ok'] and v['status']<400 for v in views.values())}
    c['age']=about.pop('age');c['about']=about
    if practice: c['certificate']={'ok':True,'issuer':about['cert']['issuer'],'until':about['cert']['until']} if c['live'] else None
    else: c.update(network=network,certificate=next((v['certificate'] for v in (views['phone'],views['scanner']) if v.get('certificate')),None))
    step('compare','warn' if c['result']['status'] in('hiding','unknown','gone') else 'ok',c['result']['title']);c['judged']=judge(c,weights);return c
def judge(c,weights=None):
    """Fixed rules only. The picture reader may add a name it read, and the rules compare it with the address."""
    j=rules.call('judgeSite',{k:c.get(k) for k in ('url','views','result','certificate','age','picture') if c.get(k) is not None},weights or {});a=j.pop('address');j['parts']=a.get('parts',[]);j['registered']=a.get('registeredShown','');return j
def turned_away(v): return v['status'] in (401,403,405,406,429,451,503)
def compare(views):
    """Fixed rules. 'same' never means safe, and anything that could not be compared is 'unknown'."""
    a,b=views['scanner'],views['phone'];reasons=[];flags=[]
    if not a['ok'] or not b['ok']: return {'status':'unknown','title':'Could not compare','reasons':['One of the two visits failed.' if a['ok'] or b['ok'] else 'Neither visit could open the page.'],'flags':[],'similarity':None}
    for who,v in (('scanner',a),('phone',b)):
        for h in v['hidden']:
            if talks_to_ai(h['text']) and not any(f['text']==h['text'] for f in flags): flags.append({'id':'hidden-instruction','label':'Hidden message to AI scanners','seenBy':who,'text':h['text'],'how':h['how']})
    A,B=words(a['text']),words(b['text']);sim=round(len(A&B)/len(A|B),2) if A|B else 0
    out=lambda status,title:{'status':status,'title':title,'reasons':reasons,'flags':flags,'similarity':sim}
    if a['status']>=400 and b['status']>=400 and not (turned_away(a) and turned_away(b)): reasons.append(f'Both visits got error {a["status"]}. There is no page to check.');return out('gone','The site did not answer')
    if any(len(words(v['text']))<80 and re.search(r'captcha|verify(?:ing)? (?:that )?you are (?:a )?human|not a robot|checking your browser|just a moment',v['title']+'\n'+v['text'],re.I) for v in (a,b)): reasons.append('The site asked for a captcha. KAVAL records this and never tries to pass it.');return out('unknown','Stopped by a captcha')
    if turned_away(a) and turned_away(b): reasons.append(f'The site turned both visits away (error {b["status"]}). Some honest sites refuse checking tools.');return out('unknown','The site turned KAVAL away')
    host=lambda v:(urlsplit(v['finalUrl']).hostname or '').removeprefix('www.')
    if host(a)!=host(b) and not rules.call('sameOwner',host(a),host(b)): reasons.append(f'The phone was sent to {host(b)}. The scanner stayed on {host(a)}.')
    secret=lambda v:{f['label'] for f in v['asks'] if f['kind'] in('secret','password')}
    if secret(b)-secret(a) and not secret(a): reasons.append('Only the phone was asked for: '+', '.join(sorted(secret(b)-secret(a)))+'.')
    if set(b['payments'])-set(a['payments']): reasons.append('Only the phone was shown the payment ID '+', '.join(sorted(set(b['payments'])-set(a['payments'])))+'.')
    if set(a['payments'])-set(b['payments']): reasons.append('Only the scanner was shown the payment ID '+', '.join(sorted(set(a['payments'])-set(b['payments'])))+'.')
    if reasons:
        if sim<.5: reasons.append(f'Only {round(sim*100)}% of the words match between the two pages.')
        return out('hiding','This site is hiding something')
    if turned_away(a)!=turned_away(b): who=('scanner','phone') if turned_away(a) else ('phone','scanner');reasons.append(f'The {who[0]} was turned away and the {who[1]} was let in. Some honest sites do this too.');return out('differs','One visitor was turned away')
    if sim<.5: reasons.append(f'Only {round(sim*100)}% of the words match. Busy sites change often, so look at both pictures.');return out('differs','The two pages do not match')
    reasons.append(f'{round(sim*100)}% of the words match. Small layout differences are normal.');return out('same','Both visits saw the same page')
