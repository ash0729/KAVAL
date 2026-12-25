"""The whole demo, clicked through the real screens by two people, with the outside world walled off.
Run: python qa/story.py [--shots folder] [--size 1440x900]"""
import io,json,subprocess,sys,time,zipfile
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from playwright.sync_api import sync_playwright
from qa.client import App,ROOT,go_to
from core.service.demo import fill
arg=lambda k,d=None:sys.argv[sys.argv.index(k)+1] if k in sys.argv else d
shots=Path(arg('--shots')) if '--shots' in sys.argv else None;W,H=map(int,arg('--size','1440x900').split('x'))
if shots: shots.mkdir(parents=True,exist_ok=True)
assert subprocess.run([sys.executable,'qa/walled.py','--prove'],cwd=ROOT,capture_output=True).returncode==0,'the wall itself does not work'
started=time.time();outside=[];errors=[]
def step(text): print(f'  {time.time()-started:5.1f} s  {text}',flush=True)
with App(people=False,run=('qa/walled.py',)) as a,sync_playwright() as p:
    fill(a.url);step('demo filled in');b=p.chromium.launch(args=['--disable-background-networking']);cx=b.new_context(viewport={'width':W,'height':H},accept_downloads=True,locale='en-GB');cx.grant_permissions(['clipboard-read','clipboard-write'])
    def route(r):
        if urlparse(r.request.url).hostname not in ('127.0.0.1',None): outside.append(r.request.url);r.abort()
        else: r.continue_()
    cx.route('**/*',route);g=cx.new_page();g.set_default_timeout(20000);g.on('pageerror',lambda x:errors.append(str(x)));g.on('console',lambda m:errors.append(m.text) if m.type=='error' else None);n=[0]
    def shot(name):
        if shots: g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=shots/f'{n[0]:02}-{name}.png')
    def page(name): go_to(g,name);g.wait_for_selector(f'#view-{name}:not([hidden]) :is(.page,.case)')
    def person(username): g.click('#me');g.click(f'#meMenu [data-as={username}]');g.wait_for_function('n=>me?.username===n&&$("door").hidden',arg=username);g.wait_for_timeout(250)
    def says(sel,text): g.wait_for_function('([s,t])=>document.querySelector(s)?.innerText.includes(t)',arg=[sel,text])
    def saved(click):
        with g.expect_download() as d: g.click(click)
        return Path(d.value.path()).read_bytes(),d.value.suggested_filename
    g.goto(a.url);g.wait_for_selector('.cards');shot('sign-in');g.click('[data-as=officer]');says('.herotext h2','17 complaints');shot('today')
    page('sources');says('#view-sources .lead','connections working');assert g.locator('.conn').count()==17;shot('connections')
    page('places');says('#town','62 complaints');g.click('#town [data-town=Madurai]');says('#town','Shares a scam with');shot('places')
    raw,name=saved('#mapFile');m=json.loads(raw);assert name=='KAVAL-places.geojson' and m['type']=='FeatureCollection';step(f'map file saved with {len(m["features"])} shapes')
    # The second look-up, by another person who cannot see the first answer.
    page('i4c');g.click('#view-i4c [data-show=all]');g.click('#view-i4c [data-clue="payment|neithal.pay2@okaxis"]');says('#view-i4c .stack','A different person must do the second');person('dig')
    page('i4c');g.click('#view-i4c [data-clue="payment|neithal.pay2@okaxis"]');says('#view-i4c .stack','stays hidden until you save yours');assert 'Practice answer' not in g.inner_text('#view-i4c');g.click('#copyClue');assert g.evaluate('navigator.clipboard.readText()')=='neithal.pay2@okaxis'
    g.click('#playForm button');says('#playOut','it has a record');shot('i4c');g.click('#i4cForm label:has([value=found])');g.fill('#i4cForm [name=ref]','PR-5000');g.click('#i4cForm .primary');says('#noteText','do not match');step('two I4C answers differ, and KAVAL says so')
    page('conflicts');says('#view-conflicts .list','Two officers got different answers')
    # A supervisor settles the serious one that blocks the bank notice.
    g.click('#view-conflicts [data-clash="state:site:marudham-bank-kyc.example"]');says('.clashname','Working or stopped');g.click('#clashForm label:has([value="Website check"])');g.fill('#clashForm [name=reason]','Checked it again today. The fake page still opens.');shot('disagreement');g.click('#clashForm .primary');says('#noteText','Settled')
    g.click('#view-conflicts [data-show=done]');says('#view-conflicts .answer','Trusted: Website check');step('serious disagreement settled')
    # One police case: its records, one answer with its row, and a report.
    person('officer');page('cases');g.click('[data-act=practice]');g.wait_for_selector('#caseStrip');g.wait_for_timeout(1600);shot('case');g.fill('#caseQ','Which calls were within 5 minutes of a payment?');g.press('#caseQ','Enter');says('.said.new','17 calls were within 5 minutes');shot('case-answer')
    g.click('#tab-papers');g.check('#casePaper [value=report]',force=True);g.check('#casePaper [name=answers]');g.click('#casePaper .primary');says('.paperlist','Investigation report');raw,name=saved('[data-save$=".pdf"]');assert raw[:5]==b'%PDF-' and name.endswith('report-v1.pdf');step(f'case read, asked and reported, {len(raw)//1024} KB')
    # A package about the biggest group.
    page('groups');g.click('#flagAll');says('#view-groups','All reviewed');page('packages');g.select_option('#p-purpose',index=1);g.fill('#p-unit','Cyber Crime Police Station, Salem');g.select_option('#p-approver',label='DIG B (practice), Deputy Inspector General');says('#packChecks','7 of 7');shot('package-ready')
    g.click('#sendPack');says('#view-packages .desk','You cannot approve your own paper');g.click('#view-packages .desk [data-play]');g.wait_for_function('()=>me?.username==="dig"');says('#view-packages .desk','Read it yourself');shot('package-approve');g.click('#view-packages .desk [data-answer=approve]');says('#view-packages .ticket','is approved');shot('package-done')
    raw,name=saved('#view-packages [data-get=zip]');z=zipfile.ZipFile(io.BytesIO(raw));assert z.testzip() is None and '1-summary.docx' in z.namelist();step(f'package saved, {len(raw)//1024} KB, {len(z.namelist())} files')
    g.set_input_files('#zipFile',{'name':'back.zip','mimeType':'application/zip','buffer':raw});says('#zipOut','Exactly the same')
    f=io.BytesIO()
    with zipfile.ZipFile(f,'w') as o:
        for x in z.namelist(): o.writestr(x,z.read(x).replace(b'neithal.pay1@ybl',b'innocent@ybl') if x=='everything.json' else z.read(x))
    g.set_input_files('#zipFile',{'name':'back.zip','mimeType':'application/zip','buffer':f.getvalue()});says('#zipOut','everything.json');g.locator('#zipOut').scroll_into_view_if_needed();shot('changed-file-caught');step('a changed ZIP is caught, and the changed file is named')
    # The bank's answer: five complaints with nothing in common, one account.
    person('officer');page('money');says('.yard','Which accounts?');shot('money-before');g.click('#moneyPlay');says('.yard','One bank account.');says('.yard','5 payment IDs.');g.wait_for_timeout(1800);shot('money-after');says('#account','··7306');step('five payment IDs lead to one account')
    g.click('#wholeAsk');g.fill('#wholeWhy','For the letter to the bank in CR 12/2026');g.click('#wholeForm button');says('.whole.shown','history');shot('whole-number');g.click('#wholeHide')
    g.click('.bay:has-text("··5520")');says('#account','2 money trails meet here');shot('money-next');g.click('#account [data-ask]');g.locator('[name=askItem]').nth(1).uncheck();g.fill('#q-law','Section to be given by the legal team');g.fill('#q-reference','CR 12/2026');g.select_option('#q-approver',label='DIG B (practice), Deputy Inspector General');says('#askChecks','6 of 6');shot('request-ready');g.click('#sendAsk');says('#view-requests .desk','You cannot approve your own paper');person('dig');page('requests');says('#view-requests .desk','Read it yourself');g.click('#view-requests .desk [data-answer=approve]');says('#view-requests .ticket','is approved');shot('request-approved')
    raw,name=saved('#view-requests [data-get=zip]');z=zipfile.ZipFile(io.BytesIO(raw));assert z.testzip() is None and '1-request.docx' in z.namelist() and any(x.endswith('answer.xlsx') for x in z.namelist());step('request to the next bank approved and saved, with an answer sheet')
    # A notice against the fake bank site.
    person('officer');page('complaints');g.fill('#search','marudham-bank-kyc');g.locator('.row').first.click();g.click('#review');g.click('#notice');says('#gates','checks passed');g.click('#example');g.fill('#n-url','https://marudham-bank-kyc.example/verify');says('#gates','11 of 12');shot('notice-wants-the-kind')
    g.click('[data-kind]');says('#jKind','Fake banking');shot('website-profile');g.locator('.flags [data-said=confirmed]').first.click();g.locator('#pfForm [value=accepted]').check(force=True);g.click('#pfForm .primary');says('#jKind .answer','I agree');step('the officer agreed with the kind of website and one red flag')
    page('sites');says('.sitelist','Said by an officer');shot('websites');page('notices');says('#gates','12 of 12');shot('notice-ready')
    g.click('#makeDraft');says('#view-notices .desk','Waiting for');person('dig');page('notices');says('#view-notices .desk','Read it yourself');g.click('#view-notices .desk [data-answer=approve]');says('#view-notices .ticket','is approved');shot('notice-approved')
    raw,name=saved('#view-notices [data-get=zip]');z=zipfile.ZipFile(io.BytesIO(raw));assert 'notice.docx' in z.namelist() and sum(x.endswith('.png') for x in z.namelist())==2;about=json.loads(z.read('about.json'));word,_=saved('#view-notices [data-get=docx]');assert word[:2]==b'PK';step('notice approved, evidence and Word file saved')
    g.fill('#vRef',about['ref']);g.fill('#vCode',about['code']);g.click('#verifyForm button');says('#vOut','Real draft');g.fill('#vCode','AAAA-AAAA-AAAA');g.click('#verifyForm button');says('#vOut','Not real')
    page('history');says('#view-history .lead','Nobody has rewritten the past');says('.timeline','Approved notice');shot('history');g.fill('#hashForm input',about['historyFingerprint']);g.click('#hashForm button');says('#hashOut','Yes');step('history is whole and names everyone')
    page('proof');page('guide');g.click('#tongue');says('#view-guide','ஒரு நிமிடத்தில்');shot('tamil');b.close();log=(a.data/'server.log').read_text(encoding='utf8')
assert 'WALL up' in log and 'WALL stopped' not in log,'KAVAL tried to reach outside: '+log[-600:]
assert not outside,('the page asked for something outside',outside);assert not errors,errors;assert 'Traceback' not in log,log[-900:]
print(f'PASS  whole story with the outside world walled off, {time.time()-started:.0f} s')
