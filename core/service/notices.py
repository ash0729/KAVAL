"""Draft notices, verification codes and evidence packs. Nothing here sends anything anywhere."""
import base64,hashlib,hmac,io,json,platform,zipfile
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
        c=t.add_row().cells;c[0].width=Cm(5.2);c[1].width=Cm(11.3);c[0].text=a;c[1].text=str(b)
def docx(n,code,shots):
    d=Document()
    for s in d.sections:
        p=s.header.paragraphs[0];p.alignment=WD_ALIGN_PARAGRAPH.CENTER;r=p.add_run('DRAFT FOR INTERNAL CHECKING. NOT ISSUED. SYNTHETIC DATA.');r.bold=True;r.font.color.rgb=RGBColor(0x9b,0x2f,0x17)
        s.page_width,s.page_height=Cm(21),Cm(29.7);s.left_margin=s.right_margin=Cm(2.2);s.top_margin=s.bottom_margin=Cm(2)
        s.footer.paragraphs[0].text=f'{n["ref"]}   Verification code {code}'
    st=d.styles['Normal'];st.font.name='Segoe UI';st.font.size=Pt(10.5)
    d.add_heading('Draft request to remove a web page',1)
    d.add_paragraph('The legal wording on this page is a placeholder. It must be approved by the police legal team before any use.')
    _facts(d,[('Reference',n['ref']),('Exact address',n['url']),('Reason chosen',n['ground']),('Complaint',n['id']+', '+n['district']),('Reviewed by',n['reviewer']),('Approving officer',n['approver']+', '+n['rank']),('Approval file number',n['reference']),('Prepared',when(n['at']))])
    d.add_heading('What KAVAL recorded',2)
    d.add_paragraph(n['capture']['title']+'. '+' '.join(n['capture']['reasons']))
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
def pack(record,captures,history,shots):
    files={'complaint.json':json.dumps(record,ensure_ascii=False,indent=2).encode(),'history.json':json.dumps(history,ensure_ascii=False,indent=2).encode()}
    for c in captures:
        files[f'{c["id"]}/check.json']=json.dumps(c,ensure_ascii=False,indent=2).encode()
        for who,v in c['views'].items():
            p=Path(shots)/(v.get('sha256','none')+'.png')
            if p.exists(): files[f'{c["id"]}/{who}.png']=p.read_bytes()
            if v.get('text'): files[f'{c["id"]}/{who}.txt']=v['text'].encode()
    files['READ-ME.txt']=b'KAVAL evidence pack. Synthetic data.\r\nfingerprints.txt lists the SHA-256 of every file here.\r\nIn PowerShell, check one with: Get-FileHash complaint.json\r\nIf the two values match, the file has not changed since this pack was made.\r\n'
    files['fingerprints.txt']=''.join(f'{hashlib.sha256(b).hexdigest()}  {n}\r\n' for n,b in sorted(files.items())).encode()
    f=io.BytesIO()
    with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
        for n,b in files.items(): z.writestr(n,b)
    return f.getvalue()
