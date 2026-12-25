"""Draws the film picture by picture. render.py part parts : each part draws its own stretch into frames/."""
import sys,pathlib,time,json
from playwright.sync_api import sync_playwright
H=pathlib.Path(__file__).parent;k,n=int(sys.argv[1]),int(sys.argv[2]);T=json.loads((H/'time.json').read_text(encoding='utf8'));N=round(T['long']*30);out=H/'frames';out.mkdir(exist_ok=True)
a,b=(int(x) for x in sys.argv[3].split('-')) if len(sys.argv)>3 else (N*k//n,N*(k+1)//n)
with sync_playwright() as p:
    t=time.time();todo=[f for f in range(a,b) if not (out/f'{f:05}.jpg').exists()] # goes on where it stopped; empty frames/ after any change
    while todo:
        # A fresh page every 900 pictures, so memory stays low.
        br=p.chromium.launch(args=['--allow-file-access-from-files']);pg=br.new_page(viewport={'width':1920,'height':1080});bad=[];pg.on('pageerror',lambda e:bad.append(str(e)));pg.goto((H/'film.html').as_uri());pg.wait_for_function('window.ready',timeout=60000)
        for f in todo[:900]: pg.evaluate('t=>seek(t)',f/30+1e-4);(out/f'{f:05}.jpg').write_bytes(pg.screenshot(type='jpeg',quality=87,timeout=90000))
        br.close();todo=todo[900:]
        if bad: print('ERR',bad[:3]);break
        print(f'part {k}: {b-a-len(todo)} of {b-a}, {time.time()-t:.0f} s',flush=True)
