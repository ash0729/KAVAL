"""Patrols: a very long list of names or posts, read for one category, and the short list that an officer looks at. Used by app.py.
The reading is done by core/patrol-run.cjs with the same rules as the page. Nothing here opens a site or goes online.
What a patrol finds is kept apart from complaints. It never leads to a notice by itself."""
import json,secrets,subprocess,threading,time
from typing import Literal
from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel,Field
from . import rules
from .desk import need
from .store import Conflict
MOST_ROWS,MOST_BYTES,PART=1_000_000,400_000_000,4_000_000
LONGEST,QUIET=600,90 # seconds: for one reading, and for an upload that stopped arriving
class Begin(BaseModel): category:str=Field(max_length=20);rows:int=Field(0,ge=0,le=MOST_ROWS);name:str=Field('',max_length=200);size:int=Field(0,ge=0)
class Link(BaseModel): id:str=Field(max_length=120);batchId:str=Field(max_length=80);on:bool=True
class Say(BaseModel): state:Literal['kept','rejected','open'];reason:str=Field('',max_length=500);expectedVersion:int=Field(0,ge=0)
def add(app,store,data,load):
    from .app import Problem
    box=data/'patrol-in';jobs={};lock=threading.Lock()
    # A list is deleted as soon as it was read. This removes one that a power cut left behind.
    if box.exists():
        for f in box.glob('*.part'): f.unlink(missing_ok=True)
    def busy(): return [j for j in jobs.values() if not j['done']]
    def drop(j,why=None):
        j['done']=True;j['error']=j['error'] or why
        if j['file']: j['file'].unlink(missing_ok=True)
    def known():
        """The clues of every open complaint, each complaint once. A post that repeats one of them is worth a look."""
        rows={}
        for b in store.batches():
            for r in load(b['id'])['rows']: rows[(r['id'],r['story'])]={k:r.get(k) for k in('id','type','payee','contact','role','findings','watchlist','story')}
        return list(rows.values())
    kept={}
    def finding(x,t): return {'lead':t['lead'],'category':x['category'],'label':x['label'],'signs':[s['label'] for s in t['signs']],'sites':t['sites'][:50],'clues':[c['kind']+'|'+c['value'] for c in t['clues'] if not c.get('common')]}
    def earlier(patrol,id):
        x=store.patrol(patrol);t=next((t for t in x['targets'] if t['id']==id),None) if x else None
        return finding(x,t) if t else None
    store.number_old_finds(earlier)
    def finds():
        """Every numbered finding, with the complaints that name one of its clues now."""
        out=store.numbered()
        if not out: return out
        k=store.version()
        if kept.get('key')!=k:
            where={}
            for b in store.batches():
                for r in load(b['id'])['rows']: where.setdefault(r['id'],b['id'])
            kept.update(key=k,where=where,clues={a:x['ids'] for a,x in rules.call('knownClues',known())})
        for x in out: x['suggest']=[{'id':i,'batch':kept['where'][i]} for i in dict.fromkeys(i for c in x['clues'] for i in kept['clues'].get(c,[]))][:20]
        return out
    app.state.patrol_finds=finds
    def work(j,u):
        try:
            ask={'category':j['category'],'rows':j['rows'],'file':str(j['file'] or ''),'name':j['name'],'results':known(),'weights':app.state.weights()[0]}
            rules.NODE=rules.NODE or rules._node()
            p=subprocess.Popen([rules.NODE,str(rules.CORE/'patrol-run.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            with lock: j['process']=p;stopped=j['done']
            if stopped: p.kill()
            late=threading.Timer(LONGEST,p.kill);late.start()
            try:
                p.stdin.write(json.dumps(ask).encode());p.stdin.close();found=None
                for line in p.stdout:
                    x=json.loads(line)
                    if 'state' in x: j['state']=x['state']
                    elif 'error' in x: raise ValueError(x['error'])
                    else: found=x['done']
                p.wait(10)
            finally: late.cancel();p.poll() is None and p.kill()
            # Saving and stopping cannot both happen: whichever comes first holds the lock.
            with lock:
                if j['done']: return # stopped by the officer
                if not found: raise ValueError('KAVAL stopped reading before the end. Try a shorter list.')
                j['state']={**found['counts'],'of':j['rows'] or j['size'],'at':j['size']};j['patrol']=store.add_patrol({**found,'by':u['name']},u);drop(j)
        except ValueError as x: j['error']=j['error'] or str(x)
        except Exception as x:
            if not j['error']: j['error']='The patrol stopped before it finished. Try again.';app.state.last_error=repr(x)
        finally:
            with lock: drop(j)
    def view(j): return {'id':j['id'],'category':j['category'],'name':j['name'],'rows':j['rows'],'size':j['size'],'got':j['got'],'state':j['state'],'patrol':j['patrol'],'error':j['error'],'done':j['done'],'seconds':round(time.monotonic()-j['began'],1)}
    def mine(id,u):
        j=jobs.get(id)
        if not j or j['by']!=u['id']: raise Problem(404,'not-found','That patrol was not found.')
        return j
    def shown(id):
        x=store.patrol(id)
        if not x: raise Problem(404,'not-found','That patrol was not found.')
        said=store.finds([t['id'] for t in x['targets']]);numbers={f['find']:f['number'] for f in store.numbered()}
        for t in x['targets']:
            s=said.get(t['id'])
            if s: t['said']={k:s[k] for k in('state','reason','by','at','version')};t['said']['number']=numbers.get(t['id'],'');t['said']['new']=[g['label'] for g in t['signs'] if g['id'] not in s['basis']] if s['state']=='rejected' else []
        return x
    @app.get('/api/v1/patrols')
    def patrols(u=need('read')): return {'patrols':store.patrols(),'most':MOST_ROWS,'running':[view(j) for j in busy() if j['by']==u['id']]}
    @app.post('/api/v1/patrols/jobs')
    def begin(d:Begin,u=need('lab')):
        if d.category not in {k['id'] for k in rules.patrol_kinds()}: raise Problem(422,'invalid','Choose a category from the list.',['category'])
        if bool(d.rows)==bool(d.size): raise Problem(422,'invalid','Choose the practice pile or a file of your own.',['rows'])
        if d.size>MOST_BYTES: raise Problem(422,'too-large','This file is larger than 400 MB. Split it and patrol each part.',['size'])
        with lock:
            for k,j in list(jobs.items()):
                if not j['done'] and j['size'] and j['got']<j['size'] and time.monotonic()-j['heard']>QUIET: drop(j,'The file stopped arriving.')
                if j['done'] and time.monotonic()-j['began']>900: del jobs[k]
            if busy(): raise Problem(429,'busy','Another patrol is still reading. Wait for it, or stop it first.')
            id=secrets.token_hex(8);t=time.monotonic();j=jobs[id]={'id':id,'by':u['id'],'category':d.category,'rows':d.rows,'name':d.name.strip()[:120] or 'List','size':d.size,'got':0,'file':None,'began':t,'heard':t,'state':None,'patrol':None,'error':None,'done':False,'process':None}
            if d.size: box.mkdir(exist_ok=True);j['file']=box/(id+'.part');j['file'].touch()
        if d.rows: threading.Thread(target=work,args=(j,u),name='patrol',daemon=True).start()
        return JSONResponse(view(j),201)
    @app.post('/api/v1/patrols/jobs/{id}/part')
    async def part(id:str,at:int,request:Request,u=need('lab')):
        """The file arrives in pieces, so no single upload is large."""
        j=mine(id,u);body=await request.body()
        with lock:
            if j['done'] or not j['file']: raise Problem(409,'closed',j['error'] or 'This patrol was stopped.')
            if at!=j['got']: raise Problem(409,'order','A piece of the file came in the wrong order. Start again.')
            if not body or len(body)>PART or j['got']+len(body)>j['size']: raise Problem(422,'invalid','The file is not as long as KAVAL was told. Start again.')
            with j['file'].open('ab') as f: f.write(body)
            j['got']+=len(body);j['heard']=time.monotonic();full=j['got']==j['size']
        if full: threading.Thread(target=work,args=(j,u),name='patrol',daemon=True).start()
        return view(j)
    @app.get('/api/v1/patrols/jobs/{id}')
    def progress(id:str,u=need('lab')): return view(mine(id,u))
    @app.post('/api/v1/patrols/jobs/{id}/stop')
    def stop(id:str,u=need('lab')):
        j=mine(id,u)
        with lock:
            if not j['done']:
                j['error']='You stopped this patrol. Nothing was saved.';j['done']=True
                if j['process']: j['process'].kill()
                else: drop(j)
        return view(j)
    @app.get('/api/v1/patrols/finds')
    def see_finds(u=need('read')): return finds()
    @app.post('/api/v1/patrols/finds/{number}/link')
    def link(number:str,d:Link,u=need('decide')):
        if not any(f['number']==number for f in store.numbered()): raise Problem(404,'not-found','That finding was not found.')
        if d.on and (not any(b['id']==d.batchId for b in store.batches()) or not any(r['id']==d.id for r in load(d.batchId)['rows'])): raise Problem(404,'not-found','That complaint was not found.')
        store.link_find(number,d.batchId,d.id,d.on,u);return finds()
    @app.get('/api/v1/patrols/{id}')
    def one(id:str,u=need('read')): return shown(id)
    @app.post('/api/v1/patrols/{id}/targets/{target}')
    def say(id:str,target:str,d:Say,u=need('decide')):
        x=store.patrol(id);t=next((t for t in x['targets'] if t['id']==target),None) if x else None;reason=d.reason.strip()
        if not t: raise Problem(404,'not-found','That target was not found.')
        if d.state=='rejected' and len(reason)<3: raise Problem(422,'missing','Say in a few words why it is not a scam.',['reason'])
        try: store.say_find(target,{'state':d.state,'reason':reason,'basis':[s['id'] for s in t['signs']],'lead':t['lead'],'category':x['category'],'patrol':id,'finding':finding(x,t)},d.expectedVersion,u)
        except Conflict: raise Problem(409,'changed','Someone else answered for this target. The list has been refreshed. Read it and answer again.')
        return next(t for t in shown(id)['targets'] if t['id']==target)
    def end():
        with lock:
            for j in busy():
                if j['process']: j['process'].kill()
                j['error']='KAVAL was closed.'
    return end,known
