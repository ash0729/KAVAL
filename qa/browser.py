from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil,json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch()
 for file in ('KAVAL-Demo.html','ui/index.html'):
  page=b.new_page(viewport={'width':1366,'height':850})
  errors=[]
  page.on('pageerror',lambda exc: errors.append(str(exc)))
  page.goto((root/file).as_uri()+'#complaints')
  page.set_default_timeout(4000)
  def reset():
   page.click('#openSets'); page.click('#reset')
  reset()
  assert page.locator('.row').count()==6
  page.fill('#search','Salem')
  assert 'excluded' in page.inner_text('#detail')
  assert page.is_disabled('#export')
  page.click('#review')
  with page.expect_download() as d: page.click('#export')
  assert json.loads(d.value.path().read_text(encoding='utf8'))['record']['id']=='TN-043'
  reset()
  page.select_option('#filter',label='High')
  assert page.locator('.row').count()==2
  page.set_input_files('#file',root/'qa/cases.csv')
  page.wait_for_function("document.querySelectorAll('.row').length===6")
  page.set_input_files('#file',{'name':'bad.csv','mimeType':'text/csv','buffer':b'bad'})
  page.wait_for_function("document.querySelector('#msg').textContent.length>0")
  reset()
  for w in [1366,390]:
   page.set_viewport_size({'width':w,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors, errors
  print('PASS',file)
 b.close()
