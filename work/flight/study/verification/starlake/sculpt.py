# Run only in a factory-startup background Blender process.
import bpy, json, math, numpy as np, runpy
from mathutils import Vector
from pathlib import Path
assert bpy.app.background
here=Path(__file__).resolve().parent
out=here.parents[4]/'outputs'
assert out.is_dir()
parts=json.loads((here/'sculpt.json').read_text())
sky_surface=runpy.run_path(str(here/'surface.py'))['sky_surface']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.name='星落湖畔 · Tinole';sc.render.fps=30;sc.frame_start=1;sc.frame_end=141
sc.view_settings.view_transform='Standard'
sc.render.engine='CYCLES';sc.cycles.samples=3;sc.cycles.use_denoising=False;sc.cycles.max_bounces=0
sc.render.resolution_x=sc.render.resolution_y=1080;sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('夜色');sc.world.color=(.005,.005,.021)
mat=bpy.data.materials.new('湖畔像素色');mat.use_nodes=True
nt=mat.node_tree;nt.nodes.clear()
color=nt.nodes.new('ShaderNodeVertexColor');color.layer_name='Color';color.location=(-360,0)
em=nt.nodes.new('ShaderNodeEmission');em.location=(-90,0)
output=nt.nodes.new('ShaderNodeOutputMaterial');output.location=(180,0)
nt.links.new(color.outputs[0],em.inputs[0]);nt.links.new(em.outputs[0],output.inputs[0]);
groups={};count=0
for layer in parts:
    name=layer['name'];group=layer['group']
    if group not in groups:
        groups[group]=bpy.data.collections.new(group);sc.collection.children.link(groups[group])
    v=np.array(layer['points'],dtype=np.float64).reshape(-1,3)*.01
    center=(v.max(0)+v.min(0))*.5
    faces=np.arange(len(v)).reshape(-1,4);count+=len(faces)*2
    if name in ('满月','繁星') or group=='流星':
        mesh,center=sky_surface(layer,mat)
    else:
        mesh=bpy.data.meshes.new(name);mesh.from_pydata((v-center).tolist(),[],faces.tolist());mesh.update()
        colors=np.ones((len(v),4),np.float32);colors[:,:3]=np.array(layer['colors']).reshape(-1,3)
        ca=mesh.color_attributes.new('Color','FLOAT_COLOR','POINT');ca.data.foreach_set('color',colors.ravel())
        mesh.materials.append(mat)
    ob=bpy.data.objects.new(name,mesh);groups[group].objects.link(ob);ob.location=center
    if 'closed' in layer:
        ob.shape_key_add(name='睁眼');key=ob.shape_key_add(name='眨眼')
        closed=(np.array(layer['closed']).reshape(-1,3)*.01-center).astype(np.float32)
        key.data.foreach_set('co',closed.ravel())
        for fr,value in [(1,0),(89,0),(93,1),(97,0),(142,0)]:
            key.value=value;key.keyframe_insert(data_path='value',frame=fr)
    if 'frames' in layer:
        for fr,(x,y,z,s) in enumerate(layer['frames'],1):
            ob.location=center*s+np.array([x,y,z])*.01
            ob.keyframe_insert(data_path='location',frame=fr)
            if layer['kind']=='streak':
                ob.scale=(s,)*3;ob.keyframe_insert(data_path='scale',frame=fr)
sc.frame_set(1)
cam=bpy.data.objects.new('湖畔视角',bpy.data.cameras.new('像素岛'));sc.collection.objects.link(cam);sc.camera=cam
cam.data.lens=77;cam.location=(.89,-3.55,2.3);focus=Vector((.015,0,.49))
cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=84
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D': continue
        sp=area.spaces.active;sp.overlay.show_overlays=False
        sp.shading.type='SOLID';sp.shading.light='FLAT';sp.shading.color_type='VERTEX'
        sp.region_3d.view_rotation=cam.rotation_euler.to_quaternion();sp.region_3d.view_location=focus;sp.region_3d.view_distance=2.35
        sp.region_3d.view_perspective='CAMERA'
sc.render.filepath='//starlake.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tinole-starlake.blend'),compress=True)
sc.render.filepath=str(here/'blender.png');bpy.ops.render.render(write_still=True)
result={'version':bpy.app.version_string,'layers':len(parts),'triangles':count,'collections':list(groups),'bytes':(out/'tinole-starlake.blend').stat().st_size}
