"""Films the real app one picture at a time. The page's own clock is stopped and moved on by one thirtieth of a second for each picture,
so its animations come out smooth however slow this computer is. The cursor, the camera and the marks are written down and drawn later."""
import json,pathlib,sys,time
import os
FPS=30;ROUGH=bool(os.environ.get('ROUGH'));W,H,K=1440,810,1 if ROUGH else 2
HERE=pathlib.Path(__file__).parent
LINES={x['id']:x for x in json.loads((HERE/'times.json').read_text(encoding='utf8'))}
SYNC="""()=>{const M=window.__m||(window.__m={t:0,seen:new WeakMap});M.t+=1000/30
 for(const a of document.getAnimations()){let s=M.seen.get(a);if(!s){s={at:M.t,from:Number(a.currentTime)||0};M.seen.set(a,s);try{a.pause()}catch{}}
  const end=Number(a.effect?.getComputedTiming().endTime),t=s.from+(M.t-s.at)*(a.playbackRate||1);try{if(t>=end)a.finish();else a.currentTime=t}catch{}}}"""
ease=lambda p:4*p**3 if p<.5 else 1-(-2*p+2)**3/2
class Cam:
    def __init__(s,name,pg):
        s.name,s.pg=name,pg;s.dir=HERE/('rough' if ROUGH else 'clips')/name;s.dir.mkdir(parents=True,exist_ok=True)
        for f in s.dir.glob('*.jpg'): f.unlink()
        s.img=[];s.cur=[];s.cams=[];s.marks=[];s.say_=[];s.keys=[];s.clicks=[];s.tags=[];s.n=0;s.x,s.y=W*.62,H*.72;s.show=True;s.last=None;s.ms=0;s.busy=0;s.line=None;s.began=time.time()
    @property
    def t(s): return len(s.img)/FPS
    def shoot(s):
        for go in range(4): # the page's clock stands still, so a slow computer only costs time
            try: b=s.pg.screenshot(type='jpeg',quality=90,timeout=45000);break
            except Exception as x:
                if 'Timeout' not in type(x).__name__ or go==3: raise
        if b!=s.last: s.n+=1;(s.dir/f'{s.n:05}.jpg').write_bytes(b);s.last=b
        return s.n
    def step(s):
        s.ms+=1000/FPS;d=int(s.ms);s.ms-=d;s.pg.clock.run_for(d);s.pg.evaluate(SYNC)
    def add(s): s.img.append(s.n);s.cur.append((round(s.x,1),round(s.y,1),1 if s.show else 0))
    def live(s,sec):
        n=max(1,round(sec*FPS))
        for i in range(n):
            s.step()
            if not ROUGH or len(s.img)%6==0 or i==n-1: s.shoot()
            s.add()
    def hold(s,sec):
        if not s.n: s.shoot()
        for _ in range(round(sec*FPS)): s.add()
    def skip(s,ms):
        """Lets the page's clock run without filming, for a cut."""
        while ms>0: s.pg.clock.run_for(min(ms,500));s.pg.evaluate(SYNC);s.pg.wait_for_timeout(30);ms-=500
        for _ in range(60): s.pg.evaluate(SYNC)
    def there(s,sel,most=1.2):
        """Films until something appears. If the computer is slow, it waits without filming."""
        n=0
        while not s.pg.locator(sel).count():
            if n<most*FPS: s.live(1/FPS);n+=1
            else:
                s.pg.wait_for_timeout(100);s.pg.clock.run_for(20);n+=1
                if n>most*FPS+600: raise RuntimeError('waited a minute for '+sel)
    def rect(s,sel,i=0):
        if isinstance(sel,(list,tuple)): return list(sel)
        b=s.pg.locator(sel).nth(i).bounding_box();return [b['x'],b['y'],b['width'],b['height']]
    def move(s,sel,dur=.65,at=(.5,.5),i=0):
        b=s.rect(sel,i) if not (isinstance(sel,tuple) and len(sel)==2) else [*sel,0,0];x1,y1=b[0]+b[2]*at[0],b[1]+b[3]*at[1];x0,y0=s.x,s.y;n=max(2,round(dur*FPS));bend=min(40,abs(x1-x0)*.08)
        if not s.n: s.shoot()
        for k in range(1,n+1): p=ease(k/n);s.x=x0+(x1-x0)*p;s.y=y0+(y1-y0)*p-bend*4*p*(1-p);s.add()
        s.pg.mouse.move(s.x,s.y);s.live(.13)
    def click(s,sel,after=.6,dur=.65,at=(.5,.5),i=0):
        s.move(sel,dur,at,i);s.clicks.append([round(s.t,3),s.x,s.y]);s.pg.mouse.down();s.live(.07);s.pg.mouse.up();s.live(after)
    def type(s,text,cps=15):
        for i,ch in enumerate(text):
            s.pg.keyboard.type(ch);s.keys.append(round(s.t,3));s.live(1/cps if i%4 else 1.5/cps)
    def scroll(s,to,dur=1.0):
        """to: a height of the page, or an element and how far below the top it should come to rest."""
        y0=s.pg.evaluate('scrollY');[m.update(to=min(m['to'],round(s.t,3))) for m in s.marks] # a mark stays where it is, so it ends when the page moves
        if isinstance(to,tuple): to=y0+s.rect(to[0])[1]-to[1]
        to=max(0,min(to,s.pg.evaluate('document.documentElement.scrollHeight-innerHeight')));n=round(dur*FPS)
        for k in range(1,n+1): s.pg.evaluate('y=>scrollTo({top:y,behavior:"instant"})',y0+(to-y0)*ease(k/n));s.live(1/FPS)
    def say(s,id): s.line=LINES[id];s.line_at=s.t-s.line['start']+.05;s.say_.append([id,round(s.line_at,3)]);s.busy=s.line_at+s.line['end']
    def word(s,w,n=1):
        hits=[a for a,x in s.line['words'] if x.lower().startswith(w.lower())];return s.line_at+hits[n-1]
    def moving(s):
        """Is anything on the page still on its way in? Endless animations do not count."""
        return s.pg.evaluate("()=>document.getAnimations().some(a=>Number.isFinite(Number(a.effect?.getComputedTiming().endTime))&&a.playState!=='finished')")
    def until(s,t,live=False):
        """Waits. The picture may only stand still once everything on the page has arrived, or a letter could stay missing."""
        n=0
        while not live and s.n and t-s.t>1e-6 and s.moving(): s.live(1/FPS);n+=1
        if n>9: print(f'  let the page finish for {n/FPS:.1f} s before {s.t:.1f}')
        d=t-s.t
        if d>1e-6: (s.live if live else s.hold)(d)
    def at(s,w,n=1,lead=0,live=False): s.until(s.word(w,n)-lead,live)
    def done(s,extra=.35,live=False): s.until(s.busy+extra,live)
    def cam(s,to=None,dur=1.0,pad=1.12,top=None):
        """Moves the camera to an element (or a box). Nothing means the whole screen."""
        if to is None: x,y,k=W/2,H/2,1
        else:
            b=s.rect(to);k=min(2.2,max(1,min(W/(b[2]*pad),H/(b[3]*pad))));x,y=b[0]+b[2]/2,b[1]+b[3]/2;x=min(W-W/2/k,max(W/2/k,x));y=min(H-H/2/k,max(H/2/k,y))
        s.cams.append([round(s.t,3),dur,round(x,1),round(y,1),round(k,3)])
    def mark(s,sel,sec,label='',i=0,pad=6,kind='box'): b=s.rect(sel,i);s.marks.append({'t':round(s.t,3),'to':round(s.t+sec,3),'r':[round(b[0]-pad,1),round(b[1]-pad,1),round(b[2]+2*pad,1),round(b[3]+2*pad,1)],'label':label,'kind':kind})
    def tag(s,text): s.tags.append([round(s.t,3),text])
    def save(s): (s.dir/'meta.json').write_text(json.dumps({'name':s.name,'long':round(s.t,3),'img':s.img,'cur':s.cur,'cams':s.cams,'marks':s.marks,'say':s.say_,'keys':s.keys,'clicks':s.clicks,'tags':s.tags},ensure_ascii=False),encoding='utf8');print(f'{s.name}: {s.t:.1f} s of film, {s.n} pictures, took {time.time()-s.began:.0f} s',flush=True)
def freeze(pg):
    """Stops the page's clock a moment ahead. On a busy computer that moment may already have passed, so it tries again with more room."""
    import datetime
    for room in (.3,1.5,5,15):
        try: pg.clock.pause_at(datetime.datetime.fromtimestamp(pg.evaluate('Date.now()')/1000+room).astimezone());break
        except Exception as x:
            if 'past' not in str(x) or room==15: raise
    pg.evaluate(SYNC)
class Replay:
    """Runs a check once for real and writes down what the app answered and when. Then the page gets the same answers at the same pace."""
    def __init__(s,desk,url,yes=False,to=None,first=None,most=90):
        s.states=[];t=time.time();j=desk.post('lab/jobs',{'url':url,'yes':yes});s.states.append((0,j))
        while not j['done'] and time.time()-t<most:
            time.sleep(.05);j=get(desk,'lab/jobs/'+j['id'])
            if json.dumps(j)!=json.dumps(s.states[-1][1]): s.states.append((time.time()-t,j))
        if to: k=to/max(.1,s.states[-1][0]);s.states=[(a*k,j) for a,j in s.states]
        if first:
            c=next(a for a,j in s.states if j.get('capture'));s.states=[(a/c*first if a<=c else first+min(.9,(a-c)*.05),j) for a,j in s.states];print('  answer after',round(c,1),'s')
        print('  check of',url,'took',round(time.time()-t,1),'s,',len(s.states),'answers')
    def on(s,cam):
        s.cam=cam;s.at=None
        def go(r):
            if r.request.method=='POST': s.at=len(cam.img)
            now=(len(cam.img)-(s.at or 0))/FPS;r.fulfill(status=201 if r.request.method=='POST' else 200,content_type='application/json',body=json.dumps([j for t,j in s.states if t<=now][-1]))
        cam.pg.route('**/api/v1/lab/jobs**',go)
class PatrolReplay:
    """The same for a patrol: it is run once for real, and the page gets the same counts, spread over the seconds the film has for it."""
    def __init__(s,desk,kind,rows,to):
        for go in range(6): # a busy computer would show a time that is not typical, so it waits a moment and runs again
            t=time.time();j=desk.post('patrols/jobs',{'category':kind,'rows':rows});s.states=[(0,j)]
            while not j['done']: time.sleep(.05);j=get(desk,'patrols/jobs/'+j['id']);s.states.append((time.time()-t,j)) if j!=s.states[-1][1] else None
            if s.states[-1][0]<12: break
            print('  slow patrol:',round(s.states[-1][0],1),'s',flush=True);time.sleep(15)
        s.took=s.states[-1][0];s.states=[(a*to/s.took,j) for a,j in s.states];s.was=get(desk,'patrols');s.was={**s.was,'patrols':[]};print('  patrol took',round(s.took,1),'s,',len(s.states),'answers, app says',get(desk,'patrols/'+j['patrol'])['seconds'],'s')
    def on(s,pg,cam):
        s.at=None
        def go(r):
            if r.request.method=='POST': s.at=len(cam.img)
            now=(len(cam.img)-(s.at or 0))/FPS;r.fulfill(status=201 if r.request.method=='POST' else 200,content_type='application/json',body=json.dumps([j for t,j in s.states if t<=now][-1]))
        pg.route('**/api/v1/patrols/jobs**',go);pg.route('**/api/v1/patrols',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(s.was)))
def get(desk,path):
    import urllib.request
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(desk.url+'/api/v1/'+path,headers={'Cookie':desk.cookie}),timeout=60) as f: return json.load(f)
