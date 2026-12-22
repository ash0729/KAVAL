"""Takes the pictures used in the guide. Run: python scripts/shots.py"""
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from playwright.sync_api import sync_playwright
from qa.client import App
out=root/'guide';out.mkdir(exist_ok=True)
with App() as app,sync_playwright() as p:
    b=p.chromium.launch();cx=b.new_context(viewport={'width':1280,'height':760},device_scale_factor=1,reduced_motion='reduce');pg=cx.new_page();pg.set_default_timeout(15000)
    shot=lambda n:(pg.wait_for_timeout(250),pg.screenshot(path=out/(n+'.png')));view=lambda n:(pg.click(f'#rail a[href="#{n}"]'),pg.wait_for_selector(f'#view-{n}:not([hidden])'))
    pg.goto(app.url);pg.wait_for_selector('.hero');shot('1-today');pg.click('#openSets');shot('2-open');pg.keyboard.press('Escape')
    view('groups');pg.hover('.graph .hub >> nth=0');shot('3-groups');view('complaints');pg.select_option('#filter','site');pg.click('#review');pg.wait_for_selector('#notice');shot('4-complaint')
    pg.click('[data-visit]');pg.wait_for_selector('#verdict');pg.evaluate("document.querySelector('#verdict').scrollIntoView()");shot('5-lab');pg.evaluate("document.querySelector('#whisper').scrollIntoView({block:'center'})");shot('5b-hidden')
    view('check');shot('6-check');view('notices');pg.click('#example');pg.wait_for_selector('#makeDraft:not([disabled])');shot('7-notice');pg.click('#makeDraft');pg.wait_for_selector('#ticket');pg.evaluate("document.querySelector('#views').scrollTop=0");shot('7b-ticket')
    with pg.expect_download() as d: pg.click('#docx')
    if len(sys.argv)>1: d.value.save_as(sys.argv[1])
    view('proof');shot('8-proof');pg.click('#startTour');pg.wait_for_selector('.spot');shot('9-tour')
    b.close()
print('saved',len(list(out.glob('*.png'))),'pictures')
