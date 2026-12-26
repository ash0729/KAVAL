"""Police cases: one case, one folder, its records, and questions about them. Used by app.py.
This part works without a network and without the patrol. It never changes a file in a case folder."""
import hashlib,json,re,threading,time
from pathlib import Path
from typing import Literal
from fastapi import File,UploadFile
from fastapi.responses import JSONResponse,Response
from pydantic import BaseModel,Field
from . import casepapers,reader,records,rules
from .casestore import Cases
from .desk import need
from .store import Conflict,now
class NewCase(BaseModel): number:str=Field(max_length=60);station:str=Field('',max_length=120);district:str=Field('',max_length=60);incident:str=Field('',max_length=10);description:str=Field('',max_length=2000);known:str=Field('',max_length=200);folder:str=Field('',max_length=400)
class Details(BaseModel): station:str=Field('',max_length=120);district:str=Field('',max_length=60);incident:str=Field('',max_length=10);description:str=Field('',max_length=2000);known:str=Field('',max_length=200);expectedVersion:int=Field(ge=1)
class Which(BaseModel): files:list[str]=Field(max_length=2000)
class Kind(BaseModel): kind:Literal['cdr','ipdr','caf','bank','other']
class Question(BaseModel): question:str=Field(max_length=500)
class Paper(BaseModel): kind:Literal['telecom','bank','report','summary','template'];fields:dict=Field(default_factory=dict)
RULES='KAVAL rules 10.0'
def add(app,store,data):
    from .app import Problem
    cases=Cases(store);worker=records.Worker();papers=data/'case-papers';forms=data/'templates';practice=data/'practice-cases';jobs={};seen={};lock=threading.Lock()
    app.state.end_cases=worker.stop;own=(data.resolve(),rules.CORE.parent.resolve())
    def mine(id,u):
        c=cases.get(id)
        if not c or c['person']!=u['id'] and u['role']!='supervisor': raise Problem(404,'not-found','That case was not found.')
        return c
    def fold(f):
        try: return records.folder(f,() if practice.resolve() in Path(f).resolve().parents else own)
        except records.RecordError as x: raise Problem(422,'folder',str(x),['folder'])
        except (OSError,ValueError): raise Problem(422,'folder','There is no such folder on this computer.',['folder'])
    kinds=lambda:rules._once('recordKinds')
    named=lambda f:{**f,'kindName':kinds().get(f.get('kind'),'Other')}
    ready=lambda id:[f for f in cases.files(id) if f.get('readSha')]
    key=lambda id,fs:id+':'+hashlib.sha256(json.dumps([[f['id'],f['readAt']] for f in fs]).encode()).hexdigest()[:16]
    def details(d):
        day=d['incident'].strip()
        if day and (not re.fullmatch(r'\d{4}-\d\d-\d\d',day) or day>now()[:10]): raise Problem(422,'missing','The day of the incident is not right.',['incident'])
        known=[re.sub(r'[\s()+-]','',x) for x in casepapers.split(d['known'])]
        if any(not re.fullmatch(r'\d{8,15}',x) for x in known): raise Problem(422,'missing','Write phone numbers only, with a comma between two of them.',['known'])
        return {'station':' '.join(d['station'].split()),'district':' '.join(d['district'].split()),'incident':day,'description':d['description'].strip(),'known':[x[-10:] if len(x) in (11,12) else x for x in known]}
    # ---- Cases ----
    @app.get('/api/v1/dossiers')
    def every(u=need('case')):
        return {'cases':[{**{k:c[k] for k in ('id','number','station','district','incident','created','touched','owner')},'mine':c['person']==u['id'],'files':len(fs:=cases.files(c['id'])),'read':sum(1 for f in fs if f.get('readSha')),'asked':len(cases.chat(c['id'],500)),'here':Path(c['folder']).is_dir()} for c in cases.all(None if u['role']=='supervisor' else u['id'])]}
    @app.get('/api/v1/dossiers/folders')
    def folders(path:str='',u=need('case')):
        try: return records.places(path[:400])
        except records.RecordError as x: raise Problem(422,'folder',str(x),['folder'])
    def open_case(number,folder,rest,u):
        number=' '.join(number.split())
        if len(number)<2: raise Problem(422,'missing','Write the crime number.',['number'])
        if cases.by(number=number): raise Problem(409,'taken','A case with this number is already here.',['number'])
        p=fold(folder);old=next((c for c in cases.all() if Path(c['folder'])==p or Path(c['folder']) in p.parents or p in Path(c['folder']).parents),None)
        if old: raise Problem(409,'taken','This folder already belongs to another case. One folder holds one case.',['folder'])
        return cases.add(number,str(p),rest,u)
    @app.post('/api/v1/dossiers')
    def new_case(d:NewCase,u=need('case')):
        x=d.model_dump()
        for k,what in (('station','police station'),('district','district')):
            if len(x[k].strip())<2: raise Problem(422,'missing',f'Write the {what}.',[k])
        c=open_case(d.number,d.folder,details(x),u);scan(c,u);return JSONResponse(view(c,u),201)
    @app.post('/api/v1/dossiers/practice')
    def practice_cases(u=need('case')):
        """Writes the invented folders once, opens both cases and reads them, so a new officer can try everything."""
        first=None
        for p in rules.call('practiceCases'):
            tail='' if not (o:=cases.by(number=p['number'])) or o['person']==u['id'] else ' '+u['username'];c=cases.by(number=p['number']+tail)
            if not c:
                box=practice/(p['folder']+tail);box.mkdir(parents=True,exist_ok=True)
                for f in p['files']: write_practice(box,f)
                c=cases.add(p['number']+tail,str(box.resolve()),{k:p[k] for k in ('station','district','incident','description','known')},u)
            scan(c,u);begin(c,[f['id'] for f in cases.files(c['id']) if f['state']=='waiting'],u,wait=True);first=first or c
        return JSONResponse(view(cases.get(first['id']),u),201)
    @app.get('/api/v1/dossiers/{id}')
    def one(id:str,u=need('case')):
        c=mine(id,u)
        # Reading a case is a step too. Coming back within half an hour is the same visit.
        if time.monotonic()-seen.get((id,u['id']),-1e9)>1800: store.log('case looked at',{'case':c['number'],'caseId':id},u)
        seen[id,u['id']]=time.monotonic();return view(c,u)
    @app.post('/api/v1/dossiers/{id}')
    def change(id:str,d:Details,u=need('case')):
        x=d.model_dump();v=x.pop('expectedVersion')
        try: return view(cases.edit(mine(id,u),details(x),v,u),u)
        except Conflict: raise Problem(409,'changed','Someone changed this case in another window. Open it again.')
    def view(c,u):
        files=[named(f) for f in cases.files(c['id'])];j=jobs.get(c['id'])
        return {**{k:v for k,v in c.items() if k!='person'},'mine':c['person']==u['id'],'here':Path(c['folder']).is_dir(),'files':files,'job':shown(j),'look':look(c,u) if any(f.get('readSha') for f in files) else None,'chat':cases.chat(c['id'],60),'papers':[{**p,'kindName':casepapers.KINDS[p['kind'].split(':')[0]][0]} for p in cases.papers(c['id'])],'templates':cases.templates(),'kinds':kinds()}
    # ---- Files ----
    def scan(c,u):
        p=fold(c['folder']);found,more=records.listing(p)
        for f in found:
            why=f['why'];head=b''
            if not why:
                try:
                    with open(p/f['name'],'rb') as x: head=x.read(8)
                except OSError: why='Windows did not let KAVAL open this file.'
            if not why and f['size']>records.MOST_FILE: why='This file is larger than 80 MB. Split it into two files.'
            why=why or records.cannot(f['name'],head);kind='other'
            if not why and f['size']<3*2**20:
                try: kind=worker.call('kind',sheets={k:v[:60] for k,v in records.lines(f['name'],(p/f['name']).read_bytes())[0].items()})
                except (records.RecordError,OSError) as x: why=str(x) if isinstance(x,records.RecordError) else 'Windows did not let KAVAL open this file.'
            elif not why: kind='' # a large file is looked at only when it is read
            f.update(kind=kind,why=why,state='unsupported' if why else 'waiting')
        return cases.put_files(c,found,u,more)
    @app.post('/api/v1/dossiers/{id}/scan')
    def scan_again(id:str,u=need('case')):
        c=mine(id,u)
        if (j:=jobs.get(id)) and not j['done']: raise Problem(409,'busy','KAVAL is still reading files of this case.')
        r=scan(c,u);return {**view(cases.get(id),u),'scan':r}
    @app.post('/api/v1/dossiers/{id}/files/{file}')
    def set_kind(id:str,file:str,d:Kind,u=need('case')):
        c=mine(id,u);f=next((f for f in cases.files(id) if f['id']==file),None)
        if not f: raise Problem(404,'not-found','That file was not found.')
        if f['state']=='unsupported': raise Problem(422,'cannot-read',f['why'])
        if (j:=jobs.get(id)) and not j['done']: raise Problem(409,'busy','KAVAL is still reading files of this case.')
        if d.kind!=f['kind']: cases.set_kind(c,f,d.kind,u);return view(cases.get(id),u)
    def shown(j): return None if not j else {k:j[k] for k in ('done','of','at','now','read','failed','stopped','seconds')}
    def begin(c,ids,u,wait=False):
        with lock:
            if (j:=jobs.get(c['id'])) and not j['done']: raise Problem(409,'busy','KAVAL is still reading files of this case.')
            j=jobs[c['id']]={'done':False,'of':len(ids),'at':0,'now':'','read':0,'failed':0,'stopped':False,'seconds':0,'t':time.monotonic()}
        t=threading.Thread(target=read_all,args=(c,ids,u,j),daemon=True);t.start()
        if wait: t.join(120)
        return j
    def read_all(c,ids,u,j):
        try:
            for n,id in enumerate(ids):
                if j['stopped']: break
                f=next((f for f in cases.files(c['id']) if f['id']==id),None);j.update(at=n,now=f['name'] if f else '',seconds=round(time.monotonic()-j['t']))
                if not f: continue
                # One bad file never stops the others. Each file is saved on its own, so what was read stays read.
                try: read_one(c,f,u);j['read']+=1
                except records.RecordError as x: fail(c,f,str(x),u);j['failed']+=1
                except OSError: fail(c,f,'Windows did not let KAVAL open this file. Close it in other programs and try again.',u);j['failed']+=1
                except Exception as x: app.state.last_error=repr(x);fail(c,f,'KAVAL could not read this file. The other files are not affected.',u);j['failed']+=1
        finally: j.update(at=len(ids) if not j['stopped'] else j['at'],now='',done=True,seconds=round(time.monotonic()-j['t']))
    def fail(c,f,why,u): cases.failed(c,f,f.get('sha',''),why,u)
    def read_one(c,f,u):
        p=(Path(c['folder'])/f['name']).resolve()
        if not p.is_relative_to(Path(c['folder'])): raise records.RecordError('This is a link to a file somewhere else.')
        data=p.read_bytes()
        if len(data)>records.MOST_FILE: raise records.RecordError('This file is larger than 80 MB. Split it into two files.')
        sha=hashlib.sha256(data).hexdigest();sheets,warn=records.lines(f['name'],data);only=f['kind'] if f.get('said') and f['kind']!='other' else ''
        got=worker.call('read',sheets=sheets,only=only)
        if got['kind']=='other' or not got['records']: raise records.RecordError(got.get('why') or 'KAVAL found the headings, but no line it can use.'+(' First reason: '+got['rejected'][0]['why'] if got['rejected'] else ''))
        others=[s for s in sheets if s!=got.get('sheet','')]
        if others: warn=warn+['Other sheets were not read: '+', '.join(others[:6])+'.']
        says=[re.sub(r'\brow (\d+)(\d{3})\b',lambda m:f'line {int(m[2])} of page {m[1]}',w) if f['name'].lower().endswith('.pdf') else w for w in got['warnings']]
        cases.save(c,f,sha,len(data),dict(sheets[got.get('sheet','')]),got,warn+says,u)
    @app.post('/api/v1/dossiers/{id}/read')
    def read(id:str,d:Which,u=need('case')):
        c=mine(id,u);fold(c['folder']);good=[f['id'] for f in cases.files(id) if f['id'] in d.files and f['state'] not in ('unsupported','missing')]
        if not good: raise Problem(422,'missing','Choose at least one file that KAVAL can read.')
        return shown(begin(c,good,u))
    @app.get('/api/v1/dossiers/{id}/job')
    def job(id:str,u=need('case')): mine(id,u);return shown(jobs.get(id)) or {'done':True}
    @app.post('/api/v1/dossiers/{id}/stop')
    def stop(id:str,u=need('case')):
        mine(id,u)
        if j:=jobs.get(id): j['stopped']=True
        return shown(j)
    @app.get('/api/v1/dossiers/{id}/lines')
    def lines(id:str,file:str,row:int,u=need('case')):
        """The place in the file behind one line of an answer."""
        mine(id,u);f=next((f for f in cases.files(id) if f['id']==file),None)
        if not f: raise Problem(404,'not-found','That file was not found.')
        return {'file':f['name'],'sha':f.get('readSha',''),'row':row,**cases.around(file,row)}
    @app.get('/api/v1/dossiers/{id}/refused')
    def refused(id:str,file:str,u=need('case')):
        mine(id,u)
        if not any(f['id']==file for f in cases.files(id)): raise Problem(404,'not-found','That file was not found.')
        return [{'row':r['row'],'why':r['why'],'cells':json.loads(r['cells'])[:12]} for r in cases.refused(file)]
    # ---- Questions ----
    def with_cases(do,c,u,**more):
        """Asks the rules. A case that is not in their memory yet is handed over first, one time."""
        fs={c['id']:ready(c['id'])};rest=[]
        for o in cases.all(None if u['role']=='supervisor' else u['id'])[:20]:
            if o['id']!=c['id'] and (r:=ready(o['id'])): fs[o['id']]=r;rest.append({'id':o['id'],'number':o['number'],'key':key(o['id'],r)})
        keys={key(i,r):r for i,r in fs.items()};ask={'key':key(c['id'],fs[c['id']]),'others':rest,'known':c.get('known',[]),**more}
        for _ in range(3):
            r=worker.call(do,**ask)
            if not isinstance(r,dict) or 'missing' not in r: return r,fs[c['id']]
            for k in r['missing']: worker.call('load',key=k,files=[{'name':f['name'],'kind':f['kind'],'records':cases.records(f['id'])} for f in keys[k]])
        raise records.RecordError('These cases are too large to compare at once.')
    def look(c,u):
        r,fs=with_cases('look',c,u);return {**r,'files':[{'id':f['id'],'name':f['name']} for f in fs]}
    @app.post('/api/v1/dossiers/{id}/ask')
    def ask(id:str,d:Question,u=need('case')):
        c=mine(id,u);q=' '.join(d.question.split())
        if not q: raise Problem(422,'missing','Type a question.',['question'])
        if not ready(id): raise Problem(422,'missing','Read the files of this case first.')
        last=next(({'tool':x['tool'],'args':x['args']} for x in reversed(cases.chat(id,30)) if x.get('tool') and not x.get('unread')),None)
        try:
            r,fs=with_cases('ask',c,u,q=q,last=last);by={'rules':RULES}
            if r.get('unread') and reader.available():
                choice=reader.choose(q,rules._once('caseToolHelp'))
                if t:=rules.call('aiButton',q,choice):
                    # The AI is right too seldom to answer. Its idea is one more button, and an officer must press it.
                    r['tries']=[x for x in r['tries'] if x!=t][:4]+[t];r['aiTry']=t;by.update(model=reader.MODEL,modelSha=reader.model_sha())
        except records.RecordError as x: raise Problem(422,'cannot-answer',str(x))
        r.pop('q',None);return cases.said(c,q,{**r,'by':by,'files':[{'id':f['id'],'name':f['name']} for f in fs]},u)
    # ---- Papers ----
    def today(c,u): return {'number':c['number'],'station':c['station'],'district':c['district'],'incident':casepapers.day(c['incident']),'description':c['description'],'officer':u['name'],'today':casepapers.day(now()[:10])}
    @app.post('/api/v1/dossiers/{id}/papers')
    def paper(id:str,d:Paper,u=need('case')):
        c=mine(id,u);f=d.fields;at=now()
        if len(json.dumps(f))>20000: raise Problem(422,'missing','This is too long.')
        by=u['name']+(', '+u['rank'] if u['rank'] else '');lang='ta' if f.get('lang')=='ta' else 'en';kind=d.kind
        try:
            if kind=='template':
                t=next((t for t in cases.templates() if t['id']==f.get('template')),None)
                if not t: raise Problem(404,'not-found','That template was not found.')
                raw=(forms/(t['id']+'.docx')).read_bytes()
                if hashlib.sha256(raw).hexdigest()!=t['sha']: raise Problem(409,'changed','This template was changed outside KAVAL. Add it again.')
                given={k:v for k,v in (f.get('values') or {}).items() if isinstance(v,str)};auto=today(c,u);made={'docx':casepapers.fill_template(raw,{**given,**{n:auto[k] for n,k in casepapers.KNOWN.items() if auto[k]}})};title=t['name'].removesuffix('.docx');kind='template:'+t['id']
            else:
                if kind in casepapers.ASKS:
                    f={**f,'asks':[a for a in f.get('asks') or [] if isinstance(a,str)],**{k:str(f.get(k) or '')[:2000] for k in ('to','things','start','end','law','reference')}};casepapers.checked(kind,f);blocks=casepapers.letter(kind,c,f,by,at)
                else:
                    if not ready(id): raise Problem(422,'missing','Read the files of this case first. A report needs records.')
                    blocks=casepapers.report(kind,c,[named(x) for x in cases.files(id)],look(c,u),cases.chat(id),f,by,at)
                title=casepapers.KINDS[kind][lang=='ta'];foot=f'{c["number"]}   {by}   {casepapers.when(at)}';made={'docx':casepapers.docx(blocks,foot),'pdf':casepapers.pdf(blocks,foot,lang),'txt':casepapers.text(blocks,foot)}
        except casepapers.PaperError as x: raise Problem(422,'missing',str(x),x.fields)
        box=papers/id;box.mkdir(parents=True,exist_ok=True)
        def make(v,pid):
            for e,b in made.items():
                with open(box/f'{pid}-v{v}.{e}','xb') as x: x.write(b)
            return {'title':title,'lang':lang,'files':{e:hashlib.sha256(b).hexdigest() for e,b in made.items()},'rules':RULES}
        p=cases.add_paper(c,kind,make,u);return JSONResponse({**p,'kindName':casepapers.KINDS[kind.split(':')[0]][0]},201)
    @app.get('/api/v1/dossiers/{id}/papers/{paper}.{end}')
    def fetch(id:str,paper:str,end:Literal['docx','pdf','txt'],u=need('case')):
        c=mine(id,u);p=next((p for p in cases.papers(id) if p['id']==paper),None);f=papers/id/f'{paper}-v{p["version"] if p else 0}.{end}'
        if not p or end not in p['files'] or not f.is_file(): raise Problem(404,'not-found','That paper was not found.')
        b=f.read_bytes()
        if hashlib.sha256(b).hexdigest()!=p['files'][end]: cases.step(c,'changed file found',{'ref':p['title']},u);raise Problem(409,'changed','This file was changed outside KAVAL, so it is not handed out. Make a new version.')
        cases.step(c,'case paper saved',{'paper':p['title'],'version':p['version'],'end':end},u)
        name=re.sub(r'[^A-Za-z0-9_-]+','-',f'{c["number"]}-{p["kind"].split(":")[0]}-v{p["version"]}').strip('-');return Response(b,media_type={'pdf':'application/pdf','txt':'text/plain; charset=utf-8'}.get(end,'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),headers={'Content-Disposition':f'attachment; filename="{name}.{end}"'})
    @app.post('/api/v1/templates')
    async def template(file:UploadFile=File(),u=need('case')):
        from starlette.concurrency import run_in_threadpool
        raw=await file.read(5*2**20+1);name=re.sub(r'[^\w .()\-]','_',Path((file.filename or 'template.docx').replace('\\','/')).name)[:100]
        if len(raw)>5*2**20: raise Problem(413,'too-large','This file is larger than 5 MB.')
        try: _,names=await run_in_threadpool(casepapers.open_template,raw)
        except casepapers.PaperError as x: raise Problem(422,'cannot-read',str(x))
        sha=hashlib.sha256(raw).hexdigest();old=next((t for t in cases.templates() if t['sha']==sha),None)
        if old: return old
        t=cases.add_template(name,{'sha':sha,'places':names,'ask':[n for n in names if n not in casepapers.KNOWN]},u);forms.mkdir(exist_ok=True);(forms/(t['id']+'.docx')).write_bytes(raw);return JSONResponse(t,201)
def write_practice(box,f):
    """The practice files. A bank statement becomes a real Excel file, and the second one a real PDF, as banks send them."""
    if 'hex' in f: (box/f['name']).write_bytes(bytes.fromhex(f['hex']));return
    if not f.get('sheet'): (box/f['name']).write_text(f['text'],encoding='utf-8',newline='');return
    import csv,io
    rows=list(csv.reader(io.StringIO(f['text'])));name=Path(f['name']).stem
    if len(rows)<12: (box/(name+'.pdf')).write_bytes(small_pdf(rows));return
    from openpyxl import Workbook
    w=Workbook();s=w.active;s.title=f['sheet']
    for r in rows: s.append([float(x) if re.fullmatch(r'-?\d+\.\d\d',x) else x for x in r] or [''])
    w.save(box/(name+'.xlsx'))
def small_pdf(rows):
    """A plain one-page table, written by hand. Good enough for practice, and a second kind of PDF to read."""
    wide=[max(len(r[i]) if i<len(r) and len(r)>1 else 0 for r in rows) for i in range(max(map(len,rows)))];out=['BT /F1 7 Tf 1 0 0 1 30 800 Tm 9 TL'];y=800
    safe=lambda t:re.sub(r'([()\\])',r'\\\1',t.encode('ascii','replace').decode())
    for r in rows:
        x=30
        for t,w in zip(r,wide if len(r)>1 else [0]): out.append(f'1 0 0 1 {x:.1f} {y} Tm ({safe(t)}) Tj');x+=w*4.2+14
        y-=16
    body='\n'.join([*out,'ET']).encode();parts=[b'<</Type/Catalog/Pages 2 0 R>>',b'<</Type/Pages/Kids[3 0 R]/Count 1>>',b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>',b'<</Type/Font/Subtype/Type1/BaseFont/Courier/Encoding/WinAnsiEncoding/FirstChar 32/LastChar 126/Widths['+b' '.join([b'600']*95)+b']>>',b'<</Length %d>>\nstream\n%s\nendstream'%(len(body),body)]
    f=b'%PDF-1.4\n';at=[]
    for n,p in enumerate(parts,1): at.append(len(f));f+=b'%d 0 obj\n%s\nendobj\n'%(n,p)
    x=len(f);return f+b'xref\n0 %d\n0000000000 65535 f \n'%(len(parts)+1)+b''.join(b'%010d 00000 n \n'%a for a in at)+b'trailer\n<</Size %d/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF\n'%(len(parts)+1,x)
