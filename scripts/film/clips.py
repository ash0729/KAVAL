"""Every filmed piece. clips.py name [name…]"""
import json,sqlite3,sys,time,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent));sys.path.insert(0,'.');sys.stdout.reconfigure(encoding='utf8')
from qa.client import App,go_to
from core.service.demo import fill,Desk
from playwright.sync_api import sync_playwright
from cam import Cam,Replay,PatrolReplay,freeze,W,H,K
def sign(pg,a,who='officer'): pg.goto(a.url);pg.wait_for_selector('.cards');pg.click(f'[data-as={who}]');pg.wait_for_selector('#view-home .hero');pg.wait_for_timeout(500)
def person(pg,who): pg.click('#me');pg.click(f'#meMenu [data-as={who}]');pg.wait_for_function('n=>me?.username===n&&$("door").hidden',arg=who);pg.wait_for_timeout(400)
def start(pg,a,c):
    pg.goto(a.url);pg.wait_for_selector('.cards');pg.wait_for_timeout(600);freeze(pg)
    c.live(.7);c.say('a2');c.cam('.cards',1.1,1.35);c.at('We',lead=.75,live=True);c.move('[data-as=officer]',.7);c.done(.1,live=True)
    c.cam(None,.8);c.click('[data-as=officer]',1.6,.1)
    c.say('t1');c.at('biggest',lead=.3,live=True);c.cam([0,40,900,440],1.2,1.05);c.done(.6,live=True)
    c.cam(None,.8);c.live(.3);c.say('t2');c.click('#openSets',.4,.4);c.cam([1000,0,440,420],.7,1.0);c.move('#importer',.4);c.mark('#importer',1.8);c.done(.9)
def patrol(pg,a,c):
    d=Desk(a.url,'officer');r=PatrolReplay(d,'banking',1000000,4.2);r.on(pg,c);sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('p1');c.at('Patrol',lead=.5,live=True);c.click('#rail .set[data-set=patrol] .head',1.0,.5);c.cam([700,120,740,400],1.0,1.02);c.at('banking',lead=.55,live=True);c.click('.choice:has([value=banking])',.2,.5);c.at('one',lead=.5,live=True);c.click('.choice:has([value="1000000"])',.2,.5);c.done(.1,live=True)
    c.cam(None,.7);c.click('#beatForm .go',.1,.45);c.there('#beatBar');c.say('p2');n=0
    while not pg.locator('.targetlist').count() and n<900: c.live(1/30);n+=1
    c.scroll(0,.1);c.live(1.5);c.done(.3,live=True)
    c.say('p3');c.at('twenty',lead=.15,live=True);c.mark('.gantry li:last-child',1.3);c.live(1.3);c.scroll(('.target.open',150),.9);b=c.rect('.target.open .reasons');b[3]=min(b[3],792-b[1]);c.at('Each',lead=.35);c.cam([b[0]-10,b[1]-6,b[2]+20,b[3]],.9,1.04);c.mark(b,2.4);c.done(1.2);c.cam(None,.6)
    c.scroll(('#daily',250),.9);c.say('p4');c.click('#dailySet',.4,.5);c.scroll(('#daily',130),.5);b=c.rect('#dailyForm label:has([name=yes])');c.cam([b[0]-20,b[1]-110,860,260],.9,1.0);c.at('names',lead=.1);c.mark([b[0],b[1],560,b[3]],2.4);c.done(.8)
def complaint(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('c1');c.at('complaint',lead=.35,live=True);c.click('#rail .set[data-set=complaints] .head',.5,.45);c.click('#queue [data-id="TN-041"]',.3,.45);c.done(.2)
    c.say('c2');c.cam([385,115,1050,480],1.0,1.0)
    c.at('website');c.mark('#detail mark',4.0,'Website',0);c.at('payment');c.mark('#detail mark',3.2,'Payment ID',1);c.at('phone',lead=.2);c.mark('text=+91 90000 01102',1.8,'Phone number');c.at('Tamil',lead=.7)
    c.cam(None,.6);c.click('#queue [data-id="%s"]'%c.tamil,.5,.45);c.cam([385,115,1050,480],.9,1.0);c.done(.4)
    c.cam(None,.7);c.say('c4');c.at('flag',lead=.6);c.click('#review',.8,.6);c.done(.3,live=True);c.say('g1');c.click('#rail a[href="#groups"]',1.6,.5);c.at('Point',lead=.5,live=True);c.cam([310,190,1110,560],1.0,1.0);c.move('.hub[data-key="1"]',.6);c.live(.6);c.done(.5)
    c.move('.hub[data-key="0"]',.6);c.live(.8)
def website(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://neithal-lnvest.example/login',to=6.6);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.2);c.say('w1');c.at('Paste',lead=.6);c.click('#labUrl',.1,.5,(.3,.5));c.type('https://neithal-lnvest.example/login',24);c.done(.2,live=True)
    c.say('w2');c.cam('#labRead',1.1,1.15);c.at('This');c.tag('letter');c.done(1.0,live=False);c.tag('');c.cam(None,.6)
    c.click('#labAsk .go',.3,.5);c.say('w3');c.scroll(('#labResult',150),.8);c.at('Once',live=True);c.done(.15,live=True)
    pg_wait=0
    while not pg.locator('#verdict').count() and pg_wait<400: c.live(1/30);pg_wait+=1
    c.scroll(('#verdict',150),.4);c.say('w4');c.cam('#verdict',.9,1.08);c.live(1.0);c.done(.25)
    c.cam(None,.8);pg.wait_for_selector('#siteTop .milestone');c.scroll(('#siteTop .milestone',160),.9);c.live(1.0)
    c.say('w5');c.cam('#siteTop .milestone',1.1,1.04);c.at('Red',lead=.5);c.cam([330,300,760,330],.8,1.0);c.mark('.fence i.yes',1.7,'Raised a warning',3,3);c.at('percentage',lead=.6);c.cam([20,300,760,400],.9,1.0);c.mark('.stone',3.2);c.done(.5)
    c.cam(None,.8);c.scroll(('.stagebox',190),1.0)
    c.say('w6');c.at('checking',lead=.4);c.cam('.eyes figure >> nth=0',1.1,1.25);c.at('phone',lead=.5);b=c.rect('.eyes figure',1);c.cam([b[0]-180,b[1],b[2]+200,430],1.1,1.0);c.at('fake',lead=.1);c.scroll(c.pg.evaluate('scrollY')+230,.9);c.done(1.0)
    c.cam(None,.8);c.scroll(('#whisper',200),.9);c.say('w7');c.cam('#whisper',1.0,1.02);c.at('telling',lead=.2);c.mark('#whisper q',4.2,kind='red');c.done(.6)
def bank(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://onlinesbi.sbi/',True,first=2.6);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.2);c.say('b1');c.click('#labUrl',.1,.5,(.3,.5));c.type('onlinesbi.sbi',12);c.done(.1);c.click('#labAsk .go',.4,.45);c.scroll(('#labYes',150),.5)
    c.say('b2');c.cam('#labYes',.9,1.06);c.at('opens',lead=.1);c.move('#labGo',.6);c.mark('#labGo',1.0);c.done(.2);c.cam(None,.5);c.tag('fast');c.click('#labGo',.5,.05);n=0
    while not pg.locator('#verdict').count() and n<400: c.live(1/30);n+=1
    c.tag('');c.scroll(('#verdict',150),.4);c.live(1.0);pg.wait_for_selector('#siteTop .milestone');c.say('b3');c.scroll(('#siteTop .milestone',200),.6);c.mark('#siteTop .status',1.6);c.at('You',lead=.4);c.scroll(('#jWho',185),.7);b=c.rect('#jWho');c.cam([b[0],b[1]-10,b[2],520],.7,1.05);R='#jWho .sheet>div:has-text("%s")';c.at('registered',lead=.1);c.mark(R%'Registered through',3.4);c.at('hosts',lead=.1);c.mark(R%'Hosting company',1.9);c.done(1.2)
def watch(pg,a,c):
    d=Desk(a.url,'officer');h='vaigai-gold.example';d.post('lab/visits',{'url':f'https://{h}/'});sign(pg,a);pg.evaluate(f"openSite('{h}')");pg.wait_for_selector('#pfWatch');pg.wait_for_timeout(1500);pg.evaluate("document.querySelectorAll('[data-in],[data-n]').forEach(x=>x.classList.add('seen'))");pg.evaluate("()=>{const y=document.querySelector('#jTime').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(600);freeze(pg);c.x,c.y=900,650
    c.live(.2);c.say('r1');c.cam('#jTime',1.0,1.05);c.at('look',lead=.5);c.click('#pfWatch button',.2,.7);c.there('#pfStop');c.live(.15);c.scroll(('#jTime',236),.4);c.cam('#jTime',.5,1.05);c.live(.6);c.done(.2,live=True)
    con=sqlite3.connect(a.data/'kaval.db',timeout=20);con.execute('UPDATE watches SET next=0');con.commit();con.close();t=time.time()
    from cam import get
    while not get(d,'sites')['alerts'] and time.time()-t<40: time.sleep(.4)
    c.tag('later');c.hold(1.1);c.skip(17000);pg.wait_for_selector('#jTime .looks .big',timeout=15000);c.tag('');c.live(.1);c.scroll(('#jTime',236),.04);b=c.rect('#jTime');c.cam([b[0],b[1]-14,b[2],480],.04,1.04);c.live(.5)
    b=c.rect('#jTime .looks');c.cam([b[0],b[1]-70,b[2],330],1.2,1.03);c.say('r2');c.at('swapped',lead=.1);c.mark('#jTime .looks .big',3.4);c.done(.6)
def notice(pg,a,c):
    d=Desk(a.url,'officer');d.post('lab/visits',{'url':'https://neithal-lnvest.example/login'});sign(pg,a);go_to(pg,'complaints');pg.click('#queue [data-id="TN-041"]');pg.click('#review');pg.wait_for_timeout(400);pg.evaluate("openSite('neithal-lnvest.example')");pg.wait_for_selector('#pfForm');pg.wait_for_timeout(1500);pg.evaluate("document.querySelectorAll('[data-in],[data-n]').forEach(x=>x.classList.add('seen'))");pg.evaluate("()=>{const y=document.querySelector('#jKind').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(500);freeze(pg);c.x,c.y=1000,640
    c.live(.3);c.say('n1');c.at('say',lead=.5);c.click('#pfForm label:has([value=accepted])',.3,.6);c.scroll(('#pfForm .primary',560),.7);c.done(.1);c.click('#pfForm .primary',.2,.5);c.there('#jKind .answer:has-text("I agree")');c.move((985,660),.5);c.scroll(('#jKind .answer',330),.5);c.mark('#jKind .answer',1.0);c.hold(.9);c.say('n2');c.click('#rail .set[data-set=notices] .head',.3,.6);c.there('#gates .lock');c.live(.5);c.at('Twelve',lead=.3,live=True);c.mark('#gates .lock',1.7);c.at('If',lead=.8);c.scroll(330,.8);c.mark('#gates [data-status=block]',2.0,'Still missing');c.done(.3);c.scroll(0,.7);c.click('#example',.2,.7);c.there('#gates .lock:has-text("12 of 12")');c.live(.6);c.mark('#gates .lock',1.6);c.hold(.9)
    c.click('#makeDraft',.2,.5);c.there('#view-notices .desk');c.live(.3);c.scroll(('#view-notices .desk .sign',430),.8);c.say('n3');c.cam('#view-notices .desk .sign',.7,1.3);c.mark('#view-notices .desk .sign',1.7);c.done(.35);c.cam(None,.4)
    c.click('#view-notices .desk [data-play]',.3,.6);c.there('#view-notices .desk [data-answer=approve]',2);c.tag('dig');c.live(.4);c.scroll(('#view-notices .desk .sign',330),.7);c.click('#view-notices .desk [data-answer=approve]',.2,.5);c.there('#view-notices .ticket');c.live(.2);c.scroll(0,.3);c.live(.4);c.tag('')
    c.say('n4');c.cam('#view-notices .ticket',1.0,1.08);c.at('Word',lead=.35);c.move('#view-notices [data-get=docx]',.4);c.mark('#view-notices [data-get=docx]',3.0);c.at('P',lead=.1);c.mark('#view-notices [data-get=pdf]',2.6);c.done(1.0)
def money(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('y1');c.at('money',lead=.4,live=True);c.click('#rail .set[data-set=complaints] .head',.35,.45);c.click('#rail a[href="#money"]',.8,.45);c.at('Payment',lead=.1,live=True);c.mark('.bays .bay.open',2.6);c.done(.4)
    c.say('y2');c.at('officer',lead=.3);c.move('#moneyPick',.6);c.at('brings',lead=.5);c.click('#moneyPlay',.1,.6);c.there('.bays .bay[aria-pressed=true]');c.live(1.6);c.done(.3,live=True)
    c.say('y3');c.scroll(('.bays',190),.7);c.mark('.bay[aria-pressed=true]',2.0);c.at('All',lead=.5);c.scroll(('#account .trail',190),.9);b=c.rect('#account .trail');c.cam([b[0]-20,b[1]-60,b[2]+40,b[3]+90],.9,1.0);c.live(.5);c.move('.trail .plate',.5);c.live(.3);c.done(.4)
    c.say('y4');c.at('second',lead=.5);c.move('.trail .end:not(.cash)',.45);c.live(.5);c.at('cash',lead=.4);c.move('.trail .end.cash',.4);c.live(.5);c.at('Kaaval',lead=.5);c.move((1180,640),.4);c.mark('#account .fair',2.4);c.done(.9)
def cases(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.2);c.say('k1');c.click('#rail .set[data-set=cases] .head',.6,.5);c.click('[data-act=practice]',.2,.5);c.there('#caseStrip',1.0);c.live(2.2);c.done(.5,live=True)
    c.say('k2');c.scroll(('#caseQuestion',190),.8);c.at('Which',lead=.5);c.click('#caseQ',.05,.4);c.type('Which calls were within 5 minutes of a payment?',21);c.done(.1);c.click('#caseQuestion .go',.1,.4);c.there('.said.new .facts-table');c.scroll(('.said.new',170),.6)
    c.say('k3');b=c.rect('.said.new');c.cam([b[0],b[1],b[2],430],.9,1.04);c.at('file',lead=.15);c.mark('.said.new .cite',1.7);c.at('Press',lead=.75);c.cam(None,.7);c.click('.said.new [data-line] >> nth=0',.1,.6);c.there('#caseBox .here');c.live(.3);b=c.rect('#caseBox');h=c.rect('#caseBox .here');c.cam(b,.9,1.12);c.mark([b[0]+16,h[1],b[2]-32,h[3]],2.6,pad=2);c.done(1.2);c.cam(None,.5);c.click('#caseBox [data-act=shut]',.15,.4)
    c.scroll(('#caseQuestion',190),.5);c.say('k4');c.click('#caseQ',.05,.35);c.type('இரவில் யாருடன் பேசினார்?',18);c.click('#caseQuestion .go',.1,.4);c.there('.said.new [lang=ta]');c.live(.2);c.scroll(('.said.new',330),.5);b=c.rect('.said.new');c.cam([b[0],b[1]-150,b[2],520],.8,1.04);c.hold(1.6);c.cam(None,.5);c.hold(.3)
    c.say('k5');c.click('.nextsteps [data-letter] >> nth=0',.1,.5);c.there('#casePaper');c.scroll(('#casePaper',190),.7);c.at('law',lead=.8);c.scroll(('#casePaper [name=law]',430),.8);c.cam('#casePaper label:has([name=law])',.9,1.5);c.mark('#casePaper label:has([name=law])',2.4);c.done(.7)
def unknown(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labSites [data-site]');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://old-offer.example/',to=1.8);r.on(c);freeze(pg);c.x,c.y=900,560
    c.live(.2);c.click('#labSites [data-site="old-offer.example"]',.4,.6);c.scroll(('#labResult',150),.6);n=0
    while not pg.locator('#verdict').count() and n<200: c.live(1/30);n+=1
    c.say('b4');c.live(.8);c.cam('#verdict',.9,1.1);c.done(.6,live=True)
def more(pg,a,c):
    sign(pg,a);go_to(pg,'check');pg.wait_for_timeout(600);pg.fill('#tryBox','');freeze(pg);c.x,c.y=760,640
    c.live(.2);c.say('m1');c.at('Paste',lead=.5);c.click('text=Fake bank SMS',.9,.5);c.at('KAVAL' if any(w=='KAVAL' for _,w in c.line['words']) else 'Kaaval',lead=.4);c.cam([860,140,580,430],1.0,1.05);c.done(.6);c.cam(None,.1);c.tag('cut');go_to(pg,'places');c.live(.4);c.say('m3');c.live(2.0);c.done(.4,live=True);c.say('m4');c.click('#tongue',.8,.6);c.done(1.0,live=True)
    pg.click('#tongue');go_to(pg,'history');pg.wait_for_selector('.timeline');c.tag('cut2');c.live(.6);c.say('m2');c.live(1.0);c.cam('#view-history .lead',1.0,1.1);c.done(1.0)
import urllib.request
OPEN=urllib.request.OpenerDirector.open
# Closing a test browser can take many seconds on a busy laptop, so the filming waits longer for the app than usual.
urllib.request.OpenerDirector.open=lambda s,r,data=None,timeout=60:OPEN(s,r,data,240)
ALL={f.__name__:f for f in (start,patrol,complaint,website,bank,unknown,money,cases,watch,notice,more)}
if __name__=='__main__':
    with sync_playwright() as p:
        for name in sys.argv[1:]:
            with App(people=False) as a:
                fill(a.url);b=p.chromium.launch();cx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=K,accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(20000);pg.on('pageerror',lambda x:print('PAGE ERROR',x));pg.clock.install();c=Cam(name,pg);c.tamil='TN-025'
                try: ALL[name](pg,a,c)
                except Exception as x: print('STOPPED',name,'at',round(c.t,1),type(x).__name__,str(x)[:700],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1:]);pg.screenshot(path=str(c.dir/'stopped.png'))
                c.save() if c.n else None;b.close()
