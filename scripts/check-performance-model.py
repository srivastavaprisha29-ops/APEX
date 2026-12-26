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
bin_size,bin_type=struct.unpack_from('<II',raw,20+json_size)
assert bin_type==0x004E4942, 'Invalid GLB BIN chunk'
bin_start=28+json_size
for mesh in doc['meshes']:
    for prim in mesh['primitives']:
        attrs=prim['attributes']
        assert 'NORMAL' in attrs, f"Missing lighting normals: {mesh.get('name')}"
        normal=doc['accessors'][attrs['NORMAL']]
        position=doc['accessors'][attrs['POSITION']]
        assert normal['type']=='VEC3' and normal['count']==position['count']
        assert normal['componentType']==5126
        view=doc['bufferViews'][normal['bufferView']]
        assert view['buffer']==0
        offset=bin_start+view.get('byteOffset',0)+normal.get('byteOffset',0)
        stride=view.get('byteStride',12)
        assert offset+(normal['count']-1)*stride+12<=bin_start+bin_size
        values=np.ndarray((normal['count'],3),dtype='<f4',buffer=raw,offset=offset,strides=(stride,4))
        assert np.isfinite(values).all(),mesh.get('name')
        assert np.allclose(np.linalg.norm(values,axis=1),1,atol=1e-4),mesh.get('name')
b=trimesh.load(candidate_path,force='scene')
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
