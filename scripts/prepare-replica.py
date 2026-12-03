"""Run with Blender 4.x: blender -b -t 2 --python scripts/prepare-replica.py -- input.glb output.glb ratio."""
import bpy, sys, math
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
if len(args)!=3: raise SystemExit('Expected input.glb output.glb ratio')
source,destination=map(Path,args[:2]);ratio=float(args[2])
if not 0<ratio<=1 or source.resolve()==destination.resolve(): raise ValueError('Invalid ratio or output path')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if not meshes or not any(o.data.uv_layers for o in meshes): raise ValueError('Missing mesh or UV data')
def triangles():
    total=0
    for o in meshes:
        o.data.calc_loop_triangles()
        total+=len(o.data.loop_triangles)
    return total
before=triangles()
for o in meshes:
    if not o.data.uv_layers or ratio==1: continue
    bpy.context.view_layer.objects.active=o
    modifier=o.modifiers.new('Candidate simplification','DECIMATE')
    modifier.ratio=ratio
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    if not o.data.uv_layers or not len(o.data.polygons): raise ValueError('Geometry or UV loss')
destination.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(destination.resolve()),export_format='GLB',export_texcoords=True,export_normals=True,export_materials='EXPORT')
print({'source_triangles':before,'candidate_triangles':triangles(),'bytes':destination.stat().st_size,'ratio':ratio})
