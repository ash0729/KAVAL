"""Puts the filmed pieces, the animated scenes and the voice on one time line. Writes film_data.js and time.json."""
import json,pathlib,re,sys
HERE=pathlib.Path(__file__).parent;sys.stdout.reconfigure(encoding='utf8');CORE=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path('.')
LINES={x['id']:x for x in json.loads((HERE/'times.json').read_text(encoding='utf8'))}
clips={d.name:json.loads((d/'meta.json').read_text(encoding='utf8')) for d in (HERE/'clips').iterdir() if (d/'meta.json').exists()}
SIGN=1.8;REST=.3 # how long the last picture of a filmed piece stays
def seq(*ids,start=.5,gap=.45,tail=.6,gaps={}):
    t=start;out=[]
    for i in ids: out.append([i,round(t-LINES[i]['start'],3)]);t+=LINES[i]['end']-LINES[i]['start']+gaps.get(i,gap)
    return out,round(t-gaps.get(ids[-1],gap)+tail,3)
hook,hl=seq('o1','o3','o4',start=.8,gap=.55,tail=.9,gaps={'o3':1.5});steps,sl=seq('s1','s2','s3',start=.8,gap=.55,tail=1.0);fold,fl=seq('a1',start=.4,tail=2.3);end,el=seq('e1','e2',start=.8,gap=1.3,tail=3.0)
PLAN=[('scene','hook',hl,hook),('scene','steps',sl,steps),
 ('sign','Start KAVAL','Open it and sign in'),('scene','folder',fl,fold),('clip','start'),
 ('sign','Go on patrol','Before anyone complains'),('clip','patrol'),
 ('sign','Read a complaint','See the clues and who else has them'),('clip','complaint'),
 ('sign','Check a website','An invented scam site, then a real bank'),('clip','website'),('clip','bank'),('clip','unknown'),
 ('sign','Follow the money','After the bank has answered'),('clip','money'),
 ('sign','Ask the case','Calls, payments and draft letters'),('clip','cases'),
 ('sign','Write a notice','Twelve checks and two people'),('clip','notice'),
 ('sign','More tools','Second looks, messages, map and Tamil'),('clip','watch'),('clip','more'),
 ('scene','end',el,end)]
segs,says,sounds,t,ch=[],[],[],0,0;chapters=[]
for p in PLAN:
    s={'kind':p[0],'at':round(t,3),'chapter':ch}
    if p[0]=='sign': ch+=1;s.update(n=ch,title=p[1],sub=p[2],long=SIGN,chapter=ch,name='sign%d'%ch);chapters.append({'at':round(t,3),'title':p[1],'n':ch});sounds.append([round(t+.05,3),'drive'])
    elif p[0]=='scene': s.update(name=p[1],long=p[2]);says+=[[i,round(t+a,3)] for i,a in p[3]]
    else:
        m=clips[p[1]];s.update(name=p[1],long=m['long']+REST)
        for x in m['marks']: x['to']=min([x['to'],s['long']-.05]+[c[0]+.02 for c in m['clicks'] if x['t']<c[0]<x['to']]) # a mark ends when something is pressed, or just before the scene does
        mine=[[i,a] for i,a in m['say']]
        if p[1]=='notice':
            put={i:a for i,a in mine}
            for new,after,wait in (('n5','n2',.75),('n6','n3',.55)): mine.append([new,put[after]+LINES[after]['end']+wait-LINES[new]['start']])
        says+=[[i,round(t+a,3)] for i,a in sorted(mine,key=lambda x:x[1])];sounds+=[[round(t+c[0],3),'click'] for c in m['clicks']]+[[round(t+k,3),'key'] for k in m['keys']]+[[round(t+x['t'],3),'mark'] for x in m['marks']]
        for a,x in m['tags']:
            if x in('letter','later','dig') or x.startswith('cut'): sounds.append([round(t+a,3),'swish'])
    # Whole pictures only, so every piece starts exactly on a picture.
    s['long']=round(round(s['long']*30)/30,4);segs.append(s);t+=s['long']
# Captions: sentences, put together while they stay short, with the time of every word.
SPELL={'KAVAL':['kaaval'],'KAVAL.':['kaaval'],'PDF.':['p','d','f'],'PDF':['p','d','f'],'CSV.':['c','s','v'],'AI':['a','i'],'i.':['i'],'L.':['l']}
plain=lambda w:re.sub(r'[^a-z0-9]','',w.lower())
caps=[]
for i,at in says:
    L=LINES[i];W=L['words'];k=0;show=[];bad=0
    for w in L['text'].split():
        want=SPELL.get(w) or [plain(w)];got='';n=0
        when=W[k][0] if k<len(W) else L['end']
        if w in SPELL: n=len(want)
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
    group=[sent[0]]
    for s in sent[1:]:
        if size(group[-1])+size(s)<=78: group[-1]+=s
        else: group.append(s)
    for j,g in enumerate(group): caps.append({'id':i,'words':g,'at':round(g[0][1]-.12,3),'to':round(at+L['end']+.55,3) if j==len(group)-1 else round(group[j+1][0][1]-.12,3)})
for a,b in zip(caps,caps[1:]): a['to']=min(a['to'],b['at'])
night=(CORE/'ui/night.js').read_text(encoding='utf8');places=(CORE/'core/places.js').read_text(encoding='utf8')
coast=re.search(r'const COAST=(\[\[.*?\]\])',night).group(1);place=re.search(r'const PLACE=(\{.*?\})',places).group(1)
took={}
for f in HERE.glob('log_*.txt'):
    m=re.search(r'check of (\S+) took ([\d.]+) s',f.read_text(encoding='utf8',errors='replace'));took.update({m[1]:float(m[2])} if m else {})
data={'long':round(t,3),'segs':segs,'says':[{'id':i,'at':a,'words':LINES[i]['words'],'start':LINES[i]['start'],'end':LINES[i]['end']} for i,a in says],'caps':caps,'chapters':chapters,'clips':clips,'took':took}
(HERE/'film_data.js').write_text('window.DATA='+json.dumps(data,ensure_ascii=False)+f';\nconst COAST={coast},PLACE={place};\n',encoding='utf8')
extra=[[0,0]]
(HERE/'time.json').write_text(json.dumps({'long':data['long'],'says':says,'sounds':sorted(sounds),'segs':segs,'chapters':chapters}),encoding='utf8')
print(f'{int(t//60)}:{t%60:04.1f} long, {len(segs)} pieces, {len(caps)} captions, longest caption {max(sum(len(w[0])+1 for w in c["words"]) for c in caps)} letters');print(took)
for s in segs: print(f"{s['at']:7.2f} {s['long']:6.2f} {s['kind']:5} {s['name']}")
