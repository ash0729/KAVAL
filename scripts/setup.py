"""One-time setup in a freshly extracted KAVAL directory."""
from pathlib import Path
import subprocess as sp
root=Path(__file__).resolve().parents[1]
def git(*args,where=root):
    sp.run(['git','-C',str(where),*args],check=True)
paths=[(branch,root.parent/('KAVAL-'+branch)) for branch in ('core','ui','qa')]
if any((x/'.git').exists() for x in [root,*root.parents]) or any(p.exists() for _,p in paths):
    raise SystemExit('Use a fresh extraction outside any Git repo with unused sibling folder names.')
git('init','-b','main')
git('add','--','core','ui','qa','scripts','prompts','README.md','AGENTS.md','.gitignore','KAVAL-Demo.html')
git('-c','user.name=KAVAL Starter','-c','user.email=starter@example.invalid','commit','-m','Freeze offline starter')
git('tag','demo-v0')
for branch,path in paths:
    git('worktree','add','-b','agent/'+branch,str(path),'main')
git('worktree','list')
