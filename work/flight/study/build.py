from pathlib import Path
from xml.etree import ElementTree as ET
import json,base64
src=Path(__file__).resolve().parent
site=src.parents[2]/'outputs/tinole-home'
url=lambda b:base64.b64encode(b).decode('ascii')
files={'three':'vendor/build/three.module.min.js','utils':'vendor/examples/jsm/utils/BufferGeometryUtils.js','draco':'vendor/examples/jsm/loaders/DRACOLoader.js','gltf':'vendor/examples/jsm/loaders/GLTFLoader.js','studio':'flight/render.js','dir':'flight/direction.js','orbiter':'flight/orbiter.js'}
imports={'three':'three','../utils/BufferGeometryUtils.js':'utils','three/addons/utils/BufferGeometryUtils.js':'utils','three/addons/loaders/GLTFLoader.js':'gltf','three/addons/loaders/DRACOLoader.js':'draco','./direction.js':'dir','./render.js':'studio'}
js="/*\n"+(src/'dithering.LICENSE').read_text()+'\n'+(site/'vendor/LICENSE').read_text()+"\n*/\nconst modules={};\nfunction blob(s){return URL.createObjectURL(new Blob([s],{type:'text/javascript'}))}\n"
for key,file in files.items():
 text=((src/'route.js') if key=='dir' else (site/file)).read_text();seg=json.dumps(text,ensure_ascii=False)
 for path,name in imports.items():
  seg=seg.replace("from '"+path+"'", "from '"+'"+modules.'+name+'+"' +"'")
 js+=f'modules.{key}=blob({seg});\n'
# The downloadable preview and the cacheable site share renderer and artwork.
import hashlib
out=site.parent/'tinole-orbit'
out.mkdir(exist_ok=True)
# Single homepage accent. Use var(--accent) in CSS, read --accent in JS,
# and derive embedded SVG and shader colors from this same value.
accent='#E96020'
# Recolor only the embedded copies. The signature and domain keep their ink.
ET.register_namespace('', 'http://www.w3.org/2000/svg')
page=(src/'outline.html').read_text().replace('%ACCENT%',accent).replace('%ENTRY_CHART%',(src/'entry-chart.js').read_text())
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
(site.parent/'tinole.site/assets/arrival.css').write_text(arrival)
js+='const arrivalCSS='+json.dumps(arrival)+';\n'
js+="const stormImage='data:image/webp;base64,"+url((src/'jovian.webp').read_bytes())+"';\n"
screen_dots=(src/'dots.glsl').read_text()
shaders=shaders.replace('// SCREEN_DOTS',screen_dots)
js+='const screenDots='+json.dumps(screen_dots)+';\n'
js+='const shader='+json.dumps(shaders)+';\nconst lensShader='+json.dumps((src/'lens.glsl').read_text())+';\n'
js+='const effects='+json.dumps((src.parent/'glitch-study/effects.glsl').read_text())+';\n'
js+='\n'.join((src/f).read_text() for f in ['materials.js','starlake.js','cargo.js','interaction.js','square.js','cargo-effects.js','transit.js','belt.js','voyager.js','portal.js','main.js'])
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
  dest=site.parent/'tinole-render-study.html'
 dest.write_text(html)
 print(dest,dest.stat().st_size)
(out/'files.txt').write_text('\n'.join(manifest)+'\n')
