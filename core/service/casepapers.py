"""Letters, reports and officers' own templates for one case, in English or Tamil. Each comes as Word, PDF and plain text. Nothing is ever sent.
Every paper is a list of simple blocks first, so the three files always say the same."""
import io,json,re,zipfile
from html import escape as h
from docx import Document
from docx.oxml.ns import qn
from docx.shared import Cm,Pt
from .notices import _page,clean,when
class PaperError(ValueError):
    def __init__(self,message,fields=()): super().__init__(message);self.fields=list(fields)
TOP='DRAFT FOR INTERNAL CHECKING. NOT ISSUED. SYNTHETIC DATA.'
EXTRACT='This document is a processed extract. Original files are preserved unaltered.'
KINDS={'telecom':('Letter to a phone company','தொலைபேசி நிறுவனத்திற்குக் கடிதம்'),'bank':('Letter to a bank','வங்கிக்குக் கடிதம்'),'report':('Investigation report','விசாரணை அறிக்கை'),'summary':('Case summary','வழக்குச் சுருக்கம்'),'template':('Your own template','உங்கள் சொந்த வடிவம்')}
ASKS={'telecom':{'cdr':('Call records with IMEI, IMSI and tower for each line','ஒவ்வொரு வரியிலும் IMEI, IMSI, கோபுரம் உள்ள அழைப்புப் பதிவுகள்'),'caf':('The subscriber form with the papers that were given','சந்தாதாரர் படிவமும் அதனுடன் கொடுத்த ஆவணங்களும்'),'ipdr':('Internet records with public address, port and time','பொது முகவரி, போர்ட், நேரம் உள்ள இணையப் பதிவுகள்'),'imei':('Every number that was used in the handsets named above','மேலே உள்ள கைபேசிகளில் பயன்படுத்திய எல்லா எண்களும்')},
 'bank':{'statement':('The statement with the date and time of each payment','ஒவ்வொரு பரிமாற்றத்தின் தேதியும் நேரமும் உள்ள அறிக்கை'),'holder':('The name, address and identity papers of the holder','கணக்கு வைத்திருப்பவரின் பெயர், முகவரி, அடையாள ஆவணங்கள்'),'linked':('Phone numbers, payment IDs and other accounts linked to it','இணைக்கப்பட்ட தொலைபேசி எண்கள், பணம் செலுத்தும் ஐடிகள், பிற கணக்குகள்'),'logins':('Internet address and time of each online login','ஒவ்வொரு இணைய உள்நுழைவின் முகவரியும் நேரமும்')}}
NEED={'to':'Who the letter goes to','things':'The numbers or accounts it is about','start':'The first day','end':'The last day','asks':'What you ask for','law':'The legal power for the request'}
def day(d,ta=False): return f'{d[8:10]}/{d[5:7]}/{d[:4]}' if re.fullmatch(r'\d{4}-\d\d-\d\d',d or '') else ''
split=lambda s:list(dict.fromkeys(x.strip() for x in re.split(r'[,;\n]+',s or '') if x.strip()))
def checked(kind,f):
    """Says everything that is missing at once. A letter with an empty place is never made."""
    miss=[k for k in ('to','law') if len((f.get(k) or '').strip())<3]+[k for k in ('start','end') if not day(f.get(k))]+([] if split(f.get('things')) else ['things'])+([] if [a for a in f.get('asks') or [] if a in ASKS[kind]] else ['asks'])
    if miss: raise PaperError('Still missing: '+', '.join(NEED[m] for m in miss)+'.',miss)
    if f['start']>f['end']: raise PaperError('The first day is after the last day.',['start','end'])
    wrong=[x for x in split(f['things']) if kind=='telecom' and not re.fullmatch(r'\d{10,16}',re.sub(r'[\s+-]','',x))]
    if wrong: raise PaperError(f'“{wrong[0][:40]}” is not a phone number or a handset number.',['things'])
def letter(kind,c,f,by,at):
    ta=f.get('lang')=='ta';t=1 if ta else 0;L=lambda en,tamil:tamil if ta else en;what=split(f['things'])
    return [('small',L('From','அனுப்புநர்')),('p',f'{by}\n{c["station"]}\n{c["district"]}'),('small',L('To','பெறுநர்')),('p',f['to'].strip()),
     ('facts',[(L('Case','வழக்கு'),c['number']),(L('Date','தேதி'),when(at)),*([(L('Your file number','கோப்பு எண்'),f['reference'].strip())] if (f.get('reference') or '').strip() else [])]),
     ('h1',L('Request for records','பதிவுகள் கேட்டு விண்ணப்பம்') if kind=='telecom' else L('Request for account details','கணக்கு விவரங்கள் கேட்டு விண்ணப்பம்')),
     ('p',L(f'Sir or Madam,\nThis office is looking into the case named above. Please give the records below for the time from {day(f["start"])} to {day(f["end"])}.',f'ஐயா / அம்மா,\nமேலே உள்ள வழக்கை இந்த அலுவலகம் விசாரித்து வருகிறது. {day(f["start"])} முதல் {day(f["end"])} வரை உள்ள பின்வரும் பதிவுகளைத் தரும்படி கேட்டுக்கொள்கிறோம்.')),
     ('h2',L('Numbers' if kind=='telecom' else 'Accounts and payment IDs','எண்கள்' if kind=='telecom' else 'கணக்குகளும் பணம் செலுத்தும் ஐடிகளும்')),('list',what),('h2',L('What we ask for','கேட்கும் விவரங்கள்')),('list',[ASKS[kind][a][t] for a in f['asks'] if a in ASKS[kind]]),
     ('p',L(f'Legal power, as written by the officer: {f["law"].strip()}',f'அதிகாரி எழுதிய சட்ட அதிகாரம்: {f["law"].strip()}')),
     ('p',L('Please send the records as Excel or CSV, with the certificate for electronic records. Please do not tell the holder about this request.','பதிவுகளை Excel அல்லது CSV வடிவில், மின்னணுப் பதிவுச் சான்றிதழுடன் அனுப்பவும். இந்த விண்ணப்பம் பற்றி எண் அல்லது கணக்கு வைத்திருப்பவரிடம் தெரிவிக்க வேண்டாம்.')),
     ('p',L(f'\nSigned: ______________________\n{by}',f'\nகையொப்பம்: ______________________\n{by}'))]
SHOW={'phone':lambda v:f'{v[:5]} {v[5:]}' if re.fullmatch(r'[6-9]\d{9}',str(v)) else str(v)}
def money(p): 
    r,k=divmod(abs(p),100);s=str(r);s=s if len(s)<4 else re.sub(r'(?<=\d)(?=(\d\d)+$)',',',s[:-3])+','+s[-3:];return ('-' if p<0 else '')+'Rs '+s+(f'.{k:02}' if k else '')
def cell(v,kind,ta):
    """One value of an answer in words, the same way the screen shows it."""
    if v is None or v=='': return ''
    if isinstance(v,dict): (k,x),*_=v.items();return cell(x,{'num':'num','secs':'secs','time':'time','day':'day','phone':'phone'}.get(k,'text'),ta)
    if kind=='way': return {'in':('came in','வந்தது'),'out':('made','செய்தது'),'sms-in':('message in','செய்தி வந்தது'),'sms-out':('message out','செய்தி அனுப்பியது'),'forward':('forwarded','திருப்பியது')}.get(v,('not stated','குறிப்பிடவில்லை'))[ta]
    if kind=='side': return {'in':('came in','வந்தது'),'out':('went out','சென்றது')}[v][ta]
    if isinstance(v,list): return v[ta] if kind in ('text','label') and len(v)==2 and kind!='phones' else ', '.join(SHOW['phone'](x) for x in v)
    if kind=='phone': return SHOW['phone'](v)
    if kind=='time': return f'{day(v[:10])} {v[11:16]}'.strip()
    if kind=='day': return day(v)
    if kind=='money': return money(v)
    if kind=='secs': return f'{v//3600} h {v%3600//60} min' if v>=3600 else f'{v//60} min {v%60} s' if v>=60 else f'{v} s'
    if kind=='gap': s=abs(v);return (f'{s//60} min {s%60} s' if s>=60 else f'{s} s')+((' before',' முன்') if v>=0 else (' after',' பின்'))[ta]
    if kind=='num': return f'{v:,}'
    if kind=='any': return SHOW['phone'](v)
    return str(v)
def place(files,s):
    f=files[s[0]]['name'];return f'{f}, page {s[1]//1000}, line {s[1]%1000}' if f.lower().endswith('.pdf') and s[1]>=1000 else f'{f}, row {s[1]}'
def cited(files,src,more=0):
    by={}
    for f,r in src: by.setdefault(f,[]).append(r)
    out='; '.join(place(files,(f,r[0])) if len(r)==1 else (f'{files[f]["name"]}, '+('rows ' if not files[f]['name'].lower().endswith('.pdf') else 'places ')+', '.join(str(x) if x<1000 or not files[f]['name'].lower().endswith('.pdf') else f'{x//1000}/{x%1000}' for x in r)) for f,r in by.items())
    return out+(f' and {more} more' if more>0 else '')
def answer_blocks(a,ta,most=15):
    t=1 if ta else 0;out=[('h3',a['question']),('p',a['say']['ta' if ta else 'en'])]
    if a.get('note'): out.append(('small',a['note'][t]))
    if a.get('rows'): out.append(('table',[c['ta' if ta else 'en'] for c in a['cols']]+['மூலம்' if ta else 'Source'],[[cell(v,c['t'],t) for v,c in zip(r['cells'],a['cols'])]+[cited(a['files'],r['src'][:4],r.get('srcN',len(r['src']))-4)] for r in a['rows'][:most]]))
    if a.get('n',0)>most and a.get('rows'): out.append(('small',f'{most} of {a["n"]} lines are shown.' if not ta else f'{a["n"]} வரிகளில் {most} காட்டப்படுகின்றன.'))
    return out
def report(kind,c,files,look,chat,f,by,at):
    ta=f.get('lang')=='ta';t=1 if ta else 0;L=lambda en,tamil:tamil if ta else en;ready=[x for x in files if x.get('readSha')];n=look['counts'];cite=[{'name':x['name']} for x in look['files']]
    b=[('h1',KINDS[kind][t]),('facts',[(L('Case','வழக்கு'),c['number']),(L('Station','காவல் நிலையம்'),c['station']),(L('District','மாவட்டம்'),c['district']),(L('Day of the incident','சம்பவ நாள்'),day(c['incident']) or L('Not written down','எழுதப்படவில்லை')),(L('Prepared by','தயாரித்தவர்'),by),(L('Prepared on','தயாரித்த நேரம்'),when(at))]),('h2',L('What happened','நடந்தது')),('p',c['description'] or L('Nothing was written down.','எதுவும் எழுதப்படவில்லை.')),
     ('h2',L('What was read','படித்த பதிவுகள்')),('p',L(f'{len(ready)} files: {n["calls"]} calls and messages, {n["sessions"]} internet sessions, {n["people"]} subscriber forms and {n["money"]} payments.',f'{len(ready)} கோப்புகள்: {n["calls"]} அழைப்புகளும் செய்திகளும், {n["sessions"]} இணைய இணைப்புகள், {n["people"]} சந்தாதாரர் படிவங்கள், {n["money"]} பணப் பரிமாற்றங்கள்.')),
     ('h2',L('What stands out','கவனிக்க வேண்டியவை')),('small',L('These are signs to check. They do not prove who did what.','இவை சரிபார்க்க வேண்டிய குறிப்புகள் மட்டுமே. யார் செய்தார் என்பதற்குச் சான்று அல்ல.')),('list',[f'{x["say"][t]} [{cited(cite,x["src"][:4],x["srcN"]-4)}]' for x in look['found']] or [L('Nothing.','எதுவும் இல்லை.')]),
     ('h2',L('Next steps','அடுத்த படிகள்')),('list',[f'{x["do"][t]}. {x["why"][t]}'+(f' [{cited(cite,x["src"][:3],x["srcN"]-3)}]' if x['src'] else '') for x in look['steps']] or [L('No open lead was found in these records.','இந்தப் பதிவுகளில் வேறு தடயம் இல்லை.')])]
    if kind=='report':
        pick=[a for a in chat if a['id'] in (f.get('answers') or [])]
        if pick: b.append(('h2',L('Questions and answers','கேள்விகளும் பதில்களும்')))
        for a in pick: b+=answer_blocks(a,ta)
        if (f.get('remarks') or '').strip(): b+=[('h2',L('Remarks of the officer','அதிகாரியின் குறிப்பு')),('p',f['remarks'].strip()[:4000])]
    b+=[('h2',L('Source files','மூலக் கோப்புகள்')),('table',[L('File','கோப்பு'),L('Kind','வகை'),L('Lines used','பயன்படுத்திய வரிகள்'),L('Lines refused','ஏற்காத வரிகள்'),'SHA-256'],[[x['name'],x['kindName'],f'{x["records"]:,}',f'{x["rejected"]:,}',x['readSha']] for x in ready]),('p',EXTRACT)]
    return b
# ---- The three files ----
def text(blocks,foot):
    out=[TOP,'']
    for k,v,*more in blocks:
        if k=='facts': out+=[f'{a}: {b}' for a,b in v]
        elif k=='list': out+=['- '+x for x in v]
        elif k=='table': out+=[' | '.join(v)]+[' | '.join(r) for r in more[0]]
        else: out+=[v]
        out.append('')
    return ('\r\n'.join('\r\n'.join(x.split('\n')) for x in map(clean,out))+'\r\n'+foot+'\r\n').encode('utf-8-sig')
def _tamil(d):
    """Word picks another font for Tamil letters. Without this line it may show boxes."""
    for s in d.styles:
        if getattr(s,'font',None) is not None and s.element.rPr is not None:
            f=s.element.rPr.get_or_add_rFonts();f.set(qn('w:cs'),'Nirmala UI')
def docx(blocks,foot):
    d=Document();_page(d,foot);_tamil(d)
    for k,v,*more in blocks:
        if k in ('h1','h2','h3'): d.add_heading(clean(v),int(k[1]))
        elif k=='facts' or k=='table':
            rows=[[a,b] for a,b in v] if k=='facts' else [v,*more[0]];t=d.add_table(rows=0,cols=len(rows[0]));t.style='Light Grid Accent 1' if k=='facts' else 'Light List Accent 1'
            for r in rows:
                for c,x in zip(t.add_row().cells,r):
                    c.text=clean(x)
                    if k=='table':
                        for p in c.paragraphs:
                            for run in p.runs: run.font.size=Pt(8)
            d.add_paragraph()
        elif k=='list':
            for x in v: d.add_paragraph(clean(x),style='List Bullet')
        else:
            p=d.add_paragraph(clean(v))
            if k=='small':
                for r in p.runs: r.font.size=Pt(9)
    f=io.BytesIO();d.save(f);return f.getvalue()
def pdf(blocks,foot,lang):
    s=[]
    for k,v,*more in blocks:
        x=lambda y:h(clean(y)).replace('\n','<br>')
        if k in ('h1','h2','h3','p'): s.append(f'<{k}>{x(v)}</{k}>')
        elif k=='small': s.append(f'<p class="s">{x(v)}</p>')
        elif k=='list': s.append('<ul>'+''.join(f'<li>{x(y)}</li>' for y in v)+'</ul>')
        elif k=='facts': s.append('<table class="f">'+''.join(f'<tr><th>{x(a)}</th><td>{x(b)}</td></tr>' for a,b in v)+'</table>')
        else: s.append('<table class="t"><thead><tr>'+''.join(f'<th>{x(y)}</th>' for y in v)+'</tr></thead>'+''.join('<tr>'+''.join(f'<td>{x(y)}</td>' for y in r)+'</tr>' for r in more[0])+'</table>')
    page=f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><title>KAVAL</title><style>@page{{size:A4;margin:18mm 18mm 20mm}}*{{box-sizing:border-box}}body{{font:10.5pt/1.5 "Segoe UI","Nirmala UI",sans-serif;color:#111;margin:0}}.draft{{border:2px solid #b3261e;color:#b3261e;font-weight:700;text-align:center;padding:5px;margin-bottom:12px}}h1{{font:700 20pt/1.15 Bahnschrift,"Nirmala UI","Segoe UI",sans-serif;margin:16px 0 6px}}h2{{font:700 13pt Bahnschrift,"Nirmala UI","Segoe UI",sans-serif;margin:18px 0 4px;break-after:avoid}}h3{{font-size:11pt;margin:14px 0 2px;break-after:avoid}}p{{margin:4px 0}}.s{{font-size:9pt;color:#444}}table{{width:100%;border-collapse:collapse;margin:8px 0}}th,td{{border:1px solid #bbb;padding:4px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}}.f th{{width:32%;background:#f0f0f0;font-weight:600}}.t{{font-size:8.5pt}}.t th{{background:#f0f0f0}}.t tr{{break-inside:avoid}}</style><div class="draft">{TOP}</div>{"".join(s)}'''
    return printed(page,foot)
def printed(page,foot):
    from .lab import _run
    async def go():
        from playwright.async_api import async_playwright
        async with async_playwright() as p:
            b=await p.chromium.launch()
            try:
                c=await b.new_context(offline=True,java_script_enabled=False);g=await c.new_page();await g.set_content(page)
                return await g.pdf(format='A4',prefer_css_page_size=True,print_background=True,display_header_footer=True,header_template='<span></span>',footer_template=f'<div style="font:8px Segoe UI,Nirmala UI;width:100%;padding:0 18mm;color:#555">{h(foot)} &nbsp; Page <span class="pageNumber"></span></div>')
            finally: await b.close()
    return _run(go())
# ---- An officer's own Word file, with places to fill written as {{name}} ----
PLACE=re.compile(r'\{\{\s*([^{}]{1,60}?)\s*\}\}')
KNOWN={'case number':'number','station':'station','district':'district','incident date':'incident','description':'description','officer':'officer','today':'today'}
def _paragraphs(d):
    def cells(t):
        for r in t.rows:
            for c in r.cells: yield from inside(c)
    def inside(x):
        yield from x.paragraphs
        for t in x.tables: yield from cells(t)
    yield from inside(d)
    for s in d.sections:
        for x in (s.header,s.footer): yield from inside(x)
def open_template(data):
    """The names of the places to fill. A file that can run programs or reach the network is refused."""
    if data[:4]!=b'PK\x03\x04': raise PaperError('Use a Word file that ends in .docx.')
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist())>60*2**20 or any('vbaProject' in n or '/embeddings/' in n for n in z.namelist()): raise PaperError('This Word file holds a program or another file inside it. Save a plain copy first.')
            for n in z.namelist():
                if n.endswith('.rels') and any(b'hyperlink' not in r for r in re.findall(rb'<Relationship [^>]*TargetMode="External"[^>]*>',z.read(n))): raise PaperError('This Word file loads something from another computer when it opens. Save a plain copy first.')
        d=Document(io.BytesIO(data))
    except PaperError: raise
    except Exception: raise PaperError('This Word file could not be opened.')
    names=list(dict.fromkeys(' '.join(m.split()).lower() for p in _paragraphs(d) for m in PLACE.findall(p.text)))
    if not names: raise PaperError('This file has no places to fill. Write them as {{case number}}, {{station}} or any name you like, such as {{name of the shop}}.')
    return d,names[:60]
def fill_template(data,values):
    d,names=open_template(data);miss=[n for n in names if not str(values.get(n) or '').strip()]
    if miss: raise PaperError('Still missing: '+', '.join(miss)+'.',miss)
    for p in _paragraphs(d):
        if not PLACE.search(p.text): continue
        whole=PLACE.sub(lambda m:clean(values[' '.join(m[1].split()).lower()]),p.text);runs=p.runs
        if runs:
            runs[0].text=whole
            for r in runs[1:]: r.text=''
    for s in d.sections: s.header.add_paragraph(TOP)
    f=io.BytesIO();d.save(f);return f.getvalue()
