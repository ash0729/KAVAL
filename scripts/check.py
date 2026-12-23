"""Rebuilds the single page and runs every check, a few at a time. Add --ai to include the local AI.
Name a file to run only its groups, for example: check.py ui/tests/browser.py"""
import subprocess as sp,sys,time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root));sys.stdout.reconfigure(encoding='utf8',errors='replace')
from core.service.rules import _node
node,py=_node(),sys.executable
sp.run([py,'scripts/bundle.py'],cwd=root,check=True)
# The slowest go first, so nothing long is left running alone at the end.
jobs=[[py,'qa/story.py']]+[[py,'qa/test_desk.py','--part',f'{i}/6'] for i in range(1,7)]+[[py,'qa/app_browser.py','--part',f'{i}/6'] for i in range(1,7)]+[[py,'qa/test_service.py','--part',f'{i}/5'] for i in range(1,6)]
jobs+=[[py,'ui/tests/browser.py',*x,'--part',f'{i}/4'] for x in (['--built'],[]) for i in (4,2,3,1)]
jobs+=[[py,'qa/browser.py'],[node,'core/tests/groups.cjs'],[node,'core/tests/sources.cjs'],[node,'core/tests/run.cjs'],[node,'qa/test.cjs']]
only=[a for a in sys.argv[1:] if not a.startswith('--')]
if '--ai' in sys.argv: jobs.append([py,'qa/app_browser.py','--ai'])
if only: jobs=[j for j in jobs if any(o in ' '.join(j[1:]) for o in only)]
def run(cmd):
    t=time.time();r=sp.run(cmd,cwd=root,capture_output=True,text=True,encoding='utf8',errors='replace',env={**__import__('os').environ,'PYTHONIOENCODING':'utf8'});return cmd,r,time.time()-t
def workers():
    """Each group needs up to about 1.3 GB. Too many at once makes the test browsers crash."""
    try:
        import ctypes
        class M(ctypes.Structure): _fields_=[('size',ctypes.c_ulong),('load',ctypes.c_ulong)]+[(n,ctypes.c_ulonglong) for n in ('total','free','pagetotal','pagefree','v','vfree','ext')]
        m=M();m.size=ctypes.sizeof(M);ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m));return max(2,min(5,int(min(m.free,m.pagefree)/2**30/1.3)))
    except (AttributeError,OSError): return 3
many=workers();print(f'running {many} groups at a time',flush=True)
bad=0;t=time.time()
with ThreadPoolExecutor(many) as x:
    for cmd,r,s in x.map(run,jobs):
        name=' '.join(cmd[1:]);bad+=r.returncode!=0;print(('ok   ' if not r.returncode else 'FAIL ')+f'{name:52}{s:5.0f} s',flush=True)
        if r.returncode: print((r.stdout+r.stderr)[-1800:])
print(f'{len(jobs)-bad} of {len(jobs)} groups passed in {time.time()-t:.0f} s');sys.exit(bool(bad))
