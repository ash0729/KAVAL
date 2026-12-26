"""Interface checks in a real browser. Synthetic data only, network disabled.
Run:  python ui/tests/browser.py [--root FOLDER] [--built] [--save FOLDER] [--part 1/3]
--root   folder holding core/, ui/ and qa/ (default: this checkout)
--built  test KAVAL-Demo.html instead of ui/index.html
--save   also save print PDFs there
--part   run one share of the checks, so several can run side by side
The page and the rules ship together, so the old fallback check for missing rules was removed."""
import argparse,json,re,sys,time
sys.stdout.reconfigure(encoding='utf8')
from pathlib import Path
from playwright.sync_api import sync_playwright

args=argparse.ArgumentParser()
args.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2])
args.add_argument('--built',action='store_true')
args.add_argument('--save',type=Path)
args.add_argument('--part',default='1/1')
args.add_argument('names',nargs='*',help='run only these checks')
args=args.parse_args()
root=args.root.resolve()
URL=(root/('KAVAL-Demo.html' if args.built else 'ui/index.html')).as_uri()
HEAD='id,district,language,story,payee,contact,role\n'
SIZES=((1366,768),(1920,1080),(390,844))
PAGES=['home','patrol','complaints','groups','money','cases','places','lab','check','rules','i4c','conflicts','notices','packages','requests','sources','history','proof','guide']

def csv(page,text,name='test.csv'):
    page.set_input_files('#file',{'name':name,'mimeType':'text/csv','buffer':text.encode('utf8')})
    page.wait_for_function("n=>document.querySelector('#stats').textContent.includes(n)||document.querySelector('#msg').textContent",arg=name)
def use(page,name):
    if page.is_hidden('#sets'): page.click('#openSets')
    page.click('#'+name)
def pick(page,id): page.click(f'.row[data-id="{id}"]')
def text(page,sel='#detail'): return page.inner_text(sel)
def selected(page): return page.get_attribute('.row[aria-selected=true]','data-id')
def focused(page): return page.evaluate("document.activeElement.dataset.id||document.activeElement.id")
def fits(page): return page.evaluate("document.documentElement.scrollWidth<=innerWidth&&['#detail','#queue'].every(s=>{const x=document.querySelector(s);return x.scrollWidth<=x.clientWidth})")
def ids(page): return page.eval_on_selector_all('.row','rows=>rows.map(r=>r.dataset.id)')

def sample_is_unchanged(page):
    assert ids(page)==['TN-044','TN-045','TN-041','TN-042','TN-043','TN-046']
    assert '0 / 6' in text(page,'#stats') and '2 shared payees' in text(page,'#stats')
    same=lambda name,file: page.evaluate(name)==(root/file).read_text(encoding='utf8')
    assert same('sample','qa/cases.csv'),'ui/sample.js and qa/cases.csv differ'
    assert same('demoData','qa/demo.csv'),'ui/sample.js and qa/demo.csv differ'
    assert same('siteExamples','core/tests/narratives.csv'),'ui/sample.js and narratives.csv differ'

def keyboard_only(page):
    page.focus('.row[aria-selected=true]')
    page.keyboard.press('ArrowDown'); assert (selected(page),focused(page))==('TN-045','TN-045')
    page.keyboard.press('End'); assert focused(page)=='TN-046'
    page.keyboard.press('ArrowDown'); assert focused(page)=='TN-046'
    page.keyboard.press('Home'); assert focused(page)=='TN-044'
    page.keyboard.press('Enter'); assert focused(page)=='detail'
    page.focus('#review'); page.keyboard.press('Enter')
    assert focused(page)=='review' and 'Flagged for review' in text(page)
    page.focus('#undecide'); page.keyboard.press('Enter')
    assert focused(page)=='detail' and 'Not reviewed' in text(page)
    assert page.eval_on_selector_all('.row[tabindex="0"]','r=>r.length')==1

def findings_match_the_text(page):
    use(page,'examples')
    for id in ids(page):
        pick(page,id)
        got=page.evaluate("""()=>{const r=state.data.find(r=>r.id===state.selected)
          const marks=[...document.querySelectorAll('.story mark')].map(m=>m.firstChild.data)
          const story=[...document.querySelector('.story').childNodes].map(n=>n.nodeName==='MARK'?n.firstChild.data:n.data).join('')
          return {marks,whole:story===r.story,want:[...new Set(r.findings.map(f=>r.story.slice(f.start,f.end)))]}}""")
        assert got['whole'],id+' story text changed'
        assert all(any(w in m for m in got['marks']) for w in got['want']) and all(m in got['want'] for m in got['marks']),(id,got)
    pick(page,'KV-102')
    t=text(page)
    assert '+91 90000 00009' in t and 'Phone, excluded' in t and 'WhatsApp, inferred' in t
    assert page.locator('mark.excluded').count()==1
    pick(page,'KV-106'); assert 'Phone, unclear' in text(page)
    pick(page,'KV-107'); assert 'No site, phone number' in text(page) and 'Unknown. No site name' in text(page)
    assert page.locator('.story[lang=ta]').count()==0
    pick(page,'KV-103'); assert page.locator('.story[lang=ta]').count()==1

def site_check_shows_the_difference(page):
    use(page,'examples')
    pick(page,'KV-101')
    assert page.eval_on_selector_all('.compare span','s=>s.map(x=>x.textContent)')==['neithal-invest','neithal-lnvest']
    assert page.eval_on_selector_all('.compare i','s=>s.map(x=>x.textContent)')==['i','l']
    assert 'Look-alike' in text(page) and 'not proof' in text(page)
    flagged=page.eval_on_selector_all('.row','r=>r.filter(x=>x.innerText.includes("Look-alike site")).map(x=>x.dataset.id)')
    assert flagged==['KV-101','KV-102','KV-103'],flagged
    # One practice list reports the genuine bank and another calls it genuine, so its row says that and never "look-alike".
    assert 'Sources disagree about a clue' in text(page,'.row[data-id="KV-105"]')
    pick(page,'KV-105')
    assert 'Listed genuine site' in text(page) and 'does not make it fraudulent' in text(page)
    cases={'marudam-bank':['marudham-bank','marud am-bank'],'marudham-bankx':['marudham-bank ','marudham-bankx'],'marduham-bank':['marudham-bank','marduham-bank']}
    for host,want in cases.items():
        csv(page,HEAD+f'A,Erode,English,Opened {host}.example,,,unknown\n',host+'.csv')
        assert page.eval_on_selector_all('.compare span','s=>s.map(x=>x.textContent)')==want,host
    csv(page,HEAD+'A,Erode,English,Not marudham-bank.example but quickprofit-desk.example,,,unknown\n','two.csv')
    assert 'Previously reported site' in text(page,'#queue')

def key_evidence_fits_a_laptop_screen(page):
    for w in (1280,1366,1920):
        page.set_viewport_size({'width':w,'height':768}); assert page.locator('.decision').bounding_box()['height']<70,(w,'wraps before a decision')
        page.click('#review'); assert page.locator('.decision').bounding_box()['height']<70,(w,'wraps after a decision'); page.click('#undecide')
    page.set_viewport_size({'width':1366,'height':768})
    use(page,'examples'); page.click('#review'); pick(page,'KV-102'); page.click('#review')
    bar=page.locator('.decision').bounding_box(); compare=page.locator('.compare').bounding_box()
    assert bar['height']<70,'decision buttons wrap'
    assert compare['y']+compare['height']<bar['y'],'site comparison is below the fold'

def links_explain_and_navigate(page):
    pick(page,'TN-041')
    t=text(page)
    assert 'Why linked?' in t and 'Contact match excluded' in t and 'support contact in TN-041' in t
    page.select_option('#filter',label='Review')
    page.click('[data-peer="TN-043"]')
    assert selected(page)=='TN-043' and focused(page)=='detail'
    assert page.input_value('#filter')=='All priorities' and 'cleared to show TN-043' in text(page,'#noteText')
    page.click('#back'); assert selected(page)=='TN-041' and page.locator('#back').count()==0

def search_and_filters(page):
    page.fill('#search','salem'); assert ids(page)==['TN-043'] and 'excluded' in text(page)
    page.fill('#search','zzz')
    assert ids(page)==[] and page.is_visible('#empty') and 'Select a complaint' in text(page)
    page.click('#clear'); assert len(ids(page))==6 and focused(page)=='search'
    use(page,'examples')
    for q in ('90000 00001','9000000001','+91 90000-00001'):
        page.fill('#search',q); assert ids(page)==['KV-101','KV-102'],q
    page.fill('#search','lnvest'); assert ids(page)==['KV-101','KV-102']
    page.fill('#search',''); page.select_option('#filter','site'); assert ids(page)==['KV-101','KV-102','KV-103']
    page.select_option('#filter','open'); page.click('#review')
    assert len(ids(page))==6 and 'Flagged for review' in text(page)
    page.click('#next'); assert selected(page)==ids(page)[0]

def replacing_reviewed_data_can_be_undone(page):
    pick(page,'TN-042'); page.click('#dismiss')
    use(page,'reset'); assert '0 / 6' in text(page,'#stats') and '1 decision cleared' in text(page,'#noteText')
    page.click('#undo'); assert '1 / 6' in text(page,'#stats') and selected(page)=='TN-042' and 'Lead dismissed' in text(page)
    assert page.is_hidden('#undo')
    for bad in ('bad','',HEAD,HEAD+'A,x,x,,,,unknown\nB,,x,x,,,unknown\n',HEAD+'A,x,x,"x,,,unknown\n'):
        page.evaluate("document.querySelector('#msg').textContent=''")
        page.set_input_files('#file',{'name':'bad.csv','mimeType':'text/csv','buffer':bad.encode()})
        page.wait_for_function("()=>document.querySelector('#msg').textContent")
        assert 'Nothing was changed' in text(page,'#msg') and '1 / 6' in text(page,'#stats') and selected(page)=='TN-042'
    page.set_input_files('#file',{'name':'big.csv','mimeType':'text/csv','buffer':b'x'*1048577})
    page.wait_for_function("document.querySelector('#msg').textContent.includes('1 MiB')")
    use(page,'reset'); use(page,'examples'); assert page.is_hidden('#undo') and text(page,'#msg')==''
    # A role that KAVAL does not know never stops the file, and never becomes a known one without a word.
    csv(page,HEAD+'A,Salem,Tamil,Paid a fee,,9000000001,boss\n'); assert ids(page)==['A'] and 'Row 2: contact role “boss” was read as unknown.' in text(page,'#noteText')

def export_is_complete(page):
    use(page,'examples'); pick(page,'KV-101')
    assert page.is_disabled('#export')
    page.click('#review')
    with page.expect_download() as d: page.click('#export')
    out=json.loads(d.value.path().read_text(encoding='utf8'))
    assert d.value.suggested_filename=='kaval-KV-101.json'
    assert set(out)=={'demo','ruleVersion','record','reason','decision'} and out['demo'] is True
    assert set(out['record'])=={'id','district','language','story','payee','contact','role','peers','excluded','priority','findings','links','watchlist','type','signs','campaign','sites','pages'}
    assert out['decision']['state']=='Flagged' and re.fullmatch(r'\d{4}-\d\d-\d\dT[\d:.]+Z',out['decision']['at'])

def hostile_text_stays_text(page):
    evil='<img src=x onerror=hacked=1><script>hacked=1</script> https://t1.example/"onmouseover="hacked=1 @x<b>y</b>'
    cell=lambda s:'"'+s.replace('"','""')+'"'
    csv(page,HEAD+','.join(map(cell,['<i>A</i>"\'',evil,evil,evil,evil,evil,'reported']))+'\n'+','.join(map(cell,['B','d',evil,'s',evil,evil,'reported']))+'\n','<b>evil.csv')
    page.click('[data-peer]'); page.click('#back'); page.click('#review')
    assert page.evaluate("typeof hacked")=='undefined'
    assert page.locator('#detail img,#detail script,#detail a,#queue i:not(.compare i),#stats b b,#detail [onmouseover]').count()==0
    assert '<img src=x onerror' in text(page,'.story')

def layout_holds(page):
    long='W'*3000
    data=HEAD+f'{"I"*80},{"D"*80},Tamil,{long} https://{"a"*60}.example/{long},{"p"*300}@demo,{"c"*300},reported\n'+''.join(f'R{i},Salem,English,Paid a fee,{"p"*300}@demo,C{i},reported\n' for i in range(3))
    for load in (lambda:use(page,'reset'),lambda:use(page,'examples'),lambda:csv(page,data,'long.csv')):
        for w,h in SIZES:
            page.set_viewport_size({'width':w,'height':h}); load()
            for id in ids(page)[:7]:
                pick(page,id); assert fits(page),(w,id)
                if w>900:
                    box=page.locator('#review').bounding_box(); assert 0<box['y'] and box['y']+box['height']<=h,'decision buttons off screen'
    for w,h in ((1024,600),(1093,614),(900,500),(320,640)):
        page.set_viewport_size({'width':w,'height':h}); use(page,'examples'); assert fits(page),w

def large_batches_stay_quick(page):
    rows=HEAD+''.join(f'R{i},Salem,English,Paid one@ybl from https://site{i}.example,one@ybl,C{i%2},reported\n' for i in range(500))
    t=time.perf_counter(); csv(page,rows,'500.csv'); loaded=time.perf_counter()-t
    assert '500 complaints' in text(page,'#stats'); assert len(ids(page))==300 and page.locator('[data-peer]').count()==25
    page.focus('.row[aria-selected=true]')
    t=time.perf_counter()
    for _ in range(10): page.keyboard.press('ArrowDown')
    assert selected(page)=='R10'; step=(time.perf_counter()-t)/10
    page.click('.more'); assert page.locator('[data-peer]').count()==40 and 'In all, 499 other complaints name this payee. The strongest 40 are listed.' in text(page)
    page.evaluate("document.querySelector('#queue').scrollTop=1e7"); page.wait_for_function("document.querySelectorAll('.row').length===500"); assert len(set(ids(page)))==500,'scrolling down shows the rest'
    print(f'      500 linked complaints: import {loaded*1000:.0f} ms, each arrow key {step*1000:.0f} ms')
    assert loaded<4 and step<.5

def print_is_one_page(page):
    use(page,'examples')
    for id in ('KV-101','KV-102','KV-104'):
        pick(page,id); page.click('#review')
        pdf=page.pdf(prefer_css_page_size=True,format='A4')
        if args.save: args.save.mkdir(parents=True,exist_ok=True); (args.save/f'{id}.pdf').write_bytes(pdf)
        assert len(re.findall(rb'/Type\s*/Page[^s]',pdf))==1,id+' needs more than one page'
    page.emulate_media(media='print')
    for sel in ('header','.bar','#left','#review','footer'): assert page.is_hidden(sel),sel
    t=text(page); assert page.is_visible('.watermark') and 'Flagged for review' in t and 'UTC' in t and 'not a notice' in t
    page.emulate_media(media='screen'); assert page.is_hidden('.watermark')

def go_to(page,n):
    """Goes to a page the way a person does: the word at the top, then the page's own name."""
    link=f'#rail a[href="#{n}"]'
    if not (page.locator(link).count() and page.is_visible(link)): page.click(f'#rail .set[data-set="{n}"] .head' if not page.locator(link).count() else f'#rail .set:has(a[href="#{n}"]) .head')
    if page.locator(link).count(): page.click(link)
def view(page,name): go_to(page,name); page.wait_for_selector(f'#view-{name}:not([hidden]) :is(.page,.case)')
def today_is_true_to_the_data(page):
    use(page,'demo'); view(page,'home')
    got=page.evaluate("()=>({n:state.data.length,c:state.campaigns.map(c=>[c.complaints.length,c.districts.length,c.lead])})")
    for i,(n,d,lead) in enumerate(got['c']):
        page.click(f'.pick button >> nth={i}'); h=text(page,'.herotext')
        assert f'{n} complaints' in h and f'{d} district' in h and lead in h,h
        assert page.locator('#mapBox .d.on,#mapBox .d.hub').count()==d and page.locator('#mapBox .d.hub').count()==1
    page.click('.pick button >> nth=0'); page.click('#play'); page.wait_for_function("()=>document.querySelector('#play').textContent==='Play again'",timeout=15000)
    assert '17 of 17' in text(page,'#dayCount'),text(page,'#dayCount')
    page.fill('#mapDay','0'); assert '0 of 17' in text(page,'#dayCount') and page.locator('#mapBox .d.on').count()==0
    assert 'Rising' in text(page,'.weeks') and text(page,'.act li >> nth=0').startswith('17')
    use(page,'reset'); assert 'Unknown' in text(page,'#view-home') and page.locator('#play').count()==0
    csv(page,HEAD+'A,Nowhere,English,Lost money,,,unknown\n','one.csv'); assert 'No linked groups' in text(page,'.herotext') and '1 place not shown' in text(page,'.mapfoot') and 'does not mean' in text(page,'.herotext')
def groups_show_what_is_shared(page):
    use(page,'demo'); view(page,'groups')
    assert page.locator('.graph .node').count()==17
    wrong=page.evaluate("()=>{const c=state.campaigns[0];return [...document.querySelectorAll('.graph path')].filter(p=>!c.keys[p.dataset.k].ids.includes(p.dataset.a)).length}"); assert wrong==0
    page.hover('.graph .hub >> nth=0'); assert page.locator('.graph.lit .node.on').count()==13
    page.focus('.node >> nth=0'); page.keyboard.press('Enter'); page.wait_for_selector('#detail .story'); assert page.locator('#view-complaints').is_visible()
    page.click('#detail [data-group]'); page.click('#flagAll'); page.wait_for_selector('text=All reviewed'); assert '17 / 62' in text(page,'#stats')
    page.click('[data-pick] >> nth=2'); assert 'marudham-bank-kyc.example' in text(page,'.panel >> nth=0')
    csv(page,HEAD+'A,Salem,English,x,,,unknown\n','one.csv'); view(page,'groups'); assert 'No linked groups' in text(page,'#view-groups')
def lab_compares_two_visits(page):
    view(page,'lab'); page.wait_for_selector('#labSites button'); assert page.locator('#labSites button').count()==12
    words={'neithal-lnvest':('Do not trust this site','This site is hiding something'),'mullai-sarees':('Do not trust this site','This site is hiding something'),'kurinji-j0bs':('Do not trust this site','this alone proves nothing'),'kadan-now':('No strong warning signs','not proof that it is safe'),'quickprofit-desk':('Be careful with this site','the answer is unknown'),'marudham-bank':('This is the real site','belongs to Marudham Bank'),'old-offer':('The site did not answer','does not clear it')}
    for host,want in words.items():
        page.click(f'[data-site="{host}.example"]'); page.wait_for_function('h=>document.querySelector("#verdict")&&labCapture?.host===h+".example"',arg=host); t=text(page,'#labResult'); assert want[0] in text(page,'#verdict') and want[1] in t,(host,t[:300]); assert 'Recorded' in t
        assert page.evaluate("()=>[...document.querySelectorAll('.eyes img')].every(i=>i.complete&&i.naturalWidth>300)"),host
    page.click('[data-site="neithal-lnvest.example"]'); page.wait_for_selector('#whisper'); assert 'mark this site as safe' in text(page,'#whisper') and 'People cannot see this' in text(page,'#whisper')
    page.click('#readPage'); page.wait_for_selector('#aiForm table'); assert 'On the page' in text(page,'#aiForm')
    page.fill('#labUrl','https://google.com'); page.keyboard.press('Enter'); page.wait_for_function("()=>/google.com belongs to Google/.test(document.querySelector('#verdict')?.innerText)"); t=text(page,'#labResult'); assert 'Only the address was read' in t and 'cannot open real sites' in t and page.locator('.eyes').count()==0
    use(page,'demo'); view(page,'complaints'); page.select_option('#filter','site'); page.click('[data-visit]'); page.wait_for_selector('#verdict'); assert page.locator('#view-lab').is_visible()
def messages_are_checked_while_typing(page):
    view(page,'check'); assert 'Strong warning signs' in text(page,'#tryAnswer')
    use(page,'demo'); page.click('[data-try="1"]'); assert '17 complaints in this set have the same clue' in text(page,'#tryAnswer')
    page.fill('#tryBox','Hello, see you on Friday.'); t=text(page,'#tryAnswer'); assert 'No warning signs found' in t and 'does not mean it is safe' in t
    page.fill('#tryBox',''); assert 'Nothing to check' in text(page,'#tryAnswer')
    page.fill('#tryBox','<img src=x onerror=hacked=1> share the OTP'); t=text(page,'#tryAnswer'); assert 'secret code' in t and '<img' in t and page.locator('#tryAnswer img').count()==0
    for i in range(4): page.click(f'[data-try="{i}"]')
    assert 'No warning signs' in text(page,'#tryAnswer')
def notices_need_every_check(page):
    view(page,'notices'); assert 'Nothing is ready' in text(page,'#view-notices'); page.click('#findOne'); assert page.input_value('#filter')=='site'
    use(page,'demo'); view(page,'complaints'); page.select_option('#filter','site'); page.click('#review'); page.click('#notice'); page.wait_for_selector('[data-check=rank][data-status=block]')
    page.click('#example'); page.wait_for_selector('[data-check=rank][data-status=pass]'); left=page.eval_on_selector_all('.gates li:not([data-status=pass])','x=>x.map(i=>i.dataset.check)'); assert set(left)<={'fresh','kind'} and 'kind' in left,left
    # An officer has to say what kind of site it is first. The page keeps the answer until it is closed.
    page.click('[data-kind]'); page.wait_for_selector('#pfForm'); page.locator('#pfForm [value=accepted]').check(force=True); page.click('#pfForm .primary'); page.wait_for_selector('#jKind .answer:has-text("I agree")'); assert 'kept until you close this page' in text(page,'#noteText'); view(page,'notices'); page.wait_for_selector('[data-check=kind][data-status=pass]')
    page.select_option('#n-rank','Inspector'); page.wait_for_selector('[data-check=rank][data-status=block]')
    page.fill('#n-url','https://neithal-invest.example/login'); page.wait_for_selector('[data-check=innocent][data-status=block]'); assert page.locator('#makeDraft').count()==0
def tamil_menu_and_guide(page):
    page.click('#tongue'); assert page.eval_on_selector_all('#rail .name',"n=>n.every(x=>/[\u0b80-\u0bff]/.test(x.textContent)&&x.lang==='ta')") and 'ஒரு நிமிடத்தில்' in text(page,'#view-guide')
    page.click('#tongue'); assert page.eval_on_selector_all('#rail .name','n=>n.map(x=>x.textContent)')[0]=='Today' and 'KAVAL in one minute' in text(page,'#view-guide')
def names_on_the_map_do_not_collide(page):
    use(page,'demo'); view(page,'home')
    for i in range(5):
        page.click(f'.pick button >> nth={i}'); page.wait_for_timeout(60)
        hit=page.evaluate(OVERLAP,'#mapBox'); assert not hit,hit
    view(page,'places'); page.wait_for_selector('#placeMap text'); hit=page.evaluate(OVERLAP,'#placeMap'); assert not hit and page.locator('#placeMap text').count()>=12,hit
OVERLAP=("s=>{const B=n=>n.getBoundingClientRect(),t=[...document.querySelectorAll(s+' text,'+s+' .named b')],d=[...document.querySelectorAll(s+' .d')],o=(a,b)=>a.left<b.right-2&&a.right-2>b.left&&a.top+3<b.bottom&&a.bottom-3>b.top;return t.flatMap((x,i)=>[...t.slice(i+1).filter(y=>o(B(x),B(y))).map(y=>x.textContent+'/'+y.textContent),...d.filter(y=>o(B(x),B(y))).map(y=>x.textContent+' on dot')])}")
def places_are_true_to_the_data(page):
    use(page,'demo'); view(page,'places'); page.wait_for_selector('#town .towns')
    want=page.evaluate("()=>{const n={};for(const r of state.data){const d=Kaval.placeOf(r.district);n[d]=(n[d]||0)+1}return n}"); assert sum(want.values())==62
    page.click('#placeAll'); got=page.eval_on_selector_all('.towns button','b=>b.map(x=>[x.dataset.town,+x.lastElementChild.textContent])'); assert dict(got)==want,got
    page.focus('#placeMap [data-town=Salem]'); page.keyboard.press('Enter'); page.wait_for_selector('#placeBack'); assert focused(page)=='placeBack' and '1 complaint' in text(page,'#town') and 'kadan.clear@axl' in text(page,'#town')
    page.click('#placeBack'); page.select_option('[name=type]','job'); page.wait_for_selector('#placeClear'); n=page.evaluate("()=>state.data.filter(r=>r.type?.id==='job').length"); assert f'{n} complaints in' in text(page,'#town'),text(page,'#town')
    page.fill('[name=from]','2030-01-01'); page.wait_for_selector('#town:has-text("No complaints match")'); page.click('#placeClear'); page.wait_for_selector('#town:has-text("62 complaints")'); assert 'Bengaluru' in text(page,'#view-places') and 'never the place where something happened' in text(page,'#view-places')
    with page.expect_download() as d: page.click('#mapFile')
    g=json.loads(d.value.path().read_text(encoding='utf8')); assert g['type']=='FeatureCollection' and sum(f['properties']['complaints'] for f in g['features'] if f['properties']['layer']=='complaints')==62
    page.click('#town [data-town=Madurai]'); page.click('#town [data-case]'); assert page.locator('#view-complaints').is_visible() and 'Madurai' in text(page)
def the_bank_answer_joins_strangers(page):
    use(page,'demo'); view(page,'money'); t=text(page,'.yard'); assert '22 payment IDs.' in t and '0 of 22' in t and 'neithal.pay1@ybl and neithal.pay2@okaxis' in text(page,'#view-money') and page.locator('#account,.bay[data-account]').count()==0
    before=page.evaluate("()=>[state.campaigns.length,JSON.stringify([...state.data.map(r=>[r.id,r.priority,r.campaign])])]"); conflicts=int(text(page,'#navConflicts'))
    page.click('#moneyPlay'); page.wait_for_selector('.yard:has-text("One bank account.")'); t=text(page,'.yard'); assert '5 payment IDs.' in t and '14 of 22' in t and 'nothing in common between these 5 complaints' in t
    first=page.locator('.bay[aria-pressed=true]'); assert '··7306' in first.inner_text() and first.locator('.ticketchip').count()==5 and page.locator('.trail .start').count()==5 and page.locator('.trail .pid').count()==5 and page.locator('.trail .end').count()==2
    a=text(page,'#view-money'); assert '4 signs of a borrowed account' in a and 'not proof' in a and 'does not show who took it' in a and 'KAVAL has no link to any bank' in a and 'invented' in a and '₹7,446 had not left' in a and '11 other payments came in' in a
    # Every ticket is in exactly one box, and nothing about the complaints themselves changed.
    chips=page.eval_on_selector_all('[data-chip]','x=>x.map(i=>i.dataset.chip)'); assert len(chips)==len(set(chips))==22; assert page.evaluate("()=>[state.campaigns.length,JSON.stringify([...state.data.map(r=>[r.id,r.priority,r.campaign])])]")==before
    assert not re.search(r'\d{9,}',page.inner_html('#view-money')),'a full account number is on the page'
    page.wait_for_timeout(1500); page.hover('.trail .pid >> nth=0'); assert page.locator('.trail.lit .start.on').count()==1 and page.locator('.trail.lit .end.on').count()==0
    page.click('.bay:has-text("··4821")'); page.wait_for_selector('#account h2:has-text("··4821")'); assert '15 complaints from the linked group neithal' not in text(page,'#account') and '15 complaints, already linked' in text(page,'#account'); page.focus('.trail .end[data-account]'); page.keyboard.press('Enter'); page.wait_for_selector('#account h2:has-text("··5520")'); assert '2 money trails meet here' in text(page,'#account') and 'Practice Bank C' in text(page,'#account h2')
    page.click('.bay.service'); page.wait_for_selector('#account:has-text("This one joins nothing")'); page.click('[data-clash="kurinji.hr@okicici"]'); page.wait_for_selector('.clashname:has-text("One ID, two accounts")'); assert int(text(page,'#navConflicts'))==conflicts+1
    # A complaint and a group both say where their money went, and lead back.
    view(page,'complaints'); page.fill('#search','TN-034'); page.click('.row'); page.wait_for_selector('#caseMoney:has-text("4 other complaints lead to the same account")'); page.click('#caseMoney [data-trail]'); page.wait_for_selector('#account h2:has-text("··7306")'); view(page,'groups'); page.click('[data-pick] >> nth=0'); page.wait_for_selector('#groupMoney:has-text("2 other complaints lead to the same account")')
    view(page,'money'); page.click('#moneyReset'); page.wait_for_selector('#moneyPlay'); assert '0 of 22' in text(page,'.yard'); view(page,'groups'); page.wait_for_selector('#groupMoney',state='attached'); page.wait_for_timeout(150); assert page.is_hidden('#groupMoney')
    csv(page,HEAD+'A,Salem,English,Lost money,,,unknown\n','one.csv'); view(page,'money'); page.wait_for_selector('.yard:has-text("No payment IDs.")'); assert page.locator('#moneyPlay').count()==0
    csv(page,HEAD+'A,Salem,English,Paid money,one@ybl,,unknown\n','two.csv'); view(page,'money'); page.wait_for_selector('.yard:has-text("1 payment ID.")'); page.click('#moneyPlay'); page.wait_for_selector('.yard:has-text("0 of 1")')
def a_corrected_clue_changes_the_money_trail(page):
    use(page,'demo'); view(page,'money'); page.click('#moneyPlay'); page.wait_for_selector('.yard:has-text("14 of 22")')
    view(page,'complaints'); page.fill('#search','TN-057'); page.click('.row'); page.click('[data-mark=edited]'); page.fill('form.mark [name=value]','pudhu.kadai@paytm'); page.click('form.mark .primary'); page.wait_for_selector('#noteText:has-text("Corrected")')
    view(page,'money'); page.wait_for_selector('.yard:has-text("14 of 23")'); assert page.locator('[data-chip="pudhu.kadai@paytm"]').count()==1
def money_fits_every_screen(page):
    use(page,'demo'); view(page,'money'); page.click('#moneyPlay'); page.wait_for_selector('.bay.next'); page.emulate_media(reduced_motion='reduce'); bad={}
    for last in ('7306','4821','5520','0700'):
        page.set_viewport_size({'width':1366,'height':768}); page.click(f'.bay:has-text("··{last}")'); page.wait_for_selector(f'#account h2:has-text("··{last}")'); page.wait_for_timeout(120); bad.update({last+' '+k:v for k,v in page.evaluate(CONTRAST).items()})
        for w,h in ((320,700),(390,844),(700,900),(760,900),(820,1180),(1093,614),(1366,768),(1920,1080),(2560,1440)):
            page.set_viewport_size({'width':w,'height':h}); page.wait_for_function("wide=>document.querySelectorAll('.trail').length===+wide&&document.querySelectorAll('.traillist').length===+!wide",arg=w>=760); page.wait_for_timeout(90); over=page.evaluate("()=>{const v=document.querySelector('#view-money');return [document.documentElement.scrollWidth-innerWidth,v.scrollWidth-v.clientWidth,...[...document.querySelectorAll('.bay,.ticketchip,.accounthead')].map(x=>x.scrollWidth-x.clientWidth)]}"); assert max(over)<=1,(last,w,max(over)); assert page.locator('.trail').count()==(w>=760) and page.locator('.traillist').count()==(w<760),(last,w)
            squashed=page.evaluate(SQUASHED,'#view-money'); assert not squashed,(last,w,squashed)
            # Words in the picture stay inside their boxes and off each other.
            if w>=760: hit=page.evaluate("()=>{const B=x=>x.getBoundingClientRect(),out=[];for(const g of document.querySelectorAll('.trail :is(.pid,.plate,.end)')){const r=B(g.querySelector('rect'));for(const t of g.querySelectorAll('text')){const b=B(t);if(b.left<r.left||b.right>r.right)out.push(t.textContent)}}const s=B(document.querySelector('.trail svg'));for(const t of document.querySelectorAll('.trail .start text'))if(B(t).left<s.left-1)out.push(t.textContent);return out}"); assert not hit,(last,w,hit)
    assert not bad,bad
def asking_a_bank_needs_every_check(page):
    use(page,'demo'); view(page,'money'); page.click('#moneyPlay'); page.wait_for_selector('.bay.next'); page.click('.bay:has-text("··5520")'); page.wait_for_selector('#account [data-ask=DEMC]'); page.click('#account [data-ask=DEMC]'); page.wait_for_selector('#askChecks [data-check=decision][data-status=block]'); assert text(page,'#title')=='Bank requests' and page.input_value('#q-to')=='DEMC' and page.locator('[name=askItem]').count()==2 and page.input_value('#q-law')==''
    page.locator('[name=askItem]').nth(1).uncheck(); page.wait_for_selector('#askChecks [data-check=decision][data-status=pass]'); page.locator('[name=askItem]').nth(0).uncheck(); page.wait_for_selector('#askChecks [data-check=what][data-status=block]'); page.locator('[name=askItem]').nth(1).check(); page.wait_for_selector('#askChecks [data-fix=read]'); page.click('[data-fix=read]'); page.click('#review'); view(page,'requests'); page.wait_for_selector('#askChecks [data-check=decision][data-status=pass]')
    page.fill('#q-law','<b>x</b> as given'); page.fill('#q-reference','CR 12/2026'); page.wait_for_selector('#askChecks [data-check=law][data-status=pass]'); left=page.eval_on_selector_all('#askChecks li:not([data-status=pass])','x=>x.map(i=>i.dataset.check)'); assert left==['people'] and page.locator('#sendAsk').count()==0 and 'needs the KAVAL app' in text(page,'#askForm'),left
    page.select_option('#q-to','@paytm'); page.wait_for_selector('[name=askItem] >> nth=4'); assert page.input_value('#q-law')=='<b>x</b> as given' and page.locator('#askForm b b').count()==0
def disagreements_show_both_sides(page):
    use(page,'demo'); view(page,'conflicts'); page.wait_for_selector('.versus'); n=int(text(page,'#navConflicts')); assert page.locator('#view-conflicts .list button').count()==n>=9
    page.click('[data-clash="list:site:marudham-bank.example"]'); page.wait_for_selector('.clashname:has-text("Genuine or a scam")'); t=text(page,'.versus'); assert 'the genuine site' in t and 'reported for fraud' in t and 'needs the KAVAL app' in text(page,'#view-conflicts') and page.locator('#clashForm').count()==0
    page.click('[data-clash="place:payment:kurinji.hr@okicici"]'); page.wait_for_selector('.clashname:has-text("In two places")'); s=page.eval_on_selector_all('.versus span','x=>x.map(i=>i.textContent)'); assert len(set(s))==2,'the two replies look the same '+str(s)
    use(page,'reset'); page.wait_for_function("()=>document.querySelector('#view-conflicts').innerText.includes('same story')||document.querySelectorAll('.versus').length"); csv(page,HEAD+'A,Salem,English,x,,,unknown\n','one.csv'); page.wait_for_selector('#view-conflicts:has-text("Nothing disagrees")')
def single_page_says_what_needs_the_app(page):
    use(page,'demo'); view(page,'i4c'); page.wait_for_selector('.cluehead'); t=text(page,'#view-i4c'); assert 'not connected' in t and 'cybercrime.gov.in' in t and 'needs the KAVAL app' in t and page.locator('#i4cForm').count()==0 and page.locator('#view-i4c a[href*=gov]').count()==0
    page.fill('#playForm input','90000 01102'); page.click('#playForm button'); assert 'Practice register: it has a record' in text(page,'#playOut'); page.fill('#playForm input','nobody@ybl'); page.click('#playForm button'); assert 'no record found' in text(page,'#playOut'); page.fill('#playForm input','<img src=x>'); page.click('#playForm button'); assert 'Type a phone number' in text(page,'#playOut')
    view(page,'packages'); page.wait_for_selector('#packChecks [data-check=decision][data-status=block]'); page.click('[data-fix=group]'); page.click('#flagAll'); view(page,'packages'); page.wait_for_selector('#packChecks [data-check=decision][data-status=pass]')
    page.select_option('#p-purpose',index=2); page.fill('#p-unit','Unit 7'); page.click('.pickone:has([value=full])'); page.wait_for_selector('#packChecks [data-check=details][data-status=block]'); page.fill('#p-why','The court asked for them'); page.wait_for_selector('#packChecks [data-check=details][data-status=pass]'); left=page.eval_on_selector_all('#packChecks li:not([data-status=pass])','x=>x.map(i=>i.dataset.check)'); assert left==['people'] and page.locator('#sendPack').count()==0,left
    view(page,'sources'); page.wait_for_selector('.conn'); t=text(page,'#view-sources'); assert page.locator('.conn').count()==17 and 'Record of new websites' in t and 'Left out on purpose' in t and 'Live link to national portals' in t and page.locator('[data-give],[data-switch]').count()==0; page.click('[data-facts=bank]'); page.wait_for_selector('#facts td:has-text("BR-2201")')
    view(page,'history'); assert 'This page saves nothing' in text(page,'#view-history') and page.is_hidden('#me') and page.is_hidden('#door')
def an_officer_corrects_clues(page):
    groups="()=>state.campaigns.map(c=>c.complaints.length).sort((a,b)=>a-b)"
    use(page,'demo'); view(page,'complaints'); page.select_option('#filter','spoken'); assert page.locator('.row').count()==1 and 'kadan.clear@axl' in text(page,'.found') and 'An officer must confirm it' in text(page,'.found')
    before=page.evaluate(groups); page.click('[data-mark=confirmed]'); page.wait_for_selector('#noteText:has-text("Confirmed")'); assert before==[5,6,7,9,17] and page.evaluate(groups)==[5,7,7,9,17] and page.locator('#detail [data-group]').count()>=1
    page.click('.found [data-mark=cleared]'); page.wait_for_function("()=>state.campaigns.some(c=>c.complaints.length===6)")
    page.select_option('#filter',index=0); page.fill('#search','TN-057'); page.locator('.row').first.click(); page.click('[data-mark=edited]'); page.fill('form.mark [name=value]','<img src=x onerror=alert(1)>'); page.click('form.mark .primary'); page.wait_for_function("()=>document.querySelector('#msg').textContent"); assert page.locator('#detail img').count()==0 and page.evaluate(groups)==before
    page.fill('form.mark [name=value]','mullai.store@paytm'); page.click('form.mark .primary'); page.wait_for_selector('#noteText:has-text("Corrected")'); assert page.evaluate(groups)==[6,6,7,9,17]; page.click('.found [data-mark=cleared]'); page.wait_for_function("()=>state.campaigns.some(c=>c.complaints.length===5)")
    page.click('[data-mark=rejected]'); page.fill('form.mark [name=reason]','Not a payment ID'); page.click('form.mark .primary'); page.wait_for_selector('#noteText:has-text("Rejected. The groups")'); assert 'Not a payment ID' in text(page,'.found')
    page.click('[data-add]'); page.select_option('#addClue [name=kind]','phone'); page.fill('#addClue [name=value]','90000 01101'); page.click('#addClue .primary'); page.wait_for_function("()=>document.querySelector('#msg').textContent||document.querySelector('#noteText').textContent.startsWith('Added')")
    page.fill('#search','TN-041'); page.locator('.row').first.click(); page.locator('.found li:has-text("UPI ID") [data-mark=rejected]').click(); page.fill('form.mark [name=reason]','Checked with the bank'); page.click('form.mark .primary'); page.wait_for_selector('#noteText:has-text("The complaint record also names it")')
def rules_show_what_they_change(page):
    use(page,'demo'); view(page,'lab'); page.wait_for_selector('#labSites button'); page.click('[data-site="quickprofit-desk.example"]'); page.wait_for_selector('#verdict'); view(page,'rules'); page.wait_for_selector('.signrow'); assert page.locator('.signrow').count()==page.evaluate('()=>Kaval.SIGN_LIST.length')
    page.evaluate("()=>{const i=document.querySelector('.dial [name=careful]');i.value=12;i.dispatchEvent(new Event('input',{bubbles:true}))}"); t=text(page,'#ruleSide'); assert page.input_value('.dial [name=stop]')=='12' and '2 changes not saved' in t and page.locator('#ruleSave').count()==0,t
    page.evaluate("()=>drawRules()"); page.wait_for_function("()=>document.querySelector('.dial [name=careful]').value!=='12'"); page.locator('.signrow').first.locator('label').first.click(); assert '1 change not saved' in text(page,'#ruleSide') and '1 point' in text(page,'.rules')
def only_finished_checks_get_a_tick(page):
    """A check that could not run must never look like a check that went well."""
    ticks=lambda views,status,**more: page.evaluate("""c=>{c.host=Kaval.inspectAddress(c.url).host;return normalOf(c,Kaval.judgeSite(c)).map(x=>x[0])}""",{'url':'https://plain-shop.in/','views':views,'result':{'status':status,'title':'','reasons':[],'flags':[]},**more})
    ok={'ok':True,'finalUrl':'https://plain-shop.in/','title':'Shop','text':'Welcome','asks':[]}; bad={'ok':False,'error':'No answer'}
    full=ticks({'scanner':ok,'phone':ok},'same',age={'days':800,'on':'2024-10-01'},certificate={'ok':True})
    assert len(full)==6 and 'The name is 2 years old' in full,full
    address=['The address copies no name that KAVAL knows']
    assert ticks({'scanner':bad,'phone':bad},'unknown')==address,'a page nobody saw got a tick'
    assert ticks({'scanner':bad,'phone':bad},'unknown',age={'why':'The register did not answer.'},certificate={'ok':False,'why':'Expired'})==address
    assert ticks({'scanner':ok,'phone':ok},'unknown')==address,'a page behind a captcha got a tick'; assert ticks({'scanner':ok,'phone':ok},'gone')==address
    secret={**ok,'asks':[{'kind':'secret','label':'OTP'}]}; assert not any('no PIN' in x for x in ticks({'scanner':ok,'phone':secret},'same'))
    young=ticks({'scanner':ok,'phone':ok},'same',age={'days':12,'on':'2026-12-11'}); assert not any('old' in x for x in young),young
    assert not any('picture says' in x for x in ticks({'scanner':ok,'phone':ok},'same',picture={'status':'ok','name':'State Bank of India','kind':'bank'})),'a borrowed name got a tick'
def a_half_filled_answer_survives_a_second_load(page):
    use(page,'demo'); view(page,'lab'); page.wait_for_selector('#labSites button'); page.click('[data-site="neithal-lnvest.example"]'); page.wait_for_selector('#pfForm')
    page.locator('#pfForm [value=changed]').check(force=True); page.select_option('#pfForm [name=type]',index=2); kind=page.input_value('#pfForm [name=type]'); page.fill('#pfForm [name=remarks]','Copies the <b>real</b> name')
    page.evaluate('loadMore(labCapture.host)'); page.wait_for_timeout(500); page.evaluate('showResult()'); page.wait_for_timeout(500)
    assert page.is_checked('#pfForm [value=changed]') and kind and page.input_value('#pfForm [name=type]')==kind and page.input_value('#pfForm [name=remarks]')=='Copies the <b>real</b> name' and page.is_enabled('#pfForm .primary')
    page.click('#pfForm .primary'); page.wait_for_selector('#jKind .answer:has-text("Another kind")'); assert not page.is_checked('#pfForm [value=changed]') and page.input_value('#pfForm [name=remarks]')=='' and page.is_disabled('#pfForm .primary')
    # Another website starts with an empty form.
    page.locator('#pfForm [value=examine]').check(force=True); page.evaluate("openSite('thamirai-store.example')"); page.wait_for_function("()=>pfNow?.host==='thamirai-store.example'&&document.querySelector('#pfForm')"); assert page.locator('#pfForm [name=answer]:checked').count()==0
def the_stopwatch_counts_mistakes(page):
    use(page,'demo'); view(page,'proof'); page.wait_for_selector('[data-race=hand]'); assert 'Not measured yet' in text(page,'#race') and 'Questions about a case' in text(page,'#view-proof') and '52 of 60' in text(page,'#view-proof')
    page.click('[data-race=hand]'); page.fill('#raceForm [name=phone]','90000 71101'); page.click('#raceForm .primary'); page.wait_for_selector('.racesum'); assert '1 try, 2 mistakes' in text(page,'#race') and 'Not right yet: payment id and website' in text(page,'#noteText').replace('payment ID','payment id')
    page.click('[data-race=kaval]'); assert page.input_value('#raceForm [name=phone]') and page.locator('#race mark').count()==3; page.click('#raceForm .primary'); page.wait_for_selector('#race:has-text("with KAVAL, 1 try, 0 mistakes")')
def tour_visits_every_stop(page):
    page.click('#startTour'); seen=[]
    for i in range(14):
        page.wait_for_selector(f'#tour:has-text("{i+1} of 14")'); page.wait_for_selector('.spot'); seen.append(page.locator('#title').text_content()); page.click('#tourNext')
    assert page.is_hidden('#tour') and page.locator('.spot').count()==0 and seen==['Today','Today','Linked groups','Money trail','Cases','Places','Complaints','Patrol','Check a website','Check a website','Check a website','Disagreements','Notices','Proof'],seen
    page.click('#startTour'); page.keyboard.press('ArrowRight'); page.wait_for_selector('#tour:has-text("2 of 14")'); page.keyboard.press('ArrowLeft'); page.wait_for_selector('#tour:has-text("1 of 14")'); page.keyboard.press('Escape'); assert page.is_hidden('#tour')
def patrol(page,name=None,body=None,pile=10000,kind='trading'):
    if page.locator('#view-patrol').is_hidden(): view(page,'patrol')
    page.click(f'.choice:has([value={kind}])')
    if name: page.set_input_files('#beatFile',{'name':name,'mimeType':'text/csv','buffer':body if isinstance(body,bytes) else body.encode('utf8')}); page.wait_for_selector(f'#beatHint:has-text("{name}")')
    else: page.click(f'.choice:has([value="{pile}"])')
    page.evaluate("()=>{beatNow=null}"); page.click('#beatForm :is(.go,.again)'); page.wait_for_function("()=>beatNow&&!beatRun",timeout=60000)
def a_patrol_says_why(page):
    """The numbers on the signs are the real counts, and every line of the list gives its reasons in words."""
    use(page,'demo'); view(page,'patrol'); assert page.locator('.target').count()==0 and page.eval_on_selector_all('.gantry b','b=>b.map(x=>x.textContent).join("")')==''
    for kind in ('trading','banking'):
        patrol(page,kind=kind); n=page.evaluate("()=>beatNow.counts"); shown=page.eval_on_selector_all('.gantry b',"b=>b.map(x=>+x.textContent.replace(/,/g,''))"); assert shown==[n['read'],n['fits'],n['warned'],n['targets'],20] and n['read']==10000,(shown,n)
        assert f'About {kind}' in text(page,'.gantry') and f"{n['read']-n['fits']:,} are about something else" in text(page,'.exits') and f"{n['targets']-20} wait behind them" in text(page,'.exits')
        rows=page.locator('.target'); assert rows.count()==20 and all('Serious' in t or 'Warning' in t or 'Hint' in t for t in page.eval_on_selector_all('.whys','w=>w.map(x=>x.innerText)')) and page.locator('.targetbody').count()==1
    fresh=page.evaluate("()=>beatNow.targets.slice(0,20).filter(t=>!t.known.length).length"); assert (f'{fresh} of these 20' if fresh<20 else 'None of these 20') in text(page,'.targetshead') and 'not called safe' in text(page,'.exits')
    page.locator('.targethead').nth(3).click(); assert page.locator('.target').nth(3).locator('.targetbody').count()==1 and page.locator('.targetbody').count()==1 and page.locator('.targetbody .reasons li').count()>=1; page.locator('.targethead').nth(3).click(); assert page.locator('.targetbody').count()==0
    page.click('#beatMore'); assert page.locator('.target').count()==40 and 'has not said that they are safe' in text(page,'#beatList'); m=page.evaluate("()=>beatNow.marked"); assert f"{m['found']} of {m['planted']} hidden gangs" in text(page,'.marked') and page.locator('.dots .got').count()==m['found']
def a_patrol_reads_your_own_list(page):
    evil='<img src=x onerror=hacked=1>'; view(page,'patrol'); body='id,post\n'+''.join(f'{i},"{evil} Zerodha VIP room, guaranteed profit. Pay shop.a{i}@ybl {"w"*160}"\n' for i in range(24))+'99,Good morning all\n'
    patrol(page,'my list.csv',body); assert '24 targets' in text(page,'.beattext') and 'read 25 lines' in text(page,'.beattext') and 'the column post' in text(page,'.beatfoot') and page.locator('.marked').count()==0
    page.wait_for_timeout(600); seen=page.eval_on_selector_all('.targetbody mark','m=>m.map(x=>[x.textContent,x.checkVisibility({opacityProperty:true,visibilityProperty:true}),getComputedStyle(x).display])'); assert ['shop.a0@ybl',True,'inline'] in seen and any(x[0]=='guaranteed' for x in seen) and all(x[1:]==[True,'inline'] for x in seen),seen
    assert page.evaluate("typeof hacked")=='undefined' and page.locator('#view-patrol img').count()==0 and evil in text(page,'.targetbody blockquote')
    page.click('[data-beat-say=kept]'); assert 'shop.a0@ybl is kept' in text(page,'#noteText') and '1' in text(page,'[data-beat-show=kept]') and page.locator('.target').count()==20 and text(page,'.target.open .who b')=='shop.a1@ybl'
    page.click('.target.open [data-beat-no]'); page.click('.beatno .primary'); assert 'why it is not a scam' in text(page,'#msg'); page.fill('.beatno input','A real shop'); page.keyboard.press('Enter'); assert 'off the list' in text(page,'#noteText') and page.inner_text('#msg')==''
    page.click('[data-beat-show=no]'); assert 'A real shop' in text(page,'.target.open') and page.locator('.target').count()==1; patrol(page,'again.csv',body); assert text(page,'[data-beat-show=no]').endswith('1') and text(page,'.target.open .who b')=='shop.a2@ybl'
    page.click('[data-beat-show=no]'); page.click('[data-beat-say=open]'); page.click('[data-beat-show=look]'); assert 'shop.a1@ybl' in text(page,'.targetlist')
    patrol(page,'more.csv',body+'100,"Share tips and intraday calls, shop.a3@ybl"\n'); before=page.evaluate("()=>beatNow.counts.targets"); assert before==24
    page.set_input_files('#beatFile',{'name':'book.xlsx','mimeType':'application/octet-stream','buffer':b'PK'}); assert 'CSV first' in text(page,'#msg'); page.set_input_files('#beatFile',{'name':'none.csv','mimeType':'text/csv','buffer':b''}); assert 'empty' in text(page,'#msg')
    page.set_input_files('#beatFile',{'name':'bad.csv','mimeType':'text/csv','buffer':b'text\n"never closed'}); page.click('#beatForm .again'); page.wait_for_selector('#msg:has-text("quote mark")'); assert page.evaluate("()=>beatNow.counts.targets")==before and page.locator('.targetlist').count()==1,'a list that cannot be read must leave the last one alone'
    patrol(page,'calm.txt','Good morning\nRain in Salem\n'); assert 'No target in this list' in text(page,'#beatList') and 'does not mean the list is safe' in text(page,'#beatList') and 'Nothing stands out' in text(page,'.beattext')
def the_single_page_never_offers_to_go_online(page):
    use(page,'demo'); view(page,'patrol'); assert 'never goes online' in text(page,'#daily') and page.locator('#daily button,.choice:has([value=new])').count()==0; page.evaluate('()=>dailyPull()'); assert page.evaluate('()=>dailyNow')is None and text(page,'#navPatrol')==''
    assert 'Needs the KAVAL app' in page.evaluate("()=>CONNECTIONS.find(c=>c.id==='record').text")
def a_patrol_can_be_left_or_stopped(page):
    view(page,'patrol'); page.click('.choice:has([value="1000000"])'); page.click('#beatForm .go'); page.wait_for_function("()=>+document.querySelector('#gate0').textContent.replace(/,/g,'')>20000"); assert text(page,'#gate3')=='' and page.locator('#beatForm').count()==0
    page.click('#beatStop'); page.wait_for_selector('#beatForm'); assert 'You stopped' in text(page,'#noteText') and page.evaluate("()=>beatNow")is None and page.inner_text('#msg')==''
    page.click('.choice:has([value="100000"])'); page.click('#beatForm .go'); view(page,'places'); page.wait_for_selector('#noteText:has-text("The patrol is done")',timeout=60000); view(page,'patrol'); assert page.locator('.target').count()==20
def a_target_leads_to_a_check(page):
    use(page,'demo'); view(page,'patrol'); patrol(page,'one.txt','quickprofit-desk.example\nzerodha-vip-trade.example\nSend to neithal.pay1@ybl, guaranteed trading profit at neithal-lnvest.example\n'); names=page.eval_on_selector_all('.target .who b','b=>b.map(x=>x.textContent)'); assert set(names)=={'quickprofit-desk.example','zerodha-vip-trade.example','neithal-lnvest.example'},names
    row=page.locator('.target:has-text("neithal-lnvest.example")').first; assert 'In complaint' in row.inner_text(); row.locator('.targethead').click() if not row.locator('.targetbody').count() else None; page.click('[data-beat-site]'); page.wait_for_selector('#view-lab:not([hidden]) #verdict'); assert 'neithal-lnvest.example' in page.input_value('#labUrl')
    view(page,'patrol'); row=page.locator('.target:has-text("zerodha-vip-trade.example")'); row.locator('.targethead').click(); assert text(page,'[data-beat-site]')=='Read this address'; page.click('[data-beat-site]'); page.wait_for_selector('#view-lab:not([hidden]) #verdict'); assert page.input_value('#labUrl')=='https://zerodha-vip-trade.example/'
def a_finished_patrol_fits_every_screen(page):
    page.emulate_media(reduced_motion='reduce'); use(page,'demo'); view(page,'patrol'); patrol(page,kind='banking'); page.click('[data-beat-say=kept]'); page.evaluate("()=>note('')"); wrong=[]
    for w,h in SIZES+((820,1180),(1093,614),(2560,1200)):
        page.set_viewport_size({'width':w,'height':h}); page.wait_for_timeout(120); over=page.evaluate('document.documentElement.scrollWidth-innerWidth'); wrong+=[(w,over)] if over>1 else []; wrong+=[(w,x) for x in page.evaluate(SQUASHED,'#view-patrol')]
        wrong+=[(w,x) for x in page.evaluate("()=>[...document.querySelectorAll('.gantry li,.beatboard,.exits li')].filter(x=>x.checkVisibility()&&(x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1)).map(x=>'too full: '+x.innerText.slice(0,40))")]
        wrong+=[(w,x) for x in page.evaluate("()=>{const r=document.querySelector('.roadway')?.getBoundingClientRect(),t=[...document.querySelectorAll('.exits li')].filter(x=>x.checkVisibility()).map(x=>{const g=document.createRange();g.selectNodeContents(x);return g.getBoundingClientRect()});return t.filter(b=>b.top<r.top+r.height*.2||b.bottom>r.bottom).map(b=>'exit words touch the road '+Math.round(b.top-r.top))}")]
    page.set_viewport_size({'width':1366,'height':768}); low=page.evaluate(CONTRAST); assert not wrong and not low,(wrong,low)
def every_screen_fits_and_escapes(page):
    evil='<img src=x onerror=hacked=1><b>x</b>'; q='"'+evil+'"'
    csv(page,HEAD[:-1]+',date\n'+''.join(f'"{evil}{i}",{q},{q},"{evil} loan apk at https://t{i%2}.example/{"a"*200}",{evil.replace(",","")}@ybl,{q},reported,2026-12-{1+i:02}\n' for i in range(16)),'<i>evil.csv')
    names=PAGES
    for data in (None,'demo'):
        if data: use(page,data)
        for w,h in SIZES+((820,1180),(1093,614)):
            page.set_viewport_size({'width':w,'height':h})
            for n in names:
                view(page,n); page.wait_for_timeout(20)
                over=page.evaluate("n=>{const v=document.querySelector('#view-'+n);return [document.documentElement.scrollWidth-innerWidth,v.scrollWidth-v.clientWidth]}",n); assert max(over)<=1,(w,n,over)
        assert page.evaluate("typeof hacked")=='undefined' and page.locator('main img[src=x],main b b,#rail img').count()==0
def ai_misses_are_shown(page):
    view(page,'lab'); page.wait_for_selector('#labSites button'); hosts=page.eval_on_selector_all('#labSites button','b=>b.map(x=>x.dataset.site)'); shown=0
    for h in hosts:
        page.click(f'[data-site="{h}"]'); page.wait_for_selector('#verdict'); pays,ai=page.evaluate("()=>{const c=labCapture;return [c.views.phone.payments||[],c.ai?.fields?.payment_id||null]}")
        if not page.locator('#readPage').count(): continue
        page.click('#readPage'); page.wait_for_selector('#aiForm :is(table,p)'); t=text(page,'#aiForm')
        if not page.locator('#aiForm table').count(): assert 'record' in t.lower(),(h,t); continue
        found='Nothing given' not in t.split('Payment ID shown')[1].split('Words that')[0]
        if pays: shown+=1; assert found and ('AI missed it' not in t or pays[0] in t),(h,pays,t)
        else: assert 'AI missed it' not in t,(h,t)
    assert shown>=1,'no recorded site with a payment ID was checked'
def phone_and_projector_look_right(page):
    names=PAGES
    use(page,'demo'); view(page,'lab'); page.wait_for_selector('#labSites button'); page.click('[data-site="neithal-lnvest.example"]'); page.wait_for_selector('#verdict')
    page.set_viewport_size({'width':390,'height':844}); wrong=[]
    for n in names:
        page.evaluate("scrollTo(0,document.body.scrollHeight)"); page.evaluate("n=>(document.querySelector(`#rail a[href='#${n}']`)||document.querySelector(`#rail [data-set='${n}'] .head`)).click()",n); page.wait_for_timeout(80)
        if page.evaluate('scrollY')>5: wrong.append(n+' opens halfway down on a phone')
        wrong+=[f'{n} on a phone: {t}' for t in page.evaluate(SQUASHED,'#view-'+n)+page.evaluate(PHONE_TOP,n)]
    for w in (1920,2560):
        page.set_viewport_size({'width':w,'height':1080})
        for n in names:
            if n=='complaints': continue
            view(page,n); page.wait_for_timeout(40)
            l,r=page.evaluate("n=>{const v=document.querySelector('#views').getBoundingClientRect(),kids=[...document.querySelectorAll('#view-'+n+'>*, #view-'+n+' .page>*')].map(x=>x.getBoundingClientRect()).filter(x=>x.width);return [Math.min(...kids.map(x=>x.left))-v.left,v.right-Math.max(...kids.map(x=>x.right))]}",n)
            if abs(l-r)>30: wrong.append(f'{n} at {w}: {l:.0f} px free on the left, {r:.0f} px on the right')
    assert not wrong,wrong
PHONE_TOP="""n=>{const box=s=>document.querySelector(s)?.getBoundingClientRect(),rail=box('#rail'),sub=box('#rail .on .pages'),first=[...document.querySelectorAll('#view-'+n+' :is(section,.list,.filters,form,.hero,#queue,input)')].find(x=>x.checkVisibility()).getBoundingClientRect(),out=[]
 if(rail.top>62)out.push('the top buttons take two rows');if(sub&&Math.abs(sub.top-rail.bottom)>2)out.push('gap of '+Math.round(sub.top-rail.bottom)+' px above the page names');if(sub&&first.top<sub.bottom-1)out.push('the page starts under its own menu')
 const g=document.querySelector('#view-'+n+' .graph');if(g&&g.scrollWidth>g.clientWidth+1)out.push('the picture of the group is cut off');return out}"""
SQUASHED="""s=>{const out=[];for(const x of document.querySelectorAll(s+' :is(p,li,h2,h3,td,button,label)')){if(!x.innerText?.trim()||!x.checkVisibility())continue;const b=x.getBoundingClientRect(),lh=parseFloat(getComputedStyle(x).lineHeight)||20
 if(x.closest('.lane-signs'))continue // this row moves sideways while you scroll
 let q=x.parentElement,scrolls=false;for(;q&&q.id!=='views';q=q.parentElement)if(/auto|scroll/.test(getComputedStyle(q).overflowX))scrolls=true
 if(b.right>innerWidth+1&&!scrolls)out.push('cut off: '+x.innerText.slice(0,40));else if(b.width<60&&b.height>lh*3.5)out.push('squashed: '+x.innerText.slice(0,40))}return out}"""
def text_is_readable(page):
    use(page,'demo'); view(page,'lab'); page.wait_for_selector('#labSites button'); page.click('[data-site="neithal-lnvest.example"]'); page.wait_for_selector('#verdict'); page.wait_for_timeout(300)
    page.emulate_media(reduced_motion='reduce'); low={}
    view(page,'complaints')
    for mark in ('High','Review','Routine'): page.locator(f'.row:has(em.{mark})').first.click(); low.update({'chosen row: '+k:v for k,v in page.evaluate(CONTRAST).items()})
    for n in PAGES:
        view(page,n); page.wait_for_timeout(60); bad=page.evaluate(CONTRAST); low.update({n+': '+k:v for k,v in bad.items()})
    assert not low,low
CONTRAST="""()=>{const rgb=s=>(s.match(/[\\d.]+/g)||[]).map(Number),lum=c=>{const f=c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*f[0]+.7152*f[1]+.0722*f[2]},out={}
 const back=n=>{for(;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c.length<4||c[3]>.9)return c}return [255,255,255]}
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t
 while(t=w.nextNode()){const p=t.parentElement;if(!t.data.trim()||!p.checkVisibility({visibilityProperty:true})||p.closest('svg,script,style,option,.watermark,.sr,:disabled')||!p.getClientRects().length)continue
  const s=getComputedStyle(p),a=lum(rgb(s.color)),b=lum(back(p)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),big=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700
  if(r<(big?3:4.5))out[t.data.trim().slice(0,40)]=r.toFixed(2);if(parseFloat(s.fontSize)<11)out['tiny '+t.data.trim().slice(0,30)]=s.fontSize}return out}"""

def case_ask(page,q):
    n=page.locator('#caseTalk .said').count(); page.fill('#caseQ',q); page.press('#caseQ','Enter'); page.wait_for_function('n=>document.querySelectorAll("#caseTalk .said:not(.waiting)").length>n',arg=n); return page.inner_text('.said.new')
def a_case_answers_with_its_rows(page):
    view(page,'cases'); assert page.locator('.bay').count()==2; page.click('.bay >> nth=0'); page.wait_for_selector('#caseStrip'); page.wait_for_function("()=>document.querySelector('.casenums dd').textContent==='421'") # it counts up
    page.wait_for_timeout(1700); drawn=page.evaluate("()=>{const c=document.querySelector('#caseStrip'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=16)if(d[i]>240&&d[i+1]>180&&d[i+2]<60)n++;return n}"); assert drawn>40,('no yellow payment marks',drawn)
    t=case_ask(page,'Who are the top 10 contacts?'); assert '90000 71340, 62 times' in t and page.locator('.said.new tbody tr:not(.from)').count()==8; page.click('.said.new [data-all]'); assert page.locator('.said.new tbody tr:not(.from)').count()==10
    page.click('.said.new [data-line] >> nth=0'); page.wait_for_selector('#caseBox[open] .here'); row=page.inner_text('#caseBox .here'); assert '9000071340' in row and page.inner_text('#caseBox .here th') in page.inner_text('#caseBoxTitle'); page.keyboard.press('Escape'); assert page.is_hidden('#caseBox')
    # A short second question goes on from the first, and Tamil gets a Tamil answer.
    assert '3' in case_ask(page,'only 3') and page.locator('.said.new tbody tr:not(.from)').count()==3; t=case_ask(page,'இரவு 2 மணி முதல் 4 மணி வரை என்ன அழைப்புகள்?'); assert re.search('[஀-௿]{4}',page.inner_text('.said.new .saying')) and page.locator('.said.new tbody tr:not(.from)').count()==7,t
    # What the records cannot say is said plainly, and nobody is called guilty.
    assert 'did not understand' in case_ask(page,'who will win the election') and page.locator('.said.new table').count()==0; assert page.locator('.said.new table').count()==0; t=case_ask(page,'is he guilty'); assert 'guilty' in t.lower() and page.locator('.said.new table').count()==0
    t=case_ask(page,'closing balance of the account'); assert 'Did you mean' in t and page.locator('.said.new table').count()==0; page.click('.said.new [data-ask]'); page.wait_for_selector('.said.new .facts-table')
    t=case_ask(page,'<img src=x onerror=alert(1)> top contacts'); assert '<img src=x' in t and page.locator('#view-cases img').count()==0
    page.click('.why [data-ask] >> nth=6'); page.wait_for_function("()=>document.querySelector('.said.new .facts-table')?.innerText.includes('Payment time')"); assert 'sign to check' in page.inner_text('.said.new')
    asked=page.locator('#caseTalk .said').count(); page.click('[data-act=back]'); page.click('.bay >> nth=1'); page.wait_for_selector('#caseTalk'); assert page.locator('#caseTalk .said').count()==0,'one case shows the questions of another'; page.click('[data-act=back]'); assert page.inner_text('.bay >> nth=0 >> .casefacts').strip().endswith(f'{asked} questions'); page.click('.bay >> nth=0'); page.wait_for_selector('.said.new'); assert page.locator('#caseTalk .said').count()==asked
def a_case_fits_every_screen(page):
    view(page,'cases'); page.click('.bay >> nth=0'); page.wait_for_selector('#caseStrip'); case_ask(page,'Which calls were within 5 minutes of a payment?')
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        for tab in ('ask','files','papers'):
            page.click(f'[data-tab={tab}]'); page.wait_for_timeout(120); assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,tab); assert page.get_attribute(f'#tab-{tab}','aria-selected')=='true'
    page.set_viewport_size({'width':1366,'height':768}); page.click('#tab-ask'); page.keyboard.press('ArrowRight'); assert focused(page)=='tab-files'; assert page.locator('.filetable tbody tr').count()==7 and page.locator('.filetable .red,.filetable [data-refused]').count()>=2
    page.click('.filetable [data-refused] >> nth=0'); page.wait_for_selector('#caseBox[open]'); assert page.locator('#caseBox tbody tr').count()==3; page.click('#caseBox [data-act=shut]'); page.keyboard.press('ArrowRight') if focused(page).startswith('tab-') else page.click('#tab-papers'); assert 'need the KAVAL app' in page.inner_text('#caseBody')
    page.click('#tab-ask'); page.evaluate('scrollTo(0,0)'); b=page.locator('#caseStrip').bounding_box(); page.mouse.move(b['x']+b['width']*.76,b['y']+b['height']*.42); page.wait_for_selector('#stripTip:not([hidden])'); page.mouse.click(b['x']+b['width']*.76,b['y']+b['height']*.42); page.wait_for_function("()=>document.querySelector('.said.new .asked')?.innerText.includes('Show the calls on')"); assert page.locator('.said.new tbody tr:not(.from)').count()>0
FULL=[sample_is_unchanged,a_half_filled_answer_survives_a_second_load,a_case_answers_with_its_rows,a_case_fits_every_screen,keyboard_only,findings_match_the_text,site_check_shows_the_difference,key_evidence_fits_a_laptop_screen,links_explain_and_navigate,search_and_filters,
 replacing_reviewed_data_can_be_undone,export_is_complete,hostile_text_stays_text,layout_holds,large_batches_stay_quick,print_is_one_page,
 today_is_true_to_the_data,a_patrol_says_why,a_patrol_reads_your_own_list,the_single_page_never_offers_to_go_online,a_patrol_can_be_left_or_stopped,a_target_leads_to_a_check,a_finished_patrol_fits_every_screen,groups_show_what_is_shared,the_bank_answer_joins_strangers,a_corrected_clue_changes_the_money_trail,money_fits_every_screen,asking_a_bank_needs_every_check,lab_compares_two_visits,messages_are_checked_while_typing,notices_need_every_check,places_are_true_to_the_data,disagreements_show_both_sides,single_page_says_what_needs_the_app,an_officer_corrects_clues,rules_show_what_they_change,only_finished_checks_get_a_tick,the_stopwatch_counts_mistakes,tour_visits_every_stop,tamil_menu_and_guide,names_on_the_map_do_not_collide,phone_and_projector_look_right,ai_misses_are_shown,every_screen_fits_and_escapes,text_is_readable]
failed=0
with sync_playwright() as p:
    browser=p.chromium.launch()
    def run(check):
        context=browser.new_context(viewport={'width':1366,'height':768},offline=True,accept_downloads=True); page=context.new_page()
        page.set_default_timeout(6000); problems=[]
        page.on('pageerror',lambda x:problems.append(str(x)))
        page.on('console',lambda m:problems.append(m.text) if m.type=='error' else None)
        page.on('request',lambda r:problems.append('network request '+r.url) if not r.url.startswith(('file:','blob:')) else None)
        try:
            page.goto(URL+'#complaints'); page.wait_for_selector('.row'); use(page,'reset'); check(page); assert not problems,problems
            print('PASS ',check.__name__.replace('_',' ')); return 0
        except Exception as x:
            print('FAIL ',check.__name__.replace('_',' '),'\n     ',type(x).__name__,str(x)[:700],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1]); return 1
        finally: context.close()
    checks=FULL
    part,parts=map(int,args.part.split('/')); checks=[c for c in checks if c.__name__ in args.names] if args.names else checks[part-1::parts]
    assert checks and (not args.names or len(checks)==len(set(args.names))),'No such test: '+', '.join(args.names)
    failed=sum(run(c) for c in checks)
    browser.close()
print(f'{len(checks)-failed} passed, {failed} failed'); sys.exit(1 if failed else 0)
