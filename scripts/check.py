"""Rebuilds the single page and runs every check, a few at a time. Add --ai to include the local AI.
Name a file to run only its groups, for example: check.py ui/tests/browser.py
When the computer is busy with other things, add --at-once=3 to run fewer groups together."""
import ctypes,os,subprocess as sp,sys,threading,time
from concurrent.futures import ThreadPoolExecutor,as_completed
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root));sys.stdout.reconfigure(encoding='utf8',errors='replace')
from core.service.rules import _node
node,py=_node(),sys.executable
sp.run([py,'scripts/bundle.py'],cwd=root,check=True)
# The slowest go first, so nothing long is left running alone at the end.
jobs=[[py,'qa/story.py']]+[[py,'qa/test_cases.py','--part',f'{i}/3'] for i in range(1,4)]+[[py,'qa/test_desk.py','--part',f'{i}/6'] for i in range(1,7)]+[[py,'qa/app_browser.py','--part',f'{i}/6'] for i in range(1,7)]+[[py,'qa/test_service.py','--part',f'{i}/5'] for i in range(1,6)]+[[py,'qa/test_checks.py','--part',f'{i}/5'] for i in range(1,6)]+[[py,'qa/test_sites.py','--part',f'{i}/5'] for i in range(1,6)]+[[py,'qa/test_patrol.py','--part',f'{i}/3'] for i in range(1,4)]+[[py,'qa/test_daily.py','--part',f'{i}/4'] for i in range(1,5)]+[[py,'qa/test_money.py','--part',f'{i}/2'] for i in range(1,3)]
jobs+=[[py,'ui/tests/browser.py',*x,'--part',f'{i}/4'] for x in (['--built'],[]) for i in (4,2,3,1)]
jobs+=[[py,'qa/browser.py'],[node,'core/tests/address.cjs'],[node,'core/tests/groups.cjs'],[node,'core/tests/sources.cjs'],[node,'core/tests/money.cjs'],[node,'core/tests/cases.cjs'],[node,'core/tests/risk.cjs'],[node,'core/tests/flags.cjs'],[node,'core/tests/patrol.cjs'],[node,'core/tests/names.cjs'],[node,'core/tests/run.cjs'],[node,'core/tests/identifiers.cjs'],[node,'core/tests/known.cjs'],[node,'qa/test.cjs']]
only=[a for a in sys.argv[1:] if not a.startswith('--')]
if '--ai' in sys.argv: jobs.append([py,'qa/app_browser.py','--ai'])
if only: jobs=[j for j in jobs if any(o in ' '.join(j[1:]) for o in only)]
def run(cmd):
    t=time.time();r=sp.run(cmd,cwd=root,capture_output=True,text=True,encoding='utf8',errors='replace',env={**os.environ,'PYTHONIOENCODING':'utf8'});return cmd,r,time.time()-t
def room():
    """Free memory in GB. Running out of it makes the test browsers crash, which looks like a failure."""
    try:
        class M(ctypes.Structure): _fields_=[('size',ctypes.c_ulong),('load',ctypes.c_ulong)]+[(n,ctypes.c_ulonglong) for n in ('total','free','pagetotal','pagefree','v','vfree','ext')]
        m=M();m.size=ctypes.sizeof(M);ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m));return min(m.free,m.pagefree)/2**30
    except (AttributeError,OSError): return 2.5
def on_battery():
    """On battery this laptop slows down so much that five test browsers at once run into their time limits."""
    try:
        class P(ctypes.Structure): _fields_=[(n,ctypes.c_ubyte) for n in ('plugged','flag','percent','saver')]+[('left',ctypes.c_ulong),('full',ctypes.c_ulong)]
        p=P();return bool(ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(p))) and p.plugged==0
    except AttributeError: return False
def need(cmd):
    """Half as much again as the most each kind of group was measured to use: 0.27 GB for server tests, 0.42 GB for screen tests."""
    return .15 if cmd[0]==node else .65 if 'browser' in cmd[1] or 'story' in cmd[1] else .42
left,at_once,turn=[room()*.85],[0],threading.Condition();asked=[int(a[10:]) for a in sys.argv if a.startswith('--at-once=')];most=max(1,asked[0]) if asked else min(3 if on_battery() else 5,max(2,(os.cpu_count() or 4)-3))
def wait_then_run(cmd):
    with turn: turn.wait_for(lambda:not at_once[0] or at_once[0]<most and left[0]>=need(cmd));at_once[0]+=1;left[0]-=need(cmd)
    try: return run(cmd)
    finally:
        with turn: at_once[0]-=1;left[0]+=need(cmd);turn.notify_all()
print(f'{room():.1f} GB of memory is free, so up to {most} groups run together'+(', fewer because the laptop is on battery' if on_battery() else ''),flush=True)
bad=0;again=[];t=time.time()
with ThreadPoolExecutor(most) as x:
    for done in as_completed([x.submit(wait_then_run,j) for j in jobs]):
        cmd,r,s=done.result();name=' '.join(cmd[1:]);print(('ok   ' if not r.returncode else 'FAIL ')+f'{name:52}{s:5.0f} s',flush=True)
        if r.returncode: again.append(cmd);print((r.stdout[-1500:]+'\n'+r.stderr[-1500:]).strip(),flush=True)
# A slow moment with five browsers open can look like a fault. Each group that failed gets one more try with nothing else running, and the list says so.
for cmd in again:
    _,r,s=run(cmd);bad+=r.returncode!=0;print(('ok   ' if not r.returncode else 'FAIL ')+f'{" ".join(cmd[1:]):52}{s:5.0f} s, second try, alone',flush=True)
    if r.returncode: print((r.stdout[-1500:]+'\n'+r.stderr[-1500:]).strip(),flush=True)
print(f'{len(jobs)-bad} of {len(jobs)} groups passed'+(f', {len(again)-bad} of them on a second try alone' if len(again)>bad else '')+f' in {time.time()-t:.0f} s');sys.exit(bool(bad))
