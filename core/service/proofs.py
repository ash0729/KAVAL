"""Evidence that an officer adds, links that an officer takes out, and everything about one website in one ZIP. Used by app.py.
A file is kept on this computer, never opened and never run by KAVAL. Nothing here is ever deleted: a file can only be withdrawn, with a reason."""
import hashlib,json,re
from pathlib import Path
from typing import Literal
from fastapi import File,Form,UploadFile
from fastapi.responses import Response
from pydantic import BaseModel,Field
from . import notices,rules,sheets
from .desk import need
from .store import now
KINDS={'png':'Picture','jpg':'Picture','jpeg':'Picture','webp':'Picture','gif':'Picture','pdf':'PDF','txt':'Text','csv':'Table','xlsx':'Table','docx':'Document','eml':'E-mail','msg':'E-mail','json':'Text','mp3':'Sound','wav':'Sound','m4a':'Sound','ogg':'Sound','opus':'Sound','mp4':'Video','webm':'Video','3gp':'Video'}
class Back(BaseModel): reason:str=Field(max_length=300)
class Wrong(BaseModel): what:Literal['clue','pair','out','site'];a:str=Field(min_length=1,max_length=400);b:str=Field('',max_length=400);batchId:str=Field('',max_length=40);reason:str=Field('',max_length=300)
def add(app,store,shots,folder,load,record):
    from .app import Problem
    folder=Path(folder)
    # ---- Evidence beside a complaint or a website ----
    def subject(scope,id,batchId):
        if scope=='site':
            if not app.state.site_profile(id): raise Problem(404,'not-found','KAVAL knows no site with this name.')
            return id
        record(load(batchId),id);return batchId+'|'+id
    def view(p): return {k:v for k,v in p.items() if k not in('scope','subject')}
    def listed(scope,s): return [view(p) for p in store.proofs(scope,s)]
    app.state.proofs=listed
    def body(p):
        """The saved file, only when it is still the one that was added."""
        try: b=(folder/p['sha256']).read_bytes()
        except OSError: return None
        return b if hashlib.sha256(b).hexdigest()==p['sha256'] else None
    def files(*subjects):
        """What goes into an evidence pack: the list, and each file that is still in order."""
        about,out=[],{}
        for scope,s in subjects:
            for p in store.proofs(scope,s):
                x={**view(p),'about':s.partition('|')[2] if scope=='case' else s}
                if p.get('sha256') and not p.get('withdrawn'):
                    b=body(p)
                    if b is None: x['problem']='The saved file is missing or was changed outside KAVAL, so it is not in this pack.'
                    else: x['file']=f'added-evidence/{p["id"]}-{p["name"]}';out[x['file']]=b
                about.append(x)
        return {'added-evidence.json':notices.dump(about),**out} if about else {}
    app.state.proof_files=files
    @app.get('/api/v1/proofs')
    def proofs(scope:Literal['site','case'],id:str,batchId:str='',u=need('read')): return listed(scope,subject(scope,id,batchId))
    @app.post('/api/v1/proofs')
    async def add_proof(scope:Literal['site','case']=Form(),id:str=Form(max_length=400),batchId:str=Form('',max_length=40),note:str=Form('',max_length=500),reference:str=Form('',max_length=200),file:UploadFile|None=File(None),u=need('decide')):
        s=subject(scope,id,batchId);note,reference=note.strip(),reference.strip();d={'note':note,'reference':reference}
        if file and file.filename:
            data=await file.read(sheets.MAX_BYTES+1);name=re.sub(r'[^\w .()\-]','_',Path(file.filename.replace('\\','/')).name).strip(' .')[-90:] or 'file';end=name.rsplit('.',1)[-1].lower() if '.' in name else ''
            if len(data)>sheets.MAX_BYTES: raise Problem(413,'too-large',f'This file is larger than {sheets.MAX_BYTES>>20} MB.',['file'])
            if not data: raise Problem(422,'cannot-read','This file is empty.',['file'])
            if end not in KINDS: raise Problem(422,'cannot-keep','KAVAL keeps pictures, PDF, office files, text, e-mails, sound and video. It does not keep programs or app files.',['file'])
            sha=hashlib.sha256(data).hexdigest()
            if any(p.get('sha256')==sha and not p.get('withdrawn') for p in store.proofs(scope,s)): raise Problem(409,'same','This file is already here.',['file'])
            folder.mkdir(parents=True,exist_ok=True)
            if not (folder/sha).exists(): (folder/sha).write_bytes(data)
            d.update(name=name,kind=KINDS[end],bytes=len(data),sha256=sha)
        elif len(reference)<3: raise Problem(422,'missing','Choose a file, or write where the evidence is kept.',['file'])
        if len(note)<3: raise Problem(422,'missing','Say in a few words what it shows.',['note'])
        store.add_proof(scope,s,d,u);return listed(scope,s)
    @app.get('/api/v1/proofs/{id}/file')
    def proof_file(id:str,u=need('download')):
        p=store.proof(id)
        if not p or not p.get('sha256'): raise Problem(404,'not-found','That file was not found.')
        b=body(p)
        if b is None: raise Problem(409,'changed','The saved file is missing or was changed outside KAVAL. It cannot be used as evidence.')
        store.log('download',{'what':'added evidence','ref':p['name'],'digest':p['sha256']},u);return Response(b,media_type='application/octet-stream',headers={'Content-Disposition':f'attachment; filename="{notices.plain_name(p["name"])}"'})
    @app.post('/api/v1/proofs/{id}/withdraw')
    def withdraw(id:str,d:Back,u=need('decide')):
        p=store.proof(id);reason=d.reason.strip()
        if not p: raise Problem(404,'not-found','That evidence was not found.')
        if p.get('withdrawn'): raise Problem(409,'changed','It was withdrawn already.')
        if len(reason)<3: raise Problem(422,'missing','Say why it is withdrawn.',['reason'])
        store.withdraw_proof(id,reason,u);return listed(p['scope'],p['subject'])
    # ---- Links that an officer took out ----
    def cuts(batchId):
        """What the rules leave out when they join complaints: links taken out in this set, and clues known to be fine in every set."""
        return [*store.cuts('set:'+batchId),*({'what':'clue','a':k,'b':'','known':True,**{x:s[x] for x in('reason','by','at')}} for k,s in sorted(store.says().items()) if s['state']=='genuine')]
    app.state.cuts=cuts
    def answer(d): return app.state.site_view(d.a) if d.what=='site' else load(d.batchId)
    @app.post('/api/v1/links/wrong')
    def wrong(d:Wrong,u=need('decide')):
        reason=d.reason.strip();a,b=(d.a,d.b) if d.what in('clue','out') else sorted((d.a,d.b))
        if len(reason)<3: raise Problem(422,'missing','Say why the link is wrong.',['reason'])
        if d.what=='site': there=any({l['a'],l['b']}=={a,b} for l in app.state.site_table()['links']);scope='sites'
        else:
            gs=load(d.batchId)['campaigns'];scope='set:'+d.batchId
            there=any(f'{k["type"]}|{k["value"]}'==a for g in gs for k in g['keys']) if d.what=='clue' else any(a in g['complaints'] for g in gs) if d.what=='out' else any({p['a'],p['b']}=={a,b} for g in gs for p in g['weakLinks'])
        if not there: raise Problem(404,'not-found','That link is no longer there. The page has been refreshed.')
        store.cut(scope,d.what,a,b if d.what in('pair','site') else d.what,reason,u);return answer(d)
    @app.post('/api/v1/links/restore')
    def restore(d:Wrong,u=need('decide')):
        a,b=(d.a,d.what) if d.what in('clue','out') else sorted((d.a,d.b))
        try: store.uncut('sites' if d.what=='site' else 'set:'+d.batchId,a,b,u)
        except KeyError: raise Problem(404,'not-found','That link was not taken out.')
        return answer(d)
    # ---- Everything about one website ----
    @app.get('/api/v1/sites/{host:path}/pack.zip')
    def pack(host:str,u=need('download')):
        p=app.state.site_view(host)
        if not p['opened']: raise Problem(422,'not-opened','Check this website first. Then there is something to save.')
        caps=store.captures(host);steps=[e for e in store.events(limit=100000) if e['data'].get('site')==host or e['kind']=='site check' and e['data'].get('capture') in {c['id'] for c in caps}]
        files={'website.json':notices.dump(p),'website.csv':notices.results_csv(rules.call('siteRows',[p])),'changes.csv':notices.results_csv(app.state.site_changes([host])),'red-flag-settings.yaml':app.state.risk_text().encode(),'history.json':notices.dump({'steps':steps,'historyFingerprint':store.last_hash()}),**files_for_site(host),**notices.captures(caps[:10],shots)}
        z=notices.zipped(files,f'KAVAL evidence pack for the website {host}. It holds the newest {min(10,len(caps))} of {len(caps)} checks. Nothing here has been sent or issued.')
        store.log('download',{'what':'website evidence pack','site':host,'digest':hashlib.sha256(z).hexdigest()},u);return Response(z,media_type='application/zip',headers={'Content-Disposition':f'attachment; filename="KAVAL-{re.sub("[^A-Za-z0-9.-]","_",host)[:60]}-evidence.zip"'})
    def files_for_site(host): return files(('site',host),*{('case',f'{c["batch"]}|{c["id"]}') for c in app.state.site_profile(host)['complaints'] if c.get('batch')})
