"""Makes the sound. audio.py out.wav [novoice|voiceonly|musiconly|fxonly] : prints the levels."""
import sys,json,pathlib,base64,wave,time
from playwright.sync_api import sync_playwright
H=pathlib.Path(__file__).parent;T=json.loads((H/'time.json').read_text(encoding='utf8'));out=sys.argv[1];how=sys.argv[2] if len(sys.argv)>2 else ''
L={x['id']:x for x in json.loads((H/'times.json').read_text(encoding='utf8'))}
at={i:a for i,a in T['says']};seg={s['name']:s for s in T['segs']}
def word(i,w,n=1): return at[i]+[a for a,x in L[i]['words'] if x.lower().startswith(w)][n-1]
# When the voice is really speaking, in runs of words
v=[]
for i,a in T['says']:
    W=L[i]['words']
    for k,(s,_) in enumerate(W):
        e=W[k+1][0] if k+1<len(W) and W[k+1][0]-s<.7 else min(L[i]['end'],s+.6);v.append([round(a+s,3),round(a+e,3)])
T['voiced']=v
W=word;X=T['sounds']
def add(kind,*times): global X;X+=[[t,kind] for t in times]
def steps(*times): global X;X+=[[t,'step',n] for n,t in enumerate(times)]
# Opening and the six steps
add('key',*[seg['hook']['at']+.25+n*1.05/23 for n in range(0,23,2)]);add('card',W('o1','two')-.02,W('o1','two')+.15);add('mark',W('o2','gardening')-.05);add('bad',W('o2','trap')-.05);add('swish',W('o3','hide')-.25);add('join',W('o4','kaaval')-.1);add('good',W('o4','trick')-.3)
steps(W('s1','find')-.05,W('s1','meet')-.05,W('s1','catch')-.05,W('s1','follow',2)-.05,W('s1','question')-.05,W('s1','notice')-.05);add('card',W('s2','you')-.1,W('s2','then')-.3,W('s3','everything')-.15,W('s3','except')-.05)
# Inside
steps(W('x2','first'),W('x2','second'),W('x3','third'));add('good',W('x3','few')-.05)
add('mark',W('x5','words')-.1,W('x5','name')-.3,W('x5','ten')-.2);steps(W('x5','website')-.1,W('x5','payment')-.1,W('x5','phone')-.1);add('swish',W('x5','works'))
add('mark',W('x6','fingerprint')-.1);add('join',W('x6','one')-.1);add('card',W('x6','second')-.1)
add('swish',W('x7','walks')+.1,W('x8','so')+.1,W('x8','plain')-.2);add('mark',W('x8','checking'),W('x8','phone'));add('bad',W('x9','changes')-.1)
add('bad',W('x10','six')-.1);steps(W('x11','reads'),W('x11','copies')+.3,W('x11','fixed')-.1);add('join',W('x11','judging')-.1);add('boing',W('x11','sweet-talk')+.05)
add('card',W('x12','door')-.25);steps(*[W('x12','five')-.1+n*.09 for n in range(5)]);add('join',W('x12','one'));add('mark',W('x12','look')+.4)
add('mark',W('x13','turns')+.05,W('x13','turns')+.25,W('x13','turns')+.45);add('swish',W('x13','reads')-.4);steps(*[W('x13','reads')+.1+n*.17 for n in range(5)]);add('card',W('x14','if')-.05)
add('swish',W('x15','code')-.4);add('mark',W('x16','dot')-.1);add('join',W('x16','code')-.15)
# The answers and the end
add('bad',W('w4','do')-.25);add('good',at['b3']-.15);add('hang',at['e2']-.5);steps(*[seg['end']['at']+.5+n*.38 for n in range(5)])
T['sounds']=sorted(X,key=lambda x:x[0])
opt={'novoice':{'voice':False},'voiceonly':{'music':False,'fx':False},'musiconly':{'voice':False,'fx':False},'fxonly':{'voice':False,'music':False}}.get(how,{});opt={**opt,'made':how!='musiconly'}
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.on('pageerror',lambda e:print('ERR',e));t=time.time()
    def serve(r):
        f=H/r.request.url.split('film.test/')[1]
        r.fulfill(body=f.read_bytes(),content_type='audio/wav') if f.is_file() else r.fulfill(body='<!doctype html>',content_type='text/html')
    pg.route('**/*',serve);pg.goto('http://film.test/x');pg.add_script_tag(path=str(H/'audio.js'));m=pg.evaluate('([T,o])=>mix(T,o)',[T,opt]);n=m['bytes'];step=6*2**20
    with wave.open(out,'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(48000)
        for a in range(0,n,step): w.writeframes(base64.b64decode(pg.evaluate('([a,n])=>part(a,n)',[a,step])))
    b.close()
r=m['rms'];loud=[x for x in r if x>-60];print(how or 'full',f"peak {m['peak']:.2f}, loudest half second {max(r)} dB, middle {sorted(loud)[len(loud)//2]} dB, {time.time()-t:.0f} s");pathlib.Path(out).with_suffix('.json').write_text(json.dumps(r))
