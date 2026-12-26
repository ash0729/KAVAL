"""Runs core/*.js through Node, so the app and the offline file share one set of rules."""
import json,shutil,subprocess
from pathlib import Path
CORE=Path(__file__).resolve().parents[1]
def _node():
    try:
        import playwright
        for name in ('node.exe','node'):
            path=Path(playwright.__file__).parent/'driver'/name
            if path.exists(): return str(path)
    except ImportError: pass
    found=shutil.which('node')
    if not found: raise RuntimeError('Node was not found. Run Start-KAVAL again to finish setup.')
    return found
NODE=None
def call(fn,*args):
    global NODE
    NODE=NODE or _node()
    p=subprocess.run([NODE,str(CORE/'run.cjs')],input=json.dumps({'fn':fn,'args':args}).encode(),capture_output=True,timeout=60,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    out=json.loads(p.stdout or b'{"error":"The rules did not answer."}')
    if 'error' in out: raise ValueError(out['error'])
    return out['ok']
_kept={}
def _once(fn):
    """For lists that never change while KAVAL runs."""
    if fn not in _kept: _kept[fn]=call(fn)
    return _kept[fn]
def sources(): return _once('sourceKinds')
def listed(): return _once('listed')
def shared_hosts(): return _once('sharedHosts')
def patrol_kinds(): return _once('patrolKinds')
