"""The loading plate uses scene.js's sky, moon and shoreline coordinate spaces."""
from pathlib import Path
from PIL import Image
root=Path(__file__).parent
assets=root.parents[2]/'outputs/tinole.site/assets'
def layer(name):return Image.open(assets/(name+'0.png')).convert('RGBA')
def bake(im,name):im.save(root/(name+'.webp'),lossless=True,method=6)
# Smooth sky gradients compress separately from the sharp terrain silhouettes.
layer('sky').convert('RGB').save(root/'lake-sky.webp',quality=98,method=6)
bake(layer('moon'),'lake-moon')
land=Image.new('RGBA',(640,360))
cloud=layer('clouds')
for a,b,y in [(0,152,72),(152,264,112),(264,352,56)]:
 strip=cloud.crop((0,a,640,b))
 strip.putalpha(strip.getchannel('A').point(lambda alpha: alpha*.68))
 land.alpha_composite(strip,(0,y))
for key in ('ridge','land','trees','front','grass'):land.alpha_composite(layer(key))
bake(land,'lake')
