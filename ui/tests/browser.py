"""Interface checks in a real browser. Synthetic data only, network disabled.
Run:  python ui/tests/browser.py [--root FOLDER] [--built] [--save FOLDER] [--part 1/3]
--root   folder holding core/, ui/ and qa/ (default: this checkout)
--built  test KAVAL-Demo.html instead of ui/index.html
--save   also save print PDFs there
--part   run one share of the checks, so several can run side by side
Needs the C1/C2 rules in core/. With older rules only the fallback check runs."""
import argparse,json,re,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright

args=argparse.ArgumentParser()
args.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2])
args.add_argument('--built',action='store_true')
args.add_argument('--save',type=Path)
args.add_argument('--part',default='1/1')
args=args.parse_args()
root=args.root.resolve()
URL=(root/('KAVAL-Demo.html' if args.built else 'ui/index.html')).as_uri()
HEAD='id,district,language,story,payee,contact,role\n'
SIZES=((1366,768),(1920,1080),(390,844))

def csv(page,text,name='test.csv'):
    page.set_input_files('#file',{'name':name,'mimeType':'text/csv','buffer':text.encode('utf8')})
    page.wait_for_function("n=>document.querySelector('#stats').textContent.includes(n)||document.querySelector('#msg').textContent",arg=name)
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
    page.click('#examples')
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
    assert '+91 90000 00009' in t and 'Phone · Excluded' in t and 'WhatsApp · Inferred' in t
    assert page.locator('mark.excluded').count()==1
    pick(page,'KV-106'); assert 'Phone · Unclear' in text(page)
    pick(page,'KV-107'); assert 'No site, phone number' in text(page) and 'Unknown. No site name' in text(page)
    assert page.locator('.story[lang=ta]').count()==0
    pick(page,'KV-103'); assert page.locator('.story[lang=ta]').count()==1

def site_check_shows_the_difference(page):
    page.click('#examples')
    pick(page,'KV-101')
    assert page.eval_on_selector_all('.compare span','s=>s.map(x=>x.textContent)')==['neithal-invest','neithal-lnvest']
    assert page.eval_on_selector_all('.compare i','s=>s.map(x=>x.textContent)')==['i','l']
    assert 'Look-alike' in text(page) and 'not proof' in text(page)
    flagged=page.eval_on_selector_all('.row','r=>r.filter(x=>x.querySelector(".site")).map(x=>x.dataset.id)')
    assert flagged==['KV-101','KV-102','KV-103'],flagged
    pick(page,'KV-105')
    assert 'Listed genuine site' in text(page) and 'does not make it fraudulent' in text(page)
    cases={'marudam-bank':['marudham-bank','marud am-bank'],'marudham-bankx':['marudham-bank ','marudham-bankx'],'marduham-bank':['marudham-bank','marduham-bank']}
    for host,want in cases.items():
        csv(page,HEAD+f'A,Erode,English,Opened {host}.example,,,unknown\n',host+'.csv')
        assert page.eval_on_selector_all('.compare span','s=>s.map(x=>x.textContent)')==want,host
    csv(page,HEAD+'A,Erode,English,Not marudham-bank.example but quickprofit-desk.example,,,unknown\n','two.csv')
    assert 'Previously reported site' in text(page,'#queue')

def key_evidence_fits_a_laptop_screen(page):
    page.click('#examples'); page.click('#review'); pick(page,'KV-102'); page.click('#review')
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
    page.click('#examples')
    for q in ('90000 00001','9000000001','+91 90000-00001'):
        page.fill('#search',q); assert ids(page)==['KV-101','KV-102'],q
    page.fill('#search','lnvest'); assert ids(page)==['KV-101','KV-102']
    page.fill('#search',''); page.select_option('#filter','site'); assert ids(page)==['KV-101','KV-102','KV-103']
    page.select_option('#filter','open'); page.click('#review')
    assert len(ids(page))==6 and 'Flagged for review' in text(page)
    page.click('#next'); assert selected(page)==ids(page)[0]

def replacing_reviewed_data_can_be_undone(page):
    pick(page,'TN-042'); page.click('#dismiss')
    page.click('#reset'); assert '0 / 6' in text(page,'#stats') and '1 decision cleared' in text(page,'#noteText')
    page.click('#undo'); assert '1 / 6' in text(page,'#stats') and selected(page)=='TN-042' and 'Lead dismissed' in text(page)
    assert page.is_hidden('#undo')
    for bad in ('bad','',HEAD,HEAD+'A,x,x,x,,,boss\n',HEAD+'A,x,x,"x,,,unknown\n'):
        page.evaluate("document.querySelector('#msg').textContent=''")
        page.set_input_files('#file',{'name':'bad.csv','mimeType':'text/csv','buffer':bad.encode()})
        page.wait_for_function("document.querySelector('#msg').textContent")
        assert 'Nothing was changed' in text(page,'#msg') and '1 / 6' in text(page,'#stats') and selected(page)=='TN-042'
    page.set_input_files('#file',{'name':'big.csv','mimeType':'text/csv','buffer':b'x'*1048577})
    page.wait_for_function("document.querySelector('#msg').textContent.includes('1 MiB')")
    page.click('#reset'); page.click('#examples'); assert page.is_hidden('#undo') and text(page,'#msg')==''

def export_is_complete(page):
    page.click('#examples'); pick(page,'KV-101')
    assert page.is_disabled('#export')
    page.click('#review')
    with page.expect_download() as d: page.click('#export')
    out=json.loads(d.value.path().read_text(encoding='utf8'))
    assert d.value.suggested_filename=='kaval-KV-101.json'
    assert set(out)=={'demo','ruleVersion','record','reason','decision'} and out['demo'] is True
    assert set(out['record'])=={'id','district','language','story','payee','contact','role','peers','excluded','priority','findings','links','watchlist'}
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
    for load in (lambda:page.click('#reset'),lambda:page.click('#examples'),lambda:csv(page,data,'long.csv')):
        for w,h in SIZES:
            page.set_viewport_size({'width':w,'height':h}); load()
            for id in ids(page)[:7]:
                pick(page,id); assert fits(page),(w,id)
                if w>900:
                    box=page.locator('#review').bounding_box(); assert 0<box['y'] and box['y']+box['height']<=h,'decision buttons off screen'
    for w,h in ((1024,600),(1093,614),(900,500),(320,640)):
        page.set_viewport_size({'width':w,'height':h}); page.click('#examples'); assert fits(page),w

def large_batches_stay_quick(page):
    rows=HEAD+''.join(f'R{i},Salem,English,Paid one@ybl from https://site{i}.example,one@ybl,C{i%2},reported\n' for i in range(500))
    t=time.perf_counter(); csv(page,rows,'500.csv'); loaded=time.perf_counter()-t
    assert len(ids(page))==500 and page.locator('[data-peer]').count()==25
    page.focus('.row[aria-selected=true]')
    t=time.perf_counter()
    for _ in range(10): page.keyboard.press('ArrowDown')
    assert selected(page)=='R10'; step=(time.perf_counter()-t)/10
    page.click('.more'); assert page.locator('[data-peer]').count()==499
    print(f'      500 linked complaints: import {loaded*1000:.0f} ms, each arrow key {step*1000:.0f} ms')
    assert loaded<4 and step<.5

def print_is_one_page(page):
    page.click('#examples')
    for id in ('KV-101','KV-102','KV-104'):
        pick(page,id); page.click('#review')
        pdf=page.pdf(prefer_css_page_size=True,format='A4')
        if args.save: args.save.mkdir(parents=True,exist_ok=True); (args.save/f'{id}.pdf').write_bytes(pdf)
        assert len(re.findall(rb'/Type\s*/Page[^s]',pdf))==1,id+' needs more than one page'
    page.emulate_media(media='print')
    for sel in ('header','.bar','#left','#review','footer'): assert page.is_hidden(sel),sel
    t=text(page); assert page.is_visible('.watermark') and 'Flagged for review' in t and 'UTC' in t and 'not a notice' in t
    page.emulate_media(media='screen'); assert page.is_hidden('.watermark')

def older_rules_show_unknown(page):
    page.evaluate("()=>{const a=Kaval.analyze;Kaval.analyze=r=>a(r).map(({findings,links,watchlist,...x})=>x);Kaval.demoWatchlist=undefined}")
    page.click('#reset'); pick(page,'TN-041')
    t=text(page); assert t.count('Unknown.')==2 and 'TN-042' in t and 'Contact match excluded' in t

FULL=[sample_is_unchanged,keyboard_only,findings_match_the_text,site_check_shows_the_difference,key_evidence_fits_a_laptop_screen,links_explain_and_navigate,search_and_filters,
 replacing_reviewed_data_can_be_undone,export_is_complete,hostile_text_stays_text,layout_holds,large_batches_stay_quick,print_is_one_page,older_rules_show_unknown]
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
            page.goto(URL); check(page); assert not problems,problems
            print('PASS ',check.__name__.replace('_',' ')); return 0
        except Exception as x:
            print('FAIL ',check.__name__.replace('_',' '),'\n     ',type(x).__name__,str(x)[:700],'line',[f.lineno for f in __import__('traceback').extract_tb(x.__traceback__) if f.filename==__file__][-1]); return 1
        finally: context.close()
    page=browser.new_page(); page.goto(URL); full=page.evaluate("typeof Kaval.extractFindings==='function'"); page.close()
    checks=FULL if full else [older_rules_show_unknown]
    part,parts=map(int,args.part.split('/')); checks=checks[part-1::parts]
    failed=sum(run(c) for c in checks)
    browser.close()
if not full: print('SKIPPED',len(FULL)-1,'checks: core/ here is older than C1/C2. Use --root with a combined folder.')
print(f'{len(checks)-failed} passed, {failed} failed'); sys.exit(1 if failed else 0)
