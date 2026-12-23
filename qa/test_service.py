"""Tests the running local app the way a browser talks to it. Run: python qa/test_service.py [--part 1/3]"""
import hashlib,io,json,re,sqlite3,sys,time,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from docx import Document
from qa.client import App,ROOT
URL='https://neithal-lnvest.example/login'
def xlsx(*sheets,edit=None):
    w=openpyxl.Workbook();w.remove(w.active)
    for name,rows in sheets:
        s=w.create_sheet(name)
        for r in rows: s.append(r)
    if edit: edit(w)
    f=io.BytesIO();w.save(f);return f.getvalue()
GOOD=[['Complaint No','District','Details of complaint','Beneficiary UPI','Suspect phone'],['CC/1','Salem','Paid for a job at kurinji-j0bs.example','kurinji.hr@okicici',9000002201],['CC/2','Erode','வேலை என்று ஏமாற்றினார்கள்','KURINJI.HR@okicici','90000 02201']]
def demo(a): return a.post('/api/v1/samples/demo').json()
def case(b): return next(r for r in b['rows'] if any(f['kind']=='domain' and f['value']=='neithal-lnvest.example' for f in r['findings']))
def flag(a,b,id,v=0,state='Flagged',**k): return a.post('/api/v1/decisions',{'batchId':b['batchId'],'id':id,'state':state,'reason':k.get('reason',''),'expectedVersion':v})
def confirm(a,url):
    """An officer answers what kind of site it is, when it was opened and nobody has answered yet."""
    h=url.split('/')[2];p=a.get('/api/v1/sites/'+h)
    if p.status==200 and p.json()['opened'] and p.json()['checked']=='Pending': assert a.post(f'/api/v1/sites/{h}/review',{'answer':'accepted' if p.json()['type']['id'] not in('','genuine') else 'changed','type':'suspicious','remarks':'Confirmed for the test','expectedVersion':0}).status==200
def draft(a,b,r,**k): confirm(a,k.get('url') or URL);return {**dict(batchId=b['batchId'],id=r['id'],url=URL,ground='Cheating by a fake investment scheme',approver=a.id('dig'),reference='EX/2026/1'),**k}

def pages_and_headers(a):
    r=a.get('/ui/index.html');t=r.body.decode();assert r.status==200 and "connect-src 'self'" in t and "default-src 'none'" in t
    assert r.headers['X-Frame-Options']=='DENY' and r.headers['X-Content-Type-Options']=='nosniff' and 'Access-Control-Allow-Origin' not in r.headers
    for f in re.findall(r'(?:src|href)="((?:\.\./core/)?[a-z]+\.(?:js|css))"',t): assert a.get('/ui/'+f if '..' not in f else f[2:]).status==200,f
    for bad in ('/core/service/app.py','/ui/../AGENTS.md','/ui/%2e%2e/AGENTS.md','/data/kaval.db','/ui/tests/browser.py','/core/run.cjs','/docs','/openapi.json','/qa/demo.csv','/guide/..%5cREADME.md'): assert a.get(bad).status==404,bad
def only_this_computer(a):
    assert a.get('/api/v1/batches',Host='evil.example').status==403
    assert a.post('/api/v1/samples/demo',Origin='https://evil.example').status==403 and a.post('/api/v1/samples/demo',Origin='null').status==403
    assert a.get('/api/v1/batches').json()==[] and a.post('/api/v1/samples/demo',Origin=a.url).status==201
def office_files_are_understood(a):
    title=[['Cyber Crime Cell, weekly list of complaints',None,None,None],[],['Sl. No','Mobile Number','Ack No','Dist.','Complaint details','Date of complaint']]
    body=[[i,9000001100+i%7,f'A{i}','Erode' if i%2 else ' Salem ',f'He asked to pay shop{i}@ybl',('05/12/2026','5-12-26','05-12-2026 14:30','5-Dec-2026')[i%4]] for i in range(500)];rows=title+body[:200]+[[],[]]+body[200:]
    data=xlsx(('Weekly',rows));p=a.upload('/api/v1/preview','office.xlsx',data).json()['sheets'][0];m=p['mapping']
    assert p['headerRow']==3 and p['count']==500 and (m['id'],m['contact'],m['district'],m['story'],m['date'])==(2,1,3,4,5),p
    x=a.upload('/api/v1/batches','office.xlsx',data,mapping=json.dumps(m));b=x.json();assert x.status==201 and len(b['rows'])==500 and b['rows'][-1]['id']=='A499','the last complaints must not vanish'
    assert {r['date'] for r in b['rows']}=={'2026-12-05'} and b['rows'][0]['sourceRow']==4 and b['rows'][-1]['sourceRow']==505 and b['rows'][0]['contact']=='9000001100' and b['rows'][0]['district']=='Salem'
    assert any('row 3' in w for w in b['warnings']),b['warnings']
    x=a.upload('/api/v1/batches','more.xlsx',xlsx(('Weekly',rows+[[501,1,'A501','Erode','one more','']])),mapping=json.dumps(m));assert x.status==422 and '500' in x.json()['message'],x.body
    x=a.upload('/api/v1/batches','twice.xlsx',xlsx(('W',title+[body[0],[],body[0]])),mapping=json.dumps(m));assert x.status==422 and 'Row 6' in x.json()['message'] and 'row 4' in x.json()['message'],x.body
    H='id,district,language,story,payee,contact,role\n';x=a.upload('/api/v1/batches','long.csv',(H+'A,Salem,,ok,,,unknown\nB,Salem,,'+'9'*20001+',,,unknown').encode());assert x.status==422 and 'Row 3' in x.json()['message'] and '20,000' in x.json()['message'],x.body
    t=time.time();x=a.upload('/api/v1/batches','many.csv',(H+'\n'.join(f'A{i},Salem,,{"x.com"*3999},,,unknown' for i in range(200))).encode());s=time.time()-t;assert x.status==201 and s<30,(x.status,s);print(f'      200 hostile complaints of 20,000 characters: {s:.1f} s')
    m=a.upload('/api/v1/preview','ta.xlsx',xlsx(('த',[['புகார் எண்','மாவட்டம்','புகார் விவரம்','தொலைபேசி எண்','தேதி'],['P1','மதுரை','போன் வந்தது','9000001166','5.12.2026']]))).json()['sheets'][0]['mapping'];assert (m['id'],m['district'],m['story'],m['contact'],m['date'])==(0,1,2,3,4),m
def port_in_use_is_handled(a):
    """Another program on our port must not be mistaken for KAVAL. A second KAVAL must point to the first."""
    import http.server,os,subprocess as sp,sys,tempfile,threading
    root=Path(__file__).resolve().parents[1];go=lambda port,data:sp.Popen([sys.executable,'-m','core.service','--no-browser'],cwd=root,env={**os.environ,'KAVAL_PORT':str(port),'KAVAL_DATA':data,'PYTHONUNBUFFERED':'1'},stdout=sp.PIPE,stderr=sp.STDOUT,text=True)
    p=go(a.port,tempfile.mkdtemp());out=p.communicate(timeout=30)[0];assert f'already running at http://127.0.0.1:{a.port}/' in out,out
    other=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.BaseHTTPRequestHandler);other.RequestHandlerClass.log_message=lambda *x:None;threading.Thread(target=other.serve_forever,daemon=True).start();port=other.server_port
    p=go(port,tempfile.mkdtemp())
    try:
        seen=''
        while 'running at' not in seen:
            line=p.stdout.readline();assert line,seen;seen+=line
        assert 'already' not in seen and f':{port}/' not in seen,seen
    finally:
        sp.run(['taskkill','/PID',str(p.pid),'/T','/F'],capture_output=True) if os.name=='nt' else p.kill();other.shutdown()
def excel_import(a):
    data=xlsx(('Complaints',GOOD));p=a.upload('/api/v1/preview','work.xlsx',data).json();m=p['sheets'][0]['mapping'];assert (m['id'],m['district'],m['story'],m['payee'],m['contact'])==(0,1,2,3,4),m
    r=a.upload('/api/v1/batches','work.xlsx',data,mapping=json.dumps(m));b=r.json();assert r.status==201 and [x['id'] for x in b['rows']]==['CC/1','CC/2'] and b['rows'][1]['story']==GOOD[2][2]
    assert b['rows'][0]['contact']=='9000002201' and len(b['campaigns'])==1,'the number stayed text and both complaints joined'
    assert any('role' in w.lower() or 'whose' in w.lower() for w in b['warnings']) or b['rows'][0]['role']=='unknown'
    again=a.upload('/api/v1/batches','renamed.xlsx',data,mapping=json.dumps(m));assert again.status==200 and again.json()['batchId']==b['batchId'] and again.json()['repeat']
    assert len(a.get('/api/v1/batches').json())==1
def bad_files_are_refused(a):
    ok=xlsx(('A',GOOD))
    def formula(w): w['A']['C2']='=1+1'
    macro=io.BytesIO(ok);z=zipfile.ZipFile(macro,'a');z.writestr('xl/vbaProject.bin',b'x');z.close()
    bomb=io.BytesIO();z=zipfile.ZipFile(bomb,'w',zipfile.ZIP_DEFLATED);z.writestr('[Content_Types].xml','x');z.writestr('xl/workbook.xml',b' '*60_000_000);z.close()
    dup=[GOOD[0],GOOD[1],GOOD[1]];empty=[GOOD[0]]
    for name,data in {'formula.xlsx':xlsx(('A',GOOD),edit=formula),'macro.xlsx':macro.getvalue(),'bomb.xlsx':bomb.getvalue(),'old.xls':b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'+b'0'*600,'locked.xlsx':b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'+b'0'*600,'not.xlsx':b'hello','a.exe':b'MZ','dup.xlsx':xlsx(('A',dup)),'empty.xlsx':xlsx(('A',empty)),'x.csv':b'\xff\xfe\x00\x01'}.items():
        r=a.upload('/api/v1/batches',name,data);assert r.status==422 and r.json()['message'],(name,r.status,r.body[:200])
    r=a.upload('/api/v1/batches','big.xlsx',b'x'*6_000_000);assert r.status==413
    r=a.upload('/api/v1/batches','m.xlsx',ok,mapping='{"id":99}');assert r.status==422
    r=a.upload('/api/v1/batches','m.xlsx',ok,mapping='nonsense');assert r.status==422
    many=[GOOD[0]]+[[f'C{i}','Salem','text','',''] for i in range(501)];assert a.upload('/api/v1/batches','many.xlsx',xlsx(('A',many))).status==422
    assert a.get('/api/v1/batches').json()==[],'a refused file left something behind'
def decisions_are_safe(a):
    b=demo(a);id=b['rows'][0]['id'];r=flag(a,b,id,reason='clear match');assert r.json()['version']==1
    s=flag(a,b,id,0,'Dismissed');assert s.status==409 and s.json()['code']=='changed'
    assert flag(a,b,id,1,'Reopened').json()['version']==2 and flag(a,b,id,2,'Guilty').status==422 and flag(a,b,'nobody').status==404
    ev=a.get(f'/api/v1/cases/{id}/evidence?batchId={b["batchId"]}').json()['events'];assert [e['data']['state'] for e in ev]==['Reopened','Flagged'] and ev[1]['data']['reason']=='clear match'
def saved_work_survives_a_restart(a):
    b=demo(a);id=b['rows'][0]['id'];flag(a,b,id);code=notice(a,b);a.stop();a.start()
    assert a.get('/api/v1/batches/'+b['batchId']).json()['decisions'][id]['state']=='Flagged' and a.get('/api/v1/history').json()['check']['ok']
    assert a.post('/api/v1/verify',{'ref':code['ref'],'code':code['code']}).json()['genuine']
def tampering_is_noticed(a):
    b=demo(a);n=notice(a,b);a.stop();db=sqlite3.connect(a.data/'kaval.db')
    db.execute("UPDATE events SET data=replace(data,'Flagged','Dismissed') WHERE kind='decision'");step=db.execute("SELECT n FROM events WHERE kind='decision'").fetchone()[0];d=json.loads(db.execute('SELECT data FROM papers').fetchone()[0]);d['url']='https://innocent.example/';db.execute('UPDATE papers SET data=?',(json.dumps(d),));db.commit();db.close();a.start()
    c=a.get('/api/v1/history').json()['check'];assert not c['ok'] and c['brokenAt']==step,c
    assert not a.post('/api/v1/verify',{'ref':n['ref'],'code':n['code']}).json()['genuine'],'a changed notice still verified'
def notice(a,b):
    r=case(b);v=a.get('/api/v1/batches/'+b['batchId']).json()['decisions'].get(r['id'],{}).get('version',0);flag(a,b,r['id'],v);a.post('/api/v1/lab/visits',{'url':URL});x=a.post('/api/v1/drafts',draft(a,b,r));assert x.status==201 and x.json()['state']=='waiting' and 'code' not in x.json(),x.body
    a.use('dig');y=a.post(f'/api/v1/papers/{x.json()["ref"]}/decide',{'answer':'approve','expectedVersion':1});a.use('officer');assert y.status==200,y.body;return y.json()
def lab_visits(a):
    c=a.post('/api/v1/lab/visits',{'url':URL}).json();assert c['result']['status']=='hiding' and c['result']['flags'][0]['how']=='text too small to see'
    for v in c['views'].values():
        png=a.get(f'/api/v1/lab/shots/{v["sha256"]}.png');assert png.status==200 and hashlib.sha256(png.body).hexdigest()==v['sha256']
    want={'marudham-bank-kyc.example':'hiding','mullai-sarees.example':'hiding','kurinji-j0bs.example':'same','quickprofit-desk.example':'unknown','marudham-bank.example':'same','cyber-safety.example':'same','old-offer.example':'gone'}
    for h,s in want.items(): got=a.post('/api/v1/lab/visits',{'url':h}).json();assert got['result']['status']==s,(h,got['result']);assert h!='cyber-safety.example' or not got['result']['flags'],'an article about the trick was called a trick'
    assert not a.post('/api/v1/lab/visits',{'url':'old-offer.example'}).json()['live']
def lab_never_leaves_this_computer(a):
    for u in ('https://google.com','http://127.0.0.1:8765/','file:///C:/Windows/win.ini','javascript:alert(1)','https://neithal-lnvest.example.evil.com/','https://evil.com/?neithal-lnvest.example','https://neithal-lnvest.example@evil.com/','',' ','x'*3000):
        r=a.post('/api/v1/lab/visits',{'url':u});assert r.status==422,(u,r.status)
    assert a.get('/api/v1/lab/captures').json()==[] and a.get('/api/v1/lab/shots/../kaval.png').status==404
def notice_gate(a):
    b=demo(a);r=case(b);x=a.post('/api/v1/drafts',draft(a,b,r));assert x.status==422 and set(x.json()['fields'])=={'decision','fresh','live','kind'}
    n=notice(a,b)
    for k,v,want in (('approver',a.id('sp'),'rank'),('approver',a.id('officer'),'people'),('approver','','people'),('url','https://neithal-lnvest.example','url'),('url','https://neithal-invest.example/','innocent'),('reference','','reference'),('ground','x','ground')):
        x=a.post('/api/v1/drafts',draft(a,b,r,**{k:v}));assert x.status==422 and want in x.json()['fields'],(k,x.body)
    assert re.fullmatch(r'KVL-\d{8}-[0-9A-F]{6}',n['ref']) and re.fullmatch(r'[A-Z2-7]{4}(-[A-Z2-7]{4}){2}',n['code']) and '<svg' in n['qr']
    v=a.post('/api/v1/verify',{'ref':n['ref'].lower(),'code':n['code'].replace('-',' ').lower()}).json();assert v['genuine'] and v['url']==URL
    for ref,code in ((n['ref'],'AAAA-BBBB-CCCC'),('KVL-20200101-ABCDEF',n['code']),('',''),(n['ref'],'ஆஆஆ')): assert a.post('/api/v1/verify',{'ref':ref,'code':code}).json()=={'genuine':False}
    d=Document(io.BytesIO(a.get(f'/api/v1/papers/{n["ref"]}.docx').body));t='\n'.join([p.text for p in d.paragraphs]+[c.text for T in d.tables for w in T.rows for c in w.cells]);head=d.sections[0].header.paragraphs[0].text
    assert round(d.sections[0].page_width.cm)==21 and round(d.sections[0].page_height.cm,1)==29.7,'not A4 paper'
    assert 'NOT ISSUED' in head and URL in t and n['code'] in t and 'must be approved by the police legal team' in t and 'sign the certificate themselves' in t and 'India time' in t and len(d.inline_shapes)+sum(len(c._element.xpath('.//pic:pic')) for T in d.tables for w in T.rows for c in w.cells)>=3
    flag(a,b,r['id'],1,'Dismissed');assert 'decision' in a.post('/api/v1/drafts',draft(a,b,r)).json()['fields']
def evidence_pack(a):
    b=demo(a);r=case(b);notice(a,b);z=zipfile.ZipFile(io.BytesIO(a.get(f'/api/v1/cases/{r["id"]}/pack.zip?batchId={b["batchId"]}').body));lines=z.read('fingerprints.txt').decode().split('\r\n')[:-1];assert len(lines)==len(z.namelist())-1>=7
    for l in lines: h,n=l.split('  ');assert hashlib.sha256(z.read(n)).hexdigest()==h,n
    assert json.loads(z.read('complaint.json'))['id']==r['id']
def bad_requests_are_explained(a):
    for path,body in (('/api/v1/decisions',{}),('/api/v1/drafts',{}),('/api/v1/lab/visits',{'url':5}),('/api/v1/verify',[])): r=a.post(path,body);assert r.status==422 and {'code','message','fields'}<=set(r.json()),(path,r.body)
    for path in ('/api/v1/batches/none','/api/v1/cases/x/evidence?batchId=none','/api/v1/papers/none.docx','/api/v1/papers/none.zip','/api/v1/papers/none/details','/api/v1/none'): assert a.get(path).status==404,path
    r=a.request('POST','/api/v1/decisions',b'{',{'Content-Type':'application/json'});assert r.status==422
    r=a.upload('/api/v1/read-picture','a.png',b'not a picture');assert r.status==422
    h=a.get('/api/v1/health').json();assert {'version','mode','localModelAvailable'}<=set(h)
def big_set_is_quick(a):
    t=time.time();b=a.post('/api/v1/samples/big').json();s=time.time()-t;assert len(b['rows'])==500 and s<4,s;print(f'      500 complaints opened in {s:.2f} s')
ALL=[notice_gate,lab_visits,saved_work_survives_a_restart,tampering_is_noticed,evidence_pack,bad_files_are_refused,excel_import,office_files_are_understood,pages_and_headers,only_this_computer,decisions_are_safe,lab_never_leaves_this_computer,bad_requests_are_explained,big_set_is_quick,port_in_use_is_handled]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        with App() as a:
            try: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log,log[-900:];print('PASS ',t.__name__.replace('_',' '))
            except Exception as x: failed+=1;tb=x.__traceback__;lines=[f.lineno for f in __import__('traceback').extract_tb(tb) if f.filename==__file__];print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:700],'line',lines[-1])
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
