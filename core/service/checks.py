"""Live site checks, the local AI switch, changeable weights, marks on clues, timed trials and result files. Used by app.py."""
import csv,hashlib,io,json,re,secrets,threading,time
from concurrent.futures import ThreadPoolExecutor
from typing import Literal
from fastapi.responses import JSONResponse,Response
from pydantic import BaseModel,Field
from . import lab,notices,reader,rules
from .desk import need
from .store import now
class Go(BaseModel): url:str=Field(max_length=2000);yes:bool=False
class Weights(BaseModel): weights:dict[str,int]=Field(max_length=60)
class Mark(BaseModel):
    batchId:str;id:str;key:str=Field(max_length=120);state:Literal['confirmed','rejected','edited','added','cleared'];kind:str=Field('',max_length=20);value:str=Field('',max_length=300);start:int=Field(-1,ge=-1);end:int=Field(-1,ge=-1);reason:str=Field('',max_length=300)
class Look(BaseModel): batchId:str
class Trial(BaseModel): way:Literal['hand','kaval'];seconds:float=Field(gt=0,lt=3600);wrong:int=Field(0,ge=0,le=50);case:str=Field('',max_length=80)
STEPS={'address':'Reading the address','age':'Asking who registered and hosts it','scanner':'Opening it as a scanner','phone':'Opening it as a phone','compare':'Comparing the two pages','picture':'Reading the picture with local AI'}
def add(app,store,shots,data,load,record,forget):
    from .app import Problem
    file=data/'weights.yaml';jobs={};lock=threading.Lock();pool=ThreadPoolExecutor(2,thread_name_prefix='site-check');kept={}
    # ---- Weights: a plain text file anyone can read ----
    def weights():
        """Reads the file again only after it changed. A change made outside KAVAL is written in the history."""
        if not file.exists(): file.write_text(rules.call('weightsText',{}),encoding='utf8',newline='\n')
        raw=file.read_bytes();d=hashlib.sha256(raw).hexdigest()
        with lock:
            if kept.get('digest')!=d:
                x=rules.call('parseWeights',raw.decode('utf8','replace'));old=json.loads(store.recall('weights') or 'null');first=rules.call('parseWeights','')['weights']
                if (old or first)!=x['weights']: store.remember('weights',json.dumps(x['weights']),'weights changed',{'changes':changes(old or first,x['weights']),'where':'in the file, outside KAVAL'})
                kept.update(digest=d,**x)
            return kept['weights'],kept['wrong']
    def changes(a,b): return [f'{k}: {a.get(k)} to {v}' for k,v in b.items() if a.get(k)!=v]
    app.state.weights=weights
    def shown(): w,wrong=weights();first=rules.call('parseWeights','')['weights'];return {'weights':w,'first':first,'wrong':wrong,'file':str(file),'text':file.read_text(encoding='utf8',errors='replace')}
    @app.get('/api/v1/weights')
    def see_weights(u=need('read')): return shown()
    @app.post('/api/v1/weights')
    def set_weights(d:Weights,u=need('tune')):
        old,_=weights();new={**old,**d.weights};text=rules.call('weightsText',new);back=rules.call('parseWeights',text)
        if back['wrong'] or back['weights']!=new: raise Problem(422,'invalid','Use 0, 1, 2 or 3 for a sign. "Be careful" must not need more than "Do not trust".',['weights'])
        c=changes(old,new)
        if c:
            file.write_text(text,encoding='utf8',newline='\n')
            with lock: kept.update(digest=hashlib.sha256(file.read_bytes()).hexdigest(),weights=new,wrong=[]);store.remember('weights',json.dumps(new),'weights changed',{'changes':c},u)
        return shown()
    # ---- The local AI switch ----
    @app.get('/api/v1/ai')
    def ai_state(u=need('read')): return reader.state()
    @app.post('/api/v1/ai/start')
    def ai_start(u=need('read')): return reader.start()
    # ---- Live site checks ----
    def look_at_picture(c,step,u):
        """Second part of a check. The AI reads the name on the picture, then the same rules judge once more."""
        v=c['views']['phone'];v=v if v.get('ok') else c['views']['scanner']
        if not v.get('ok') or c['result']['status'] in('gone','unknown'): step('picture','skip','Nothing to read');return
        s=reader.state()['state']
        if s not in('ready','waking'): step('picture','skip','The local AI is off. The rules do not need it.');return
        step('picture','now','Waking up the local AI. The first time takes about a minute.' if s=='waking' else '')
        if not reader.wait_until_awake(): step('picture','skip','The local AI did not start in time.');return
        step('picture','now','');got=reader.name_on((shots/(v['sha256']+'.png')).read_bytes())
        if got['status']!='ok': step('picture','skip',got['reason']);return
        c['picture']=got;c['judged']=lab.judge(c,weights()[0]);store.add_picture(c,u);step('picture','ok','It reads: '+got['name'] if 0<len(got['name'].split())<7 else 'It found no clear name on the page')
    def work(j,u):
        def step(id,state,text):
            with lock:
                for s in j['steps']:
                    if s['id']==id: s.update(state=state,text=text or s['text'],at=round(time.monotonic()-j['began'],1))
        try:
            c=lab.visit(j['url'],shots,online=j['yes'],step=step,weights=weights()[0],turn=app.state.turn(j['url']),**app.state.hooks());store.add_capture(c,u);j['capture']=json.loads(json.dumps(c));look_at_picture(c,step,u);j['capture']=c
        except lab.LabError as x: j['error']={'code':x.code,'message':str(x)}
        except Exception as x: j['error']={'code':'failed','message':'The test browser stopped before it finished. Try again.'};app.state.last_error=repr(x)
        finally: j['done']=True
    app.state.lookup=app.state.about=None # tests put their own address book here
    app.state.hooks=lambda:{'lookup':app.state.lookup,**({'ask':app.state.about} if app.state.about else {})}
    def turn(url):
        try: return store.looked(lab.parse(url)[1])
        except lab.LabError: return 0
    app.state.turn=turn
    @app.post('/api/v1/lab/jobs')
    def begin(d:Go,u=need('lab')):
        try: url,host,practice=lab.parse(d.url)
        except lab.LabError as x: raise Problem(422,'not-allowed',str(x),['url'])
        if not practice and not d.yes: raise Problem(422,'needs-yes','This is a real website. Say yes to opening it first.',['yes'])
        with lock:
            for k in [k for k,j in jobs.items() if j['done'] and time.monotonic()-j['began']>900]: del jobs[k]
            if sum(not j['done'] for j in jobs.values())>=4: raise Problem(429,'busy','Four checks are already running. Wait for one to finish.')
            id=secrets.token_hex(8);j=jobs[id]={'id':id,'by':u['id'],'url':d.url.strip(),'host':host,'real':not practice,'yes':d.yes,'began':time.monotonic(),'steps':[{'id':k,'label':v,'state':'wait','text':'','at':0} for k,v in STEPS.items() if not practice or k!='age'],'capture':None,'error':None,'done':False}
        pool.submit(work,j,u);return JSONResponse(view(j),201)
    def view(j):
        with lock: return {**{k:j[k] for k in ('id','url','host','real','capture','error','done')},'steps':[dict(s) for s in j['steps']],'seconds':round(time.monotonic()-j['began'],1)}
    @app.get('/api/v1/lab/jobs/{id}')
    def progress(id:str,u=need('lab')):
        j=jobs.get(id)
        if not j or j['by']!=u['id']: raise Problem(404,'not-found','That check was not found.')
        return view(j)
    # ---- What an officer says about one clue ----
    @app.post('/api/v1/marks')
    def mark(d:Mark,u=need('decide')):
        b=store.batch(d.batchId);row=next((r for r in b['rows'] if r['id']==d.id),None) if b else None
        if not row: raise Problem(404,'not-found','That complaint was not found.')
        reason=d.reason.strip();plain=rules.call('withMarks',rules.call('extractFindings',row),{},row);keys={f'{f["kind"]}:{f["start"]}:{f["end"]}':f for f in plain};f=keys.get(d.key)
        if d.state=='cleared':
            if d.key not in store.marks(d.batchId).get(d.id,{}): raise Problem(404,'not-found','There is no mark to take away.')
            m=None
        elif d.state=='added':
            got=rules.call('readClue',d.kind,d.value)
            if not got: raise Problem(422,'invalid','KAVAL cannot read that as a phone number, payment ID or site. Check the spelling.',['value'])
            if not 0<=d.start<d.end<=len(row['story']): raise Problem(422,'invalid','Point at the words in the complaint.',['start'])
            if d.key!=f'new:{got["kind"]}:{d.start}:{d.end}': raise Problem(422,'invalid','That clue could not be matched to the complaint.',['key'])
            m={'state':'added','kind':got['kind'],'value':got['value'],'start':d.start,'end':d.end,'reason':reason}
        else:
            if not f: raise Problem(409,'changed','That clue is no longer there. The page has been refreshed.')
            m={'state':d.state,'kind':f['kind'],'value':f['value'],'start':f['start'],'end':f['end'],'reason':reason}
            if d.state=='rejected' and len(reason)<3: raise Problem(422,'missing','Say why it is wrong.',['reason'])
            if d.state=='edited':
                got=rules.call('readClue',f['kind'],d.value)
                if not got or got['kind']!={'whatsapp':'phone'}.get(f['kind'],f['kind']): raise Problem(422,'invalid','KAVAL cannot read that as the same kind of clue. Check the spelling.',['value'])
                if got['value']==f['value']: raise Problem(422,'invalid','That is what KAVAL already read. Press Confirm instead.',['value'])
                m.update(value=got['value'],was=f['value'])
        store.mark(d.batchId,d.id,d.key,m,u);forget(d.batchId);return load(d.batchId)
    @app.post('/api/v1/cases/{id}/point')
    def point(id:str,d:Look,u=need('decide')):
        """The AI points at words. The rules read the value. An officer confirms it."""
        r=record(load(d.batchId),id);got=reader.point_at(r['story'])
        if got is None: raise Problem(503,'no-ai','The local AI is not running. Turn it on, or add the clue by hand.')
        out=[];low=r['story'].lower()
        for g in got:
            at=low.find(g['words'].lower());v=next((x for k in dict.fromkeys([g['kind'],'payment','site','phone']) if (x:=rules.call('readClue',k,g['words']))),None) if at>=0 else None;end=at+len(g['words'])
            if at<0: out.append({**g,'state':'not there'});continue
            had=next((f for f in r['findings'] if f['kind']!='url' and (v and f['value']==v['value'] or f.get('sourceField','story')=='story' and f['start']<end and at<f['end'])),None)
            if had: out.append({**g,'state':'known','value':had['value']});continue
            out.append({**g,'words':r['story'][at:end],'start':at,'end':end,'state':'new' if v else 'unclear','kind':v['kind'] if v else {'payment':'upi','site':'domain'}.get(g['kind'],g['kind']),'value':v['value'] if v else ''})
        return {'model':reader.MODEL,'pointed':out}
    # ---- Timed trials ----
    @app.get('/api/v1/trials')
    def trials(u=need('read')): return store.trials()
    @app.post('/api/v1/trials')
    def trial(d:Trial,u=need('decide')): store.add_trial({'way':d.way,'seconds':round(d.seconds,1),'wrong':d.wrong,'case':d.case},u);return store.trials()
    # ---- Everything in one file ----
    def table(batchId):
        b=load(batchId);caps={}
        for c in reversed(store.captures()): caps[c['host']]=c
        return b,rules.call('resultRows',b['rows'],b['campaigns'],b['decisions'],{h:{'title':(c.get('judged') or c['result'])['title'],'at':c['at']} for h,c in caps.items()},{'known':rules.call('knownWords',app.state.known(batchId)),'earlier':{i:f'{x["name"]}, {x["at"][:10]}, '+('the same words' if x['same'] else 'other words')+(f'. {x["state"]} by {x["by"]}' if x.get('state') else '') for i,x in b['earlier'].items()}})
    @app.get('/api/v1/batches/{id}/results.{kind}')
    def results(id:str,kind:Literal['xlsx','csv'],u=need('download')):
        b,t=table(id);body=notices.results_book(b,t) if kind=='xlsx' else notices.results_csv(t);store.log('download',{'what':'results','file':b['name'],'digest':hashlib.sha256(body).hexdigest()},u);name=re.sub(r'[^A-Za-z0-9_-]+','_',b['name'].rsplit('.',1)[0])[:50]
        return Response(body,media_type='text/csv' if kind=='csv' else 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers={'Content-Disposition':f'attachment; filename="KAVAL-results-{name}.{kind}"'})
