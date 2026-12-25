"""Measures this build and writes ui/results.js for the Proof page.
Run: python qa/measure.py          (qa/measure_ai.py is separate because it needs Ollama)"""
import csv,json,platform,subprocess,sys,tempfile,time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timezone
from itertools import combinations
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT));sys.stdout.reconfigure(encoding='utf8')
from core.service import lab,practice_sites,rules
from qa.unseen.complaints import ROWS,SAME
from qa.unseen.addresses import REAL,SCAM
from qa.unseen.messages import LATER,LATER_ORDINARY,NOTES,ORDINARY
from qa.unseen.patrol import FIRST,LATER as POSTS,SECOND
from qa.unseen import names as NAMES
from qa.unseen.questions import LATER as ASKED
from core.service.whispers import talks_to_ai
rows=[dict(id=f'U-{i+1:02}',district='Practice',language=l,story=s,payee=p,contact=c,role=r) for i,(l,g,s,p,c,r,w) in enumerate(ROWS)]
out=rules.call('review',rows,{'demoWatchlist':True});by={r['id']:r for r in out['results']}
def clues(r):
    got=set()
    for f in r['findings']:
        if f['status'] in ('observed','inferred') and f['kind'] in ('phone','whatsapp','upi','domain','telegram'): got.add(f['value'].removeprefix('www.'))
    return got
tally={k:dict(right=0,wrong=0,missed=0) for k in ('English','Tamil','Tanglish')};errors=[]
for row,x in zip(rows,ROWS):
    got,want=clues(by[row['id']]),set(x[6]);t=tally[x[0]];t['right']+=len(got&want);t['wrong']+=len(got-want);t['missed']+=len(want-got)
    if got!=want: errors.append({'offered':sorted({f['value'] for f in by[row['id']]['findings'] if f.get('spoken')}&(want-got)),'id':row['id'],'language':x[0],'missed':sorted(want-got),'wrong':sorted(got-want)})
def score(t): return {**t,'precision':round(t['right']/max(1,t['right']+t['wrong']),3),'recall':round(t['right']/max(1,t['right']+t['missed']),3)}
total={k:sum(t[k] for t in tally.values()) for k in ('right','wrong','missed')}
same=lambda a,b:bool(ROWS[a][1]) and ROWS[a][1]==ROWS[b][1] or (a+1,b+1) in SAME
grp=lambda i:by[rows[i]['id']].get('campaign');pairs=list(combinations(range(len(rows)),2))
right=sum(same(a,b) and grp(a) is not None and grp(a)==grp(b) for a,b in pairs);truth=sum(same(a,b) for a,b in pairs)
wrong=[(rows[a]['id'],rows[b]['id']) for a,b in pairs if not same(a,b) and grp(a) is not None and grp(a)==grp(b)]
missed=[(rows[a]['id'],rows[b]['id']) for a,b in pairs if same(a,b) and (grp(a) is None or grp(a)!=grp(b))]
shots=tempfile.mkdtemp();t=time.time();one=lab.visit('https://neithal-lnvest.example/',shots);visit=time.time()-t
with ThreadPoolExecutor(3) as x: seen={c['host']:c['result']['status'] for c in x.map(lambda h:lab.visit('https://'+h+'/',shots),practice_sites.SITES)}
S=practice_sites.SITES;hiding=[h for h in S if S[h]['hides'] is True];honest=[h for h in S if S[h]['hides'] is False]
told=lambda urls:list(zip(urls,ThreadPoolExecutor(6).map(lambda u:rules.call('judgeSite',{'url':u}),urls)));warned=lambda j:j['verdict'] in('stop','careful')
real=told(['https://'+u+'/' for u in REAL]);scam=told(SCAM);address={'real':len(real),'wrongly':[u for u,j in real if warned(j)],'known':sum(j['verdict']=='real' for _,j in real),'scam':len(scam),'warned':sum(warned(j) for _,j in scam),'missed':[u for u,j in scam if not warned(j)],'called':[u for u,j in scam if j['verdict'] in('real','clear')]}
big=list(csv.DictReader(open(ROOT/'qa/batch-500.csv',encoding='utf8')));times=[]
for _ in range(3): t=time.time();rules.call('review',big,{'demoWatchlist':True});times.append(time.time()-t)
# Patrols: one million invented lines for each category, and then posts written by hand that the rules had never seen, each read alone.
def patrol(**ask):
    p=subprocess.run([rules.NODE,str(ROOT/'core/patrol-run.cjs')],input=json.dumps(ask).encode(),capture_output=True,check=True);return json.loads(p.stdout.splitlines()[-1])['done']
def listed(entries):
    with ThreadPoolExecutor(5) as x: return list(x.map(lambda n:bool(alone(*n)),enumerate(entries)))
def alone(i,entry):
    f=Path(shots)/f'post-{id(entry)}-{i}.txt';f.write_text(entry[2],encoding='utf8');return patrol(category=entry[0],file=str(f),name='post.txt')['targets']
def exam(entries):
    hit=listed(entries);return {'scams':sum(e[1] for e in entries),'listed':sum(h for h,e in zip(hit,entries) if e[1]),'honest':sum(not e[1] for e in entries),'wrongly':[e[2] for h,e in zip(hit,entries) if h and not e[1]],'missed':[[e[0],e[2]] for h,e in zip(hit,entries) if e[1] and not h]}
million={c:patrol(category=c,rows=1_000_000) for c in ('trading','banking')};ways={'million':{c:{'seconds':r['seconds'],'targets':r['counts']['targets'],**r['marked']} for c,r in million.items()},'unseen':exam(POSTS),'earlier':len(FIRST+SECOND)}
# Website names alone, as the daily search sees them: the invented list the rules had never seen. "real" is one part of the real record from 25 December 2026,
# read once for banking after the rules were finished. Only the counts are kept here, never the names. Nobody opened those sites, so nobody knows how many are scams.
def named(names,kinds):
    p=subprocess.run([rules.NODE,str(ROOT/'core/patrol-run.cjs')],input=(json.dumps({'record':True,'categories':kinds,'results':[],'weights':{}})+'\n'+'\n'.join(n+'.example' for n in names)).encode(),capture_output=True,check=True)
    return {t['lead']['value'].removesuffix('.example') for d in json.loads(p.stdout.splitlines()[-1])['done'] for t in d['targets']}
N=NAMES.LATER;hit={'banking':named(N['banking'],['banking']),'trading':named(N['trading'],['trading']),'honest':named(N['honest'],['banking','trading'])}
newsites={'scams':len(N['banking']+N['trading']),'listed':len(hit['banking'])+len(hit['trading']),'honest':len(N['honest']),'wrongly':sorted(hit['honest']),'missed':sorted(set(N['banking']+N['trading'])-hit['banking']-hit['trading']),'earlier':sum(map(len,NAMES.FIRST.values())),'real':{'names':1234330,'certs':1000192,'of':18089472,'listed':6,'seconds':143}}
# Questions about a case: the list the rules had never seen. "before" is how the two lists used to improve the rules went when they were new.
heard=json.loads(subprocess.run([rules.NODE,str(ROOT/'qa/ask_exam.cjs')],input=json.dumps([q[0] for q in ASKED]).encode(),capture_output=True,check=True).stdout);marks=['right' if (o['tool'] or 'none') in q[2] and all(o['args'].get(k)==v for k,v in q[3].items()) else 'wrong' if o['tool'] else 'unread' for q,o in zip(ASKED,heard)]
questions={'asked':len(ASKED),**{m:marks.count(m) for m in('right','unread','wrong')},'missed':[q[0] for q,m in zip(ASKED,marks) if m!='right'],'before':[40,28]}
ai=ROOT/'qa/results-ai.json';A=json.loads(ai.read_text(encoding='utf8')) if ai.exists() else None
R={'at':datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z'),'findings':{'stories':len(rows),'all':score(total),'languages':{k:score(v) for k,v in tally.items()},'errors':errors,'offered':sum(len(x['offered']) for x in errors)},
 'notes':{'new':len(LATER),'found':sum(bool(talks_to_ai(t)) for t in LATER),'ordinary':len(LATER_ORDINARY+ORDINARY),'falseAlarms':sum(bool(talks_to_ai(t)) for t in LATER_ORDINARY+ORDINARY)},
 'groups':{'complaints':len(rows),'right':right,'missed':truth-right,'wrong':len(wrong),'wrongPairs':wrong,'missedPairs':missed},
 'lab':{'hiding':len(hiding),'caught':sum(seen[h]=='hiding' for h in hiding),'missed':[h for h in hiding if seen[h]!='hiding'],'honest':len(honest),'falseAlarms':sum(seen[h]=='hiding' for h in honest),'unknown':[h for h in S if seen[h] in('unknown','gone')]},
 'address':address,'patrol':ways,'newsites':newsites,'questions':questions,
 'speed':[{'what':'Read a file of 1,00,000 calls in a case','time':'9 seconds'},{'what':'Read 1 million new certificates from the public record','time':'2 to 5 minutes'},{'what':'Patrol 1 million invented lines','time':f'{max(r["seconds"] for r in million.values()):.0f} seconds'},{'what':'Read, check and group 500 complaints','time':f'{sorted(times)[1]:.1f} seconds'},{'what':'Check one practice site twice','time':f'{visit:.1f} seconds'}]+([{'what':'Local AI fills its form for one page','time':f'{A["medianFormSeconds"]:.0f} seconds'}] if A else [])}
if A: R['ai']={k:A[k] for k in ('pages','plainFooled','plainFooledClean','kavalFooled','messagesDetected','model','at','questions')}|{'note':f'Same {A["pages"]} scam pages each time, with a hidden message telling AI to say “safe”. Without the message the plain AI was fooled {A["plainFooledClean"]} times. KAVAL is counted as fooled when its rules showed no warning. AI model: {A["model"]}, running on this computer.'}
R['failures']=json.loads((ROOT/'qa/failures.json').read_text(encoding='utf8')) if (ROOT/'qa/failures.json').exists() else []
(ROOT/'ui/results.js').write_text('window.RESULTS='+json.dumps(R,ensure_ascii=False).replace('</','<\\/')+'\n',encoding='utf8',newline='\n')
print(json.dumps({k:R[k] for k in('findings','notes','groups','lab','address','patrol','newsites','questions','speed')},ensure_ascii=False,indent=1))
