"""Tests the daily search with a pretend public record: what is asked for, how much is read, waiting, stopping, the timer, rights and the history.
Run: python qa/test_daily.py [--part 1/2] [name of one check]"""
import json,re,subprocess,sys,time
from datetime import datetime,timedelta,timezone
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from qa.client import App,ROOT
K='/api/v1/daily';IST=timezone(timedelta(hours=5,minutes=30))
def state(a): return a.get(K).json()
def wait(a,test,most=60):
    t=time.time()
    while not test(s:=state(a)): assert time.time()-t<most,s;time.sleep(.15)
    return s
def mode(a,name='',**k): a.post('/ui/pretend-web/record',{'mode':name,'left':0,'after':0,'each':0,**k})
def asked(a): return a.get('/ui/pretend-web/record').json()
def clock(a,seconds): a.post('/ui/pretend-web/clock',{'add':seconds})
def search(a,**k):
    r=a.post(K+'/run',{'yes':True,**k});assert r.status==200,r.body;return wait(a,lambda s:s['job']['done'])
def found(a,s,kind): return a.get(f'/api/v1/patrols/{s["job"]["patrols"][kind]}').json()
def names(p): return [t['lead']['value'] for t in p['targets']]
def own(p): return sorted(int(''.join(str('bdfghjkmpq'.index(c)) for c in x[12:-4])) for x in names(p) if re.fullmatch(r'zerodha-vip-[bdfghjkmpq]{4}\.com',x))
def steps(a,kind): return [x['data'] for x in a.get('/api/v1/history?kind='+kind.replace(' ','%20')).json()['events']]
def at_hour(hour,day=0):
    """Seconds from now until this hour in India, today or on a later day."""
    t=datetime.now(IST);return (t.replace(hour=hour,minute=0,second=0,microsecond=0)+timedelta(days=day)-t).total_seconds()

def a_search_reads_names_and_lists_the_scams(a):
    mode(a);s=search(a);j=s['job'];assert not j['error'] and set(j['patrols'])=={'banking','trading'} and j['read']==j['of']==50 and s['last']['certs']==j['certs']==50*248,j
    b,t=found(a,s,'banking'),found(a,s,'trading');r=b['record'];assert set(names(b))=={'hdfcbank-kyc-update.in','sbi-reward-points.xyz'} and b['targets'][0]['level']==3,names(b)
    # one of its own in every file, and only files that were read
    n=own(t);assert len(n)==50 and {'vip-trades.in','niftytipsdaily.in'}<=set(names(t)) and t['counts']['targets']==52,t['counts']
    # an even share of one day, and the page can say how much
    gaps={y-x for x,y in zip(n,n[1:])};assert n[0]>=4795 and n[-1]<5000 and gaps<={3,4,5},(n,gaps)
    assert r['host']=='mon.willow.ct.letsencrypt.org' and 195*256<=r['of']<=205*256 and r['certs']==50*248 and not r['part'] and 80000<(datetime.fromisoformat(r['to'].replace('Z','+00:00'))-datetime.fromisoformat(r['from'].replace('Z','+00:00'))).total_seconds()<88000,r
    assert b['source']=='record' and b['name']=='New website names' and not b['practice'] and b['counts']['read']==t['counts']['read']>12_000 and 'onerror' not in json.dumps(b)+json.dumps(t) and 'zerodha-login.in' not in json.dumps(t)
    # only small files of the record, nothing else, and nothing that tells who asks
    q=asked(a);assert all(h=='mon.willow.ct.letsencrypt.org' and re.fullmatch(r'/\d{4}h[12]/(checkpoint|tile/names/(x\d{3}/)*\d{3})',p) and u=='Mozilla/5.0 (compatible; certificate-name-reader)' for h,p,u in q) and len(q)<90,len(q)
    assert a.get('/ui/pretend-web').json()==[] and a.get('/api/v1/sites').json()['sites']==[] and a.get('/api/v1/batches').json()==[] and a.get('/api/v1/papers').json()==[]
    h=steps(a,'patrol');assert len(h)==2 and h[0]['host']==r['host'] and h[0]['certs']==r['certs'] and a.get('/api/v1/history').json()['check']['ok'];assert [p['source'] for p in a.get('/api/v1/patrols').json()['patrols']]==['record']*2
def everything_and_one_kind(a):
    mode(a);s=search(a,amount='all',kinds=['trading']);j=s['job'];assert set(j['patrols'])=={'trading'} and 195<=j['of']==j['read']<=205 and s['last']['of']==j['of']*256,j
    # the second search knows which names are new
    assert s['last']['fresh']==min(200,j['read']+2) and s['last']['serious'] and s['last']['seen']=='' and len(s['last']['top'])==3;s=search(a,amount='all',kinds=['trading']);assert s['last']['fresh']<=3,s['last']
    r=a.post(K+'/seen');assert r.status==200 and r.json()['last']['seen'];a.post(K+'/seen');assert len(steps(a,'search read'))<=1
def the_record_is_busy_silent_or_broken(a):
    for k in ({'each':.2},{'each':1.5,'after':30}): mode(a,'busy',**k);s=search(a);assert not s['job']['error'] and s['job']['read']==50 and not s['last']['part'] and any(429 in x for x in asked(a)),(k,s['job'])
    mode(a,'one gone');s=search(a);assert s['last']['host']=='mon.sycamore.ct.letsencrypt.org' and s['job']['read']==50
    mode(a,'broken');s=search(a);assert not s['job']['error'] and 5<s['last']['lost']<30 and s['last']['certs']==(50-s['last']['lost'])*248,s['last']
    mode(a,'bomb');s=search(a,amount='all');assert not s['job']['error'] and 1<=s['last']['lost']<=6,s['last']
    n=len(a.get('/api/v1/patrols').json()['patrols'])
    for m in ('dead','away'): mode(a,m);s=search(a);assert s['job']['error']=='The public record did not answer.' and s['job']['patrols']=={} and s['trouble'] is None,(m,s['job'])
    mode(a,'dies',left=8);s=search(a);assert s['job']['error']=='The public record stopped answering.' or s['job']['read']<5,s['job']
    assert len(a.get('/api/v1/patrols').json()['patrols'])==n and a.get('/ui/pretend-web').json()==[]
    mode(a,'dies',left=40);s=search(a);assert not s['job']['error'] and s['last']['part']=='cut' and 5<=s['job']['read']<50,s['job']
def it_can_be_stopped_and_keeps_what_was_read(a):
    mode(a,'slow');a.post(K+'/run',{'yes':True,'amount':'all'});wait(a,lambda s:s['job']['read']>=20);r=a.post(K+'/run',{'yes':True});assert r.status==429 and 'stop it first' in r.json()['message']
    a.use('dig');assert a.post(K+'/stop').status==200;a.use('officer');s=wait(a,lambda s:s['job']['done']);j=s['job'];assert not j['error'] and s['last']['part']=='stopped' and 20<=j['read']<120 and s['last']['certs']==j['read']*248,j
    n=own(found(a,s,'trading'));assert len(n)==j['read'] and n[-1]-n[0]>130,n
    a.post(K+'/run',{'yes':True});a.post(K+'/stop');s=wait(a,lambda s:s['job']['done']);assert s['job']['error']=='You stopped the search before it read anything.' or s['last']['part']=='stopped';a.use('auditor');h=steps(a,'search stopped');a.use('officer');assert len(h)==2 and h[1]['by']=='DIG B (practice)' and h[1]['read'],h
    # A patrol by hand and a search do not get in each other's way.
    a.post(K+'/run',{'yes':True});assert a.post('/api/v1/patrols/jobs',{'category':'trading','rows':1000}).status==201;assert not wait(a,lambda s:s['job']['done'])['job']['error']
def nothing_starts_without_a_yes_and_a_right(a):
    s=state(a);assert not s['plan']['on'] and s['next'] is None and s['job'] is None and asked(a)==[];time.sleep(2);assert asked(a)==[]
    for p,d in ((K,{'on':True}),(K+'/run',{})): r=a.post(p,d);assert r.status==422 and r.json()['code']=='needs-yes',r.body
    for d in ({'on':True,'yes':True,'hour':24},{'on':True,'yes':True,'amount':'lots'},{'on':True,'yes':True,'kinds':[]},{'on':True,'yes':True,'kinds':['weather']}): assert a.post(K,d).status==422,d
    for who,read,do in (('auditor',200,403),('admin',200,403),('',401,401)):
        a.use(who);assert a.get(K).status==read and [a.post(K+p,{'yes':True,'on':True}).status for p in('','/run','/stop','/seen')]==[do]*4,who
    a.use('officer');assert asked(a)==[] and not state(a)['plan']['on'] and steps(a,'daily search on')==[]
def the_timer_searches_once_a_day(a):
    now=datetime.now(IST).hour;hour=(now+3)%24;s=a.post(K,{'on':True,'yes':True,'hour':hour,'kinds':['trading','banking']}).json();assert s['plan']['on'] and s['plan']['kinds']==['trading','banking'] or s['plan']['kinds']==['banking','trading'],s
    assert s['plan']['by']=='Officer A (practice)' and 'byId' not in s['plan'] and datetime.fromisoformat(s['next'].replace('Z','+00:00')).astimezone(IST).hour==hour;time.sleep(3);assert asked(a)==[] and state(a)['job'] is None
    later=at_hour(hour,1 if hour<now else 0)+60;clock(a,later);s=wait(a,lambda s:s['last']);assert s['job']['daily'] and not s['job']['error'] and s['job']['by']=='Daily search for Officer A (practice)' and s['last']['fresh']==54;n=len(asked(a))
    time.sleep(3);assert len(asked(a))==n and len(a.get('/api/v1/patrols').json()['patrols'])==2;assert steps(a,'daily search on')[0]['hour']==hour and steps(a,'patrol')[0]['by']=='Daily search for Officer A (practice)'
    # the next day, and a day on which KAVAL was closed at that hour
    clock(a,later+86400);wait(a,lambda s:len(a.get('/api/v1/patrols').json()['patrols'])==4);clock(a,0)
    # off means off
    assert not a.post(K,{'on':False}).json()['plan']['on'];n=len(asked(a));clock(a,later+3*86400);time.sleep(3);assert len(asked(a))==n and steps(a,'daily search off')[0]['why']=='Turned off by Officer A (practice)' and a.get('/api/v1/history').json()['check']['ok']
def a_failed_day_is_tried_again(a):
    now=datetime.now(IST).hour;hour=(now+3)%24;later=at_hour(hour,1 if hour<now else 0)+60;a.post(K,{'on':True,'yes':True,'hour':hour});mode(a,'dead');clock(a,later)
    s=wait(a,lambda s:s['trouble']);assert s['trouble']['why']=='The public record did not answer.' and s['trouble']['tries']==1 and s['next']==s['trouble']['again'] and s['last'] is None,s;time.sleep(2.5);assert state(a)['trouble']['tries']==1
    clock(a,later+1900);s=wait(a,lambda s:s['trouble']['tries']==2);mode(a);clock(a,later+3800);s=wait(a,lambda s:s['last']);assert s['trouble'] is None and not s['job']['error']
    # three tries, then the next day
    mode(a,'dead');clock(a,later+86400);wait(a,lambda s:s['trouble'] and s['trouble']['tries']==1);clock(a,later+86400+1900);wait(a,lambda s:s['trouble']['tries']==2);clock(a,later+86400+3800);s=wait(a,lambda s:s['trouble']['tries']==3);assert not s['trouble']['again'] and s['next']>s['trouble']['at']
    clock(a,later+86400+9000);time.sleep(2.5);assert state(a)['trouble']['tries']==3
def a_missed_day_and_a_lost_right(a):
    now=datetime.now(IST).hour;hour=(now-1)%24;a.post(K,{'on':True,'yes':True,'hour':hour});time.sleep(2.5);assert state(a)['job'] is None # that hour is over for today
    # KAVAL was closed for two days: it searches once, soon after it opens. The clock moves by an agreement from two days ago.
    a.stop();import sqlite3;d=sqlite3.connect(a.data/'kaval.db');p=json.loads(d.execute("SELECT value FROM settings WHERE key='daily'").fetchone()[0]);p['since']-=2*86400;d.execute("UPDATE settings SET value=? WHERE key='daily'",(json.dumps(p),));d.commit();d.close()
    a.start();s=wait(a,lambda s:s['last']);assert s['job']['daily'] and len(a.get('/api/v1/patrols').json()['patrols'])==2;time.sleep(3);assert len(a.get('/api/v1/patrols').json()['patrols'])==2
    # Closed in the middle: nothing is saved, no program stays behind, and the day is searched again.
    mode(a,'slow',each=3);clock(a,86400);wait(a,lambda s:s['job'] and not s['job']['done'] and s['job']['read']>3)
    alive=lambda:int(subprocess.run(['powershell','-NoProfile','-Command',"@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {$_.CommandLine -like '*"+str(ROOT/'core/patrol-run.cjs').replace('/','\\')+"*'}).Count"],capture_output=True,text=True).stdout.strip() or 0)
    assert alive()>=1;t=time.time();a.stop();assert time.time()-t<12
    while alive(): assert time.time()-t<20,'the reader is still running';time.sleep(.3)
    a.start();assert len(a.get('/api/v1/patrols').json()['patrols'])==2;clock(a,86400);wait(a,lambda s:len(a.get('/api/v1/patrols').json()['patrols'])==4)
    # The person who agreed may no longer check websites.
    who=a.id('officer');a.use('admin');r=a.post('/api/v1/people/'+who,{'active':False});assert r.status==200,r.body;clock(a,2*86400);s=wait(a,lambda s:not s['plan']['on']);assert len(a.get('/api/v1/patrols').json()['patrols'])==4 and 'can no longer' in steps(a,'daily search off')[0]['why']
def an_administrator_can_switch_the_record_off(a):
    switch=lambda on:(a.use('admin'),a.post('/api/v1/sources/record/switch',{'on':on}),a.use('officer'))[1];now=datetime.now(IST).hour;a.post(K,{'on':True,'yes':True,'hour':(now-1)%24})
    # Off in the middle of a search: it stops, keeps what was read, and nothing starts again, not by hand and not by the timer.
    mode(a,'slow',each=3);a.post(K+'/run',{'yes':True,'amount':'all'});wait(a,lambda s:s['job']['read']>3);r=switch(False);assert r.status==200 and r.json()['state']=='off',r.body
    s=wait(a,lambda s:s['job']['done']);assert s['off'] and s['next'] is None and s['last']['part']=='stopped' and s['plan']['on'],s;mode(a);n=len(asked(a));clock(a,86400);time.sleep(3)
    for p in ('','/run'): r=a.post(K+p,{'yes':True,'on':True});assert r.status==409 and 'switched' in r.json()['message'],r.body
    assert len(asked(a))==n and state(a)['job']['id']==s['job']['id'];assert switch(True).json()['state']=='working';s=wait(a,lambda s:s['job']['daily'] and s['job']['done']);assert not s['off'] and s['next'] and not s['job']['error']
    # The plan can be turned off while the connection is off, and an unknown name switches nothing.
    switch(False);assert a.post(K,{'on':False}).status==200 and not state(a)['plan']['on'];a.use('admin');assert [a.post(f'/api/v1/sources/{x}/switch',{'on':False}).status for x in ('lab','none')]==[404,404]
def the_line_to_the_record_goes_nowhere_else(_):
    import qa.walled # noqa: F401  nothing in this check may reach another computer
    from datetime import date
    from core.service import daily,net
    def refused(f):
        try: f()
        except net.Refused: return True
        except (OSError,ValueError): return False
        return False
    assert refused(lambda:net.RecordLine('example.com')) and refused(lambda:net.RecordLine('mon.willow.ct.letsencrypt.org.evil.in'));c=net.RecordLine(net.RECORD[0],lookup=lambda h,p:[])
    for p in ('/','/2027h1/tile/data/001','/2027h1/tile/names/../../x','/2027h1/checkpoint?x=1','http://evil.in/2027h1/checkpoint','/2027h1/tile/names/1','/2027h1/checkpoint\r\nX: y','/2027h1/checkpoint\n'): assert refused(lambda:c.page(p)),p
    assert not refused(lambda:c.page('/2027h1/checkpoint')) and daily.path(1234067)=='x001/x234/067' and daily.path(5)=='005' and daily.path(1000)=='x001/000'
    for d,h in ((date(2026,12,25),['2027h1']),(date(2027,3,18),['2027h1']),(date(2027,3,19),['2027h1','2027h2']),(date(2027,5,3),['2027h2']),(date(2027,9,18),['2027h2','2028h1']),(date(2027,11,20),['2028h1'])): assert daily.halves(d)==h,(d,daily.halves(d))
    for total,want in ((10,3),(5000,3907),(7,99),(1,1)): x=daily.spread(total,want);assert len(set(x))==len(x)==min(total,want) and min(x)>=0 and max(x)<total
    x=sorted(daily.spread(66000,3907)[:400]);assert max(b-a for a,b in zip(x,x[1:]))<66000/400*2.5 # stopped early, and still spread over the day
ALL=[a_search_reads_names_and_lists_the_scams,an_administrator_can_switch_the_record_off,a_missed_day_and_a_lost_right,the_timer_searches_once_a_day,the_record_is_busy_silent_or_broken,a_failed_day_is_tried_again,it_can_be_stopped_and_keeps_what_was_read,everything_and_one_kind,nothing_starts_without_a_yes_and_a_right,the_line_to_the_record_goes_nowhere_else]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);chosen=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in chosen] if chosen else ALL[part-1::parts]
    for t in todo:
        a=None;began=time.time()
        try:
            if t is the_line_to_the_record_goes_nowhere_else: t(None)
            else:
                with App(run=('qa/fakeweb.py',)) as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log and 'WALL stopped' not in log,log[-1500:]
            print('PASS ',t.__name__.replace('_',' '),f'{time.time()-began:.0f} s')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-1500:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:900],'line',lines,log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
