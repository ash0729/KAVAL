"""Puts the filmed pieces, the animated scenes and the voice on one time line. Writes film_data.js and time.json."""
import json,pathlib,re,shutil,sys
HERE=pathlib.Path(__file__).parent;sys.stdout.reconfigure(encoding='utf8');CORE=pathlib.Path(next((a for a in sys.argv[1:] if a[0]!='-'),'.'))
LINES={x['id']:x for x in json.loads((HERE/'times.json').read_text(encoding='utf8'))}
WHERE=HERE/('rough' if '--rough' in sys.argv else 'clips');clips={d.name:json.loads((d/'meta.json').read_text(encoding='utf8')) for d in WHERE.iterdir() if (d/'meta.json').exists()}
SIGN=1.8;REST=.3 # how long the last picture of a filmed piece stays
def seq(*ids,start=.5,gap=.45,tail=.6,gaps={}):
    t=start;out=[]
    for i in ids: out.append([i,round(t-LINES[i]['start'],3)]);t+=LINES[i]['end']-LINES[i]['start']+gaps.get(i,gap)
    return out,round(t-gaps.get(ids[-1],gap)+tail,3)
INSIDE={'sieves':(('x1','x2','x3'),.9),'shapes':(('x4','x5'),.8),'finger':(('x6',),.9),'shops':(('x7','x8','x9'),.9),'rules':(('x10','x11'),.9),'doors':(('x12',),1.0),'ask':(('x13','x14'),1.5),'dot':(('x15','x16'),1.3)}
def scene(name,*ids,inside=False,**k): says,long=seq(*ids,**k);return ('scene',name,long,says,inside)
def inside(name): ids,tail=INSIDE[name];return scene(name,*ids,inside=True,start=.75,gap=.3,tail=tail)
PLAN=[scene('hook','o1','o2','o3','o4',start=.5,gap=.4,tail=.9,gaps={'o3':.55}),scene('steps','s1','s2','s3',start=.6,gap=.45,tail=.9),
 ('sign','Find it early','Before the first complaint'),('clip','patrol',0),inside('sieves'),('clip','patrol',1),
 ('sign','Meet the victims','The daily complaint file'),('clip','file',0),inside('shapes'),('clip','file',1),inside('finger'),
 ('sign','Catch the lie','Two looks at one website'),('clip','website',0),inside('shops'),('clip','website',1),inside('rules'),('clip','bank',0),('clip','unknown',0),
 ('sign','Follow the money','When the bank answers'),('clip','money',0),inside('doors'),('clip','money',1),
 ('sign','Question the records','Calls and payments of one case'),('clip','cases',0),inside('ask'),('clip','cases',1),
 ('sign','Make it hold','Twelve checks and two people'),('clip','notice',0),inside('dot'),('clip','notice',1),('clip','watch',0),
 scene('end','e1','e2',start=.6,gap=1.6,tail=3.2)]
segs,says,sounds,t,ch=[],[],[],0,0;chapters=[]
for p in PLAN:
    s={'kind':p[0],'at':round(t,3),'chapter':ch}
    if p[0]=='sign': ch+=1;s.update(n=ch,title=p[1],sub=p[2],long=SIGN,chapter=ch,name='sign%d'%ch);chapters.append({'at':round(t,3),'title':p[1],'n':ch});sounds.append([round(t+.05,3),'drive'])
    elif p[0]=='scene': s.update(name=p[1],long=p[2],inside=p[4]);says+=[[i,round(t+a,3)] for i,a in p[3]];sounds+=[[round(t,3),'swish']] if p[4] else []
    else:
        m=clips[p[1]];cuts=[0]+[a for a,x in m['tags'] if x=='split']+[m['long']]
        if cuts[-1]-cuts[-2]<.05: cuts.pop()
        a,z=cuts[p[2]],cuts[p[2]+1];s.update(name=f'{p[1]}{p[2]}',clip=p[1],**{'from':a,'to':z},long=z-a+REST);mine=lambda x:a-.001<=x<z-.001;at=lambda x:round(t+x-a,3)
        for x in m['marks']:
            if mine(x['t']): x['to']=min([x['to'],z+REST-.05]+[k[0]+.02 for k in m['clicks'] if x['t']<k[0]<x['to']]) # a mark ends when something is pressed, or just before the scene does
        first=lambda i,x:x+LINES[i]['start'];says+=[[i,at(x)] for i,x in m['say'] if mine(first(i,x))];sounds+=[[at(x[0]),'click'] for x in m['clicks'] if mine(x[0])]+[[at(k),'key'] for k in m['keys'] if mine(k)]+[[at(x['t']),'mark'] for x in m['marks'] if mine(x['t'])]
        sounds+=[[at(q),'swish'] for q,x in m['tags'] if mine(q) and x in('letter','later','dig')]
    # Whole pictures only, so every piece starts exactly on a picture.
    s['long']=round(round(s['long']*30)/30,4);segs.append(s);t+=s['long']
# Captions: sentences, put together while they stay short, with the time of every word.
SPELL={'KAVAL':['kaaval'],'KAVAL.':['kaaval'],'PDF.':['p','d','f'],'PDF':['p','d','f'],'CSV.':['c','s','v'],'AI':['ai'],'i.':['i'],'L.':['l']}
plain=lambda w:re.sub(r'[^a-z0-9]','',w.lower())
caps=[]
for i,at in says:
    L=LINES[i];W=L['words'];k=0;show=[];bad=0
    for w in L['text'].split():
        known=SPELL.get(w) or SPELL.get(w.rstrip('.,:'));want=known or [plain(w)];got='';n=0
        when=W[k][0] if k<len(W) else L['end']
        if known: n=len(want)
        else:
            while k+n<len(W) and len(got)<len(want[0]): got+=plain(W[k+n][1]);n+=1
            if got!=want[0]: bad=1
        k+=n;show.append([w,round(at+when,3)])
    if bad or k!=len(W): print('words do not line up in',i,k,len(W),[x[1] for x in W])
    sent=[[]]
    for w in show:
        sent[-1].append(w)
        if re.search(r'[.?!:]$',w[0]) and w is not show[-1]: sent.append([])
    size=lambda s:sum(len(w[0])+1 for w in s)
    for x in [x for x in sent if size(x)>96]: # a very long sentence is cut at the comma nearest its middle
        k=min((k for k,w in enumerate(x) if w[0].endswith(',')),key=lambda k:abs(size(x[:k+1])-size(x)/2),default=None)
        if k is not None: i=sent.index(x);sent[i:i+1]=[x[:k+1],x[k+1:]]
    group=[sent[0]]
    for s in sent[1:]:
        if size(group[-1])+size(s)<=78: group[-1]+=s
        else: group.append(s)
    for j,g in enumerate(group): caps.append({'id':i,'words':g,'at':round(g[0][1]-.12,3),'to':round(at+L['end']+.55,3) if j==len(group)-1 else round(group[j+1][0][1]-.12,3)})
for a,b in zip(caps,caps[1:]): a['to']=min(a['to'],b['at'])
p=clips['patrol'];cut=next(t for t,x in p['tags'] if x=='split');shutil.copy(WHERE/'patrol'/f"{p['img'][round(cut*30)-2]:05}.jpg",HERE/'art/app.jpg') # the small picture of the app in the scene with the six steps
took={}
for f in HERE.glob('log_*.txt'):
    m=re.search(r'check of (\S+) took ([\d.]+) s',f.read_text(encoding='utf8',errors='replace'));took.update({m[1]:float(m[2])} if m else {})
data={'long':round(t,3),'segs':segs,'says':[{'id':i,'at':a,'words':LINES[i]['words'],'start':LINES[i]['start'],'end':LINES[i]['end']} for i,a in says],'caps':caps,'chapters':chapters,'clips':clips,'took':took,'folder':WHERE.name,'codes':json.loads((HERE/'art/codes.json').read_text())}
(HERE/'film_data.js').write_text('window.DATA='+json.dumps(data,ensure_ascii=False)+';\n',encoding='utf8')
(HERE/'time.json').write_text(json.dumps({'long':data['long'],'says':says,'sounds':sorted(sounds),'segs':segs,'chapters':chapters}),encoding='utf8')
print(f'{int(t//60)}:{t%60:04.1f} long, {len(segs)} pieces, {len(caps)} captions, longest caption {max(sum(len(w[0])+1 for w in c["words"]) for c in caps)} letters');print(took)
for s in segs: print(f"{s['at']:7.2f} {s['long']:6.2f} {s['kind']:5} {s['name']}")
