"""Prepare the second stop. Source credits and original links in outline.html
and work/orbit-background-assets/SOURCES.md. Only cropped/packed data ships.
"""
from pathlib import Path
from io import BytesIO
import json,struct
import numpy as np
from PIL import Image,ImageFilter
root=Path(__file__).resolve().parent
assets=root.parents[1]/'orbit-background-assets'
# The storm is at (1444,2052). Wrap longitudes across the left meridian and
# sample the visible latitudes at native resolution before the monochrome pass.
im=Image.open(assets/'jupiter-heic1914b.jpg')
assert im.size==(7200,3196)
field=Image.new('RGB',(4096,2560))
field.paste(im.crop((6596,400,7200,2960)));field.paste(im.crop((0,400,3492,2960)),(604,0))
light=field.convert('L',(.26,.40,.34,0))
base=np.asarray(light,dtype='f')/255
def detail(sigma):return base-np.asarray(light.filter(ImageFilter.GaussianBlur(sigma)),dtype='f')/255
surface=.55+1.45*(base-.65)+.56*detail(14)+1.02*detail(2.1)
Image.fromarray(np.uint8(np.clip(surface,.02,.98)*255)).resize((2880,1800),Image.Resampling.LANCZOS).save(root/'jovian.webp',quality=79,method=6)
# Central radial profile of Cassini PIA11142. Preserve the Cassini Division.
ring=Image.open(assets/'saturn-rings-PIA11142.jpg').convert('L')
profile=ring.crop((1040,660,11660,780)).resize((1024,1),Image.Resampling.LANCZOS)
(root/'ring.bin').write_bytes(profile.tobytes())
# Quantise native triangles, original UVs and baked normals instead of shipping
# three complete PBR sets. Each aligned mesh record has 16-bit indices.
rockAtlas=Image.new('L',(3*384,384))
with open(root/'rocks.bin','wb') as out:
 for index,file in enumerate(sorted(assets.glob('moon_rock_0[234].glb'))):
  raw=file.read_bytes();n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);data=memoryview(raw)[28+n:]
  def view(k):
   v=doc['bufferViews'][k];a=v.get('byteOffset',0);return data[a:a+v['byteLength']]
  def read(k,kind,dim):
   a=doc['accessors'][k];return np.frombuffer(view(a['bufferView']),kind,a['count']*dim,offset=a.get('byteOffset',0)).reshape(-1,dim)
  prim=doc['meshes'][0]['primitives'][0];attrs=prim['attributes']
  pos=read(attrs['POSITION'],'<f4',3);nor=read(attrs['NORMAL'],'<f4',3);uv=read(attrs['TEXCOORD_0'],'<f4',2);faces=read(prim['indices'],'<u2',1)
  assert faces.max()<len(pos) and len(pos)==len(nor)==len(uv) and uv.min()>-.01 and uv.max()<1.01
  pos=pos-(pos.min(axis=0)+pos.max(axis=0))*.5;pos/=np.linalg.norm(pos,axis=1).max()
  out.write(struct.pack('<HH',len(pos),len(faces)))
  out.write(np.round(pos*32767).astype('<i2').tobytes());out.write(np.round(uv.clip(0,1)*65535).astype('<u2').tobytes());out.write(faces.tobytes())
  out.write(np.round(nor*127).astype('i1').tobytes());out.write(bytes(out.tell()%2))
  def channel(field):
   k=doc['materials'][0]['pbrMetallicRoughness'][field]['index'];source=doc['textures'][k]['source'];return Image.open(BytesIO(view(doc['images'][source]['bufferView'])))
  diffuse=channel('baseColorTexture').convert('L');luma=np.asarray(diffuse,dtype='f');lo,hi=np.percentile(luma,[4,97]);luma=(luma-lo)/max(1,hi-lo)
  stone=Image.fromarray(np.uint8(np.clip(luma,0,1)*255)).resize((384,384),Image.Resampling.LANCZOS)
  rockAtlas.paste(stone,(384*index,0))
  print(file.stem,len(pos),len(faces)//3,lo,hi)
rockAtlas.save(root/'basalt.webp',quality=81,method=6)
