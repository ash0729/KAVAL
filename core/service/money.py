"""The bank accounts behind payment IDs: what banks wrote back, who asked to see a full account number, and requests to a bank.
The rules are in core/money.js. KAVAL has no link to any bank. An officer brings the answer as a file. Used by desk.py."""
import hashlib,io,re,secrets
from pathlib import Path
from docx import Document
from docx.shared import Pt
from fastapi import File,UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel,Field
from . import connectors,notices,rules,sheets
from .store import now
BOTH=('accounts','statements')
class Show(BaseModel): batchId:str;account:str=Field(max_length=60);reason:str=Field('',max_length=300)
class Ask(BaseModel): batchId:str;to:str=Field('',max_length=80);items:list[str]=Field([],max_length=500);law:str=Field('',max_length=200);reference:str=Field('',max_length=120);approver:str=Field('',max_length=20)
def private(r): return r['kind'] in ('link','transfer')
def add(app,store,load,need,off,approver,brief):
    from .app import Problem
    kept={}
    def given(b): return {'results':b['rows'],'campaigns':b['campaigns'],'records':[r for r in store.source_records(off()) if private(r)],'settled':store.settled(b['batchId'])}
    def money(id):
        k=(id,store.version())
        if k not in kept:
            if len(kept)>4: kept.clear()
            kept[k]=rules.call('money',given(load(id)))
        return kept[k]
    @app.get('/api/v1/accounts')
    def accounts(batchId:str,u=need('read')): return money(batchId)
    @app.post('/api/v1/accounts/number')
    def number(d:Show,u=need('money')):
        """The whole number is shown to one person, after they say why. The reason stays in the history. The number does not."""
        why=d.reason.strip()
        if len(why)<10: raise Problem(422,'missing','Say why you need the whole number, in ten letters or more.',['reason'])
        b=load(d.batchId);x=rules.call('accountNumber',[r for r in store.source_records(off()) if private(r)],d.account)
        if not x: raise Problem(404,'not-found','That account is gone. The page has been refreshed.')
        store.log('account number shown',{'account':x['name'],'reason':why,'batch':b['batchId']},u);return x
    @app.post('/api/v1/accounts/answer')
    async def answer(file:UploadFile=File(),u=need('source')):
        """One file may hold both kinds of answer, on two sheets. Each is read by its own rules."""
        from starlette.concurrency import run_in_threadpool
        data=await file.read(sheets.MAX_BYTES+1);name=re.sub(r'[^\w .()\-]','_',Path((file.filename or 'file').replace('\\','/')).name)[:100]
        if len(data)>sheets.MAX_BYTES: raise Problem(413,'too-large','This file is larger than 5 MB.')
        return await run_in_threadpool(take,name,data,u)
    def take(name,data,u):
        shut=off();digest=hashlib.sha256(data).hexdigest();done,why=[],[]
        if shut.issuperset(BOTH): raise Problem(409,'switched-off','An administrator switched these connections off.')
        for id in BOTH:
            if id in shut: continue
            try: records,warnings,left=connectors.FILES[id].read(name,data)
            except sheets.SheetError as x: why.append(str(x));continue
            _,new=store.add_source(id,name,digest,records,left,warnings,u);done.append({'source':id,'records':len(records),'leftOut':left,'warnings':warnings[:20],'repeat':not new})
        # A sheet with the right headings and no usable line is worth telling. A sheet that is simply the other kind is not.
        told=[w for w in why if not w.startswith(('This file needs','There are no lines'))]
        if not done: raise Problem(422,'cannot-read',told[0] if told else 'KAVAL found no bank answer in this file. It looks for '+' or '.join(', '.join(c[0] for c in rules.sources()[i]['columns'].values() if c[1]) for i in BOTH)+'.')
        return {'read':done,'notRead':told}
    # ---- A request to a bank: made by one person, approved by another, carried by hand ----
    def facts(d,maker,a):
        b=load(d['batchId']);ask=next((q for q in money(d['batchId'])['asks'] if q['key']==d['to']),None);touched={i for q in (ask or {}).get('items',[]) for i in q['complaints']}
        return b,ask,rules.call('checkRequest',{**d,'maker':maker,'approver':a['name'] if a else ''},{**({'ask':ask} if ask else {}),'decisions':{i:{'state':x['state']} for i,x in b['decisions'].items() if i in touched}})
    def content(b,d): return rules.call('requestContent',given(b),d['to'],d['items'])
    @app.post('/api/v1/requests/check')
    def check(d:Ask,u=need('money')): return facts(d.model_dump(),u['name'],approver(d.approver,u))[2]
    @app.post('/api/v1/requests')
    def make(d:Ask,u=need('money')):
        f=d.model_dump();f['items']=sorted(set(f['items']));f['law'],f['reference']=f['law'].strip(),f['reference'].strip();a=approver(d.approver,u);b,ask,ok=facts(f,u['name'],a)
        if not ok['ready'] or a['id']==u['id']: raise Problem(422,'not-ready','This request is not ready.',[i['id'] for i in ok['items'] if i['status']!='pass'] or ['people'])
        n=len(f['items']);ref='KBR-'+now()[:10].replace('-','')+'-'+secrets.token_hex(3).upper()
        data={**f,'ref':ref,'at':now(),'title':f'{ask["who"]}: {n} question{"" if n==1 else "s"}','maker':u['name'],'makerId':u['id'],'approver':a['name'],'approverId':a['id'],'rank':a['rank'],'batchName':b['name'],'content':content(b,f)}
        return JSONResponse(brief(store.add_paper(ref,'request',d.batchId,d.to,data,u)),201)
    def same(p,u):
        d=p['data'];b,ask,ok=facts(d,d['maker'],u);return ok,bool(ask) and notices.canonical(content(b,d))==notices.canonical(d['content'])
    return same
# What the approver sees before signing. The whole numbers are only in the finished file.
def on_screen(c): return {**{k:v for k,v in c.items() if k!='columns'},'statements':[{k:v for k,v in s.items() if k!='number'} for s in c['statements']]}
def letter(p,code):
    c=p['content'];d=Document();notices._page(d,f'{p["ref"]}   Verification code {code}');table=lambda head,rows:_table(d,head,rows)
    d.add_heading('Draft request for bank information',1);d.add_paragraph('KAVAL wrote down the questions only. The legal power below was typed by an officer. The police legal team must check it, and the letter must go out on official paper by the official route.')
    notices._facts(d,[('Reference',p['ref']),('To',c['who']),('Legal power, as typed',p['law']),('File number',p['reference']),('Prepared by',p['maker']),('Approved by',p['approver']+', '+p['rank']),('Approved',notices.when(p['approvedAt']))])
    if c['ids']:
        d.add_heading('Which account does each payment ID pay into?',2);d.add_paragraph('Please name the account that received the money on these days, even if the payment ID was moved or closed later.')
        table(['Payment ID','First complaint','Last complaint','Complaints'],[[x['value'],x['first'] or 'No date',x['last'] or 'No date',x['complaints']] for x in c['ids']])
    if c['statements']:
        d.add_heading('Account statements',2);d.add_paragraph('Please list the money in and money out of each account from the day shown until today, with the account on the other side of each payment.')
        table(['Account number','IFSC','From','Why'],[[x['number'],x['ifsc'] or 'Not known',x['first'] or 'Opening',x['why']] for x in c['statements']])
    d.add_heading('How to answer',2);d.add_paragraph('Fill in answer.xlsx and return it by the official route. Its columns are the ones KAVAL reads, and account numbers are kept as text so that Excel does not shorten them.')
    d.add_paragraph('Please do not send names, PAN, Aadhaar, phone numbers or addresses with this answer. They are not needed at this step.')
    d.add_paragraph('An account on this list is a lead. Its holder may be a victim too, or may have lost control of the account.')
    d.add_heading('Is this request real?',2);d.add_paragraph('Phone the unit that made it, on a number you already have. Read out the reference and this code:');r=d.add_paragraph().add_run(code);r.bold=True;r.font.size=Pt(18)
    f=io.BytesIO();d.save(f);return f.getvalue()
def _table(d,head,rows):
    t=d.add_table(rows=1,cols=len(head));t.style='Light Grid Accent 1'
    for x,h in zip(t.rows[0].cells,head): x.text=h
    for r in rows:
        for x,v in zip(t.add_row().cells,r): x.text=notices.clean(v)
def answer_book(c):
    """An empty answer with the questions filled in. Every cell is text, so long numbers survive Excel."""
    from openpyxl import Workbook
    from openpyxl.styles import Font,PatternFill
    w=Workbook();w.remove(w.active)
    for name,head,rows in (('Accounts',c['columns']['accounts'],[{'Payment ID':x['value']} for x in c['ids']]),('Statements',c['columns']['statements'],[{'Account number':x['number'],'IFSC':x['ifsc']} for x in c['statements']])):
        if not rows: continue
        s=w.create_sheet(name)
        for j,h in enumerate(head,1): x=s.cell(1,j,h);x.font=Font(bold=True,color='FFFFFF');x.fill=PatternFill('solid',fgColor='00583F');s.column_dimensions[x.column_letter].width=max(16,len(h)+4)
        for i in range(2,len(rows)+(202 if name=='Statements' else 22)):
            for j,h in enumerate(head,1):
                x=s.cell(i,j);x.number_format='@';v=rows[i-2].get(h) if i-2<len(rows) else None
                if v: x.value=notices.clean(v);x.data_type='s'
        s.freeze_panes='A2'
    f=io.BytesIO();w.save(f);return f.getvalue()
def request_zip(p,code,history_end):
    about={'what':'KAVAL draft request to a bank, version 1. Invented practice data.','ref':p['ref'],'code':code,'fingerprint':p['fingerprint'],**{k:p[k] for k in ('law','reference','maker','approver','rank','at','approvedAt','batchName')},'to':p['content']['who'],'historyFingerprint':history_end,'handling':'This file holds whole account numbers. Give it to the named bank only.'}
    return notices.zipped({'about.json':notices.dump(about),'1-request.docx':letter(p,code),'answer.xlsx':answer_book(p['content'])},f'KAVAL draft request {p["ref"]}. Invented practice data. Nothing here has been sent. Start with 1-request.docx.')
