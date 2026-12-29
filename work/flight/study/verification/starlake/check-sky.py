from pathlib import Path
import bpy,json,numpy as np,math
from mathutils import Vector
assert bpy.app.background
here=Path(__file__).resolve().parent
sc=bpy.context.scene
parts=json.loads((here/'sculpt.json').read_text())
assert len(sc.objects)==55 and len(bpy.data.actions)==41
assert set(p['name'] for p in parts)==set(o.name for o in sc.objects if o.type=='MESH')
tracks=[]
for layer in parts:
    ob=sc.objects[layer['name']]
    if 'frames' in layer:
        v=np.array(layer['points']).reshape(-1,3)*.01
        center=(v.min(0)+v.max(0))*.5
        tracks.append((ob,center,np.array(layer['frames']),np.linalg.norm(v-center,axis=1).max()))
moon=sc.objects['满月']
rad=max(v.co.length for v in moon.data.vertices)
minimum=1e3;error=0
for f in range(142):
    sc.frame_set(f+1)
    for ob,center,keys,r in tracks:
        xyz,s=keys[f,:3],keys[f,3]
        error=max(error,np.max(np.abs(np.array(ob.location)-(xyz*.01+s*center))),np.max(np.abs(np.array(ob.scale)-s)))
        if ob.name.startswith('流星 ') and s>.001:
            minimum=min(minimum,(ob.location-moon.location).length-r*s-rad)
    if f in (0,92,141):
        assert sc.objects['眼睛'].data.shape_keys.key_blocks['眨眼'].value==int(f==92)
assert minimum>0 and error<1e-5,(minimum,error)
sc.frame_set(1)
cam=sc.camera;sc.render.image_settings.file_format='PNG'
sc.world.color=(.005,.0045,.019)
sc.render.resolution_percentage=100
sc.cycles.samples=5
sc.render.filepath=str(here/'blender.png');bpy.ops.render.render(write_still=True)
cam.data.type='ORTHO'
def snap(name,focus,az,el,scale,width=1000,height=650):
    sc.render.resolution_x=width;sc.render.resolution_y=height
    az,el=math.radians(az),math.radians(el)
    cam.location=Vector(focus)+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*4
    cam.rotation_euler=(Vector(focus)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=scale
    sc.render.filepath=str(here/(name+'.png'));bpy.ops.render.render(write_still=True)
snap('sky-angle',(-.035,.19,.78),32,23,1.04)
snap('sky-profile',(-.12,.20,.79),-77,15,.77,900,820)
for ob in sc.objects:
    if ob.type=='MESH':ob.hide_render=ob.name not in ('满月','繁星') and not ob.name.startswith('流星 ')
snap('sky-cutaway',(0,.235,.80),-22,25,1.29,1280,650)
snap('sky-cutaway-side',(0,.235,.80),-87,25,.82,900,720)
result={'motionFrames':142,'maxTrackError':float(error),'minSeparation':float(minimum),'tracks':len(tracks),'materials':[m.name for m in bpy.data.materials]}
