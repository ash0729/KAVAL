"""Uses the real app in a real browser, start to finish. Run: python qa/app_browser.py [--part 1/3] [--ai]"""
import io,json,sqlite3,sys,time,zipfile
from datetime import datetime,timedelta,timezone
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from playwright.sync_api import sync_playwright
from qa.client import App,go_to
from qa.test_cases import calls,new_folder
from qa.test_service import GOOD,xlsx
def text(pg,s): return pg.inner_text(s)
def focus(pg): return pg.evaluate('document.activeElement.name||document.activeElement.id')
def view(pg,n): go_to(pg,n); pg.wait_for_selector(f'#view-{n}:not([hidden])')
def give(pg,name,data): pg.set_input_files('#file',{'name':name,'mimeType':'application/octet-stream','buffer':data})
def switch(pg,who): pg.click('#me'); pg.click(f'#meMenu [data-as={who}]'); pg.wait_for_function("n=>me?.username===n&&document.querySelector('#door').hidden",arg=who); pg.wait_for_timeout(300)
MENU="""()=>{const B=s=>{const x=[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());return x.length?[Math.min(...x.map(b=>b.left)),Math.max(...x.map(b=>b.right))]:[1e9,0]},h=B('#rail .head'),t=B('.tools>*'),p=B('#rail .pages a'),s=B('#stats>*'),room=innerWidth-parseFloat(getComputedStyle(document.querySelector('.mast')).paddingRight);return [h[1]>t[0],t[1]>room+1,p[1]>s[0],document.querySelector('#me').hidden]}"""
def menu_fits(pg):
    """In English and in Tamil, for the person with the longest rank, nothing in the top bar is cut off or overlaps."""
    switch(pg,'dig')
    for tongue in ('English','Tamil'):
        if tongue=='Tamil': pg.set_viewport_size({'width':1366,'height':768}); pg.click('#tongue'); pg.wait_for_selector('#rail .head [lang=ta]')
        for w,dots in [(w,d) for d in (0,3) for w in (900,1024,1180,1280,1366,1440,1920)]:
            # With the yellow dots too, which appear while a page is open.
            pg.set_viewport_size({'width':w,'height':768}); pg.wait_for_timeout(60); pg.evaluate("n=>['patrol','lab','i4c','notices'].forEach(s=>dot(s,n))",dots)
            for n in ('home','patrol','complaints','cases','lab','i4c','notices','history'):
                pg.evaluate("n=>go(n)",n); pg.wait_for_timeout(40); hit=pg.evaluate(MENU); assert not any(hit),('the menu is cut off or overlaps',tongue,w,dots,n,hit)
    pg.set_viewport_size({'width':1366,'height':768}); pg.click('#tongue'); switch(pg,'officer')
def roles_see_only_their_own_buttons(pg,app):
    menu_fits(pg)
    view(pg,'complaints'); assert pg.is_visible('#review'); switch(pg,'auditor'); view(pg,'complaints'); assert pg.locator('#review,#dismiss,#reason').count()==0 and 'can read but not decide' in text(pg,'.decision') and pg.is_hidden('#importer')
    for n,gone in (('groups','#flagAll'),('i4c','#i4cForm'),('conflicts','#clashForm'),('notices','#noticeForm'),('packages','#packForm'),('money','#moneyPick,#moneyPlay,#wholeAsk,[data-ask]'),('requests','#askForm'),('sources','[data-give],[data-remove]')): view(pg,n); pg.wait_for_selector(f'#view-{n} .page'); pg.wait_for_function('s=>!document.querySelector(s)',arg=','.join(f'#view-{n} {g}' for g in gone.split(','))); pg.wait_for_timeout(300); assert pg.locator(','.join(f'#view-{n} {g}' for g in gone.split(','))).count()==0,n
    view(pg,'history'); pg.wait_for_selector('[name=person]'); pg.select_option('[name=person]','Officer A (practice)'); pg.wait_for_function("()=>[...document.querySelectorAll('.timeline li:not(.dayhead) b:first-child')].every(b=>b.textContent==='Officer A (practice)')")
    pg.click('#startTour'); pg.wait_for_selector('#tour:has-text("1 of 9")'); pg.keyboard.press('Escape'); switch(pg,'admin'); view(pg,'sources'); pg.click('[data-play-file=bank]') if pg.locator('[data-play-file=bank]').count() else None; pg.wait_for_selector('[data-switch=bank]')
def an_administrator_adds_a_person(pg,app):
    switch(pg,'admin'); pg.click('#me'); pg.click('[data-me=people]'); pg.wait_for_selector('#people[open]'); assert pg.locator('[data-person]').count()==5
    pg.fill('#newPerson [name=name]','<b>Mala</b>'); pg.fill('#newPerson [name=username]','mala'); pg.fill('#newPerson [name=password]','first password 1'); pg.click('#newPerson .primary'); pg.wait_for_selector('[data-person] >> nth=5'); assert pg.locator('#people b b').count()==0
    pg.click('#people [data-act=close]'); pg.click('#me'); pg.click('[data-me=out]'); pg.wait_for_selector('.cards'); assert pg.locator('.cards button').count()==5
def real_accounts_from_the_first_start(pg,app):
    app.stop()
    with App(people=False) as own:
        pg.goto(own.url); pg.wait_for_selector('.doors'); pg.click('[data-door=own]'); pg.fill('#oName','Root Person'); pg.fill('#oUser','root'); pg.fill('#oPass','rootroot99'); pg.click('#ownForm .go'); pg.wait_for_selector('#doorMsg:has-text("too easy")'); pg.fill('#oPass','a long pass phrase'); pg.click('#ownForm .go'); pg.wait_for_selector('.hero')
        assert pg.locator('#meMenu [data-as]').count()==0; pg.click('#me'); pg.click('[data-me=people]'); pg.fill('#newPerson [name=name]','Mala'); pg.fill('#newPerson [name=username]','mala'); pg.fill('#newPerson [name=password]','first password 1'); pg.click('#newPerson .primary'); pg.wait_for_selector('[data-person] >> nth=1'); pg.click('#people [data-act=close]')
        pg.click('#me'); pg.click('[data-me=out]'); pg.wait_for_selector('#doorForm'); pg.fill('#dName','mala'); pg.fill('#dPass','wrong wrong'); pg.click('#doorForm .go'); pg.wait_for_selector('#doorMsg:not(:empty)'); pg.fill('#dPass','first password 1'); pg.click('#doorForm .go'); pg.wait_for_selector('#passForm')
        pg.fill('#pOld','first password 1'); pg.fill('#pNew','my own words 22'); pg.click('#passForm .go'); pg.wait_for_selector('.hero'); assert 'Mala' in text(pg,'#me'); pg.reload(); pg.wait_for_selector('.hero')
        own.cookies['']='' ; own.request('POST','/api/v1/session',b'{"username":"mala","password":"my own words 22"}',{'Content-Type':'application/json'}); view(pg,'places'); pg.context.clear_cookies(); pg.click('#rail .set[data-set=history] .head'); pg.wait_for_selector('#doorForm'); assert 'signed out' in text(pg,'#door') and pg.evaluate("document.querySelector('#shell').inert")
        pg.fill('#dName','mala'); pg.fill('#dPass','my own words 22'); pg.click('#doorForm .go'); pg.wait_for_function("()=>document.querySelector('#door').hidden"); pg.wait_for_selector('.timeline'); assert text(pg,'#title')=='History','it forgot the page'
    app.start()
def replies_can_be_added_and_removed(pg,app):
    view(pg,'sources'); pg.wait_for_selector('.conn'); reply=lambda n,d:(pg.click('[data-give=bank]'),pg.set_input_files('#giveFile',{'name':n,'mimeType':'text/csv','buffer':d}))
    reply('bad.csv',b'a,b\n1,2\n'); pg.wait_for_selector('#msg:has-text("needs these columns")'); reply('<b>r.csv',b'UPI ID,Status,Reply number,Reply date,Branch\nneithal.pay1@ybl,Frozen,<i>R1</i>,2026-12-20,Trichy\nnonsense,Frozen,R2,2026-12-20,\n'); pg.wait_for_selector('#noteText:has-text("1 fact read. 1 line left out")'); pg.wait_for_selector('[data-remove]'); assert pg.locator('#view-sources :is(td b,td i)').count()==0
    pg.click('[data-facts=bank]'); pg.wait_for_selector('#facts td:has-text("Tiruchirappalli")'); view(pg,'places'); pg.wait_for_selector('#view-places td:has-text("neithal.pay1@ybl")'); view(pg,'sources'); pg.click('[data-remove]'); pg.wait_for_selector('#noteText:has-text("Removed")'); view(pg,'places'); pg.wait_for_selector('#view-places:has-text("Nothing yet. Add a bank")')
def the_bank_answer_in_the_app(pg,app):
    shown=lambda s:pg.wait_for_selector(s)
    view(pg,'money'); shown('#moneyPick'); shown('.yard:has-text("0 of 22")')
    # A wrong file, then the practice answer, then the same answer again.
    up=lambda n,d:pg.set_input_files('#moneyFile',{'name':n,'mimeType':'text/csv','buffer':d})
    up('list.csv',b'a,b\n1,2\n'); shown('#msg:not(:empty)'); assert '0 of 22' in text(pg,'.yard')
    root=Path(__file__).resolve().parent/'sources'; up('answer.csv',(root/'accounts.csv').read_bytes()); shown('.yard:has-text("5 payment IDs.")'); assert '15 lines read' in text(pg,'#noteText') and 'Where did it go?' in text(pg,'.trail') and text(pg,'#msg')==''
    up('statement.csv',(root/'statements.csv').read_bytes()); shown('#account:has-text("DEMC ··5520")'); assert '88 lines read' in text(pg,'#noteText'); up('again.csv',(root/'statements.csv').read_bytes()); shown('#noteText:has-text("already here")')
    # The whole number: a reason first, the history after, and covered again when you leave it.
    pg.click('#wholeAsk'); pg.fill('#wholeWhy','x'); pg.click('#wholeForm button'); shown('#msg:not(:empty)'); assert pg.locator('.whole.shown').count()==0; pg.fill('#wholeWhy','For the letter to <b>the bank</b>'); pg.click('#wholeForm button'); shown('.whole.shown'); n=text(pg,'.whole.shown b'); assert n.isdigit() and n.endswith('7306') and len(n)>8 and text(pg,'#msg')==''
    pg.click('#wholeHide'); pg.wait_for_selector('.whole.shown',state='detached'); assert n not in pg.content(); pg.click('#wholeAsk'); pg.fill('#wholeWhy','A second look at it'); pg.click('#wholeForm button'); shown('.whole.shown'); pg.click('.bay:has-text("··4821")'); shown('#account h2:has-text("··4821")'); assert n not in pg.content()
    view(pg,'history'); shown('.timeline:has-text("Looked at the full number of account")'); assert 'For the letter to <b>the bank</b>' in text(pg,'.timeline') and n not in pg.content() and pg.locator('.timeline b b,.timeline span b').count()==0
    # The request: made by one person, approved by another, and only then saved.
    view(pg,'money'); pg.click('.bay:has-text("··5520")'); shown('#account [data-ask]'); pg.click('#account [data-ask]'); shown('#sendAsk'); assert pg.is_disabled('#sendAsk'); pg.locator('[name=askItem]').nth(1).uncheck(); pg.fill('#q-law','Placeholder for the legal team'); pg.fill('#q-reference','CR 12/2026'); pg.select_option('#q-approver',label='DIG B (practice), Deputy Inspector General'); shown('#sendAsk:not([disabled])'); pg.click('#sendAsk'); shown('#view-requests .desk:has-text("You cannot approve your own paper")'); assert pg.locator('#view-requests [data-get]').count()==0
    switch(pg,'dig'); pg.wait_for_function("()=>document.querySelector('#navRequests').textContent==='1'"); view(pg,'requests'); shown('#view-requests .desk:has-text("DEMC ··5520")'); pg.click('#view-requests [data-answer=approve]'); shown('#view-requests .ticket'); assert 'give it to the bank only' in text(pg,'#view-requests .ticket')
    with pg.expect_download() as d: pg.click('#view-requests [data-get=zip]')
    z=zipfile.ZipFile(d.value.path()); assert z.testzip() is None and '1-request.docx' in z.namelist(); view(pg,'history'); shown('.timeline:has-text("Approved bank request")')
    # Settling the ID with two accounts moves its ticket into the account the officer trusts.
    view(pg,'money'); shown('.bay.split'); assert pg.locator('.bay.split').count()==1; pg.click('.bay.service'); shown('[data-clash]'); pg.click('[data-clash="kurinji.hr@okicici"]'); shown('.clashname:has-text("One ID, two accounts")'); pg.locator('#clashForm label:has(input[type=radio])').first.click(); pg.fill('#clashForm [name=reason]','The bank wrote again and named this one.'); pg.click('#clashForm .primary'); shown('#noteText:has-text("Settled")'); view(pg,'money'); shown('.bay[data-account] [data-chip="kurinji.hr@okicici"]'); assert pg.locator('.bay.split').count()==0
    switch(pg,'auditor'); view(pg,'money'); shown('.yard:has-text("14 of 22")'); assert pg.locator('#moneyPick,#wholeAsk,#view-money [data-ask]').count()==0
def old_messages_do_not_follow_you(pg,app):
    view(pg,'sources'); pg.click('[data-play-file=bank]'); pg.wait_for_selector('#noteText:has-text("facts read")'); view(pg,'places'); assert text(pg,'#noteText')==''; pg.click('#openSets'); pg.click('#reset'); pg.wait_for_selector('#stats:has-text("6 complaints")')
def excel_with_other_headings(pg,app):
    give(pg,'station.xlsx',xlsx(('Notes',[['hello','x'],['a','b']]),('Complaints',GOOD))); pg.wait_for_selector('#mapping[open]')
    pg.select_option('#mapSheet',label='Complaints (2 rows)'); pg.wait_for_selector('#mapping td:has-text("CC/1")'); assert pg.input_value('#mapping select[name=payee]')=='3'
    pg.select_option('#mapping select[name=story]',''); pg.click('#mapGo'); pg.wait_for_selector('#mapError:not(:empty)'); assert pg.is_visible('#mapping')
    pg.select_option('#mapping select[name=story]','2'); pg.click('#mapGo'); pg.wait_for_selector('#mapping:not([open])',state='attached'); pg.wait_for_selector('#stats:has-text("station.xlsx")')
    view(pg,'complaints'); assert pg.locator('.row').count()==2 and 'வேலை' in pg.locator('#view-complaints').inner_text()+pg.evaluate("state.data[1].story"); view(pg,'groups'); assert '2 complaints linked' in text(pg,'#view-groups')
    give(pg,'station.xlsx',xlsx(('Complaints',GOOD))); pg.wait_for_selector('#mapping[open]'); pg.click('#mapping button[value=cancel]'); assert 'station.xlsx' in text(pg,'#stats')
def bad_lines_and_older_files(pg,app):
    H='id,district,language,story,payee,contact,role,date\n';shot=lambda n: pg.screenshot(path=str(Path(sys.argv[sys.argv.index('--shots')+1])/n)) if '--shots' in sys.argv else None
    view(pg,'complaints'); give(pg,'day1.csv',(H+'D1,Salem,English,Paid gang.one@ybl for a data entry job,,,unknown,2026-12-20\nD2,,English,No district,,,unknown,2026-12-20\nD3,Erode,English,,,,unknown,2026-12-20\nD1,Salem,English,Paid gang.one@ybl for a data entry job,,,unknown,2026-12-20\n').encode())
    pg.wait_for_selector('#mapping[open] .left-lines'); t=text(pg,'#mapping'); assert '3 lines were left out' in t and 'There is no district' in t and 'same line as row 2' in t and 'Nothing to do' in t,t; shot('left.png')
    with pg.expect_download() as d: pg.click('#mapping [data-file]')
    got=d.value.path().read_text(encoding='utf-8-sig'); assert d.value.suggested_filename.startswith('KAVAL-lines-left-out') and got.count('\n')==4 and 'gang.one' not in got,got
    pg.click('#mapping .primary'); pg.wait_for_selector('#mapping',state='hidden'); assert '3 lines were left out' in text(pg,'#noteText') and pg.locator('.row').count()==1
    pg.click('#leftOpen'); pg.wait_for_selector('#mapping[open]'); pg.keyboard.press('Escape'); pg.fill('#reason','Same voice as before'); pg.click('#review'); pg.wait_for_selector('.decision b:has-text("Flagged")')
    # Remember a clue: it needs a reason when it is known to be fine.
    pg.click('.found [data-remember]'); pg.select_option('#rememberClue select','genuine'); pg.click('#rememberClue .primary'); pg.wait_for_selector('#msg:has-text("how you know")'); pg.select_option('#rememberClue select','watch'); pg.fill('#rememberClue [name=reason]','Seen on a poster'); shot('remember.png'); pg.click('#rememberClue .primary'); pg.wait_for_selector('.found .status.s-watching'); assert 'Seen on a poster' in text(pg,'#found') and pg.locator('[data-forget]').count()==1
    # The next day: one complaint comes again, and a new one names the same payment ID.
    give(pg,'day2.csv',(H+'D1,Salem,English,Paid gang.one@ybl for a data entry job and a uniform,,,unknown,2026-12-21\nD9,Theni,English,Loan man wanted a fee at gang.one@ybl,,,unknown,2026-12-21\n').encode()); pg.wait_for_function("()=>state.source==='day2.csv'&&state.knownNow&&document.querySelector('.row .site')")
    assert '1 of these complaints was in an earlier file' in text(pg,'#noteText') and pg.locator('.row:has-text("In an earlier file")').count()==1 and pg.locator('.row:has-text("A clue you watch for")').count()==2,text(pg,'#queue')
    pg.click('.row[data-id=D1]'); t=text(pg,'#again'); assert 'day1.csv' in t and 'The words are different now' in t and 'Flagged for review there by Officer A' in t and 'Same voice as before' in t,t; shot('again.png')
    pg.select_option('#filter','again'); assert pg.locator('.row').count()==1; pg.select_option('#filter','before'); assert pg.locator('.row').count()==2; pg.click('.row[data-id=D9]'); t=text(pg,'#found'); assert 'Previously reported' in t and 'day1.csv' in t,t; shot('known.png')
    pg.locator('.elsewhere [data-far]').first.click(); pg.wait_for_function("()=>state.source==='day1.csv'&&state.selected==='D1'"); assert pg.locator('.row').count()==1
    pg.click('[data-forget]'); pg.wait_for_selector('.found .status.s-watching',state='hidden')
    switch(pg,'auditor'); view(pg,'complaints'); assert pg.locator('[data-remember],[data-forget]').count()==0; switch(pg,'officer')
def evidence_and_wrong_links(pg,app):
    shot=lambda n: pg.screenshot(path=str(Path(sys.argv[sys.argv.index('--shots')+1])/n)) if '--shots' in sys.argv else None
    # One complaint does not belong to the group, then a whole clue does not count. Both can be put back.
    view(pg,'groups'); n=pg.evaluate("state.campaigns[0].complaints.length"); pg.click('[data-cut=out]'); who=pg.input_value('#cutForm select'); pg.click('#cutForm .primary'); pg.wait_for_selector('#msg:has-text("Say why")'); pg.fill('#cutForm [name=reason]','She only passed the number on'); shot('cut.png'); pg.click('#cutForm .primary')
    pg.wait_for_selector('#cuts'); assert who+' stands alone' in text(pg,'#cuts') and 'She only passed' in text(pg,'#cuts') and pg.evaluate("Math.max(...state.campaigns.map(c=>c.complaints.length))")<=n; shot('cuts.png')
    pg.click('[data-put-back]'); pg.wait_for_selector('#cuts',state='detached'); assert pg.evaluate("state.campaigns[0].complaints.length")==n
    clue=pg.locator('[data-cut=clue]').first.get_attribute('data-a').split('|')[1]; pg.locator('[data-cut=clue]').first.click(); pg.fill('#cutForm [name=reason]','The number of a xerox shop'); pg.press('#cutForm [name=reason]','Enter'); pg.wait_for_selector('#cuts'); assert not pg.evaluate("v=>state.campaigns.some(c=>c.keys.some(k=>k.value===v))",clue); pg.click('[data-put-back]'); pg.wait_for_selector('#cuts',state='detached')
    # Evidence beside a website: a file, its fingerprint, and everything in one ZIP.
    view(pg,'lab'); pg.click('[data-site="thamirai-store.example"]'); pg.wait_for_selector('#siteMore .proofs',timeout=40000); pg.click('#siteMore .proofs [data-proof-open]'); pg.set_input_files('#siteMore .proofs [name=file]',files=[{'name':'poster.png','mimeType':'image/png','buffer':b'not a real picture'}]); pg.fill('#siteMore .proofs [name=note]','Photo of the poster'); pg.click('#siteMore .proofs .primary')
    pg.wait_for_selector('#siteMore .prooflist li'); t=text(pg,'#siteMore .proofs'); assert 'poster.png' in t and 'Officer A' in t and pg.locator('#siteMore .proofs form').count()==0,t; pg.locator('#siteMore .proofs').scroll_into_view_if_needed(); shot('proofs.png'); assert pg.locator('.codepics img').count()>=1; pg.locator('.codepics').scroll_into_view_if_needed(); shot('code.png')
    with pg.expect_download() as d: pg.click('#siteMore .proofs a:has-text("Save everything")')
    assert 'thamirai-store.example' in d.value.suggested_filename and any('poster.png' in f for f in zipfile.ZipFile(d.value.path()).namelist())
    pg.click('#siteMore [data-withdraw]'); pg.fill('[data-back] input','Another shop'); pg.click('[data-back] .primary'); pg.wait_for_selector('#siteMore .prooflist .struck'); assert 'Another shop' in text(pg,'#siteMore .proofs')
    # The same box beside a complaint.
    view(pg,'complaints'); pg.wait_for_selector('#caseProofs [data-proof-open]'); pg.click('#caseProofs [data-proof-open]'); pg.fill('#caseProofs [name=reference]','General diary 14'); pg.fill('#caseProofs [name=note]','Bank slip'); pg.click('#caseProofs .primary'); pg.wait_for_selector('#caseProofs .prooflist li'); shot('caseproof.png'); assert 'Kept elsewhere' in text(pg,'#caseProofs')
    view(pg,'history'); t=text(pg,'#view-history'); assert all(w in t for w in ('Said a link is wrong','Put a link back','as evidence to','Withdrew the evidence')),t[:900]
    switch(pg,'auditor'); view(pg,'groups'); assert pg.locator('[data-cut],[data-put-back]').count()==0; view(pg,'complaints'); pg.wait_for_selector('#caseProofs .prooflist li'); assert pg.locator('#caseProofs button').count()==0
def patrol_findings_and_new_kinds(pg,app):
    shot=lambda n: pg.screenshot(path=str(Path(sys.argv[sys.argv.index('--shots')+1])/n)) if '--shots' in sys.argv else None
    view(pg,'patrol'); assert pg.locator('[name=kind]').count()==6; pg.click('.choice:has([value=jobs])'); assert 'real employer' in text(pg,'.beatfoot'); shot('kinds.png'); pg.click('.choice:has([value="10000"])'); pg.click('#beatForm .go'); pg.wait_for_selector('.targetlist',timeout=60000); assert 'jobs scams' in text(pg,'.beattext') and 'gangs found' in text(pg,'.marked'); shot('jobs.png')
    # A finding of an own list is kept, gets its number, and meets the complaint that names the same payment ID.
    pg.set_input_files('#beatFile',files=[{'name':'today.txt','mimeType':'text/plain','buffer':b'Work from home, reviews daily, earn 2000 per day. Registration fee Rs 500 to mullai.store@paytm\nGood morning\n'}]); pg.click('#beatForm .boardend button'); pg.wait_for_selector('.targethead:has-text("mullai.store@paytm")',timeout=60000)
    pg.click('[data-beat-say=kept]'); pg.wait_for_selector('#finds'); assert 'PF-0001' in text(pg,'#finds') and 'PF-0001' in text(pg,'#noteText'); pg.locator('#finds').scroll_into_view_if_needed(); shot('finds.png'); id=pg.get_attribute('#finds [data-on="1"]','data-id'); pg.click('#finds [data-on="1"]'); pg.wait_for_selector(f'#finds :text("Linked to {id}")')
    view(pg,'complaints'); pg.fill('#search',id); pg.click('.row'); pg.wait_for_selector('#caseFinds section'); t=text(pg,'#caseFinds'); assert 'PF-0001' in t and 'Linked.' in t; pg.locator('#caseFinds').scroll_into_view_if_needed(); shot('casefind.png'); pg.click('#caseFinds button'); pg.wait_for_selector('#caseFinds button:has-text("Link to")')
    view(pg,'history'); assert 'Linked the patrol finding PF-0001' in text(pg,'#view-history') and 'Took back the link' in text(pg,'#view-history')
def thousands_of_rows_stay_quick(pg,app):
    H='id,district,language,story,payee,contact,role,date\n';rows=[f'S{i},{["Salem","Erode","Theni"][i%3]},English,Caller {i%97} took Rs {1000+i} for a parcel to shop{i%700}@ybl,,,unknown,2026-12-{1+i%25:02}' for i in range(4000)]
    view(pg,'complaints'); give(pg,'big.csv',(H+'\n'.join(rows)).encode()); pg.wait_for_function("()=>state.data.length===4000",timeout=60000); view(pg,'complaints'); pg.wait_for_function("()=>state.knownNow",timeout=60000)
    assert pg.locator('.row').count()==300; t=pg.evaluate("async()=>{const t=performance.now();for(const id of ['S5','S7','S9'])choose(id);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));return (performance.now()-t)/3}"); print(f'      4,000 complaints: {t:.0f} ms to open one'); assert t<400,t
    pg.evaluate("$('queue').scrollTop=$('queue').scrollHeight"); pg.wait_for_function("()=>document.querySelectorAll('.row').length===600"); pg.evaluate("choose('S3999')"); assert pg.locator('.row[aria-selected=true][data-id=S3999]').count()==1; pg.fill('#search','S39'); assert pg.locator('.row').count()==111,pg.locator('.row').count()
    for n in ('home','groups','places'): view(pg,n); pg.wait_for_timeout(400); assert not text(pg,'#msg'),text(pg,'#msg')
def wrong_files_change_nothing(pg,app):
    for name,data,want in (('a.xlsx',b'hello','Nothing was changed'),('big.xlsx',b'x'*21_500_000,'larger than 20 MB'),('b.csv',b'x,y\n1,2','')):
        pg.evaluate("document.querySelector('#msg').textContent=''"); give(pg,name,data)
        if want: pg.wait_for_selector('#msg:not(:empty)'); assert want in text(pg,'#msg'),text(pg,'#msg')
        else: pg.wait_for_selector('#mapping[open]'); pg.click('#mapGo'); pg.wait_for_selector('#mapError:not(:empty)'); pg.click('#mapping button[value=cancel]')
        assert '62 complaints' in text(pg,'#stats')
def decisions_stay_after_reload(pg,app):
    view(pg,'complaints'); id=pg.get_attribute('.row[aria-selected=true]','data-id'); pg.fill('#reason','Strong match'); pg.click('#review'); pg.wait_for_selector('text=Flagged for review'); pg.reload(); pg.wait_for_selector('.row')
    assert '1 / 62' in text(pg,'#stats') and 'Strong match' in text(pg,'#detail'); pg.wait_for_selector('#log:not([hidden])'); assert 'Flagged' in text(pg,'#log')
    other=pg.context.new_page(); other.goto(app.url+'/ui/index.html#complaints'); other.wait_for_selector('.row'); other.click('#dismiss'); other.wait_for_selector('text=Lead dismissed'); pg.click('#undecide'); pg.wait_for_selector('#msg:not(:empty)')
    assert 'another window' in text(pg,'#msg') and 'Lead dismissed' in text(pg,'#detail'); other.close()
    with pg.expect_download() as d: pg.click('#pack')
    z=zipfile.ZipFile(d.value.path()); assert 'fingerprints.txt' in z.namelist() and json.loads(z.read('complaint.json'))['id']==id
def confirm_kind(pg):
    """The notice gate wants an officer to say what kind of site it is. Then back to the notice."""
    pg.click('[data-kind]'); pg.wait_for_selector('#pfForm'); pg.locator('#pfForm [value=accepted]').check(force=True); pg.click('#pfForm .primary'); pg.wait_for_selector('#jKind .answer:has-text("I agree")'); view(pg,'notices')
def whole_story(pg,app):
    pg.click('.herotext .go'); pg.wait_for_selector('.graph'); pg.click('.node >> nth=0'); pg.wait_for_selector('.story'); pg.click('[data-visit]'); pg.wait_for_selector('#verdict',timeout=45000)
    assert 'Do not trust this site' in text(pg,'#verdict') and 'hiding something' in text(pg,'.stagebox') and 'Checked' in text(pg,'#labResult') and 'Recorded' not in text(pg,'#labResult'),(text(pg,'#verdict')[:300],text(pg,'.stagebox')[:300],text(pg,'#labResult')[:300])
    pg.wait_for_function("()=>{const x=[...document.querySelectorAll('.eyes img')];return x.length>1&&x.every(i=>i.naturalWidth>300)}")
    view(pg,'complaints'); pg.click('#review'); pg.click('#notice'); pg.wait_for_selector('[data-check=rank][data-status=block]'); assert pg.is_disabled('#makeDraft')
    pg.click('#example'); pg.wait_for_selector('[data-check=rank][data-status=pass]'); assert pg.is_disabled('#makeDraft'); confirm_kind(pg); pg.wait_for_selector('#makeDraft:not([disabled])'); pg.click('#makeDraft'); pg.wait_for_selector('#view-notices .desk:has-text("You cannot approve your own paper")'); switch(pg,'dig'); pg.click('#view-notices [data-answer=approve]'); pg.wait_for_selector('#view-notices .ticket'); code=text(pg,'.code')
    with pg.expect_download() as d: pg.click('[data-get=docx]')
    assert d.value.suggested_filename.endswith('-DRAFT.docx') and zipfile.is_zipfile(d.value.path())
    pg.fill('#vCode',code); pg.click('#verifyForm button'); pg.wait_for_selector('#vOut:has-text("Real draft")'); pg.fill('#vCode','AAAA-AAAA-AAAA'); pg.click('#verifyForm button'); pg.wait_for_selector('#vOut:has-text("Not real")')
    view(pg,'proof'); pg.click('#checkChain'); pg.wait_for_selector('#chain:has-text("Unbroken")'); assert 'Approved notice' in text(pg,'#chain') and 'DIG B (practice)' in text(pg,'#chain')
def a_real_site_by_a_person(pg,app):
    """On the pretend internet of fakeweb.py, so nobody outside is visited."""
    web=lambda:app.get('/ui/pretend-web').json()
    pg.fill('.askboard input','two-faces.in:8080'); pg.keyboard.press('Enter'); pg.wait_for_selector('#labYes'); t=text(pg,'#labYes'); assert "this computer's internet address" in t and 'never types' in t and web()==[],t
    pg.click('#labOnly'); pg.wait_for_selector('#verdict'); assert web()==[] and pg.locator('.eyes img').count()==0 and 'not opened' in text(pg,'#labResult').lower().replace('was not opened','not opened'),text(pg,'#labResult')
    pg.fill('#labUrl','http://two-faces.in:8080/'); pg.keyboard.press('Enter'); pg.click('#labGo'); pg.wait_for_selector('.live'); pg.wait_for_selector('#verdict',timeout=45000); t=text(pg,'#labResult'); assert 'Do not trust this site' in t and 'OTP' in t and 'hiding something' in t and len(web())>=2,t[:600]
    pg.wait_for_function("()=>{const x=[...document.querySelectorAll('.eyes img')];return x.length===2&&x.every(i=>i.naturalWidth>300)}")
    pg.fill('#labUrl','http://inside-office.in:8080/'); pg.keyboard.press('Enter'); pg.click('#labGo'); pg.wait_for_selector('#msg:has-text("private network")',timeout=20000); assert pg.locator('#verdict').count()==0,'an old answer stayed on the screen'
    switch(pg,'dig'); view(pg,'rules'); pg.wait_for_selector('.signrow'); pg.locator('.signrow').first.locator('label').first.click(); pg.click('#ruleSave'); pg.wait_for_selector('#noteText:has-text("Saved. New checks")'); pg.reload(); pg.wait_for_selector('#view-rules .signrow,#view-home .hero'); view(pg,'rules'); pg.wait_for_selector('.signrow'); assert pg.locator('.signrow').first.locator('input').first.is_checked()
    pg.click('#openSets'); pg.click('[data-load=demo]') if pg.locator('[data-load=demo]').count() else pg.click('#sets button:has-text("Practice complaints")'); view(pg,'complaints'); pg.wait_for_selector('.row')
    for kind in ('xlsx','csv'):
        with pg.expect_download() as d: pg.click(f'#results [href*="{kind}"],#results [data-results={kind}]')
        assert d.value.suggested_filename.startswith('KAVAL-results-') and d.value.suggested_filename.endswith(kind)
def stopping_the_app_is_explained(pg,app):
    view(pg,'complaints'); app.stop(); pg.click('#review'); pg.wait_for_selector('#msg:has-text("KAVAL has stopped")'); assert 'Not reviewed' in text(pg,'#detail'),'showed a decision that was not saved'
    view(pg,'lab'); pg.fill('#labUrl','https://neithal-lnvest.example/'); pg.keyboard.press('Enter'); pg.wait_for_selector('#msg:has-text("KAVAL has stopped")'); assert pg.locator('#verdict').count()==0,'showed a recording instead of an error'; app.start()
def sets_can_be_switched(pg,app):
    for id,n in (('reset',6),('examples',7),('demo',62)): pg.click('#openSets'); pg.click('#'+id); pg.wait_for_selector(f'#stats:has-text("{n} complaints")')
    pg.click('#openSets'); pg.wait_for_selector('[data-batch] >> nth=2'); pg.click('[data-batch]:has-text("Six linked")'); pg.wait_for_selector('#stats:has-text("6 complaints")'); assert '#' not in text(pg,'#noteText')
def the_daily_search_on_the_page(pg,app):
    # The pretend record of qa/fakeweb.py stands in for the real one. Nothing here reaches another computer.
    slow=lambda each=0:app.post('/ui/pretend-web/record',{'mode':'slow' if each else '','left':0,'after':0,'each':each}); app.post('/api/v1/samples/demo')
    pg.reload(); pg.wait_for_selector('.hero'); view(pg,'patrol')
    # Setting it up takes a yes. Cancel and a missing tick change nothing.
    pg.click('#dailySet'); assert 'opens none of those websites' in text(pg,'#daily') and 'internet address' in text(pg,'#daily') and not pg.is_checked('[name=yes]'); pg.click('#dailyNo'); pg.click('#dailySet'); pg.click('#dailyForm .primary'); assert 'Tick the yes' in text(pg,'#msg') and not app.get('/api/v1/daily').json()['plan']['on']
    pg.check('[name=yes]'); pg.uncheck('[name=kinds][value=trading]'); pg.uncheck('[name=kinds][value=banking]'); pg.click('#dailyForm .primary'); assert 'at least one kind' in text(pg,'#msg'); pg.check('[name=kinds][value=trading]'); pg.check('[name=kinds][value=banking]'); pg.select_option('[name=hour]',str((datetime.now(timezone(timedelta(hours=5.5))).hour+3)%24)); pg.click('#dailyForm .primary'); pg.wait_for_selector('#dailyOff'); assert 'searches every day' in text(pg,'#daily') and 'Officer A' in text(pg,'#daily')
    # By hand: the board asks first, Not now goes nowhere, and a stopped search keeps an even share.
    pg.click('.choice:has([value=new])'); pg.click('#beatForm .boardend button'); assert 'This goes online' in text(pg,'#beatYes'); pg.click('#beatNotNow'); assert app.get('/ui/pretend-web/record').json()==[]
    slow(1); pg.click('#beatForm .boardend button'); pg.click('#beatYes .choice:has([value=all])'); pg.click('#beatYes .go'); pg.wait_for_function("()=>+document.querySelector('#gate0').textContent.replace(/,/g,'')>500",timeout=60000); assert pg.is_hidden('#daily') and 'Reading new website names' in text(pg,'.beatboard'); pg.click('#beatStop'); pg.wait_for_selector('.targetlist',timeout=30000); assert 'stopped the search early' in text(pg,'.beatfoot') and 'about 1 of every' in text(pg,'.beatfoot') and 'names of new websites' in text(pg,'.beattext') and 'Entry' not in text(pg,'#beatList')
    # The timer finds something while the officer reads another page: a dot on the menu, a line on Today, and one press opens it.
    view(pg,'home'); assert text(pg,'#navPatrol')==''; slow(); app.post('/ui/pretend-web/clock',{'add':86400}); pg.wait_for_function("()=>document.querySelector('#navPatrol').textContent>0",timeout=60000); assert pg.locator('#rail [data-set=patrol] .wait').count()==1 and 'from the search of new websites' in text(pg,'#firstList'); pg.click('[data-daily=new]'); pg.wait_for_selector('#view-patrol:not([hidden]) .targetlist'); pg.wait_for_function("()=>!document.querySelector('#navPatrol').textContent"); assert pg.locator('#daily.fresh').count()==0
    t=pg.locator('.target.open'); assert t.locator('[data-beat-site]').count()==1; pg.click('[data-beat-say=kept]'); pg.wait_for_selector('[data-beat-show=kept]')
    # It fits every width, in Tamil too. An auditor sees it and cannot change it.
    for w,h in ((390,844),(820,1100),(1366,768),(1920,1080)):
        pg.set_viewport_size({'width':w,'height':h}); pg.click('#dailySet'); pg.wait_for_timeout(80); assert pg.evaluate('document.documentElement.scrollWidth-innerWidth')<=1,w; pg.click('#dailyNo')
    pg.set_viewport_size({'width':1366,'height':768}); switch(pg,'auditor'); view(pg,'patrol'); pg.wait_for_selector('#daily h2'); assert pg.locator('#dailySet,#dailyOff,#dailyStop').count()==0
    view(pg,'history'); pg.wait_for_selector('.timeline li'); h=text(pg,'.timeline'); assert all(x in h for x in ('Turned on the daily search','Stopped a search of new websites','Daily search for Officer A','names of new websites for trading','Read what the search')),h[:900]
    # The administrator switches the connection off. The officer sees why nothing happens.
    switch(pg,'admin'); view(pg,'sources'); pg.click('[data-switch=record]'); pg.wait_for_selector('[data-conn=record]:has-text("switched this off")'); switch(pg,'officer'); view(pg,'patrol'); pg.wait_for_selector('#daily:has-text("switched this connection off")'); assert pg.locator('#dailySet').count()==0
def a_patrol_is_saved(pg,app):
    app.post('/api/v1/samples/demo'); pg.reload(); pg.wait_for_selector('.hero'); view(pg,'patrol'); pg.click('.choice:has([value=banking])'); pg.click('.choice:has([value="100000"])'); pg.click('#beatForm .go'); pg.wait_for_selector('.targetlist',timeout=60000); first=text(pg,'.target.open .who b')
    pg.click('[data-beat-say=kept]'); pg.wait_for_selector('[data-beat-show=kept]'); second=text(pg,'.target.open .who b'); assert second!=first; pg.click('.target.open [data-beat-no]'); pg.fill('.beatno input','A real centre'); pg.keyboard.press('Enter'); pg.wait_for_selector('[data-beat-show=no]')
    pg.reload(); pg.wait_for_selector('.pastbeats'); assert '100,000 lines' in text(pg,'.pastbeats') and pg.locator('.target').count()==0; pg.click('.pastbeats button'); pg.wait_for_selector('.targetlist'); pg.click('[data-beat-show=kept]'); assert text(pg,'.target.open .who b')==first and 'Kept for checking as PF-0001 by Officer A' in text(pg,'.target.open'); pg.click('[data-beat-show=no]'); assert 'A real centre' in text(pg,'.target.open')
    # someone else answers first
    pg.click('[data-beat-show=look]'); p=app.get('/api/v1/patrols').json()['patrols'][0]['id']; t=pg.get_attribute('.target.open','data-target'); app.use('dig'); assert app.post(f'/api/v1/patrols/{p}/targets/{t}',{'state':'kept','expectedVersion':0}).status==200; app.use('officer'); pg.click('[data-beat-say=kept]'); pg.wait_for_selector('#msg:has-text("Someone else answered")'); assert text(pg,'[data-beat-show=kept]').endswith('2')
    view(pg,'history'); pg.wait_for_selector('.timeline [data-kind=patrol]'); assert 'Patrolled Practice pile for banking' in text(pg,'.timeline') and 'is not a scam. A real centre' in text(pg,'.timeline')
    # a reload in the middle of a patrol finds it again, and a large file arrives in pieces
    view(pg,'patrol'); pg.click('.choice:has([value="1000000"])'); pg.click('#beatForm button'); pg.wait_for_selector('#beatStop'); pg.wait_for_timeout(700); pg.reload(); pg.wait_for_selector('#beatStop'); pg.wait_for_selector('.targetlist',timeout=90000); assert '1,000,000' in text(pg,'.gantry')
    f=app.data/'long list.csv'; f.write_text('id,post\n'+''.join(f'{i},"SEBI approved broker. Deposit to a.b{i%7}@ybl. {i}"\n' for i in range(120000)),encoding='utf8'); assert f.stat().st_size>6_000_000; pg.set_input_files('#beatFile',str(f)); pg.click('#beatForm button.again'); pg.wait_for_selector('.beattext h2:has-text("7 targets")',timeout=60000); assert 'the column post' in text(pg,'.beatfoot') and 'deleted its copy' in text(pg,'.beatfoot')
    switch(pg,'auditor'); view(pg,'patrol'); pg.wait_for_selector('.pastbeats'); assert pg.locator('#beatForm').count()==0 and 'not start one' in text(pg,'.beatboard'); pg.click('.pastbeats button'); pg.wait_for_selector('.targetlist'); assert pg.locator('[data-beat-say],[data-beat-no]').count()==0
def police_case(pg,app):
    folder=new_folder(**{'CDR one__csv':calls()+'9000061001,Voice OUT,9000061900,31/02/2026,10:00:00,5,T-1,1\n','letter__txt':'Dear Sir,\n','old__xls':bytes.fromhex('d0cf11e0a1b11ae1')})
    pg.click('#rail [data-set=cases] .head'); pg.wait_for_selector('[data-act=new]'); pg.click('[data-act=new]'); pg.wait_for_selector('#walk [data-walk]'); pg.fill('#newCase [name=number]','77/2026'); pg.fill('#newCase [name=station]','Practice Station'); pg.fill('#newCase [name=district]','Salem'); pg.fill('#newCase [name=folder]','C:\\'); pg.click('#newCase .primary'); pg.wait_for_selector('#caseMsg:has-text("whole drive")'); assert focus(pg)=='folder'
    pg.fill('#newCase [name=folder]',str(folder)); pg.click('#newCase .primary'); pg.wait_for_selector('.filetable'); assert pg.is_hidden('#caseBox') and pg.locator('.filetable tbody tr').count()==3 and pg.locator('[name=pick]').count()==2 and 'Cannot be read' in text(pg,'.filetable')
    pg.click('[data-act=read]'); pg.wait_for_selector('.casenums'); pg.click('#tab-files'); assert '1 file read, 1 not read' in text(pg,'#noteText') and 'Not read' in text(pg,'.filetable'); pg.click('[data-refused]'); pg.wait_for_selector('#caseBox[open]'); assert '31/02/2026' in text(pg,'#caseBox'); pg.keyboard.press('Escape')
    # The practice case: a letter says what is missing, and every paper can be saved.
    pg.click('[data-act=back]'); pg.click('[data-act=practice]'); pg.wait_for_selector('#caseStrip'); pg.fill('#caseQ','write a letter to airtel for 90000 71900'); pg.press('#caseQ','Enter'); pg.click('.said.new [data-fill]'); assert pg.input_value('#casePaper [name=things]')=='9000071900' and 'Airtel' in pg.input_value('#casePaper [name=to]')
    pg.click('#casePaper .primary'); pg.wait_for_selector('#casePaper [name=law][aria-invalid]'); assert 'legal power' in text(pg,'#paperMsg'); pg.fill('#casePaper [name=law]','Practice power 1'); pg.select_option('#casePaper [name=lang]','ta'); pg.click('#casePaper .primary'); pg.wait_for_selector('.paperlist li')
    for end,start in (('docx',b'PK'),('pdf',b'%PDF'),('txt',b'\xef\xbb\xbf')):
        with pg.expect_download() as d: pg.click(f'[data-save$=".{end}"]')
        assert Path(d.value.path()).read_bytes().startswith(start) and d.value.suggested_filename.endswith(end)
    pg.click('#tab-ask'); pg.fill('#caseQ','Who are the top 10 contacts?'); pg.click('#caseQuestion .go'); pg.wait_for_selector('.said.new .facts-table'); pg.click('.said.new [data-line]'); pg.wait_for_selector('#caseBox .here'); assert 'SHA-256' in text(pg,'#caseBox'); pg.keyboard.press('Escape'); pg.click('#tab-papers'); pg.check('#casePaper [value=report]',force=True); pg.check('#casePaper [name=answers]'); pg.click('#casePaper .primary'); pg.wait_for_selector('.paperlist li >> nth=1'); assert 'Investigation report' in text(pg,'.paperlist')
    pg.reload(); pg.wait_for_selector('.bay'); pg.click('.bay:has-text("118/2026")'); pg.wait_for_selector('.said >> nth=1')
    # Another person, another list. The administrator has no such page, and the history tells it in words.
    switch(pg,'admin'); assert pg.is_hidden('#rail [data-set=cases]'); view(pg,'cases') if not pg.evaluate("location.hash==='#cases'") else None; pg.wait_for_selector('#view-cases:has-text("for officers and supervisors")'); assert '118/2026' not in text(pg,'#view-cases')
    switch(pg,'dig'); pg.evaluate("go('cases')"); pg.wait_for_selector('.bay >> nth=2'); assert 'Officer A' in text(pg,'.bays'); view(pg,'history'); pg.wait_for_selector('.timeline li'); t=text(pg,'.timeline'); assert 'Asked case 118/2026' in t and 'Made the paper' in t and 'undefined' not in t and 'airtel' not in t.lower(),t[:600]
def the_next_person_sees_nothing_of_the_last(pg,app):
    # The new page is held back for two seconds. In that time nothing of the officer's case or account may be readable.
    view(pg,'cases'); pg.click('[data-act=practice]'); pg.wait_for_selector('#caseStrip'); assert '118/2026' in text(pg,'#view-cases')
    slow=lambda r:(time.sleep(2),r.continue_()); pg.route('**/api/v1/batches*',slow); pg.click('#me'); pg.click('#meMenu [data-as=admin]'); pg.wait_for_function("()=>me?.username==='admin'&&document.querySelector('#door').hidden")
    assert '118/2026' not in pg.evaluate("document.querySelector('#view-cases').textContent"); pg.wait_for_selector('#view-cases:has-text("for officers and supervisors")'); assert '118/2026' not in pg.content(); pg.unroute('**/api/v1/batches*',slow)
    # A question sent in the gap between two people is answered "please sign in", and late. The door must not come back over the new person.
    switch(pg,'officer'); hold=lambda r:(time.sleep(1.5),r.continue_()) if r.request.method=='GET' else r.continue_(); pg.route('**/api/v1/session',hold)
    pg.evaluate("()=>{const out=Api.signOut;Api.signOut=async()=>{const x=await out();fetch('/api/v1/batches');Api.batches().catch(()=>{});await new Promise(r=>setTimeout(r,400));return x}}"); switch(pg,'dig'); pg.wait_for_timeout(2500)
    assert pg.evaluate("[me?.username,document.querySelector('#door').hidden,document.querySelector('#top').inert]")==['dig',True,False] and text(pg,'#msg')==''; pg.unroute('**/api/v1/session',hold); pg.reload(); pg.wait_for_selector('#me:not([hidden])')
    # A slow answer about a case of the officer never lands on the page of somebody else.
    switch(pg,'officer'); view(pg,'cases'); pg.wait_for_selector('.bay'); wait=lambda r:(time.sleep(2.5),r.continue_()); pg.route('**/api/v1/dossiers/*',wait); pg.click('.bay >> nth=0'); switch(pg,'admin'); pg.wait_for_timeout(3500)
    assert pg.evaluate('caseNow')is None and '118/2026' not in pg.content() and text(pg,'#msg')==''; pg.unroute('**/api/v1/dossiers/*',wait)
    # A full account number that an officer uncovered is covered again for the next person.
    switch(pg,'officer'); view(pg,'sources'); pg.click('[data-play-file=accounts]'); pg.wait_for_selector('#noteText:has-text("read")'); view(pg,'money'); pg.click('.bay:has-text("··7306")'); pg.click('#wholeAsk'); pg.fill('#wholeWhy','For the letter to the bank'); pg.click('#wholeForm button'); pg.wait_for_selector('.whole.shown'); n=text(pg,'.whole.shown b'); assert n.isdigit() and len(n)>8
    switch(pg,'dig'); pg.wait_for_selector('#view-money .bay'); assert n not in pg.content() and pg.locator('.whole.shown').count()==0
def the_screen_locks(pg,app):
    pg.click('#rail [data-set=cases] .head'); pg.click('[data-act=practice]'); pg.wait_for_selector('#caseStrip'); pg.click('#tab-files'); pg.click('#me'); assert 'after 30 minutes' in text(pg,'#meMenu'); pg.click('[data-me=lock]'); pg.wait_for_selector('#door [data-open]'); assert 'the screen is locked' in text(pg,'#door') and app.request('GET','/api/v1/dossiers',headers={'Cookie':'; '.join(f"{c['name']}={c['value']}" for c in pg.context.cookies())}).status==401
    pg.click('#door [data-open]'); pg.wait_for_selector('#door',state='hidden'); assert pg.is_visible('.filetable'),'the page was lost behind the lock'
    # Nobody touches the page for half an hour.
    pg.evaluate('usedAt=Date.now()-31*6e4'); pg.wait_for_selector('#door [data-open]',timeout=9000); pg.click('[data-door=other]'); pg.wait_for_selector('.cards'); pg.click('[data-as=dig]'); pg.wait_for_selector('#door',state='hidden'); assert pg.locator('.filetable').count()==0,'a case stayed open for the next person'
    switch(pg,'admin'); pg.click('#me'); pg.click('[data-me=people]'); pg.wait_for_selector('#lockTime'); pg.select_option('#lockTime','10'); pg.wait_for_selector('#people:has-text("Saved")'); assert app.use('admin').get('/api/v1/people').json()['lock']==10
def tour_in_the_app(pg,app):
    pg.click('#startTour')
    for i in range(14): pg.wait_for_selector(f'#tour:has-text("{i+1} of 14")'); pg.wait_for_selector('.spot',timeout=20000); pg.click('#tourNext')
    assert pg.is_hidden('#tour')
    # Someone in a hurry presses Next without waiting for the website check to finish.
    pg.click('#startTour')
    for i in range(13): pg.click('#tourNext')
    pg.wait_for_selector('.scores.spot'); pg.wait_for_function("()=>document.querySelectorAll('.spot').length===1"); assert text(pg,'#title')=='Proof'; pg.click('#tourStop'); assert pg.is_hidden('#tour') and pg.locator('.spot').count()==0
def a_new_address_wins(pg,app):
    view(pg,'lab'); pg.click('[data-site="neithal-lnvest.example"]'); pg.wait_for_selector('.live'); pg.fill('#labUrl','onlinesbi.sbi'); pg.keyboard.press('Enter'); pg.wait_for_selector('#labYes:has-text("onlinesbi.sbi")'); pg.click('#labOnly'); pg.wait_for_selector('#verdict'); first=text(pg,'#verdict')
    for _ in range(300):
        done=[c for c in app.get('/api/v1/lab/captures').json() if 'neithal-lnvest' in c['url']]
        if done: break
        pg.wait_for_timeout(200)
    assert done,'the older check was lost'; pg.wait_for_timeout(1500); assert 'onlinesbi.sbi' in text(pg,'#verdict') and text(pg,'#verdict')==first and pg.locator('.eyes img').count()==0,'the older check took over the page'
    pg.fill('#labUrl','not an address'); pg.keyboard.press('Enter'); pg.wait_for_selector('[data-past]'); pg.click('[data-past]'); pg.wait_for_selector('#verdict:has-text("Do not trust this site")')
def visit(app,*sites):
    for s in sites: assert app.post('/api/v1/lab/visits',{'url':'https://'+s}).status in (200,201),s
def every_website_in_one_table(pg,app):
    import openpyxl
    visit(app,'neithal-lnvest.example/login','theni-coffee.example/','thamirai-store.example/'); view(pg,'sites'); pg.wait_for_selector('.sitelist'); row=lambda h:f'.sitelist article:has([data-site-open="{h}"])'
    assert '%' in text(pg,row('neithal-lnvest.example')) and 'Previously reported' in text(pg,row('neithal-lnvest.example')) and 'Low' in text(pg,row('theni-coffee.example')) and 'not a measure of guilt' in text(pg,'#view-sites .lead')
    pg.fill('#siteFind','investment'); assert pg.locator('.sitelist article').count()==1; pg.fill('#siteFind','no such thing'); assert 'No website fits' in text(pg,'#siteRows'); pg.fill('#siteFind',''); pg.click('[data-show=closed]'); assert 'Not opened yet' in text(pg,'.sitelist') and 'theni-coffee' not in text(pg,'.sitelist'); pg.click('[data-show=all]')
    pg.click(row('thamirai-store.example')+' [data-site-open]'); pg.wait_for_selector('#jKind #pfForm'); p=app.get('/api/v1/sites/thamirai-store.example').json(); assert f"{p['percent']}%" in text(pg,'.stone') and f"{p['count']} of {p['checks']}" in text(pg,'.stone') and p['note'] in text(pg,'.milestone')
    assert pg.locator('.fence i').count()==len(p['flags'])==45 and pg.locator('.fence i.yes').count()==p['count']==pg.locator('.flags li').count() and all(f['label'] in text(pg,'#jFlags') for f in p['flags'] if f['state']=='yes')
    t=text(pg,'#jWho'); assert all(x in t for x in (p['about']['registrar'],p['about']['ips'][0],p['about']['asn'],p['about']['ns'][0],p['about']['hosting'])); t=text(pg,'#jMoney'); assert 'Selvi Traders' in t and 'Not identified' in t and '9000005502@ybl' in t
    # The officer chooses another kind. Without a remark nothing is saved.
    first=pg.locator('.flags li').first; first.locator('[data-said=confirmed]').click(); pg.locator('.flags li').last.locator('[data-said=rejected]').click(); pg.locator('#pfForm [value=changed]').check(force=True); pg.select_option('#pfForm [name=type]','phishing'); pg.click('#pfForm .primary'); pg.wait_for_selector('#msg:has-text("short remark")')
    pg.fill('#pfForm textarea','It copies a known <b>shop</b>'); pg.click('#pfForm .primary'); pg.wait_for_selector('#jKind .answer:has-text("Another kind")'); t=text(pg,'#jKind'); assert 'It copies a known <b>shop</b>' in t and 'Officer A (practice)' in t and pg.locator('#jKind .answer b b').count()==0; q=app.get('/api/v1/sites/thamirai-store.example').json()
    assert q['percent']<p['percent'] and q['saidType']['id']=='phishing' and f"{q['percent']}%" in text(pg,'.stone') and 'Marked wrong' not in text(pg,'#jFlags') and pg.locator('.flags .struck').count()==1
    view(pg,'sites'); pg.wait_for_selector(row('thamirai-store.example')+':has-text("Said by an officer")')
    with pg.expect_download() as d: pg.click('#view-sites a[href*=xlsx]')
    s=openpyxl.load_workbook(io.BytesIO(open(d.value.path(),'rb').read())).worksheets[0]; cells=[[str(c or '') for c in r] for r in s.iter_rows(values_only=True)]; mine=[r for r in cells if 'thamirai-store.example' in r]; assert len(mine)==1 and any('phishing' in c.lower() for c in mine[0]),mine
    switch(pg,'auditor'); view(pg,'sites'); pg.wait_for_selector('.sitelist'); pg.click(row('thamirai-store.example')+' [data-site-open]'); pg.wait_for_selector('#jKind'); assert pg.locator('#pfForm,.yesno,#pfWatch').count()==0 and 'can read this but not answer' in text(pg,'#jKind')
def a_watched_site_warns_on_every_page(pg,app):
    h='vaigai-gold.example'; visit(app,h+'/'); view(pg,'sites'); pg.wait_for_selector('.sitelist'); pg.click(f'[data-site-open="{h}"]'); pg.wait_for_selector('#pfWatch'); assert 'looked at it once' in text(pg,'#jTime'); pg.click('#pfWatch button'); pg.wait_for_selector('#jTime .answer.good'); assert 'every minute' in text(pg,'#jTime') and 'only while KAVAL is open' in text(pg,'#jTime') and 'Under monitoring' in text(pg,'.statusrow')
    c=sqlite3.connect(app.data/'kaval.db',timeout=20); c.execute('UPDATE watches SET next=0'); c.commit(); c.close(); until=time.time()+25
    while not app.get('/api/v1/sites').json()['alerts'] and time.time()<until: time.sleep(.4)
    pg.wait_for_selector('#jTime .looks .big',timeout=15000); assert 'Payment ID' in text(pg,'#jTime') and 'Timed' in text(pg,'#jTime')
    pg.wait_for_function("()=>document.querySelector('#navSites').textContent==='1'"); view(pg,'home'); pg.wait_for_selector('#firstList [data-site]:has-text("changed")'); view(pg,'sites'); pg.wait_for_selector('.alerts h2:has-text("1 website changed")'); assert h in text(pg,'.alerts'); pg.click('[data-seen]'); pg.wait_for_selector('.alerts.calm'); assert text(pg,'#navSites')=='' and 'Read by Officer A (practice)' in text(pg,'.alerts')
    pg.click(f'.sitelist [data-site-open="{h}"]'); pg.wait_for_selector('#pfStop'); pg.click('#pfStop'); pg.wait_for_selector('#pfWatch'); assert not app.get('/api/v1/sites/'+h).json()['watch'] or app.get('/api/v1/sites/'+h).json()['watch']['state']=='off'
    view(pg,'history'); pg.wait_for_selector('.timeline'); t=text(pg,'.timeline'); assert all(x in t for x in ('Asked KAVAL to look at','every minute, until','vaigai-gold.example changed: ','Read the warning about','stopped looking at')),t[:900]
def the_office_sets_its_own_red_flags(pg,app):
    visit(app,'neithal-lnvest.example/login','thamirai-store.example/'); view(pg,'rules'); pg.click('[data-tab=flags]'); pg.wait_for_selector('.ownform'); pg.locator('[name=flag-two-faces][value="0"]').check(force=True); assert pg.locator('#flagSave').count()==0 and 'Only a supervisor' in text(pg,'#ruleSide') and pg.locator('.flagif .moved').count()>=1
    switch(pg,'dig'); view(pg,'rules'); pg.wait_for_selector('.ownform'); was=app.get('/api/v1/sites/thamirai-store.example').json(); own=lambda k:f'[data-own={k}] form '
    pg.click(own('flags')+'button'); pg.wait_for_selector('#msg:has-text("at least one word")'); pg.fill(own('flags')+'[name=name]','Scan and pay'); pg.fill(own('flags')+'[name=rest]','scan and pay, send the picture'); pg.click(own('flags')+'button'); pg.wait_for_selector('[data-own=flags] li'); assert text(pg,'#msg')==''
    pg.fill(own('barred')+'[name=name]','Fast Checkout'); pg.fill(own('barred')+'[name=rest]','fastcheckout-pg.example'); pg.keyboard.press('Enter'); pg.wait_for_selector('[data-own=barred] li')
    pg.locator('[name=flag-odd-method][value="3"]').check(force=True); pg.evaluate("()=>{const r=document.querySelector('[name=level-medium]');r.value=60;r.dispatchEvent(new Event('input',{bubbles:true}))}"); assert '60%' in text(pg,'.dial:has([name=level-critical])'),'a lower level may not pass a higher one'
    pg.click('#flagBack'); pg.wait_for_function("()=>!document.querySelector('[data-own=flags] li')"); pg.fill(own('flags')+'[name=name]','Scan and pay'); pg.fill(own('flags')+'[name=rest]','scan and pay'); pg.click(own('flags')+'button'); pg.fill(own('barred')+'[name=name]','Fast Checkout'); pg.fill(own('barred')+'[name=rest]','fastcheckout-pg.example'); pg.click(own('barred')+'button'); pg.wait_for_selector('[data-own=barred] li'); pg.click('#flagSave'); pg.wait_for_selector('#noteText:has-text("Saved")')
    now_=app.get('/api/v1/sites/thamirai-store.example').json(); yes={f['id'] for f in now_['flags'] if f['state']=='yes'}; assert {'own-scan-and-pay','unapproved-gateway'}<=yes and now_['percent']>was['percent'],(yes,was['percent'],now_['percent'])
    view(pg,'sites'); pg.wait_for_selector('.sitelist'); pg.click('[data-site-open="thamirai-store.example"]'); pg.wait_for_selector('#jFlags:has-text("Scan and pay")'); assert 'Yes' in text(pg,'#jMoney .sheet>div:has-text("Company not approved")'); view(pg,'history'); pg.wait_for_selector('.timeline'); assert 'red flags' in text(pg,'.timeline').lower()
def full_guide_opens(pg,app):
    view(pg,'guide')
    with pg.context.expect_page() as new: pg.click('.fullguide')
    g=new.value;bad=[];g.on('console',lambda m:bad.append(m.text) if m.type=='error' else None);g.reload();g.wait_for_load_state()
    broken=g.evaluate("()=>[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)")
    assert 'simple guide' in g.title() and g.locator('img').count()==(Path(__file__).resolve().parents[1]/'guide/KAVAL-Guide.html').read_text(encoding='utf8').count('<img')>=27 and not broken and not bad,(g.title(),broken,bad)
    assert g.evaluate("()=>[...document.querySelectorAll('a[href^=\"#\"]')].every(a=>document.querySelector(a.getAttribute('href')))") and g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"); g.close()
def local_ai(pg,app):
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGB',(620,300),'#e7f7dd');d=ImageDraw.Draw(im);f=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',27);d.multiline_text((26,40),'Your profit is ready.\nTo withdraw, pay the release fee\nto neithal.pay1@ybl\nCall 90000 01101 now.',fill='#111',font=f,spacing=14);b=io.BytesIO();im.save(b,'PNG')
    view(pg,'check'); pg.set_input_files('#tryFile',{'name':'chat.png','mimeType':'image/png','buffer':b.getvalue()}); pg.wait_for_selector('#tryNote:has-text("Check the words")',timeout=115000); t=pg.input_value('#tryBox'); print('      AI read:',t.replace('\n',' / ')); assert 'neithal.pay1@ybl' in t and '90000 01101' in t and 'Pay more to get money out' in text(pg,'#tryAnswer')
    view(pg,'lab'); pg.click('[data-site="neithal-lnvest.example"]'); pg.wait_for_selector('#readPage',timeout=20000); pg.click('#readPage'); pg.wait_for_selector('#aiForm table',timeout=60000); print('      AI form:',' | '.join(text(pg,'#aiForm').split('\n')[1:]))
    # A question KAVAL's own rules do not understand: the AI may add one button. It never adds an answer.
    view(pg,'cases'); pg.click('[data-act=practice]'); pg.wait_for_selector('#caseStrip'); pg.fill('#caseQ','show me the people he talks to every day'); pg.press('#caseQ','Enter'); pg.wait_for_selector('.said.new .tries',timeout=60000); print('      AI button:',text(pg,'.said.new .tries button:last-child')); assert 'guess by the AI' in text(pg,'.said.new') and pg.locator('.said.new table').count()==0
    pg.click('.said.new .tries button:last-child'); pg.wait_for_selector('.said.new .facts-table'); assert 'guess by the AI' not in text(pg,'.said.new')
RUN={the_daily_search_on_the_page:('qa/fakeweb.py',),a_real_site_by_a_person:('qa/fakeweb.py',)}
ALL=[police_case,the_screen_locks,a_patrol_is_saved,the_daily_search_on_the_page,whole_story,a_real_site_by_a_person,stopping_the_app_is_explained,decisions_stay_after_reload,excel_with_other_headings,bad_lines_and_older_files,evidence_and_wrong_links,patrol_findings_and_new_kinds,thousands_of_rows_stay_quick,wrong_files_change_nothing,sets_can_be_switched,the_bank_answer_in_the_app,tour_in_the_app,a_new_address_wins,full_guide_opens,roles_see_only_their_own_buttons,real_accounts_from_the_first_start,every_website_in_one_table,a_watched_site_warns_on_every_page,the_office_sets_its_own_red_flags,replies_can_be_added_and_removed,old_messages_do_not_follow_you,an_administrator_adds_a_person,the_next_person_sees_nothing_of_the_last]
if '--ai' in sys.argv: ALL=[local_ai]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);names=[x for x in sys.argv[1:] if x.isidentifier()];failed=0;todo=[t for t in ALL if t.__name__ in names] if names else ALL[part-1::parts]
    with sync_playwright() as p:
        br=p.chromium.launch()
        for t in todo:
            with App(run=RUN.get(t,('-m','core.service'))) as app:
                cx=br.new_context(viewport={'width':1366,'height':768},accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(20000);bad=[]
                pg.on('pageerror',lambda x:bad.append(str(x)));pg.on('request',lambda r:bad.append('outside request '+r.url) if not r.url.startswith(('http://127.0.0.1:','blob:','data:')) else None)
                try: pg.goto(app.url);pg.click('[data-as=officer]');pg.wait_for_selector('#view-home .hero');t(pg,app);assert not bad,bad;print('PASS ',t.__name__.replace('_',' '))
                except Exception as x: failed+=1;print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:600],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1])
                finally: cx.close()
        br.close()
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
