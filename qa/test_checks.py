"""Tests the website check on a pretend internet, the weights file, marks on clues, result files, timed trials and the three-hour clock.
Run: python qa/test_checks.py [--part 1/3] [name of one check]"""
import csv,hashlib,io,json,socket,sqlite3,subprocess,sys,tempfile,time,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from qa.client import App,ROOT
from qa.test_service import demo,draft,flag
K='/api/v1/'
def check(a,url,yes=True,most=60):
    r=a.post(K+'lab/jobs',{'url':url,'yes':yes});assert r.status==201,r.body;j=r.json();t=time.time()
    while not j['done']:
        assert time.time()-t<most,('still running',j['steps']);time.sleep(.15);j=a.get(K+'lab/jobs/'+j['id']).json()
    return j
def web(a): return [tuple(x) for x in a.get('/ui/pretend-web').json()]
def steps(j): return {s['id']:s['state'] for s in j['steps']}
def signs(j): return {s['id'] for s in j['capture']['judged']['signs']}

def a_real_site_is_opened_only_after_a_yes(a):
    r=a.post(K+'lab/jobs',{'url':'http://ramu-stores.in:8080/','yes':False});assert r.status==422 and r.json()['code']=='needs-yes' and a.get(K+'lab/captures').json()==[] and web(a)==[]
    r=a.post(K+'lab/visits',{'url':'http://ramu-stores.in:8080/'});assert r.status==422 and web(a)==[],r.body
    j=check(a,'http://ramu-stores.in:8080/');c=j['capture'];assert not j['error'] and j['real'] and c['real'] and c['live'] and all(v['ok'] and v['status']==200 for v in c['views'].values()),j
    assert {k:v for k,v in steps(j).items() if k!='address'}=={'age':'ok','scanner':'ok','phone':'ok','compare':'ok','picture':'skip'} and c['age']['on']=='2012-04-01' and c['result']['status']=='same'
    assert [h['host'] for h in c['network']['hosts']]==['ramu-stores.in'] and c['network']['bytes']>500 and {h for _,h in web(a)}=={'ramu-stores.in'}
    assert 'safe' not in c['judged']['title'].lower() and signs(j)<={'nolock','port'} # http and a door number are small hints
    for v in c['views'].values(): p=a.get(K+f'lab/shots/{v["sha256"]}.png');assert p.status==200 and hashlib.sha256(p.body).hexdigest()==v['sha256']
    assert a.get(K+'lab/captures').json()[0]['id']==c['id'] and any('ramu-stores.in' in json.dumps(e) for e in a.use('dig').get(K+'history').json()['events'])
def two_faces_are_caught(a):
    j=check(a,'http://two-faces.in:8080/');c=j['capture'];assert c['result']['status']=='hiding' and c['judged']['verdict']=='stop' and {'hiding','brand'}<=signs(j),(c['result'],signs(j))
    assert any('OTP' in r for r in c['result']['reasons']) and 'Garden' in c['views']['scanner']['title'] and 'State Bank' in c['views']['phone']['title']
    j=check(a,'http://sent-away.in:8080/');c=j['capture'];assert c['views']['phone']['finalUrl']=='http://two-faces.in:8080/login' and 'moved' in signs(j) or 'away' in signs(j),signs(j)
def inside_addresses_and_files_are_refused(a):
    for u in ('http://127.0.0.1/','http://192.168.1.1/admin','http://[::1]/','http://localhost:8765/','http://169.254.169.254/latest/meta-data','http://2130706433/','file:///C:/Windows/win.ini','http://inside-office.in:8080/'):
        r=a.post(K+'lab/jobs',{'url':u,'yes':True})
        if r.status==201: j=check(a,u);assert j['error'] and not j['capture'],(u,j)
        else: assert r.status==422,(u,r.status)
    assert a.get(K+'lab/captures').json()==[] and web(a)==[]
    j=check(a,'http://nosy.in:8080/');n=j['capture']['network'];asked=web(a);assert {'printer.nosy.in','192.168.1.1'}<=set(n['refused']) and {h for _,h in asked}=={'nosy.in','helper.in'} and all(m=='GET' for m,_ in asked),(n,asked)
    assert any('old' in x for x in j['capture']['judged']['unknown']),'an age nobody knows must be shown as unknown'
    j=check(a,'http://gives-a-file.in:8080/');c=j['capture'];assert not c['live'] and 'does not download' in json.dumps(c['views']) and c['judged']['verdict'] not in('clear','real') and c['judged']['unknown'] and not [f for f in a.data.rglob('*') if f.suffix=='.apk'],c['judged']
def only_public_addresses_are_used(_):
    """The rule itself, with a pretend address book: one private address behind a name is enough to refuse it."""
    from core.service import net
    real=socket.getaddrinfo
    def book(*ips): socket.getaddrinfo=lambda h,p,**k:[(socket.AF_INET6 if ':' in i else socket.AF_INET,1,6,'',(i,p)) for i in ips]
    try:
        for ips in (['10.0.0.5'],['192.168.1.1'],['172.16.3.3'],['127.0.0.1'],['169.254.169.254'],['0.0.0.0'],['100.64.0.1'],['224.0.0.1'],['::1'],['fe80::1'],['fd00::1'],['::ffff:127.0.0.1'],['2002:7f00:1::'],['8.8.8.8','10.0.0.5']):
            book(*ips)
            try: got=net.public('x.in',443)
            except net.Refused: continue
            raise AssertionError((ips,got))
        book('2404:6800:4009::200e','8.8.8.8');assert net.public('x.in',443)==['8.8.8.8','2404:6800:4009::200e']
    finally: socket.getaddrinfo=real
def silence_is_never_clean(a):
    # The two small hints in these addresses (http, a door number) may say "be careful". Nothing may say clear or real.
    for u in ('http://nobody-has-this.in:8080/','http://broken.in:8080/'): j=check(a,u);assert j['capture']['judged']['verdict'] in ('unknown','gone','careful') and not j['capture']['live'] and j['capture']['judged']['unknown'],(u,j['capture']['judged'])
    a.use('dig').post(K+'weights',{'weights':{'port':0,'nolock':0}});a.use('officer')
    for u in ('http://nobody-has-this.in:8080/','http://broken.in:8080/'): j=check(a,u);assert j['capture']['judged']['verdict'] in ('unknown','gone'),(u,j['capture']['judged'])
def a_new_name_is_a_warning(a):
    j=check(a,'http://young-shop.in:8080/');assert 'new' in signs(j) and '3 days' in json.dumps(j['capture']['judged']),j['capture']['judged']
    first=j['capture']['judged']['verdict'];a.use('dig');w=a.get(K+'weights').json()['weights'];r=a.post(K+'weights',{'weights':{'new':0,'port':0,'nolock':0}});assert r.status==200,r.body;a.use('officer')
    again=check(a,'http://young-shop.in:8080/')['capture']['judged'];assert first in('careful','stop') and again['verdict']=='clear' and 'not proof' in again['text'] and w['new']==3
def checks_belong_to_the_person_and_do_not_pile_up(a):
    ids=[a.post(K+'lab/jobs',{'url':'http://ramu-stores.in:8080/','yes':True}) for _ in range(6)];assert [r.status for r in ids].count(429)>=1 and ids[0].status==201,[r.status for r in ids];j=ids[0].json()
    a.use('dig');assert a.get(K+'lab/jobs/'+j['id']).status==404;a.use('auditor');assert a.post(K+'lab/jobs',{'url':'http://ramu-stores.in:8080/','yes':True}).status==403 and a.get(K+'lab/jobs/'+j['id']).status==403;a.use('officer')
    t=time.time()
    while not all(a.get(K+'lab/jobs/'+r.json()['id']).json()['done'] for r in ids if r.status==201): assert time.time()-t<70;time.sleep(.3)
def the_rules_file_can_be_changed(a):
    f=a.data/'weights.yaml';w=a.get(K+'weights').json();assert f.exists() and w['weights']==w['first'] and w['wrong']==[] and w['text']==f.read_text(encoding='utf8') and set(w['weights'])>={'copycat','careful','stop'}
    assert a.post(K+'weights',{'weights':{'copycat':1}}).status==403;a.use('dig')
    for bad in ({'copycat':9},{'careful':9,'stop':2},{'nonsense':1}): assert a.post(K+'weights',{'weights':bad}).status==422,bad
    assert a.post(K+'weights',{'weights':{'copycat':1}}).json()['weights']['copycat']==1 and 'copycat:' in f.read_text(encoding='utf8')
    f.write_text(f.read_text(encoding='utf8').replace('copycat:','copycatt:',1)+'\nbait: 2\n',encoding='utf8');w=a.get(K+'weights').json();assert w['weights']['bait']==2 and w['weights']['copycat']==w['first']['copycat'] and len(w['wrong'])==1 and w['text'].split('\n')[w['wrong'][0]-1].startswith('copycatt:'),w['wrong']
    h=a.get(K+'history').json();assert h['check']['ok'] and sum('outside KAVAL' in json.dumps(e) for e in h['events'])==1 and any('copycat: 3 to 1' in json.dumps(e) for e in h['events'])
def an_officer_corrects_a_clue(a):
    b=demo(a);B=b['batchId'];R=lambda x,i:next(r for r in x['rows'] if r['id']==i);groups=lambda x:sorted(len(c['complaints']) for c in x['campaigns']);f=next(f for f in R(b,'TN-057')['findings'] if f.get('spoken'));key=f'{f["kind"]}:{f["start"]}:{f["end"]}'
    say=lambda state,i='TN-057',k=key,**x: a.post(K+'marks',{'batchId':B,'id':i,'key':k,'state':state,**x})
    assert f['value']=='kadan.clear@axl' and groups(b)==[5,6,7,9,17];x=say('confirmed').json();assert groups(x)==[5,7,7,9,17] and next(f for f in R(x,'TN-057')['findings'] if f['value']=='kadan.clear@axl')['mark']['by']=='Officer A (practice)'
    assert groups(a.get(K+'batches/'+B).json())==[5,7,7,9,17],'the mark was not kept';assert groups(say('cleared').json())==groups(b) and say('cleared').status==404
    assert say('rejected',reason='x').status==422 and say('confirmed',k='upi:0:4').status==409 and say('edited',value='not an id').status==422 and say('edited',value='kadan.clear@axl').status==422 and say('edited',value='90000 04401').status==422
    assert groups(say('edited',value='mullai.store@paytm').json())==[6,6,7,9,17];say('cleared')
    story=R(b,'TN-001')['story'];at=story.index('90006 35569');r=say('added','TN-001',f'new:phone:0:7',kind='phone',value='90000 01101',start=0,end=7);assert r.status==200 and any(f['value']=='+919000001101' and f['mark']['state']=='added' for f in R(r.json(),'TN-001')['findings']) and at>0
    assert say('added','TN-001','new:phone:0:9000',kind='phone',value='90000 01101',start=0,end=9000).status==422 and say('added','TN-001','new:phone:0:7',kind='phone',value='hello',start=0,end=7).status==422
    a.use('auditor');assert say('confirmed').status==403;h=a.get(K+'history').json();assert h['check']['ok'] and {'clue confirmed','clue edited','clue added','clue mark removed'}<={e['kind'] for e in h['events']},{e['kind'] for e in h['events']}
def everything_fits_in_one_table(a):
    b=demo(a);B=b['batchId'];flag(a,b,'TN-041');r=a.post(K+'lab/visits',{'url':'https://neithal-lnvest.example/'});assert r.status==200,r.body
    r=a.get(K+f'batches/{B}/results.csv');assert r.status==200 and r.body.startswith(b'\xef\xbb\xbf');rows=list(csv.reader(io.StringIO(r.body[3:].decode())));assert len(rows)==63 and all(len(x)==len(rows[0]) for x in rows);row=dict(zip(rows[0],next(x for x in rows if x[0]=='TN-041')))
    assert row['Decision']=='Flagged' and row['Decided by']=='Officer A (practice)' and row['Complaints in group']=='17' and 'neithal-lnvest.example: ' in row['Last site check'] and 'not checked' not in row['Last site check'],row
    w=openpyxl.load_workbook(io.BytesIO(a.get(K+f'batches/{B}/results.xlsx').body));assert w.sheetnames==['Complaints','Linked groups','Kept apart','About'] and w['Complaints'].max_row==63 and w['Linked groups'].max_row==6
    n='''id,district,language,story,payee,contact,role\nA,Salem,English,"=HYPERLINK(""http://x"")",+cmd|calc,@SUM(A1),unknown\n'''.encode();m=a.upload(K+'preview','bad.csv',n).json()['sheets'][0]['mapping'];bad=a.upload(K+'batches','bad.csv',n,mapping=json.dumps(m));assert bad.status==201,bad.body;B=bad.json()['batchId'];t=a.get(K+f'batches/{B}/results.csv').body.decode('utf-8-sig')
    assert not any(c[:1] in '=+-@' and c for r in csv.reader(io.StringIO(t)) for c in r),t;s=openpyxl.load_workbook(io.BytesIO(a.get(K+f'batches/{B}/results.xlsx').body))['Complaints'];assert all(c.data_type!='f' for r in s for c in r)
    a.use('auditor');assert a.get(K+f'batches/{B}/results.csv').status in(200,403);a.use('');assert a.get(K+f'batches/{B}/results.csv').status==401
def the_clock_starts_when_a_notice_is_handed_over(a):
    b=demo(a);r=next(x for x in b['rows'] if x['id']=='TN-041');flag(a,b,r['id']);assert a.post(K+'lab/visits',{'url':'https://neithal-lnvest.example/login'}).status==200;p=a.post(K+'drafts',draft(a,b,r));assert p.status==201,p.body;p=p.json();ref=p['ref'];hand=lambda v,to='Grievance officer, Example Hosting':a.post(K+f'papers/{ref}/delivered',{'to':to,'expectedVersion':v})
    assert hand(1).status in(409,422) and a.get(K+f'papers/{ref}.pdf').status in(403,404,409),'a waiting paper was treated as approved'
    ok=a.use('dig').post(K+f'papers/{ref}/decide',{'answer':'approve','note':'','expectedVersion':1});assert ok.status==200,ok.body;a.use('officer');v=ok.json()['version'];assert hand(v,' ').status==422
    d=a.get(K+f'papers/{ref}.pdf');assert d.status==200 and d.body[:5]==b'%PDF-' and d.headers['Content-Type']=='application/pdf';z=zipfile.ZipFile(io.BytesIO(a.get(K+f'papers/{ref}.zip').body));assert z.read('notice.pdf')==d.body and hashlib.sha256(d.body).hexdigest() in z.read('fingerprints.txt').decode()
    x=hand(v);assert x.status==200 and x.json()['delivered']['to'].startswith('Grievance') and x.json()['delivered']['by']=='Officer A (practice)';assert hand(x.json()['version']).status==409 and hand(v).status==409;assert next(q for q in a.get(K+'papers').json() if q['ref']==ref)['delivered']['at']
    assert a.use('dig').get(K+'history').json()['check']['ok']
def trials_are_counted_honestly(a):
    assert a.get(K+'trials').json() in ([],{'hand':[],'kaval':[]}) or not any(a.get(K+'trials').json().values())
    for d in ({'way':'hand','seconds':0},{'way':'hand','seconds':9999},{'way':'magic','seconds':5},{'way':'hand','seconds':5,'wrong':-1}): assert a.post(K+'trials',d).status==422,d
    a.post(K+'trials',{'way':'hand','seconds':61.24,'wrong':1,'case':'one'});t=a.post(K+'trials',{'way':'kaval','seconds':12.5,'case':'one'}).json();s=json.dumps(t);assert '61.2' in s and '12.5' in s,t;a.use('auditor');assert a.post(K+'trials',{'way':'hand','seconds':5}).status==403
def everything_works_without_the_ai(a):
    s=a.get(K+'ai').json();assert s['state'] in('missing','off') and a.post(K+'ai/start').json()['state'] in('missing','off');b=demo(a);r=a.post(K+'cases/TN-057/point',{'batchId':b['batchId']});assert r.status==503 and 'by hand' in r.json()['message']
    j=check(a,'https://marudham-bank-kyc.example/',yes=False);assert steps(j)['picture']=='skip' and 'age' not in steps(j) and j['capture']['judged']['verdict']=='stop';r=a.post(K+f'lab/captures/{j["capture"]["id"]}/read');assert r.status==200 and r.json()['status']=='unavailable' and web(a)==[]
def the_version_before_this_one_is_upgraded(_):
    """Makes a data file with the last released version, from the project's own history, then opens it with this one."""
    d=Path(tempfile.mkdtemp());old=d/'old.py';old.write_bytes(subprocess.run(['git','show','demo-rc4:core/service/store.py'],cwd=ROOT,capture_output=True,check=True).stdout)
    import importlib.util as u;spec=u.spec_from_file_location('old_store2',old);m=u.module_from_spec(spec);spec.loader.exec_module(m);s=m.Store(d/'kaval.db');assert m.SCHEMA==2
    row={'id':'Z-1','district':'Salem','language':'English','story':'Paid kadan dot clear at axl','payee':'','contact':'','role':'unknown','date':'2026-12-01'};b,_=s.add_batch('Old file','CSV','d'*64,[row],[]);s.decide(b,'Z-1','Flagged','before',0);s.close()
    with App(data=d) as a:
        x=a.get(K+'batches/'+b).json();assert x['decisions']['Z-1']['reason']=='before' and a.get(K+'history').json()['check']['ok'];f=next(f for f in x['rows'][0]['findings'] if f.get('spoken'));assert a.post(K+'marks',{'batchId':b,'id':'Z-1','key':f'upi:{f["start"]}:{f["end"]}','state':'confirmed'}).status==200
        kept=[p for p in d.glob('kaval.db.before-*')];assert len(kept)==1,kept;c=sqlite3.connect(kept[0]);assert c.execute('PRAGMA user_version').fetchone()[0]==2 and c.execute('SELECT COUNT(*) FROM decisions').fetchone()[0]==1;c.close()
ALL=[a_real_site_is_opened_only_after_a_yes,two_faces_are_caught,inside_addresses_and_files_are_refused,only_public_addresses_are_used,silence_is_never_clean,a_new_name_is_a_warning,checks_belong_to_the_person_and_do_not_pile_up,the_rules_file_can_be_changed,an_officer_corrects_a_clue,everything_fits_in_one_table,the_clock_starts_when_a_notice_is_handed_over,trials_are_counted_honestly,everything_works_without_the_ai,the_version_before_this_one_is_upgraded]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        a=None;began=time.time()
        try:
            if t in (the_version_before_this_one_is_upgraded,only_public_addresses_are_used): t(None)
            else:
                with App(run=('qa/fakeweb.py',)) as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log and 'WALL stopped' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '),f'{time.time()-began:.0f} s')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-700:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:900],'line',lines,log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
