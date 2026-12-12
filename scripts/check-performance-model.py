import gzip, io
from pathlib import Path
import trimesh, numpy as np
p=Path('dist/models')
a=trimesh.load(io.BytesIO(gzip.decompress((p/'car.glb.gz').read_bytes())),file_type='glb',force='scene')
b=trimesh.load(p/'car-surface-preview.glb',force='scene')
assert set(a.graph.nodes_geometry)==set(b.graph.nodes_geometry)
for n in a.graph.nodes_geometry:
    ta,ga=a.graph[n];tb,gb=b.graph[n]
    assert np.allclose(ta,tb,atol=1e-5),n
    x=a.geometry[ga];y=b.geometry[gb]
    assert len(y.faces)>0 and np.isfinite(y.vertices).all(),n
    assert np.max(np.abs(x.bounds-y.bounds)) <= .03*max(np.ptp(x.vertices,axis=0)),n
faces=sum(len(g.faces) for g in b.geometry.values())
assert faces<=185000,faces
original=(p/'car.glb.gz').stat().st_size
candidate=(p/'car-surface-preview.glb').stat().st_size
print(f'Candidate triangles={faces}, raw bytes={candidate}, original gzip bytes={original}')
