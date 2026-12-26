"""Generate a decimated, surface-preserving WebGL candidate with lighting normals."""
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
    target=min(len(mesh.faces),max(80,int(len(mesh.faces)/total*int(os.environ.get('APEX_LOD_TRIANGLES','180000')))))
    # Simplify the actual surface, never replace it with a convex envelope.
    reduced=mesh.copy()
    if len(reduced.faces)>target:
        reduced=reduced.simplify_quadric_decimation(face_count=target,aggression=10)
    # If topology prevents edge collapse, cluster nearby vertices on the actual
    # surface, then remove collapsed faces. Never construct a convex hull.
    if len(reduced.faces)>target:
        vertices=np.asarray(mesh.vertices); faces=np.asarray(mesh.faces)
        extent=float(np.max(np.ptp(vertices,axis=0)))
        origin=vertices.min(axis=0)
        best=None
        for resolution in (512,384,256,192,128,96,64,48,32,24,16,12,8):
            cells=np.floor((vertices-origin)/max(extent/resolution,1e-12)).astype(np.int64)
            _,inverse=np.unique(cells,axis=0,return_inverse=True)
            counts=np.bincount(inverse)
            points=np.column_stack([np.bincount(inverse,weights=vertices[:,axis])/counts for axis in range(3)])
            candidate=trimesh.Trimesh(vertices=points,faces=inverse[faces],process=False)
            candidate.update_faces(candidate.nondegenerate_faces() & candidate.unique_faces())
            candidate.remove_unreferenced_vertices()
            if not len(candidate.faces): continue
            if len(candidate.faces)>target:
                candidate=candidate.simplify_quadric_decimation(face_count=target,aggression=10)
            if 0<len(candidate.faces)<=target:
                best=candidate; break
        if best is None: raise ValueError(f'Cannot meet surface budget for {node}')
        reduced=best
    if not len(reduced.faces) or not np.isfinite(reduced.vertices).all():
        raise ValueError(f'Invalid reduced mesh: {node}')
    # Decimation/welding can make incident normals cancel on thin overlapping
    # surfaces. Restore a valid direction from the largest incident face for
    # affected vertices rather than exporting a zero vector to the shader.
    normals=np.asarray(reduced.vertex_normals).copy()
    bad=~np.isfinite(normals).all(axis=1) | (np.linalg.norm(normals,axis=1)<.5)
    if bad.any():
        triangles=np.asarray(reduced.vertices)[reduced.faces]
        cross=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
        lengths=np.linalg.norm(cross,axis=1)
        order=np.argsort(lengths,kind='stable')
        best=np.full(len(reduced.vertices),-1,dtype=np.int64)
        np.maximum.at(best,reduced.faces[order].reshape(-1),np.repeat(np.arange(len(order)),3))
        assert (best[bad]>=0).all(), f'Unreferenced vertex in {node}'
        incident=order[best[bad]]
        assert (lengths[incident]>0).all(), f'Degenerate incident faces in {node}'
        normals[bad]=cross[incident]/lengths[incident,None]
    normals/=np.linalg.norm(normals,axis=1)[:,None]
    assert np.isfinite(normals).all(), f'Invalid normals in {node}'
    reduced.vertex_normals=normals
    reduced.visual=trimesh.visual.ColorVisuals(reduced,vertex_colors=[195,38,30,255] if any(x in node.lower() for x in ['body','chassis','nose','wing','sidepod','cover']) else [43,50,57,255])
    print(node,len(mesh.faces),len(reduced.faces),flush=True)
    out.add_geometry(reduced,node_name=node,geom_name=node,transform=transform)
destination=Path(os.environ.get('APEX_LOD_OUTPUT',str(root/'dist/models/car-surface-preview.glb')))
destination.write_bytes(out.export(file_type='glb', include_normals=True))

print('Preview triangles',sum(len(g.faces) for g in out.geometry.values()),flush=True)
