"""Build offline studies and the separate 404 document for the homepage."""
import hashlib
from pathlib import Path
from base64 import b64encode
import json, re

here = Path(__file__).resolve().parent
study = here.parent
out = study.parents[2] / 'outputs'
site = out / 'tinole-home'
text = lambda path: path.read_text(encoding='utf-8')
data = lambda path: b64encode(path.read_bytes()).decode('ascii')

# Use the existing, recolored lockup, including the domain and its shadow.
home = text(out / 'tinole-render-study.html')
accent = re.search(r'--accent:(#[0-9A-Fa-f]{6});', home)[1]
logo = re.search(r'<img alt="Tinole" src="(data:image/svg\+xml;base64,[^"]+)"', home)[1]
icon = 'data:image/svg+xml;base64,' + data(site / 'assets/favicon.svg')

def before(file, marker):
    body, separator, _ = text(study / file).partition(marker)
    assert separator, file
    return body

common = '\n'.join([
    '/*\n' + text(site / 'vendor/LICENSE') + '\n*/',
    'const three="data:text/javascript;base64,' + data(site / 'vendor/build/three.module.min.js') + '";',
    'const voyagerData="' + data(study / 'voyager.bin') + '";',
    'const effects=' + json.dumps(text(study / 'selection.glsl') + text(study.parent / 'glitch-study/effects.glsl')) + ';',
    before('entry-chart.js','const orbitChart=entryChart()'),
    before('voyager.js','function voyagerFlight('),
    before('cargo-effects.js','function cargoEffects('),
    text(here / 'pass.js'),
    text(here / 'radio.js')
])

for lost, dest in [(False,'tinole-signal-preview.html'),(True,'404.html')]:
    page = text(here / ('lost.html' if lost else 'preview.html'))
    code = common
    if lost:
        code += '\n' + text(study / 'magnet.js') + '\nmagneticLinks(document.body);\n'
        code += '\nconst moonSrc="data:image/webp;base64,' + data(site / 'assets/lunar.webp') + '";\n'
        code += text(here / 'fracture.js')
    code += '\n' + text(here / 'scene.js')
    page = page.replace('%LOGO%',logo).replace('%ICON%',icon).replace('%ACCENT%',accent)
    if lost:
        # A missing URL should not transfer the full GL bundle to every bot.
        release = out / 'tinole-orbit'
        bundle = 'lost.' + hashlib.sha256(code.encode()).hexdigest()[:12] + '.js'
        web = page.replace('<script type="module">\n%CODE%\n</script>',
                           f'<script type="module" src="/orbit/{bundle}"></script>')
        assert '%CODE%' not in web and bundle in web
        (release / bundle).write_text(code, encoding='utf-8')
        (release / '404.html').write_text(web, encoding='utf-8')
    page = page.replace('%CODE%',code.replace('</script',r'<\/script'))
    (out / dest).write_text(page, encoding='utf-8')
    print(dest, len(page.encode()))
