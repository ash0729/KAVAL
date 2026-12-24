"""Pictures of the film at given seconds, on one sheet. still.py out.png cols width t t t …  (a-b:step gives a row of times)"""
import sys,pathlib,io,time
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
H=pathlib.Path(__file__).parent;out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);ts=[]
for a in sys.argv[4:]:
    if ':' in a: r,st=a.split(':');x,y=map(float,r.split('-'));n=0
    else: ts.append(float(a));continue
    while x+n*float(st)<=y+1e-6: ts.append(x+n*float(st));n+=1
with sync_playwright() as p:
    b=p.chromium.launch(args=['--allow-file-access-from-files']);pg=b.new_page(viewport={'width':1920,'height':1080});pg.on('pageerror',lambda e:print('ERR',str(e)[:400]));pg.on('console',lambda m:print('LOG',m.text[:300]) if m.type=='error' else None)
    pg.goto((H/'film.html').as_uri());pg.wait_for_function('window.ready',timeout=20000);ims=[];t0=time.time()
    for t in ts: pg.evaluate('t=>seek(t)',t);ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=92))))
    print(len(ts),'pictures,',round((time.time()-t0)/len(ts)*1000),'ms each');b.close()
h=round(w*.5625);s=Image.new('RGB',(cols*(w+6),((len(ims)-1)//cols+1)*(h+6)),'#777')
for i,(im,t) in enumerate(zip(ims,ts)):
    im=im.resize((w,h),Image.LANCZOS) if w<1920 else im;ImageDraw.Draw(im).text((8,6),f'{t:.2f}',fill='#ff66cc');s.paste(im,(i%cols*(w+6),i//cols*(h+6)))
s.save(out)
