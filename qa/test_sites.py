"""Tests the full picture of a website on a pretend internet: status, red flags, payments, the officer's answer, the settings file,
timed looks with alerts, linked sites and the website table.
Run: python qa/test_sites.py [--part 1/3] [name of one check]"""
import csv,hashlib,io,json,sqlite3,subprocess,sys,tempfile,time,zipfile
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
def a_page_on_a_big_service_stands_alone(a):
    """Linktree is real. The page about a bank on it is not, and it has nothing to do with the chess club next door."""
    from urllib.parse import quote
    bad,good,chat='linktr.ee/sbi-kyc-update','linktr.ee/erode-chess-club','sharechat.com/profile/fast99';at=lambda h:quote(h,safe='')
    a.use('dig').post(K+'weights',{'weights':{'port':0,'nolock':0}});a.use('officer') # the pretend internet has no https
    j=check(a,'http://linktr.ee:8080/sbi-kyc-update')['capture'];assert j['host']==bad and j['judged']['verdict']=='stop' and {'free','borrowed'}<={s['id'] for s in j['judged']['signs']},j['judged']
    k=check(a,'http://linktr.ee:8080/erode-chess-club')['capture'];assert k['host']==good and k['judged']['verdict'] not in('real','stop'),k['judged']
    i=check(a,'http://sharechat.com:8080/profile/fast99')['capture'];assert i['host']==chat and i['judged']['verdict']=='unknown' and 'sign in' in i['judged']['text'],i['judged']
    p=site(a,at(bad));c=site(a,at(good));assert p['host']==bad and p['status']['id']=='new' and p['type']['id'] not in('','genuine') and {'asks-secret','lookalike'}<=flags(p) and p['payment']['upi'][0]['id']=='kyc.help@ybl',(p['status'],flags(p))
    assert {'new-domain','bad-host','hidden-owner','bad-certificate'}<=flags(p,'na') and not p['links'] and not c['links'] and c['percent']<p['percent'] and len(a.get(K+'sites').json()['sites'])==3,(p['links'],c['percent'],p['percent'])
    rows=b'id,district,language,story\nG-1,Salem,English,The bank page https://linktr.ee/sbi-kyc-update took my card\nG-2,Erode,English,Same page linktr.ee/sbi-kyc-update for my aunt\nG-3,Theni,English,Found https://linktr.ee/erode-chess-club and https://sharechat.com/profile/fast99/ there\n'
    b=a.upload(K+'batches','g.csv',rows).json();assert [set(c['complaints']) for c in b['campaigns']]==[{'G-1','G-2'}] and b['campaigns'][0]['lead']==bad,b['campaigns']
    p=site(a,at(bad));assert [x['id'] for x in p['complaints']]==['G-1','G-2'] and p['status']['id']=='reported' and [x['id'] for x in site(a,at(chat))['complaints']]==['G-3'] and [x['id'] for x in site(a,at(good))['complaints']]==['G-3']
    r=answer(a,at(bad),'accepted',remarks='Copies a bank');assert r.status==200 and r.json()['checked']=='Confirmed',r.body
    ask=lambda url,id='G-1':{x['id']:x for x in a.post(K+'drafts/check',{'batchId':b['batchId'],'id':id,'url':url}).json()['items']}
    flag(a,b,'G-1');n=ask('http://linktr.ee:8080/sbi-kyc-update');assert n['innocent']['status']==n['complaint']['status']==n['kind']['status']==n['fresh']['status']=='pass' and 'rest of Linktree' in n['innocent']['reason'],n
    n=ask('http://linktr.ee:8080/erode-chess-club');assert n['complaint']['status']=='block';n=ask('https://linktr.ee/');assert n['innocent']['status']=='block',n
    r=a.post(K+f'sites/{at(bad)}/watch',{'url':'http://linktr.ee:8080/sbi-kyc-update','every':60,'days':1,'yes':True});assert r.status==200 and r.json()['watch']['state']=='on',r.body;assert a.post(K+f'sites/{at(bad)}/watch',{'url':'http://linktr.ee:8080/erode-chess-club','every':60,'days':1,'yes':True}).status==422 and a.post(K+f'sites/{at(bad)}/unwatch').status==200
    x=a.get(K+'sites.csv');row=next(r for r in csv.DictReader(io.StringIO(x.body[3:].decode())) if 'sbi-kyc' in r['URL']);assert row['Domain']=='linktr.ee' and row['Complaint ID']=='G-1, G-2',row
    assert [z['host'] for z in a.get(K+'lab/captures?host='+at(chat)).json()]==[chat] and {h for _,h in web(a)}=={'linktr.ee','sharechat.com'}
def every_website_fits_in_one_table(a):
    demo(a);check(a,'https://neithal-lnvest.example',yes=False);check(a,'https://thamirai-store.example',yes=False);answer(a,'thamirai-store.example','changed',type='shop',remarks='=HYPERLINK("http://x")')
    r=a.get(K+'sites.csv');assert r.status==200;rows=list(csv.reader(io.StringIO(r.body[3:].decode())));n=len(a.get(K+'sites').json()['sites']);assert len(rows)==n+1 and all(len(x)==len(rows[0])==59 for x in rows),(len(rows),n,len(rows[0]));row=dict(zip(rows[0],next(x for x in rows if x[3]=='neithal-lnvest.example')))
    assert 'TN-' in row['Complaint ID'] and row['Website type (suggested)'].startswith('Fake investment') and row['Human verification']=='Pending' and row['Evidence available']=='Yes' and len(row['Fingerprint of the picture'])==64 and row['Risk level'] in('High','Critical') and row['Hosting company'] and row['Certificate'].startswith('Valid'),row
    assert not any(c[:1] in '=+-@' and c for x in rows for c in x);w=openpyxl.load_workbook(io.BytesIO(a.get(K+'sites.xlsx').body));assert w.sheetnames==['Websites','About'] and w['Websites'].max_row==n+1 and all(c.data_type!='f' for x in w['Websites'] for c in x);one=a.get(K+'sites.csv?host=thamirai-store.example').body.decode();assert one.count('thamirai-store.example')>1 and 'neithal' not in one.split('\n',1)[1].split('thamirai')[0]
def failed_visits_say_why(a):
    j=check(a,'https://quickprofit-desk.example',yes=False);p=site(a,'quickprofit-desk.example');assert {v['id'] for v in p['outcome'].values()}=={'captcha'} and p['unknown']>25 and p['level']!='low';check(a,'https://old-offer.example',yes=False);p=site(a,'old-offer.example');assert p['outcome']['phone']['id']=='expired' and p['level']=='unknown' and p['action']['id']=='Monitor'
    for u,want in (('http://nobody-has-this.in:8080/','dns'),('http://broken.in:8080/','gone'),('http://gives-a-file.in:8080/','file')): c=check(a,u)['capture'];q=site(a,c['host']);assert q['outcome']['phone']['id']==want and q['level']!='low',(u,q['outcome'],q['level'])
def every_way_a_visit_can_fail_has_its_name(a):
    # The ten in the brief, from the browser to the profile and the table. None of them may look like a clean site.
    from qa.fakeweb import CLOSED
    WANT={'robot-check.in':'captcha','members-area.in':'login','quiet-profile.in':'private','shut-account.in':'suspended','keep-out.in':'denied','not-here.in':'geo','slow-answer.in':'timeout','for-sale.in':'expired','nobody-has-this.in':'dns','broken.in':'gone'};assert set(CLOSED)<=set(WANT) and len(set(WANT.values()))==10
    for h,want in WANT.items():
        c=check(a,f'http://{h}:8080/')['capture'];p=site(a,h);o=p['outcome']['phone'];assert o['id']==want and o['label'] and p['level'] not in('low',) and p['type']['id'] in('','suspicious') and p['payment']['percent'] is None,(h,o,p['level'],p['type']);v=c['views']['phone'];assert want in('dns',) or len(v.get('sha256','x'*64))==64,h
    rows={r['Domain']:r['Visit result'] for r in csv.DictReader(io.StringIO(a.get(K+'sites.csv').body.decode('utf-8-sig')))};assert len({rows[h] for h in WANT})==10,rows
def pages(body): return zipfile.ZipFile(io.BytesIO(body))
def evidence_is_kept_beside_a_site_and_a_complaint(a):
    h='neithal-lnvest.example';b=demo(a);r=next(r for r in b['rows'] if h in r['sites']);png=b'\x89PNG\r\n\x1a\nnot a real picture'
    put=lambda data=png,name='poster.png',**k: a.upload(K+'proofs',name,data,**{'scope':'site','id':h,'note':'Photo of the poster',**k})
    check(a,f'https://{h}/',yes=False);x=put();assert x.status==200 and x.json()[0]['sha256']==hashlib.sha256(png).hexdigest() and x.json()[0]['kind']=='Picture' and x.json()[0]['by']=='Officer A (practice)',x.body
    assert put().json()['code']=='same' and put(b'MZ',name='tool.exe').status==422 and put(b'PK',name='scam.apk').json()['code']=='cannot-keep' and put(b'').status==422 and put(b'x',name='a.txt',note='').status==422 and put(b'x'*5_300_000,name='b.txt').status==413 and put(id='nobody.example').status==404
    odd=put(b'words',name='..\\..\\=cmd x.txt',note='A strange file name').json()[-1];assert '..' not in odd['name'].split('.txt')[0] and '"' not in odd['name'] and (a.data/'evidence'/odd['sha256']).read_bytes()==b'words',odd
    c=a.upload(K+'proofs','statement.pdf',b'%PDF-1.4 invented',scope='case',id=r['id'],batchId=b['batchId'],note='Bank slip',reference='GD 14/2026');assert c.status==200 and a.get(K+f'cases/{r["id"]}/evidence?batchId={b["batchId"]}').json()['proofs'][0]['reference']=='GD 14/2026'
    only=a.request('POST',K+'proofs',b'scope=site&id='+h.encode()+b'&note=Kept+in+the+store&reference=Muddemal+7',{'Content-Type':'application/x-www-form-urlencoded'});assert only.status==200 and 'sha256' not in only.json()[-1],only.body
    got=a.get(K+f'proofs/{x.json()[0]["id"]}/file');assert got.body==png and got.headers['Content-Type']=='application/octet-stream' and got.headers['Content-Disposition'].startswith('attachment') and got.headers['X-Content-Type-Options']=='nosniff'
    # Everything about the site in one file, with a fingerprint for each part.
    z=a.get(K+f'sites/{h}/pack.zip');assert z.status==200,z.body;z=pages(z.body);n=z.namelist();listed=json.loads(z.read('added-evidence.json'));assert {'website.json','website.csv','changes.csv','red-flag-settings.yaml','history.json','fingerprints.txt','READ-ME.txt'}<=set(n) and any(x.endswith('phone.png') for x in n) and any(x.endswith('page-source.html.gz') for x in n)
    assert len(listed)==4 and {p['about'] for p in listed}=={h,r['id']} and all(p['file'] in n for p in listed if p.get('sha256')) and all(hashlib.sha256(z.read(f)).hexdigest()+'  '+f in z.read('fingerprints.txt').decode() for f in n if f!='fingerprints.txt')
    steps=json.loads(z.read('history.json'))['steps'];assert {'site check','evidence added'}<={e['kind'] for e in steps};z=pages(a.get(K+f'cases/{r["id"]}/pack.zip?batchId={b["batchId"]}').body);assert any('statement.pdf' in f for f in z.namelist())
    # Withdrawn, never deleted. A changed file is not passed off as evidence.
    id=x.json()[0]['id'];assert a.post(K+f'proofs/{id}/withdraw',{'reason':''}).status==422;w=a.post(K+f'proofs/{id}/withdraw',{'reason':'Wrong poster'}).json()[0];assert w['withdrawn']['reason']=='Wrong poster' and (a.data/'evidence'/w['sha256']).exists() and a.post(K+f'proofs/{id}/withdraw',{'reason':'Again'}).status==409 and put().status==200
    (a.data/'evidence'/odd['sha256']).write_bytes(b'other words');assert a.get(K+f'proofs/{odd["id"]}/file').status==409;z=pages(a.get(K+f'sites/{h}/pack.zip').body);bad=next(p for p in json.loads(z.read('added-evidence.json')) if p['id']==odd['id']);assert 'changed outside' in bad['problem'] and not any(odd['id'] in f for f in z.namelist())
    t=list(csv.DictReader(io.StringIO(a.get(K+'sites.csv?host='+h).body.decode('utf-8-sig'))))[0];assert 'poster.png' in t['Evidence added by officers'] and t['Register status']=='active' and t['Red-flag settings used'].startswith('KAVAL')
    a.use('auditor');assert put().status==403 and a.post(K+f'proofs/{id}/withdraw',{'reason':'No no'}).status==403;a.use('');assert a.get(K+f'proofs/{id}/file').status==401
def a_wrong_link_is_taken_out_and_put_back(a):
    for h in ('neithal-lnvest.example','marudham-bank-kyc.example','kurinji-j0bs.example'): check(a,'https://'+h,yes=False)
    x,y='kurinji-j0bs.example','neithal-lnvest.example';say=lambda what,a_,b='',batch='',reason='One printer made both',to='wrong': a.post(K+'links/'+to,{'what':what,'a':a_,'b':b,'batchId':batch,'reason':reason})
    assert y in [l['host'] for l in site(a,x)['links']] and say('site',x,y,reason=' ').status==422 and say('site',x,'theni-coffee.example').status==404
    p=say('site',y,x).json();assert p['cut'][0]['host']==x and p['cut'][0]['reason']=='One printer made both' and x not in [l['host'] for l in p['links']] and y not in [l['host'] for l in site(a,x)['links']]
    assert say('site',x,y,to='restore').status==200 and y in [l['host'] for l in site(a,x)['links']] and say('site',x,y,to='restore').status==404
    b=demo(a);id=b['batchId'];g=b['campaigns'][0];n=len(g['complaints']);one=g['complaints'][0];q=say('out',one,batch=id).json();assert not any(one in c['complaints'] for c in q['campaigns']) and q['cuts'][0]['a']==one and len(max(q['campaigns'],key=lambda c:len(c['complaints']))['complaints'])>=n-2
    assert a.get(K+'batches/'+id).json()['cuts'] and say('out',one,batch=id,to='restore').json()['cuts']==[] and a.get(K+'batches/'+id).json()['campaigns'][0]['complaints']==g['complaints']
    k=g['keys'][0];key=k['type']+'|'+k['value'];q=say('clue',key,batch=id).json();assert not any(k['value']==z['value'] for c in q['campaigns'] for z in c['keys']) and any(z['kind']=='officer' and k['value'] in z['reason'] for z in q['notJoined']);assert say('clue',key,batch=id).status==404;say('clue',key,batch=id,to='restore')
    # A clue that is known to be fine joins nobody, in this set and in every later one.
    if k['type'] in('payment','phone','site','telegram'):
        assert a.post(K+'known',{'batchId':id,'kind':k['type'],'value':k['value'],'state':'genuine','reason':'The temple office'}).status==200;q=a.get(K+'batches/'+id).json();assert q['cuts'][0]['known'] and not any(k['value']==z['value'] for c in q['campaigns'] for z in c['keys'])
    a.use('auditor');assert say('out',one,batch=id).status==403;h=a.use('dig').get(K+'history').json();assert h['check']['ok'] and {'link taken out','link put back'}<={e['kind'] for e in h['events']}
def changes_are_saved_as_a_table(a):
    h='vaigai-gold.example';check(a,f'https://{h}/',yes=False);assert len(list(csv.reader(io.StringIO(a.get(K+'changes.csv').body.decode('utf-8-sig')))))==1;check(a,f'https://{h}/',yes=False)
    r=a.get(K+'changes.csv');rows=list(csv.DictReader(io.StringIO(r.body.decode('utf-8-sig'))));assert r.status==200 and len(rows)>=2 and {'Payment ID','Hosting company'}<={x['What changed'] for x in rows} and all(x['Website']==h and x['Kind of look']=='By hand' and x['Before'] and x['After'] for x in rows),rows
    w=openpyxl.load_workbook(io.BytesIO(a.get(K+'changes.xlsx?host='+h).body));assert w.sheetnames==['Changes','About'] and w['Changes'].max_row==len(rows)+1
    # The settings behind a percentage have a number, a day and a fingerprint.
    s=site(a,h)['settings'];assert s['version']==1 and len(s['print'])==12;t=a.use('dig').get(K+'risk').json();n=t['settings']['weights'];assert a.post(K+'risk',{'settings':{'weights':{**n,'new-domain':1}}}).status==200;q=site(a,h)['settings'];assert q['version']==2 and q['print']!=s['print'] and q['at'];a.use('officer');assert answer(a,h,'accepted').json()['review']['saw']['settings']['version']==2
    t=list(csv.DictReader(io.StringIO(a.get(K+'sites.csv').body.decode('utf-8-sig'))))[0];assert t['Red-flag settings used'].startswith('Version 2, ')
    a.use('');assert a.get(K+'changes.csv').status==401
def a_payment_code_is_evidence_of_its_own(a):
    check(a,'https://thamirai-store.example',yes=False);p=site(a,'thamirai-store.example');c=p['payment']['codes'][0];assert len(c['shot'])==64
    pic=a.get(K+f'lab/shots/{c["shot"]}.png');assert pic.status==200 and hashlib.sha256(pic.body).hexdigest()==c['shot']
    from PIL import Image;im=Image.open(io.BytesIO(pic.body));assert abs(im.width-im.height)<20 and im.width>60;assert any('qr-code-1.png' in n for n in pages(a.get(K+f'sites/{p["host"]}/pack.zip').body).namelist())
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
ALL=[evidence_is_kept_beside_a_site_and_a_complaint,a_wrong_link_is_taken_out_and_put_back,changes_are_saved_as_a_table,a_payment_code_is_evidence_of_its_own,picture_codes_are_read_exactly,a_page_on_a_big_service_stands_alone,the_whole_picture_of_one_site,lists_and_complaints_change_the_status,an_officer_has_the_last_word,a_watched_site_warns_when_it_changes,a_real_site_is_watched_only_after_a_yes,one_silence_is_not_an_alarm,the_settings_are_the_offices_own,every_website_fits_in_one_table,every_way_a_visit_can_fail_has_its_name,failed_visits_say_why,an_older_data_file_is_upgraded]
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
