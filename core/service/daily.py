"""The daily search: names from the public record of new website certificates, patrolled for banking and trading. Used by app.py.
A browser trusts a secure website only when its certificate stands in a public record (Certificate Transparency). So a new scam site
leaves its name there, often before anybody has seen it. KAVAL reads names from that record and nothing else. It opens none of the sites.
It searches only after an officer said yes, only while KAVAL is open, and anyone who may check websites can stop it."""
import json,queue,re,secrets,subprocess,threading,time
from datetime import date,datetime,timedelta,timezone
from typing import Literal
from pydantic import BaseModel,Field
from . import connectors,net,rules
from .desk import need
from .store import now
IST=timezone(timedelta(hours=5,minutes=30));DAY=86_400_000;TILE=256 # the record keeps 256 certificates in one small file
AMOUNTS={'some':1_000_000,'more':5_000_000,'all':0};LINES=16;TRIES,AGAIN=3,1800 # 40 lines at once were too many for the record
NAME=re.compile(r'(?:\*\.)?(?=.{4,253}$)[a-z0-9_-]+(?:\.[a-z0-9_-]+)+')
class Plan(BaseModel): on:bool;yes:bool=False;hour:int=Field(9,ge=0,le=23);amount:Literal['some','more','all']='some';kinds:list[str]=Field(['banking','trading'],min_length=1,max_length=6)
class Once(BaseModel): yes:bool=False;amount:Literal['some','more','all']='some';kinds:list[str]=Field(['banking','trading'],min_length=1,max_length=6)
def path(n):
    """The record writes a number as a folder path: 1234067 is x001/x234/067."""
    p=[f'{n%1000:03}'];n//=1000
    while n: p.insert(0,f'x{n%1000:03}');n//=1000
    return '/'.join(p)
def lines(b):
    """The certificates in one file. A line that cannot be read is left out."""
    for l in b.split(b'\n'):
        try: x=json.loads(l) if l else None
        except ValueError: x=None
        if isinstance(x,dict) and isinstance(x.get('Timestamp'),int): yield x
def halves(day):
    """The record is split by the day a certificate ends. They last about 90 days now, and 45 days later on, so today's stand in one half or in two."""
    half=lambda d:f'{d.year}h1' if d<date(d.year,6,17) else f'{d.year}h2' if d<date(d.year,12,16) else f'{d.year+1}h1'
    return list(dict.fromkeys(half(day+timedelta(days=n)) for n in(45,89,90)))
def spread(total,want):
    """Numbers below total, evenly spread. The order jumps about, so a reading that stops early is still an even share."""
    want=min(total,want);start=secrets.randbelow(1000)/1000;all_=[min(total-1,int((i+start)*total/want)) for i in range(want)] if want<total else list(range(total))
    return [n for turn in(0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15) for n in all_[turn::16]]
class Reading:
    """Reads names from the last 24 hours of the record over a few open lines."""
    def __init__(self,line,clock=time.time,pause=5):
        self.line,self.clock,self.pause=line,clock,pause;self.give=None;self.lock=threading.Lock();self.stop=threading.Event();self.host='';self.todo=queue.SimpleQueue()
        self.read=self.of=self.certs=self.total=self.lost=0;self.first=self.last=0;self.rest=0;self.bad=self.good=0;self.lines=LINES;self.gave_up=''
    def page(self,c,p,tries=6):
        """One file. When the record is busy or silent, every line waits, each time longer, and then fewer of them go on."""
        while True:
            while (w:=self.rest-time.monotonic())>0:
                if self.stop.wait(min(w,1)): raise InterruptedError
            if self.stop.is_set(): raise InterruptedError
            try: b=c.page(p)
            except net.Refused: raise OSError('the public record has no safe address') from None
            except OSError as x:
                if isinstance(x,InterruptedError): raise
                with self.lock:
                    if time.monotonic()>=self.rest:
                        self.bad+=1;self.good=0;self.rest=time.monotonic()+min(60,self.pause*2**(self.bad-1))
                        if isinstance(x,net.Slower): self.lines=max(4,self.lines//2)
                    if self.bad>=tries: raise
                continue
            with self.lock:
                self.good+=1
                if self.good>50: self.bad=0
            return b
    def stamps(self,c,half,n):
        """When the certificates in one file were written down. A broken file has good ones beside it."""
        for m in(n,n-1,n-2,n+1):
            try: t=[x['Timestamp'] for x in lines(m>=0 and self.page(c,f'/{half}/tile/names/{path(m)}',3) or b'')]
            except ValueError: t=[]
            if t: return t
        raise ValueError('a part of the public record is missing')
    def since(self,c,half,top,want):
        """The first file that was written after a moment. The record grows evenly enough to guess and then guess better."""
        a,b=0,top-1;ta,tb=None,max(self.stamps(c,half,b))
        if tb<=want: return top
        n=max(0,b-70_000)
        for _ in range(40):
            t=max(self.stamps(c,half,n))
            if t<want: a,ta=n,t
            else: b,tb=n,t
            if b-a<=max(8,top//100_000) or b==0: break
            # Between two known points the answer lies on a line. Before the older one is known, look further back.
            n=a+int((b-a)*min(.98,max(.02,(want-ta)/(tb-ta)))) if ta else max(0,b-2*(top-b))
            if n in(a,b) and ta: n=(a+b)//2
        return b if b else 0
    def plan(self,amount):
        why='The public record did not answer.';today=datetime.fromtimestamp(self.clock(),timezone.utc).date()
        for host in net.RECORD:
            c=self.line(host);parts=[];self.bad=0;self.rest=0
            try:
                for half in halves(today):
                    b=self.page(c,f'/{half}/checkpoint',3)
                    if b is None: continue
                    top=int(b.split(b'\n')[1])//TILE
                    if top: first=self.since(c,half,top,int(self.clock()*1000)-DAY);parts.append((half,first,top-first))
                if any(p[2] for p in parts): self.host=host;break
                why='The public record holds nothing new from the last 24 hours.'
            except (OSError,ValueError,IndexError,KeyError,TypeError,AttributeError) as x:
                if isinstance(x,InterruptedError): raise
            finally: c.close()
        else: raise OSError(why)
        total=sum(p[2] for p in parts);self.total=total*TILE;self.bad=0;self.rest=0
        def place(n):
            for half,first,size in parts:
                if n<size: return half,first+n
                n-=size
        turns=spread(total,-(-amount//TILE) if amount else total);self.of=len(turns)
        for n in turns: self.todo.put(place(n))
    def worker(self,i):
        c=self.line(self.host)
        try:
            while i<self.lines and not self.stop.is_set():
                try: half,n=self.todo.get_nowait()
                except queue.Empty: return
                try: b=self.page(c,f'/{half}/tile/names/{path(n)}')
                except ValueError: b=None
                except InterruptedError: return
                except OSError as x: self.gave_up=str(x);self.stop.set();return
                out,times=[],[]
                for x in lines(b or b''):
                    times.append(x['Timestamp']);d=x.get('DNS');out.append(' '.join(h for h in (d if isinstance(d,list) else [])[:200] if isinstance(h,str) and NAME.fullmatch(h)))
                with self.lock:
                    self.read+=1;self.lost+=not times;self.certs+=len(out)
                    if times: self.first=min(self.first or times[0],*times);self.last=max(self.last,*times)
                    try: out and self.give('\n'.join(out)+'\n')
                    except (OSError,ValueError): self.gave_up=self.gave_up or 'KAVAL stopped reading.';self.stop.set();return
        finally: c.close()
    def run(self,amount,give):
        """give(text) gets the names of one certificate on each line of text."""
        self.give=give;self.plan(amount);ts=[threading.Thread(target=self.worker,args=(i,),daemon=True) for i in range(LINES)]
        for t in ts: t.start()
        for t in ts: t.join()
def add(app,store,data,known):
    from .app import Problem
    lock=threading.Lock();closing=threading.Event();box={'job':None}
    app.state.record_line=net.RecordLine;app.state.record_pause=5;app.state.clock=time.time;app.state.daily_pause=15;app.state.daily_amounts=AMOUNTS # a moment to settle after KAVAL opens
    def saved(key): return json.loads(store.recall(key) or 'null')
    def plan(): return saved('daily') or {'on':False,'hour':9,'amount':'some','kinds':['banking','trading'],'by':'','byId':'','since':0}
    def slot(p,later=False):
        """The last time a search should have started, or the next one, in India time."""
        t=datetime.fromtimestamp(app.state.clock(),IST);s=t.replace(hour=p['hour'],minute=0,second=0,microsecond=0)
        if s>t: s-=timedelta(days=1)
        return (s+timedelta(days=1) if later else s).timestamp()
    def running(): return box['job'] if box['job'] and not box['job']['done'] else None
    def view_job(j):
        r=j['reading'];n=j['names'];return {'id':j['id'],'daily':j['daily'],'by':j['by'],'kinds':j['kinds'],'amount':j['amount'],'read':r.read,'of':r.of,'certs':r.certs,'state':n,'waiting':r.rest>time.monotonic(),'stopping':r.stop.is_set(),'done':j['done'],'error':j['error'],'patrols':j['patrols'],'seconds':round(time.monotonic()-j['began'],1)}
    def view():
        p=plan();j=box['job'];return {'plan':{k:v for k,v in p.items() if k not in('byId','since')},'next':next_time(p),'job':view_job(j) if j else None,'last':saved('daily-last'),'trouble':saved('daily-trouble'),'off':off(),'hosts':list(net.RECORD)}
    def next_time(p):
        if not p['on'] or off(): return None
        t=saved('daily-trouble') or {};return iso(app.state.clock()) if due(p) else t['again'] if t.get('again') and t.get('slot')==slot(p) else iso(slot(p,True))
    def iso(t): return datetime.fromtimestamp(t,timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
    def off(): return 'record' in connectors.switched_off(store)
    def check_kinds(k):
        if off(): raise Problem(409,'switched-off','An administrator switched this connection off.')
        if set(k)-{x['id'] for x in rules.patrol_kinds()}: raise Problem(422,'invalid','Choose a category from the list.',['kinds'])
        return [x['id'] for x in rules.patrol_kinds() if x['id'] in k]
    def save(j,found,u):
        r=j['reading'];old=store.record_targets();said=store.finds([t['id'] for x in found for t in x['targets']]);fresh=[(x['category'],t) for x in found for t in x['targets'] if t['id'] not in old and (said.get(t['id']) or {}).get('state','open')=='open']
        about={'host':r.host,'certs':r.certs,'of':max(r.total,r.certs),'from':iso(r.first/1000) if r.first else '','to':iso(r.last/1000) if r.last else '','part':'stopped' if j['stopped'] else 'cut' if r.gave_up else '','lost':r.lost,'daily':j['daily']}
        new={t['id'] for _,t in fresh};kinds=[]
        for x in found:
            for t in x['targets']: t['before']=t['id'] in old
            j['patrols'][x['category']]=store.add_patrol({**x,'practice':False,'source':'record','name':'New website names','column':'','more':False,'warning':'','digest':'','seconds':round(time.monotonic()-j['began']),'record':about,'by':u['name']},u)
            kinds.append({'id':j['patrols'][x['category']],'category':x['category'],'label':x['label'],'targets':x['counts']['targets'],'fresh':sum(t['id'] in new for t in x['targets'])})
        store.note('daily-last',json.dumps({'at':now(),'kinds':kinds,'names':found[0]['counts']['read'] if found else 0,**about,'targets':sum(x['counts']['targets'] for x in found),'serious':sum(t['level']==3 for _,t in fresh),'fresh':len(fresh),'top':[{'kind':c,'name':t['lead']['value']} for c,t in sorted(fresh,key=lambda f:-f[1]['level'])[:3]],'seen':'' if fresh else 'nobody'},ensure_ascii=False));store.note('daily-trouble','null')
    def work(j,u):
        r=j['reading'];p=None
        try:
            rules.NODE=rules.NODE or rules._node()
            p=subprocess.Popen([rules.NODE,str(rules.CORE/'patrol-run.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            with lock: j['process']=p
            if closing.is_set(): return
            def listen():
                for line in p.stdout:
                    x=json.loads(line)
                    if 'state' in x: j['names']=x['state']
                    elif 'done' in x: j['found']=x['done']
            ear=threading.Thread(target=listen,daemon=True);ear.start()
            def give(text): p.stdin.write(text.encode())
            give(json.dumps({'record':True,'categories':j['kinds'],'results':known(),'weights':app.state.weights()[0]})+'\n')
            try: r.run(app.state.daily_amounts[j['amount']],give)
            except InterruptedError: pass
            p.stdin.close();ear.join(120)
            with lock:
                if closing.is_set(): return
                if not r.certs: raise OSError('You stopped the search before it read anything.' if j['stopped'] else 'The public record did not answer.')
                if r.gave_up and not j['stopped'] and r.read*10<r.of: raise OSError('The public record stopped answering.')
                if not j['found']: raise OSError('KAVAL could not finish reading the names.')
                save(j,j['found'],u)
        except Exception as x:
            why=str(x) if isinstance(x,OSError) and str(x)[:1].isupper() else 'The public record did not answer.' if isinstance(x,OSError) else 'The search stopped before it finished.'
            if not isinstance(x,OSError): app.state.last_error=repr(x)
            j['error']=why
            if j['daily'] and not j['stopped'] and not closing.is_set():
                t=saved('daily-trouble') or {};n=t.get('tries',0)+1 if t.get('slot')==j['daily'] else 1
                store.note('daily-trouble',json.dumps({'at':now(),'why':why,'slot':j['daily'],'tries':n,'again':iso(app.state.clock()+AGAIN) if n<TRIES else ''},ensure_ascii=False))
        finally:
            with lock:
                if p:
                    try: p.stdin.close()
                    except OSError: pass
                    if p.poll() is None: p.kill()
                # Closed in the middle, by a person or by a power cut: the day is not marked, so KAVAL searches again when it opens.
                if j['daily'] and not closing.is_set(): store.note('daily-done',json.dumps(j['daily']))
                j['done']=True
    def begin(kinds,amount,u,daily=0):
        with lock:
            if running(): raise Problem(429,'busy','A search is already running. Wait for it, or stop it first.')
            j=box['job']={'id':secrets.token_hex(8),'by':u['name'],'kinds':kinds,'amount':amount,'daily':daily,'began':time.monotonic(),'names':None,'found':None,'patrols':{},'error':None,'done':False,'stopped':False,'process':None}
            j['reading']=Reading(app.state.record_line,app.state.clock,app.state.record_pause)
        threading.Thread(target=work,args=(j,u),name='daily-search',daemon=True).start();return j
    @app.get('/api/v1/daily')
    def see(u=need('read')): return view()
    @app.post('/api/v1/daily')
    def agree(d:Plan,u=need('lab')):
        old=plan();kinds=check_kinds(d.kinds) if d.on else []
        if d.on and not d.yes: raise Problem(422,'needs-yes','Say yes first. The search goes online once a day.',['yes'])
        if not d.on:
            if old['on']: store.remember('daily',json.dumps({**old,'on':False},ensure_ascii=False),'daily search off',{'why':'Turned off by '+u['name']},u)
            return view()
        store.remember('daily',json.dumps({'on':True,'hour':d.hour,'amount':d.amount,'kinds':kinds,'by':u['name'],'byId':u['id'],'since':app.state.clock()},ensure_ascii=False),'daily search on',{'hour':d.hour,'amount':d.amount,'kinds':kinds},u);store.note('daily-trouble','null');return view()
    @app.post('/api/v1/daily/run')
    def once(d:Once,u=need('lab')):
        kinds=check_kinds(d.kinds)
        if not d.yes: raise Problem(422,'needs-yes','Say yes first. The search goes online.',['yes'])
        begin(kinds,d.amount,u);return view()
    @app.post('/api/v1/daily/stop')
    def stop(u=need('lab')):
        with lock:
            j=running()
            if j and not j['reading'].stop.is_set(): j['stopped']=True;j['reading'].stop.set();store.log('search stopped',{'read':j['reading'].certs,'daily':bool(j['daily'])},u)
        return view()
    @app.post('/api/v1/daily/seen')
    def seen(u=need('decide')):
        x=saved('daily-last')
        if x and not x['seen']: x['seen']=u['name'];store.note('daily-last',json.dumps(x,ensure_ascii=False));store.log('search read',{'patrols':[k['id'] for k in x['kinds']]},u)
        return view()
    def due(p):
        """The start time of the search that should run now, or 0."""
        s=slot(p);t=saved('daily-trouble') or {}
        if not p['on'] or s<=p['since']: return 0
        if t.get('slot')==s: return s if t['again'] and iso(app.state.clock())>=t['again'] else 0
        return s if s>(saved('daily-done') or 0) else 0
    def loop():
        if closing.wait(app.state.daily_pause): return
        while not closing.is_set():
            try:
                p=plan();s=0 if off() else due(p)
                # Switched off by the administrator while it reads: it stops within seconds and keeps what was read.
                with lock:
                    j=running() if off() else None
                    if j and not j['reading'].stop.is_set(): j['stopped']=True;j['reading'].stop.set()
                if s and not running():
                    who=app.state.people.get(p['byId']);u={'id':p['byId'],'name':'Daily search for '+p['by']}
                    if not who or not who['active'] or 'lab' not in who['can']: store.remember('daily',json.dumps({**p,'on':False},ensure_ascii=False),'daily search off',{'why':p['by']+' can no longer check websites'},u)
                    else: begin(p['kinds'],p['amount'],u,s)
            except Exception as x: app.state.last_error=repr(x)
            closing.wait(2)
    def start(): threading.Thread(target=loop,name='daily-timer',daemon=True).start()
    def end():
        closing.set()
        with lock:
            j=running()
            if j:
                j['error']='KAVAL was closed.';j['reading'].stop.set()
                if j['process']: j['process'].kill()
    return start,end
