"""One sheet with a picture for every few seconds of a filmed piece, with camera, cursor and marks. sheet.py folder every out.png [cols width from to]"""
import json,sys,pathlib
from PIL import Image,ImageDraw
d=pathlib.Path(sys.argv[1]);m=json.loads((d/'meta.json').read_text(encoding='utf8'));every=float(sys.argv[2]);cols=int(sys.argv[4]) if len(sys.argv)>4 else 5;w=int(sys.argv[5]) if len(sys.argv)>5 else 480;a=float(sys.argv[6]) if len(sys.argv)>6 else 0;z=float(sys.argv[7]) if len(sys.argv)>7 else m['long']
ease=lambda p:4*p**3 if p<.5 else 1-(-2*p+2)**3/2
def camera(t):
    c=(720,405,1)
    for at,dur,x,y,k in m['cams']:
        if t<at: break
        p=ease(min(1,(t-at)/dur));c=tuple(u+(v-u)*p for u,v in zip(c,(x,y,k)))
    return c
out=[];t=a
while t<z:
    f=min(len(m['img'])-1,int(t*30));im=Image.open(d/f'{m["img"][f]:05}.jpg').convert('RGB');q=im.width/1440;g=ImageDraw.Draw(im)
    for r in m['marks']:
        if r['t']<=t<=r['to']: x,y,ww,hh=[v*q for v in r['r']];g.rectangle((x,y,x+ww,y+hh),outline='#ff00c8',width=round(4*q));g.text((x,y-14*q),r['label'],fill='#ff00c8')
    x,y,_=m['cur'][f];g.ellipse([(x-7)*q,(y-7)*q,(x+7)*q,(y+7)*q],fill='#00c8ff');cx,cy,k=camera(t);im=im.crop([round(v*q) for v in (cx-720/k,cy-405/k,cx+720/k,cy+405/k)]).resize((w,round(w*.5625)));g=ImageDraw.Draw(im);tag=[x[1] for x in m['tags'] if x[0]<=t][-1:];say=[x[0] for x in m['say'] if x[1]<=t][-1:];g.rectangle((0,0,150,14),fill='black');g.text((3,2),f'{t:.1f}s {say} {tag}',fill='yellow');out.append(im);t+=every
h=out[0].height;s=Image.new('RGB',(cols*(w+4),((len(out)-1)//cols+1)*(h+4)),'#444')
for i,im in enumerate(out): s.paste(im,(i%cols*(w+4),i//cols*(h+4)))
s.save(sys.argv[3]);print(s.size,len(out))
