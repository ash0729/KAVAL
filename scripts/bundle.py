"""Builds KAVAL-Demo.html: one file with every style, script and recorded picture inside it."""
from pathlib import Path
import re
base=Path(__file__).resolve().parents[1]
def script(m):
    js=(base/'ui'/m[1]).read_text(encoding='utf8')
    assert '</script' not in js.lower(),m[1]
    return '<script>'+js+'</script>'
def style(m):
    css=(base/'ui'/m[1]).read_text(encoding='utf8')
    assert '</style' not in css.lower() and 'url(' not in css.lower(),m[1]
    return '<style>'+css+'</style>'
html=(base/'ui/index.html').read_text(encoding='utf8')
# The screen scripts share one page. The same function name in two files would quietly replace the first one, and the same const would stop the whole file.
seen={}
for f in re.findall(r'<script src="([^".][^"]*)">',html):
    for n in re.findall(r'^(?:(?:async )?function|const|let) (\w+)',(base/'ui'/f).read_text(encoding='utf8'),re.M): assert seen.setdefault(n,f)==f,f'{n} is defined in both {seen[n]} and {f}'
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',style,re.sub(r'<script src="([^"]+)"></script>',script,html))
assert ' src="' not in re.sub(r'<script>.*?</script>','',html,flags=re.S)
(base/'KAVAL-Demo.html').write_text(html,encoding='utf8',newline='\n')
print('built KAVAL-Demo.html',round(len(html.encode())/1024),'KB')
