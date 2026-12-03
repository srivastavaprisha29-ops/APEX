from pathlib import Path
import trimesh
import numpy as np
p=Path('dist/models/car-surface-preview.glb')
scene=trimesh.load(p,force='scene')
assert len(scene.graph.nodes_geometry)==16
assert 0<sum(len(g.faces) for g in scene.geometry.values())<=26000
assert all(len(g.faces)>0 and np.isfinite(g.vertices).all() for g in scene.geometry.values())
assert p.stat().st_size<4*1024*1024
print('Surface LOD structural checks passed; visual comparison still required.')
