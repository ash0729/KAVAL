"""Takes the pictures used in the guide and the slides, as two people using a fresh demo.
Run: python scripts/shots.py [--out folder] [--scale 2] [--size 1280x760] [--word file.docx]
Big pictures (--scale) need --out, so they never land in guide/."""
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from playwright.sync_api import sync_playwright
from core.service.demo import fill
from qa.client import App,go_to
arg=lambda k,d=None:sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
if arg('--scale') and not arg('--out'): sys.exit('Say where the big pictures go: --out folder')
out=Path(arg('--out',root/'guide'));out.mkdir(parents=True,exist_ok=True);W,H=map(int,arg('--size','1280x760').split('x'));count=0
with App(people=False) as app,sync_playwright() as p:
    fill(app.url);b=p.chromium.launch();cx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=float(arg('--scale','1')),reduced_motion='reduce',locale='en-GB',accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(15000)
    def shot(n,only=None):
        global count
        pg.mouse.move(2,2) if n not in HOVER else None;pg.wait_for_timeout(350);(pg.locator(only) if only else pg).screenshot(path=out/(n+'.png'));count+=1
    HOVER={'groups'}
    def view(n): go_to(pg,n);pg.wait_for_selector(f'#view-{n}:not([hidden]) :is(.page,.case)')
    def says(s,t): pg.wait_for_function('([s,t])=>document.querySelector(s)?.innerText.includes(t)',arg=[s,t])
    def person(u): pg.click('#me');pg.click(f'#meMenu [data-as={u}]');pg.wait_for_function('n=>me?.username===n&&$("door").hidden',arg=u);pg.wait_for_timeout(300)
    def quiet(): pg.evaluate("()=>{const n=document.querySelector('#note');if(n)n.hidden=true}")
    pg.goto(app.url);pg.wait_for_selector('.cards');shot('sign-in');pg.click('[data-as=officer]');says('.herotext h2','17 complaints');shot('today');pg.click('#openSets');shot('open');pg.keyboard.press('Escape')
    view('groups');pg.hover('.graph .hub >> nth=0');shot('groups');view('money');pg.click('#moneyPlay');says('.yard','One bank account.');pg.wait_for_timeout(500);pg.evaluate("scrollTo(0,0)");quiet();shot('money');shot('trail','#account');view('places');says('#town','62 complaints');shot('places')
    view('complaints');pg.select_option('#filter','site');shot('complaint');pg.select_option('#filter','spoken');says('#detail','An officer must confirm it');shot('marks');pg.select_option('#filter','site');pg.click('[data-visit]');pg.wait_for_selector('#verdict');pg.evaluate("document.querySelector('#verdict').scrollIntoView()");shot('answer');pg.evaluate("document.querySelector('.stagebox').scrollIntoView()");shot('lab');pg.evaluate("document.querySelector('#whisper').scrollIntoView({block:'center'})");shot('hidden')
    view('cases');pg.click('[data-act=practice]');pg.wait_for_selector('#caseStrip',timeout=60000);pg.wait_for_timeout(900);quiet();pg.fill('#caseQ','Which calls were within 5 minutes of a payment?');pg.click('#caseQuestion .go');pg.wait_for_selector('.said.new .facts-table');pg.evaluate("scrollTo(0,0)");shot('case');pg.set_viewport_size({'width':W,'height':1500});pg.wait_for_timeout(300);shot('caseanswer','.said.new')
    if arg('--scale'): pg.set_viewport_size({'width':740,'height':1500});pg.wait_for_timeout(300);shot('caseslide','.said.new')  # narrow, so the words are large enough on a slide
    pg.set_viewport_size({'width':W,'height':H})
    pg.click('.said.new [data-line] >> nth=0');pg.wait_for_selector('#caseBox .here');shot('caserow','#caseBox');pg.keyboard.press('Escape');pg.fill('#caseQ','write a letter to airtel for 90000 71900');pg.click('#caseQuestion .go');pg.click('.said.new [data-fill]');pg.fill('#casePaper [name=law]','Practice power 1');pg.click('#casePaper .primary');says('#noteText','version 1');quiet();pg.evaluate("scrollTo(0,document.querySelector('#caseBody').getBoundingClientRect().top+scrollY-150)");shot('casepaper')
    view('patrol');pg.click('.choice:has([value=banking])');pg.click('#beatForm .go');pg.wait_for_selector('.targetlist',timeout=60000);pg.evaluate("scrollTo(0,0)");pg.wait_for_timeout(900);quiet();shot('patrol')
    view('lab');pg.fill('#labUrl','onlinesbi.sbi');pg.keyboard.press('Enter');pg.wait_for_selector('#labYes');pg.evaluate("document.querySelector('#labYes').scrollIntoView()");shot('ask','#labYes')
    view('rules');pg.wait_for_selector('.signrow');pg.click('.signrow [name=hiding][value="0"]+span');says('#ruleSide','not saved');pg.evaluate("scrollTo(0,0)");shot('rules');pg.click('#ruleBack')
    view('check');shot('check');view('i4c');pg.click('#view-i4c [data-show=all]');pg.click('#view-i4c [data-clue="payment|neithal.pay2@okaxis"]');person('dig');view('i4c');pg.click('#view-i4c [data-clue="payment|neithal.pay2@okaxis"]');says('#view-i4c .stack','stays hidden until you save yours');pg.evaluate("scrollTo(0,0)");shot('i4c')
    pg.click('#i4cForm label:has([value=found])');pg.fill('#i4cForm [name=ref]','PR-5000');pg.click('#i4cForm .primary');says('#noteText','do not match')
    view('conflicts');pg.click('#view-conflicts [data-clash="state:site:marudham-bank-kyc.example"]');says('.clashname','Working or stopped');shot('disagreement')
    pg.click('#clashForm label:has([value="Website check"])');pg.fill('#clashForm [name=reason]','Checked it again today. The fake page still opens.');pg.click('#clashForm .primary');says('#noteText','Settled')
    person('officer');view('groups');pg.click('#flagAll');says('#view-groups','All reviewed');view('packages');pg.select_option('#p-purpose',index=1);pg.fill('#p-unit','Cyber Crime Police Station, Salem');pg.select_option('#p-approver',label='DIG B (practice), Deputy Inspector General');says('#packChecks','7 of 7');quiet();shot('package')
    pg.click('#sendPack');says('#view-packages .desk','You cannot approve your own paper');view('complaints');pg.fill('#search','marudham-bank-kyc');pg.locator('.row').first.click();pg.click('#review');pg.click('#notice');says('#gates','checks passed');pg.click('#example');pg.fill('#n-url','https://marudham-bank-kyc.example/verify');says('#gates','11 of 12');pg.click('[data-kind]');says('#jKind','Fake banking');pg.locator('.flags [data-said=confirmed]').first.click();pg.locator('#pfForm [value=accepted]').check(force=True);pg.click('#pfForm .primary');says('#jKind .answer','I agree');view('notices');says('#gates','12 of 12');quiet();shot('notice')
    pg.click('#makeDraft');says('#view-notices .desk','Waiting for');person('dig');view('packages');says('#view-packages .desk','Read it yourself');shot('approve');pg.click('#view-packages .desk [data-answer=approve]');says('#view-packages .ticket','is approved')
    view('notices');says('#view-notices .desk','Read it yourself');pg.click('#view-notices .desk [data-answer=approve]');says('#view-notices .ticket','is approved');quiet();pg.evaluate("scrollTo(0,0)");shot('ticket')
    if arg('--word'):
        with pg.expect_download() as d: pg.click('#view-notices [data-get=docx]')
        d.value.save_as(arg('--word'))
    view('sources');says('#view-sources .lead','connections working');shot('connections');view('history');says('.timeline','Approved notice');shot('history');view('proof');shot('proof');pg.click('[data-race=kaval]');pg.wait_for_selector('#raceForm');pg.evaluate("document.querySelector('#race').scrollIntoView({block:'center'})");shot('timing');pg.click('#raceForm [data-race=stop]');pg.evaluate("scrollTo(0,0)");pg.click('#startTour');pg.wait_for_selector('.spot');shot('tour')
    if arg('--scale'):  # a finding of the patrol inside a later complaint
        pg.keyboard.press('Escape');person('officer');view('patrol');pg.click('.choice:has([value=trading])');pg.click('#beatForm .go');says('.lamp, #view-patrol','trading scams');pg.wait_for_selector('.targetlist',timeout=60000);pg.click('[data-beat-say=kept]');pg.wait_for_selector('#finds [data-find]')
        view('complaints');pg.select_option('#filter','All priorities');pg.fill('#search','TN-041');pg.click('.row[data-id="TN-041"]');pg.wait_for_selector('#caseFinds section');shot('casefind','#caseFinds')
    b.close()
print('saved',count,'pictures in',out)
