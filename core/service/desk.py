"""Sign-in, connections, I4C look-ups, disagreements, map file, papers and history. Used by app.py."""
import csv,hashlib,io,json,re,secrets,zipfile
from pathlib import Path
from typing import Literal
from fastapi import Depends,File,Request,UploadFile
from fastapi.responses import JSONResponse,Response
from pydantic import BaseModel,Field
from . import connectors,money,notices,people,rules,sheets
from .store import Conflict,now
class SetUp(BaseModel): mode:Literal['practice','own'];name:str=Field('',max_length=200);username:str=Field('',max_length=60);password:str=Field('',max_length=400)
class SignIn(BaseModel): username:str=Field(max_length=200);password:str=Field(max_length=400)
class Unlock(BaseModel): password:str=Field(max_length=400)
class LockTime(BaseModel): minutes:int
class NewPassword(BaseModel): old:str=Field(max_length=400);password:str=Field(max_length=400)
class Person(BaseModel): name:str=Field(max_length=200);username:str=Field(max_length=60);role:str=Field(max_length=20);rank:str=Field('',max_length=60);password:str=Field(max_length=400)
class Change(BaseModel): active:bool|None=None;role:str|None=Field(None,max_length=20);rank:str|None=Field(None,max_length=60);reset:bool=False
class Switch(BaseModel): on:bool
class Answer(BaseModel): kind:Literal['payment','phone','site'];value:str=Field(max_length=300);outcome:Literal['found','not found','could not check'];ref:str=Field('',max_length=60);note:str=Field('',max_length=500)
class Settle(BaseModel): batchId:str;id:str=Field(max_length=400);basis:str=Field(max_length=20000);trust:str=Field('',max_length=120);reason:str=Field('',max_length=500)
class Package(BaseModel): batchId:str;group:str=Field('',max_length=80);purpose:str=Field('',max_length=80);unit:str=Field('',max_length=120);detail:str=Field('clues',max_length=10);why:str=Field('',max_length=300);approver:str=Field('',max_length=20)
class Handed(BaseModel): to:str=Field(max_length=120);expectedVersion:int=Field(ge=1)
class Verdict(BaseModel): answer:Literal['approve','return'];note:str=Field('',max_length=500);expectedVersion:int=Field(ge=1)
def need(right):
    """Every action names the right it needs. The server decides, whatever the screen shows."""
    from .app import Problem
    def check(request:Request):
        u=request.state.person
        if right not in u['can']:
            request.app.state.store.log('refused',{'what':right,'path':request.url.path[:120]},u);raise Problem(403,'not-allowed',f'Your role, {u["roleName"]}, cannot do this.',[right])
        return u
    check.right=right;return Depends(check)
def cookie(request): return 'kaval_'+request.headers.get('host','').rsplit(':',1)[-1]
def add(app,store,shots,papers_dir,key,load,record,gate):
    from .app import Problem
    who=app.state.people;kept={}
    def signed_in(request,token,p):
        r=JSONResponse(state(p));r.set_cookie(cookie(request),token,httponly=True,samesite='strict',path='/');return r
    def state(p): return {'setup':who.empty(),'user':p,'lockAfter':who.idle()//60,'practice':[{**x,'roleName':people.ROLES[x['role']][0],'about':people.ROLES[x['role']][1],'password':people.PRACTICE['password']} for x in people.PRACTICE['people']] if who.practising() else []}
    # ---- Sign-in ----
    @app.get('/api/v1/session')
    def session(request:Request):
        l=None if request.state.person else who.locked(request.cookies.get(cookie(request)))
        return {**state(request.state.person),'locked':{k:l[k] for k in ('username','name','roleName','practice')} if l else None}
    @app.post('/api/v1/session/lock')
    def lock(request:Request): p=request.state.person;who.lock_screen(request.cookies.get(cookie(request),''),p);return {'locked':True}
    @app.post('/api/v1/session/unlock')
    def unlock(d:Unlock,request:Request): return state(who.unlock(request.cookies.get(cookie(request)),d.password))
    @app.post('/api/v1/setup')
    def setup(d:SetUp,request:Request):
        with app.state.setup_lock:
            if not who.empty(): raise Problem(409,'done','KAVAL is already set up. Sign in instead.')
            if d.mode=='practice': who.set_up_practice();return state(None)
            who.add(d.name,d.username,'admin','',d.password,None,must=False)
        token,p=who.sign_in(d.username,d.password);return signed_in(request,token,p)
    @app.post('/api/v1/session')
    def sign_in(d:SignIn,request:Request): token,p=who.sign_in(d.username,d.password);return signed_in(request,token,p)
    @app.post('/api/v1/session/end')
    def sign_out(request:Request):
        t=request.cookies.get(cookie(request),'');p=request.state.person or who.locked(t)
        if p: who.sign_out(t,p)
        r=JSONResponse(state(None));r.delete_cookie(cookie(request),path='/');return r
    @app.post('/api/v1/session/password')
    def password(d:NewPassword,request:Request): who.change_password(request.state.person,d.old,d.password,request.cookies.get(cookie(request),''));return state(who.get(request.state.person['id']))
    @app.get('/api/v1/people')
    def everyone(u=need('people')): return {'people':who.all(),'roles':[{'id':k,'name':v[0],'about':v[1],'can':sorted(v[2])} for k,v in people.ROLES.items()],'ranks':people.RANKS,'lock':who.idle()//60,'locks':people.LOCKS}
    @app.post('/api/v1/lock-time')
    def lock_time(d:LockTime,u=need('people')): who.lock_after(d.minutes,u);return {'minutes':d.minutes}
    @app.post('/api/v1/people')
    def new_person(d:Person,u=need('people')): return JSONResponse(who.add(d.name,d.username,d.role,d.rank,d.password,u),201)
    @app.post('/api/v1/people/{id}')
    def change_person(id:str,d:Change,u=need('people')):
        try: return who.update(id,u,d.active,d.role,d.rank,d.reset)
        except KeyError: raise Problem(404,'not-found','That person was not found.')
    @app.get('/api/v1/approvers')
    def approvers(u=need('read')): return [{'id':p['id'],'name':p['name'],'rank':p['rank']} for p in who.all() if p['active'] and 'approve' in p['can'] and p['id']!=u['id']]
    # ---- Connections ----
    def off(): return connectors.switched_off(store)
    def source(id):
        if id not in connectors.FILES: raise Problem(404,'not-found','No such connection.')
        return connectors.FILES[id]
    @app.get('/api/v1/sources')
    def dashboard(u=need('read')):
        o=off();return {'connections':[c.show(store,o) for c in connectors.ALL],'recent':[{k:e[k] for k in ('at','kind','data')} for e in store.events() if e['kind'] in ('source file','source file removed','import','connection switched')][:8]}
    def take(c,name,data,u):
        if c.id in off(): raise Problem(409,'switched-off','An administrator switched this connection off.')
        records,warnings,left=c.read(name,data);id,new=store.add_source(c.id,name,hashlib.sha256(data).hexdigest(),records,left,warnings,u)
        return JSONResponse({'file':id,'repeat':not new,'records':len(records),'leftOut':left,'warnings':warnings[:20]},201 if new else 200)
    @app.post('/api/v1/sources/{id}/file')
    async def give(id:str,file:UploadFile=File(),u=need('source')):
        from starlette.concurrency import run_in_threadpool
        data=await file.read(sheets.MAX_BYTES+1);name=re.sub(r'[^\w .()\-]','_',Path((file.filename or 'file').replace('\\','/')).name)[:100]
        try: return await run_in_threadpool(take,source(id),name,data,u)
        except sheets.SheetError as x: raise Problem(422,'cannot-read',str(x))
    @app.post('/api/v1/sources/{id}/practice')
    def practice_file(id:str,u=need('source')): c=source(id);return take(c,f'Practice {c.name.lower()}.csv',c.practice(),u)
    @app.get('/api/v1/sources/{id}/sample.csv')
    def sample_file(id:str,u=need('read')): return Response(b'\xef\xbb\xbf'+source(id).practice(),media_type='text/csv',headers={'Content-Disposition':f'attachment; filename="KAVAL-{id}-sample.csv"'})
    @app.get('/api/v1/sources/{id}/facts')
    def facts(id:str,u=need('read')): return rules.call('maskMoney',[r for r in store.source_records() if r['source']==source(id).id][:500])
    @app.post('/api/v1/sources/files/{id}/remove')
    def remove(id:str,u=need('source')):
        try: store.remove_source(id,u)
        except KeyError: raise Problem(404,'not-found','That file was not found.')
        return {'removed':id}
    @app.post('/api/v1/sources/{id}/switch')
    def switch(id:str,d:Switch,u=need('switch')):
        c=next((c for c in connectors.ALL if c.id==id and c.can_switch),None)
        if not c: raise Problem(404,'not-found','No such connection.')
        store.setting('off:'+id,'no' if d.on else 'yes',u,{'source':id,'name':c.name,'state':'on' if d.on else 'off'});return c.show(store,off())
    # ---- What other sources add to the open complaints ----
    # Lines of a bank statement stay out of here. Only money.py reads them.
    def others(): return [r for r in store.source_records(off()) if r['kind']!='transfer']
    def given(batch):
        caps={}
        for c in store.captures(): caps.setdefault(c['host'],{'id':c['id'],'host':c['host'],'at':c['at'],'live':c['live']})
        return {'results':batch['rows'],'records':others(),'checks':store.checks(),'captures':list(caps.values()),'watchlist':rules.listed(),'settled':store.settled(batch['batchId']),'now':now()}
    def intel(id):
        k=(id,store.version())
        if k not in kept:
            if len(kept)>6: kept.clear()
            kept[k]=rules.call('intel',given(load(id)))
        return kept[k]
    app.state.intel=intel
    def mine_or_hidden(c,u): return c if c['state']!='waiting' or c['byId']==u['id'] else {k:c[k] for k in ('id','kind','value','state','at','by','byId')}
    @app.get('/api/v1/intel')
    def other_sources(batchId:str,u=need('read')):
        # A first I4C answer stays hidden from everyone else, so the second look-up is a real one.
        x=intel(batchId);return {**x,'checks':[mine_or_hidden(c,u) for c in store.checks()],'records':[r for r in others() if not money.private(r)]}
    @app.post('/api/v1/checks')
    def answer(d:Answer,u=need('i4c')):
        if rules.call('tidyClue',d.kind,d.value)!=d.value: raise Problem(422,'invalid','That is not a clue KAVAL can look up.',['value'])
        ref,note=d.ref.strip(),d.note.strip()
        if d.outcome=='found' and len(ref)<3: raise Problem(422,'missing','Type the record number you saw.',['ref'])
        if d.outcome=='could not check' and len(note)<5: raise Problem(422,'missing','Say why it could not be checked.',['note'])
        try: return store.answer_check(d.kind,d.value,d.outcome,ref,note,u)
        except Conflict: raise Problem(409,'same-person','You already looked this up. A different person must do the second look-up.')
    @app.post('/api/v1/disagreements')
    def settle(d:Settle,u=need('settle')):
        x=next((x for x in intel(d.batchId)['disagreements'] if x['id']==d.id),None)
        if not x: raise Problem(404,'not-found','That disagreement is gone. The page has been refreshed.')
        if x['basis']!=d.basis: raise Problem(409,'changed','A source changed while you were reading. Look again before you decide.')
        if x['level']=='stop' and 'settle-serious' not in u['can']: raise Problem(403,'not-allowed','This one is serious, so a supervisor must settle it.',['settle-serious'])
        trust,reason=d.trust.strip(),d.reason.strip()
        if trust and trust not in {c['source'] for c in x['claims']}|{'None of them'}: raise Problem(422,'invalid','Choose one of the sources.',['trust'])
        if trust and len(reason)<5: raise Problem(422,'missing','Say how you know.',['reason'])
        store.settle(d.batchId,d.id,x['basis'],trust,reason,x['subject']['value'],u);return next(x for x in intel(d.batchId)['disagreements'] if x['id']==d.id)
    @app.get('/api/v1/places.geojson')
    def places(batchId:str,type:str='',group:str='',since:str='',until:str='',u=need('download')):
        b=load(batchId);o={'type':type[:40],'group':group[:80],'from':since[:10],'to':until[:10],'records':others()};p=rules.call('places',b['rows'],o);filters={k:v for k,v in o.items() if v and k!='records'}
        g=rules.call('geojson',p,{'made':now(),'set':b['name'],'filters':filters});body=json.dumps(g,ensure_ascii=False,indent=1).encode();store.log('download',{'what':'map file','file':b['name'],'digest':hashlib.sha256(body).hexdigest(),'filters':filters},u)
        return Response(body,media_type='application/geo+json',headers={'Content-Disposition':'attachment; filename="KAVAL-places.geojson"'})
    # ---- Papers: made by one person, approved by another ----
    def brief(p):
        d=p['data'];return {'ref':p['ref'],'kind':p['kind'],'state':p['state'],'version':p['version'],'at':p['at'],'batchId':p['batch'],'subject':p['subject'],'title':d.get('url') or d.get('title',''),'maker':d.get('maker') or d.get('reviewer',''),'makerId':d.get('makerId',''),'approver':d.get('approver',''),'note':d.get('note',''),'decidedAt':d.get('decidedAt',''),'code':p['code'],'ground':d.get('ground') or d.get('purpose',''),'reference':d.get('reference',''),'delivered':d.get('delivered')}
    def paper(ref):
        p=store.paper(ref)
        if not p: raise Problem(404,'not-found','No such paper.')
        return p
    def approver(id,u):
        a=who.get(id) if id else None;return a if a and a['active'] and 'approve' in a['can'] else None
    def package_facts(d,u,a):
        b=load(d['batchId']);g=next((g for g in b['campaigns'] if g['id']==d['group']),None);ids=g['complaints'] if g else [];state=lambda i:b['decisions'].get(i,{}).get('state');yes=[i for i in ids if state(i)=='Flagged'];no=[i for i in ids if state(i)=='Dismissed']
        facts={'complaints':len(ids),'flagged':len(yes),'dismissed':len(no),'waiting':len(ids)-len(yes)-len(no),'disagreements':[x for x in intel(d['batchId'])['disagreements'] if set(x['complaints'])&set(yes)]}
        return b,g,yes,no,rules.call('checkPackage',{**d,'maker':u['name'],'approver':a['name'] if a else ''},facts)
    same_request=money.add(app,store,load,need,off,approver,brief)
    @app.get('/api/v1/papers')
    def papers(u=need('read')): return [brief(p) for p in store.papers()]
    @app.post('/api/v1/packages/check')
    def check_package(d:Package,u=need('package')): return package_facts(d.model_dump(),u,approver(d.approver,u))[4]
    @app.post('/api/v1/packages')
    def make_package(d:Package,u=need('package')):
        f=d.model_dump();a=approver(d.approver,u);b,g,yes,no,ok=package_facts(f,u,a)
        if not ok['ready'] or a['id']==u['id']: raise Problem(422,'not-ready','This package is not ready.',[i['id'] for i in ok['items'] if i['status']!='pass'])
        ref='KIP-'+now()[:10].replace('-','')+'-'+secrets.token_hex(3).upper()
        data={**f,'ref':ref,'at':now(),'title':f'{len(yes)} complaints, {g["lead"]}','maker':u['name'],'makerId':u['id'],'approver':a['name'],'approverId':a['id'],'rank':a['rank'],'batchName':b['name'],'batchDigest':b['digest'],'content':rules.call('packageContent',given(b),g,yes,no,d.detail)}
        return JSONResponse(brief(store.add_paper(ref,'package',d.batchId,g['id'],data,u)),201)
    def same(p,u):
        """Has anything changed since the paper was made? The approver must sign what is true now."""
        if p['kind']=='request': return same_request(p,u)
        d=p['data'];b,g,yes,no,ok=package_facts(d,{'name':d['maker']},u)
        fresh=rules.call('packageContent',given(b),g,yes,no,d['detail']) if g and yes else None
        return ok,bool(fresh) and notices.canonical(fresh)==notices.canonical(d['content'])
    @app.get('/api/v1/papers/{ref}/details')
    def one_paper(ref:str,u=need('read')):
        p=paper(ref);d=p['data'];out={**brief(p),'details':{k:v for k,v in d.items() if k not in ('content','evidence')}}
        if p['kind']=='package': out['content']=d['content']
        if p['kind']=='request': out['content']=money.on_screen(d['content'])
        if p['code']: out['qr']=notices.qr_svg(f'KAVAL {ref} {p["code"]}')
        if p['state']=='waiting':
            who_signs=u if 'approve' in u['can'] and u['id']!=d['makerId'] else approver(d['approverId'],u)
            if p['kind']=='notice': r,c,g=gate(d,d['reviewer'],who_signs);out['checks']=g;out['capture']=c;out['stale']=False
            else: ok,still=same(p,who_signs);out['checks']=ok;out['stale']=not still
        return out
    @app.post('/api/v1/papers/{ref}/decide')
    def decide(ref:str,v:Verdict,u=need('approve')):
        p=paper(ref);d=p['data'];note=v.note.strip()
        if p['state']!='waiting' or p['version']!=v.expectedVersion: raise Problem(409,'changed','Someone already decided this paper. It has been refreshed.')
        if d['makerId']==u['id']: raise Problem(403,'own-paper','You made this paper, so someone else must approve it.')
        done={**d,'approver':u['name'],'approverId':u['id'],'rank':u['rank'],'decidedAt':now()}
        try:
            if v.answer=='return':
                if len(note)<5: raise Problem(422,'missing','Say what needs to change.',['note'])
                return brief(store.decide_paper(ref,v.expectedVersion,'returned',{**done,'note':note},u,note=note))
            done['approvedAt']=done['decidedAt']
            if p['kind']=='notice':
                r,c,g=gate(d,d['reviewer'],u)
                if not g['ready']: raise Problem(422,'not-ready','This notice cannot be approved. '+next(i['label']+': '+i['reason'] for i in g['items'] if i['status']!='pass'),[i['id'] for i in g['items'] if i['status']!='pass'])
                done['capture']=app.state.capture_facts(c);done['site']=app.state.site_facts(c['host'],d['ground']);done['fingerprint']=notices.fingerprint(done);code=notices.make_code(key,ref,done['fingerprint']);x=intel(p['batch']);names={k['value'] for k in x['clues'] if r['id'] in k['ids']}
                parts={'checks':g,'complaint':{**r,'decision':load(p['batch'])['decisions'].get(r['id'])},'captures':[c],'website':app.state.site_profile(c['host']),'added':app.state.proof_files(('site',c['host']),('case',p['batch']+'|'+r['id'])),'history':[e for e in store.events(limit=100000) if e['data'].get('ref')==ref or e['data'].get('batch')==p['batch'] and e['data'].get('id')==r['id']],'intel':{'clues':[k for k in x['clues'] if k['value'] in names],'disagreements':[k for k in x['disagreements'] if r['id'] in k['complaints']]}}
                file=notices.notice_pack(done,code,parts,store.last_hash(),shots)
            else:
                ok,still=same(p,u)
                if not ok['ready']: raise Problem(422,'not-ready',f'This {p["kind"]} cannot be approved. '+next(i['label']+': '+i['reason'] for i in ok['items'] if i['status']!='pass'),[i['id'] for i in ok['items'] if i['status']!='pass'])
                if not still: raise Problem(409,'stale',f'Something changed after this {p["kind"]} was made. Return it, so it can be made again.')
                done['fingerprint']=notices.fingerprint(done);code=notices.make_code(key,ref,done['fingerprint']);file=(money.request_zip if p['kind']=='request' else notices.package)(done,code,store.last_hash())
            papers_dir.mkdir(parents=True,exist_ok=True);(papers_dir/(ref+'.zip')).write_bytes(file)
            out=store.decide_paper(ref,v.expectedVersion,'approved',done,u,code,hashlib.sha256(file).hexdigest());return {**brief(out),'qr':notices.qr_svg(f'KAVAL {ref} {code}'),'fingerprint':done['fingerprint']}
        except Conflict: raise Problem(409,'changed','Someone already decided this paper. It has been refreshed.')
    @app.post('/api/v1/papers/{ref}/delivered')
    def delivered(ref:str,d:Handed,u=need('notice')):
        """KAVAL sends nothing. A person says who they handed the paper to, and the three-hour clock starts."""
        p=paper(ref);to=d.to.strip()
        if len(to)<3: raise Problem(422,'missing','Say who received it.',['to'])
        if p['data'].get('delivered'): raise Problem(409,'changed','This was already marked as handed over.')
        try: return brief(store.delivered(ref,d.expectedVersion,to,u))
        except Conflict: raise Problem(409,'changed','Only an approved paper can be handed over. The page has been refreshed.')
    def ready(ref):
        p=paper(ref)
        if p['state'] not in ('approved','old'): raise Problem(409,'not-approved','A second person has not approved this yet, so there is no file.')
        return p
    @app.get('/api/v1/papers/{ref}.zip')
    def paper_zip(ref:str,u=need('download')):
        p=ready(ref);f=papers_dir/(ref+'.zip')
        if not p['file_sha'] or not f.is_file(): raise Problem(404,'not-found','This paper has no ZIP.')
        data=f.read_bytes()
        if hashlib.sha256(data).hexdigest()!=p['file_sha']: store.log('changed file found',{'ref':ref},u);raise Problem(409,'changed','The copy on this computer was changed outside KAVAL, so it will not be handed out.')
        store.log('download',{'what':{'notice':'evidence ZIP','request':'request ZIP'}.get(p['kind'],'package ZIP'),'ref':ref,'digest':p['file_sha']},u);return Response(data,media_type='application/zip',headers={'Content-Disposition':f'attachment; filename="{ref}{"-evidence" if p["kind"]=="notice" else ""}.zip"'})
    @app.get('/api/v1/papers/{ref}.docx')
    def paper_docx(ref:str,u=need('download')):
        p=ready(ref)
        if p['kind']!='notice': raise Problem(404,'not-found','The summary is inside the ZIP.')
        store.log('download',{'what':'notice draft','ref':ref},u);return Response(notices.docx(p['data'],p['code'],shots),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',headers={'Content-Disposition':f'attachment; filename="{ref}-DRAFT.docx"'})
    @app.get('/api/v1/papers/{ref}.pdf')
    def paper_pdf(ref:str,u=need('download')):
        p=ready(ref);f=papers_dir/(ref+'.zip')
        if p['kind']!='notice' or not f.is_file() or hashlib.sha256(f.read_bytes()).hexdigest()!=p['file_sha']: raise Problem(404,'not-found','There is no PDF for this paper.')
        with zipfile.ZipFile(f) as z:
            if 'notice.pdf' not in z.namelist(): raise Problem(404,'not-found','This paper was made before KAVAL could make a PDF. Use the Word file.')
            data=z.read('notice.pdf')
        store.log('download',{'what':'notice draft, PDF','ref':ref},u);return Response(data,media_type='application/pdf',headers={'Content-Disposition':f'attachment; filename="{ref}-DRAFT.pdf"'})
    @app.post('/api/v1/papers/check-file')
    async def check_file(file:UploadFile=File(),u=need('read')):
        """Someone sends a ZIP back. Is it exactly the one this KAVAL made? If not, which file was changed?"""
        data=await file.read(sheets.MAX_BYTES+1)
        if len(data)>sheets.MAX_BYTES: raise Problem(413,'too-large','This file is larger than 5 MB.')
        p=store.paper_by_file(hashlib.sha256(data).hexdigest())
        if p: return {'result':'same','paper':brief(p)}
        ref=notices.ref_inside(data);p=store.paper(ref) if ref else None;f=papers_dir/(ref+'.zip') if p else None
        if not p or not f.is_file() or hashlib.sha256(f.read_bytes()).hexdigest()!=p['file_sha']: return {'result':'unknown'}
        try: x=notices.compare_zip(data,f.read_bytes())
        except Exception: return {'result':'unknown'}
        return {'result':'changed' if any(x.values()) else 'repacked','paper':brief(p),**x}
    # ---- History ----
    def events(u,person='',kind=''):
        full='history' in u['can'];all_=store.events(limit=100000)
        return full,[e for e in all_ if (full or e['data'].get('byId')==u['id']) and (not person or e['data'].get('by')==person) and (not kind or e['kind']==kind)]
    @app.get('/api/v1/history')
    def history(person:str='',kind:str='',page:int=0,u=need('read')):
        full,e=events(u,person,kind);every=events(u)[1];size=60
        return {'events':e[max(0,page)*size:(max(0,page)+1)*size],'total':len(e),'size':size,'full':full,'check':store.check_history(),'people':sorted({x['data']['by'] for x in every if x['data'].get('by')}),'kinds':sorted({x['kind'] for x in every})}
    @app.get('/api/v1/history/has')
    def history_has(hash:str,u=need('read')):
        h=hash.strip().lower();e=next((e for e in store.events(limit=100000) if e['hash']==h),None) if re.fullmatch('[0-9a-f]{64}',h) else None
        return {'found':bool(e),'check':store.check_history()['ok'],**({'at':e['at'],'n':e['n']} if e else {})}
    @app.get('/api/v1/history.csv')
    def history_csv(u=need('history')):
        store.log('download',{'what':'history'},u);f=io.StringIO();w=csv.writer(f);w.writerow(['Step','When (UTC)','What','Who','Details','Previous fingerprint','Fingerprint'])
        safe=lambda v:"'"+v if v[:1] in '=+-@\t\r' else v
        for e in reversed(store.events(limit=100000)): w.writerow([e['n'],e['at'],safe(e['kind']),safe(e['data'].get('by','')),json.dumps({k:v for k,v in e['data'].items() if k not in ('by','byId')},ensure_ascii=False),e['previous'],e['hash']])
        return Response(b'\xef\xbb\xbf'+f.getvalue().encode(),media_type='text/csv',headers={'Content-Disposition':'attachment; filename="KAVAL-history.csv"'})
