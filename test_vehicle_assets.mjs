import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVehicleAsset,loadVerifiedVehicle} from './dist/vehicle-assets.mjs';
const entry={id:'test',status:'verified-replica',asset:'models/test.glb',source:'https://example.com/model',creator:'Test',license:'test',redistributionReviewed:true,liveryReviewed:true,sha256:'a'.repeat(64),livery:{year:2023,driverNumber:1,driver:'Test',variant:'launch',references:['https://example.com/reference']}};
test('only reviewed assets can load',()=>{assert.equal(validateVehicleAsset(entry),entry);for(const change of [{status:'concept'},{asset:'models/../test.glb'},{liveryReviewed:false},{sha256:'bad'},{livery:null}])assert.throws(()=>validateVehicleAsset({...entry,...change}));});
test('digest mismatch rejects before parsing',async()=>{await assert.rejects(loadVerifiedVehicle(entry,{fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(20)}),loader:{parseAsync:()=>{throw Error('must not parse')}}}),/digest mismatch/);});

import {createHash} from 'node:crypto';
function fixture({external=false,uv=true}={}){
 const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,...(uv?{TEXCOORD_0:1}:{})},material:0}]}],materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0}}}],textures:[{source:0}],images:[{uri:external?'https://example.com/texture.png':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='}],buffers:[{byteLength:60}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:24}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:3,type:'VEC2'}]};
 const json=Buffer.from(JSON.stringify(doc));const padded=(json.length+3)&~3;const glb=Buffer.alloc(20+padded+8+60);
 glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(padded,12);glb.writeUInt32LE(0x4e4f534a,16);glb.fill(32,20,20+padded);json.copy(glb,20);glb.writeUInt32LE(60,20+padded);glb.writeUInt32LE(0x004e4942,24+padded);[0,0,0,1,0,0,0,1,0,0,0,1,0,0,1].forEach((v,i)=>glb.writeFloatLE(v,28+padded+i*4));return glb;
}
function options(bytes,loader){return {loader,fetcher:async()=>({ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)})};}
function reviewed(bytes){return {...entry,sha256:createHash('sha256').update(bytes).digest('hex')};}
test('valid embedded textured GLB reaches parser byte-for-byte',async()=>{
 const bytes=fixture();const result=await loadVerifiedVehicle(reviewed(bytes),options(bytes,{parseAsync:async(buffer,path)=>{assert.deepEqual(Buffer.from(buffer),bytes);assert.equal(path,'');return {scene:'fixture'};}}));assert.equal(result.scene,'fixture');
});
test('external textures and absent UVs are rejected before parser',async()=>{
 for(const [config,pattern] of [[{external:true},/External asset/],[{uv:false},/Missing mapped/]]){const bytes=fixture(config);await assert.rejects(loadVerifiedVehicle(reviewed(bytes),options(bytes,{parseAsync:()=>assert.fail('unexpected parse')})),pattern);}
});
