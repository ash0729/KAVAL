"""KAVAL local app. Listens on this computer only. Run: python -m core.service"""
import hashlib,json,re,secrets
from pathlib import Path
from typing import Literal
from fastapi import FastAPI,File,Form,Request,UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse,HTMLResponse,JSONResponse,RedirectResponse,Response
from pydantic import BaseModel,Field
from . import lab,notices,practice_sites,reader,rules,sheets
from .store import Conflict,Store,now
ROOT=Path(__file__).resolve().parents[2];VERSION='2.0'
SAMPLES={'demo':('Practice complaints','qa/demo.csv'),'six':('Six linked complaints','qa/cases.csv'),'sites':('Site examples','core/tests/narratives.csv'),'big':('500 practice complaints','qa/batch-500.csv')}
class Problem(Exception):
    def __init__(self,status,code,message,fields=()): self.status,self.body=status,{'code':code,'message':message,'fields':list(fields)}
class Decision(BaseModel):
    batchId:str;id:str;state:Literal['Flagged','Dismissed','Reopened'];reason:str=Field('',max_length=1000);expectedVersion:int=Field(ge=0)
class Visit(BaseModel): url:str=Field(max_length=2000)
class Draft(BaseModel):
    batchId:str;id:str;url:str=Field('',max_length=2000);ground:str='';rank:str='';reviewer:str=Field('',max_length=120);approver:str=Field('',max_length=120);reference:str=Field('',max_length=120)
class Check(BaseModel): ref:str=Field(max_length=60);code:str=Field(max_length=60)
def create(data):
    data=Path(data);data.mkdir(parents=True,exist_ok=True);shots=data/'shots';store=Store(data/'kaval.db')
    app=FastAPI(title='KAVAL',docs_url=None,redoc_url=None,openapi_url=None);app.state.store=store;app.state.shots=shots
    key=store.secret(lambda:secrets.token_hex(32));analysed={}
    @app.middleware('http')
    async def guard(request:Request,nxt):
        # Only this computer, and only pages served by this app, may talk to it.
        host=request.headers.get('host','').rsplit(':',1)[0];origin=request.headers.get('origin')
        if host not in ('127.0.0.1','localhost') or origin and origin not in (f'http://{request.headers["host"]}',): return JSONResponse({'code':'refused','message':'Refused.','fields':[]},403)
        if request.method=='POST' and 'transfer-encoding' in request.headers: return JSONResponse({'code':'no-length','message':'The size of the upload is missing.','fields':[]},411)
        size=request.headers.get('content-length') or '0'
        if request.method=='POST' and (not size.isdigit() or int(size)>sheets.MAX_BYTES+100_000):
            # Read and drop the rest, so the browser gets this answer and not a broken connection.
            seen=0
            async for part in request.stream():
                seen+=len(part)
                if seen>80_000_000: break
            return JSONResponse({'code':'too-large','message':'This file is larger than 5 MB.','fields':[]},413)
        r=await nxt(request);r.headers.update({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store'});return r
    @app.exception_handler(Problem)
    async def problem(_,x): return JSONResponse(x.body,x.status)
    @app.exception_handler(RequestValidationError)
    async def invalid(_,x): return JSONResponse({'code':'invalid','message':'Some details are missing or not valid.','fields':sorted({str(e['loc'][-1]) for e in x.errors()})},422)
    @app.exception_handler(Exception)
    async def crash(_,x): return JSONResponse({'code':'error','message':'Something went wrong inside KAVAL. Nothing was changed.','fields':[]},500)
    def load(id):
        b=store.batch(id)
        if not b: raise Problem(404,'not-found','That set of complaints was not found.')
        if id not in analysed:
            if len(analysed)>8: analysed.clear()
            analysed[id]=rules.call('review',b['rows'],{'demoWatchlist':True})
        return {**{k:v for k,v in b.items() if k!='rows'},**{k:v for k,v in analysed[id].items() if k!='results'},'rows':analysed[id]['results']}
    def record(batch,id):
        r=next((r for r in batch['rows'] if r['id']==id),None)
        if not r: raise Problem(404,'not-found','That complaint was not found.')
        return r
    def sites_of(r): return sorted({f['value'].removeprefix('www.') for f in r['findings'] if f['kind']=='domain'})
    def add(name,sheet,table,mapping,data):
        try: rows,warnings=sheets.to_rows(table,mapping)
        except sheets.SheetError as x: raise Problem(422,'cannot-import',str(x))
        digest=hashlib.sha256(data+b'\0'+json.dumps([sheet,mapping],sort_keys=True).encode()).hexdigest()
        id,new=store.add_batch(name,sheet,digest,rows,warnings);return JSONResponse({**load(id),'repeat':not new},201 if new else 200)
    async def opened(file):
        data=await file.read(sheets.MAX_BYTES+1);name=re.sub(r'[^\w .()\-]','_',Path((file.filename or 'file').replace('\\','/')).name)[:100]
        try: return name,data,sheets.read(name,data)
        except sheets.SheetError as x: raise Problem(422,'cannot-read',str(x))
    @app.get('/api/v1/health')
    def health(): return {'version':VERSION,'mode':'local app','localModelAvailable':reader.available(),'model':reader.MODEL}
    @app.get('/api/v1/batches')
    def batches(): return store.batches()
    @app.post('/api/v1/preview')
    async def preview(file:UploadFile=File()):
        name,_,book=await opened(file)
        return {'name':name,'sheets':[{'name':n,'headerRow':t.nums[0],'header':t[0],'rows':t[1:4],'count':len(t)-1,'mapping':sheets.guess(t[0])} for n,t in book.items()],'fields':sheets.FIELDS,'required':sheets.REQUIRED}
    @app.post('/api/v1/batches')
    async def import_batch(file:UploadFile=File(),mapping:str=Form(''),sheet:str=Form('')):
        name,data,book=await opened(file);sheet=sheet or next(iter(book))
        if sheet not in book: raise Problem(422,'cannot-import','That sheet is not in the workbook.',['sheet'])
        try: m=json.loads(mapping) if mapping else sheets.guess(book[sheet][0]);assert isinstance(m,dict)
        except (ValueError,AssertionError): raise Problem(422,'invalid','The column choices could not be read.',['mapping'])
        return add(name,sheet,book[sheet],m,data)
    @app.post('/api/v1/samples/{name}')
    def sample(name:str):
        if name not in SAMPLES: raise Problem(404,'not-found','No such practice set.')
        title,path=SAMPLES[name];data=(ROOT/path).read_bytes();table=sheets.read(path,data)['CSV'];return add(title,'CSV',table,sheets.guess(table[0]),data)
    @app.get('/api/v1/batches/{id}')
    def batch(id:str): return load(id)
    @app.get('/api/v1/cases/{id}/evidence')
    def evidence(id:str,batchId:str):
        r=record(load(batchId),id);return {'findings':r['findings'],'links':[{**l,'otherBatchId':batchId} for l in r['links']],'events':store.events(batchId,id),'captures':[c for h in sites_of(r) for c in store.captures(h)[:3]]}
    @app.post('/api/v1/decisions')
    def decide(d:Decision):
        try: return store.decide(d.batchId,d.id,d.state,d.reason.strip(),d.expectedVersion)
        except KeyError: raise Problem(404,'not-found','That complaint was not found.')
        except Conflict: raise Problem(409,'changed','Someone changed this decision in another window. It has been refreshed. Check it and decide again.')
    @app.get('/api/v1/lab/sites')
    def practice(): return [{'host':h,'note':s['note']} for h,s in practice_sites.SITES.items()]
    @app.get('/api/v1/lab/captures')
    def captures(): return store.captures()
    @app.post('/api/v1/lab/visits')
    def visit(v:Visit):
        try: c=lab.visit(v.url,shots)
        except lab.LabError as x: raise Problem(422,'not-allowed',str(x),['url'])
        store.add_capture(c);return c
    @app.post('/api/v1/lab/captures/{id}/read')
    def ai(id:str):
        c=next((c for c in store.captures() if c['id']==id),None)
        if not c or not c['views']['phone']['ok']: raise Problem(404,'not-found','That site check was not found.')
        v=c['views']['phone'];return reader.fill_form(v['text']+'\n'+'\n'.join(h['text'] for h in v['hidden']))
    @app.post('/api/v1/read-picture')
    async def picture(file:UploadFile=File()):
        import io
        from PIL import Image
        from starlette.concurrency import run_in_threadpool
        data=await file.read(sheets.MAX_BYTES+1)
        if len(data)>sheets.MAX_BYTES: raise Problem(413,'too-large','This picture is larger than 5 MB.')
        try:
            im=Image.open(io.BytesIO(data),formats=('PNG','JPEG','WEBP'))
            if im.width*im.height>25_000_000: raise ValueError('large')
            im=im.convert('RGB');im.thumbnail((900,900));f=io.BytesIO();im.save(f,'PNG')
        except Exception: raise Problem(422,'cannot-read','Use a PNG, JPG or WebP picture.')
        try: return {'text':(await run_in_threadpool(reader.read_picture,f.getvalue()))[:4000]}
        except (OSError,ValueError,KeyError): raise Problem(503,'no-ai','The local AI is not running, so pictures cannot be read. You can type the words instead.')
    @app.get('/api/v1/lab/shots/{sha}.png')
    def shot(sha:str):
        p=shots/(sha+'.png')
        if not re.fullmatch('[0-9a-f]{64}',sha) or not p.exists(): raise Problem(404,'not-found','No such picture.')
        return FileResponse(p,media_type='image/png')
    def gate(d):
        b=load(d.batchId);r=record(b,d.id);dec=b['decisions'].get(d.id,{})
        try: host=lab.check_url(d.url)[1]
        except lab.LabError: host=''
        c=next(iter(store.captures(host)),None) if host else None
        facts={'now':now(),'decision':dec.get('state'),'complaintId':d.id,'sites':sites_of(r),'watchlist':rules.call('listed'),'capture':c and {'at':c['at'],'live':c['live']}}
        return r,c,rules.call('checkNotice',d.model_dump(),facts)
    @app.post('/api/v1/drafts/check')
    def check_draft(d:Draft): return gate(d)[2]
    @app.post('/api/v1/drafts')
    def draft(d:Draft):
        r,c,g=gate(d)
        if not g['ready']: raise Problem(422,'not-ready','This notice is not ready. '+str(sum(i['status']!='pass' for i in g['items']))+' checks still need attention.',[i['id'] for i in g['items'] if i['status']!='pass'])
        n={**d.model_dump(),'ref':'KVL-'+now()[:10].replace('-','')+'-'+secrets.token_hex(3).upper(),'at':now(),'district':r['district'],'capture':{'id':c['id'],'at':c['at'],'title':c['result']['title'],'reasons':c['result']['reasons'],'flags':c['result']['flags'],'files':{w:{'sha256':v['sha256']} for w,v in c['views'].items() if v['ok']}}}
        n['fingerprint']=notices.fingerprint(n);code=notices.make_code(key,n['ref'],n['fingerprint']);store.add_notice(n['ref'],code,n)
        return JSONResponse({'ref':n['ref'],'code':code,'fingerprint':n['fingerprint'],'qr':notices.qr_svg(f'KAVAL {n["ref"]} {code}'),'at':n['at']},201)
    @app.get('/api/v1/drafts/{ref}.docx')
    def draft_file(ref:str):
        n=store.notice(ref)
        if not n: raise Problem(404,'not-found','No such draft.')
        return Response(notices.docx(n['data'],n['code'],shots),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',headers={'Content-Disposition':f'attachment; filename="{ref}-DRAFT.docx"'})
    @app.post('/api/v1/verify')
    def verify(v:Check):
        n=store.notice(v.ref.strip().upper());good=bool(n)
        if n:
            body={k:x for k,x in n['data'].items() if k!='fingerprint'};print_=notices.fingerprint(body)
            good=print_==n['data']['fingerprint'] and notices.same_code(v.code,notices.make_code(key,n['ref'],print_))
        return {'genuine':good,**({'ref':n['ref'],'url':n['data']['url'],'at':n['at'],'approver':n['data']['approver'],'rank':n['data']['rank']} if good else {})}
    @app.get('/api/v1/cases/{id}/pack.zip')
    def pack(id:str,batchId:str):
        r=record(load(batchId),id);e=evidence(id,batchId);z=notices.pack({**r,'decision':store.batch(batchId)['decisions'].get(id)},e['captures'],e['events'],shots)
        return Response(z,media_type='application/zip',headers={'Content-Disposition':f'attachment; filename="KAVAL-{re.sub(chr(91)+"^A-Za-z0-9_-]","_",id)[:60]}-evidence.zip"'})
    @app.get('/api/v1/history')
    def history(): return {'events':store.events(),'check':store.check_history()}
    @app.get('/')
    def home(): return RedirectResponse('/ui/index.html')
    @app.get('/ui/index.html')
    def index(): return HTMLResponse((ROOT/'ui/index.html').read_text(encoding='utf8').replace("connect-src 'none'","connect-src 'self'"))
    TYPES={'.js':'text/javascript','.css':'text/css','.csv':'text/csv','.html':'text/html','.png':'image/png','.pdf':'application/pdf'}
    @app.get('/{area}/{name:path}')
    def files(area:str,name:str):
        p=(ROOT/area/name).resolve()
        ok=area=='core' and re.fullmatch(r'[a-z]+\.js',name) or area=='ui' and re.fullmatch(r'[a-z\-]+\.(js|css)',name) or area=='guide' and re.fullmatch(r'[A-Za-z0-9_\-]+\.(html|png|pdf)',name)
        if not ok or not p.is_file(): raise Problem(404,'not-found','Not found.')
        return FileResponse(p,media_type=TYPES[p.suffix])
    return app
