"""Tests the running local app the way a browser talks to it. Run: python qa/test_service.py [--part 1/3]"""
import csv,hashlib,io,json,re,sqlite3,sys,time,zipfile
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
    x=a.upload('/api/v1/batches','more.csv',('id,district,story\n'+'\n'.join(f'A{i},Erode,x' for i in range(5001))).encode());assert x.status==422 and '5,000' in x.json()['message'] and '5,001' in x.json()['message'],x.body
    x=a.upload('/api/v1/batches','twice.xlsx',xlsx(('W',title+[body[0],[],body[0]])),mapping=json.dumps(m));b=x.json();assert x.status==201 and len(b['rows'])==1 and [(l['row'],l['id']) for l in b['leftOut']]==[(6,'A0')] and 'same line as row 4' in b['leftOut'][0]['why'],x.body
    H='id,district,language,story,payee,contact,role\n';x=a.upload('/api/v1/batches','long.csv',(H+'A,Salem,,ok,,,unknown\nB,Salem,,'+'9'*20001+',,,unknown').encode());b=x.json();assert x.status==201 and [r['id'] for r in b['rows']]==['A'] and b['leftOut'][0]['row']==3 and '20,000' in b['leftOut'][0]['why'],x.body
    t=time.time();x=a.upload('/api/v1/batches','many.csv',(H+'\n'.join(f'A{i},Salem,,{"x.com"*3999},,,unknown' for i in range(200))).encode());s=time.time()-t;assert x.status==201 and s<30,(x.status,s);print(f'      200 hostile complaints of 20,000 characters: {s:.1f} s')
    m=a.upload('/api/v1/preview','ta.xlsx',xlsx(('த',[['புகார் எண்','மாவட்டம்','புகார் விவரம்','தொலைபேசி எண்','தேதி'],['P1','மதுரை','போன் வந்தது','9000001166','5.12.2026']]))).json()['sheets'][0]['mapping'];assert (m['id'],m['district'],m['story'],m['contact'],m['date'])==(0,1,2,3,4),m
def one_bad_line_never_stops_the_others(a):
    H='id,district,language,story,payee,contact,role,date\n';text=H+'\n'.join(['C1,Salem,English,Paid one@ybl for a job,,,unknown,2026-12-20','C2,,English,No district here,,,unknown,2026-12-20',',Erode,English,No number here,,,unknown,2026-12-20','C3,Theni,English,,,,unknown,2026-12-20','C1,Salem,English,Paid one@ybl for a job,,,unknown,2026-12-20','C1,Madurai,English,Other words,,,unknown,2026-12-20','"=C4",Theni,English,,,,unknown,2026-12-20','C5,Theni,English,Paid one@ybl too,,,unknown,someday'])
    x=a.upload('/api/v1/batches','day1.csv',text.encode());b=x.json();assert x.status==201 and {r['id'] for r in b['rows']}=={'C1','C5'} and len(b['campaigns'])==1 and any('Row 9' in w for w in b['warnings']),x.body
    left=b['leftOut'];assert [l['row'] for l in left]==[3,4,5,6,7,8] and 'no district' in left[0]['why'] and 'no complaint number' in left[1]['why'] and 'no story' in left[2]['why'] and 'same line as row 2' in left[3]['why'] and 'other details' in left[4]['why'] and all(l['todo'] for l in left),left
    f=a.get(f'/api/v1/batches/{b["batchId"]}/left.csv');rows=list(csv.reader(io.StringIO(f.body[3:].decode())));assert f.status==200 and len(rows)==7 and rows[6][1]=="'=C4" and 'Paid' not in f.body.decode(),rows
    a.use('auditor');assert a.get(f'/api/v1/batches/{b["batchId"]}/left.csv').status in(200,403);a.use('');assert a.get(f'/api/v1/batches/{b["batchId"]}/left.csv').status==401;a.use('officer')
    x=a.upload('/api/v1/batches','none.csv',(H+'C1,,English,x,,,unknown,\nC2,,English,x,,,unknown,').encode());assert x.status==422 and 'None of the 2 lines' in x.json()['message'] and 'row 2' in x.json()['message'] and 'Nothing was imported' in x.json()['message'] and len(a.get('/api/v1/batches').json())==1,x.body
    x=a.upload('/api/v1/batches','noplace.csv',b'id,story\nC1,hello');assert x.status==422 and 'district' in x.json()['message'] and len(a.get('/api/v1/batches').json())==1
    # The next day brings some of the same complaints again.
    assert not b['earlier'];flag(a,b,'C1',reason='Same gang');y=a.upload('/api/v1/batches','day2.csv',(H+'C1,Salem,English,Paid one@ybl for a job,,,unknown,2026-12-20\nC5,Theni,English,Now with more words,,,unknown,2026-12-21\nC9,Theni,English,New today,,,unknown,2026-12-21').encode()).json()
    e=y['earlier'];assert set(e)=={'C1','C5'} and e['C1']['same'] and e['C1']['state']=='Flagged' and e['C1']['by']=='Officer A (practice)' and e['C1']['reason']=='Same gang' and e['C1']['name']=='day1.csv' and not e['C5']['same'] and 'state' not in e['C5'],e
    assert not a.get('/api/v1/batches/'+b['batchId']).json()['earlier'],'the older file knows nothing of the newer one';h=a.use('dig').get('/api/v1/history').json();assert h['check']['ok'] and any(v['kind']=='import' and v['data'].get('leftOut')==6 for v in h['events'])
def clues_are_remembered_from_day_to_day(a):
    K='/api/v1/';H='id,district,language,story,payee,contact,role,date\n';up=lambda n,t:a.upload(K+'batches',n,(H+t).encode()).json();k=lambda b:a.get(K+f'batches/{b["batchId"]}/known').json()
    one=up('day1.csv','A1,Salem,English,Paid gang.one@ybl for a job,,,unknown,2026-12-20\nA2,Erode,English,Paid clean@ybl,,,unknown,2026-12-20');x=k(one);assert not x['clues'] and x['count']=={'new':2},x
    two=up('day2.csv','B1,Theni,English,Paid gang.one@ybl for a loan,,,unknown,2026-12-21\nB2,Theni,English,Paid new.face@ybl,,,unknown,2026-12-21\nA2,Erode,English,Paid clean@ybl,,,unknown,2026-12-20');x=k(two)
    c=x['clues']['payment|gang.one@ybl'];assert c['status']['id']=='reported' and c['before'] and c['seen'][0]['id']=='A1' and c['seen'][0]['name']=='day1.csv' and x['of']=={'B1':['payment|gang.one@ybl']},x
    assert 'payment|clean@ybl' not in x['clues'],'the same complaint in two files is not two complaints'
    assert k(one)['clues']['payment|gang.one@ybl']['seen'][0]['id']=='B1','the older file learns from the newer one'
    # An officer's word holds for every file, also a later one.
    say=lambda kind,v,s,why='',n=0:a.post(K+'known',{'batchId':two['batchId'],'kind':kind,'value':v,'state':s,'reason':why,'expectedVersion':n})
    assert say('payment','new.face@ybl','genuine').status==422 and say('payment','nobody@ybl','watch').status==404 and say('payment','new.face@ybl','clear').status==404
    r=say('payment','new.face@ybl','watch','On a poster in Theni');assert r.status==200 and r.json()['clues']['payment|new.face@ybl']['status']['id']=='watching',r.body
    assert say('payment','new.face@ybl','genuine','A letter').status==409 and say('payment','gang.one@ybl','genuine','The shop showed a bank letter').json()['clues']['payment|gang.one@ybl']['status']['id']=='genuine'
    a.use('auditor');assert say('payment','new.face@ybl','clear','',1).status==403 and k(two)['clues'];a.use('officer')
    three=up('day3.csv','C1,Salem,English,"Told to pay new.face@ybl, call 9876543210",,,unknown,2026-12-22');x=k(three);assert x['back']==[{'kind':'payment','value':'new.face@ybl','here':1,'reason':'On a poster in Theni'}] and x['clues']['payment|new.face@ybl']['status']['also'][0]['id']=='reported',x
    # A blacklist that is added later, with a payment ID and a phone in it, changes the answer for files that are already open.
    b=a.upload(K+'sources/blacklist/file','black.csv',b'Site or other clue,Listed as,Entry number,Date,Reason\ngang.one@ybl,Blacklisted,E-1,2026-12-01,Job scam\n98765 43210,Suspected,E-2,2026-12-01,\nhello,Blacklisted,E-3,2026-12-01,');assert b.status==201 and b.json()['records']==2 and b.json()['leftOut']==1,b.body
    x=k(two);assert x['clues']['payment|gang.one@ybl']['status']['id']=='clash' and 'Job scam' in json.dumps(x);assert k(three)['clues']['phone|+919876543210']['status']['id']=='reported'
    # An officer rejects a clue. It is no longer a link between the files.
    row=next(r for r in two['rows'] if r['id']=='B1');f=next(f for f in row['findings'] if f['kind']=='upi');assert a.post(K+'marks',{'batchId':two['batchId'],'id':'B1','key':f'upi:{f["start"]}:{f["end"]}','state':'rejected','reason':'Misread'}).status==200 and 'B1' not in k(two)['of'] and 'A1' not in [s['id'] for s in k(three)['clues']['payment|new.face@ybl']['seen']]
    # The table has it in words, and the history has every step.
    import openpyxl
    s=openpyxl.load_workbook(io.BytesIO(a.get(K+f'batches/{three["batchId"]}/results.xlsx').body))['Complaints'];h=[c.value for c in s[1]];assert 'Under monitoring' in s.cell(2,h.index('Clues known from before')+1).value and not s.cell(2,h.index('In an earlier file')+1).value
    h=a.use('dig').get(K+'history').json();assert h['check']['ok'] and [e['data']['state'] for e in h['events'] if e['kind']=='clue known']==['genuine','watch'];a.use('officer')
def what_was_read_is_kept_on_disk(a):
    """After a restart, older files are not worked through again. After a rule changes, they are."""
    K='/api/v1/';b=a.post(K+'samples/demo').json();first=a.get(K+f'batches/{b["batchId"]}/known').json();a.stop();db=sqlite3.connect(a.data/'kaval.db');n=db.execute('SELECT rules,length(data) FROM read_batches').fetchall();assert len(n)==1 and n[0][1]>2000,n
    db.execute("UPDATE read_batches SET rules='an older rule'");db.commit();db.close();a.start();assert a.get(K+f'batches/{b["batchId"]}/known').json()==first;a.stop();db=sqlite3.connect(a.data/'kaval.db');assert db.execute('SELECT rules FROM read_batches').fetchall()==[(n[0][0],)];db.close();a.start()
def a_whole_day_for_the_state(a):
    """5,000 complaints in one file, with 5 bad lines, in Excel and in CSV."""
    import openpyxl
    towns=['Salem','Erode','Theni','Madurai','Chennai'];head=['id','district','language','story','payee','contact','role','date'];words='The caller said my parcel was stopped and I must pay a fee at once to release it from the office near the port'.split()
    rows=[[f'S{i}',towns[i%5],'English' if i%7 else '',' '.join(words[(i*k)%22] for k in range(1,9))+f' Paid Rs {1000+i} to {"gang%d@ybl"%(i%40) if i%9==0 else "shop%d@ybl"%i} from site s{i%600}.example','','','unknown',f'2026-12-{1+i%25:02}'] for i in range(5000)]
    for i in (7,77,777,1777,4777): rows[i][3]=''
    t=time.time();data=xlsx(('Day',[head,*rows]));made=time.time()-t;t=time.time();p=a.upload('/api/v1/preview','day.xlsx',data);one=time.time()-t;assert p.status==200 and p.json()['sheets'][0]['count']==5000,p.body[:300]
    t=time.time();x=a.upload('/api/v1/batches','day.xlsx',data,mapping=json.dumps(p.json()['sheets'][0]['mapping']));two=time.time()-t;assert x.status==201,x.body[:300];b=x.json();assert len(b['rows'])==4995 and len(b['leftOut'])==5 and len(x.body)<25e6 and b['campaigns'],(len(b['rows']),len(x.body))
    t=time.time();s=a.get('/api/v1/sites').json();three=time.time()-t;t=time.time();r=a.get(f'/api/v1/batches/{b["batchId"]}/results.xlsx');four=time.time()-t;assert r.status==200 and openpyxl.load_workbook(io.BytesIO(r.body),read_only=True)['Complaints'].max_row==4996 and len(s['sites'])>500
    print(f'      5,000 complaints: looked at in {one:.1f} s, read in {two:.1f} s, website table {three:.1f} s, results file {four:.1f} s, {len(x.body)/1e6:.1f} MB for the screen');assert one<20 and two<40 and three<40 and four<60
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
    huge=io.BytesIO();z=zipfile.ZipFile(huge,'w',zipfile.ZIP_DEFLATED);h=z.open('xl/workbook.xml','w');[h.write(b' '*1_000_000) for _ in range(170)];h.close();z.close()
    whole=zipfile.ZipFile(io.BytesIO(ok));cut=io.BytesIO();z=zipfile.ZipFile(cut,'w');[z.writestr(n,whole.read(n)[:len(whole.read(n))*2//3] if 'sheet1' in n else whole.read(n)) for n in whole.namelist()];z.close()
    dup=[GOOD[0],GOOD[1],GOOD[1]];empty=[GOOD[0]]
    for name,data in {'formula.xlsx':xlsx(('A',GOOD),edit=formula),'macro.xlsx':macro.getvalue(),'bomb.xlsx':bomb.getvalue(),'huge.xlsx':huge.getvalue(),'cut.xlsx':cut.getvalue(),'old.xls':b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'+b'0'*600,'locked.xlsx':b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'+b'0'*600,'not.xlsx':b'hello','a.exe':b'MZ','empty.xlsx':xlsx(('A',empty)),'x.csv':b'\xff\xfe\x00\x01'}.items():
        r=a.upload('/api/v1/batches',name,data);assert r.status==422 and r.json()['message'],(name,r.status,r.body[:200])
    r=a.upload('/api/v1/batches','big.xlsx',b'x'*22_000_000);assert r.status==413
    r=a.upload('/api/v1/batches','m.xlsx',ok,mapping='{"id":99}');assert r.status==422
    r=a.upload('/api/v1/batches','m.xlsx',ok,mapping='nonsense');assert r.status==422
    many=[GOOD[0]]+[[f'C{i}','Salem','text','',''] for i in range(5001)];assert a.upload('/api/v1/batches','many.xlsx',xlsx(('A',many))).status==422
    assert a.get('/api/v1/batches').json()==[],'a refused file left something behind'
    # The same number twice does not stop the day's file: the second line is left out, with its row and the reason.
    r=a.upload('/api/v1/batches','dup.xlsx',xlsx(('A',dup))).json();assert [x['id'] for x in r['rows']]==[GOOD[1][0]] and r['leftOut']==[{'row':3,'id':GOOD[1][0],'why':'It is the same line as row 2.','todo':'Nothing to do.'}],r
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
ALL=[a_whole_day_for_the_state,clues_are_remembered_from_day_to_day,what_was_read_is_kept_on_disk,one_bad_line_never_stops_the_others,notice_gate,lab_visits,saved_work_survives_a_restart,tampering_is_noticed,evidence_pack,bad_files_are_refused,excel_import,office_files_are_understood,pages_and_headers,only_this_computer,decisions_are_safe,lab_never_leaves_this_computer,bad_requests_are_explained,big_set_is_quick,port_in_use_is_handled]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        with App() as a:
            try: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log,log[-900:];print('PASS ',t.__name__.replace('_',' '))
            except Exception as x: failed+=1;tb=x.__traceback__;lines=[f.lineno for f in __import__('traceback').extract_tb(tb) if f.filename==__file__];print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:700],'line',lines[-1])
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
