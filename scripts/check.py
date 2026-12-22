"""Run inside the integration tree after merging. Rebuilds generated HTML."""
import subprocess as sp,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
for cmd in ([sys.executable,'scripts/bundle.py'],['node','qa/test.cjs'],['node','qa/flow.cjs']):
    sp.run(cmd,cwd=root,check=True)
if '--browser' in sys.argv:sp.run([sys.executable,'qa/browser.py'],cwd=root,check=True)
