from pathlib import Path
from xml.etree import ElementTree as ET
import argparse,json,base64,shutil
from typeface import webfont
src=Path(__file__).resolve().parent
site=src.parents[2]/'outputs/tinole-home'
url=lambda b:base64.b64encode(b).decode('ascii')
files={'three':'vendor/build/three.module.min.js','utils':'vendor/examples/jsm/utils/BufferGeometryUtils.js','draco':'vendor/examples/jsm/loaders/DRACOLoader.js','gltf':'vendor/examples/jsm/loaders/GLTFLoader.js','studio':'flight/render.js','dir':'flight/direction.js','orbiter':'flight/orbiter.js'}
imports={'three':'three','../utils/BufferGeometryUtils.js':'utils','three/addons/utils/BufferGeometryUtils.js':'utils','three/addons/loaders/GLTFLoader.js':'gltf','three/addons/loaders/DRACOLoader.js':'draco','./direction.js':'dir','./render.js':'studio'}
js="/*\n"+(src/'dithering.LICENSE').read_text()+'\n'+(src/'crosshair.LICENSE').read_text()+'\n'+(site/'vendor/LICENSE').read_text()+"\n*/\nconst modules={};\nfunction blob(s){return URL.createObjectURL(new Blob([s],{type:'text/javascript'}))}\n"
for key,file in files.items():
 text=((src/'route.js') if key=='dir' else (site/file)).read_text();seg=json.dumps(text,ensure_ascii=False)
 for path,name in imports.items():
  seg=seg.replace("from '"+path+"'", "from '"+'"+modules.'+name+'+"' +"'")
 js+=f'modules.{key}=blob({seg});\n'
# The downloadable preview and the cacheable site share renderer and artwork.
import hashlib
out=site.parent/'tinole-orbit'
out.mkdir(exist_ok=True)
# Import a delivered, self-contained game on release. Home-only builds
# reuse it without adding its scripts or fonts to the flight bundle.
parser=argparse.ArgumentParser()
parser.add_argument('--gridworks',type=Path,help='Path to the standalone Gridworks HTML release')
game=parser.parse_args().gridworks
factory=out/'gridworks/index.html'
if game:
 if '<title>格点工厂 · Gridworks</title>' not in game.read_text(encoding='utf-8'):
  parser.error('Expected a Gridworks HTML release')
 factory.parent.mkdir(exist_ok=True)
 shutil.copyfile(game,factory)
# A local copy of the game's assets/mark.svg keeps the preview independent.
# verification/gridworks.cjs compares it with both embedded game icons.
mark=(src.parents[2]/'assets/gridworks-mark.svg').read_text().strip()
js+='const gridworksMark='+json.dumps(mark.replace('<svg ', '<svg aria-hidden="true" ',1))+';\n'

# Single homepage accent. Use var(--accent) in CSS, read --accent in JS,
# and derive embedded SVG and shader colors from this same value.
accent='#EC7235'
# Recolor only the embedded copies. The signature and domain keep their ink.
ET.register_namespace('', 'http://www.w3.org/2000/svg')
page=(src/'outline.html').read_text().replace('%ACCENT%',accent).replace('%ENTRY_CHART%',(src/'entry-chart.js').read_text())
# Embed the subset so that even the first progress label needs no font request.
page=page.replace('%SONG%', 'data:font/woff2;base64,'+url(webfont()))
page=page.replace('%ATLAS_STYLE%',(src/'atlas.css').read_text())
for tag,variant in [('LOGO','dark'),('DARK','light')]:
 logo=ET.parse(site/f'assets/tinole-orbit-{variant}.svg').getroot()
 shadow,edge,_=logo.findall('{*}use')
 dot_shadow,dot=logo.findall('{*}path')
 for layer in [shadow,edge,dot_shadow,dot]:layer.set('fill',accent)
 for layer in [shadow,dot_shadow]:layer.set('fill-opacity','.45')
 page=page.replace('%'+tag+'%','data:image/svg+xml;base64,'+url(ET.tostring(logo,encoding='utf-8')))
page=page.replace('%ICON%','data:image/svg+xml;base64,'+url((site/'assets/favicon.svg').read_bytes()))
shaders=(src/'ink.glsl').read_text().replace('// SKY',(src/'sky.glsl').read_text().replace('// DEPARTURE',(src/'departure.glsl').read_text()))
shaders=shaders.replace('%ACCENT_RGB%',','.join(f'{n}.' for n in bytes.fromhex(accent[1:])))
for name,file in [('voyagerData','voyager.bin'),('rockData','rocks.bin'),('ringData','ring.bin'),('basaltImage','basalt.webp')]:
 data=url((src/file).read_bytes())
 if file.endswith('.webp'):data='data:image/webp;base64,'+data
 js+=f"const {name}='{data}';\n"
# Render-blocking on the game site: the first paint already has the complete lake.
# The inline home preview shares that exact plate without a second request.
arrival=(src/'lake.css').read_text()
for name in ('lake','lake-moon','lake-sky'):
 arrival=arrival.replace('%'+name.upper()+'%','data:image/webp;base64,'+url((src/(name+'.webp')).read_bytes()))
# The game owns its copy of the arrival screen. A homepage build must leave
# the game checkout untouched, including any work in progress.
pixel=site.parent/'tinole.site'
if not (pixel/'index.html').is_file():
 print('Homepage only. To include Star Lake, run git submodule update --init outputs/tinole.site')
# Keep both games outside the flight bundle. Publish only static game files.
pixel_files=[]
for mask in ['index.html','*.js','style.css','assets/*.svg','assets/*.png','assets/arrival.css']:
 for source in sorted(pixel.glob(mask)):
  assert source.is_file() and not source.is_symlink() and not source.name.startswith('.')
  target=out/'pixel'/source.relative_to(pixel)
  target.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(source,target)
  pixel_files.append(target.relative_to(out).as_posix())
(out/'pixel-files.txt').write_text(''.join(name+'\n' for name in pixel_files))
# The destination keeps its own typography after leaving the homepage.
home_arrival=arrival.replace("font: 500 ", "font: 400 ").replace("system-ui, 'PingFang SC', sans-serif", "var(--type)")
js+='const arrivalCSS='+json.dumps(home_arrival)+';\n'
js+="const stormImage='data:image/webp;base64,"+url((src/'jovian.webp').read_bytes())+"';\n"
screen_dots=(src/'dots.glsl').read_text()
shaders=shaders.replace('// SCREEN_DOTS',screen_dots)
js+='const screenDots='+json.dumps(screen_dots)+';\n'
selection=(src/'selection.glsl').read_text()
for variable,source in [('shader',shaders),('lensShader',(src/'lens.glsl').read_text()),('effects',(src.parent/'glitch-study/effects.glsl').read_text())]:
 js+='const '+variable+'='+json.dumps(selection+source)+';\n'
js+='\n'.join((src/f).read_text() for f in ['materials.js','starlake.js','gridworks.js','cargo.js','cargo-effects.js','transit.js','belt.js','voyager.js','portal.js','credits.js','atlas.js','main.js'])
# Start the same four signals even if both the model and the runtime are stalled.
sequence=(src/'cargo-effects.js').read_text().split('function cargoEffects(')[0]
entry=selection+(src/'lens.glsl').read_text()+(src.parent/'glitch-study/effects.glsl').read_text()
inline='markSignal=(()=>{\n'+sequence+'\nconst effects='+json.dumps(entry)+';\n'+(src/'signals/entry.js').read_text()+'\nreturn entrySignal();})();'
page=page.replace('%ENTRY_SIGNAL%',inline)
# One cursor for the loading chart, the flight and the inspiration atlas.
page=page.replace('%MAGNET%',(src/'magnet.js').read_text())
optics='\n'.join((src/f).read_text() for f in ['interaction.js','square.js','signals/optics.js'])
page=page.replace('%ENTRY_OPTICS%','/*\n'+(src/'crosshair.LICENSE').read_text()+'\n*/\n'+optics)
assets={'orbiterURL':site/'assets/3d/orbiter-r2.bin','moonImage':site/'assets/lunar.webp','spiralImage':src/'spiral.webp'}
manifest=[]
def publish(name,data):
 digest=hashlib.sha256(data).hexdigest()[:12]
 target=out/f'{name.stem}.{digest}{name.suffix}'
 target.write_bytes(data)
 manifest.append(target.name)
 return '/orbit/'+target.name
for web in [False,True]:
 config=''
 loader=f"const orbiterSize={assets['orbiterURL'].stat().st_size};\n"
 preload=''
 for const,asset in assets.items():
  data=asset.read_bytes()
  kind='application/octet-stream' if asset.suffix=='.bin' else 'image/webp'
  path=publish(asset,data) if web else f'data:{kind};base64,'+url(data)
  declaration=f'const {const}={json.dumps(path)};\n'
  if const=='orbiterURL':loader+=declaration
  else:config+=declaration
  role='fetch' if const=='orbiterURL' else 'image'
  preload+=f'<link rel="preload" as="{role}" crossorigin="anonymous" href="{path}">\n'
 document=page.replace('%LAUNCH%',loader+(src/'load.js').read_text())
 program=config+js
 if web:
  bundle=publish(Path('flight.js'),program.replace('// QA_HOOK','').encode())
  html=document.replace('<style>',preload+'<style>',1).replace('<script type="module">\n%PROGRAM%\n',f'<script type="module" src="{bundle}" onerror="unavailable()">')
  dest=out/'index.html'
 else:
  html=document.replace('%PROGRAM%',program.replace('</script','<\\/script'))
  html=html.replace('<script type="module">', '''<script>
if(location.protocol==='file:'){
 for(const world of document.querySelectorAll('#bay [data-href^="/"]')){
  world.dataset.href='tinole-orbit'+world.dataset.href+'index.html';
 }
}
</script><script type="module">''',1)
  dest=site.parent/'tinole-render-study.html'
 dest.write_text(html)
 print(dest,dest.stat().st_size)
(out/'files.txt').write_text('\n'.join(manifest)+'\n')
import subprocess,sys
subprocess.run([sys.executable,src/'signals/build.py'],check=True)
