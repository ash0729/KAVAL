"""Uses the real app in a real browser, start to finish. Run: python qa/app_browser.py [--part 1/3] [--ai]"""
import io,json,sys,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]));sys.stdout.reconfigure(encoding='utf8')
from playwright.sync_api import sync_playwright
from qa.client import App
from qa.test_service import GOOD,xlsx
def text(pg,s): return pg.inner_text(s)
def view(pg,n): pg.click(f'#rail a[href="#{n}"]'); pg.wait_for_selector(f'#view-{n}:not([hidden])')
def give(pg,name,data): pg.set_input_files('#file',{'name':name,'mimeType':'application/octet-stream','buffer':data})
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
    pg.click('.herotext .go'); pg.wait_for_selector('.graph'); pg.click('.node >> nth=0'); pg.wait_for_selector('.story'); pg.click('[data-visit]'); pg.wait_for_selector('#verdict',timeout=20000)
    assert 'hiding something' in text(pg,'#verdict') and 'Checked' in text(pg,'#labResult') and 'Recorded' not in text(pg,'#labResult'); assert pg.evaluate("()=>[...document.querySelectorAll('.eyes img')].every(i=>i.naturalWidth>300)")
    view(pg,'complaints'); pg.click('#review'); pg.click('#notice'); pg.wait_for_selector('[data-check=rank][data-status=block]'); assert pg.is_disabled('#makeDraft')
    pg.click('#example'); pg.wait_for_selector('#makeDraft:not([disabled])'); pg.click('#makeDraft'); pg.wait_for_selector('#ticket'); code=text(pg,'.code')
    with pg.expect_download() as d: pg.click('#docx')
    assert d.value.suggested_filename.endswith('-DRAFT.docx') and zipfile.is_zipfile(d.value.path())
    pg.fill('#vCode',code); pg.click('#verifyForm button'); pg.wait_for_selector('#vOut:has-text("Real draft")'); pg.fill('#vCode','AAAA-AAAA-AAAA'); pg.click('#verifyForm button'); pg.wait_for_selector('#vOut:has-text("Not real")')
    view(pg,'proof'); pg.click('#checkChain'); pg.wait_for_selector('#chain:has-text("Unbroken")'); assert 'notice draft' in text(pg,'#chain')
def stopping_the_app_is_explained(pg,app):
    view(pg,'complaints'); app.stop(); pg.click('#review'); pg.wait_for_selector('#msg:has-text("KAVAL has stopped")'); assert 'Not reviewed' in text(pg,'#detail'),'showed a decision that was not saved'
    view(pg,'lab'); pg.fill('#labUrl','https://neithal-lnvest.example/'); pg.keyboard.press('Enter'); pg.wait_for_selector('#msg:has-text("KAVAL has stopped")'); assert pg.locator('#verdict').count()==0,'showed a recording instead of an error'; app.start()
def sets_can_be_switched(pg,app):
    for id,n in (('reset',6),('examples',7),('demo',62)): pg.click('#openSets'); pg.click('#'+id); pg.wait_for_selector(f'#stats:has-text("{n} complaints")')
    pg.click('#openSets'); pg.wait_for_selector('[data-batch] >> nth=2'); pg.click('[data-batch]:has-text("Six linked")'); pg.wait_for_selector('#stats:has-text("6 complaints")'); assert '#' not in text(pg,'#noteText')
def tour_in_the_app(pg,app):
    pg.click('#startTour')
    for i in range(8): pg.wait_for_selector(f'#tour:has-text("{i+1} of 8")'); pg.wait_for_selector('.spot',timeout=20000); pg.click('#tourNext')
    assert pg.is_hidden('#tour')
def full_guide_opens(pg,app):
    view(pg,'guide')
    with pg.context.expect_page() as new: pg.click('.fullguide')
    g=new.value;bad=[];g.on('console',lambda m:bad.append(m.text) if m.type=='error' else None);g.reload();g.wait_for_load_state()
    broken=g.evaluate("()=>[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)")
    assert 'simple guide' in g.title() and g.locator('img').count()==8 and not broken and not bad,(g.title(),broken,bad)
    assert g.evaluate("()=>[...document.querySelectorAll('a[href^=\"#\"]')].every(a=>document.querySelector(a.getAttribute('href')))") and g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"); g.close()
def local_ai(pg,app):
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGB',(620,300),'#e7f7dd');d=ImageDraw.Draw(im);f=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',27);d.multiline_text((26,40),'Your profit is ready.\nTo withdraw, pay the release fee\nto neithal.pay1@ybl\nCall 90000 01101 now.',fill='#111',font=f,spacing=14);b=io.BytesIO();im.save(b,'PNG')
    view(pg,'check'); pg.set_input_files('#tryFile',{'name':'chat.png','mimeType':'image/png','buffer':b.getvalue()}); pg.wait_for_selector('#tryNote:has-text("Check the words")',timeout=115000); t=pg.input_value('#tryBox'); print('      AI read:',t.replace('\n',' / ')); assert 'neithal.pay1@ybl' in t and '90000 01101' in t and 'Pay more to get money out' in text(pg,'#tryAnswer')
    view(pg,'lab'); pg.click('[data-site="neithal-lnvest.example"]'); pg.wait_for_selector('#readPage',timeout=20000); pg.click('#readPage'); pg.wait_for_selector('#aiForm table',timeout=60000); print('      AI form:',' | '.join(text(pg,'#aiForm').split('\n')[1:]))
ALL=[whole_story,stopping_the_app_is_explained,decisions_stay_after_reload,excel_with_other_headings,wrong_files_change_nothing,sets_can_be_switched,tour_in_the_app,full_guide_opens]
if '--ai' in sys.argv: ALL=[local_ai]
if __name__=='__main__':
    part,parts=map(int,sys.argv[sys.argv.index('--part')+1].split('/')) if '--part' in sys.argv else (1,1);failed=0;todo=ALL[part-1::parts]
    with sync_playwright() as p:
        br=p.chromium.launch()
        for t in todo:
            with App() as app:
                cx=br.new_context(viewport={'width':1366,'height':768},accept_downloads=True);pg=cx.new_page();pg.set_default_timeout(9000);bad=[]
                pg.on('pageerror',lambda x:bad.append(str(x)));pg.on('request',lambda r:bad.append('outside request '+r.url) if not r.url.startswith((app.url,'blob:','data:')) else None)
                try: pg.goto(app.url);pg.wait_for_selector('.hero');t(pg,app);assert not bad,bad;print('PASS ',t.__name__.replace('_',' '))
                except Exception as x: failed+=1;print('FAIL ',t.__name__.replace('_',' '),type(x).__name__,str(x)[:600],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1])
                finally: cx.close()
        br.close()
    print(f'{len(todo)-failed} passed, {failed} failed');sys.exit(bool(failed))
