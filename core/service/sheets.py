"""Reads CSV and XLSX safely: size limits, no formulas, no macros, nothing executed."""
import csv,datetime,io,re,zipfile,zlib
FIELDS=['id','district','language','story','payee','contact','role','date']
EXTRA=['more','suspect'] # joined to the story, so clues in them are found too. The state portal calls the first one “Crime Additional Information”.
REQUIRED=['id','district','story']
WORDS={'id':'complaint number','district':'district','story':'story'}
MAX_BYTES,MAX_UNPACKED,MAX_ROWS,MAX_COLS,MAX_SCAN,TITLES,MAX_TEXT=5*2**20,40*2**20,500,60,20000,10,20000
# A day of complaints for the whole state can be much longer than any other file KAVAL reads.
COMPLAINTS,BIG_BYTES,BIG_UNPACKED=5000,20*2**20,160*2**20
# In order of preference. Tamil headings are common in station files.
GUESS={'id':r'\bid\b|ack|complaint no|complaint number|case no|fir no|புகார் எண்|number|எண்|sl','district':r'district|dist\b|மாவட்டம்|city|place|location|ஊர்','language':r'lang|மொழி','story':r'story|narrat|descri|detail|brief|incident|விவரம்|சம்பவம்','payee':r'payee|upi|beneficiar|paid to|recipient|பெறுநர்','contact':r'contact|phone|mobile|suspect no|தொலைபேசி|கைபேசி|செல்','role':r'role|whose','date':r'date|reported on|தேதி|நாள்|day','more':r'additional info|additional detail|crime additional|கூடுதல்','suspect':r'suspect|accused|fraudster|சந்தேக'}
class Table(list):
    '''Heading row first, then the complaints. nums holds the row number each line has in the file.'''
    def __init__(self,rows,nums,skipped=0): super().__init__(rows);self.nums=nums;self.skipped=skipped
class SheetError(ValueError): pass
# Everything a damaged workbook can raise, from the ZIP down to one sheet. SyntaxError covers both XML readers.
BROKEN=(zipfile.BadZipFile,zlib.error,EOFError,KeyError,ValueError,SyntaxError,OSError,TypeError,AttributeError,IndexError)
def _text(v,times=False):
    if v is None: return ''
    if times and isinstance(v,datetime.datetime): return v.strftime('%Y-%m-%d %H:%M')
    if isinstance(v,(datetime.datetime,datetime.date)): return v.strftime('%Y-%m-%d')
    if isinstance(v,float) and v.is_integer(): return str(int(v))
    return str(v).strip()
def _csv(data):
    try: text=data.decode('utf-8-sig')
    except UnicodeDecodeError: raise SheetError('This CSV is not saved as UTF-8. In Excel choose “CSV UTF-8”.')
    if '\0' in text: raise SheetError('This does not look like a CSV file.')
    csv.field_size_limit(2**20)
    try: found=[(n,[c.strip() for c in r]) for n,r in enumerate(csv.reader(io.StringIO(text),strict=True),1) if any(c.strip() for c in r)]
    except csv.Error: raise SheetError('This CSV has a broken quote or row. Open it in Excel and save it again.')
    return {'CSV':found} if found else {}
def _xlsx(data,most=MAX_ROWS,times=False,unpacked=MAX_UNPACKED):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist())>unpacked: raise SheetError(f'This workbook unpacks to more than {unpacked>>20} MB, so it was not opened.')
            if any('vbaProject' in n for n in z.namelist()): raise SheetError('This workbook contains macros. Save it as a plain .xlsx file.')
    except zipfile.BadZipFile: raise SheetError('This workbook is damaged.')
    from openpyxl import load_workbook
    try: book=load_workbook(io.BytesIO(data),read_only=True,data_only=False)
    except BROKEN: raise SheetError('This workbook is damaged and could not be read.')
    out={}
    try:
        for ws in book.worksheets:
            rows=[]
            for n,row in enumerate(ws.iter_rows(max_col=MAX_COLS),1):
                if n>MAX_SCAN: raise SheetError(f'“{ws.title}” has more than {MAX_SCAN} rows. Delete the empty rows at the bottom and try again.')
                if len(rows)>most+TITLES+1: break
                for c in row:
                    if c.data_type=='f': raise SheetError(f'Cell {c.coordinate} in “{ws.title}” is a formula. Copy the sheet and paste as values.')
                cells=[_text(c.value,times) for c in row]
                if any(cells): rows.append((n,cells))
            if rows: out[ws.title]=rows
    except SheetError: raise
    except BROKEN: raise SheetError('This workbook is damaged and could not be read to the end.')
    finally: book.close()
    return out
def raw(name,data,most=MAX_ROWS,times=False,big=False):
    """Every sheet as [(row number, cells), ...], before anyone decides which row holds the headings."""
    if not data: raise SheetError('This file is empty.')
    limit=BIG_BYTES if big else MAX_BYTES
    if len(data)>limit: raise SheetError(f'This file is larger than {limit>>20} MB.')
    if data[:8]==b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': raise SheetError('This is a password-protected or old .xls workbook. Save it as .xlsx without a password.')
    if data[:4]==b'PK\x03\x04': sheets=_xlsx(data,most,times,BIG_UNPACKED if big else MAX_UNPACKED)
    elif name.lower().endswith('.csv'): sheets=_csv(data)
    else: raise SheetError('Use a .csv or .xlsx file.')
    if not sheets: raise SheetError('No rows were found in this file.')
    return sheets
def read(name,data): return {name:_table(rows) for name,rows in raw(name,data,COMPLAINTS,big=True).items()}
def _table(found):
    '''Office files often have a title above the headings. The headings are the first row that matches the most column names.'''
    score=[sum(v is not None for v in guess([c if len(c)<=40 else '' for c in r]).values()) for _,r in found[:TITLES]];best=max(score)
    at=score.index(best) if best>=2 else 0
    return Table([r for _,r in found[at:]],[n for n,_ in found[at:]],at)
def guess(header):
    used,out=set(),{}
    for field in ['story','payee','role','language','district','date','id','contact',*EXTRA]:
        exact=[i for i,h in enumerate(header) if h.strip().lower()==field and i not in used]
        near=[i for word in GUESS[field].split('|') for i,h in enumerate(header) if i not in used and re.search(word,h.strip().lower()) and not (field=='id' and re.search(GUESS['contact'],h.strip().lower()))]
        pick=(exact or near or [None])[0]
        out[field]=pick
        if pick is not None: used.add(pick)
    return out
def _date(v):
    v=re.sub(r'[ T]\d{1,2}:\d{2}.*$','',v.strip())
    if not v: return ''
    for f in ('%Y-%m-%d','%d-%m-%Y','%d/%m/%Y','%d.%m.%Y','%d %b %Y','%d-%b-%Y','%d %B %Y','%d-%m-%y','%d/%m/%y','%d.%m.%y'):
        try: return datetime.datetime.strptime(v,f).strftime('%Y-%m-%d')
        except ValueError: pass
    return None
def to_rows(table,mapping):
    """Returns (rows, warnings, lines left out). mapping: field -> column index or None.
    One bad line never stops the others. It is left out, and the person gets a list with the row and the reason."""
    header,body=table[0],table[1:]
    missing=[f for f in REQUIRED if mapping.get(f) is None]
    if missing: raise SheetError('Choose a column for: '+', '.join(missing)+'.')
    if any(not isinstance(i,int) or not 0<=i<len(header) for i in mapping.values() if i is not None) or any(f not in FIELDS+EXTRA for f in mapping): raise SheetError('One of the chosen columns does not exist.')
    if not body: raise SheetError('There are no complaints under the heading row.')
    if len(body)>COMPLAINTS: raise SheetError(f'KAVAL reads up to {COMPLAINTS:,} complaints at a time. This file has {len(body):,}. Split it into two files.')
    rows,warnings,seen,left=[],[],{},[]
    def skip(n,id,why,todo): left.append({'row':n,'id':id[:60],'why':why,'todo':todo})
    if table.skipped: warnings.append(f'The headings were found in row {table.nums[0]}. What is above them was left out.')
    for n,cells in zip(table.nums[1:],body):
        get=lambda f:(cells[mapping[f]] if mapping.get(f) is not None and mapping[f]<len(cells) else '').strip()
        row={f:get(f) for f in FIELDS}
        if row['story']: row['story']='\n'.join([row['story'],*(f'{header[mapping[f]] or "More details"}: {get(f)}' for f in EXTRA if get(f))])
        if any(len(v)>MAX_TEXT for v in row.values()): skip(n,row['id'],'One box has more than 20,000 characters.','Shorten the text.');continue
        empty=[f for f in REQUIRED if not row[f]]
        if empty: skip(n,row['id'],'There is no '+' and no '.join(WORDS[f] for f in empty)+'.','Fill it in.');continue
        if row['id'] in seen:
            first,same=seen[row['id']];skip(n,row['id'],f'It is the same line as row {first}.' if same==cells else f'The number {row["id"][:60]} is already used in row {first}, with other details.','Nothing to do.' if same==cells else 'Check which of the two is right.');continue
        seen[row['id']]=(n,cells)
        role=row['role'].lower()
        if role not in ('reported','support','victim','unknown'):
            if role: warnings.append(f'Row {n}: contact role “{row["role"][:30]}” was read as unknown.')
            role='unknown'
        row['role']=role; row['language']=row['language'] or 'Not stated'
        d=_date(row['date'])
        if d is None: warnings.append(f'Row {n}: date “{row["date"][:30]}” was not understood and left blank.'); d=''
        row['date']=d; row['sourceRow']=n; rows.append(row)
    if not rows: raise SheetError(f'None of the {len(body):,} lines can be used. The first problem is in row {left[0]["row"]}: {left[0]["why"]} Nothing was imported.')
    return rows,warnings,left
def left_csv(left):
    """The list for the person who made the file. It holds no story."""
    f=io.StringIO();w=csv.writer(f,lineterminator='\r\n');w.writerow(['Row in the file','Complaint number','What is wrong','What to do']);safe=lambda v:"'"+v if v[:1] in ('=','+','-','@','\t','\r') else v
    for x in left: w.writerow([x['row'],safe(x['id']),safe(x['why']),x['todo']])
    return ('\ufeff'+f.getvalue()).encode()
