"""Losslessly recompress embedded PNG images in self-contained GLB files."""
import argparse, io, json, struct
from pathlib import Path
from PIL import Image
def optimize(raw):
    magic,version,length=struct.unpack_from('<III',raw)
    if (magic,version,length)!=(0x46546c67,2,len(raw)): raise ValueError('Invalid GLB')
    n,kind=struct.unpack_from('<II',raw,12)
    if kind!=0x4e4f534a: raise ValueError('Missing JSON')
    doc=json.loads(raw[20:20+n]);offset=20+n
    size,kind=struct.unpack_from('<II',raw,offset)
    if kind!=0x004e4942 or offset+8+size!=len(raw): raise ValueError('Expected single BIN chunk')
    if len(doc.get('buffers',[]))!=1 or doc['buffers'][0].get('uri'): raise ValueError('Expected embedded buffer')
    binary=bytearray(raw[offset+8:]);saved=0;changed=0
    # Append replacement images, then compact all buffer views only when disjoint.
    views=doc.get('bufferViews',[])
    spans=sorted((v.get('byteOffset',0),v.get('byteOffset',0)+v['byteLength'],i) for i,v in enumerate(views))
    if any(a<0 or z>len(binary) or views[i].get('buffer',0)!=0 for a,z,i in spans) or any(x[1]>y[0] for x,y in zip(spans,spans[1:])): raise ValueError('Overlapping or invalid buffer views')
    if doc.get('extensionsUsed'): raise ValueError('Extension-bearing assets require separate review')
    replacements={}
    for image in doc.get('images',[]):
        if image.get('mimeType')!='image/png' or 'bufferView' not in image: continue
        i=image['bufferView'];v=views[i];start=v.get('byteOffset',0);original=bytes(binary[start:start+v['byteLength']])
        with Image.open(io.BytesIO(original)) as im:
            if im.mode not in ('RGB','RGBA') or im.info or getattr(im,'n_frames',1)!=1: continue
            im.load();out=io.BytesIO();im.save(out,format='PNG',optimize=True);candidate=out.getvalue()
            with Image.open(io.BytesIO(candidate)) as check:
                if check.mode!=im.mode or check.size!=im.size or check.tobytes()!=im.tobytes(): raise ValueError('Pixel mismatch')
        if len(candidate)<len(original): replacements[i]=candidate
    # Reject image views shared with accessors, including sparse accessors.
    used=set()
    for a in doc.get('accessors',[]):
        if 'bufferView' in a: used.add(a['bufferView'])
        for s in a.get('sparse',{}).values():
            if isinstance(s,dict) and 'bufferView' in s: used.add(s['bufferView'])
    if used.intersection(replacements): raise ValueError('Image view shared with geometry')
    if not replacements:return raw,{'images_optimized':0,'bytes_saved':0}
    new=bytearray()
    for start,end,i in spans:
        new.extend(b'\0'*((-len(new))%4));v=views[i];v['byteOffset']=len(new);payload=replacements.get(i,binary[start:end]);v['byteLength']=len(payload);new.extend(payload)
    doc['buffers'][0]['byteLength']=len(new);new.extend(b'\0'*((-len(new))%4))
    j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
    result=struct.pack('<III',magic,2,28+len(j)+len(new))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(new),0x004e4942)+new
    if len(result)>=len(raw):return raw,{'images_optimized':0,'bytes_saved':0}
    return result,{'images_optimized':len(replacements),'bytes_saved':len(raw)-len(result)}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('destination',type=Path);a=p.parse_args()
    if a.source.resolve()==a.destination.resolve():p.error('Preserve original')
    result,report=optimize(a.source.read_bytes());a.destination.write_bytes(result);print(json.dumps(report))
