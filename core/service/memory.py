"""What KAVAL remembers about each clue, from every file opened so far. Used by app.py.
It reads each file once, keeps a short list of what was named there, and never sends any of it anywhere."""
import hashlib,json
from typing import Literal
from pydantic import BaseModel,Field
from . import connectors,rules
from .desk import need
from .store import Conflict
class Word(BaseModel): batchId:str=Field('',max_length=40);kind:str=Field(max_length=20);value:str=Field(max_length=300);state:Literal['genuine','watch','clear'];reason:str=Field('',max_length=300);expectedVersion:int=Field(0,ge=0)
RULES=hashlib.sha256(b''.join(p.read_bytes() for p in sorted(rules.CORE.glob('*.js')))).hexdigest()[:16]
def add(app,store,load):
    from .app import Problem
    here,made={},{}
    def files():
        """{file: [what each complaint names]}. Worked out once for each file, and again only after a rule or an officer's mark changed."""
        out={}
        for b in store.batches():
            id=b['id'];marks=store.marks(id);key=RULES+hashlib.sha256(json.dumps(marks,sort_keys=True).encode()).hexdigest()[:16]
            if here.get(id,('',))[0]!=key:
                rows=store.read_file(id,key)
                if rows is None:
                    raw=store.batch(id)['rows'];rows=rules.call('fileMemory',raw,{'marks':marks})
                    for x,r in zip(rows,raw): x['story']=hashlib.sha256(r['story'].encode()).hexdigest()[:16]
                    store.keep_file(id,key,rows)
                here[id]=(key,rows)
            out[id]={'name':b['name'],'at':b['created'],'rows':here[id][1]}
        return out
    app.state.files_read=files
    def papers():
        """Papers that a second person approved, and the clues they are about."""
        out={}
        for p in store.papers():
            d=p['data'];c=d.get('content') or {}
            if p['state'] not in('approved','old') or p['kind']=='notice': continue # notices are about sites, and the Websites page counts them
            keys=['payment|'+x['value'] for x in c.get('ids',[])]+['account|'+str(x.get('number','')) for x in c.get('statements',[])] if p['kind']=='request' else [x['kind']+'|'+x['value'] for x in c.get('clues',[])]
            for k in keys: out.setdefault(k,[]).append({'what':'Bank request' if p['kind']=='request' else 'Package','ref':p['ref'],'at':d.get('approvedAt') or p['at']})
        return out
    def look(id):
        """Everything known from before about the clues of one file. Worked out again only when something was written since."""
        k=(id,store.version())
        if made.get('key')!=k:
            all=files()
            if id not in all: raise Problem(404,'not-found','That set of complaints was not found.')
            mine={r['id']:r['keys'] for r in all[id]['rows']};same={(r['id'],r['story']) for r in all[id]['rows']};want={x for v in mine.values() for x in v};others={};seen=set()
            for b,f in sorted(all.items(),key=lambda x:x[1]['at'],reverse=True):
                if b==id: continue
                for r in f['rows']:
                    if (r['id'],r['story']) in same or (r['id'],r['story']) in seen: continue # the same complaint in two files is still one complaint
                    seen.add((r['id'],r['story']))
                    for x in r['keys']:
                        if x in want: others.setdefault(x,[]).append({'id':r['id'],'batch':b,'name':f['name'],'at':f['at']})
            sites={p['host']:p['status'] for p in app.state.site_table()['sites'] if 'site|'+p['host'] in want}
            made.update(key=k,answer=rules.call('known',{'mine':mine,'others':others,'records':[r for r in store.source_records(connectors.switched_off(store)) if r['kind']+'|'+r.get('value','') in want],'i4c':store.checks(),'papers':papers(),'says':store.says(),'sites':sites,'watchlist':rules.listed()}))
        return made['answer']
    app.state.known=look
    @app.get('/api/v1/batches/{id}/known')
    def known(id:str,u=need('read')): return look(id)
    @app.post('/api/v1/known')
    def say(d:Word,u=need('decide')):
        """An officer's word on one clue: known to be fine, or watch for it. It holds for every file, also later ones."""
        reason=d.reason.strip();says=store.says()
        if d.batchId and not store.batch(d.batchId): raise Problem(404,'not-found','That set of complaints was not found.')
        if d.state=='clear' and says.get(d.kind+'|'+d.value,{}).get('state') not in('genuine','watch'): raise Problem(404,'not-found','There is nothing to take back.')
        if d.state!='clear' and not any(d.kind+'|'+d.value in r['keys'] for f in files().values() for r in f['rows']): raise Problem(404,'not-found','No complaint names that clue.')
        if d.state=='genuine' and len(reason)<3: raise Problem(422,'missing','Say how you know it is fine.',['reason'])
        try: store.say_clue(d.kind,d.value,d.state,reason,d.expectedVersion,u)
        except Conflict: raise Problem(409,'changed','Someone else said something about this clue. The page has been refreshed.')
        return look(d.batchId) if d.batchId else {'ok':True}
