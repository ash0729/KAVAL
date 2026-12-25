"""Draft notices, intelligence packages, verification codes and evidence files. Nothing here sends anything anywhere."""
import base64,hashlib,hmac,io,json,platform,re,zipfile
from datetime import datetime,timedelta,timezone
from pathlib import Path
import segno
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Cm,Pt,RGBColor
def when(at): return datetime.fromisoformat(at.replace('Z','+00:00')).astimezone(timezone(timedelta(hours=5,minutes=30))).strftime('%d %B %Y, %H:%M India time')
canonical=lambda d:json.dumps(d,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
fingerprint=lambda d:hashlib.sha256(canonical(d)).hexdigest()
def make_code(key,ref,print_):
    raw=base64.b32encode(hmac.new(bytes.fromhex(key),f'{ref}|{print_}'.encode(),hashlib.sha256).digest()).decode()[:12]
    return '-'.join(raw[i:i+4] for i in (0,4,8))
def same_code(a,b): return hmac.compare_digest(a.upper().replace('-','').replace(' ','').encode(),b.replace('-','').encode())
def qr_svg(text):
    f=io.BytesIO();segno.make(text,error='m').save(f,kind='svg',scale=4,border=2,xmldecl=False,svgns=True,dark='#102c40');return f.getvalue().decode()
def _facts(doc,rows):
    t=doc.add_table(rows=0,cols=2);t.style='Light Grid Accent 1'
    for a,b in rows:
        c=t.add_row().cells;c[0].width=Cm(5.2);c[1].width=Cm(11.3);c[0].text=a;c[1].text=clean(b)
def _page(d,foot):
    for s in d.sections:
        p=s.header.paragraphs[0];p.alignment=WD_ALIGN_PARAGRAPH.CENTER;r=p.add_run('DRAFT FOR INTERNAL CHECKING. NOT ISSUED. SYNTHETIC DATA.');r.bold=True;r.font.color.rgb=RGBColor(0x9b,0x2f,0x17)
        s.page_width,s.page_height=Cm(21),Cm(29.7);s.left_margin=s.right_margin=Cm(2.2);s.top_margin=s.bottom_margin=Cm(2)
        s.footer.paragraphs[0].text=foot
    st=d.styles['Normal'];st.font.name='Segoe UI';st.font.size=Pt(10.5)
def _site_rows(n):
    """Who registered and hosts the page, so the officer knows whom to write to."""
    s=n.get('site') or {}
    return [(a,b) for a,b in (('Kind of website',s.get('kind','')+(', confirmed by '+s['by'] if s.get('by') else '')),('Name registered on',s.get('registered','')),('Registered through',', '.join(x for x in (s.get('registrar',''),s.get('abuse','')) if x)),('Hosted by',', '.join(x for x in (s.get('hosting',''),s.get('hostAbuse',''),s.get('country','')) if x)),('Server address',', '.join(s.get('ips',[]))),('Payment IDs on the page',', '.join(s.get('payments',[])))) if b]
def docx(n,code,shots):
    d=Document();_page(d,f'{n["ref"]}   Verification code {code}')
    d.add_heading('Draft request to remove a web page',1)
    d.add_paragraph('The legal wording on this page is a placeholder. It must be approved by the police legal team before any use.')
    _facts(d,[('Reference',n['ref']),('Exact address',n['url']),('Reason chosen',n['ground']),('Complaint',n['id']+', '+n['district']),('Reviewed by',n['reviewer']),('Approving officer',n['approver']+', '+n['rank']),('Approval file number',n['reference']),('Prepared',when(n['at'])),*([('Approved',when(n['approvedAt']))] if n.get('approvedAt') else [])])
    if n.get('site'):
        d.add_heading(n['site']['words']['heading']+' (placeholder)',2)
        for x in n['site']['words']['text']: d.add_paragraph(clean(x))
        d.add_heading('About the website',2);_facts(d,_site_rows(n));d.add_heading('Warning signs found',2)
        for x in n['site']['flags']: d.add_paragraph(clean(x),style='List Bullet')
    d.add_heading('What KAVAL recorded',2)
    d.add_paragraph(n['capture']['title']+'. '+' '.join(n['capture']['reasons']))
    for x in n['capture'].get('signs',[]): d.add_paragraph(clean(x),style='List Bullet')
    for f in n['capture']['flags']: d.add_paragraph(f'{f["label"]} ({f["how"]}): “{f["text"]}”',style='List Bullet')
    pics=[(w,Path(shots)/(v['sha256']+'.png')) for w,v in n['capture']['files'].items()];pics=[x for x in pics if x[1].exists()]
    if pics:
        t=d.add_table(rows=1,cols=len(pics))
        for cell,(who,p) in zip(t.rows[0].cells,pics):
            cell.paragraphs[0].add_run('What the '+who+' was shown').bold=True;cell.add_paragraph().add_run().add_picture(str(p),height=Cm(6))
        d.add_paragraph('Both pictures were taken on '+when(n['capture']['at'])+'.')
    d.add_heading('How to check this draft is real',2)
    d.add_paragraph('Contact the issuing office using a number you already have, not one from this page. Give them the reference and this code:')
    t=d.add_table(rows=1,cols=2);left,right=t.rows[0].cells;r=left.paragraphs[0].add_run(code);r.bold=True;r.font.size=Pt(18)
    img=io.BytesIO();segno.make(f'KAVAL {n["ref"]} {code}',error='m').save(img,kind='png',scale=5,border=2);img.seek(0);right.paragraphs[0].add_run().add_picture(img,width=Cm(2.4))
    h=d.add_heading('Details to help prepare the Section 63 certificate',1);h.paragraph_format.page_break_before=True
    d.add_paragraph('This page only fills in technical details. The person responsible for the device and an expert must check, complete and sign the certificate themselves.')
    _facts(d,[('Device',platform.node()+', '+platform.system()+' '+platform.release()),('Program','KAVAL prototype'),('Fingerprint method','SHA-256'),('Site checked at',when(n['capture']['at'])+' ('+n['capture']['at']+')')]+[(f'Screenshot, {w}',v['sha256']) for w,v in n['capture']['files'].items()]+[('This notice',n['fingerprint'])])
    d.add_paragraph('\nName and signature of person responsible: ______________________________\n\nName and signature of expert: ______________________________')
    f=io.BytesIO();d.save(f);return f.getvalue()
def clean(v):
    """Text that Excel and Word can hold. Control characters would make the file unreadable."""
    return re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]','',str(v if v is not None else ''))
dump=lambda x:json.dumps(x,ensure_ascii=False,indent=2).encode()
def zipped(files,about):
    """Adds the instructions and the list of fingerprints, then packs everything into one ZIP."""
    files={**files,'READ-ME.txt':(about+'\r\n\r\nfingerprints.txt lists the SHA-256 of every other file here.\r\nEasiest check: in KAVAL, open Notices or Packages and choose "Check a file". It names any file that was changed.\r\nBy hand, in PowerShell: Get-FileHash about.json\r\nIf the two values match, the file has not changed since it was made.\r\n').encode()}
    files['fingerprints.txt']=''.join(f'{hashlib.sha256(b).hexdigest()}  {n}\r\n' for n,b in sorted(files.items())).encode();f=io.BytesIO()
    with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
        for n,b in files.items(): z.writestr(n,b)
    return f.getvalue()
def _captures(captures,shots):
    files={}
    for c in captures:
        files[f'{c["id"]}/check.json']=dump(c)
        for who,v in c['views'].items():
            p=Path(shots)/(v.get('sha256','none')+'.png')
            if p.exists(): files[f'{c["id"]}/{who}.png']=p.read_bytes()
            if v.get('text'): files[f'{c["id"]}/{who}.txt']=v['text'].encode()
            q=Path(shots)/(v.get('pageSha256','none')+'.html.gz')
            if v.get('pageSha256') and q.exists(): files[f'{c["id"]}/{who}-page-source.html.gz']=q.read_bytes()
    return files
def case_pack(record,captures,history,intel,shots):
    return zipped({'complaint.json':dump(record),'other-sources.json':dump(intel),'history.json':dump(history),**_captures(captures,shots)},'KAVAL evidence pack for one complaint. Invented practice data.')
def notice_pack(n,code,parts,history_end,shots):
    """The approved notice with everything it rests on."""
    about={'what':'Evidence for one draft notice. Invented practice data. Not issued.','ref':n['ref'],'code':code,'fingerprint':n['fingerprint'],'preparedBy':n['reviewer'],'approvedBy':n['approver'],'rank':n['rank'],'approvedAt':n['approvedAt'],'historyFingerprint':history_end}
    return zipped({'about.json':dump(about),'notice.docx':docx(n,code,shots),'notice.pdf':pdf(n,code,shots),'checks.json':dump(parts['checks']),'website.json':dump(parts.get('website')),'complaint.json':dump(parts['complaint']),'other-sources.json':dump(parts['intel']),'history.json':dump(parts['history']),**_captures(parts['captures'],shots)},f'KAVAL evidence for draft notice {n["ref"]}. Invented practice data. Nothing here has been sent or issued.')
KIND={'payment':'Payment ID','phone':'Phone','site':'Site'}
def _i4c(c):
    x=c['i4c']
    if x['state']=='not checked': return 'Waiting for a second person' if c.get('half') else 'Not looked up'
    if x['state']=='differs': return 'Two officers got different answers'
    return {'found':'Has a record','not found':'No record. This does not mean safe','could not check':'Could not check'}[x['outcome']]+(', '+x['ref'] if x['ref'] else '')+(' (old answer)' if x['old'] else '')
def workbook(c):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment,Font,PatternFill
    w=Workbook();w.remove(w.active)
    def sheet(name,head,rows,widths):
        s=w.create_sheet(name)
        for i,r in enumerate([head,*rows],1):
            for j,v in enumerate(r,1):
                cell=s.cell(i,j);number=isinstance(v,int) and i>1
                cell.value=v if number else clean(v)[:32000]
                if not number: cell.data_type='s'  # words stay words, so a cell starting with = never runs
                cell.alignment=Alignment(wrap_text=True,vertical='top')
                if i==1: cell.font=Font(bold=True,color='FFFFFF');cell.fill=PatternFill('solid',fgColor='0D2536')
        for j,x in enumerate(widths): s.column_dimensions['ABCDEFGHIJ'[j]].width=x
        s.freeze_panes='A2';s.auto_filter.ref=s.dimensions
    sheet('Clues',['Kind','Clue','Complaints','Districts','First seen','Last seen','I4C look-up','What others say'],[[KIND[x['kind']],x['value'],x['count'],', '.join(x['districts']),x['first'],x['last'],_i4c(x),'; '.join(f'{y["source"]} {y["ref"]}: {y["says"]}'+(f', {y["place"]}' if y['place'] else '') for y in x['says'])] for x in c['clues']],[13,30,12,34,12,12,30,52])
    full=any('story' in x for x in c['complaints'])
    sheet('Complaints',['Complaint','District','Date','Kind of scam','Paid to']+(['What happened'] if full else []),[[x['id'],x['district'],x['date'],x['type'],x['payee']]+([x.get('story','')] if full else []) for x in c['complaints']],[16,20,12,20,30]+([80] if full else []))
    sheet('Disagreements',['About','Question','Claims','Settled?','What to do'],[[d['about'],d['title'],'; '.join(f'{y["source"]}: {y["says"]}' for y in d['claims']),'Trusts '+d['settled']['trust']+'. '+d['settled']['reason'] if d['state']=='settled' else 'Still open',d['next']] for d in c['disagreements']] or [['None found','','','','']],[30,28,60,40,50])
    f=io.BytesIO();w.save(f);return f.getvalue()
def summary(p,code):
    """The two-page brief a busy officer reads first."""
    c,g=p['content'],p['content']['group'];d=Document();_page(d,f'{p["ref"]}   Verification code {code}');n=len(c['complaints'])
    d.add_heading(f'{n} complaints about one suspected scam',1);d.add_paragraph(clean(f'{g["label"]}. Seen in {len(g["districts"])} districts'+(f' from {g["first"]} to {g["last"]}' if g['first'] else '')+f'. The clearest shared clue is {g["lead"]}.'))
    d.add_paragraph('This is a lead for officers to check. It is not proof, and it names nobody as guilty. All data here is invented.')
    _facts(d,[('Reference',p['ref']),('For',clean(p['unit'])),('Purpose',p['purpose']),('Prepared by',clean(p['maker'])),('Approved by',clean(p['approver']+', '+p['rank'])),('Approved',when(p['approvedAt'])),("Complainants' details",{'clues':'Left out. Only the clues are here.','hidden':'Their own phone numbers are covered. Read the stories before passing them on.','full':'Full stories are inside, because: '+clean(p['why'])}[p['detail']])])
    d.add_heading('What they share',2)
    for k in c['keys'][:8]: d.add_paragraph(clean(f'{k["label"]} {k["value"]}, in {len(k["ids"])} complaints'),style='List Bullet')
    for k in c['weakLinks'][:4]: d.add_paragraph(clean(f'{k["a"]} and {k["b"]} match on two weaker clues: {"; ".join(k["basis"])}'),style='List Bullet')
    if c.get('accounts'):
        d.add_heading('Where the money goes',2)
        for x in c['accounts'][:6]: d.add_paragraph(clean(f'{", ".join(x["ids"])} pay into {x["bank"]+", " if x["bank"] else ""}{x["name"]}, as the bank wrote.'.replace(' pay into',' pays into' if len(x['ids'])==1 else ' pay into')+(f' {len(x["others"])} other complaint{"" if len(x["others"])==1 else "s"} outside this group also lead{"s" if len(x["others"])==1 else ""} there.' if x['others'] else '')),style='List Bullet')
        d.add_paragraph('An account that several complaints share is a lead. It does not say who is behind them.')
    d.add_heading('Where',2);d.add_paragraph(clean(', '.join(g['districts'])+'. places.geojson opens in map programs. Points show district towns, not addresses.'))
    d.add_heading('What other sources say',2);t=d.add_table(rows=1,cols=4);t.style='Light Grid Accent 1'
    for x,h in zip(t.rows[0].cells,('Clue','Complaints','I4C look-up','Others')): x.text=h
    for x in c['clues'][:10]:
        for y,v in zip(t.add_row().cells,(x['value'],x['count'],_i4c(x),'; '.join(f'{z["source"]}: {z["says"]}' for z in x['says']) or 'Nothing yet')): y.text=clean(v)
    if len(c['clues'])>10: d.add_paragraph(f'And {len(c["clues"])-10} more in clues.xlsx.')
    d.add_heading('Where sources disagree',2);left=[x for x in c['disagreements'] if x['state']!='settled']
    if not c['disagreements']: d.add_paragraph('KAVAL found no disagreement about these clues.')
    for x in c['disagreements'][:8]: d.add_paragraph(clean(f'{x["about"]}: {x["title"]} '+(f'Settled by {x["settled"]["by"]}, who trusts {x["settled"]["trust"]}: {x["settled"]["reason"]}' if x['state']=='settled' else f'Still open. {x["next"]}')),style='List Bullet')
    if len(c['disagreements'])>8: d.add_paragraph(f'And {len(c["disagreements"])-8} more in clues.xlsx.')
    d.add_heading('What is not known',2)
    for x in c['unknown']+([f'{len(left)} disagreements are still open.'] if left else [])+([f'{len(c["leftOut"])} complaints in the group were dismissed by an officer and left out.'] if c['leftOut'] else []): d.add_paragraph(clean(x),style='List Bullet')
    d.add_heading('Is this package real?',2);d.add_paragraph('Phone the unit that made it, on a number you already have. Read out the reference and this code:');r=d.add_paragraph().add_run(code);r.bold=True;r.font.size=Pt(18)
    f=io.BytesIO();d.save(f);return f.getvalue()
def package(p,code,history_end):
    about={'what':'KAVAL intelligence package, version 1. Invented practice data.','ref':p['ref'],'code':code,'fingerprint':p['fingerprint'],**{k:p[k] for k in ('purpose','unit','detail','why','maker','approver','rank','at','approvedAt','batchName','batchDigest')},'historyFingerprint':history_end,'handling':'For the named unit only. This is a lead, not proof.'}
    return zipped({'about.json':dump(about),'1-summary.docx':summary(p,code),'2-clues.xlsx':workbook(p['content']),'places.geojson':dump(p['content']['places']),'everything.json':dump({k:v for k,v in p['content'].items() if k!='places'})},f'KAVAL intelligence package {p["ref"]}. Invented practice data. Start with 1-summary.docx.')
def compare_zip(data,kept):
    """Names every file that differs between a ZIP someone received and the copy KAVAL kept."""
    def read(b):
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            if len(z.infolist())>200 or sum(i.file_size for i in z.infolist())>60*2**20: raise ValueError('large')
            return {i.filename:hashlib.sha256(z.read(i)).hexdigest() for i in z.infolist() if not i.is_dir()}
    a,b=read(data),read(kept);return {'changed':sorted(n for n in a if n in b and a[n]!=b[n]),'missing':sorted(set(b)-set(a)),'added':sorted(set(a)-set(b))[:20]}
def ref_inside(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            i=z.getinfo('about.json');return str(json.loads(z.read(i)).get('ref',''))[:60] if i.file_size<100_000 else ''
    except (zipfile.BadZipFile,KeyError,ValueError,AttributeError,NotImplementedError,RuntimeError): return ''
# ---- The same notice as a PDF, printed by the test browser with the network off ----
def pdf(n,code,shots):
    from html import escape as h
    row=lambda a,b:f'<tr><th>{h(a)}</th><td>{h(clean(b))}</td></tr>';pics=''
    for w,v in n['capture']['files'].items():
        p=Path(shots)/(v['sha256']+'.png')
        if p.exists():
            from PIL import Image
            im=Image.open(p).convert('RGB');im=im.crop((0,0,im.width,min(im.height,im.width*(2 if w=='phone' else 1))));im.thumbnail((900,1100));f=io.BytesIO();im.save(f,'JPEG',quality=80);pics+=f'<figure><figcaption>What the {h(w)} was shown</figcaption><img src="data:image/jpeg;base64,{base64.b64encode(f.getvalue()).decode()}"></figure>'
    facts=[('Reference',n['ref']),('Exact address',n['url']),('Reason chosen',n['ground']),('Complaint',n['id']+', '+n['district']),('Reviewed by',n['reviewer']),('Approving officer',n['approver']+', '+n['rank']),('Approval file number',n['reference']),('Prepared',when(n['at'])),*([('Approved',when(n['approvedAt']))] if n.get('approvedAt') else [])]
    signs=''.join(f'<li>{h(clean(x))}</li>' for x in n['capture'].get('signs',[]))+''.join(f'<li>{h(f["label"])} ({h(f["how"])}): “{h(clean(f["text"]))}”</li>' for f in n['capture']['flags'])
    about='' if not n.get('site') else f'<h2>{h(n["site"]["words"]["heading"])} (placeholder)</h2>'+''.join(f'<p>{h(clean(x))}</p>' for x in n['site']['words']['text'])+f'<h2>About the website</h2><table>{"".join(row(*f) for f in _site_rows(n))}</table><h2>Warning signs found</h2><ul>{"".join(f"<li>{h(clean(x))}</li>" for x in n["site"]["flags"])}</ul>'
    page=f'''<!doctype html><meta charset="utf-8"><title>{h(n["ref"])}</title><style>@page{{size:A4;margin:18mm 18mm 20mm}}*{{box-sizing:border-box}}body{{font:10.5pt/1.5 "Segoe UI","Nirmala UI",sans-serif;color:#111;margin:0}}.draft{{border:2px solid #b3261e;color:#b3261e;font-weight:700;text-align:center;padding:5px}}h1{{font:700 22pt/1.1 Bahnschrift,"Segoe UI",sans-serif;margin:16px 0 6px}}h2{{font:700 13pt Bahnschrift,"Segoe UI",sans-serif;margin:18px 0 4px}}table{{width:100%;border-collapse:collapse}}th,td{{border:1px solid #bbb;padding:5px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}}th{{width:32%;background:#f0f0f0;font-weight:600}}.pics{{display:flex;gap:14px;break-inside:avoid}}figure{{margin:0;flex:1}}figure:last-child{{flex:.42}}figcaption{{font-weight:600;margin-bottom:4px}}img{{width:100%;max-height:75mm;object-fit:contain;object-position:left top;border:1px solid #bbb}}.code{{display:flex;align-items:center;gap:20px;break-inside:avoid}}.code b{{font:700 20pt Bahnschrift,monospace;letter-spacing:.06em}}.code svg{{width:28mm;height:28mm}}.next{{break-before:page}}</style>
<div class="draft">DRAFT FOR INTERNAL CHECKING. NOT ISSUED. SYNTHETIC DATA.</div><h1>Draft request to remove a web page</h1><p>The legal wording on this page is a placeholder. It must be approved by the police legal team before any use.</p><table>{"".join(row(*f) for f in facts)}</table>
{about}<h2>What KAVAL recorded</h2><p>{h(n["capture"]["title"])}. {h(clean(" ".join(n["capture"]["reasons"])))}</p><ul>{signs}</ul><div class="pics">{pics}</div>
<h2>How to check this draft is real</h2><p>Contact the issuing office using a number you already have, not one from this page. Give them the reference and this code:</p><div class="code">{qr_svg(f"KAVAL {n['ref']} {code}")}<b>{h(code)}</b></div>
<div class="next draft">DRAFT FOR INTERNAL CHECKING. NOT ISSUED. SYNTHETIC DATA.</div><h1>Details to help prepare the Section 63 certificate</h1><p>This page only fills in technical details. The person responsible for the device and an expert must check, complete and sign the certificate themselves.</p>
<table>{row('Device',platform.node()+', '+platform.system()+' '+platform.release())}{row('Program','KAVAL prototype')}{row('Fingerprint method','SHA-256')}{row('Site checked at',when(n['capture']['at'])+' ('+n['capture']['at']+')')}{"".join(row('Screenshot, '+w,v['sha256']) for w,v in n['capture']['files'].items())}{row('This notice',n['fingerprint'])}</table><p style="margin-top:22mm">Name and signature of person responsible: ______________________________</p><p style="margin-top:14mm">Name and signature of expert: ______________________________</p>'''
    from .lab import _run
    async def print_it():
        from playwright.async_api import async_playwright
        async with async_playwright() as p:
            b=await p.chromium.launch()
            try:
                c=await b.new_context(offline=True,java_script_enabled=False);g=await c.new_page();await g.set_content(page);foot=f'<div style="font:8px Segoe UI;width:100%;padding:0 18mm;color:#555">{h(n["ref"])} &nbsp; Verification code {h(code)} &nbsp; Page <span class="pageNumber"></span></div>'
                return await g.pdf(format='A4',prefer_css_page_size=True,print_background=True,display_header_footer=True,header_template='<span></span>',footer_template=foot)
            finally: await b.close()
    return _run(print_it())
# ---- Every result in one table ----
def results_csv(t):
    import csv
    f=io.StringIO();w=csv.writer(f);safe=lambda v:"'"+v if v[:1] in ('=','+','-','@','\t','\r') and not re.fullmatch(r'\+\d[\d ]*',v) else v
    w.writerow(t['head'])
    for r in t['rows']: w.writerow([safe(clean(v)) for v in r])
    return b'\xef\xbb\xbf'+f.getvalue().encode()
def results_book(b,t):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment,Font,PatternFill
    from openpyxl.utils import get_column_letter
    w=Workbook();w.remove(w.active)
    for name,head,rows,wide in (('Complaints',t['head'],t['rows'],t['wide']),('Linked groups',t['groupHead'],t['groups'],[14,20,12,40,34,12,12,60]),('Kept apart',['Complaints','Why KAVAL did not join them'],t['apart'],[34,90]),('About',['What','Value'],[['Set of complaints',b['name']],['Fingerprint of the file',b['digest']],['Made',when(__import__('datetime').datetime.now(timezone.utc).isoformat())],['Read this first','Everything here is a lead for an officer to check. It is not proof. Unknown never means safe.']],[26,80])):
        s=w.create_sheet(name)
        for i,r in enumerate([head,*rows],1):
            for j,v in enumerate(r,1):
                cell=s.cell(i,j);number=isinstance(v,int) and i>1;cell.value=v if number else clean(v)[:32000]
                if not number: cell.data_type='s'  # words stay words, so a cell starting with = never runs
                cell.alignment=Alignment(wrap_text=True,vertical='top')
                if i==1: cell.font=Font(bold=True,color='FFFFFF');cell.fill=PatternFill('solid',fgColor='0B4A34')
        for j,x in enumerate(wide,1): s.column_dimensions[get_column_letter(j)].width=x
        s.freeze_panes='B2';s.auto_filter.ref=s.dimensions
    f=io.BytesIO();w.save(f);return f.getvalue()
def sites_book(t):
    """One row for each website, with every detail the Wing asks for."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment,Font,PatternFill
    from openpyxl.utils import get_column_letter
    w=Workbook();w.remove(w.active)
    for name,head,rows,wide in (('Websites',t['head'],t['rows'],t['wide']),('About',['What','Value'],[['Made',when(datetime.now(timezone.utc).isoformat())],['Red-flag percent','The share of checks that raised a warning. Stronger checks count more. It is not a measure of guilt.'],['Read this first','Everything here is a lead for an officer to check. It is not proof. Unknown never means safe.'],['The suggested kind','A suggestion by fixed rules. The officer column holds the answer of a person.']],[26,90])):
        s=w.create_sheet(name)
        for i,r in enumerate([head,*rows],1):
            for j,v in enumerate(r,1):
                cell=s.cell(i,j);number=isinstance(v,(int,float)) and not isinstance(v,bool) and i>1;cell.value=v if number else clean(v)[:32000]
                if not number: cell.data_type='s'
                cell.alignment=Alignment(wrap_text=True,vertical='top')
                if i==1: cell.font=Font(bold=True,color='FFFFFF');cell.fill=PatternFill('solid',fgColor='0B4A34')
        for j,x in enumerate(wide,1): s.column_dimensions[get_column_letter(j)].width=x
        s.freeze_panes='E2' if name=='Websites' else 'A2'
        if rows: s.auto_filter.ref=s.dimensions
    f=io.BytesIO();w.save(f);return f.getvalue()
