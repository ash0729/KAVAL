"""Makes the sound. audio.py out.wav [novoice|voiceonly|musiconly|fxonly] : prints the levels."""
import sys,json,pathlib,base64,wave,time
from playwright.sync_api import sync_playwright
H=pathlib.Path(__file__).parent;T=json.loads((H/'time.json').read_text(encoding='utf8'));out=sys.argv[1];how=sys.argv[2] if len(sys.argv)>2 else ''
L={x['id']:x for x in json.loads((H/'times.json').read_text(encoding='utf8'))}
at={i:a for i,a in T['says']};seg={s['name']:s for s in T['segs']}
def word(i,w): return at[i]+next(a for a,x in L[i]['words'] if x.lower().startswith(w))
# When the voice is really speaking, in runs of words
v=[]
for i,a in T['says']:
    W=L[i]['words']
    for k,(s,_) in enumerate(W):
        e=W[k+1][0] if k+1<len(W) and W[k+1][0]-s<.7 else min(L[i]['end'],s+.6);v.append([round(a+s,3),round(a+e,3)])
T['voiced']=v
X=T['sounds']+[[word('o1',w),'card'] for w in ('vellore','madurai','salem')]+[[word('o3','same')+.1,'join'],[word('o4','kaaval'),'join'],[at['w4']-.25,'bad'],[at['b3']-1.0,'good'],[at['e2']-.5,'hang']]
X+=[[word(i,w)-.05,'step',n] for n,(i,w) in enumerate([('s1','before'),('s1','complaints'),('s1','bank'),('s1','inside'),('s2','officer'),('s2','senior')])]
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
