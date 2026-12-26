"""Real pictures and codes for the drawn scenes. art.py folder"""
import sys,json,hashlib,io;sys.path.insert(0,'.')
from pathlib import Path
from PIL import Image
from qa.client import App
from core.service.demo import fill,Desk
import urllib.request
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);sha=lambda b:hashlib.sha256(b).hexdigest()
def png(im): f=io.BytesIO();im.save(f,'PNG');return f.getvalue()
# KAVAL opens the practice site twice, and its two pictures are taken from its own records.
with App(people=False) as a:
    fill(a.url);d=Desk(a.url,'officer');views=d.post('lab/visits',{'url':'https://neithal-lnvest.example/login'})['views']
    for w in ('scanner','phone'):
        code=views[w]['sha256']
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(f'{d.url}/api/v1/lab/shots/{code}.png',headers={'Cookie':d.cookie}),timeout=60) as f: b=f.read()
        assert sha(b)==code;(out/(w+'.png')).write_bytes(b)
# The code of the phone picture, before and after one dot has changed
im=Image.open(out/'phone.png').convert('RGB');x,y=im.width//2,int(im.height*.3);one=sha(png(im));im.putpixel((x,y),(255,199,18));two=sha(png(im))
(out/'codes.json').write_text(json.dumps({'size':im.size,'dot':[x,y],'before':one,'after':two}));print('one dot at',x,y,one,two)
