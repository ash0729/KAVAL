"""Fills a fresh practice copy the way real people would: by signing in and using the app.
Used by Start-Demo.cmd. Nothing here can reach the internet."""
import json,shutil,urllib.request
from pathlib import Path
from .people import PRACTICE
MARK='made-by-kaval-demo.txt'
def fresh_folder(root):
    """Empties only a folder this program made for a demo. Any other folder is left alone."""
    f=Path(root)
    if f.exists():
        if not (f/MARK).is_file(): raise RuntimeError(f'{f} was not made by the demo, so it was left alone. Rename it and start again.')
        shutil.rmtree(f)
    f.mkdir(parents=True);(f/MARK).write_text('This folder is made again at every demo start. Do not keep anything here.\n',encoding='utf8');return f
class Desk:
    def __init__(self,url,username=None):
        self.url,self.cookie=url,''
        if username: self.post('session',{'username':username,'password':PRACTICE['password']})
    def post(self,path,data=None):
        r=urllib.request.Request(self.url+'/api/v1/'+path,json.dumps(data or {}).encode(),{'Content-Type':'application/json','Cookie':self.cookie})
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r,timeout=60) as f:
            if f.headers.get('Set-Cookie'): self.cookie=f.headers['Set-Cookie'].split(';')[0]
            return json.load(f)
def fill(url):
    Desk(url).post('setup',{'mode':'practice'});officer=Desk(url,'officer');dig=Desk(url,'dig')
    officer.post('samples/demo')
    for s in ('bank','telecom','sites'): officer.post(f'sources/{s}/practice')
    officer.post('lab/visits',{'url':'https://marudham-bank-kyc.example/verify'})
    for kind,value,first,ref,second in (('payment','neithal.pay1@ybl','found','PR-2093','found'),('site','neithal-lnvest.example','found','PR-4410','found'),('payment','neithal.pay2@okaxis','not found','',''),('site','mullai-sarees.example','found','PR-7718','')):
        officer.post('checks',{'kind':kind,'value':value,'outcome':first,'ref':ref,'note':'Practice answer'})
        if second: dig.post('checks',{'kind':kind,'value':value,'outcome':second,'ref':ref,'note':'Practice answer'})
    for d in (officer,dig): d.post('session/end')
