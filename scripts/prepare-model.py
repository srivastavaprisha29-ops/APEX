"""Prepare licensed concept: retain full model as gzip; create a lightweight software-rendering LOD."""
from pathlib import Path
import gzip, trimesh, json, numpy as np
import os
root=Path(__file__).resolve().parents[1]
p=root/'dist/models/car.glb'
import io
source=p.read_bytes() if p.exists() else gzip.decompress((root/'dist/models/car.glb.gz').read_bytes())
scene=trimesh.load(io.BytesIO(source),file_type='glb',force='scene')
total=sum(len(g.faces) for g in scene.geometry.values())
print('Source triangles',total,flush=True)
out=trimesh.Scene()
for node in scene.graph.nodes_geometry:
    transform,name=scene.graph[node];mesh=scene.geometry[name]
    mesh=trimesh.Trimesh(vertices=mesh.vertices.copy(),faces=mesh.faces.copy(),process=False)
    # Weld coincident vertices across source export seams before decimation.
    mesh.merge_vertices(merge_norm=True,merge_tex=True,digits_vertex=6)
    mesh.update_faces(mesh.nondegenerate_faces() & mesh.unique_faces())
    mesh.remove_unreferenced_vertices()
    target=min(len(mesh.faces),max(80,int(len(mesh.faces)/total*int(os.environ.get('APEX_LOD_TRIANGLES','24000')))))
    # Simplify the actual surface, never replace it with a convex envelope.
    reduced=mesh.copy()
    if len(reduced.faces)>target:
        reduced=reduced.simplify_quadric_decimation(face_count=target)
    if not len(reduced.faces) or not np.isfinite(reduced.vertices).all():
        raise ValueError(f'Invalid reduced mesh: {node}')
    reduced.visual=trimesh.visual.ColorVisuals(reduced,vertex_colors=[195,38,30,255] if any(x in node.lower() for x in ['body','chassis','nose','wing','sidepod','cover']) else [43,50,57,255])
    print(node,len(mesh.faces),len(reduced.faces),flush=True)
    out.add_geometry(reduced,node_name=node,geom_name=node,transform=transform)
destination=Path(os.environ.get('APEX_LOD_OUTPUT',str(root/'dist/models/car-surface-preview.glb')))
destination.write_bytes(out.export(file_type='glb'))

print('Preview triangles',sum(len(g.faces) for g in out.geometry.values()),flush=True)
