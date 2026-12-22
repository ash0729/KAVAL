from pathlib import Path
import re
base=Path(__file__).resolve().parents[1]
def inline(m):
    js=(base/'ui'/m[1]).read_text(encoding='utf8')
    assert '</script' not in js.lower()
    return '<script>'+js+'</script>'
html=re.sub(r'<script src="([^"]+)"></script>', inline,(base/'ui/index.html').read_text(encoding='utf8'))
(base/'KAVAL-Demo.html').write_text(html,encoding='utf8')
