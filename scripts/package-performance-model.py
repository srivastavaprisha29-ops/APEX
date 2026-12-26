"""Package the validated preview in the same lossless gzip format as the original."""
import gzip
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'dist'/'models'
source=root/'car-surface-preview.glb'
original=root/'car.glb.gz'
destination=root/'car-surface-preview.glb.gz'
data=gzip.compress(source.read_bytes(),mtime=0)
assert len(data)<3_000_000 and len(data)<original.stat().st_size*.25, 'Fast model exceeds download budget'
temporary=destination.with_suffix('.tmp')
temporary.write_bytes(data)
temporary.replace(destination)
print(f'Packaged {destination.name}: {len(data)} bytes')
