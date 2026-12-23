"""Tests the full picture of a website on a pretend internet: status, red flags, payments, the officer's answer, the settings file,
timed looks with alerts, linked sites and the website table.
Run: python qa/test_sites.py [--part 1/3] [name of one check]"""
import csv,io,json,sqlite3,subprocess,sys,tempfile,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
import openpyxl
from qa.client import App,ROOT
from qa.test_checks import check,web
from qa.test_service import demo,draft,flag
K='/api/v1/'
def site(a,h): r=a.get(K+'sites/'+h);assert r.status==200,(h,r.body);return r.json()
def flags(p,state='yes'): return {f['id'] for f in p['flags'] if f['state']==state}
def give(a,id,name=None): p=ROOT/f'qa/sources/{id}.csv';r=a.upload(K+f'sources/{id}/file',p.name,p.read_bytes());assert r.status==201,r.body;return r.json()
def answer(a,h,answer,v=0,**k): return a.post(K+f'sites/{h}/review',{'answer':answer,'expectedVersion':v,**k})
def hurry(a,h):
    """Turns the clock: the next timed look is due now."""
    c=sqlite3.connect(a.data/'kaval.db',timeout=20);n=c.execute('UPDATE watches SET next=0 WHERE host=?',(h,)).rowcount;c.commit();c.close();assert n==1
def until(want,most=60):
    t=time.time()
    while not (got:=want()):
        assert time.time()-t<most,'it did not happen in time';time.sleep(.3)
    return got

def the_whole_picture_of_one_site(a):
    for h in ('neithal-lnvest.example','marudham-bank-kyc.example','theni-coffee.example','marudham-bank.example'): check(a,'https://'+h,yes=False)
    p=site(a,'neithal-lnvest.example');assert p['level'] in('high','critical') and p['type']['id']=='investment' and {'two-faces','lookalike','fake-identity','odd-method','new-domain','asks-secret'}<=flags(p),flags(p)
    yes=[f for f in p['flags'] if f['state']=='yes'];used=[f for f in p['flags'] if f['state'] in('yes','no')];assert p['count']==len(yes) and p['checks']==len(used) and p['points']==sum(f['weight'] for f in yes) and p['most']==sum(f['weight'] for f in used) and p['percent']==round(100*p['points']/p['most']) and p['unknown']==len(flags(p,'unknown'))
    assert 'not a measure of guilt' in p['note'] and all(f['reason'] for f in p['flags']) and len(p['flags'])==len({f['id'] for f in p['flags']})==45
    d=p['about'];assert all(d[k] for k in('registrar','expires','ns','ips','asn','hosting','abuse','hostAbuse')) and d['cert']['sha256'] and p['payment']['upi'][0]['id']=='neithal.pay1@ybl' and p['payment']['gateway']=='None used' and p['payment']['beneficiary']=='Not visible'
    good=site(a,'marudham-bank.example');assert good['type']['id']=='genuine' and good['level']=='low' and good['status']['id']=='genuine' and good['action']['id']=='Other',good['status'];shop=site(a,'theni-coffee.example');assert shop['level']=='low' and shop['type']['id']=='' and shop['count']==0 and shop['status']['id']=='new' and 'not proof' in shop['type']['why'][0]
    k=site(a,'marudham-bank-kyc.example');assert k['payment']['gateway']=='Not identified' and k['payment']['unauthorised']=='Requires verification' and {'asks-secret','fake-login','odd-gateway'}<=flags(k) and [l['host'] for l in k['links']]==['neithal-lnvest.example']
    a.use('');assert a.get(K+'sites').status==401 and a.get(K+'sites/theni-coffee.example').status==401;a.use('officer');assert a.get(K+'sites/nobody.example').status==404
def lists_and_complaints_change_the_status(a):
    check(a,'https://neithal-lnvest.example',yes=False);check(a,'https://mullai-sarees.example',yes=False);check(a,'https://marudham-bank.example',yes=False);p=site(a,'neithal-lnvest.example');before=p['blacklist']
    demo(a);p=site(a,'neithal-lnvest.example');assert len(p['complaints'])>5 and p['status']['id']=='reported' and {'complaints','repeat-ids'}<=flags(p) and p['fraud']['label'] and any(x['complaints']>1 for x in p['repeats']),(p['status'],p['repeats'])
    all_=a.get(K+'sites').json()['sites'];waiting=[s for s in all_ if not s['opened']];assert waiting and all(s['level'] in('unknown','medium','high') and s['action']['id']=='Verify' for s in waiting if s['status']['id']!='genuine'),[(s['host'],s['level'],s['action']) for s in waiting]
    f=give(a,'blacklist');assert f['records']==3;b=site(a,'marudham-bank-kyc.example');assert b['blacklist']['id']=='confirmed' and b['blacklist']['reason'] and b['blacklist']['on']=='2026-12-18' and b['blacklist']['trust'].startswith('High') and b['status']['id']=='blacklisted',b['blacklist']
    give(a,'sites');m=site(a,'marudham-bank.example');assert m['status']['id']=='clash' and 'Disagreements' in m['status']['why'] and m['action']['id']=='Verify';s=site(a,'mullai-sarees.example');assert s['status']['id']=='clash' and s['level']=='high',s['status']
    assert site(a,'marudham-bank-kyc.example')['status']['also'][0]['id'] in('actioned','reported');assert before['id'] in('unknown','reported')
def an_officer_has_the_last_word(a):
    h='mullai-sarees.example';check(a,'https://'+h,yes=False);p=site(a,h);assert p['checked']=='Pending' and p['action']['id']=='Verify' and p['type']['id']=='shop'
    assert answer(a,h,'changed',type='nothing',remarks='why').status==422 and answer(a,h,'changed',type='payment').status==422 and answer(a,h,'rejected').status==422 and answer(a,h,'accepted',flags={'ai-message':'confirmed'}).status==422 and answer(a,'nobody.example','accepted').status==404
    a.use('auditor');assert answer(a,h,'accepted').status==403;a.use('officer')
    r=answer(a,h,'accepted',payment='Confirmed',flags={'two-faces':'confirmed','unreal-offer':'rejected'});assert r.status==200,r.body;q=r.json();assert q['checked']=='Confirmed' and q['action']['id']=='Notice' and q['saidType']['id']=='shop' and q['payment']['checked']=='Confirmed' and q['percent']<p['percent'] and q['review']['capture']==p['id'] and q['review']['saw']['percent']==p['percent']
    assert answer(a,h,'benign',remarks='A mistake').status==409;q=answer(a,h,'changed',1,type='payment',remarks='The shop is only a front.').json();assert q['saidType']['label']=='Fraudulent payment website' and q['type']['id']=='shop' and q['review']['by']=='Officer A (practice)'
    q=answer(a,h,'examine',2,remarks='Ask the bank first').json();assert q['checked']=='Needs further examination' and q['action']['id']=='Verify';q=answer(a,h,'benign',3,remarks='The owner showed papers').json();assert q['checked']=='Rejected' and q['status']['id']=='genuine' and q['action']['id']=='Other'
    e=[x for x in a.use('dig').get(K+'history').json()['events'] if x['kind']=='website reviewed'];assert len(e)==4 and a.get(K+'history').json()['check']['ok']
def the_settings_are_the_offices_own(a):
    check(a,'https://theni-coffee.example',yes=False);check(a,'https://thamirai-store.example',yes=False);r=a.get(K+'risk').json();assert len(r['checks'])==45 and r['wrong']==[] and (a.data/'risk.yaml').exists() and r['levels']['low']=='Low'
    before=site(a,'thamirai-store.example');assert before['payment']['gatewayDomain']=='fastcheckout-pg.example' and before['payment']['unauthorised']=='Requires verification' and {'qr-unnamed','odd-gateway','personal-account','third-party','unreal-offer'}<=flags(before) and before['payment']['codes'][0]['id']=='9000005502@ybl',flags(before)
    s=r['settings'];new={**s,'weights':{**s['weights'],'new-domain':0},'barred':[{'name':'Fast Checkout','hosts':['fastcheckout-pg.example']}],'flags':[{'name':'Photo of the payment','weight':3,'words':['send the picture of the payment']}],'types':[{'name':'Fake festival sale','words':['mixer grinder','festival offer']}]}
    assert a.post(K+'risk',{'settings':new}).status==403;a.use('dig');r=a.post(K+'risk',{'settings':new});assert r.status==200,r.body;p=site(a,'thamirai-store.example');assert p['payment']['unauthorised']=='Yes' and {'unapproved-gateway','own-photo-of-the-payment'}<=flags(p) and 'new-domain' not in {f['id'] for f in p['flags']} and any(t['label']=='Fake festival sale' for t in p['choices']),flags(p)
    for bad in ('two-faces: 9','medium: 400','flag: x | 3 | a','nonsense','gateway: Name | not a site'): r=a.post(K+'risk',{'text':bad});assert r.status==422,(bad,r.body)
    f=a.data/'risk.yaml';f.write_text(f.read_text(encoding='utf8').replace('two-faces:           3','two-faces:           7'),encoding='utf8');x=a.get(K+'risk').json();assert x['settings']['weights']['two-faces']==3 and len(x['wrong'])==1
    f.write_text(f.read_text(encoding='utf8').replace('gift-card:           3','gift-card:           1'),encoding='utf8');assert a.get(K+'risk').json()['settings']['weights']['gift-card']==1;e=[x['data'] for x in a.get(K+'history').json()['events'] if x['kind']=='red flags changed'];assert any('outside' in x.get('where','') for x in e) and any('company not approved added: Fast Checkout' in x['changes'] for x in e),e
def a_watched_site_warns_when_it_changes(a):
    h='vaigai-gold.example';u=f'https://{h}/';assert a.post(K+f'sites/{h}/watch',{'url':u,'every':1,'days':1}).status==404;check(a,u,yes=False);first=site(a,h);assert first['payment']['wallets'] and 'crypto' in json.dumps(first['payment']['modes']) and 'crypto-only' not in flags(first)
    assert a.post(K+f'sites/{h}/watch',{'url':'https://theni-coffee.example/','every':1,'days':1}).status==422 and a.post(K+f'sites/{h}/watch',{'url':u,'every':1,'days':99}).status==422
    r=a.post(K+f'sites/{h}/watch',{'url':u,'every':1,'days':2});assert r.status==200 and r.json()['watch']['state']=='on' and 'watching' in [r.json()['status']['id'],*[s['id'] for s in r.json()['status']['also']]];hurry(a,h)
    got=until(lambda:a.get(K+'sites').json()['alerts']);assert len(got)==1 and got[0]['host']==h and {'payment','hosting'}<={c['id'] for c in got[0]['changes']} and not got[0]['seen'],got
    p=site(a,h);assert {'ids-change','moving'}<=flags(p) and p['history'][0]['timed'] and len(p['looks'])==2 and p['watch']['looks']==1 and p['watch']['in']>30;hurry(a,h);until(lambda:site(a,h)['watch']['looks']==2);assert len(a.get(K+'sites').json()['alerts'])==1,'the same change must not warn twice'
    assert a.post(K+f'alerts/{got[0]["id"]}/seen').status==200 and a.get(K+'sites').json()['alerts'][0]['seen']=='Officer A (practice)' and a.post(K+'alerts/none/seen').status==404
    q=a.post(K+f'sites/{h}/unwatch').json();assert q['watch']['state']=='off' and a.post(K+f'sites/{h}/unwatch').status==404;looks=len(q['looks']);time.sleep(4);assert len(site(a,h)['looks'])==looks
    ev=a.use('dig').get(K+'history').json();assert ev['check']['ok'] and {'watch started','watch stopped','website changed','alert read'}<={e['kind'] for e in ev['events']} and any(e['data'].get('timed') and e['data']['by'].startswith('Timed look for') for e in ev['events'] if e['kind']=='site check')
def a_real_site_is_watched_only_after_a_yes(a):
    u='http://young-shop.in:8080/';h='young-shop.in';check(a,u);w=lambda **k:a.post(K+f'sites/{h}/watch',{'url':u,'every':60,'days':3,**k});assert w().json()['code']=='needs-yes' and w(yes=True,every=5).status==422;n=len(web(a));time.sleep(3);assert len(web(a))==n
    p=site(a,h);assert p['about']['hosting']=='Pretend Hosting' and p['about']['registrar'] and p['watch'] is None and {'new-domain','hidden-owner'}<=flags(p);assert w(yes=True).status==200;time.sleep(4);assert len(web(a))==n,'it must wait for the agreed hour'
    hurry(a,h);until(lambda:site(a,h)['watch']['looks']==1);assert len(web(a))>n and not a.get(K+'sites').json()['alerts'];hurry(a,h);until(lambda:site(a,h)['watch']['looks']==2);got=a.get(K+'sites').json()['alerts'];assert [c['id'] for c in got[0]['changes']]==['hosting'] and got[0]['changes'][0]['to']=='Moved Hosting',got
    # When the person who agreed leaves, or the days are over, it stops by itself.
    a.use('admin');id=a.id('officer');assert a.post(K+f'people/{id}',{'active':False}).status==200;hurry(a,h);until(lambda:site(a,h)['watch']['state']=='off');assert 'can no longer' in site(a,h)['watch']['why'];n=len(web(a));time.sleep(3);assert len(web(a))==n
def one_silence_is_not_an_alarm(a):
    u='http://ramu-stores.in:8080/';h='ramu-stores.in';check(a,u);assert a.post(K+f'sites/{h}/watch',{'url':u,'every':60,'days':3,'yes':True}).status==200
    a.post('/ui/pretend-web/quiet',{'host':h});hurry(a,h);until(lambda:site(a,h)['watch']['looks']==1);p=site(a,h);assert not p['live'] and 'once more' in p['watch']['note'] and p['watch']['in']<=300 and not a.get(K+'sites').json()['alerts']
    hurry(a,h);until(lambda:site(a,h)['watch']['looks']==2);got=a.get(K+'sites').json()['alerts'];assert got[0]['changes'][0]['label']=='The site stopped answering' and site(a,h)['watch']['in']>3000,got
    a.post('/ui/pretend-web/quiet',{'host':''});hurry(a,h);until(lambda:site(a,h)['watch']['looks']==3);assert a.get(K+'sites').json()['alerts'][0]['changes'][0]['label']=='The site is back'
def every_website_fits_in_one_table(a):
    demo(a);check(a,'https://neithal-lnvest.example',yes=False);check(a,'https://thamirai-store.example',yes=False);answer(a,'thamirai-store.example','changed',type='shop',remarks='=HYPERLINK("http://x")')
    r=a.get(K+'sites.csv');assert r.status==200;rows=list(csv.reader(io.StringIO(r.body[3:].decode())));n=len(a.get(K+'sites').json()['sites']);assert len(rows)==n+1 and all(len(x)==len(rows[0])==54 for x in rows),(len(rows),n,len(rows[0]));row=dict(zip(rows[0],next(x for x in rows if x[3]=='neithal-lnvest.example')))
    assert 'TN-' in row['Complaint ID'] and row['Website type (suggested)'].startswith('Fake investment') and row['Human verification']=='Pending' and row['Evidence available']=='Yes' and len(row['Fingerprint of the picture'])==64 and row['Risk level'] in('High','Critical') and row['Hosting company'] and row['Certificate'].startswith('Valid'),row
    assert not any(c[:1] in '=+-@' and c for x in rows for c in x);w=openpyxl.load_workbook(io.BytesIO(a.get(K+'sites.xlsx').body));assert w.sheetnames==['Websites','About'] and w['Websites'].max_row==n+1 and all(c.data_type!='f' for x in w['Websites'] for c in x);one=a.get(K+'sites.csv?host=thamirai-store.example').body.decode();assert one.count('thamirai-store.example')>1 and 'neithal' not in one.split('\n',1)[1].split('thamirai')[0]
def failed_visits_say_why(a):
    j=check(a,'https://quickprofit-desk.example',yes=False);p=site(a,'quickprofit-desk.example');assert {v['id'] for v in p['outcome'].values()}=={'captcha'} and p['unknown']>25 and p['level']!='low';check(a,'https://old-offer.example',yes=False);p=site(a,'old-offer.example');assert p['outcome']['phone']['id']=='expired' and p['level']=='unknown' and p['action']['id']=='Monitor'
    for u,want in (('http://nobody-has-this.in:8080/','dns'),('http://broken.in:8080/','gone'),('http://gives-a-file.in:8080/','file')): c=check(a,u)['capture'];q=site(a,c['host']);assert q['outcome']['phone']['id']==want and q['level']!='low',(u,q['outcome'],q['level'])
def an_older_data_file_is_upgraded(_):
    d=Path(tempfile.mkdtemp());old=d/'old.py';old.write_bytes(subprocess.run(['git','show','demo-rc5:core/service/store.py'],cwd=ROOT,capture_output=True,check=True).stdout)
    import importlib.util as u;spec=u.spec_from_file_location('old_store3',old);m=u.module_from_spec(spec);spec.loader.exec_module(m);s=m.Store(d/'kaval.db');assert m.SCHEMA==3;view={'ok':True,'status':200,'title':'Old page','text':'Pay to old.shop@ybl today and win','hidden':[],'asks':[],'formsTo':[],'payments':['old.shop@ybl'],'phones':[],'finalUrl':'https://old.example/','marks':[],'linksTo':[],'apps':[]}
    c={'id':'V-old','url':'https://old.example/','host':'old.example','at':'2026-12-01T00:00:00Z','real':False,'views':{'phone':view,'scanner':view},'result':{'status':'same','title':'x','reasons':[],'flags':[]},'live':True,'address':{},'judged':{'verdict':'clear','title':'x','signs':[],'unknown':[]}};s.add_capture(c);s.close()
    with App(data=d) as a:
        p=site(a,'old.example');assert p['payment']['upi'][0]['id']=='old.shop@ybl' and p['about']=={} and 'new-domain' in flags(p,'unknown') and a.get(K+'history').json()['check']['ok'];kept=[p for p in d.glob('kaval.db.before-*')];assert len(kept)==1;c=sqlite3.connect(kept[0]);assert c.execute('PRAGMA user_version').fetchone()[0]==3;c.close()
def picture_codes_are_read_exactly(a):
    """Payment codes of every kind of size and damage, made here and read by core/qr.js."""
    import base64,io,segno;from PIL import Image,ImageDraw;from core.service import rules
    grey=lambda im:(lambda g:{'w':g.width,'h':g.height,'data':base64.b64encode(g.tobytes()).decode()})(im.convert('L'))
    def code(text,scale=4,border=4,**k): f=io.BytesIO();segno.make(text,micro=False,**k).save(f,kind='png',scale=scale,border=border);return Image.open(f).convert('RGB')
    pay='upi://pay?pa=thamirai.store@ybl&pn=Selvi%20Traders&am=999';jobs,want=[],[]
    for v in (1,2,6,7,14,21,32,40):
        for e in 'LMQH': t='pay@ybl' if v<3 else pay[:28 if v<7 else 60];jobs.append(grey(code(t,3,version=v,error=e,boost_error=False)));want.append(t)
    whole=code(pay,8,2,error='h');mid=whole.width//2;logo=whole.copy();ImageDraw.Draw(logo).rectangle((mid-30,mid-30,mid+30,mid+30),fill='#d11f4f')
    for im in (logo,whole.rotate(4,expand=True,fillcolor='white',resample=Image.BICUBIC),*(whole.resize((round(whole.width*s),)*2,Image.LANCZOS) for s in (.37,.61))): jobs.append(grey(im));want.append(pay)
    ring=Image.new('RGB',(200,200),'white');ImageDraw.Draw(ring).ellipse((20,20,180,180),fill='black');jobs+=[grey(ring),grey(Image.new('RGB',(1,1)))];want+=[None,None];assert rules.call('readCodes',jobs)==want
ALL=[picture_codes_are_read_exactly,the_whole_picture_of_one_site,lists_and_complaints_change_the_status,an_officer_has_the_last_word,a_watched_site_warns_when_it_changes,a_real_site_is_watched_only_after_a_yes,one_silence_is_not_an_alarm,the_settings_are_the_offices_own,every_website_fits_in_one_table,failed_visits_say_why,an_older_data_file_is_upgraded]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    for t in todo:
        a=None;began=time.time()
        try:
            if t is an_older_data_file_is_upgraded: t(None)
            else:
                with App(run=('qa/fakeweb.py',)) as a: t(a);log=(a.data/'server.log').read_text(encoding='utf8');assert 'Traceback' not in log and 'WALL stopped' not in log,log[-900:]
            print('PASS ',t.__name__.replace('_',' '),f'{time.time()-began:.0f} s')
        except Exception as x: failed+=1;lines=[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__];log=(a.data/'server.log').read_text(encoding='utf8')[-900:] if a else '';print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:1200],'line',lines,log)
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
