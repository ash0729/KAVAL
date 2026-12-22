"""Reads CSV and XLSX safely: size limits, no formulas, no macros, nothing executed."""
import csv,datetime,io,re,zipfile
from xml.etree.ElementTree import ParseError
FIELDS=['id','district','language','story','payee','contact','role','date']
REQUIRED=['id','district','story']
MAX_BYTES,MAX_UNPACKED,MAX_ROWS,MAX_COLS=5*2**20,40*2**20,500,60
GUESS={'id':r'\bid\b|ack|complaint no|number|sl','district':r'district|city|place|location','language':r'lang','story':r'story|narrat|descri|detail|brief|incident','payee':r'payee|upi|beneficiar|paid to|recipient','contact':r'contact|phone|mobile|suspect no','role':r'role|whose','date':r'date|reported on|day'}
class SheetError(ValueError): pass
def _text(v):
    if v is None: return ''
    if isinstance(v,(datetime.datetime,datetime.date)): return v.strftime('%Y-%m-%d')
    if isinstance(v,float) and v.is_integer(): return str(int(v))
    return str(v).strip()
def _csv(data):
    try: text=data.decode('utf-8-sig')
    except UnicodeDecodeError: raise SheetError('This CSV is not saved as UTF-8. In Excel choose “CSV UTF-8”.')
    if '\0' in text: raise SheetError('This does not look like a CSV file.')
    csv.field_size_limit(2**20)
    try: return {'CSV':[[c.strip() for c in r] for r in csv.reader(io.StringIO(text),strict=True) if any(c.strip() for c in r)]}
    except csv.Error: raise SheetError('This CSV has a broken quote or row. Open it in Excel and save it again.')
def _xlsx(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist())>MAX_UNPACKED: raise SheetError('This workbook unpacks to more than 40 MB, so it was not opened.')
            if any('vbaProject' in n for n in z.namelist()): raise SheetError('This workbook contains macros. Save it as a plain .xlsx file.')
    except zipfile.BadZipFile: raise SheetError('This workbook is damaged.')
    from openpyxl import load_workbook
    try: book=load_workbook(io.BytesIO(data),read_only=True,data_only=False)
    except (KeyError,ValueError,ParseError,OSError,TypeError): raise SheetError('This workbook could not be read.')
    out={}
    try:
        for ws in book.worksheets:
            rows=[]
            for row in ws.iter_rows(max_row=MAX_ROWS+2,max_col=MAX_COLS):
                for c in row:
                    if c.data_type=='f': raise SheetError(f'Cell {c.coordinate} in “{ws.title}” is a formula. Copy the sheet and paste as values.')
                cells=[_text(c.value) for c in row]
                if any(cells): rows.append(cells)
            if rows: out[ws.title]=rows
    finally: book.close()
    return out
def read(name,data):
    if not data: raise SheetError('This file is empty.')
    if len(data)>MAX_BYTES: raise SheetError('This file is larger than 5 MB.')
    if data[:8]==b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': raise SheetError('This is a password-protected or old .xls workbook. Save it as .xlsx without a password.')
    if data[:4]==b'PK\x03\x04': sheets=_xlsx(data)
    elif name.lower().endswith('.csv'): sheets=_csv(data)
    else: raise SheetError('Use a .csv or .xlsx file.')
    if not sheets: raise SheetError('No rows were found in this file.')
    return sheets
def guess(header):
    used,out=set(),{}
    for field in ['story','payee','role','language','district','date','id','contact']:
        exact=[i for i,h in enumerate(header) if h.strip().lower()==field and i not in used]
        near=[i for i,h in enumerate(header) if re.search(GUESS[field],h.strip().lower()) and i not in used]
        pick=(exact or near or [None])[0]
        out[field]=pick
        if pick is not None: used.add(pick)
    return out
def _date(v):
    v=v.strip()
    if not v: return ''
    for f in ('%Y-%m-%d','%d-%m-%Y','%d/%m/%Y','%d.%m.%Y','%d %b %Y','%d %B %Y','%Y-%m-%d %H:%M:%S'):
        try: return datetime.datetime.strptime(v,f).strftime('%Y-%m-%d')
        except ValueError: pass
    return None
def to_rows(table,mapping):
    """Returns (rows, warnings). mapping: field -> column index or None."""
    header,body=table[0],table[1:]
    missing=[f for f in REQUIRED if mapping.get(f) is None]
    if missing: raise SheetError('Choose a column for: '+', '.join(missing)+'.')
    if any(not isinstance(i,int) or not 0<=i<len(header) for i in mapping.values() if i is not None) or any(f not in FIELDS for f in mapping): raise SheetError('One of the chosen columns does not exist.')
    if not body: raise SheetError('There are no complaints under the heading row.')
    if len(body)>MAX_ROWS: raise SheetError(f'This prototype takes up to {MAX_ROWS} complaints at a time.')
    rows,warnings,seen=[],[],{}
    for n,cells in enumerate(body,2):
        get=lambda f:(cells[mapping[f]] if mapping.get(f) is not None and mapping[f]<len(cells) else '').strip()
        row={f:get(f) for f in FIELDS}
        for f in REQUIRED:
            if not row[f]: raise SheetError(f'Row {n} has no {f}. Nothing was imported.')
        if row['id'] in seen: raise SheetError(f'Row {n} repeats the ID {row["id"]} from row {seen[row["id"]]}. Nothing was imported.')
        seen[row['id']]=n
        role=row['role'].lower()
        if role not in ('reported','support','victim','unknown'):
            if role: warnings.append(f'Row {n}: contact role “{row["role"][:30]}” was read as unknown.')
            role='unknown'
        row['role']=role; row['language']=row['language'] or 'Not stated'
        d=_date(row['date'])
        if d is None: warnings.append(f'Row {n}: date “{row["date"][:30]}” was not understood and left blank.'); d=''
        row['date']=d; row['sourceRow']=n; rows.append(row)
    return rows,warnings
