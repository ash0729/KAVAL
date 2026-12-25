"""Tests sign-in, roles, connections, I4C look-ups, disagreements, the map file, papers and history.
Run: python qa/test_desk.py [--part 1/4] [name of one check]"""
import csv,hashlib,io,json,re,shutil,sqlite3,subprocess,sys,tempfile,time,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from docx import Document
from qa.client import App,PRACTICE,ROOT
from qa.test_service import URL,demo,draft,flag,xlsx
K='/api/v1/'
def intel(a,b): return a.get(K+'intel?batchId='+b['batchId']).json()
def answer(a,kind,value,outcome='found',ref='PR-1',note='Practice answer'): return a.post(K+'checks',dict(kind=kind,value=value,outcome=outcome,ref=ref,note=note))
def load_sources(a,*names):
    for s in names or ('bank','telecom','sites'): r=a.post(K+f'sources/{s}/practice');assert r.status==201,r.body
def pick(b,site): return next(c for c in b['campaigns'] if c['lead']==site)
def flag_all(a,b,ids,state='Flagged'):
    for i in ids: assert flag(a,b,i,state=state).status==200
def verdict(a,ref,answer='approve',version=1,note=''): return a.post(K+f'papers/{ref}/decide',dict(answer=answer,note=note,expectedVersion=version))
def new_package(a,b,g,**k): return a.post(K+'packages',{**dict(batchId=b['batchId'],group=g['id'],purpose='Linked complaints in several districts',unit='Practice Unit 7',detail='clues',approver=a.id('dig')),**k})
def words(z,name): d=Document(io.BytesIO(z.read(name)));return '\n'.join([p.text for p in d.paragraphs]+[c.text for t in d.tables for r in t.rows for c in r.cells])
def opened(reply): assert reply.status==200,reply.body;return zipfile.ZipFile(io.BytesIO(reply.body))
def fingerprints_hold(z):
    lines=z.read('fingerprints.txt').decode().split('\r\n')[:-1];assert len(lines)==len(z.namelist())-1
    for l in lines: h,n=l.split('  ');assert hashlib.sha256(z.read(n)).hexdigest()==h,n

def nothing_answers_a_stranger(a):
    from core.service.app import OPEN,create
    app=create(tempfile.mkdtemp());seen=0;a.use('')
    for r in app.routes:
        for m in getattr(r,'methods',set())-{'HEAD'}:
            if not r.path.startswith('/api/'): continue
            seen+=1;path=re.sub(r'\{[^}]+\}','x',r.path)
            if (m,r.path) in OPEN: continue
            got=a.request(m,path,b'{}' if m=='POST' else None,{'Content-Type':'application/json'});assert got.status==401 and got.json()['code']=='sign-in',(m,path,got.status)
            rights=[d.call.right for d in r.dependant.dependencies if hasattr(d.call,'right')];assert rights or r.path in ('/api/v1/session/password','/api/v1/session/lock'),('no right is named for',r.path)
    assert seen>40,seen
    for _ in range(12):
        r=a.upload(K+'batches','big.csv',b'x'*4_500_000);assert r.status==401 and r.json()['code']=='sign-in','a file sent after signing out must get a clear answer'
    for c in ('kaval_%d=nonsense'%a.port,'kaval_%d='%a.port): assert a.request('GET',K+'batches',headers={'Cookie':c}).status==401
def every_role_keeps_to_its_job(a):
    b=demo(a);id=b['rows'][0]['id'];ok=lambda s:s not in (401,403)
    tries={'read':('GET','batches'),'history file':('GET','history.csv'),'people':('GET','people'),'decide':('POST','decisions',{'batchId':b['batchId'],'id':id,'state':'Flagged','reason':'','expectedVersion':99}),'lab':('POST','lab/visits',{'url':'x'}),'i4c':('POST','checks',{'kind':'site','value':'x','outcome':'found'}),
     'source':('POST','sources/none/practice',{}),'switch':('POST','sources/none/switch',{'on':True}),'settle':('POST','disagreements',{'batchId':b['batchId'],'id':'x','basis':'x'}),'notice':('POST','drafts/check',{'batchId':b['batchId'],'id':id}),'package':('POST','packages/check',{'batchId':b['batchId']}),'whole number':('POST','accounts/number',{'batchId':b['batchId'],'account':'x','reason':'x'}),'bank request':('POST','requests/check',{'batchId':b['batchId']}),'approve':('POST','papers/none/decide',{'answer':'approve','expectedVersion':1}),'map':('GET','places.geojson?batchId='+b['batchId'])}
    want={'officer':{'read','decide','lab','i4c','source','settle','notice','package','whole number','bank request','map'},'dig':{'read','history file','decide','lab','i4c','source','settle','notice','package','whole number','bank request','approve','map'},'auditor':{'read','history file','map'},'admin':{'read','history file','people','switch'}}
    for who,may in want.items():
        a.use(who)
        for name,t in tries.items(): r=a.get(K+t[1]) if t[0]=='GET' else a.post(K+t[1],t[2]);assert ok(r.status)==(name in may),(who,name,r.status,r.body[:120])
    a.use('dig');e=a.get(K+'history?kind=refused').json();assert e['total']>=20 and e['events'][0]['data']['by']=='Admin E (practice)','refusals are written down'
def passwords_are_guarded(a):
    say=lambda u,p:a.request('POST',K+'session',json.dumps({'username':u,'password':p}).encode(),{'Content-Type':'application/json','Cookie':''})
    x,y=say('officer','wrong password'),say('nobody-here','wrong password');assert x.status==y.status==422 and x.json()==y.json(),'the answer tells which names exist'
    for _ in range(4): last=say('officer','wrong password')
    assert 'Wait' in last.json()['message'];good=say('officer',PRACTICE);assert good.status==422 and 'Wait' in good.json()['message'],'the lock did not hold'
    assert say('dig',PRACTICE).status==200,'one locked name must not lock the others'
    a.use('dig');e=a.get(K+'history?kind=sign-in%20refused').json()['events'];text=json.dumps(e);assert len(e)==6 and 'wrong password' not in text and 'nobody-here' not in text and any(x['data']['locked'] for x in e)
    c=say('sp',PRACTICE).headers['Set-Cookie'];assert 'HttpOnly' in c and 'SameSite=strict' in c and 'Path=/' in c and 'Max-Age' not in c,c
    raw=(a.data/'kaval.db').read_bytes()+(a.data/'kaval.db-wal').read_bytes();assert PRACTICE.encode() not in raw and a.cookies['dig'].split('=')[1].encode() not in raw,'a password or a live key is readable in the file'
def sessions_end_when_they_should(a):
    """The clock is moved by hand, inside this program, so nobody has to wait an hour."""
    from core.service import people as P;from core.service.store import Store
    s=Store(Path(tempfile.mkdtemp())/'k.db');p=P.People(s);clock=[1e9];real=P.time.time;P.time.time=lambda:clock[0]
    try:
        p.add('Root','root','admin','','a long pass phrase',None,must=False);t,_=p.sign_in('root','a long pass phrase');assert p.who(t)
        clock[0]+=P.IDLE-5;assert p.who(t);clock[0]+=P.IDLE-5;assert p.who(t),'using KAVAL keeps the session alive';clock[0]+=P.IDLE+5;assert not p.who(t),'an idle screen stayed open'
        # The screen is locked, not ended. Only the password of the same person opens it, and nobody stays signed in for ever.
        assert p.locked(t)['username']=='root' and not p.who(t)
        try: p.unlock(t,'wrong');raise AssertionError('a wrong password opened a locked screen')
        except P.PeopleError: pass
        assert p.unlock(t,'a long pass phrase')['username']=='root' and p.who(t);p.lock_after(5,p.who(t));clock[0]+=295;assert p.who(t);clock[0]+=310;assert not p.who(t) and p.locked(t),'the shorter time is not kept'
        clock[0]+=P.LONGEST;assert not p.locked(t),'a locked session lasted for ever'
        t,_=p.sign_in('root','a long pass phrase');p.lock_after(30,p.who(t))
        for _ in range(int(P.LONGEST/1700)+1): clock[0]+=1700;on=p.who(t)
        assert not on and not p.locked(t),'a session lasted for ever'
        for _ in range(5):
            try: p.sign_in('root','bad')
            except P.PeopleError: pass
        clock[0]+=P.WAIT+1;assert p.sign_in('root','a long pass phrase'),'the lock never ends'
    finally: P.time.time=real;s.close()
def own_accounts(_):
    with App(people=False) as a:
        assert a.get(K+'session').json()=={'setup':True,'user':None,'lockAfter':30,'practice':[],'locked':None}
        bad=lambda **k:a.post(K+'setup',{**dict(mode='own',name='Root',username='root',password='a long pass phrase'),**k});assert bad(password='short').status==422 and bad(password='aaaaaaaaaaaa').status==422 and bad(password='xxrootxx12').status==422 and bad(username='R oot').status==422
        r=bad();assert r.status==200 and r.json()['user']['role']=='admin';a.cookies['root']=r.headers['Set-Cookie'].split(';')[0];a.use('root')
        assert a.post(K+'setup',{'mode':'practice'}).status==409 and a.get(K+'session').json()['practice']==[],'practice people must not appear beside real accounts'
        for n in ('officer','dig'): assert a.request('POST',K+'session',json.dumps({'username':n,'password':PRACTICE}).encode(),{'Content-Type':'application/json','Cookie':''}).status==422
        make=lambda **k:a.post(K+'people',{**dict(name='Mala',username='mala',role='officer',rank='Inspector',password='first password 1'),**k})
        assert make().status==201 and make().status==422 and make(username='x1',role='king').status==422 and make(username='x2',role='supervisor',rank='').status==422;everyone=a.get(K+'people').json()['people'];assert 'hash' not in json.dumps(everyone) and 'salt' not in json.dumps(everyone)
        mala=next(p['id'] for p in everyone if p['username']=='mala');root=next(p['id'] for p in everyone if p['username']=='root')
        a.use('mala','first password 1');assert a.get(K+'batches').json()['code']=='new-password','the first password must be replaced'
        assert a.post(K+'session/password',{'old':'nope','password':'second password 2'}).status==422 and a.post(K+'session/password',{'old':'first password 1','password':'second password 2'}).status==200 and a.get(K+'batches').status==200
        a.use('root');assert a.post(K+f'people/{root}',{'active':False}).status==422 and a.post(K+f'people/{root}',{'role':'officer'}).status==422,'the last administrator can lock everyone out'
        r=a.post(K+f'people/{mala}',{'reset':True}).json();assert len(r['temporary'])>15;a.use('mala');assert a.get(K+'batches').status==401,'an old session survived a password reset'
        a.cookies.pop('mala');a.use('mala',r['temporary']);assert a.get(K+'batches').status==403;a.use('root');a.post(K+f'people/{mala}',{'active':False});a.use('mala');assert a.get(K+'session').json()['user'] is None
        a.use('root');log=json.dumps(a.get(K+'history').json());assert r['temporary'] not in log and 'password 2' not in log
def older_data_is_upgraded(_):
    """Makes a data file with the version before sign-in, straight from the project's own history, then opens it with this one."""
    d=Path(tempfile.mkdtemp());old=d/'old.py';old.write_bytes(subprocess.run(['git','show','demo-rc3:core/service/store.py'],cwd=ROOT,capture_output=True,check=True).stdout)
    import importlib.util as u;spec=u.spec_from_file_location('old_store',old);m=u.module_from_spec(spec);spec.loader.exec_module(m);s=m.Store(d/'kaval.db')
    from core.service import notices
    key=s.secret(lambda:'ab'*32);row={'id':'Z-1','district':'Salem','language':'English','story':'Paid one@ybl','payee':'','contact':'','role':'unknown','date':'2026-12-01'};b,_=s.add_batch('Old file','CSV','d'*64,[row],[]);s.decide(b,'Z-1','Flagged','before',0)
    n={'batchId':b,'id':'Z-1','url':URL,'ground':'g','rank':'Director General','reviewer':'A','approver':'B','reference':'EX','ref':'KVL-20261201-AAAAAA','at':m.now(),'district':'Salem','capture':{'id':'V','at':m.now(),'title':'t','reasons':[],'flags':[],'files':{}}};n['fingerprint']=notices.fingerprint(n);code=notices.make_code(key,n['ref'],n['fingerprint']);s.add_notice(n['ref'],code,n);s.close()
    with App(data=d) as a:
        assert a.get(K+'history').json()['check']['ok'] and a.get(K+'batches/'+b).json()['decisions']['Z-1']['reason']=='before' and a.post(K+'verify',{'ref':n['ref'],'code':code}).json()['genuine'] and a.get(K+f'papers/{n["ref"]}.docx').status==200
        copy=sqlite3.connect(d/'kaval.db.before-v2');assert copy.execute('PRAGMA user_version').fetchone()[0]==1 and copy.execute('SELECT COUNT(*) FROM notices').fetchone()[0]==1;copy.close()
        assert flag(a,{'batchId':b},'Z-1',1,'Dismissed').json()['by']=='Officer A (practice)'
def every_connection_explains_itself(a):
    c=a.get(K+'sources').json()['connections'];assert len({x['id'] for x in c})==len(c)==19 and {x['side'] for x in c}=={'in','check','out'}
    for x in c: assert all(x[k] for k in ('id','name','how','about','leaves','state','stateText')) and x['how'] in ('built in','file','by hand','off') and (x['text'] or x['id']=='places'),x
    assert {x['id'] for x in c if x['state']=='never'}=={'portals','sending'} and next(x for x in c if x['id']=='bank')['state']=='waiting' and next(x for x in c if x['id']=='record')['state']=='stopped'
    for s in ('bank','accounts','statements','telecom','sites','blacklist'): raw=a.get(K+f'sources/{s}/sample.csv');assert raw.status==200 and a.upload(K+f'sources/{s}/file','mine.csv',raw.body).status==201,s
    assert a.post(K+'sources/bank/practice').status in (200,201);assert a.get(K+'sources/none/sample.csv').status==404
def the_single_page_lists_the_same_connections(_):
    from scripts.connections import copy
    assert copy()==(ROOT/'ui/connections.js').read_text(encoding='utf8'),'run scripts/connections.py'
    page=(ROOT/'ui/sample.js').read_text(encoding='utf8');said=json.loads(page.split('window.practiceSources=')[1].strip().rstrip(';'));assert said=={n:(ROOT/f'qa/sources/{n}.csv').read_text(encoding='utf8') for n in ('bank','accounts','statements','telecom','sites','blacklist')}
def reply_files_are_read_with_care(a):
    up=lambda rows,name='r.xlsx',s='bank':a.upload(K+f'sources/{s}/file',name,xlsx(('Reply',rows)));H=['UPI ID','Current status','Opened on','Closed on','Branch','Letter number','Dated']
    r=up([['Reply from the bank'],[],H,['Ab.Shop@ybl','ACTIVE','02/11/2026','','Trichy','L-1','19.12.26'],['not an id','Active','','','','L-2','2026-12-19'],['cc.shop@ybl','On hold','31/02/2026','','Mumbai','L-3','2026-12-19'],['dd.shop@ybl','Active','','','','','2026-12-19'],['ee.shop@ybl','Active','','','','L-5','soon'],['Ab.Shop@ybl','active','02/11/2026','','Trichy','L-1','19.12.26']])
    j=r.json();assert r.status==201 and j['records']==2 and j['leftOut']==4 and {w[:5] for w in j['warnings']}=={'Row 5','Row 6','Row 7','Row 8','Row 9'},j
    f=a.get(K+'sources/bank/facts').json();assert f[0]['value']=='ab.shop@ybl' and f[0]['place']=='Tiruchirappalli' and f[0]['since']=='2026-11-02' and f[0]['on']=='2026-12-19' and f[1]['state']=='unknown' and 'since' not in f[1],f
    for rows,s,want in (([['a','b'],['c','d']],'bank','needs these columns'),([H],'bank','no lines'),([H,['x','Active','','','','L','2026-12-19']],'bank','No line'),([H]+[[f'u{i}@ybl','Active','','','',f'L{i}','2026-12-19'] for i in range(501)],'bank','500')): x=up(rows,s=s);assert x.status==422 and want in x.json()['message'],(want,x.body)
    w=openpyxl.Workbook();w.active.append(H);w.active.append(['=1+1','Active','','','','L','2026-12-19']);b=io.BytesIO();w.save(b);x=a.upload(K+'sources/bank/file','f.xlsx',b.getvalue());assert x.status==422 and 'formula' in x.json()['message']
    x=a.upload(K+'sources/telecom/file','p.csv','Phone number,Status,Reply number,Reply date\n090000-12345,Active,T1,2026-12-01\n12,Active,T2,2026-12-01\n'.encode());assert x.json()['records']==1 and a.get(K+'sources/telecom/facts').json()[0]['value']=='+919000012345'
    n=len(a.get(K+'sources/bank/facts').json());id=j['file'];assert a.post(K+f'sources/files/{id}/remove').status==200 and n==2 and a.get(K+'sources/bank/facts').json()==[] and a.post(K+f'sources/files/{id}/remove').status==404
def switching_off_a_connection_hides_its_facts(a):
    b=demo(a);load_sources(a);n=len(intel(a,b)['disagreements']);a.use('admin');assert a.post(K+'sources/bank/switch',{'on':False}).json()['state']=='off';a.use('officer')
    x=intel(a,b);assert len(x['disagreements'])<n and not any(r['source']=='bank' for r in x['records']);r=a.post(K+'sources/bank/practice');assert r.status==409 and 'switched' in r.json()['message']
    a.use('admin');a.post(K+'sources/bank/switch',{'on':True});assert len(intel(a,b)['disagreements'])==n
def i4c_needs_two_people(a):
    b=demo(a);r=answer(a,'payment','neithal.pay1@ybl','not found','');assert r.status==200 and r.json()['state']=='waiting'
    assert answer(a,'payment','neithal.pay1@ybl').json()['code']=='same-person','one person did both look-ups'
    a.use('dig');x=intel(a,b);c=x['checks'][0];assert 'outcome' not in c and 'note' not in c and 'not found' not in json.dumps(x['clues'][:3]) and 'not found' not in json.dumps(a.get(K+'history').json()['events']),'the first answer leaked to the second person'
    r=answer(a,'payment','neithal.pay1@ybl','found','PR-9').json();assert r['state']=='differs' and r['second']['by']=='DIG B (practice)'
    x=intel(a,b);d=next(d for d in x['disagreements'] if d['rule']=='check');assert [c['says'] for c in d['claims']]==['no record','has a record']
    a.use('officer');assert answer(a,'payment','neithal.pay1@ybl').json()['state']=='waiting';assert any(d['rule']=='check' for d in intel(a,b)['disagreements']),'starting again hid the old disagreement'
    a.use('sp');assert answer(a,'payment','neithal.pay1@ybl').json()['state']=='confirmed';x=intel(a,b);assert not any(d['rule']=='check' for d in x['disagreements']) and next(c for c in x['clues'] if c['value']=='neithal.pay1@ybl')['i4c']['state']=='confirmed'
    for k,v,o,ref,note in (('site','neithal-lnvest.example','found','',''),('site','neithal-lnvest.example','could not check','',''),('phone','90000 01101','found','PR-1',''),('site','<b>','found','PR-1',''),('site','neithal-lnvest.example','safe','PR-1','')): assert answer(a,k,v,o,ref,note).status==422,(k,v,o)
def no_record_is_never_called_safe(a):
    b=demo(a);load_sources(a,'bank')
    for who in ('officer','dig'): a.use(who);answer(a,'payment','neithal.pay1@ybl','not found','')
    d=next(d for d in intel(a,b)['disagreements'] if d['rule']=='gap');assert d['level']=='note' and 'does not mean it is safe' in d['reason']
def disagreements_wait_for_a_person(a):
    b=demo(a);load_sources(a);x=intel(a,b)['disagreements'];by={d['rule']+' '+d['subject']['value']:d for d in x};assert {'list marudham-bank.example','place kurinji.hr@okicici','time-end +919000002201','time-start neithal.pay2@okaxis','role +919000001101','payee TN-007'}<=set(by),sorted(by)
    say=lambda d,trust,reason='I phoned them and asked',**k:a.post(K+'disagreements',{**dict(batchId=b['batchId'],id=d['id'],basis=d['basis'],trust=trust,reason=reason),**k})
    place,serious=by['place kurinji.hr@okicici'],by['list marudham-bank.example'];assert say(place,'Somebody else').status==422 and say(place,place['claims'][0]['source'],'').status==422 and say(place,place['claims'][0]['source'],basis='old').status==409
    assert len({c['source'] for c in place['claims']})==2;got=say(place,place['claims'][0]['source']).json();assert got['state']=='settled' and got['settled']['by']=='Officer A (practice)';assert say(serious,'KAVAL practice list').status==403,'an officer settled a serious one alone'
    a.use('dig');assert say(serious,'KAVAL practice list').json()['state']=='settled' and intel(a,b)['disagreements'][-1]['state']=='settled','settled ones go to the end'
    a.upload(K+'sources/bank/file','n.csv','Payment ID,Status,Branch district,Reply number,Reply date\nkurinji.hr@okicici,Closed,Salem,BR-9,2026-12-22\n'.encode())
    d=next(d for d in intel(a,b)['disagreements'] if d['id']==place['id']);assert d['state']=='changed' and d['settled']['reason'],'new facts must reopen it';assert say(d,'').json()['state']=='open'
def the_map_file_follows_the_standard(a):
    b=demo(a);load_sources(a);r=a.get(K+'places.geojson?batchId='+b['batchId']);g=r.json();assert r.headers['Content-Type'].startswith('application/geo+json') and g['type']=='FeatureCollection' and 'crs' not in g
    def position(c): assert len(c)==2 and 76<c[0]<81 and 8<c[1]<14,c
    kinds={}
    for f in g['features']:
        assert set(f)=={'type','geometry','properties'} and f['type']=='Feature';p,geo=f['properties'],f['geometry'];kinds[p['layer']]=kinds.get(p['layer'],0)+1
        if geo is None: assert p['precision']=='unknown place'
        elif geo['type']=='Point': position(geo['coordinates'])
        else: assert geo['type']=='LineString' and len(geo['coordinates'])==2;[position(c) for c in geo['coordinates']]
    assert kinds['complaints']==22 and sum(f['properties']['complaints'] for f in g['features'] if f['properties']['layer']=='complaints')==62==g['kaval']['complaints'],kinds
    assert any(f['geometry'] is None and f['properties']['place']=='Bengaluru' for f in g['features']),'an unknown place vanished instead of being shown as unknown'
    for story in (x['story'] for x in b['rows'][:20]): assert story[:40] not in r.body.decode()
    f=a.get(K+f'places.geojson?batchId={b["batchId"]}&type=job&since=2026-12-15&until=2026-12-20').json();assert 0<f['kaval']['complaints']<62 and f['kaval']['filters']=={'type':'job','from':'2026-12-15','to':'2026-12-20'}
    H='id,district,language,story,payee,contact,role\n';o=a.upload(K+'batches','p.csv',(H+'A,மதுரை மாவட்டம்,,x,,,unknown\nB,TRICHY DIST.,,x,,,unknown\nC,Atlantis,,x,,,unknown\n').encode()).json();g=a.get(K+'places.geojson?batchId='+o['batchId']).json()['features'];assert [(f['properties']['district'],bool(f['geometry'])) for f in g]==[('Madurai',True),('Tiruchirappalli',True),('Atlantis',False)]
def ready_notice(a,url=URL,site='neithal-lnvest.example'):
    b=demo(a);r=next(r for r in b['rows'] if any(f['kind']=='domain' and f['value']==site for f in r['findings']));flag(a,b,r['id']);a.post(K+'lab/visits',{'url':url});return b,r
def notices_need_a_second_person(a):
    b,r=ready_notice(a);x=a.post(K+'drafts',draft(a,b,r)).json();ref=x['ref'];assert a.get(K+f'papers/{ref}.zip').status==409 and a.get(K+f'papers/{ref}.docx').status==409,'a file came out before approval'
    assert verdict(a,ref).status==403;a.use('sp');y=verdict(a,ref);assert y.status==422 and 'rank' in y.json()['fields'],'a junior officer approved it'
    a.use('dig');assert verdict(a,ref,'return').status==422;p=a.get(K+f'papers/{ref}/details').json();assert p['checks']['ready'] and len(p['checks']['items'])==12 and 'code' in p and not p['code']
    assert verdict(a,ref,'return',note='Wrong page').json()['state']=='returned' and verdict(a,ref).status==409
    a.use('officer');ref=a.post(K+'drafts',draft(a,b,r)).json()['ref'];v=a.get(K+'batches/'+b['batchId']).json()['decisions'][r['id']]['version'];flag(a,b,r['id'],v,'Dismissed');a.use('dig');y=verdict(a,ref);assert y.status==422 and 'decision' in y.json()['fields'],'it was approved although the complaint had been dismissed'
    a.use('officer');flag(a,b,r['id'],v+1);a.use('dig');y=verdict(a,ref).json();assert y['state']=='approved' and re.fullmatch(r'[A-Z2-7]{4}(-[A-Z2-7]{4}){2}',y['code']) and '<svg' in y['qr']
    # A supervisor's own notice still needs somebody else.
    own=a.post(K+'drafts',draft(a,b,r));assert own.status==422 and 'people' in own.json()['fields']
def evidence_travels_with_the_notice(a):
    b,r=ready_notice(a);load_sources(a);ref=a.post(K+'drafts',draft(a,b,r)).json()['ref'];a.use('dig');code=verdict(a,ref).json()['code'];z=opened(a.get(K+f'papers/{ref}.zip'));fingerprints_hold(z);n=set(z.namelist())
    assert {'about.json','notice.docx','checks.json','complaint.json','other-sources.json','history.json','READ-ME.txt'}<=n and sum(x.endswith('.png') for x in n)==2,n
    about=json.loads(z.read('about.json'));assert about['code']==code and about['preparedBy']=='Officer A (practice)' and about['approvedBy']=='DIG B (practice)' and a.get(K+'history/has?hash='+about['historyFingerprint']).json()['found']
    t=words(z,'notice.docx');assert code in t and 'DIG B (practice), Deputy Inspector General' in t and 'Approved' in t and json.loads(z.read('checks.json'))['ready'] and json.loads(z.read('complaint.json'))['id']==r['id']
    kinds=[e['kind'] for e in json.loads(z.read('history.json'))];assert 'decision' in kinds and 'notice sent for approval' in kinds
    assert opened(a.get(K+f'papers/{ref}.zip')).fp.getvalue()==z.fp.getvalue(),'two downloads must be the same file'
def a_disagreement_stops_a_notice(a):
    u='https://marudham-bank-kyc.example/verify';b,r=ready_notice(a,u,'marudham-bank-kyc.example');load_sources(a,'sites');d=draft(a,b,r,url=u,ground='Impersonation of a bank or company');x=a.post(K+'drafts',d);assert x.status==422 and x.json()['fields']==['sources'],x.body
    a.use('dig');c=next(c for c in intel(a,b)['disagreements'] if c['subject']['value']=='marudham-bank-kyc.example');assert a.post(K+'disagreements',dict(batchId=b['batchId'],id=c['id'],basis=c['basis'],trust='Website check',reason='Checked again today')).status==200;a.use('officer');assert a.post(K+'drafts',d).status==201
def returned_files_are_compared(a):
    b,r=ready_notice(a);ref=a.post(K+'drafts',draft(a,b,r)).json()['ref'];a.use('dig');verdict(a,ref);raw=a.get(K+f'papers/{ref}.zip').body;send=lambda d:a.upload(K+'papers/check-file','x.zip',d).json()
    assert send(raw)['result']=='same' and send(b'hello')['result']=='unknown' and send(raw[:900])['result']=='unknown'
    def rebuilt(change):
        i=zipfile.ZipFile(io.BytesIO(raw));f=io.BytesIO()
        with zipfile.ZipFile(f,'w') as o:
            for n in i.namelist():
                d=change(n,i.read(n))
                if d is not None: o.writestr(n,d)
        return f.getvalue()
    x=send(rebuilt(lambda n,d:d.replace(r['id'].encode(),b'XX-999') if n=='complaint.json' else None if n=='checks.json' else d));assert x['result']=='changed' and x['changed']==['complaint.json'] and x['missing']==['checks.json'],x
    assert send(rebuilt(lambda n,d:d))['result']=='repacked'
    bomb=io.BytesIO();z=zipfile.ZipFile(bomb,'w',zipfile.ZIP_DEFLATED);z.writestr('about.json',json.dumps({'ref':ref}));z.writestr('big',b'0'*70_000_000);z.close();assert send(bomb.getvalue())['result']=='unknown'
    f=a.data/'papers'/(ref+'.zip');f.write_bytes(rebuilt(lambda n,d:d));x=a.get(K+f'papers/{ref}.zip');assert x.status==409 and 'changed outside' in x.json()['message'];assert a.get(K+'history?kind=changed%20file%20found').json()['total']==1
def packages_wait_until_they_are_ready(a):
    b=demo(a);load_sources(a);g=pick(b,'neithal-lnvest.example');x=new_package(a,b,g);assert x.status==422 and x.json()['fields']==['decision'],x.body
    flag_all(a,b,g['complaints'][1:]);flag_all(a,b,g['complaints'][:1],'Dismissed')
    for k,want in (({'purpose':'x'},'purpose'),({'unit':''},'unit'),({'detail':'full'},'details'),({'detail':'all'},'details'),({'approver':''},'people'),({'approver':a.id('officer')},'people'),({'group':'none'},'subject')): x=new_package(a,b,g,**k);assert x.status==422 and want in x.json()['fields'],(k,x.body)
    x=new_package(a,b,g);assert x.status==201,x.body;ref=x.json()['ref'];assert verdict(a,ref).status==403;a.use('dig');p=a.get(K+f'papers/{ref}/details').json();assert p['checks']['ready'] and not p['stale'] and len(p['content']['complaints'])==16 and p['content']['leftOut']==g['complaints'][:1]
    a.use('officer');answer(a,'payment','neithal.pay1@ybl');a.use('dig');answer(a,'payment','neithal.pay1@ybl');x=verdict(a,ref);assert x.status==409 and x.json()['code']=='stale','a package was approved after its facts had changed'
    assert verdict(a,ref,'return',note='Make it again').status==200;a.use('officer');ref=new_package(a,b,g).json()['ref'];a.use('dig');x=verdict(a,ref).json();assert x['state']=='approved'
    bank=pick(b,'marudham-bank-kyc.example');a.use('officer');flag_all(a,b,bank['complaints']);x=new_package(a,b,bank);assert x.json()['fields']==['sources'],'a serious open disagreement must stop it'
def packages_say_what_they_know(a):
    b=demo(a);load_sources(a);g=pick(b,'neithal-lnvest.example');flag_all(a,b,g['complaints'])
    ref=new_package(a,b,g).json()['ref'];a.use('dig');code=verdict(a,ref).json()['code'];z=opened(a.get(K+f'papers/{ref}.zip'));fingerprints_hold(z);assert set(z.namelist())=={'about.json','1-summary.docx','2-clues.xlsx','places.geojson','everything.json','READ-ME.txt','fingerprints.txt'}
    t=words(z,'1-summary.docx');assert code in t and '17 complaints' in t and 'Practice Unit 7' in t and 'not proof' in t and 'What is not known' in t and 'have not been looked up in I4C' in t
    w=openpyxl.load_workbook(io.BytesIO(z.read('2-clues.xlsx')));assert w.sheetnames==['Clues','Complaints','Disagreements'] and w['Clues'].max_row==6 and w['Complaints'].max_row==18 and w['Clues']['H2'].value
    everything=json.loads(z.read('everything.json'));assert not any('story' in c for c in everything['complaints']) and json.loads(z.read('places.geojson'))['type']=='FeatureCollection'
    v=a.post(K+'verify',{'ref':ref,'code':code}).json();assert v['genuine'] and v['kind']=='package' and '17 complaints' in v['url'];assert not a.post(K+'verify',{'ref':ref,'code':'AAAA-AAAA-AAAA'}).json()['genuine']
def private_details_stay_out(a):
    H='id,district,language,story,payee,contact,role\n';own='90000 09999';rows=[f'P{i},Salem,,"My number is {own}. I paid gang@ybl at gang-shop.example and {evil}",gang@ybl,{own},victim' for i,evil in enumerate(['=cmd|calc','@SUM(1)','normal words'])]
    b=a.upload(K+'batches','p.csv',(H+'\n'.join(rows)+'\n').encode()).json();g=b['campaigns'][0];flag_all(a,b,g['complaints'])
    for detail,why,seen in (('clues','',False),('hidden','',False),('full','The court asked for full statements',True)):
        a.use('officer');x=new_package(a,b,g,detail=detail,why=why);assert x.status==201,x.body;ref=x.json()['ref'];a.use('dig');assert verdict(a,ref).status==200;z=opened(a.get(K+f'papers/{ref}.zip'));w=openpyxl.load_workbook(io.BytesIO(z.read('2-clues.xlsx')))
        text=words(z,'1-summary.docx')+z.read('everything.json').decode()+z.read('places.geojson').decode()+' '.join(str(c.value) for s in w for r in s.rows for c in r);digits=re.sub(r'[^\d]','',text);assert ('9000009999' in digits)==seen,(detail,'own number',seen)
        assert all(c.data_type!='f' for s in w for r in s.rows for c in r),'a cell became a formula';assert ('My number is' in text)==(detail!='clues')
    raw='id,district,language,story,payee,contact,role\nQ1,Sal\x07em,,paid bad\x01@ybl to odd@ybl,odd@ybl,,unknown\nQ2,Salem,,paid odd@ybl \ufffe,odd@ybl,,unknown\n';b=a.upload(K+'batches','c.csv',raw.encode()).json();a.use('officer');flag_all(a,b,b['campaigns'][0]['complaints']);ref=new_package(a,b,b['campaigns'][0]).json()['ref'];a.use('dig');assert verdict(a,ref).status==200,'odd characters broke the package'
def history_names_everyone(a):
    b=demo(a);id=b['rows'][0]['id'];flag(a,b,id,reason='seen');a.use('dig');flag(a,b,id,1,'Dismissed');h=a.get(K+'history').json();assert h['full'] and h['check']['ok'] and {'Officer A (practice)','DIG B (practice)'}<=set(h['people'])
    assert [e['data']['by'] for e in a.get(K+f'cases/{id}/evidence?batchId={b["batchId"]}').json()['events']]==['DIG B (practice)','Officer A (practice)']
    only=a.get(K+'history?person=Officer%20A%20(practice)&kind=decision').json();assert only['total']==1 and only['events'][0]['data']['reason']=='seen'
    a.use('officer');mine=a.get(K+'history').json();assert not mine['full'] and mine['people']==['Officer A (practice)'] and all(e['data']['by']=='Officer A (practice)' for e in mine['events'])
    a.use('auditor');t=a.get(K+'history.csv').body.decode('utf-8-sig');rows=list(csv.reader(io.StringIO(t)));assert rows[0][0]=='Step' and len(rows)-1==a.get(K+'history').json()['total'] and all(x[5]==y[6] for x,y in zip(rows[2:],rows[1:])),'the saved chain does not join up'
    assert a.get(K+'history/has?hash='+rows[3][6]).json()['found'] and not a.get(K+'history/has?hash='+'0'*64).json()['found'] and not a.get(K+'history/has?hash=x').json()['found']
def the_demo_start_is_fresh_and_careful(_):
    from core.service.demo import MARK,fresh_folder
    d=Path(tempfile.mkdtemp());mine=d/'mine';mine.mkdir();(mine/'work.txt').write_text('keep')
    try: fresh_folder(mine);raise AssertionError('it emptied a folder it did not make')
    except RuntimeError: assert (mine/'work.txt').read_text()=='keep'
    f=fresh_folder(d/'new');(f/'old.db').write_text('x');f=fresh_folder(f);assert [x.name for x in f.iterdir()]==[MARK];from core.service.demo import fill
    with App(people=False) as a:
        t=time.time();fill(a.url);print(f'      demo filled in {time.time()-t:.1f} s');a.use('dig');b=a.get(K+'batches').json()[0];x=intel(a,{'batchId':b['id']});assert len(x['disagreements'])>=10 and sum(d['level']=='stop' for d in x['disagreements'])==2 and [c['state'] for c in x['checks']]==['confirmed','confirmed','waiting','waiting'] and a.get(K+'history').json()['check']['ok']
def a_busy_set_stays_quick(a):
    b=a.post(K+'samples/big').json();load_sources(a);t=time.time();x=intel(a,b);first=time.time()-t;t=time.time();intel(a,b);again=time.time()-t;print(f'      500 complaints compared with other sources: {first:.2f} s, then {again:.2f} s');assert first<5 and again<1.5 and x['clues']
ALL=[private_details_stay_out,packages_wait_until_they_are_ready,the_demo_start_is_fresh_and_careful,own_accounts,evidence_travels_with_the_notice,notices_need_a_second_person,returned_files_are_compared,a_disagreement_stops_a_notice,packages_say_what_they_know,every_role_keeps_to_its_job,older_data_is_upgraded,passwords_are_guarded,nothing_answers_a_stranger,reply_files_are_read_with_care,i4c_needs_two_people,disagreements_wait_for_a_person,the_map_file_follows_the_standard,switching_off_a_connection_hides_its_facts,every_connection_explains_itself,history_names_everyone,the_single_page_lists_the_same_connections,no_record_is_never_called_safe,a_busy_set_stays_quick,sessions_end_when_they_should]
ALONE={the_single_page_lists_the_same_connections,own_accounts,older_data_is_upgraded,the_demo_start_is_fresh_and_careful,sessions_end_when_they_should}
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        a=None
        try:
            if t in ALONE: t(None)
            else:
                with App() as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '))
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-700:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:700],'line',lines,'\n',log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
