"""Tests police cases in the local app: the folder, the files, the answers, the papers, the locked screen, and who may see what.
Run: python qa/test_cases.py [--part 1/3] [name of one check]"""
import csv,datetime,hashlib,io,json,os,re,subprocess,sys,tempfile,time,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from docx import Document
from qa.client import App,PRACTICE,ROOT
from qa.test_service import xlsx
K='/api/v1/dossiers'
CDR='Target No,Call Type,B Party No,Date,Time,Dur(s),First Cell ID,IMEI\n'
BANK='Txn Date,Txn Time,Narration,Debit,Credit,Balance\n'
def calls(own='9000061001',n=6,first='9000061900'):
    return CDR+''.join(f'{own},{"Voice OUT" if i%2 else "Voice IN"},{first if i<4 else 9000061000+i},{1+i%28:02}/11/2026,{(i*3)%24:02}:15:0{i%10},{30+i},T-1,99000001100001{i%2}\n' for i in range(n))
def new_folder(**files):
    d=Path(tempfile.mkdtemp(prefix='kaval-case-'))
    for n,v in files.items(): f=d/n.replace('__','.').replace('_IN_','/');f.parent.mkdir(exist_ok=True);f.write_bytes(v if isinstance(v,bytes) else v.encode())
    return d
def details(folder,number='201/2026',**k): return {**dict(number=number,station='Practice Station',district='Salem',incident='2026-11-20',description='Invented story',known='',folder=str(folder)),**k}
def opened(a,folder,number='201/2026',**k): r=a.post(K,details(folder,number,**k));assert r.status==201,r.body;return r.json()
def finish(a,id,limit=60):
    end=time.time()+limit
    while time.time()<end:
        j=a.get(f'{K}/{id}/job').json()
        if j['done']: return j
        time.sleep(.05)
    raise AssertionError('the files were not read in time')
def read(a,c,names=None):
    ids=[f['id'] for f in c['files'] if (f['name'] in names if names else f['state']=='waiting')];r=a.post(f'{K}/{c["id"]}/read',{'files':ids});assert r.status==200,r.body;finish(a,c['id']);return a.get(f'{K}/{c["id"]}').json()
def ask(a,c,q): r=a.post(f'{K}/{c["id"]}/ask',{'question':q});assert r.status==200,r.body;return r.json()
def practice(a): r=a.post(K+'/practice');assert r.status==201,r.body;return r.json()
def named(c,name): return next(f for f in c['files'] if f['name']==name)
def state(d): return {str(f.relative_to(d)):(hashlib.sha256(f.read_bytes()).hexdigest(),f.stat().st_mtime_ns) for f in d.rglob('*') if f.is_file()}
def steps(a,kind): return [x['data'] for x in a.get('/api/v1/history?kind='+kind.replace(' ','%20')).json()['events']]

def only_the_officer_of_the_case_sees_it(a):
    c=practice(a);id=c['id'];p=a.post(f'{K}/{id}/papers',{'kind':'summary','fields':{}}).json();f=next(f['id'] for f in c['files'] if f['state']=='read')
    ways=[('GET',K),('GET',K+'/folders'),('POST',K,details('C:\\none')),('POST',K+'/practice'),('GET',f'{K}/{id}'),('POST',f'{K}/{id}',{**{k:'' for k in ('station','district','incident','description','known')},'expectedVersion':1}),('POST',f'{K}/{id}/scan'),('POST',f'{K}/{id}/files/{f}',{'kind':'cdr'}),('POST',f'{K}/{id}/read',{'files':[f]}),('GET',f'{K}/{id}/job'),('POST',f'{K}/{id}/stop'),('GET',f'{K}/{id}/lines?file={f}&row=6'),('GET',f'{K}/{id}/refused?file={f}'),('POST',f'{K}/{id}/ask',{'question':'top contacts'}),('POST',f'{K}/{id}/papers',{'kind':'summary'}),('GET',f'{K}/{id}/papers/{p["id"]}.txt')]
    go=lambda w:a.get(w[1]) if w[0]=='GET' else a.post(w[1],w[2] if len(w)>2 else {})
    for who in ('admin','auditor'):
        a.use(who)
        for w in ways: r=go(w);assert r.status==403,(who,w[:2],r.status)
        assert a.upload('/api/v1/templates','x.docx',b'x').status==403
    # A second officer has an own list and cannot reach this case by its id.
    a.use('admin');assert a.post('/api/v1/people',dict(name='Mala',username='mala',role='officer',rank='Inspector',password='first password 1')).status==201
    a.use('mala','first password 1');a.post('/api/v1/session/password',{'old':'first password 1','password':'second password 2'});assert a.get(K).json()['cases']==[]
    for w in ways[4:]: r=go(w);assert r.status==404,(w[:2],r.status)
    mine=practice(a);assert mine['id']!=id and mine['number'].endswith('mala');assert not any(id in json.dumps(x) for x in a.get(K).json()['cases'])
    text=json.dumps(ask(a,mine,'which cases have the same device'));assert '131/2026 (practice) mala' in text and '131/2026 (practice):' not in text,'an answer used a case of another officer'
    a.use('dig');assert len(a.get(K).json()['cases'])>=2 and a.get(f'{K}/{id}').json()['mine'] is False
    a.use('officer');assert a.get(K+'/C-none').status==404 and a.get(f'{K}/{id}/papers/D-none.pdf').status==404
def the_folder_is_checked(a):
    d=new_folder(a__csv=calls());bad=lambda folder,**k:a.post(K,details(folder,**k))
    for f,say in (('','Choose the folder'),('Cases\\118','no such folder'),(str(d/'none'),'no such folder'),('\\\\server\\share\\118','another computer'),('//server/share','another computer'),(str(d.anchor),'whole drive'),(str(Path.home()),'much more than one case'),(str(Path.home().parent),'much more than one case'),(str(ROOT),'KAVAL itself'),(str(ROOT/'core'),'KAVAL itself'),(str(a.data),'KAVAL itself'),*([(os.environ['SystemRoot']+'\\System32','much more than one case')] if os.name=='nt' else [])):
        r=bad(f);assert r.status==422 and say in r.json()['message'] and r.json()['fields']==['folder'],(f,r.body)
    for k,v in (('number',''),('station',''),('district',''),('incident','20/11/2026'),('incident','2999-01-01'),('known','not a number')): r=bad(d,**{k:v});assert r.status==422 and r.json()['fields']==[k],(k,r.body)
    c=opened(a,d);(d/'inside').mkdir()
    for f in (d,d/'inside',str(d).upper()): r=bad(f,number='202/2026');assert r.status==409 and 'already belongs' in r.json()['message'],(f,r.body)
    r=bad(new_folder(b__csv=calls()));assert r.status==409 and r.json()['fields']==['number'],'one crime number is one case'
    w=a.get(K+'/folders').json();assert w['folders'] and w['up'] is None;w=a.get(K+'/folders?path='+str(d).replace('\\','%5C').replace(' ','%20')).json();assert [x['name'] for x in w['folders']]==['inside'] and w['files']==1 and 'a.csv' not in json.dumps(w),'names of files are not shown before the folder is chosen'
    assert a.get(K+'/folders?path=%5C%5Cserver%5Cx').status==422
    e=a.post(f'{K}/{c["id"]}',{**{k:c[k] for k in ('station','district','incident')},'description':'New words','known':'90000 61001','expectedVersion':1}).json();assert e['description']=='New words' and e['known']==['9000061001'] and e['version']==2 and e['number']=='201/2026'
    assert a.post(f'{K}/{c["id"]}',{**{k:c[k] for k in ('station','district','incident','description')},'known':'','expectedVersion':1}).status==409
def files_are_listed_first_and_never_changed(a):
    d=new_folder(calls__csv=calls(),more_IN_bank__xlsx=xlsx(('Sheet1',[['Txn Date','Txn Time','Narration','Debit','Credit','Balance'],['02/11/2026','06:16:00','UPI/1/practice@okaxis',500,None,1500],['03/11/2026','10:00:00','NEFT',None,900,2400]])),old__xls=bytes.fromhex('d0cf11e0a1b11ae1')+b'x'*90,picture__jpg=b'\xff\xd8\xff',letter__docx=b'PK\x03\x04',note__txt='Dear Sir,\nplease find the records.\n',pack__zip=b'PK\x03\x04',empty__csv=b'',odd__bin=b'x')
    before=state(d);c=opened(a,d);got={f['name']:(f['state'],f['kind'],f['why']) for f in c['files']};assert len(got)==9 and c['look'] is None,got
    assert got['calls.csv'][:2]==('waiting','cdr') and got['more/bank.xlsx'][:2]==('waiting','bank'),got
    for n,say in (('old.xls','.xls workbook'),('picture.jpg','picture'),('letter.docx','letters'),('pack.zip','Unpack'),('empty.csv','empty'),('odd.bin','does not know')): assert got[n][0]=='unsupported' and say in got[n][2],(n,got[n])
    assert all(f['sha']==before[str(Path(f['name']))][0] for f in c['files']),'the fingerprint is of the file as it lies in the folder'
    assert a.post(f'{K}/{c["id"]}/ask',{'question':'top contacts'}).status==422,'nothing is read before the officer says so';assert steps(a,'case file read')==[]
    assert a.post(f'{K}/{c["id"]}/read',{'files':[]}).status==422 and a.post(f'{K}/{c["id"]}/read',{'files':[named(c,'old.xls')['id']]}).status==422
    c=read(a,c,['calls.csv']);assert named(c,'calls.csv')['state']=='read' and named(c,'more/bank.xlsx')['state']=='waiting' and c['look']['counts']['calls']==6 and c['look']['counts']['money']==0,'only the chosen file is read'
    c=read(a,c);assert named(c,'more/bank.xlsx')['records']==2 and named(c,'note.txt')['state']=='failed'
    # A wrong guess is corrected by the officer, and the old lines are gone until the file is read again.
    f=named(c,'calls.csv');c=a.post(f'{K}/{c["id"]}/files/{f["id"]}',{'kind':'bank'}).json();assert named(c,'calls.csv')['state']=='waiting' and c['look']['counts']['calls']==0 and a.get(f'{K}/{c["id"]}/lines?file={f["id"]}&row=2').json()['lines']==[]
    c=read(a,c,['calls.csv']);assert named(c,'calls.csv')['state']=='failed' and named(c,'calls.csv')['why'];c=a.post(f'{K}/{c["id"]}/files/{f["id"]}',{'kind':'cdr'}).json();c=read(a,c,['calls.csv']);assert named(c,'calls.csv')['records']==6
    assert a.post(f'{K}/{c["id"]}/files/{f["id"]}',{'kind':'love letters'}).status==422
    for n in ('201-2026 report','x'): a.post(f'{K}/{c["id"]}/papers',{'kind':'summary','fields':{}})
    assert state(d)==before,'a file in the case folder was changed, added or touched'
def one_bad_file_never_stops_the_others(a):
    book=openpyxl.Workbook();book.active.append(['Date','Time','Debit','Credit','Balance']);book.active.append(['01/11/2026','10:00:00',5,None,'=A1+1']);f=io.BytesIO();book.save(f)
    macro=io.BytesIO(f.getvalue());z=zipfile.ZipFile(macro,'a');z.writestr('xl/vbaProject.bin',b'x');z.close();good=xlsx(('S',[['a']]))
    d=new_folder(z_good__csv=calls(),formula__xlsx=f.getvalue(),macro__xlsx=macro.getvalue(),broken__xlsx=good[:len(good)//2],liar__xlsx=b'just words',binary__csv=b'\x00\x01\x02,\x00\n'*20,scan__pdf=b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF',half__csv=calls()+'9000061001,Voice OUT,9000061900,31/02/2026,25:99:00,ten,T-1,1\n9000061001,Voice OUT,,01/11/2026,10:00:00,5,T-1,1\nTotal,,,,,,,\n')
    c=opened(a,d);say={f['name']:f['why'] for f in c['files']};assert 'formula' in say['formula.xlsx'] and 'macros' in say['macro.xlsx'] and 'damaged' in say['broken.xlsx'] and 'does not match' in say['liar.xlsx'] and 'text file' in say['binary.csv'],say
    c=read(a,c);assert named(c,'z_good.csv')['state']=='read','a bad file stopped a good one';assert named(c,'scan.pdf')['state'] in ('failed','unsupported') and named(c,'scan.pdf')['why'],named(c,'scan.pdf')
    h=named(c,'half.csv');assert h['records']==6 and h['rejected']==3,h;no=a.get(f'{K}/{c["id"]}/refused?file={h["id"]}').json();assert [x['row'] for x in no]==[8,9,10] and all(len(x['why'])>8 for x in no) and no[0]['cells'][3]=='31/02/2026',no
    # A file that goes away between the list and the reading is one failed file, not a failed job.
    e=new_folder(a__csv=calls(),b__csv=calls('9000061002'));c=opened(a,e,'202/2026');(e/'a.csv').unlink();c=read(a,c);assert named(c,'a.csv')['state']=='failed' and named(c,'b.csv')['state']=='read'
def every_answer_names_the_file_and_the_row(a):
    c=practice(a);folder=Path(c['folder']);raw={}
    for f in c['files']:
        p=folder/f['name']
        if f['state']!='read': continue
        raw[f['id']]=list(csv.reader(io.StringIO(p.read_text(encoding='utf8')))) if p.suffix=='.csv' else [[str(x) if x is not None else '' for x in r] for r in openpyxl.load_workbook(p,read_only=True).active.iter_rows(values_only=True)]
    n=0
    for q,tool in (('Who are the top 10 contacts?','top'),('Which calls were between 2 AM and 4 AM?','calls'),('Which numbers used the same handset?','device'),('Which calls were within 5 minutes of a payment?','near'),('Where did money come in and leave at once?','fast'),('Which IP addresses did he use?','ip'),('who owns 9000071002','owner'),('calls forwarded','forward'),('first and last call of each day','daily'),('round amounts','round')):
        r=ask(a,c,q);assert r['tool']==tool and r['rows'],(q,r['tool'],r['say']['en']);assert r['by']['rules']=='KAVAL rules 10.0'
        for row in r['rows']:
            assert row['src'],(q,row);phones=[re.sub(r'\D','',str(v)) for v in row['cells'] if re.fullmatch(r'[6-9]\d{9}',str(v))]
            for f,line in row['src']: cells=raw[r['files'][f]['id']][line-1];n+=1;assert any(cells),(q,line)
            if phones and tool in ('top','calls'): line=raw[r['files'][row['src'][0][0]]['id']][row['src'][0][1]-1];assert any(p in ''.join(line) for p in phones),(q,row,line)
    assert n>60,n;f,line=ask(a,c,'Which calls were between 2 AM and 4 AM?')['rows'][0]['src'][0];x=a.get(f'{K}/{c["id"]}/lines?file={next(f["id"] for f in c["files"] if f["name"]=="CDR_9000071001.csv")}&row={line}').json();assert x['file']=='CDR_9000071001.csv' and 'B Party No' in x['head']['cells'] and len(x['lines'])==5 and any(l['row']==line for l in x['lines'])
    assert a.get(f'{K}/{c["id"]}/lines?file=F-none&row=1').status==404
    t=ask(a,c,'அதிகம் பேசிய எண்கள் எவை?');assert t['lang']=='ta' and re.search('[஀-௿]',t['say']['ta']) and t['tool']=='top';t=ask(a,c,'night la yaar kitta pesinaan');assert t['tool'] in ('night','calls','top'),t['tool']
    no=ask(a,c,'what was said in the call');assert not no['rows'] and 'not' in no['say']['en'].lower();no=ask(a,c,'who will win the election');assert no.get('unread') and not no['rows'];no=ask(a,c,'closing balance of the account');assert no.get('unread') and not no['rows'] and 'Show all the payments' in no['tries'] and 'aiTry' not in no and ask(a,c,no['tries'][0])['tool']=='money','a question that is not understood gets buttons, not a guess';no=ask(a,c,'is he the criminal');assert no['tool']=='guilt' and not no['rows']
    none=ask(a,c,'tell me about 9999988888');assert not none['rows'] or 'no ' in none['say']['en'].lower(),none['say']
def questions_stay_with_their_case(a):
    c=practice(a);other=next(x for x in a.get(K).json()['cases'] if x['id']!=c['id']);one=ask(a,c,'Who are the top 10 contacts?');two=ask(a,c,'only 3');assert two['tool']=='top' and len(two['rows'])==3,'a short second question goes on from the first'
    ask(a,other,'which calls at night');assert [x['question'] for x in a.get(f'{K}/{c["id"]}').json()['chat']]==['Who are the top 10 contacts?','only 3'] and [x['question'] for x in a.get(f'{K}/{other["id"]}').json()['chat']]==['which calls at night']
    first=ask(a,other,'only 3');assert first['tool']!='top','a question went on from another case';same=a.get(f'{K}/{c["id"]}').json();a.stop();a.start();back=a.get(f'{K}/{c["id"]}').json();assert back['chat']==same['chat'] and back['chat'][0]['rows']==one['rows'] and back['files']==same['files'] and back['look']==same['look'],'something was lost when KAVAL closed'
    assert ask(a,c,'only 2')['tool']=='top' and {x['number']:x['asked'] for x in a.get(K).json()['cases']}[c['number']]==3
    both=ask(a,c,'which cases have the same device');assert any('131/2026' in json.dumps(r) and 'row' in json.dumps(r) for r in both['rows']),both['rows']
def a_changed_file_is_noticed(a):
    d=new_folder(a__csv=calls(n=6),b__csv=calls('9000061002',4));c=read(a,opened(a,d));assert c['look']['counts']['calls']==10;old=named(c,'a.csv')['readSha']
    (d/'a.csv').write_text(calls(n=9));(d/'b.csv').unlink();(d/'c.csv').write_text(calls('9000061003',3));r=a.post(f'{K}/{c["id"]}/scan').json();assert r['scan']=={'files':2,'new':1,'changed':1,'gone':1,'more':False},r['scan']
    x=named(r,'a.csv');assert x['state']=='changed' and x['readSha']==old and x['sha']!=old and named(r,'b.csv')['state']=='missing' and named(r,'c.csv')['state']=='waiting' and r['look']['counts']['calls']==10,'answers stay on what was read until the officer reads again'
    r=read(a,r,['a.csv','c.csv']);assert named(r,'a.csv')['readSha']==named(r,'a.csv')['sha']!=old and r['look']['counts']['calls']==16;assert a.post(f'{K}/{c["id"]}/scan').json()['scan']=={'files':2,'new':0,'changed':0,'gone':0,'more':False}
    d.rename(d.with_name(d.name+'-moved'));r=a.get(f'{K}/{c["id"]}').json();assert r['here'] is False and r['look']['counts']['calls']==16 and a.post(f'{K}/{c["id"]}/scan').status==422
def papers_are_complete_or_not_made(a):
    c=practice(a);url=f'{K}/{c["id"]}/papers';r=a.post(url,{'kind':'telecom','fields':{}});assert r.status==422 and set(r.json()['fields'])=={'to','law','start','end','things','asks'} and a.get(f'{K}/{c["id"]}').json()['papers']==[],r.body
    good={'to':'Practice Mobile A, Nodal Officer','things':'90000 71900','start':'2026-11-01','end':'2026-12-12','asks':['cdr','caf'],'law':'Practice power 1'}
    for k,v in (('start','2026-12-31'),('things','ravi'),('end','soon'),('asks',['everything'])): r=a.post(url,{'kind':'telecom','fields':{**good,k:v}});assert r.status==422 and k in r.json()['fields'],(k,r.body)
    get=lambda p,e:a.get(f'{url}/{p["id"]}.{e}');text=lambda p:get(p,'txt').body.decode('utf-8-sig');words=lambda b:'\n'.join([p.text for p in Document(io.BytesIO(b)).paragraphs]+[x.text for t in Document(io.BytesIO(b)).tables for r in t.rows for x in r.cells])
    r=a.post(url,{'kind':'telecom','fields':good});assert r.status==201,r.body;p=r.json();t=text(p);w=words(get(p,'docx').body);sha=named(c,'CDR_9000071001.csv')['readSha']
    for x in ('118/2026','Practice Mobile A','90000 71900','01/11/2026','12/12/2026','Practice power 1','Officer A (practice)','NOT ISSUED'): assert x in t and x in w or x=='NOT ISSUED' and x in t,x
    assert 'processed extract' not in t and sha not in t and '{{' not in t and get(p,'pdf').body[:5]==b'%PDF-','a letter carries no fingerprints'
    for e in ('docx','pdf','txt'): assert hashlib.sha256(get(p,e).body).hexdigest()==p['files'][e],e
    b=a.post(url,{'kind':'bank','fields':{**good,'things':'nila.traders@okaxis','asks':['statement','holder'],'lang':'ta'}});assert b.status==201,b.body;tt=text(b.json());assert 'nila.traders@okaxis' in tt and 'வங்கி' in tt+b.json()['title'] and 'Please' not in tt
    said=ask(a,c,'Who are the top 10 contacts?');r=a.post(url,{'kind':'report','fields':{'answers':[said['id']],'remarks':'Check the second number.'}}).json();t=text(r)
    for x in ('processed extract. Original files are preserved unaltered.',sha,'Who are the top 10 contacts?','Check the second number.','CDR_9000071001.csv, row','118/2026','signs to check'): assert x in t,x
    assert all(f['readSha'] in t for f in c['files'] if f.get('readSha')),'a source file is missing from the report'
    again=a.post(url,{'kind':'report','fields':{'answers':[]}}).json();assert (r['version'],again['version'])==(1,2) and text(r)==t and r['id']!=again['id'],'an old version was replaced'
    have=list((a.data/'case-papers'/c['id']).iterdir());assert len(have)==12 and not list(Path(c['folder']).rglob('*.docx')),'papers go to their own folder'
    f=next(x for x in have if x.name.startswith(r['id']) and x.suffix=='.txt');f.write_bytes(f.read_bytes()+b' ');assert get(r,'txt').status==409 and steps(a,'changed file found'),'a changed paper was handed out'
def an_officers_own_letter_is_filled(a):
    c=practice(a);url=f'{K}/{c["id"]}/papers';d=Document();d.add_paragraph('Case {{Case number}} at {{station}} on {{today}}.');p=d.add_paragraph('Shop: {{');p.add_run('name of ').bold=True;p.add_run('the shop}}');d.add_table(1,1).cell(0,0).text='{{officer}}';f=io.BytesIO();d.save(f)
    r=a.upload('/api/v1/templates','../../My letter.docx',f.getvalue());assert r.status==201,r.body;t=r.json();assert t['name']=='My letter.docx' and t['ask']==['name of the shop'],t;assert a.upload('/api/v1/templates','same.docx',f.getvalue()).json()['id']==t['id']
    r=a.post(url,{'kind':'template','fields':{'template':t['id'],'values':{}}});assert r.status==422 and r.json()['fields']==['name of the shop']
    r=a.post(url,{'kind':'template','fields':{'template':t['id'],'values':{'name of the shop':'Practice Stores {{today}}','case number':'999/1999'}}}).json();b=a.get(f'{url}/{r["id"]}.docx').body;w=Document(io.BytesIO(b));text='\n'.join([x.text for x in w.paragraphs]+[x.text for t_ in w.tables for q in t_.rows for x in q.cells]);assert '118/2026' in text and '999/1999' not in text and 'Practice Stores' in text and 'Officer A (practice)' in text,text
    plain=Document();plain.add_paragraph('Nothing to fill');g=io.BytesIO();plain.save(g);out=io.BytesIO(f.getvalue());z=zipfile.ZipFile(out,'a');z.writestr('word/vbaProject.bin',b'x');z.close();far=io.BytesIO();src=zipfile.ZipFile(io.BytesIO(f.getvalue()));z=zipfile.ZipFile(far,'w')
    for n in src.namelist(): z.writestr(n,src.read(n).replace(b'</Relationships>',b'<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="http://outside.example/t.dotm" TargetMode="External"/></Relationships>') if n=='word/_rels/document.xml.rels' else src.read(n))
    z.close()
    for n,b,say in (('a.docx',g.getvalue(),'no places'),('b.docx',out.getvalue(),'program'),('c.docx',b'hello','.docx'),('d.docx',far.getvalue(),'another computer')): r=a.upload('/api/v1/templates',n,b);assert r.status==422 and say in r.json()['message'],(n,r.body)
def the_history_says_what_was_done(a):
    c=practice(a);q='Tell me about 90000 71900 in secret words';ask(a,c,q);p=a.post(f'{K}/{c["id"]}/papers',{'kind':'summary','fields':{}}).json();a.get(f'{K}/{c["id"]}/papers/{p["id"]}.pdf');a.use('auditor');h=a.get('/api/v1/history').json();assert h['check']['ok']
    kinds={k:steps(a,k) for k in ('case opened','case folder scanned','case file read','case file not read','case question','case paper','case paper saved')};assert all(kinds.values()),{k:len(v) for k,v in kinds.items()}
    assert kinds['case question'][0]['rules']==kinds['case paper'][0]['rules']=='KAVAL rules 10.0';r=next(x for x in kinds['case file read'] if x['file']=='CDR_9000071001.csv');assert r['sha']==hashlib.sha256((Path(c['folder'])/r['file']).read_bytes()).hexdigest() and r['records']==316 and r['by']=='Officer A (practice)' and r['computer'],r
    everything=json.dumps(h)+a.get('/api/v1/history.csv').body.decode('utf-8-sig');assert 'secret words' not in everything and '9000071900' not in everything,'the words of a question belong to the case, not to the history'
    a.use('sp');[a.get(f'{K}/{c["id"]}') for _ in range(3)];seen=steps(a,'case looked at');assert [(x['by'],x['case']) for x in seen]==[('SP C (practice)',c['number'])],('one visit is one step',seen)
    log=(a.data/'server.log').read_text(encoding='utf8');assert '9000071900' not in log and 'secret words' not in log and 'Selvi' not in log and '118' not in log,'case data was written to a log file'
def a_locked_screen_shows_nothing(a):
    c=practice(a);s=a.get('/api/v1/session').json();assert s['lockAfter']==30 and s['locked'] is None;assert a.post('/api/v1/session/lock').status==200
    for path in (K,f'{K}/{c["id"]}','/api/v1/batches','/api/v1/history'): r=a.get(path);assert r.status==401 and r.json()['code']=='locked' and '118/2026' not in r.body.decode(),(path,r.body)
    s=a.get('/api/v1/session').json();assert s['user'] is None and s['locked']['username']=='officer';assert a.post('/api/v1/session/unlock',{'password':'wrong'}).status==422 and a.get(K).status==401;r=a.post('/api/v1/session/unlock',{'password':PRACTICE});assert r.status==200 and r.json()['user']['username']=='officer' and a.get(K).status==200
    assert a.post('/api/v1/session/unlock',{'password':PRACTICE}).status==422,'a screen that is open cannot be unlocked';assert a.post('/api/v1/lock-time',{'minutes':5}).status==403;a.use('admin');assert a.post('/api/v1/lock-time',{'minutes':7}).status==422 and a.post('/api/v1/lock-time',{'minutes':5}).json()=={'minutes':5} and a.get('/api/v1/people').json()['lock']==5
    a.use('auditor');assert steps(a,'screen locked')[0]['why']=='by hand' and len(steps(a,'screen unlocked'))==1 and steps(a,'lock time changed')[0]['minutes']==5
    a.use('officer');a.post('/api/v1/session/lock')
    for _ in range(5): last=a.post('/api/v1/session/unlock',{'password':'wrong'})
    assert 'Wait' in last.json()['message'] and a.post('/api/v1/session/unlock',{'password':PRACTICE}).status==422,'guessing was not stopped'
def a_long_list_is_read_in_a_minute(a):
    big=CDR+''.join(f'9000061001,{"Voice OUT" if i%3 else "Voice IN"},{9000062000+i*7%900},{1+i//4000:02}/{9+i//40000%2:02}/2026,{i//167%24:02}:{i//3%60:02}:{i%60:02},{i%600},T-{i%40},990000011000017\n' for i in range(100_000));d=new_folder(big__csv=big,**{f's{i}__csv':calls(f'90000630{i:02}') for i in range(8)})
    t=time.time();c=opened(a,d);print(f'      100,000 calls and 8 small files listed in {time.time()-t:.1f} s');t=time.time();c=read(a,c,['big.csv']);took=time.time()-t;t=time.time();r=ask(a,c,'Who are the top 10 contacts?');quick=time.time()-t;print(f'      read in {took:.1f} s, first answer in {quick:.1f} s');assert named(c,'big.csv')['records']==100_000 and took<60 and quick<10 and len(r['rows'])==10
    # Reading can be stopped, and later it goes on with what is left.
    ids=[f['id'] for f in c['files']];assert a.post(f'{K}/{c["id"]}/read',{'files':[named(c,'big.csv')['id'],*[i for i in ids if i!=named(c,'big.csv')['id']]]}).status==200;assert a.post(f'{K}/{c["id"]}/read',{'files':ids}).status==409 and a.post(f'{K}/{c["id"]}/scan').status==409,'two jobs at once';a.post(f'{K}/{c["id"]}/stop');j=finish(a,c['id']);assert j['stopped'] and j['read']<9
    c=a.get(f'{K}/{c["id"]}').json();left=[f for f in c['files'] if f['state']=='waiting'];assert left;c=read(a,c);assert all(f['state']=='read' for f in c['files'])
def nothing_in_the_case_part_goes_online(_):
    files=('casework','casestore','casepapers','records','pdftext');text={f:(ROOT/f'core/service/{f}.py').read_text(encoding='utf8') for f in files}
    for f,t in text.items(): assert not re.search(r'\b(urllib|requests|http\.client|socket|httpx|aiohttp|smtplib|ftplib)\b',t) and not re.search(r'(from|import)[^\n]*\b(net|lab_visit|daily|patrol)\b',t),f
    code="import sys;import core.service.records,core.service.pdftext,core.service.casestore;bad=[m for m in ('core.service.net','core.service.daily','core.service.patrol','urllib.request') if m in sys.modules];print(bad)"
    out=subprocess.run([sys.executable,'-c',code],cwd=ROOT,capture_output=True,text=True);assert out.stdout.strip()=='[]' ,out.stdout+out.stderr
    for f in ('cases','ask','casepile'): t=(ROOT/f'core/{f}.js').read_text(encoding='utf8');assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|require)\b\s*\(',t),f
ALL=[papers_are_complete_or_not_made,only_the_officer_of_the_case_sees_it,a_long_list_is_read_in_a_minute,questions_stay_with_their_case,files_are_listed_first_and_never_changed,a_changed_file_is_noticed,every_answer_names_the_file_and_the_row,one_bad_file_never_stops_the_others,the_folder_is_checked,an_officers_own_letter_is_filled,the_history_says_what_was_done,a_locked_screen_shows_nothing,nothing_in_the_case_part_goes_online]
ALONE={nothing_in_the_case_part_goes_online}
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts];assert todo
    for t in todo:
        a=None;s=time.time()
        try:
            if t in ALONE: t(None)
            else:
                with App() as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '),f'({time.time()-s:.0f} s)')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-700:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:900],'line',lines,'\n',log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
