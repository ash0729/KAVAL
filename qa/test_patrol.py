"""Tests patrols in the local app: the practice pile, an officer's own list, limits, stopping, rights, and what an officer says about a target.
Run: python qa/test_patrol.py [--part 1/2] [name of one check]"""
import hashlib,json,sqlite3,subprocess,sys,tempfile,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from qa.client import App,ROOT
K='/api/v1/patrols'
def wait(a,j,most=90):
    t=time.time()
    while not j['done']: assert time.time()-t<most,j;time.sleep(.1);j=a.get(f'{K}/jobs/{j["id"]}').json()
    return j
def send(a,j,body,size=4_000_000):
    for at in range(0,len(body),size):
        r=a.request('POST',f'{K}/jobs/{j["id"]}/part?at={at}',body[at:at+size],{'Content-Type':'application/octet-stream'})
        if r.status!=200: return r
    return r
def own(a,text,name='list.csv',category='trading',size=4_000_000):
    body=text if isinstance(text,bytes) else text.encode();j=a.post(K+'/jobs',{'category':category,'name':name,'size':len(body)});assert j.status==201,j.body;r=send(a,j.json(),body,size);assert r.status==200,r.body
    j=wait(a,r.json());return a.get(f'{K}/{j["patrol"]}').json() if j['patrol'] else j['error']
def practice(a,rows=20000,category='trading'):
    j=a.post(K+'/jobs',{'category':category,'rows':rows});assert j.status==201,j.body;j=wait(a,j.json());assert j['patrol'],j;return a.get(f'{K}/{j["patrol"]}').json()
def say(a,p,t,state,reason='',v=0): return a.post(f'{K}/{p["id"]}/targets/{t["id"]}',{'state':state,'reason':reason,'expectedVersion':v})
def steps(a,kind): return [x['data'] for x in a.get('/api/v1/history?kind='+kind.replace(' ','%20')).json()['events']]
def left(a): f=a.data/'patrol-in';return [x.name for x in f.iterdir()] if f.exists() else []

def the_practice_pile_gives_a_ranked_list(a):
    for c in ('trading','banking'):
        p=practice(a,40000,c);n=p['counts'];assert p['practice'] and p['category']==c and n['read']==40000 and n['fits']<4000 and n['shown']==20<n['targets']==n['serious']+n['warning']+n['hint'],n
        for t in p['targets']: assert t['signs'] and all(s['label'] and s['reason'] and s['weight'] in(1,2,3) for s in t['signs']) and t['examples'] and 'members' not in t
        assert [t['level'] for t in p['targets']]==sorted((t['level'] for t in p['targets']),reverse=True) and p['marked']['mixed']==0 and p['marked']['found']>=(p['marked']['planted']-p['marked']['quiet'])*.75
    all_=a.get(K).json();assert [x['category'] for x in all_['patrols']]==['banking','trading'] and all_['running']==[] and all_['patrols'][0]['by']=='Officer A (practice)'
    h=steps(a,'patrol');assert len(h)==2 and h[0]['practice'] and h[0]['read']==40000 and h[0]['by']=='Officer A (practice)' and a.get('/api/v1/history').json()['check']['ok']
def the_four_newer_kinds_are_patrolled(a):
    for c,word in (('loans','loan'),('jobs','job'),('shopping','parcel'),('bills','electricity')):
        p=practice(a,20000,c);m=p['marked'];n=p['counts'];assert p['category']==c and n['targets'] and m['mixed']==0 and m['found']>=(m['planted']-m['quiet'])*.7 and m['top']==min(20,n['targets']) and m['wrong']<=8,(c,m)
        assert all(t['signs'] and all(s['reason'] for s in t['signs']) for t in p['targets']) and word in json.dumps(p).lower()
    p=own(a,'Your loan is sanctioned. Pay GST amount Rs 4,200 to loan.release@okaxis\nPaid the last EMI today\n','a.txt','loans');assert [t['lead']['value'] for t in p['targets']]==['loan.release@okaxis'] and p['targets'][0]['level']==3
def kept_findings_get_a_number_and_a_complaint(a):
    F=K+'/finds';assert a.get(F).json()==[];text='VIP trading group, guaranteed profit. Pay one.way@ybl or 90000 71001\nGuaranteed profit in stocks at vaigai-profit-desk.example, pay two.way@ybl\n';p=own(a,text,'a.txt');one,two=sorted(p['targets'],key=lambda t:t['lead']['value'])
    assert say(a,p,one,'rejected','A real shop').json()['said']['number']=='' and a.get(F).json()==[]
    x=say(a,p,two,'kept').json();assert x['said']['number']=='PF-0001';y=say(a,p,one,'kept',v=1).json();assert y['said']['number']=='PF-0002';again=say(a,p,two,'kept',v=1).json();assert again['said']['number']=='PF-0001'
    f=a.get(F).json();assert [i['number'] for i in f]==['PF-0002','PF-0001'] and all(i['suggest']==[] and i['links']==[] and i['by']=='Officer A (practice)' for i in f)
    # A complaint that comes later names the same payment ID. KAVAL offers the link, and an officer makes it.
    row='id,district,language,story,payee,contact,role\nTN-900,Salem,English,I lost money in a trading group. I paid one.way@ybl last week,one.way@ybl,,unknown\n';b=a.upload('/api/v1/batches','later.csv',row.encode()).json();f=a.get(F).json();hit=next(i for i in f if any(s['id']=='TN-900' for s in i['suggest']));assert hit['suggest']==[{'id':'TN-900','batch':b['batchId']}] and sum(bool(i['suggest']) for i in f)==1
    link=lambda **d:a.post(f'{F}/{hit["number"]}/link',{'id':'TN-900','batchId':b['batchId'],**d});assert link(id='TN-1').status==404 and link(batchId='B-none').status==404 and a.post(F+'/PF-0099/link',{'id':'TN-900','batchId':b['batchId']}).status==404
    r=link().json();got=next(i for i in r if i['number']==hit['number'])['links'];assert len(got)==1 and got[0]['id']=='TN-900' and got[0]['by']=='Officer A (practice)' and len(next(i for i in link().json() if i['number']==hit['number'])['links'])==1
    assert steps(a,'finding linked')[0]['complaint']=='TN-900' and len(steps(a,'finding linked'))==1;link(on=False);assert next(i for i in a.get(F).json() if i['number']==hit['number'])['links']==[]
    # A website that only a patrol found has no complaint number, and the table says so.
    a.use('auditor');assert a.get(F).status==200 and link().status==403;a.use('officer')
def an_own_list_is_read_whatever_the_pieces(a):
    text='எண்,பதிவு\r\n1,"Zerodha, ""VIP"" room\nguaranteed profit, pay one.way@ybl"\r\n2,"முதலீடு செய்தால் இரட்டிப்பு லாபம். 90000 71001"\r\n3,"<img src=x onerror=alert(1)> SEBI approved broker, deposit to two.way@axl"\r\n4,Good morning\r\n';want=None
    for size in (7,64,4_000_000):
        p=own(a,text,size=size);got=[(t['lead']['value'],[s['id'] for s in t['signs']]) for t in p['targets']];want=want or got;assert got==want and [g[0] for g in got]==['one.way@ybl','two.way@axl','+919000071001'],got
        assert p['counts']['read']==4 and p['column']=='பதிவு' and p['digest']==hashlib.sha256(text.encode()).hexdigest() and not p['practice'] and 'marked' not in p and p['name']=='list.csv'
    assert any('<img src=x' in x['text'] for t in p['targets'] for x in t['examples']) and left(a)==[],left(a)
    assert own(a,'\ufeff'+text)['counts']['read']==4 and own(a,('\ufeff'+text).encode('utf-16-le'))['column']=='பதிவு'
    names=own(a,'zerodha-vip-trade.example\nzerodha.com\n\ntheni-coffee.example\n','names.txt');assert names['counts']['read']==3 and [t['lead']['value'] for t in names['targets']]==['zerodha-vip-trade.example']
    quiet=own(a,'text\nGood morning\nRain in Salem\n');assert quiet['targets']==[] and quiet['counts']['targets']==0
def bad_lists_are_refused_in_plain_words(a):
    for body,name,word in ((b'PK\x03\x04'+b'\0'*900,'book.csv','not a text file'),(b'text\n"never closed','a.csv','quote mark'),(b'\n\n \n','a.txt','nothing to read'),(b'x'*1_200_000,'a.txt','longer than a million')): said=own(a,body,name);assert isinstance(said,str) and word in said,said
    bad=lambda d:a.post(K+'/jobs',d)
    for d in ({'category':'lottery','rows':10},{'category':'trading'},{'category':'trading','rows':10,'size':10},{'category':'trading','size':400_000_001},{'category':'trading','rows':1_000_001},{'category':'trading','rows':-1}): r=bad(d);assert r.status==422,(d,r.status,r.body)
    assert '400 MB' in bad({'category':'trading','size':400_000_001}).json()['message'] and left(a)==[] and a.get(K).json()['patrols']==[]
    # pieces that are late, doubled, too large or too many
    j=bad({'category':'trading','name':'../../evil.csv','size':10}).json();part=lambda at,b:a.request('POST',f'{K}/jobs/{j["id"]}/part?at={at}',b,{'Content-Type':'application/octet-stream'})
    assert part(5,b'hello').status==409 and part(0,b'').status==422 and part(0,b'x'*11).status==422 and part(0,b'hello').status==200 and part(0,b'hello').status==409 and len(left(a))==1 and left(a)[0]==j['id']+'.part'
    assert part(0,b'x'*6_000_000).status==413;assert part(5,b'world').status==200;assert wait(a,a.get(f'{K}/jobs/{j["id"]}').json())['patrol'] and left(a)==[] and part(10,b'x').status==409
def one_patrol_at_a_time_and_it_can_be_stopped(a):
    j=a.post(K+'/jobs',{'category':'trading','rows':1_000_000}).json();r=a.post(K+'/jobs',{'category':'banking','rows':10});assert r.status==429 and 'stop it first' in r.json()['message']
    assert a.get(K).json()['running'][0]['id']==j['id'];a.use('dig');assert a.get(K).json()['running']==[] and a.get(f'{K}/jobs/{j["id"]}').status==404 and a.post(f'{K}/jobs/{j["id"]}/stop').status==404;a.use('officer')
    s=a.post(f'{K}/jobs/{j["id"]}/stop').json();assert s['done'] and 'You stopped' in s['error'];time.sleep(.5);assert a.get(f'{K}/jobs/{j["id"]}').json()['patrol'] is None and a.get(K).json()['patrols']==[] and steps(a,'patrol')==[]
    # stopped while the file is still arriving: the copy is gone at once
    j=a.post(K+'/jobs',{'category':'trading','size':100,'name':'a.csv'}).json();a.request('POST',f'{K}/jobs/{j["id"]}/part?at=0',b'x'*50,{});assert len(left(a))==1;a.post(f'{K}/jobs/{j["id"]}/stop');assert left(a)==[] and a.request('POST',f'{K}/jobs/{j["id"]}/part?at=50',b'x'*50,{}).status==409
    assert practice(a,3000)['counts']['read']==3000
def every_step_needs_its_right(a):
    p=practice(a,6000);t=p['targets'][0]
    for who,run,decide in (('auditor',403,403),('admin',403,403),('dig',201,200),('',401,401)):
        a.use(who);r=a.post(K+'/jobs',{'category':'trading','rows':1000});assert r.status==run,(who,r.status)
        if run==201: wait(a,r.json())
        assert say(a,p,t,'kept').status==decide,who;assert a.get(K).status==a.get(f'{K}/{p["id"]}').status==(401 if not who else 200),who
    a.use('officer');assert a.get(K+'/R-none').status==404 and say(a,p,{'id':'T-none'},'kept').status==404 and say(a,{'id':'R-none'},t,'kept').status==404
def an_answer_stays_with_the_target(a):
    text='VIP trading group, guaranteed profit. Pay one.way@ybl\nGuaranteed profit in stocks, pay two.way@ybl\n';p=own(a,text,'a.txt');one,two=p['targets']
    assert say(a,p,one,'rejected',' ').status==422 and say(a,p,one,'maybe').status==422;r=say(a,p,one,'rejected','A real shop, I called');assert r.status==200 and r.json()['said']['state']=='rejected' and r.json()['said']['new']==[],r.body
    assert say(a,p,one,'kept').status==409;a.use('dig');assert say(a,p,two,'kept').status==200;a.use('officer')
    again=own(a,text,'b.txt');said={t['lead']['value']:t['said'] for t in again['targets']};assert said['one.way@ybl']['reason']=='A real shop, I called' and said['two.way@ybl']['by']=='DIG B (practice)'
    more=own(a,text+'SEBI approved broker, deposit to one.way@ybl\n','c.txt');back=next(t for t in more['targets'] if t['lead']['value']=='one.way@ybl');assert back['said']['new']==['A broker’s name with an ordinary payment ID'],back['said']
    r=say(a,more,back,'open',v=1);assert r.status==200 and r.json()['said']['state']=='open' and r.json()['said']['version']==2
    assert steps(a,'target rejected')[0]['value']=='one.way@ybl' and steps(a,'target open') and a.get('/api/v1/history').json()['check']['ok']
    # what a patrol finds is never a complaint, a website or a paper
    assert a.get('/api/v1/batches').json()==[] and a.get('/api/v1/sites').json()['sites']==[] and a.get('/api/v1/papers').json()==[]
def clues_from_complaints_bring_posts_in(a):
    plain='Send it here neithal.pay1@ybl friends\nHello all\n';assert own(a,plain,'a.txt')['targets']==[];a.post('/api/v1/samples/demo')
    t=own(a,plain,'a.txt')['targets'];assert len(t)==1 and t[0]['signs'][0]['id']=='known' and t[0]['known'] and t[0]['known'][0] in t[0]['signs'][0]['reason'],t
    assert own(a,plain,'a.txt','banking')['targets']==[]
def closing_leaves_nothing_behind(a):
    j=a.post(K+'/jobs',{'category':'trading','rows':1_000_000}).json();time.sleep(1);assert not a.get(f'{K}/jobs/{j["id"]}').json()['done']
    alive=lambda:int(subprocess.run(['powershell','-NoProfile','-Command',"@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {$_.CommandLine -like '*"+str(ROOT/'core/patrol-run.cjs').replace('/','\\')+"*'}).Count"],capture_output=True,text=True).stdout or 0)
    assert alive()>=1;a.stop();t=time.time()
    while alive(): assert time.time()-t<10,'the reader is still running';time.sleep(.3)
    (a.data/'patrol-in').mkdir(exist_ok=True);(a.data/'patrol-in/old.part').write_text('left by a power cut');a.start();assert left(a)==[] and a.get(K).json()['patrols']==[]
def an_older_data_file_is_upgraded(_):
    d=Path(tempfile.mkdtemp());old=d/'old.py';old.write_bytes(subprocess.run(['git','show','586bf2f:core/service/store.py'],cwd=ROOT,capture_output=True,check=True).stdout)
    import importlib.util as u;spec=u.spec_from_file_location('old_store4',old);m=u.module_from_spec(spec);spec.loader.exec_module(m);s=m.Store(d/'kaval.db');assert m.SCHEMA==4;s.close()
    with App(data=d) as a:
        assert practice(a,3000)['counts']['read']==3000 and a.get('/api/v1/history').json()['check']['ok'];kept=[*d.glob('kaval.db.before-*')];assert len(kept)==1;c=sqlite3.connect(kept[0]);assert c.execute('PRAGMA user_version').fetchone()[0]==4;c.close()
def findings_kept_in_the_last_version_get_numbers(_):
    d=Path(tempfile.mkdtemp());old=d/'old.py';old.write_bytes(subprocess.run(['git','show','ab00910:core/service/store.py'],cwd=ROOT,capture_output=True,check=True).stdout)
    import importlib.util as u;spec=u.spec_from_file_location('old_store6',old);m=u.module_from_spec(spec);spec.loader.exec_module(m);s=m.Store(d/'kaval.db');assert m.SCHEMA==6;who={'id':'P-1','name':'Officer A (practice)'}
    t=lambda i:{'id':f'T-{i}','level':3,'lead':{'kind':'payment','value':f'old{i}.desk@ybl'},'signs':[{'id':'x','label':'A sign','reason':'Why'}],'sites':[],'clues':[{'kind':'payment','value':f'old{i}.desk@ybl'}]}
    p=s.add_patrol({'category':'trading','label':'Trading','name':'a.txt','counts':{'read':3,'fits':3,'targets':3},'seconds':1,'digest':'0','practice':False,'targets':[t(1),t(2),t(3)]},who)
    for i,state in ((2,'kept'),(1,'kept'),(3,'rejected')): s.say_find(f'T-{i}',{'state':state,'reason':'why','basis':[],'lead':t(i)['lead'],'category':'trading','patrol':p},0,who);time.sleep(.01)
    s.close()
    for _ in range(2): # the second start must not number them again
        with App(data=d) as a: f=a.get(K+'/finds').json();assert [(x['number'],x['lead']['value'],x['by']) for x in f]==[('PF-0002','old1.desk@ybl','Officer A (practice)'),('PF-0001','old2.desk@ybl','Officer A (practice)')],f
ALL=[findings_kept_in_the_last_version_get_numbers,the_practice_pile_gives_a_ranked_list,the_four_newer_kinds_are_patrolled,kept_findings_get_a_number_and_a_complaint,an_own_list_is_read_whatever_the_pieces,bad_lists_are_refused_in_plain_words,one_patrol_at_a_time_and_it_can_be_stopped,every_step_needs_its_right,an_answer_stays_with_the_target,clues_from_complaints_bring_posts_in,closing_leaves_nothing_behind,an_older_data_file_is_upgraded]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        a=None;began=time.time()
        try:
            if t is an_older_data_file_is_upgraded: t(None)
            else:
                # The pretend internet notices any attempt to go online, and a patrol must never make one.
                with App(run=('qa/fakeweb.py',)) as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log and 'WALL stopped' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '),f'{time.time()-began:.0f} s')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-900:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:900],'line',lines,log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
