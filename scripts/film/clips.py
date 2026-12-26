"""Every filmed piece. clips.py name [name…]"""
import csv,io,json,re,sqlite3,sys,time,pathlib,openpyxl
sys.path.insert(0,str(pathlib.Path(__file__).parent));sys.path.insert(0,'.');sys.stdout.reconfigure(encoding='utf8')
from qa.client import App,go_to
from core.service.demo import fill,Desk
from playwright.sync_api import sync_playwright
from cam import Cam,Replay,PatrolReplay,freeze,get,W,H,K
def sign(pg,a,who='officer'): pg.goto(a.url);pg.wait_for_selector('.cards');pg.click(f'[data-as={who}]');pg.wait_for_selector('#view-home .hero');pg.wait_for_timeout(500)
def person(pg,who): pg.click('#me');pg.click(f'#meMenu [data-as={who}]');pg.wait_for_function('n=>me?.username===n&&$("door").hidden',arg=who);pg.wait_for_timeout(400)
def quiet(pg): pg.evaluate("()=>{const n=document.querySelector('#note');if(n)n.hidden=true}")
def there(pg): pg.evaluate("document.querySelectorAll('[data-in],[data-n]').forEach(x=>x.classList.add('seen'))")
def practice(a):
    """Two officers and yesterday's complaints. The scam of this film is not in them yet."""
    Desk(a.url).post('setup',{'mode':'practice'});send(a,'Complaints 27 December.xlsx',workbook(False))
NEITHAL=re.compile('neithal|90000 0110[12]')
def workbook(all):
    rows=list(csv.reader(open('qa/demo.csv',encoding='utf-8-sig')));w=openpyxl.Workbook();q=w.active;q.title='Complaints';rows[0]=['Acknowledgement No','District','Language','Complaint details','Suspect UPI ID','Suspect mobile','Contact role','Date']
    for r in rows[:1]+[r for r in rows[1:] if all or not NEITHAL.search(' '.join(r))]: q.append(r)
    f=io.BytesIO();w.save(f);return f.getvalue()
def send(a,name,data):
    a.use('officer');m=a.upload('/api/v1/preview',name,data).json()['sheets'][0]['mapping'];x=a.upload('/api/v1/batches',name,data,mapping=json.dumps(m));assert x.status==201,x.body[:300];print('  ',name,len(x.json()['rows']),'complaints')
def split(c): c.tag('split')
def patrol(pg,a,c):
    d=Desk(a.url,'officer');r=PatrolReplay(d,'trading',1000000,3.0);r.on(pg,c);sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('p1');c.at('Patrol',lead=.55,live=True);c.click('#rail .set[data-set=patrol] .head',.9,.5);c.cam([740,112,700,560],1.0,1.02);c.at('trading',lead=.5,live=True);c.click('.choice:has([value=trading])',.2,.45);c.at('one',lead=.5,live=True);c.click('.choice:has([value="1000000"])',.2,.5);c.done(.05,live=True)
    c.cam(None,.7);c.click('#beatForm .go',.1,.45);c.there('#beatBar');c.say('p2');n=0
    while not pg.locator('.targetlist').count() and n<900: c.live(1/30);n+=1
    c.scroll(0,.1);c.live(1.3);c.done(.3,live=True);split(c)
    c.say('p3');print('  top:',pg.locator('.target.open').inner_text()[:160].replace('\n',' | '));c.scroll(('.target.open',150),.8);b=c.rect('.target.open .reasons');b[3]=min(b[3],792-b[1]);c.at('every',lead=.35);c.cam([b[0]-10,b[1]-6,b[2]+20,b[3]],.8,1.04);c.mark(b,1.6);c.at('officer',lead=.4);c.cam(None,.6);c.scroll(('.target.open [data-beat-say=kept]',560),.7);c.click('.target.open [data-beat-say=kept]',.15,.4);c.there('#finds');c.live(.1);c.scroll(('#finds',300),.6);b=c.rect('#finds .findlist li');c.cam([b[0]-40,b[1]-300,1060,540],.8,1.0);c.done(.15);c.mark([b[0]-6,b[1]+2,980,b[3]-6],1.3);c.hold(1.4)
def file(pg,a,c):
    d=Desk(a.url,'officer');j=d.post('patrols/jobs',{'category':'trading','rows':1000000})
    while not j['done']: time.sleep(.3);j=get(d,'patrols/jobs/'+j['id'])
    x=get(d,'patrols/'+j['patrol']);t=x['targets'][0];k=d.post(f"patrols/{j['patrol']}/targets/{t['id']}",{'state':'kept','reason':'','expectedVersion':0});print('  kept',t['lead'],k['said']['number'])
    sign(pg,a);pg.wait_for_timeout(600);freeze(pg);c.x,c.y=760,330
    c.live(.3);c.say('c1');c.at('first',lead=.5,live=True);c.click('#openSets',.3,.5);c.cam([900,0,540,420],.7,1.0);c.move('#importer',.45);c.mark('#importer',1.0);c.done(.05)
    with pg.expect_file_chooser() as f: c.click('#importer',.05,.1)
    f.value.set_files({'name':'Complaints 28 December.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':workbook(True)});c.cam(None,.6);t0=time.time()
    while time.time()-t0<40 and not pg.locator('#mapping[open]').count() and not pg.locator('#stats:has-text("62")').count(): pg.wait_for_timeout(60);pg.clock.run_for(30)
    if pg.locator('#mapping[open]').count(): c.say('c3');c.live(.7);far=pg.evaluate("()=>{const m=document.querySelector('#mapping');return m.scrollHeight-m.clientHeight}")
    for k in range(1,17):
        if far>4: pg.evaluate('y=>document.querySelector("#mapping").scrollTo({top:y,behavior:"instant"})',far*(1-(1-k/16)**3));c.live(1/30)
    if pg.locator('#mapGo').count(): c.click('#mapGo',.1,.4)
    while time.time()-t0<60 and not pg.locator('#stats:has-text("62")').count(): pg.wait_for_timeout(60);pg.clock.run_for(30)
    c.live(1.5);quiet(pg);c.click('#rail .set[data-set=complaints] .head',.35,.45);c.scroll(0,.05);c.there('#queue [data-id="TN-041"]');c.click('#queue [data-id="TN-041"]',.25,.45);c.there('#caseFinds section');c.live(.2)
    c.say('c2');b=c.rect('#caseFinds');c.cam([b[0]-330,b[1]-150,b[2]+350,420],.9,1.0);c.at('Kaaval',lead=.1);c.mark('#caseFinds',3.0);c.at('found',lead=.2);c.move('#caseFinds [data-find]',.5);c.done(.1);c.click('#caseFinds [data-find]',.2,.2);c.there('#caseFinds .teal');c.live(.7);split(c)
    c.cam(None,.01);quiet(pg);c.live(.1);c.say('g1');c.click('#rail a[href="#groups"]',.9,.5);c.at('Seventeen',lead=.7,live=True);c.cam([310,190,1110,560],.9,1.0);c.move('.hub[data-key="0"]',.5);c.live(.7);c.done(.35);c.move('.hub[data-key="1"]',.5);c.live(.7)
def website(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://neithal-lnvest.example/login',to=4.2);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.2);c.say('w1');c.at('Paste',lead=.6);c.click('#labUrl',.1,.5,(.3,.5));c.type('https://neithal-lnvest.example/login',26);c.done(.1,live=True)
    c.say('w2');c.cam('#labRead',1.1,1.15);c.at('This');c.tag('letter');c.done(.75);c.tag('');c.cam(None,.6)
    c.click('#labAsk .go',.2,.45);c.say('w3');c.scroll(('#labResult',150),.7);c.done(.9,live=True);split(c);n=0
    while not pg.locator('#verdict').count() and n<400: c.live(1/30);n+=1
    c.scroll(('#verdict',150),.35);c.say('w4');c.cam('#verdict',.8,1.08);c.live(.9);c.done(.35)
    c.cam(None,.7);pg.wait_for_selector('#siteTop .milestone');c.scroll(('#siteTop .milestone',160),.8);c.say('w5');c.live(.5);c.cam('#siteTop .milestone',.9,1.04)
    c.at('Red',lead=.45);c.cam([330,300,760,330],.8,1.0);c.mark('.fence i.yes',1.6,'Raised a warning',3,3);c.at('percentage',lead=.6);c.cam([20,300,760,400],.9,1.0);c.mark('.stone',2.8);c.done(.35)
    c.cam(None,.7);c.scroll(('#whisper',200),1.1);c.say('w7');c.cam('#whisper',.9,1.02);c.at('telling',lead=.2);c.mark('#whisper q',2.6,kind='red');c.done(.9)
def bank(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://onlinesbi.sbi/',True,first=2.0);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.2);c.say('b1');c.click('#labUrl',.1,.4,(.3,.5));c.type('onlinesbi.sbi',14);c.click('#labAsk .go',.25,.4);c.scroll(('#labYes',150),.45);c.at('yes',lead=.55);c.move('#labGo',.45);c.mark('#labGo',.8);c.at('first');c.hold(.3);c.tag('fast');c.click('#labGo',.3,.05);n=0
    while not pg.locator('#verdict').count() and n<400: c.live(1/30);n+=1
    c.tag('');c.scroll(('#verdict',150),.4);c.say('b3');c.cam('#verdict',.8,1.08);c.done(.6,live=True)
def unknown(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labSites [data-site]');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://old-offer.example/',to=1.2);r.on(c);freeze(pg);c.x,c.y=900,560
    c.live(.15);c.click('#labSites [data-site="old-offer.example"]',.3,.55);c.scroll(('#labResult',150),.5);n=0
    while not pg.locator('#verdict').count() and n<200: c.live(1/30);n+=1
    c.say('b4');c.live(.7);c.cam('#verdict',.9,1.1);c.done(.5,live=True)
def money(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('y1');c.click('#rail .set[data-set=complaints] .head',.3,.45);c.click('#rail a[href="#money"]',.7,.45);c.at('five',2,lead=.2,live=True);c.mark('.bays .bay.open',2.2);c.done(.3)
    c.say('y2');c.at('officer',lead=.6);c.click('#moneyPlay',.1,.6);c.there('.bays .bay[aria-pressed=true]');c.live(1.5);c.done(.25,live=True);split(c)
    c.say('y3');c.scroll(('#account .trail',190),.8);b=c.rect('#account .trail');c.cam([b[0]-20,b[1]-60,b[2]+40,b[3]+90],.8,1.0);c.live(.3);c.move('.trail .plate',.4);c.at('second',lead=.5);c.move('.trail .end:not(.cash)',.45);c.live(.4);c.at('cash',lead=.4);c.move('.trail .end.cash',.4);c.live(.4);c.done(.7)
def cases(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('k1');c.click('#rail .set[data-set=cases] .head',.45,.5);c.click('[data-act=practice]',.2,.5);c.there('#caseStrip',1.0);c.live(1.5);c.done(.1,live=True)
    c.scroll(('#caseQuestion',190),.7);c.click('#caseQ',.05,.4);c.say('k2');c.type('Which calls were within 5 minutes of a payment?',26);c.click('#caseQuestion .go',.25,.4);c.done(.15);split(c)
    c.there('.said.new .facts-table');c.scroll(('.said.new',170),.6);c.say('k3');b=c.rect('.said.new');c.cam([b[0],b[1],b[2],430],.8,1.04);c.at('file',lead=.15);c.mark('.said.new .cite',1.3);c.at('Press',lead=.75);c.cam(None,.6);c.click('.said.new [data-line] >> nth=0',.1,.5);c.there('#caseBox .here');c.live(.25);b=c.rect('#caseBox');h=c.rect('#caseBox .here');c.cam(b,.8,1.12);c.mark([b[0]+16,h[1],b[2]-32,h[3]],1.9,pad=2);c.done(.9);c.cam(None,.5);c.click('#caseBox [data-act=shut]',.15,.4)
    c.scroll(('#caseQuestion',190),.45);c.say('k4');c.click('#caseQ',.05,.35);c.type('இரவில் யாருடன் பேசினார்?',20);c.click('#caseQuestion .go',.1,.35);c.there('.said.new [lang=ta]');c.live(.1);c.say('k5');c.scroll(('.said.new',330),.45);b=c.rect('.said.new');c.cam([b[0],b[1]-150,b[2],520],.8,1.04);c.done(.7)
def notice(pg,a,c):
    d=Desk(a.url,'officer');d.post('lab/visits',{'url':'https://neithal-lnvest.example/login'});sign(pg,a);go_to(pg,'complaints');pg.click('#queue [data-id="TN-041"]');pg.click('#review');pg.wait_for_timeout(400);pg.evaluate("openSite('neithal-lnvest.example')");pg.wait_for_selector('#pfForm');pg.wait_for_timeout(1500);there(pg);pg.evaluate("()=>{const y=document.querySelector('#jKind').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(500);freeze(pg);c.x,c.y=1000,640
    c.live(.2);c.say('n1');c.at('decides',lead=.5);c.click('#pfForm label:has([value=accepted])',.25,.5);c.scroll(('#pfForm .primary',560),.6);c.click('#pfForm .primary',.2,.45);c.there('#jKind .answer:has-text("I agree")');c.live(.35);c.click('#rail .set[data-set=notices] .head',.25,.55);c.there('#gates .lock');c.live(.3);c.click('#example',.2,.55);c.there('#gates .lock:has-text("12 of 12")');c.live(.4);c.mark('#gates .lock',1.5);c.done(.8);split(c)
    c.say('n5');c.click('#makeDraft',.2,.4);c.there('#view-notices .desk');c.live(.2);c.scroll(('#view-notices .desk .sign',430),.6);c.say('n3');b=c.rect('#view-notices .desk .sign');c.cam([b[0]-40,b[1]-380,1060,540],.6,1.0);c.mark([b[0]-6,b[1]+4,720,b[3]-6],1.7);c.done(.6);c.cam(None,.4)
    c.click('#view-notices .desk [data-play]',.25,.5);c.there('#view-notices .desk [data-answer=approve]',2);c.tag('dig');c.say('n6');c.live(.3);c.scroll(('#view-notices .desk .sign',330),.6);c.at('approves',lead=.6);c.click('#view-notices .desk [data-answer=approve]',.2,.45);c.there('#view-notices .ticket');c.live(.2);c.scroll(0,.3);c.live(.4);c.tag('')
    c.say('n4');c.cam('#view-notices .ticket',.9,1.08);c.at('Word',lead=.35);c.move('#view-notices [data-get=docx]',.4);c.mark('#view-notices [data-get=docx]',2.0);c.at('P',lead=.1);c.mark('#view-notices [data-get=pdf]',.9);c.at('never',lead=.75);b=c.rect('#view-notices .ticket');c.cam([b[0],b[1],1000,480],.8,1.0);c.done(1.0)
def watch(pg,a,c):
    d=Desk(a.url,'officer');h='vaigai-gold.example';d.post('lab/visits',{'url':f'https://{h}/'});sign(pg,a);pg.evaluate(f"openSite('{h}')");pg.wait_for_selector('#pfWatch');pg.wait_for_timeout(1500);there(pg);pg.evaluate("()=>{const y=document.querySelector('#jTime').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(600);freeze(pg);c.x,c.y=900,650
    c.live(.15);c.say('r2');c.click('#pfWatch button',.2,.6);c.there('#pfStop');c.live(.15);c.scroll(('#jTime',236),.3);c.live(.2)
    con=sqlite3.connect(a.data/'kaval.db',timeout=20);con.execute('UPDATE watches SET next=0');con.commit();con.close();t=time.time()
    while not get(d,'sites')['alerts'] and time.time()-t<40: time.sleep(.4)
    c.tag('later');c.hold(1.0);c.skip(17000);pg.wait_for_selector('#jTime .looks .big',timeout=15000);c.tag('');c.live(.1);c.scroll(('#jTime',236),.04);b=c.rect('#jTime .looks');c.cam([b[0],b[1]-70,b[2],330],.04,1.03);c.live(.3);c.at('changed',lead=.2);c.mark('#jTime .looks .big',3.0);c.done(.8)
import urllib.request
OPEN=urllib.request.OpenerDirector.open
# Closing a test browser can take many seconds on a busy laptop, so the filming waits longer for the app than usual.
urllib.request.OpenerDirector.open=lambda s,r,data=None,timeout=60:OPEN(s,r,data,240)
ALL={f.__name__:f for f in (patrol,file,website,bank,unknown,money,cases,notice,watch)}
if __name__=='__main__':
    with sync_playwright() as p:
        for name in sys.argv[1:]:
            with App(people=False) as a:
                (practice(a) if name in ('patrol','file') else fill(a.url));b=p.chromium.launch();cx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=K,accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(20000);pg.on('pageerror',lambda x:print('PAGE ERROR',x));pg.clock.install();c=Cam(name,pg);c.tamil='TN-025'
                try: ALL[name](pg,a,c)
                except Exception as x: print('STOPPED',name,'at',round(c.t,1),type(x).__name__,str(x)[:700],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1:]);pg.screenshot(path=str(c.dir/'stopped.png'))
                c.save() if c.n else None;b.close()
