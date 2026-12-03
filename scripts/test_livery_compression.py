import io,json,struct,unittest
from PIL import Image
from importlib.util import spec_from_file_location,module_from_spec
from pathlib import Path
spec=spec_from_file_location('opt',Path(__file__).with_name('optimize-livery.py'));opt=module_from_spec(spec);spec.loader.exec_module(opt)
class TestCompression(unittest.TestCase):
 def test_png(self):
    im=Image.new('RGB',(64,64),(20,40,60));f=io.BytesIO();im.save(f,format='PNG',compress_level=0);png=f.getvalue()
    d={'asset':{'version':'2.0'},'buffers':[{'byteLength':len(png)}],'bufferViews':[{'buffer':0,'byteLength':len(png)}],'images':[{'bufferView':0,'mimeType':'image/png'}]}
    j=json.dumps(d).encode();j+=b' '*((-len(j))%4);b=png+b'\0'*((-len(png))%4)
    raw=struct.pack('<III',0x46546c67,2,28+len(j)+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b
    result,report=opt.optimize(raw);self.assertGreater(report['bytes_saved'],0);self.assertEqual(report['images_optimized'],1)
    n=struct.unpack_from('<I',result,12)[0];doc=json.loads(result[20:20+n]);v=doc['bufferViews'][0];start=28+n+v['byteOffset'];decoded=Image.open(io.BytesIO(result[start:start+v['byteLength']]));self.assertEqual(decoded.tobytes(),im.tobytes())
if __name__=='__main__':unittest.main()
