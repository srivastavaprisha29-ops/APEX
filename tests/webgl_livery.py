"""Real Chromium WebGL texture decode and render using a synthetic GLB."""
import json, struct, hashlib, zlib
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
def chunk(kind,data):
    return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(bytes([0,255,0,0,0,255,0,0,255,0,0,0,255,0])))+chunk(b'IEND',b'')
import base64
doc={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'TEXCOORD_0':1},'material':0}]}],'materials':[{'doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':0}},'extensions':{'KHR_materials_unlit':{}}}],'extensionsUsed':['KHR_materials_unlit'],'textures':[{'source':0}],'images':[{'uri':'data:image/png;base64,'+base64.b64encode(png).decode()}],'buffers':[{'byteLength':60}],'bufferViews':[{'buffer':0,'byteLength':36},{'buffer':0,'byteOffset':36,'byteLength':24}],'accessors':[{'bufferView':0,'componentType':5126,'count':3,'type':'VEC3','min':[-1,-1,0],'max':[1,1,0]},{'bufferView':1,'componentType':5126,'count':3,'type':'VEC2'}]}
j=json.dumps(doc).encode();j+=b' '*((-len(j))%4)
data=struct.pack('<15f',-1,-1,0,1,-1,0,0,1,0,0,0,1,0,.5,1)
glb=struct.pack('<III',0x46546c67,2,28+len(j)+len(data))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(data),0x004e4942)+data
asset=Path('dist/models/test-livery.glb');asset.write_bytes(glb)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/models/')
        page.set_content('<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script><body></body>')
        result=page.evaluate("""async digest=>{
          const T=await import('three');
          const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
          const {loadVerifiedVehicle}=await import('/vehicle-assets.mjs');
          const entry={id:'fixture',status:'verified-replica',asset:'models/test-livery.glb',source:'https://example.com',creator:'synthetic',license:'test',redistributionReviewed:true,liveryReviewed:true,sha256:digest,livery:{year:2023,driverNumber:1,driver:'test',variant:'synthetic',references:['https://example.com']}};
          const loaded=await loadVerifiedVehicle(entry,{loader:new GLTFLoader(),fetcher:url=>fetch('/'+url)});
          const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(256,256);document.body.append(renderer.domElement);
          const scene=new T.Scene();scene.add(loaded.scene);const camera=new T.PerspectiveCamera(45,1,.1,10);camera.position.z=3;
          let mapped=false;loaded.scene.traverse(o=>{if(o.isMesh)mapped=!!o.material.map&&!!o.geometry.attributes.uv});
          const gl=renderer.getContext();const pixels=new Uint8Array(256*256*4);
          const counts=[];
          for(const angle of [0,.3]){loaded.scene.rotation.y=angle;renderer.render(scene,camera);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let red=0,green=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i]>pixels[i+1]+40)red++;if(pixels[i+1]>pixels[i]+40)green++;}counts.push({red,green});}
          return {mapped,counts};
        }""",hashlib.sha256(glb).hexdigest())
        assert result['mapped'] and all(c['red']>100 and c['green']>100 for c in result['counts']),result
        page.locator('canvas').screenshot(path='webgl-livery.png')
        print(result)
        browser.close()
finally:
    server.shutdown();server.server_close();asset.unlink(missing_ok=True)
