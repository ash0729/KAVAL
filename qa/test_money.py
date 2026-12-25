"""Tests bank accounts in the local app: answers, what stays hidden, who may see a whole number, and requests to a bank.
Run: python qa/test_money.py [--part 1/2] [name of one check]"""
import csv,io,json,sys,time,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from docx import Document
from qa.client import App,ROOT
from qa.test_desk import K,fingerprints_hold,load_sources,opened,verdict,words
from qa.test_service import demo,flag,xlsx
NUMBERS=sorted({v for n in ('accounts','statements') for r in csv.reader((ROOT/f'qa/sources/{n}.csv').read_text(encoding='utf8').splitlines()) for v in r if v.isdigit() and len(v)==13})
def money(a,b): r=a.get(K+'accounts?batchId='+b['batchId']);assert r.status==200,r.body;return r.json()
def steps(a,kind): return [x['data'] for x in a.get(K+'history?kind='+kind.replace(' ','%20')).json()['events']]
def show(a,b,id,reason='Needed for the letter to the bank'): return a.post(K+'accounts/number',{'batchId':b['batchId'],'account':id,'reason':reason})
def ending(m,last): return next(x for x in m['accounts'] if x['name'].endswith(last))
def ask(a,b,to,items_,**k): return {**dict(batchId=b['batchId'],to=to,items=items_,law='Placeholder for the legal team',reference='CR 12/2026',approver=a.id('dig')),**k}

def five_strangers_become_one_account(a):
    b=demo(a);m=money(a,b);assert m['accounts']==[] and m['counts']=={'ids':22,'answered':0,'accounts':0,'statements':0};groups=json.dumps(b['campaigns'])
    load_sources(a,'accounts');m=money(a,b);x=m['accounts'][0];assert len(x['ids'])==5==len(x['alone']) and not x['groups'] and x['money'] is None and m['counts']['answered']==14
    alone=[r for r in b['rows'] if r['id'] in x['complaints']];assert len(alone)==5 and not any(r.get('campaign') for r in alone),'they must be unconnected without the bank'
    load_sources(a,'statements');m=money(a,b);assert m['accounts'][0]['money']['left']>0 and len(m['accounts'][0]['signs'])==4 and any(len(y['feeds'])==2 for y in m['accounts'])
    assert json.dumps(a.get(K+'batches/'+b['batchId']).json()['campaigns'])==groups,'a bank answer must not change the linked groups'
    d=[d for d in a.get(K+'intel?batchId='+b['batchId']).json()['disagreements'] if d['rule']=='account'];assert len(d)==1 and d[0]['subject']['value']=='kurinji.hr@okicici'
    r=a.post(K+'disagreements',{'batchId':b['batchId'],'id':d[0]['id'],'basis':d[0]['basis'],'trust':d[0]['claims'][1]['source'],'reason':'The bank confirmed it by letter'});assert r.status==200,r.body;m=money(a,b);assert not m['split'] and len(ending(m,'6634')['complaints'])==8
    a.stop();a.start();assert money(a,b)==m,'nothing is lost when KAVAL is closed'
def whole_numbers_stay_hidden(a):
    b=demo(a);load_sources(a);load_sources(a,'accounts','statements');q='batchId='+b['batchId'];assert len(NUMBERS)==9,NUMBERS
    for who in ('officer','dig','auditor','admin'):
        a.use(who)
        for path in ('accounts?'+q,'intel?'+q,'batches/'+b['batchId'],'sources','sources/accounts/facts','sources/statements/facts','history','places.geojson?'+q,'cases/TN-003/pack.zip?'+q,'papers'):
            r=a.get(K+path);body=r.body
            if path.startswith('cases') and r.status==200: z=zipfile.ZipFile(io.BytesIO(body));body=b''.join(z.read(n) for n in z.namelist())
            assert not [n for n in NUMBERS if n.encode() in body],(who,path)
    f=a.get(K+'sources/statements/facts').json();assert len(f)==88 and all(x['value'].count('··')==1 for x in f) and not any('other' in x or 'from' in x or 'account' in x for x in f)
    assert not any(r['kind'] in ('link','transfer') for r in a.get(K+'intel?'+q).json()['records']);assert not any(n.encode() in (a.data/'server.log').read_bytes() for n in NUMBERS)
def a_whole_number_needs_a_reason(a):
    b=demo(a);load_sources(a,'accounts','statements');m=money(a,b);id=m['accounts'][0]['id']
    r=show(a,b,id,'  because  ');assert r.status==422 and r.json()['fields']==['reason'];assert not steps(a,'account number shown')
    r=show(a,b,id);assert r.status==200 and r.json()['number']=='5500731947306' and r.headers['Cache-Control']=='no-store'
    assert show(a,b,next(x['id'] for x in m['accounts'] if x['feeds'])).status==200;assert show(a,b,'DEMB-7306-0000').status==404 and show(a,{'batchId':'B-none'},id).status==404
    for who in ('auditor','admin'): a.use(who);assert show(a,b,id).status==403
    a.use('auditor');e=steps(a,'account number shown');assert len(e)==2 and e[1]['account']=='DEMB ··7306' and e[1]['reason']=='Needed for the letter to the bank' and e[1]['by']=='Officer A (practice)' and not any(n in json.dumps(e) for n in NUMBERS)
    text=a.get(K+'history.csv').body.decode('utf-8-sig');assert 'Needed for the letter' in text and not any(n in text for n in NUMBERS)
def one_file_may_hold_both_answers(a):
    b=demo(a);read=lambda n:list(csv.reader((ROOT/f'qa/sources/{n}.csv').read_text(encoding='utf8').splitlines()))
    w=openpyxl.Workbook();w.remove(w.active)
    for n in ('accounts','statements'):
        s=w.create_sheet(n)
        for r in read(n): s.append(r)
    f=io.BytesIO();w.save(f);r=a.upload(K+'accounts/answer','answer.xlsx',f.getvalue());assert r.status==200,r.body;x=r.json();assert [(y['source'],y['records'],y['repeat']) for y in x['read']]==[('accounts',15,False),('statements',88,False)] and not x['notRead']
    assert money(a,b)['counts']['statements']==2;again=a.upload(K+'accounts/answer','answer.xlsx',f.getvalue()).json();assert all(y['repeat'] for y in again['read'])
    one=a.upload(K+'accounts/answer','only.csv',(ROOT/'qa/sources/statements.csv').read_bytes());assert [y['source'] for y in one.json()['read']]==['statements']
    for name,data,say in (('x.csv',b'a,b\n1,2\n','no bank answer'),('x.csv',b'Payment ID,Account number,IFSC,Reply number,Reply date\nxy@ybl,9.02E+12,DEMA0000214,R-1,2026-12-22\n','Excel shortened'),('x.csv',b'','')):
        r=a.upload(K+'accounts/answer',name,data);assert r.status==422 and say in r.json()['message'],r.body
    # Excel keeps real dates and numbers in its own way. The time of day must survive, because it says how fast money left.
    import datetime as D
    rows=[read('statements')[0],[9021004824821,'DEMA0000214',D.datetime(2026,12,1,9,5),'In',1000,'','','','UPI',111111111111],[9021004824821,'DEMA0000214',D.datetime(2026,12,2,9,4),'Out',900,'',5500731947306,'DEMB0000377','IMPS',111111111112]];own=xlsx(('Lines',rows))
    with App() as c: d=demo(c);r=c.upload(K+'accounts/answer','own.xlsx',own);assert r.status==200,r.body;x=ending(money(c,d),'4821');assert x['money']['fast']==90000 and x['to'][0]['name']=='DEMB ··7306',x['money']
def switched_off_means_not_used(a):
    b=demo(a);load_sources(a,'accounts','statements');a.use('admin')
    for id in ('accounts','statements'): assert a.post(K+f'sources/{id}/switch',{'on':False}).status==200
    a.use('officer');m=money(a,b);assert not m['accounts'] and not m['split'];r=a.upload(K+'accounts/answer','a.csv',(ROOT/'qa/sources/accounts.csv').read_bytes());assert r.status==409 and 'switched' in r.json()['message']
    a.use('admin');assert a.post(K+'sources/accounts/switch',{'on':True}).status==200;m=money(a,b);assert m['counts']['accounts']==5 and not m['counts']['statements']
    a.use('officer');f=next(f for c in a.get(K+'sources').json()['connections'] if c['id']=='accounts' for f in c['files']);assert a.post(K+f'sources/files/{f["id"]}/remove',{}).status==200;assert not money(a,b)['accounts'],'a removed file must stop counting at once'
def a_request_needs_two_people(a):
    b=demo(a);load_sources(a,'accounts','statements');m=money(a,b);q=next(q for q in m['asks'] if q['key']=='DEMC');keys=[i['key'] for i in q['items']];assert len(keys)==2
    check=lambda **k:{i['id'] for i in a.post(K+'requests/check',{**ask(a,b,'DEMC',keys),**k}).json()['items'] if i['status']!='pass'}
    assert check()=={'decision'} and check(items=[])=={'what','decision'} and check(law='')=={'decision','law'} and check(to='DEMX')=={'who','what','decision'} and check(approver='')=={'decision','people'}
    assert a.post(K+'requests',ask(a,b,'DEMC',keys)).status==422;assert flag(a,b,'TN-046').status==200;assert check()==set()
    r=a.post(K+'requests',ask(a,b,'DEMC',keys));assert r.status==201,r.body;ref=r.json()['ref'];assert ref.startswith('KBR-') and r.json()['title']=='Practice Bank C, code DEMC: 2 questions'
    d=a.get(K+f'papers/{ref}/details').json();assert not any(n in json.dumps(d) for n in NUMBERS) and [s['name'] for s in d['content']['statements']]==['DEMC ··5520','DEMC ··2245'];assert a.get(K+f'papers/{ref}.zip').status==409
    assert verdict(a,ref).status==403;a.use('sp');d=a.get(K+f'papers/{ref}/details').json();assert d['checks']['ready'] and d['stale'] is False;r=verdict(a,ref);assert r.status==200,r.body;code=r.json()['code']
    z=opened(a.get(K+f'papers/{ref}.zip'));fingerprints_hold(z);assert set(z.namelist())=={'about.json','1-request.docx','answer.xlsx','READ-ME.txt','fingerprints.txt'};t=words(z,'1-request.docx');assert '3380022715520' in t and '3380016612245' in t and code in t and 'Placeholder for the legal team' in t and '₹1,70,000 went there from 2 accounts' in t and 'TN-0' not in t and 'may be a victim' in t
    v=a.post(K+'verify',{'ref':ref,'code':code}).json();assert v['genuine'] and v['kind']=='request' and v['approver'] and v['url'].startswith('Practice Bank C'),v
    a.use('auditor');assert a.post(K+'requests/check',ask(a,b,'DEMC',keys)).status==403;kinds=a.get(K+'history').json()['kinds'];assert {'request sent for approval','request approved'}<=set(kinds)
def the_answer_sheet_comes_back_in(a):
    b=demo(a);load_sources(a,'accounts');[flag(a,b,i) for i in ('TN-020','TN-056')];r=a.post(K+'requests',ask(a,b,'@axl',['id:kadan.clear@axl']));assert r.status==201,r.body;ref=r.json()['ref'];a.use('dig');assert verdict(a,ref).status==200
    w=openpyxl.load_workbook(io.BytesIO(opened(a.get(K+f'papers/{ref}.zip')).read('answer.xlsx')));assert w.sheetnames==['Accounts'];s=w['Accounts'];head=[c.value for c in s[1]];assert s.cell(2,1).value=='kadan.clear@axl' and s.cell(2,2).number_format=='@'
    empty=io.BytesIO();w.save(empty);a.use('officer');r=a.upload(K+'accounts/answer','answer.xlsx',empty.getvalue());assert r.status==422 and 'no account number' in r.json()['message'],r.body
    for h,v in {'Account number':'5500731947306','IFSC':'DEMB0000377','Account type':'Savings','Reply number':'AR-9001','Reply date':'2026-12-23'}.items(): s.cell(2,head.index(h)+1).value=v
    f=io.BytesIO();w.save(f);r=a.upload(K+'accounts/answer','answer.xlsx',f.getvalue());assert r.status==200 and r.json()['read'][0]['records']==1,r.body
    x=ending(money(a,b),'7306');assert len(x['ids'])==6 and len(x['alone'])==5 and x['groups'][0]['lead']=='kadan-now.example' and x['parts']==6;assert not any(i['value']=='kadan.clear@axl' for q in money(a,b)['asks'] for i in q['items']),'an answered question must go away'
def a_request_goes_stale_when_the_answer_arrives(a):
    b=demo(a);flag(a,b,'TN-045');it='id:seller473312@ybl';r=a.post(K+'requests',ask(a,b,'@ybl',[it]));assert r.status==201,r.body;ref=r.json()['ref'];load_sources(a,'accounts')
    a.use('dig');d=a.get(K+f'papers/{ref}/details').json();assert d['stale'] and not d['checks']['ready'];r=verdict(a,ref);assert r.status in (409,422),r.body;assert verdict(a,ref,'return',note='The bank has answered already').status==200
def a_package_names_the_account(a):
    from qa.test_desk import flag_all,new_package,pick
    b=demo(a);load_sources(a,'accounts','statements');g=pick(b,'neithal-lnvest.example');flag_all(a,b,g['complaints']);r=new_package(a,b,g);assert r.status==201,r.body;ref=r.json()['ref'];a.use('dig');assert verdict(a,ref).status==200
    z=opened(a.get(K+f'papers/{ref}.zip'));t=words(z,'1-summary.docx');assert 'DEMA ··4821' in t and '2 other complaints' in t,t;assert not any(n.encode() in z.read(f) for f in z.namelist() for n in NUMBERS);x=json.loads(z.read('everything.json'))['accounts'];assert sorted(x[0]['others'])==['TN-024','TN-045'],x
def strangers_and_bad_input_get_nothing(a):
    b=demo(a);load_sources(a,'accounts');a.use('')
    for m,p in (('GET','accounts?batchId='+b['batchId']),('POST','accounts/number'),('POST','accounts/answer'),('POST','requests/check'),('POST','requests')): assert a.request(m,K+p,b'{}' if m=='POST' else None,{'Content-Type':'application/json'}).status==401,p
    a.use('officer');assert a.get(K+'accounts?batchId=none').status==404 and a.post(K+'accounts/number',{'batchId':b['batchId'],'account':'x'*99,'reason':'y'*20}).status==422 and a.post(K+'requests',{'batchId':b['batchId'],'items':['x']*501}).status==422
    r=a.post(K+'requests/check',ask(a,b,'__proto__',['constructor','<b>x</b>']));assert r.status==200 and not r.json()['ready']
    t=time.time();head=(ROOT/'qa/sources/statements.csv').read_text(encoding='utf8').splitlines()[0];r=a.upload(K+'accounts/answer','big.csv',(head+'\n'+''.join(f'9021004824821,DEMA0000214,2026-12-{1+i%21:02d} 09:{i%60:02d},{"In" if i%2 else "Out"},{100+i},,payer{i}@ybl,,UPI,{400000000000+i}\n' for i in range(5000))).encode());assert r.status==200 and r.json()['read'][0]['records']==5000,r.body[:300]
    assert ending(money(a,b),'4821')['money']['inN']==2500 and time.time()-t<20,time.time()-t;r=a.upload(K+'accounts/answer','big.csv',(head+'\n'+'9021004824821,DEMA0000214,2026-12-01,In,5,,,,,1\n'*5001).encode());assert r.status==422 and '5000 lines' in r.json()['message'],r.body
ALL=[five_strangers_become_one_account,whole_numbers_stay_hidden,a_whole_number_needs_a_reason,one_file_may_hold_both_answers,switched_off_means_not_used,a_request_needs_two_people,the_answer_sheet_comes_back_in,a_request_goes_stale_when_the_answer_arrives,a_package_names_the_account,strangers_and_bad_input_get_nothing]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        a=None;began=time.time()
        try:
            # The pretend internet notices any attempt to go online. Nothing about money may ever make one.
            with App(run=('qa/fakeweb.py',)) as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log and 'WALL stopped' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '),f'{time.time()-began:.0f} s')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-900:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:900],'line',lines,log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
