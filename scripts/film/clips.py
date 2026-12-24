"""Every filmed piece. clips.py name [name…]"""
import json,sqlite3,sys,time,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent));sys.path.insert(0,'.');sys.stdout.reconfigure(encoding='utf8')
from qa.client import App,go_to
from core.service.demo import fill,Desk
from playwright.sync_api import sync_playwright
from cam import Cam,Replay,freeze,W,H,K
def sign(pg,a,who='officer'): pg.goto(a.url);pg.wait_for_selector('.cards');pg.click(f'[data-as={who}]');pg.wait_for_selector('#view-home .hero');pg.wait_for_timeout(500)
def person(pg,who): pg.click('#me');pg.click(f'#meMenu [data-as={who}]');pg.wait_for_function('n=>me?.username===n&&$("door").hidden',arg=who);pg.wait_for_timeout(400)
def start(pg,a,c):
    pg.goto(a.url);pg.wait_for_selector('.cards');pg.wait_for_timeout(600);freeze(pg)
    c.say('a2');c.live(1.7);c.at('Press',live=True);c.cam('.cards',1.2,1.35);c.at('We',lead=.75,live=True);c.move('[data-as=officer]',.7);c.done(.15,live=True)
    c.cam(None,.9);c.click('[data-as=officer]',2.0,.1);c.live(.5)
    c.say('t1');c.at('biggest',lead=.2,live=True);c.cam([0,40,900,440],1.3,1.05);c.at('eleven',lead=.4,live=True);c.cam([640,60,800,660],1.4,1.0);c.done(.7,live=True)
    c.cam(None,1.0);c.live(.6);c.say('t2');c.at('press',lead=.55,live=True);c.move('#openSets',.6);c.click('#openSets',.5,.05);c.cam([1000,0,440,420],.9,1.0);c.at('then',lead=.1);c.move('#importer',.5);c.mark('#importer',2.4);c.done(.8)
def complaint(pg,a,c):
    sign(pg,a);freeze(pg);c.x,c.y=900,420
    c.live(.3);c.say('c1');c.at('Complaints',lead=.35,live=True);c.click('#rail .set[data-set=complaints] .head',.9,.55);c.at('pick',lead=.2,live=True);c.click('#queue [data-id="TN-041"]',.6,.5);c.done(.3)
    c.say('c2');c.hold(.2);c.cam([385,115,1050,480],1.1,1.0)
    m=pg.locator('#detail mark, #detail .story [data-n], #detail .tale mark');print('  marks',m.count())
    c.at('website');c.mark('#detail mark',4.6,'Website',0);c.at('payment');c.mark('#detail mark',3.8,'Payment ID',1);c.at('phone',lead=.2);c.mark('text=+91 90000 01102',2.2,'Phone number');c.at('Tamil',lead=.75)
    c.cam(None,.7);c.click('#queue [data-id="%s"]'%c.tamil,.5,.45);c.cam([385,115,1050,480],.9,1.0);c.done(.5)
    c.say('c3');c.cam([1010,180,430,560],1.2,1.0);c.at('other',lead=.1);c.move((1200,560),.6);c.done(.7)
    c.cam(None,.9);c.hold(.4);c.say('c4');c.at('flag',lead=.6);c.click('#review',1.0,.6);c.done(.5,live=True);c.hold(.3);c.say('g1');c.click('#rail a[href="#groups"]',1.9,.5);c.at('Point',lead=.5,live=True);c.cam([310,190,1110,560],1.1,1.0);c.move('.hub[data-key="1"]',.6);c.live(.6);c.done(1.0)
    c.move('.hub[data-key="0"]',.6);c.live(.9)
def website(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://neithal-lnvest.example/login',to=10.5);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.3);c.say('w1');c.at('Paste',lead=.6);c.click('#labUrl',.2,.55,(.3,.5));c.type('https://neithal-lnvest.example/login',21);c.done(.4,live=True)
    c.say('w2');c.cam('#labRead',1.1,1.15);c.at('This');c.tag('letter');c.done(1.5,live=False);c.tag('');c.cam(None,.7);c.hold(.3)
    c.say('w3');c.click('#labAsk .go',.5,.55);c.scroll(('#labResult',150),.8);c.at('Once',live=True);c.done(.15,live=True)
    pg_wait=0
    while not pg.locator('#verdict').count() and pg_wait<400: c.live(1/30);pg_wait+=1
    c.scroll(('#verdict',150),.4);c.say('w4');c.cam('#verdict',1.0,1.08);c.live(1.2);c.done(.7)
    c.cam(None,.9);pg.wait_for_selector('#siteTop .milestone');c.scroll(('#siteTop .milestone',160),1.0);c.live(1.6)
    c.say('w5');c.cam('#siteTop .milestone',1.1,1.04);c.at('Red',lead=.5);c.cam([330,300,760,330],.9,1.0);c.mark('.fence i.yes',2.3,'Raised a warning',3,3);c.at('Striped',lead=.1);c.mark('.fence i.unknown, .fence i.u, .fence i:not(.yes):not(.no):not(.na)',2.0,'Could not be checked',0,3);c.at('percentage',lead=.6);c.cam([20,300,760,400],1.0,1.0);c.mark('.stone',5.6);c.done(.6)
    c.cam(None,.9);c.scroll(('.stagebox',190),1.3)
    c.say('w6');c.at('checking',lead=.4);c.cam('.eyes figure >> nth=0',1.1,1.25);c.at('phone',lead=.5);b=c.rect('.eyes figure',1);c.cam([b[0]-180,b[1],b[2]+200,430],1.1,1.0);c.at('asks',lead=1.0);c.scroll(c.pg.evaluate('scrollY')+230,1.0);c.done(1.2)
    c.cam(None,.9);c.scroll(('#whisper',200),1.0);c.say('w7');c.cam('#whisper',1.0,1.02);c.at('telling',lead=.2);c.mark('#whisper q',4.8,kind='red');c.done(.9)
def bank(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labUrl');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://onlinesbi.sbi/',True,first=4.2);r.on(c);freeze(pg);c.x,c.y=980,560
    c.live(.3);c.say('b1');c.at('This',lead=.9);c.click('#labUrl',.1,.55,(.3,.5));c.type('onlinesbi.sbi',12);c.done(.2);c.click('#labAsk .go',.6,.5);c.scroll(('#labYes',150),.6)
    c.say('b2');c.cam('#labYes',1.0,1.06);c.at('Press',lead=.5);c.move('#labGo',.6);c.mark('#labGo',1.0);c.done(.1);c.cam(None,.6);c.tag('fast');c.click('#labGo',.5,.05);n=0
    while not pg.locator('#verdict').count() and n<400: c.live(1/30);n+=1
    c.tag('');c.scroll(('#verdict',150),.4);c.live(1.0);pg.wait_for_selector('#siteTop .milestone');c.say('b3');c.scroll(('#siteTop .milestone',200),.9);c.cam('#siteTop .milestone',1.0,1.05);c.at('known',lead=.2);c.mark('#siteTop .status',2.2);c.at('You',lead=.6);c.cam(None,.6);c.scroll(('#jWho',185),1.1);b=c.rect('#jWho');c.cam([b[0],b[1]-10,b[2],520],.9,1.05);R='#jWho .sheet>div:has-text("%s")';c.at('registered',lead=.1);c.mark(R%'Registered through',4.4);c.at('name',2,lead=.1);c.mark(R%'Name servers',3.2);c.at('hosts',lead=.1);c.mark(R%'Hosting company',2.0);c.done(1.4)
def watch(pg,a,c):
    d=Desk(a.url,'officer');h='vaigai-gold.example';d.post('lab/visits',{'url':f'https://{h}/'});sign(pg,a);pg.evaluate(f"openSite('{h}')");pg.wait_for_selector('#pfWatch');pg.wait_for_timeout(1500);pg.evaluate("document.querySelectorAll('[data-in],[data-n]').forEach(x=>x.classList.add('seen'))");pg.evaluate("()=>{const y=document.querySelector('#jTime').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(600);freeze(pg);c.x,c.y=900,650
    c.live(.3);c.say('r1');c.cam('#jTime',1.2,1.05);c.at('ask',lead=.3);c.click('#pfWatch button',.2,.7);c.there('#pfStop');c.live(.15);c.scroll(('#jTime',236),.4);c.cam('#jTime',.5,1.05);c.live(.6);c.done(.5,live=True)
    con=sqlite3.connect(a.data/'kaval.db',timeout=20);con.execute('UPDATE watches SET next=0');con.commit();con.close();t=time.time()
    from cam import get
    while not get(d,'sites')['alerts'] and time.time()-t<40: time.sleep(.4)
    c.tag('later');c.hold(1.7);c.skip(17000);pg.wait_for_selector('#jTime .looks .big',timeout=15000);c.tag('');c.live(.1);c.scroll(('#jTime',236),.04);b=c.rect('#jTime');c.cam([b[0],b[1]-14,b[2],480],.04,1.04);c.live(.5)
    b=c.rect('#jTime .looks');c.cam([b[0],b[1]-70,b[2],330],1.2,1.03);c.say('r2');c.at('KAVAL',lead=.1) if any(w=='KAVAL' for _,w in c.line['words']) else c.at('Kaaval',lead=.1);c.mark('#jTime .looks .big',4.2);c.done(1.2)
def notice(pg,a,c):
    d=Desk(a.url,'officer');d.post('lab/visits',{'url':'https://neithal-lnvest.example/login'});sign(pg,a);go_to(pg,'complaints');pg.click('#queue [data-id="TN-041"]');pg.click('#review');pg.wait_for_timeout(400);pg.evaluate("openSite('neithal-lnvest.example')");pg.wait_for_selector('#pfForm');pg.wait_for_timeout(1500);pg.evaluate("document.querySelectorAll('[data-in],[data-n]').forEach(x=>x.classList.add('seen'))");pg.evaluate("()=>{const y=document.querySelector('#jKind').getBoundingClientRect().top+scrollY-190;scrollTo({top:y,behavior:'instant'})}");pg.wait_for_timeout(500);freeze(pg);c.x,c.y=1000,640
    c.live(.3);c.say('n1');c.at('say',lead=.5);c.click('#pfForm label:has([value=accepted])',.3,.6);c.scroll(('#pfForm .primary',560),.8);c.at('save',lead=.5);c.click('#pfForm .primary',.2,.6);c.there('#jKind .answer:has-text("I agree")');c.move((985,660),.5);c.scroll(('#jKind .answer',330),.6);c.mark('#jKind .answer',1.6);c.done(1.2)
    c.hold(.2);c.say('n2');c.click('#rail .set[data-set=notices] .head',.3,.6);c.there('#gates .lock');c.live(.8);c.at('Twelve',lead=.3,live=True);c.mark('#gates .lock',2.4);c.at('If',lead=1.0);c.scroll(330,.9);c.mark('#gates [data-status=block]',2.6,'Still missing');c.done(.5);c.scroll(0,.7);c.click('#example',.2,.7);c.there('#gates .lock:has-text("12 of 12")');c.live(.7);c.mark('#gates .lock',2.0);c.hold(1.3)
    c.click('#makeDraft',.3,.7);c.there('#view-notices .desk');c.live(.7);c.scroll(0,.5);c.say('n3');c.at('You',lead=.3,live=True);c.cam('#view-notices .desk',1.0,1.1);c.scroll(('#view-notices .desk .sign',430),1.0);c.mark('#view-notices .desk .sign',2.4);c.done(.6);c.cam(None,.5)
    c.click('#view-notices .desk [data-play]',.3,.6);c.there('#view-notices .desk [data-answer=approve]',2);c.tag('dig');c.live(.7);c.scroll(('#view-notices .desk .sign',330),.8);c.click('#view-notices .desk [data-answer=approve]',.3,.7);c.there('#view-notices .ticket');c.live(.4);c.scroll(0,.4);c.live(.6);c.tag('')
    c.say('n4');c.cam('#view-notices .ticket',1.0,1.08);c.at('Word',lead=.35);c.move('#view-notices [data-get=docx]',.4);c.mark('#view-notices [data-get=docx]',3.0);c.at('P',lead=.1);c.mark('#view-notices [data-get=pdf]',2.6);c.done(1.0)
def unknown(pg,a,c):
    sign(pg,a);go_to(pg,'lab');pg.wait_for_selector('#labSites [data-site]');pg.wait_for_timeout(900);d=Desk(a.url,'officer');r=Replay(d,'https://old-offer.example/',to=1.8);r.on(c);freeze(pg);c.x,c.y=900,560
    c.live(.2);c.click('#labSites [data-site="old-offer.example"]',.4,.6);c.scroll(('#labResult',150),.6);n=0
    while not pg.locator('#verdict').count() and n<200: c.live(1/30);n+=1
    c.say('b4');c.live(1.0);c.cam('#verdict',1.0,1.1);c.done(1.0,live=True)
def more(pg,a,c):
    sign(pg,a);go_to(pg,'check');pg.wait_for_timeout(600);pg.fill('#tryBox','');freeze(pg);c.x,c.y=760,640
    c.live(.2);c.say('m1');c.at('Paste',lead=.5);c.click('text=Fake bank SMS',.9,.5);c.at('KAVAL' if any(w=='KAVAL' for _,w in c.line['words']) else 'Kaaval',lead=.4);c.cam([860,140,580,430],1.0,1.05);c.done(.6);c.cam(None,.1);c.tag('cut');go_to(pg,'places');c.live(.4);c.say('m3');c.live(2.0);c.done(.4,live=True);c.say('m4');c.click('#tongue',.8,.6);c.done(1.0,live=True)
    pg.click('#tongue');go_to(pg,'history');pg.wait_for_selector('.timeline');c.tag('cut2');c.live(.6);c.say('m2');c.live(1.0);c.cam('#view-history .lead',1.0,1.1);c.done(1.0)
ALL={f.__name__:f for f in (start,complaint,website,bank,unknown,watch,notice,more)}
if __name__=='__main__':
    with sync_playwright() as p:
        for name in sys.argv[1:]:
            with App(people=False) as a:
                fill(a.url);b=p.chromium.launch();cx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=K,accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(20000);pg.on('pageerror',lambda x:print('PAGE ERROR',x));pg.clock.install();c=Cam(name,pg);c.tamil='TN-025'
                try: ALL[name](pg,a,c)
                except Exception as x: print('STOPPED',name,'at',round(c.t,1),type(x).__name__,str(x)[:700],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1:]);pg.screenshot(path=str(c.dir/'stopped.png'))
                c.save() if c.n else None;b.close()
