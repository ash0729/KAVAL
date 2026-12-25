"""Reads the text of a PDF with the place of every word, and puts it back into lines and columns. Uses only what Python brings.
It reads text, never pictures: a scanned page is refused, not guessed. The row number of a line is page x 1000 + line."""
import re,zlib
class PdfError(ValueError): pass
class Name(str): pass
class Ref(int): pass
class Word(bytes): pass
WHITE,ENDS=b'\0\t\n\f\r ',b'()<>[]{}/%'
MOST_PAGES,MOST_OUT=400,120*2**20
TOKEN=re.compile(rb'[\0\t\n\f\r ]*(?:%[^\r\n]*[\0\t\n\f\r ]*)*')
class Scan:
    """Turns PDF source into Python values: dict, list, Name, Ref, numbers, bytes for strings and Word for commands."""
    def __init__(self,b,i=0): self.b,self.i=b,i
    def skip(self): self.i=TOKEN.match(self.b,self.i).end()
    def next(self,refs=True,deep=0):
        self.skip();b,i=self.b,self.i
        if i>=len(b): return None
        if deep>60: raise PdfError('This PDF is built in a way KAVAL cannot read.')
        c=b[i:i+1]
        if c==b'/':
            m=re.compile(rb'/[^\0\t\n\f\r ()<>\[\]{}/%]*').match(b,i);self.i=m.end();return Name(re.sub(rb'#([0-9a-fA-F]{2})',lambda x:bytes([int(x[1],16)]),m[0][1:]).decode('latin1'))
        if b[i:i+2]==b'<<':
            self.i+=2;d={}
            while True:
                self.skip()
                if b[self.i:self.i+2]==b'>>': self.i+=2;return d
                k=self.next(refs,deep+1)
                if k is None: return d
                if not isinstance(k,Name): continue
                d[k]=self.next(refs,deep+1)
        if c==b'<':
            e=b.find(b'>',i);h=re.sub(rb'[^0-9a-fA-F]',b'',b[i+1:e if e>0 else len(b)]);self.i=(e if e>0 else len(b))+1;return bytes.fromhex((h+b'0'*(len(h)%2)).decode())
        if c==b'(': return self.text()
        if c==b'[':
            self.i+=1;l=[]
            while True:
                self.skip()
                if self.i>=len(b): return l
                if b[self.i:self.i+1]==b']': self.i+=1;return l
                l.append(self.next(refs,deep+1))
        if c in b')>]{}': self.i+=1;return Word(c)
        m=re.compile(rb'[^\0\t\n\f\r ()<>\[\]{}/%]+').match(b,i);t=m[0];self.i=m.end()
        if refs and t.isdigit():
            r=re.compile(rb'[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![A-Za-z])').match(b,self.i)
            if r: self.i=r.end();return Ref(t)
        try: return int(t)
        except ValueError: pass
        try: return float(t)
        except ValueError: return {b'true':True,b'false':False,b'null':None}.get(t,Word(t))
    def text(self):
        b,i,out,n=self.b,self.i+1,bytearray(),1
        while i<len(b):
            c=b[i]
            if c==92:
                i+=1;m=re.compile(rb'[0-7]{1,3}').match(b,i)
                if m: out.append(int(m[0],8)&255);i=m.end();continue
                x=b[i:i+1]
                if x in b'\r\n': i+=2 if b[i:i+2]==b'\r\n' else 1;continue
                out+={b'n':b'\n',b'r':b'\r',b't':b'\t',b'b':b'\b',b'f':b'\f'}.get(x,x);i+=1;continue
            if c==40: n+=1
            elif c==41:
                n-=1
                if not n: i+=1;break
            out.append(c);i+=1
        self.i=i;return bytes(out)
class Pdf:
    def __init__(self,b):
        self.b,self.at,self.kept,self.inside,self.spent=b,{},{},{},0
        if re.search(rb'/Encrypt[\s\d<]',b): raise PdfError('This PDF is locked with a password. Ask the sender for one without a lock, or open it and print it to a new PDF.')
        for m in re.finditer(rb'(?<!\d)(\d{1,8})[\0\t\n\f\r ]+(\d{1,5})[\0\t\n\f\r ]+obj\b',b): self.at[int(m[1])]=m.end()
        for n in list(self.at):
            o=self.raw(n)
            if isinstance(o,tuple) and o[0].get('Type')=='ObjStm':
                s=self.data(o);p=Scan(s);k=self.get(o[0].get('N')) or 0;first=self.get(o[0].get('First')) or 0;pairs=[(p.next(False),p.next(False)) for _ in range(min(k,100000))]
                for num,off in pairs:
                    if isinstance(num,int) and num not in self.at: self.inside[num]=(s,first+off)
    def raw(self,n):
        if n in self.kept: return self.kept[n]
        if n in self.at:
            p=Scan(self.b,self.at[n]);v=p.next();p.skip()
            if isinstance(v,dict) and self.b[p.i:p.i+6]==b'stream':
                i=p.i+6;i+=2 if self.b[i:i+2]==b'\r\n' else 1;l=v.get('Length');l=self.raw(l) if isinstance(l,Ref) else l
                if not isinstance(l,int) or self.b[i+l:i+l+20].lstrip(WHITE)[:9]!=b'endstream': e=self.b.find(b'endstream',i);l=(e if e>0 else len(self.b))-i
                v=(v,self.b[i:i+l])
        elif n in self.inside: v=Scan(*self.inside[n]).next()
        else: v=None
        self.kept[n]=v;return v
    def get(self,v):
        for _ in range(20):
            if not isinstance(v,Ref): return v
            v=self.raw(int(v))
        return None
    def data(self,s):
        d,b=s;f=self.get(d.get('Filter'));f=f if isinstance(f,list) else [f] if f else [];q=self.get(d.get('DecodeParms'));q=q if isinstance(q,list) else [q]*len(f)
        for name,parms in zip(f,q):
            name,parms=self.get(name),self.get(parms) or {}
            if name in ('FlateDecode','Fl'):
                z=zlib.decompressobj()
                try: b=z.decompress(b,MOST_OUT)
                except zlib.error: b=b''
                b=_predict(b,parms,self)
            elif name in ('ASCIIHexDecode','AHx'): h=re.sub(rb'[^0-9a-fA-F]',b'',b.split(b'>')[0]);b=bytes.fromhex((h+b'0'*(len(h)%2)).decode())
            elif name in ('ASCII85Decode','A85'):
                import base64
                b=base64.a85decode(re.sub(rb'\s',b'',b).split(b'~>')[0])
            else: raise PdfError('Part of this PDF is packed in a way KAVAL cannot open. Print it to a new PDF and try again.')
            self.spent+=len(b)
            if self.spent>MOST_OUT*3: raise PdfError('This PDF unpacks to far more than a normal statement, so it was not read.')
        return b
def _predict(b,p,pdf):
    k=pdf.get(p.get('Predictor')) or 1
    if k<10: return b
    w=max(1,(pdf.get(p.get('Colors')) or 1)*(pdf.get(p.get('BitsPerComponent')) or 8)//8);n=((pdf.get(p.get('Columns')) or 1)*w);out,last=bytearray(),bytearray(n)
    for i in range(0,len(b),n+1):
        t,r=b[i],bytearray(b[i+1:i+1+n].ljust(n,b'\0'))
        for j in range(n):
            a,u,c=r[j-w] if j>=w else 0,last[j],last[j-w] if j>=w else 0
            if t==1: r[j]=r[j]+a&255
            elif t==2: r[j]=r[j]+u&255
            elif t==3: r[j]=r[j]+(a+u)//2&255
            elif t==4: e=a+u-c;x,y,z=abs(e-a),abs(e-u),abs(e-c);r[j]=r[j]+(a if x<=y and x<=z else u if y<=z else c)&255
        out+=r;last=r
    return bytes(out)
GLYPH={'space':' ','period':'.','comma':',','colon':':','semicolon':';','hyphen':'-','minus':'-','slash':'/','underscore':'_','at':'@','ampersand':'&','parenleft':'(','parenright':')','plus':'+','equal':'=','numbersign':'#','percent':'%','asterisk':'*','quotesingle':"'",'quoteright':'’','quoteleft':'‘','quotedblleft':'“','quotedblright':'”','endash':'–','emdash':'—','bullet':'•','bar':'|','rupee':'₹','zero':'0','one':'1','two':'2','three':'3','four':'4','five':'5','six':'6','seven':'7','eight':'8','nine':'9'}
def _uni(h): return h.decode('utf-16-be','replace') if len(h)>1 else h.decode('latin1')
class Font:
    def __init__(self,pdf,d):
        self.wide=d.get('Subtype')=='Type0';self.map,self.lens,self.w,self.known={},{1},{},True;t=pdf.get(d.get('ToUnicode'));self.dw=.5
        if isinstance(t,tuple): self.cmap(pdf.data(t))
        if self.wide:
            c=pdf.get((pdf.get(d.get('DescendantFonts')) or [None])[0]) or {};self.dw=(pdf.get(c.get('DW')) or 1000)/1000;self.lens=self.lens if self.map else {2};w=pdf.get(c.get('W')) or [];i=0
            if not self.map: self.known=False
            while i<len(w):
                a,b=pdf.get(w[i]),pdf.get(w[i+1]) if i+1<len(w) else None
                if isinstance(b,list):
                    for k,x in enumerate(b): self.w[a+k]=(pdf.get(x) or 0)/1000
                    i+=2
                elif i+2<len(w):
                    x=pdf.get(w[i+2]) or 0
                    for k in range(a,min(b,a+70000)+1): self.w[k]=x/1000
                    i+=3
                else: break
        else:
            first=pdf.get(d.get('FirstChar')) or 0
            for k,x in enumerate(pdf.get(d.get('Widths')) or []): self.w[first+k]=(pdf.get(x) or 0)/1000
            if d.get('Subtype')=='Type3': m=pdf.get(d.get('FontMatrix')) or [.001];self.w={k:v*1000*abs(m[0]) for k,v in self.w.items()}
            e=pdf.get(d.get('Encoding'));base={i:bytes([i]).decode('mac_roman' if 'MacRoman' in str(e if isinstance(e,str) else (e or {}).get('BaseEncoding')) else 'cp1252','replace') for i in range(32,256)}
            if isinstance(e,dict):
                k=0
                for x in pdf.get(e.get('Differences')) or []:
                    if isinstance(x,int): k=x
                    else: base[k]=GLYPH.get(x) or (x if len(x)==1 else chr(int(x[3:7],16)) if re.fullmatch(r'uni[0-9A-F]{4,}',x) else '\ufffd');k+=1
            self.map={**{(1,k):v for k,v in base.items()},**self.map}
    def cmap(self,b):
        lens=set()
        for part in re.findall(rb'begincodespacerange(.*?)endcodespacerange',b,re.S): lens|={len(re.sub(rb'\s',b'',x))//2 for x in re.findall(rb'<([^>]*)>',part)}
        for part in re.findall(rb'beginbfchar(.*?)endbfchar',b,re.S):
            s=Scan(part);l=[]
            while (v:=s.next(False)) is not None: l.append(v)
            for a,u in zip(l[::2],l[1::2]):
                if isinstance(a,bytes) and isinstance(u,bytes): self.map[(len(a),int.from_bytes(a))]=_uni(u)
        for part in re.findall(rb'beginbfrange(.*?)endbfrange',b,re.S):
            s=Scan(part);l=[]
            while (v:=s.next(False)) is not None: l.append(v)
            for a,z,u in zip(l[::3],l[1::3],l[2::3]):
                if not isinstance(a,bytes) or not isinstance(z,bytes): continue
                n=int.from_bytes(a)
                for k in range(min(int.from_bytes(z)-n+1,70000)):
                    if isinstance(u,list): self.map[(len(a),n+k)]=_uni(u[k]) if k<len(u) else ''
                    else: self.map[(len(a),n+k)]=_uni((int.from_bytes(u)+k).to_bytes(len(u)))
        if lens-{0}: self.lens=lens-{0}
    def read(self,s):
        """Every letter with its width, and how many letters could not be named."""
        i,out,lens=0,[],sorted(self.lens)
        while i<len(s):
            n=next((n for n in lens if (n,int.from_bytes(s[i:i+n])) in self.map),lens[0]);c=int.from_bytes(s[i:i+n]);out.append((self.map.get((n,c),'\ufffd'),self.w.get(c,self.dw),n==1 and c==32));i+=n
        return out
mul=lambda a,b:(a[0]*b[0]+a[1]*b[2],a[0]*b[1]+a[1]*b[3],a[2]*b[0]+a[3]*b[2],a[2]*b[1]+a[3]*b[3],a[4]*b[0]+a[5]*b[2]+b[4],a[4]*b[1]+a[5]*b[3]+b[5])
def _draw(pdf,b,res,fonts,start,out,deep=0):
    s=Scan(b);args=[];ctm=start;stack=[];tm=lm=(1,0,0,1,0,0);font,size,tc,tw,tz,tl,rise=None,0,0,0,1,0,0;fd=pdf.get(res.get('Font')) or {}
    def put(t):
        nonlocal tm
        if font is None or not isinstance(t,bytes): return
        text=[];x0=mul((1,0,0,1,0,rise),mul(tm,ctm));w=0
        for ch,cw,space in font.read(t): text.append(ch);w+=(cw*size+tc+(tw if space else 0))*tz
        tm=mul((1,0,0,1,w,0),tm);x1=mul((1,0,0,1,0,rise),mul(tm,ctm));high=abs(size)*(abs(x0[3])+abs(x0[1]) or 1)
        if abs(x0[1])<abs(x0[0]) or not x0[0]: out.append((x0[4],x0[5],x1[4],''.join(text),high))
    num=lambda k:[a if isinstance(a,(int,float)) else 0 for a in ([0]*k+args)[-k:]]
    while (v:=s.next(False)) is not None:
        if not isinstance(v,Word): args.append(v);continue
        o=v.decode('latin1')
        if o=='q': stack.append((ctm,font,size,tc,tw,tz,tl,rise))
        elif o=='Q' and stack: ctm,font,size,tc,tw,tz,tl,rise=stack.pop()
        elif o=='cm': ctm=mul(num(6),ctm)
        elif o=='BT': tm=lm=(1,0,0,1,0,0)
        elif o=='Tf' and len(args)>1:
            f=fd.get(args[-2]);k=int(f) if isinstance(f,Ref) else id(f)
            if f is not None and k not in fonts: fonts[k]=Font(pdf,pdf.get(f) or {})
            font,size=fonts.get(k),num(1)[0]
        elif o in ('Td','TD'):
            x,y=num(2);lm=tm=mul((1,0,0,1,x,y),lm)
            if o=='TD': tl=-y
        elif o=='Tm': lm=tm=tuple(num(6))
        elif o=='T*': lm=tm=mul((1,0,0,1,0,-tl),lm)
        elif o=='Tj': put(args[-1] if args else b'')
        elif o in ("'",'"'):
            if o=='"' and len(args)>2: tw,tc=num(3)[:2]
            lm=tm=mul((1,0,0,1,0,-tl),lm);put(args[-1] if args else b'')
        elif o=='TJ':
            for a in args[-1] if args and isinstance(args[-1],list) else []:
                if isinstance(a,bytes): put(a)
                elif isinstance(a,(int,float)): tm=mul((1,0,0,1,-a/1000*size*tz,0),tm)
        elif o=='Tc': tc=num(1)[0]
        elif o=='Tw': tw=num(1)[0]
        elif o=='Tz': tz=num(1)[0]/100
        elif o=='TL': tl=num(1)[0]
        elif o=='Ts': rise=num(1)[0]
        elif o=='Do' and args and deep<8:
            x=pdf.get((pdf.get(res.get('XObject')) or {}).get(args[-1]))
            if isinstance(x,tuple) and x[0].get('Subtype')=='Form': _draw(pdf,pdf.data(x),pdf.get(x[0].get('Resources')) or res,fonts,mul(pdf.get(x[0].get('Matrix')) or (1,0,0,1,0,0),ctm),out,deep+1)
        elif o=='BI':
            m=re.compile(rb'[\s]EI(?=[\s])').search(b,s.i);s.i=m.end() if m else len(b)
        args=[]
def _pages(pdf):
    out,seen=[],set()
    def walk(n,res,deep=0):
        d=pdf.get(n)
        if not isinstance(d,dict) or int(n) in seen or deep>40 or len(out)>=MOST_PAGES: return
        seen.add(int(n));res=pdf.get(d.get('Resources')) or res
        if d.get('Kids') is not None:
            for k in pdf.get(d['Kids']) or []:
                if isinstance(k,Ref): walk(k,res,deep+1)
        elif d.get('Type')=='Page' or 'Contents' in d: out.append((d,res))
    for n in [*pdf.at,*pdf.inside]:
        o=pdf.raw(n)
        if isinstance(o,dict) and o.get('Type')=='Catalog' and isinstance(o.get('Pages'),Ref): walk(o['Pages'],{})
    return out
def _chunks(words):
    """Lines from top to bottom. In each line, words that stand close together are one piece."""
    lines=[]
    for x0,y,x1,t,h in sorted((w for w in words if w[3].strip()),key=lambda w:(-w[1],w[0])):
        l=next((l for l in lines[-4:] if abs(l['y']-y)<=max(h,l['h'])*.35),None)
        if l: l['w'].append((x0,x1,t,h));l['h']=max(l['h'],h)
        else: lines.append({'y':y,'h':h,'w':[(x0,x1,t,h)]})
    out=[]
    for l in sorted(lines,key=lambda l:-l['y']):
        parts=[]
        for x0,x1,t,h in sorted(l['w']):
            lead=len(t)-len(t.lstrip())
            if parts and x0-parts[-1][1]<h*.95: p=parts[-1];p[2]+=(' ' if (x0-p[1]>h*.16 or lead) and not p[2].endswith(' ') else '')+t.lstrip();p[1]=max(p[1],x1-(h*.25 if t.endswith(' ') else 0))
            else: parts.append([x0,x1-(h*.25 if t.endswith(' ') else 0),t.lstrip()])
        out.append([[a,b,re.sub(r'\s+',' ',t).strip()] for a,b,t in parts if t.strip()])
    return [l for l in out if l]
def _columns(lines):
    """Pieces that stand below each other, even partly, are one column. Only lines with three pieces or more decide."""
    spans=sorted((a,b) for l in lines if len(l)>=3 for a,b,_ in l);cols=[]
    for a,b in spans:
        if cols and a<cols[-1][1]-1: cols[-1][1]=max(cols[-1][1],b)
        else: cols.append([a,b])
    return cols
def rows(data):
    """([(row, cells)], warnings). A table keeps its columns. Other lines are split at the colon: name of the box, then what is in it."""
    try:
        pdf=Pdf(data);pages=_pages(pdf);fonts={};found=[]
        for d,res in pages:
            c=pdf.get(d.get('Contents'));parts=[pdf.get(x) for x in c] if isinstance(c,list) else [c];words=[];_draw(pdf,b'\n'.join(pdf.data(x) for x in parts if isinstance(x,tuple)),res,fonts,(1,0,0,1,0,0),words);found.append(_chunks(words))
    except PdfError: raise
    except (ValueError,KeyError,IndexError,TypeError,AttributeError,RecursionError,OverflowError): raise PdfError('This PDF is damaged or built in a way KAVAL cannot read. Print it to a new PDF and try again.')
    text=''.join(t for p in found for l in p for *_,t in l)
    if not pages: raise PdfError('KAVAL found no pages in this PDF.')
    if len(text)<20: raise PdfError('This PDF holds pictures of pages, not text. KAVAL does not read scanned pages yet. Ask for the file as Excel or CSV.')
    if text.count('\ufffd')>len(text)*.02 or any(not f.known for f in fonts.values()): raise PdfError('The letters in this PDF cannot be read safely. Ask for the file as Excel or CSV.')
    table=sum(len(l)>=3 for p in found for l in p)>=3;cols=_columns([l for p in found for l in p]) if table else [];out=[]
    for n,p in enumerate(found,1):
        for k,l in enumerate(p[:999],1):
            if table and len(cols)>=3:
                cells=['']*len(cols)
                for a,b,t in l:
                    j=max(range(len(cols)),key=lambda j:min(b,cols[j][1])-max(a,cols[j][0]));cells[j]=(cells[j]+' '+t).strip()
                out.append((n*1000+k,cells))
            else:
                m=re.match(r'([^:]{2,45}?)\s*:\s+(\S.*)',l[0][2]) if len(l)==1 else None;out.append((n*1000+k,[m[1],m[2]] if m else [t.rstrip(' :') if i==0 and len(l)>1 else t for i,(*_,t) in enumerate(l)]))
    return out,['This was read from a PDF by the place of each word. Compare a few lines with the PDF itself.']
