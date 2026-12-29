"""Build a solid sky part from the browser's separate, flat-shaded quads."""
import bpy, bmesh, numpy as np

def sky_surface(layer,material):
    v=np.asarray(layer['points']).reshape(-1,3)
    # Preserve one vertex per lattice location and a separate colour per face.
    grid, ids=np.unique(v.round(4),axis=0,return_inverse=True)
    center=(grid.max(0)+grid.min(0))*.005
    mesh=bpy.data.meshes.new(layer['name'])
    mesh.from_pydata((grid*.01-center).tolist(),[],ids.reshape(-1,4).tolist())
    mesh.update()
    assert not mesh.validate(), layer['name']
    bm=bmesh.new()
    try:
        bm.from_mesh(mesh)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges),layer['name']
        assert all(v.is_manifold for v in bm.verts),layer['name']
        assert bm.calc_volume(signed=True)>0,layer['name']
    finally:
        bm.free()
    colors=np.ones((len(v),4),np.float32)
    colors[:,:3]=np.asarray(layer['colors']).reshape(-1,3)
    attr=mesh.color_attributes.new('Color','FLOAT_COLOR','CORNER')
    attr.data.foreach_set('color',colors.ravel())
    mesh.color_attributes.active_color=attr
    mesh.materials.append(material)
    return mesh,center
