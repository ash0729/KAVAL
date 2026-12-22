"""Prints guide/KAVAL-Guide.html to guide/KAVAL-Guide.pdf."""
from pathlib import Path
from playwright.sync_api import sync_playwright
g=Path(__file__).resolve().parents[1]/'guide'
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.goto((g/'KAVAL-Guide.html').as_uri());missing=pg.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)");assert not missing,missing
    pg.pdf(path=g/'KAVAL-Guide.pdf',prefer_css_page_size=True,print_background=True);b.close()
print('guide PDF',round((g/'KAVAL-Guide.pdf').stat().st_size/1024),'KB')
