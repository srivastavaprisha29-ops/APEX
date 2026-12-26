import gzip, io, json, struct
from pathlib import Path
import trimesh, numpy as np
p=Path('dist/models')
a=trimesh.load(io.BytesIO(gzip.decompress((p/'car.glb.gz').read_bytes())),file_type='glb',force='scene')
candidate_path=p/'car-surface-preview.glb'
# Trimesh can synthesize normals after import; inspect the serialized GLB
# instead. Missing NORMAL attributes broke lit rendering in the real viewer.
raw=candidate_path.read_bytes()
json_size,json_type=struct.unpack_from('<II',raw,12)
assert json_type==0x4E4F534A, 'Invalid GLB JSON chunk'
doc=json.loads(raw[20:20+json_size])
for mesh in doc['meshes']:
    for prim in mesh['primitives']:
        attrs=prim['attributes']
        assert 'NORMAL' in attrs, f"Missing lighting normals: {mesh.get('name')}"
        normal=doc['accessors'][attrs['NORMAL']]
        position=doc['accessors'][attrs['POSITION']]
        assert normal['type']=='VEC3' and normal['count']==position['count']
        assert normal['componentType']==5126
b=trimesh.load(candidate_path,force='scene')
assert set(a.graph.nodes_geometry)==set(b.graph.nodes_geometry)
for n in a.graph.nodes_geometry:
    ta,ga=a.graph[n];tb,gb=b.graph[n]
    assert np.allclose(ta,tb,atol=1e-5),n
    x=a.geometry[ga];y=b.geometry[gb]
    assert len(y.faces)>0 and np.isfinite(y.vertices).all(),n
    assert np.isfinite(y.vertex_normals).all(),n
    assert (np.linalg.norm(y.vertex_normals,axis=1)>.5).mean()>=.999,n
    assert np.max(np.abs(x.bounds-y.bounds)) <= .03*max(np.ptp(x.vertices,axis=0)),n
faces=sum(len(g.faces) for g in b.geometry.values())
assert faces<=185000,faces
original=(p/'car.glb.gz').stat().st_size
candidate=(p/'car-surface-preview.glb').stat().st_size
print(f'Candidate triangles={faces}, raw bytes={candidate}, original gzip bytes={original}')
