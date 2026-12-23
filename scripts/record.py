"""Records every practice site for the page that runs on its own. Writes ui/recorded.js.
Run: python scripts/record.py [--ai]   (--ai also asks the local AI to fill its form, about 10 s a page)"""
import base64,io,json,sys,tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from core.service import lab,practice_sites,reader
shots=Path(tempfile.mkdtemp());out=root/'ui/recorded.js'
old={c['host']:c.get('ai') for c in json.loads(out.read_text(encoding='utf8').split('=',1)[1])['captures']} if out.exists() else {}
PATHS={'neithal-lnvest.example':'/login','marudham-bank-kyc.example':'/verify','kurinji-j0bs.example':'/apply'}
# One practice site changes between two looks. The page shows both, so that "What changed" has something real to compare.
CHANGES=['vaigai-gold.example']
look=lambda h,turn=0:lab.visit('https://'+h+PATHS.get(h,'/'),shots,turn=turn)
with ThreadPoolExecutor(3) as x: earlier=list(x.map(look,CHANGES))
with ThreadPoolExecutor(3) as x: found=list(x.map(lambda h:look(h,int(h in CHANGES)),practice_sites.SITES))
pictures={}
for c in [*earlier,*found]:
    c['note']=practice_sites.SITES[c['host']]['note'];ai=old.get(c['host'])
    v=c['views']['phone']
    if '--ai' in sys.argv and v['ok'] and c['live']: ai=reader.fill_form(v['text']+'\n'+'\n'.join(h['text'] for h in v['hidden']))
    if ai and ai['status']=='ok': c['ai']=ai
    for v in c['views'].values():
        if v['ok']:
            im=Image.open(shots/(v['sha256']+'.png')).convert('RGB');f=io.BytesIO();w=900 if im.width>1000 else 560;im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS);im.save(f,'JPEG',quality=74,optimize=True)
            pictures[v['sha256']]='data:image/jpeg;base64,'+base64.b64encode(f.getvalue()).decode();v['text']=v['text'][:1500]
out.write_text('window.RECORDED='+json.dumps({'captures':found,'earlier':earlier,'shots':pictures},ensure_ascii=False).replace('</','<\\/')+'\n',encoding='utf8',newline='\n')
print('recorded',len(found),'sites',round(out.stat().st_size/1024),'KB', {c['host'].split('.')[0]:c['result']['status']+(' +ai' if c.get('ai') else '') for c in found})
