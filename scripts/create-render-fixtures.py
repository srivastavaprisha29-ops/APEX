import bpy,sys
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add()
body=bpy.context.object
body.scale=(.7,1.5,.3)
mat=bpy.data.materials.new('Synthetic red');mat.use_nodes=True
mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.8,.02,.03,1)
body.data.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=str(out/'original.glb'),export_format='GLB')
bpy.ops.export_scene.gltf(filepath=str(out/'identical.glb'),export_format='GLB')
body.scale.x*=.4
bpy.ops.export_scene.gltf(filepath=str(out/'degraded.glb'),export_format='GLB')
