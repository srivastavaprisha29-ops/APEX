"""Blender background renderer for aligned original/candidate GLB comparisons."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
source,candidate,out=map(Path,args)
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if not meshes: raise ValueError('No mesh')
    pts=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
    lo=Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    hi=Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    return (lo+hi)/2,max(hi-lo)
center,extent=load(source)
if not math.isfinite(extent) or extent<=0: raise ValueError('Invalid source extent')
def render(path,destination):
    load(path)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.use_denoising=False
    scene.cycles.samples=32
    scene.cycles.use_adaptive_sampling=False
    scene.render.threads_mode='FIXED'
    scene.render.threads=4
    for layer in scene.view_layers:
        layer.cycles.use_denoising=False
    scene.cycles.seed=42
    scene.render.resolution_x=512
    scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    scene.view_settings.view_transform='Standard'
    world=bpy.data.worlds.new('Studio')
    scene.world=world;world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.5,.5,.5,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.5
    for direction in [(1,-2,3),(-2,1,2),(1,2,1)]:
        bpy.ops.object.light_add(type='AREA',location=center+Vector(direction)*extent)
        light=bpy.context.object;light.data.energy=300*extent**2;light.data.shape='DISK';light.data.size=extent
        light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=extent*1.8;cam.data.clip_end=extent*100+100
    destination.mkdir(parents=True,exist_ok=True)
    for name,direction in {'front':(0,-1,0),'rear':(0,1,0),'side':(1,0,0),'top':(0,.0001,1),'perspective':(1,-1,.7)}.items():
        cam.location=center+Vector(direction).normalized()*extent*4
        cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str((destination/(name+'.png')).resolve())
        bpy.ops.render.render(write_still=True)
render(source,out/'original')
render(candidate,out/'candidate')
