"""Prints guide/KAVAL-Guide.html to guide/KAVAL-Guide.pdf. Stops if the guide names a button that is not on any screen."""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];g=root/'guide'
screens=''.join(p.read_text(encoding='utf8') for p in (root/'ui').iterdir() if p.suffix in ('.js','.html'))
files={p.name for p in root.iterdir()};names={n for n in re.findall(r'<b class="k">([^<]*)</b>',(g/'KAVAL-Guide.html').read_text(encoding='utf8'))}
wrong=[n for n in names if n not in screens and n not in files and n not in ('Officer A','DIG B')];assert not wrong,('no such button',wrong)
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.goto((g/'KAVAL-Guide.html').as_uri());missing=pg.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)");assert not missing,missing
    pg.pdf(path=g/'KAVAL-Guide.pdf',prefer_css_page_size=True,print_background=True);b.close()
print('guide PDF',round((g/'KAVAL-Guide.pdf').stat().st_size/1024),'KB')
