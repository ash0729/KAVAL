"""Uses the real app in a real browser, start to finish. Run: python qa/app_browser.py [--part 1/3] [--ai]"""
import io,json,sys,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from playwright.sync_api import sync_playwright
from qa.client import App,go_to
from qa.test_service import GOOD,xlsx
def text(pg,s): return pg.inner_text(s)
def view(pg,n): go_to(pg,n); pg.wait_for_selector(f'#view-{n}:not([hidden])')
def give(pg,name,data): pg.set_input_files('#file',{'name':name,'mimeType':'application/octet-stream','buffer':data})
def switch(pg,who): pg.click('#me'); pg.click(f'#meMenu [data-as={who}]'); pg.wait_for_function("n=>me?.username===n&&document.querySelector('#door').hidden",arg=who); pg.wait_for_timeout(300)
MENU="""()=>{const B=s=>{const x=[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>e.getBoundingClientRect());return x.length?[Math.min(...x.map(b=>b.left)),Math.max(...x.map(b=>b.right))]:[1e9,0]},h=B('#rail .head'),t=B('.tools>*'),p=B('#rail .pages a'),s=B('#stats>*'),room=innerWidth-parseFloat(getComputedStyle(document.querySelector('.mast')).paddingRight);return [h[1]>t[0],t[1]>room+1,p[1]>s[0],document.querySelector('#me').hidden]}"""
def menu_fits(pg):
    """In English and in Tamil, for the person with the longest rank, nothing in the top bar is cut off or overlaps."""
    switch(pg,'dig')
    for tongue in ('English','Tamil'):
        if tongue=='Tamil': pg.set_viewport_size({'width':1366,'height':768}); pg.click('#tongue'); pg.wait_for_selector('#rail .head [lang=ta]')
        for w in (900,1024,1180,1280,1366,1440,1920):
            pg.set_viewport_size({'width':w,'height':768}); pg.wait_for_timeout(60)
            for n in ('home','complaints','lab','i4c','notices','history'):
                pg.evaluate("n=>go(n)",n); pg.wait_for_timeout(40); hit=pg.evaluate(MENU); assert not any(hit),('the menu is cut off or overlaps',tongue,w,n,hit)
    pg.set_viewport_size({'width':1366,'height':768}); pg.click('#tongue'); switch(pg,'officer')
def roles_see_only_their_own_buttons(pg,app):
    menu_fits(pg)
    view(pg,'complaints'); assert pg.is_visible('#review'); switch(pg,'auditor'); view(pg,'complaints'); assert pg.locator('#review,#dismiss,#reason').count()==0 and 'can read but not decide' in text(pg,'.decision') and pg.is_hidden('#importer')
    for n,gone in (('groups','#flagAll'),('i4c','#i4cForm'),('conflicts','#clashForm'),('notices','#noticeForm'),('packages','#packForm'),('sources','[data-give],[data-remove]')): view(pg,n); pg.wait_for_selector(f'#view-{n} .page'); pg.wait_for_timeout(500); assert pg.locator(f'#view-{n} '+gone).count()==0,n
    view(pg,'history'); pg.wait_for_selector('[name=person]'); pg.select_option('[name=person]','Officer A (practice)'); pg.wait_for_function("()=>[...document.querySelectorAll('.timeline li:not(.dayhead) b:first-child')].every(b=>b.textContent==='Officer A (practice)')")
    pg.click('#startTour'); pg.wait_for_selector('#tour:has-text("1 of 8")'); pg.keyboard.press('Escape'); switch(pg,'admin'); view(pg,'sources'); pg.click('[data-play-file=bank]') if pg.locator('[data-play-file=bank]').count() else None; pg.wait_for_selector('[data-switch=bank]')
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
def old_messages_do_not_follow_you(pg,app):
    view(pg,'sources'); pg.click('[data-play-file=bank]'); pg.wait_for_selector('#noteText:has-text("facts read")'); view(pg,'places'); assert text(pg,'#noteText')==''; pg.click('#openSets'); pg.click('#reset'); pg.wait_for_selector('#stats:has-text("6 complaints")')
def excel_with_other_headings(pg,app):
    give(pg,'station.xlsx',xlsx(('Notes',[['hello','x'],['a','b']]),('Complaints',GOOD))); pg.wait_for_selector('#mapping[open]')
    pg.select_option('#mapSheet',label='Complaints (2 rows)'); pg.wait_for_selector('#mapping td:has-text("CC/1")'); assert pg.input_value('#mapping select[name=payee]')=='3'
    pg.select_option('#mapping select[name=story]',''); pg.click('#mapGo'); pg.wait_for_selector('#mapError:not(:empty)'); assert pg.is_visible('#mapping')
    pg.select_option('#mapping select[name=story]','2'); pg.click('#mapGo'); pg.wait_for_selector('#mapping:not([open])',state='attached'); pg.wait_for_selector('#stats:has-text("station.xlsx")')
    view(pg,'complaints'); assert pg.locator('.row').count()==2 and 'வேலை' in pg.locator('#view-complaints').inner_text()+pg.evaluate("state.data[1].story"); view(pg,'groups'); assert '2 complaints linked' in text(pg,'#view-groups')
    give(pg,'station.xlsx',xlsx(('Complaints',GOOD))); pg.wait_for_selector('#mapping[open]'); pg.click('#mapping button[value=cancel]'); assert 'station.xlsx' in text(pg,'#stats')
def wrong_files_change_nothing(pg,app):
    for name,data,want in (('a.xlsx',b'hello','Nothing was changed'),('big.xlsx',b'x'*5_500_000,'larger than 5 MB'),('b.csv',b'x,y\n1,2','')):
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
def whole_story(pg,app):
    pg.click('.herotext .go'); pg.wait_for_selector('.graph'); pg.click('.node >> nth=0'); pg.wait_for_selector('.story'); pg.click('[data-visit]'); pg.wait_for_selector('#verdict',timeout=45000)
    assert 'Do not trust this site' in text(pg,'#verdict') and 'hiding something' in text(pg,'.stagebox') and 'Checked' in text(pg,'#labResult') and 'Recorded' not in text(pg,'#labResult'); assert pg.evaluate("()=>[...document.querySelectorAll('.eyes img')].every(i=>i.naturalWidth>300)")
    view(pg,'complaints'); pg.click('#review'); pg.click('#notice'); pg.wait_for_selector('[data-check=rank][data-status=block]'); assert pg.is_disabled('#makeDraft')
    pg.click('#example'); pg.wait_for_selector('#makeDraft:not([disabled])'); pg.click('#makeDraft'); pg.wait_for_selector('#view-notices .desk:has-text("You cannot approve your own paper")'); switch(pg,'dig'); pg.click('#view-notices [data-answer=approve]'); pg.wait_for_selector('#view-notices .ticket'); code=text(pg,'.code')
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
    assert pg.evaluate("()=>[...document.querySelectorAll('.eyes img')].map(i=>i.naturalWidth>300)")==[True,True]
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
def tour_in_the_app(pg,app):
    pg.click('#startTour')
    for i in range(10): pg.wait_for_selector(f'#tour:has-text("{i+1} of 10")'); pg.wait_for_selector('.spot',timeout=20000); pg.click('#tourNext')
    assert pg.is_hidden('#tour')
    # Someone in a hurry presses Next without waiting for the website check to finish.
    pg.click('#startTour')
    for i in range(9): pg.click('#tourNext')
    pg.wait_for_selector('.scores.spot'); pg.wait_for_function("()=>document.querySelectorAll('.spot').length===1"); assert text(pg,'#title')=='Proof'; pg.click('#tourStop'); assert pg.is_hidden('#tour') and pg.locator('.spot').count()==0
def a_new_address_wins(pg,app):
    view(pg,'lab'); pg.click('[data-site="neithal-lnvest.example"]'); pg.wait_for_selector('.live'); pg.fill('#labUrl','onlinesbi.sbi'); pg.keyboard.press('Enter'); pg.wait_for_selector('#labYes:has-text("onlinesbi.sbi")'); pg.click('#labOnly'); pg.wait_for_selector('#verdict'); first=text(pg,'#verdict')
    for _ in range(300):
        done=[c for c in app.get('/api/v1/lab/captures').json() if 'neithal-lnvest' in c['url']]
        if done: break
        pg.wait_for_timeout(200)
    assert done,'the older check was lost'; pg.wait_for_timeout(1500); assert 'onlinesbi.sbi' in text(pg,'#verdict') and text(pg,'#verdict')==first and pg.locator('.eyes img').count()==0,'the older check took over the page'
    pg.fill('#labUrl','not an address'); pg.keyboard.press('Enter'); pg.wait_for_selector('[data-past]'); pg.click('[data-past]'); pg.wait_for_selector('#verdict:has-text("Do not trust this site")')
def full_guide_opens(pg,app):
    view(pg,'guide')
    with pg.context.expect_page() as new: pg.click('.fullguide')
    g=new.value;bad=[];g.on('console',lambda m:bad.append(m.text) if m.type=='error' else None);g.reload();g.wait_for_load_state()
    broken=g.evaluate("()=>[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)")
    assert 'simple guide' in g.title() and g.locator('img').count()==21 and not broken and not bad,(g.title(),broken,bad)
    assert g.evaluate("()=>[...document.querySelectorAll('a[href^=\"#\"]')].every(a=>document.querySelector(a.getAttribute('href')))") and g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"); g.close()
def local_ai(pg,app):
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGB',(620,300),'#e7f7dd');d=ImageDraw.Draw(im);f=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',27);d.multiline_text((26,40),'Your profit is ready.\nTo withdraw, pay the release fee\nto neithal.pay1@ybl\nCall 90000 01101 now.',fill='#111',font=f,spacing=14);b=io.BytesIO();im.save(b,'PNG')
    view(pg,'check'); pg.set_input_files('#tryFile',{'name':'chat.png','mimeType':'image/png','buffer':b.getvalue()}); pg.wait_for_selector('#tryNote:has-text("Check the words")',timeout=115000); t=pg.input_value('#tryBox'); print('      AI read:',t.replace('\n',' / ')); assert 'neithal.pay1@ybl' in t and '90000 01101' in t and 'Pay more to get money out' in text(pg,'#tryAnswer')
    view(pg,'lab'); pg.click('[data-site="neithal-lnvest.example"]'); pg.wait_for_selector('#readPage',timeout=20000); pg.click('#readPage'); pg.wait_for_selector('#aiForm table',timeout=60000); print('      AI form:',' | '.join(text(pg,'#aiForm').split('\n')[1:]))
RUN={a_real_site_by_a_person:('qa/fakeweb.py',)}
ALL=[whole_story,a_real_site_by_a_person,stopping_the_app_is_explained,decisions_stay_after_reload,excel_with_other_headings,wrong_files_change_nothing,sets_can_be_switched,tour_in_the_app,a_new_address_wins,full_guide_opens,roles_see_only_their_own_buttons,real_accounts_from_the_first_start,replies_can_be_added_and_removed,old_messages_do_not_follow_you,an_administrator_adds_a_person]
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
