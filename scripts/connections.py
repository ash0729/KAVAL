"""Copies the list of connections from the app into ui/connections.js, for the page that runs on its own.
Run after changing core/service/connectors.py. qa/test_desk.py fails if the two differ."""
import json,sys,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
def copy():
    from core.service import connectors;from core.service.store import Store
    s=Store(Path(tempfile.mkdtemp())/'empty.db');APP={'complaints':'You can open a CSV here. Excel needs the KAVAL app.','lab':'Recorded checks of 12 practice sites.','register':'Needs the KAVAL app.','record':'Needs the KAVAL app. This page never goes online.','ai':'Recorded answers only.','i4c':'Needs the KAVAL app, because two people must sign in.','places':'Works here too.','package':'You can see the checks here. Making the file needs the KAVAL app.','notice':'You can see the checks here. Making the file needs the KAVAL app.','request':'You can see the questions here. Making the file needs the KAVAL app.','accounts':'Practice answers are on the Money page.','statements':'Practice answers are on the Money page.'};out=[]
    for c in connectors.ALL:
        x=c.show(s,set());x['canSwitch']=False;x.pop('files',None);x['text']=APP.get(c.id,x['text'])
        if c.id in ('i4c','package','notice','request','ai','register','record'): x['state'],x['stateText']='stopped','Needs the app'
        elif x['state']=='waiting': x['state'],x['stateText']='working','Working'
        out.append(x)
    s.close();return 'window.CONNECTIONS='+json.dumps(out,ensure_ascii=False)+'\n'
if __name__=='__main__':
    (root/'ui/connections.js').write_text(copy(),encoding='utf8',newline='\n');print('wrote ui/connections.js')
