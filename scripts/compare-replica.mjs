import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export function inspectGlb(b){
 if(b.length<20||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length||b.readUInt32LE(16)!==0x4e4f534a||b.readUInt32LE(12)>b.length-20)throw Error('Invalid GLB');
 const d=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const primitives=(d.meshes||[]).flatMap(m=>m.primitives);
 const mapped=primitives.filter(p=>p.attributes?.TEXCOORD_0!==undefined&&d.materials?.[p.material]?.pbrMetallicRoughness?.baseColorTexture);
 return {bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),mappedPrimitives:mapped.length,materials:d.materials?.length||0,textures:d.textures?.length||0,externalResources:[...(d.images||[]),...(d.buffers||[])].filter(x=>x.uri&&!x.uri.startsWith('data:')).length};
}
export function compare(a,b){return {source:a,candidate:b,structuralPass:a.mappedPrimitives>0&&b.mappedPrimitives>=a.mappedPrimitives&&b.materials>=a.materials&&b.textures>=a.textures&&!b.externalResources&&b.bytes<=30*1024*1024,visualReviewRequired:true};}
if(process.argv[1]?.endsWith('/compare-replica.mjs')){const [source,candidate]=process.argv.slice(2);const report=compare(inspectGlb(await readFile(source)),inspectGlb(await readFile(candidate)));console.log(JSON.stringify(report,null,2));if(!report.structuralPass)process.exitCode=1;}
