"""Exit code 0 when everything KAVAL needs is installed. 1 = packages missing, 2 = test browser missing."""
import sys
try:
    import docx,fastapi,multipart,openpyxl,PIL,segno,uvicorn
    from playwright.sync_api import sync_playwright
except ImportError as x: print('Missing:',x.name);sys.exit(1)
from pathlib import Path
with sync_playwright() as p:
    folder=Path(p.chromium.executable_path).parents[1];number=folder.name.split('-')[-1]
    if not any((folder.parent/n).exists() for n in ('chromium-'+number,'chromium_headless_shell-'+number)): print('Missing: test browser');sys.exit(2)
