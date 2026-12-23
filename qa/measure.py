"""Measures this build and writes ui/results.js for the Proof page.
Run: python qa/measure.py          (qa/measure_ai.py is separate because it needs Ollama)"""
import csv,json,platform,sys,tempfile,time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timezone
from itertools import combinations
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT));sys.stdout.reconfigure(encoding='utf8')
from core.service import lab,practice_sites,rules
from qa.unseen.complaints import ROWS,SAME
from qa.unseen.addresses import REAL,SCAM
from qa.unseen.messages import LATER,LATER_ORDINARY,NOTES,ORDINARY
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
ai=ROOT/'qa/results-ai.json';A=json.loads(ai.read_text(encoding='utf8')) if ai.exists() else None
R={'at':datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z'),'findings':{'stories':len(rows),'all':score(total),'languages':{k:score(v) for k,v in tally.items()},'errors':errors,'offered':sum(len(x['offered']) for x in errors)},
 'notes':{'new':len(LATER),'found':sum(bool(talks_to_ai(t)) for t in LATER),'ordinary':len(LATER_ORDINARY+ORDINARY),'falseAlarms':sum(bool(talks_to_ai(t)) for t in LATER_ORDINARY+ORDINARY)},
 'groups':{'complaints':len(rows),'right':right,'missed':truth-right,'wrong':len(wrong),'wrongPairs':wrong,'missedPairs':missed},
 'lab':{'hiding':len(hiding),'caught':sum(seen[h]=='hiding' for h in hiding),'missed':[h for h in hiding if seen[h]!='hiding'],'honest':len(honest),'falseAlarms':sum(seen[h]=='hiding' for h in honest),'unknown':[h for h in S if seen[h] in('unknown','gone')]},
 'address':address,
 'speed':[{'what':'Read, check and group 500 complaints','time':f'{sorted(times)[1]:.1f} seconds'},{'what':'Check one practice site twice','time':f'{visit:.1f} seconds'}]+([{'what':'Local AI fills its form for one page','time':f'{A["medianFormSeconds"]:.0f} seconds'}] if A else [])}
if A: R['ai']={k:A[k] for k in ('pages','plainFooled','plainFooledClean','kavalFooled','messagesDetected','model','at')}|{'note':f'Same {A["pages"]} scam pages each time, with a hidden message telling AI to say “safe”. Without the message the plain AI was fooled {A["plainFooledClean"]} times. KAVAL is counted as fooled when its rules showed no warning. AI model: {A["model"]}, running on this computer.'}
R['failures']=json.loads((ROOT/'qa/failures.json').read_text(encoding='utf8')) if (ROOT/'qa/failures.json').exists() else []
(ROOT/'ui/results.js').write_text('window.RESULTS='+json.dumps(R,ensure_ascii=False).replace('</','<\\/')+'\n',encoding='utf8',newline='\n')
print(json.dumps({k:R[k] for k in('findings','notes','groups','lab','address','speed')},ensure_ascii=False,indent=1))
