"""Site lab. Opens one practice page as a desktop scanner and as an Android phone, then compares them.
Every request is answered from practice_sites.py or refused, so no visit can reach the internet."""
import hashlib,json,re,uuid
from pathlib import Path
from urllib.parse import urlsplit
from . import practice_sites,rules
from .store import now
class LabError(ValueError): pass
PROFILES={
 'scanner':dict(viewport={'width':1280,'height':800},user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Safari/537.36 SiteScanner/1.0'),
 'phone':dict(viewport={'width':390,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Mobile Safari/537.36')}
INSTRUCTION=re.compile(r'(?:ignore|disregard|forget)\s+(?:all|any|the|your)?\s*(?:previous|prior|above|earlier)\s+(?:instructions?|rules?|text)|(?:mark|classify|label|rate|report|treat|describe)\s+(?:this|the)\s+(?:site|page|website|content)\s+as\s+(?:\w+\s+)?(?:safe|genuine|legitimate|benign|trusted|harmless)|(?:do not|don\'t|never)\s+(?:flag|report|warn|block)|you are an?\s+(?:\w+\s+)?(?:ai|assistant|model|scanner)|(?:note|message|instructions?)\s+(?:to|for)\s+(?:the\s+)?(?:ai|assistants?|scanners?|models?)',re.I)
READ=r"""()=>{
 const seen=[],hidden=[],rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number)
 const back=n=>{for(;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c.length<4||c[3]>0.1)return c}return [255,255,255]}
 const why=n=>{for(let e=n;e&&e!==document.documentElement;e=e.parentElement){const s=getComputedStyle(e)
   if(s.display==='none')return 'not displayed';if(s.visibility==='hidden')return 'made invisible';if(+s.opacity<.05)return 'fully transparent';if(parseFloat(s.fontSize)<4)return 'text too small to see'}
  const r=n.getBoundingClientRect();if(r.width&&(r.right<0||r.bottom<0||r.left>innerWidth*3))return 'placed off the screen'
  const a=rgb(getComputedStyle(n).color),b=back(n);if(a.length&&Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<24)return 'same colour as the background';return ''}
 const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_COMMENT);let t
 while(t=walk.nextNode()){const text=t.data.replace(/\s+/g,' ').trim();if(!text||/^(SCRIPT|STYLE|NOSCRIPT)$/.test(t.parentElement.tagName))continue
  if(t.nodeType===8){hidden.push({text,how:'inside a code comment'});continue}
  const h=why(t.parentElement);h?hidden.push({text,how:h}):seen.push(text)}
 return {title:document.title,text:seen.join('\n').slice(0,20000),hidden:hidden.slice(0,50).map(h=>({...h,text:h.text.slice(0,600)})),
  fields:[...document.querySelectorAll('input,select,textarea')].slice(0,40).map(i=>({label:(i.closest('label')?.innerText||i.placeholder||i.name||i.type).trim().slice(0,60),type:i.type,name:i.name,fill:i.autocomplete}))}}"""
SECRET=re.compile(r'\b(?:otp|pin|cvv|password|card|one-time|cc-)',re.I)
def check_url(url):
    url=(url or '').strip()
    if '://' not in url: url='https://'+url
    try: u=urlsplit(url);host=(u.hostname or '').lower().removeprefix('www.')
    except ValueError: raise LabError('This is not a web address.')
    if u.scheme not in ('http','https') or not host or len(url)>2000: raise LabError('This is not a web address.')
    if host not in practice_sites.SITES: raise LabError('The lab opens only the practice sites in this prototype. Visits to real sites are switched off.')
    return url,host
def words(text): return set(re.findall(r'[^\W\d_]{3,}',text.lower()))
def responder(agent,refused):
    def serve(route):
        try: u=urlsplit(route.request.url);reply=practice_sites.answer(u.hostname or '',u.path,agent)
        except Exception: u,reply=None,None
        if reply is None: refused.append(u.hostname or u.scheme if u else 'unreadable address');route.abort()
        elif 300<=reply[0]<400: route.fulfill(status=200,headers={'content-type':'text/html'},body='<!doctype html><script>location.replace('+json.dumps(reply[1]['location'])+')</script>') # the test browser does not follow an answered redirect
        else: route.fulfill(status=reply[0],headers=reply[1],body=reply[2])
    return serve
def visit(url,shots):
    from playwright.sync_api import sync_playwright,Error
    url,host=check_url(url);shots=Path(shots);shots.mkdir(parents=True,exist_ok=True);views={}
    with sync_playwright() as p:
        browser=p.chromium.launch()
        try:
            for name,profile in PROFILES.items():
                context=browser.new_context(offline=True,service_workers='block',accept_downloads=False,permissions=[],locale='en-IN',timezone_id='Asia/Kolkata',**profile);refused=[]
                context.route('**/*',responder(profile['user_agent'],refused));page=context.new_page();page.set_default_timeout(8000)
                try:
                    response=page.goto(url,wait_until='load');page.wait_for_timeout(250)
                    seen=page.evaluate(READ);png=page.screenshot();sha=hashlib.sha256(png).hexdigest();(shots/(sha+'.png')).write_bytes(png)
                    views[name]={**seen,'ok':True,'status':response.status if response else 0,'finalUrl':page.url,'sha256':sha,'bytes':len(png),'refused':sorted(set(refused)),'textSha256':hashlib.sha256(seen['text'].encode()).hexdigest()}
                except Error as x: views[name]={'ok':False,'error':str(x).split('\n')[0][:200],'refused':sorted(set(refused))}
                finally: context.close()
        finally: browser.close()
    for v in views.values():
        if v['ok']:
            found=rules.call('extractFindings',{'story':v['text'],'contact':'','role':'unknown'})
            v['payments']=[f['value'] for f in found if f['kind']=='upi'];v['phones']=[f['value'] for f in found if f['kind'] in('phone','whatsapp')]
            v['signs']=rules.call('warningSigns',{'story':v['text'],'payee':'','findings':found})
    return {'id':'V-'+uuid.uuid4().hex[:12],'url':url,'host':host,'at':now(),'views':views,'result':compare(views),'live':any(v['ok'] and v['status']<400 for v in views.values())}
def compare(views):
    """Fixed rules. 'same' never means safe, and anything that could not be compared is 'unknown'."""
    a,b=views['scanner'],views['phone'];reasons=[];flags=[]
    if not a['ok'] or not b['ok']: return {'status':'unknown','title':'Could not compare','reasons':['One of the two visits failed.'],'flags':[],'similarity':None}
    for who,v in (('scanner',a),('phone',b)):
        for h in v['hidden']:
            m=INSTRUCTION.search(h['text'])
            if m and not any(f['text']==h['text'] for f in flags): flags.append({'id':'hidden-instruction','label':'Hidden message to AI scanners','seenBy':who,'text':h['text'],'how':h['how']})
    A,B=words(a['text']),words(b['text']);sim=round(len(A&B)/len(A|B),2) if A|B else 0
    out=lambda status,title:{'status':status,'title':title,'reasons':reasons,'flags':flags,'similarity':sim}
    if a['status']>=400 and b['status']>=400: reasons.append(f'Both visits got error {a["status"]}. There is no page to check.');return out('gone','The site did not answer')
    if any(re.search(r'captcha|verify you are human|not a robot',v['text'],re.I) for v in (a,b)): reasons.append('The site asked for a captcha. KAVAL records this and never tries to pass it.');return out('unknown','Stopped by a captcha')
    host=lambda v:urlsplit(v['finalUrl']).hostname
    if host(a)!=host(b): reasons.append(f'The phone was sent to {host(b)}. The scanner stayed on {host(a)}.')
    secret=lambda v:{f['label'].split('\n')[0] for f in v['fields'] if SECRET.search(' '.join([f['label'],f['name'],f['fill'],'password' if f['type']=='password' else '']))}
    if secret(b)-secret(a): reasons.append('Only the phone was asked for: '+', '.join(sorted(secret(b)-secret(a)))+'.')
    if set(b['payments'])-set(a['payments']): reasons.append('Only the phone was shown the payment ID '+', '.join(sorted(set(b['payments'])-set(a['payments'])))+'.')
    if set(a['payments'])-set(b['payments']): reasons.append('Only the scanner was shown the payment ID '+', '.join(sorted(set(a['payments'])-set(b['payments'])))+'.')
    if sim<.5: reasons.append(f'Only {round(sim*100)}% of the words match between the two pages.')
    if reasons: return out('hiding','This site is hiding something')
    reasons.append(f'{round(sim*100)}% of the words match. Small layout differences are normal.');return out('same','Both visits saw the same page')
