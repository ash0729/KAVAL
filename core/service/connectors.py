"""Every way information comes into KAVAL or goes out of it, in one list.
To add one, write a small class with a state() and put it in ALL. qa/test_desk.py checks each entry the same way.
A new kind of reply file needs no Python: describe its columns in SOURCES in core/sources.js and add one FileConnector line."""
import json
from pathlib import Path
from . import practice_sites,reader,rules,sheets
ROOT=Path(__file__).resolve().parents[2]
HOW={'built in':'Built in','file':'You give it a file','by hand':'A person looks it up','off':'Left out on purpose'}
STATES={'working':'Working','waiting':'Waiting for a file','stopped':'Not running','off':'Switched off','never':'Left out on purpose'}
count=lambda n,one:f'{n} {one}'+('' if n==1 else 's')
class Connector:
    id='';name='';side='in';how='built in';about='';leaves='Nothing leaves this computer.';page='';can_switch=False
    def __init__(self,**k): self.__dict__.update(k)
    def state(self,s): return 'working',''
    def show(self,s,off):
        state,text=('off','An administrator switched this off. Its facts are not used.') if self.id in off else self.state(s)
        return {'id':self.id,'name':self.name,'side':self.side,'how':self.how,'howText':HOW[self.how],'about':self.about,'leaves':self.leaves,'page':self.page,'state':state,'stateText':STATES[state],'text':text,'canSwitch':self.can_switch,'takesFile':False}
class FileConnector(Connector):
    """Reads a reply another office sent as Excel or CSV. The columns and rules live in core/sources.js."""
    how='file';can_switch=True;sample=''
    def files(self,s): return [f for f in s.source_files() if f['source']==self.id]
    def state(self,s):
        f=self.files(s);return ('working',f'{count(sum(x["records"] for x in f),"fact")} from {count(len(f),"file")}.') if f else ('waiting','No file yet.')
    def show(self,s,off): return {**super().show(s,off),'takesFile':True,'columns':[c[0] for c in rules.sources()[self.id]['columns'].values()],'files':[{k:f[k] for k in ('id','name','at','person','records','left_out','warnings')} for f in self.files(s)]}
    def practice(self): return (ROOT/'qa/sources'/(self.id+'.csv')).read_bytes()
    def read(self,name,data):
        """Returns (records, warnings, left out). Raises sheets.SheetError with a plain reason."""
        kind=rules.sources()[self.id];book=sheets.raw(name,data,kind.get('most',sheets.MAX_ROWS),kind.get('times',False));why=''
        for rows in book.values():
            try: x=rules.call('readSource',self.id,[c for _,c in rows],[n for n,_ in rows]);return x['records'],x['warnings'],x['left']
            except ValueError as e: why=why or str(e)
        raise sheets.SheetError(why)
class Complaints(Connector):
    def state(self,s): b=s.batches();return ('working',f'{count(sum(x["records"] for x in b),"complaint")} in {count(len(b),"set")}.') if b else ('waiting','No complaints yet.')
class Lab(Connector):
    def state(self,s): return 'working',f'{count(len(s.captures()),"check")} saved.'
class Register(Connector):
    def state(self,s): n=sum(bool((c.get('age') or {}).get('on')) for c in s.captures());return 'working',f'{count(n,"date")} found.' if n else 'Not asked yet.'
class Watch(Connector):
    def state(self,s): return 'working',(lambda a:f'{sum(not x["host"].endswith(".example") for x in a)} real and {sum(x["host"].endswith(".example") for x in a)} invented names.')(rules.listed())
class LocalAI(Connector):
    def state(self,s): return ('working','Ready.') if reader.available() else ('stopped','KAVAL starts it when you open Check a website. Everything else works without it.')
class LookUp(Connector):
    def state(self,s): c=s.checks();n=sum(x['state']=='waiting' for x in c);return 'working',f'{count(len(c)-n,"answer")} checked by two people. {n} waiting for a second person.'
class Papers(Connector):
    def state(self,s): p=[x for x in s.papers() if x['kind']==self.id];return 'working',f'{sum(x["state"]=="approved" for x in p)} approved, {sum(x["state"]=="waiting" for x in p)} waiting.'
class NewSites(Connector):
    can_switch=True
    def state(self,s):
        p,l=(json.loads(s.recall(k) or 'null') for k in('daily','daily-last'));done=f' Last search: {l["names"]:,} names.' if l else ''
        return ('working',f'Searches every day at {p["hour"]:02}:00.'+done) if p and p['on'] else ('stopped','Nobody has turned on the daily search.'+done)
    def show(self,s,off): x=super().show(s,off);return {**x,'text':'An administrator switched this off. KAVAL does not read the record.'} if x['state']=='off' else x
class Never(Connector):
    how='off'
    def state(self,s): return 'never',self.why
ALL=[
 Complaints(id='complaints',name='Complaint files',how='file',about='Excel or CSV lists of complaints.',page='complaints'),
 FileConnector(id='bank',name='Bank replies',about='What a bank wrote back about a payment ID.'),
 FileConnector(id='accounts',name='Account replies',about='Which bank account a payment ID pays into, in the bank’s own words.',page='money'),
 FileConnector(id='statements',name='Account statements',about='What came into an account and where it went next.',page='money'),
 FileConnector(id='telecom',name='Phone company replies',about='What a phone company wrote back about a number.'),
 FileConnector(id='sites',name='Reported site lists',about='Sites another office has listed.'),
 FileConnector(id='blacklist',name='Blacklists',about='Sites on an approved blacklist, with the reason and how reliable the list is.'),
 NewSites(id='record',name='Record of new websites',about='The public record where every new certificate is written down by name. KAVAL reads names there and opens none of the sites.',leaves='No clue and no complaint. The keeper of the record can see this computer’s internet address.',page='patrol'),
 Lab(id='lab',name='Website check',side='check',about='Opens a site twice, as a computer and as a phone, and compares.',leaves='Practice sites: nothing. A real site is opened only after you say yes, and it can see this computer’s internet address.',page='lab'),
 Register(id='register',name='Website register',side='check',about='The public list that says how old a web name is.',leaves='Only the web name you asked about, after you say yes.',page='lab'),
 Watch(id='watch',name='Look-alike list',side='check',about='Banks, brokers and offices that scammers like to copy.',page='complaints'),
 LocalAI(id='ai',name='Local AI',side='check',about='Copies words from pages and pictures. Never decides.',page='check'),
 LookUp(id='i4c',name='I4C look-up',side='check',how='by hand',about='Two people look up a clue on the official site and write down the answer.',leaves='KAVAL sends nothing. A person types the clue into the official site.',page='i4c'),
 Connector(id='places',name='Map file',side='out',about='A GeoJSON file that other map programs can open.',leaves='A file you save. District names and counts only.',page='places'),
 Papers(id='package',name='Intelligence package',side='out',about='One ZIP about a linked group, for another police unit.',leaves='A file you save, after a second person approves it.',page='packages'),
 Papers(id='request',name='Request to a bank',side='out',about='Questions for a bank, with an answer sheet KAVAL can read back.',leaves='A file you save, after a second person approves it. It holds whole account numbers.',page='requests'),
 Papers(id='notice',name='Notice and evidence',side='out',about='A draft notice with its proof.',leaves='A file you save, after a senior officer approves it.',page='notices'),
 Never(id='portals',name='Live link to national portals',side='in',about='Such as I4C and the complaint portal.',why='It needs written permission and official access. Until then, use the look-up by hand.'),
 Never(id='sending',name='Automatic sending',side='out',about='Such as mailing a notice to a web company.',why='KAVAL has no way to send. An officer delivers approved papers by the official route.')]
FILES={c.id:c for c in ALL if isinstance(c,FileConnector)}
def switched_off(store): return {c.id for c in ALL if c.can_switch and store.setting('off:'+c.id)=='yes'}
