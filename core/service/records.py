"""Opens the files of a case folder: finds them, takes their SHA-256 first, and turns each one into numbered lines.
Files are only ever opened for reading. Nothing in a case folder is changed, moved or added. Nothing here goes online."""
import csv,datetime,hashlib,io,json,os,re,subprocess,sys,threading,zipfile
from pathlib import Path
from . import rules
MOST_FILE,MOST_UNPACKED,MOST_LINES,MOST_FILES,MOST_COLS,DEEP=80*2**20,600*2**20,500_000,2000,60,6
class RecordError(ValueError): pass
# ---- The folder ----
def _network(p):
    """A folder on another computer. KAVAL's case part works on this computer only."""
    if str(p).startswith(('\\\\','//')): return True
    if os.name!='nt': return False
    import ctypes
    return ctypes.windll.kernel32.GetDriveTypeW(p.anchor)==4
def folder(text,own=()):
    """Checks a folder an officer chose. own: folders of KAVAL itself, which can never be a case folder."""
    text=str(text or '').strip().strip('"')
    if not text: raise RecordError('Choose the folder that holds the files of this case.')
    if text.startswith(('\\\\','//')): raise RecordError('This folder is on another computer. Copy it onto this one first. The case part of KAVAL works without a network.')
    try: p=Path(text);ok=p.is_absolute() and p.is_dir()
    except (OSError,ValueError): ok=False
    if not ok: raise RecordError('There is no such folder on this computer. Write the whole path, such as D:\\Cases\\118-2026.')
    p=p.resolve()
    if _network(p): raise RecordError('This folder is on another computer. Copy it onto this one first. The case part of KAVAL works without a network.')
    if p.parent==p: raise RecordError('This is a whole drive. Choose the folder of one case.')
    if p==Path.home() or any(p==q or p in q.parents for q in (Path(os.environ.get('SystemRoot') or '/usr').resolve(),Path.home())) or Path(os.environ.get('SystemRoot') or '/usr').resolve() in p.parents: raise RecordError('This folder holds much more than one case. Choose the folder of one case.')
    for o in own:
        if p==o or o in p.parents or p in o.parents: raise RecordError('This folder belongs to KAVAL itself. Choose the folder of the case.')
    return p
def places(text):
    """The folders inside one folder, so an officer can walk to the right one. Names of folders only, never of files."""
    if not text:
        homes=[p for p in (Path.home()/'Documents',Path.home()/'Desktop',Path.home()/'Downloads') if p.is_dir()];drives=[]
        if os.name=='nt':
            import ctypes
            bits=ctypes.windll.kernel32.GetLogicalDrives();drives=[Path(chr(65+i)+':\\') for i in range(26) if bits>>i&1 and ctypes.windll.kernel32.GetDriveTypeW(chr(65+i)+':\\') in (2,3)]
        return {'path':'','up':None,'folders':[{'name':p.name or str(p),'path':str(p)} for p in homes+drives],'files':0}
    if str(text).startswith(('\\\\','//')): raise RecordError('This folder is on another computer. Copy it onto this one first.')
    p=Path(text)
    try:
        if not p.is_absolute() or not p.is_dir() or _network(p): raise RecordError('KAVAL cannot open this folder.')
        inside=sorted((q for q in p.iterdir() if q.is_dir() and not q.name.startswith(('.','$')) and not _hidden(q)),key=lambda q:q.name.lower())[:300];files=sum(1 for q in p.iterdir() if q.is_file() and q.suffix.lower() in KNOWN)
    except OSError: raise RecordError('Windows does not let KAVAL open this folder.')
    return {'path':str(p),'up':'' if p.parent==p else str(p.parent),'folders':[{'name':q.name,'path':str(q)} for q in inside],'files':files}
def _hidden(p):
    try: return bool(getattr(p.stat(),'st_file_attributes',0)&6)
    except OSError: return True
def listing(p):
    """Every file under the folder, with its size and SHA-256. Links that lead out of the folder are not followed."""
    out,more=[],False
    for here,dirs,names in os.walk(p,followlinks=False):
        deep=len(Path(here).relative_to(p).parts);dirs[:]=sorted(d for d in dirs if deep<DEEP and not d.startswith('.') and not (Path(here)/d).is_symlink() and (Path(here)/d).resolve().is_relative_to(p))
        for n in sorted(names):
            f=Path(here)/n
            if n.startswith(('.','~$')) or n.lower() in ('thumbs.db','desktop.ini'): continue
            if len(out)>=MOST_FILES: more=True;break
            rel=f.relative_to(p).as_posix()
            try:
                if f.is_symlink() or not f.resolve().is_relative_to(p): out.append({'name':rel,'size':0,'sha':'','why':'This is a link to a file somewhere else. KAVAL reads only what is in the folder.'});continue
                out.append({'name':rel,'size':f.stat().st_size,'sha':digest(f),'why':''})
            except OSError: out.append({'name':rel,'size':0,'sha':'','why':'Windows did not let KAVAL open this file. It may be open in another program.'})
    return out,more
def digest(f):
    h=hashlib.sha256()
    with open(f,'rb') as x:
        while b:=x.read(2**20): h.update(b)
    return h.hexdigest()
# ---- One file into numbered lines ----
KNOWN=('.csv','.txt','.tsv','.xlsx','.pdf')
REFUSED={'.xls':'This is the old Excel format. Open it in Excel and save it as .xlsx.','.xlsm':'This workbook can hold programs. Save it as a plain .xlsx file.','.doc':'KAVAL does not read letters. Keep it in the folder for yourself.','.docx':'KAVAL does not read letters. Keep it in the folder for yourself.','.zip':'Unpack this file first. KAVAL reads what is inside only when it lies in the folder.','.rar':'Unpack this file first.','.7z':'Unpack this file first.'}
PICTURES=('.jpg','.jpeg','.png','.tif','.tiff','.bmp','.webp','.heic')
def cannot(name,head=b''):
    """Why a file cannot be read, before anything is tried. Empty when it can."""
    end=Path(name).suffix.lower()
    if head[:8]==b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': return 'This is an old .xls workbook, or one with a password. Open it in Excel and save it as .xlsx without a password.'
    if end in REFUSED: return REFUSED[end]
    if end in PICTURES: return 'This is a picture. KAVAL does not read pictures of records yet.'
    if end not in KNOWN: return 'KAVAL does not know this kind of file.'
    return ''
def _cell(v):
    if v is None: return ''
    if isinstance(v,datetime.datetime): return v.strftime('%Y-%m-%d %H:%M:%S') if (v.hour or v.minute or v.second) else v.strftime('%Y-%m-%d')
    if isinstance(v,datetime.date): return v.strftime('%Y-%m-%d')
    if isinstance(v,datetime.timedelta): s=int(v.total_seconds());return f'{s//3600}:{s%3600//60:02}:{s%60:02}'
    if isinstance(v,float) and v.is_integer(): return str(int(v))
    return str(v).strip()[:2000]
def _words(data):
    for mark,how in ((b'\xef\xbb\xbf','utf-8-sig'),(b'\xff\xfe','utf-16'),(b'\xfe\xff','utf-16')):
        if data.startswith(mark):
            try: return data.decode(how),''
            except UnicodeDecodeError: raise RecordError('The letters in this file are damaged.')
    try: return data.decode('utf-8'),''
    except UnicodeDecodeError: return data.decode('cp1252',errors='replace'),'This file uses an older way to write letters. Check names with special letters.'
def _csv(data):
    text,warn=_words(data)
    if '\0' in text: raise RecordError('This does not look like a text file.')
    top=[l for l in text.splitlines()[:40] if l.strip()];count=lambda d:max((sum(1 for _ in l.split(d))-1 for l in top),default=0);mark=max(',\t|;',key=count)
    csv.field_size_limit(2**20);rows=[]
    if not count(mark): return [],[]
    try:
        for n,r in enumerate(csv.reader(io.StringIO(text),delimiter=mark),1):
            if n>MOST_LINES: raise RecordError(f'This file has more than {MOST_LINES:,} lines. Split it into two files.')
            c=[x.strip()[:2000] for x in r[:MOST_COLS]]
            if any(c): rows.append((n,c))
    except csv.Error: raise RecordError('This file has a broken quote or line. Open it in Excel and save it again.')
    return rows,[warn] if warn else []
def _xlsx(data):
    from openpyxl import load_workbook
    from xml.etree.ElementTree import ParseError
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist())>MOST_UNPACKED: raise RecordError('This workbook unpacks to more than 600 MB, so it was not opened.')
            if any('vbaProject' in n for n in z.namelist()): raise RecordError('This workbook holds macros. Save it as a plain .xlsx file.')
        book=load_workbook(io.BytesIO(data),read_only=True,data_only=False)
    except RecordError: raise
    except (zipfile.BadZipFile,KeyError,ValueError,ParseError,OSError,TypeError): raise RecordError('This workbook is damaged and could not be opened.')
    sheets={}
    try:
        for ws in book.worksheets:
            rows=[]
            for n,row in enumerate(ws.iter_rows(max_col=MOST_COLS),1):
                if n>MOST_LINES: raise RecordError(f'“{ws.title}” has more than {MOST_LINES:,} lines. Split it into two files.')
                cells=[]
                for c in row:
                    if c.data_type=='f': raise RecordError(f'Cell {c.coordinate} in “{ws.title}” is a formula, so its value can change. Copy the sheet and paste as values.')
                    cells.append(_cell(c.value))
                if any(cells): rows.append((n,cells))
            if rows: sheets[ws.title]=rows
    except (ParseError,ValueError,KeyError) as x:
        if isinstance(x,RecordError): raise
        raise RecordError('This workbook is damaged and could not be read to the end.')
    finally: book.close()
    return sheets
def lines(name,data):
    """{sheet name: [(row, cells)]} and warnings. A CSV has one sheet without a name."""
    why=cannot(name,data[:8])
    if why: raise RecordError(why)
    if not data: raise RecordError('This file is empty.')
    if data[:5]==b'%PDF-':
        from . import pdftext
        try: rows,warn=pdftext.rows(data)
        except pdftext.PdfError as x: raise RecordError(str(x))
        return {'':rows},warn
    if data[:4]==b'PK\x03\x04': return _xlsx(data),[]
    if Path(name).suffix.lower() in ('.xlsx','.pdf'): raise RecordError('The name of this file does not match what is inside it, so it was not opened.')
    rows,warn=_csv(data);return {'':rows},warn
# ---- The rules, in a Node program that stays open while cases are in use ----
class Worker:
    """One question and one answer per line. It keeps the last few cases in memory, so a second question is quick."""
    def __init__(self): self.p=None;self.lock=threading.Lock()
    def _start(self):
        rules.NODE=rules.NODE or rules._node();self.p=subprocess.Popen([rules.NODE,'--max-old-space-size=3000',str(rules.CORE/'case-run.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    def call(self,do,limit=240,**more):
        with self.lock:
            if not self.p or self.p.poll() is not None: self._start()
            late=threading.Timer(limit,self.p.kill);late.start()
            try: self.p.stdin.write(json.dumps({'do':do,**more},ensure_ascii=False).encode()+b'\n');self.p.stdin.flush();line=self.p.stdout.readline()
            except OSError: line=b''
            finally: late.cancel()
            if not line: self.p.kill();self.p=None;raise RecordError('KAVAL could not finish this. Try with a smaller file.')
        r=json.loads(line)
        if 'error' in r: raise RecordError(r['error'])
        return r['ok']
    def stop(self):
        p,self.p=self.p,None
        if p and p.poll() is None:
            try: p.stdin.close();p.wait(3)
            except (OSError,subprocess.TimeoutExpired): p.kill()
