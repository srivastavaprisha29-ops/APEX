import {readBoundedAsset,createAssetCache} from './asset-download.mjs';
const cache=createAssetCache();
const safePath=p=>typeof p==='string'&&/^models\/[a-zA-Z0-9_./-]+\.glb$/.test(p)&&!p.split('/').includes('..');
export function validateVehicleAsset(entry){
 if(!entry||typeof entry.id!=='string')throw Error('Invalid vehicle ID');
 if(entry.status!=='verified-replica')throw Error('Vehicle replica not verified');
 if(!safePath(entry.asset)||!/^https:\/\//.test(entry.source||'')||!entry.creator||!entry.license||!entry.redistributionReviewed||!entry.liveryReviewed)throw Error('Missing asset provenance or permission review');
 if(!/^[a-f0-9]{64}$/.test(entry.sha256||''))throw Error('Missing asset digest');
 const l=entry.livery;
 if(!l||!Number.isInteger(l.year)||!Number.isInteger(l.driverNumber)||!l.driver||!l.variant||!Array.isArray(l.references)||!l.references.length||!l.references.every(x=>typeof x==='string'&&x.startsWith('https://')))throw Error('Missing livery identity or references');
 return entry;
}
export async function loadVerifiedVehicle(entry,{loader,fetcher=fetch,cryptoProvider=globalThis.crypto,onProgress=()=>{},assetCache=cache}={}){
 validateVehicleAsset(entry);
 const key=entry.asset+':'+entry.sha256;
 const cached=assetCache.get(key);
 const bytes=cached||await readBoundedAsset(await fetcher(entry.asset),{onProgress});
 if(bytes.byteLength>30*1024*1024)throw Error('Vehicle asset exceeds size limit');
 const digest=Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==entry.sha256)throw Error('Vehicle asset digest mismatch');
 const view=new DataView(bytes);
 if(bytes.byteLength<20||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.byteLength||view.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB');
 const size=view.getUint32(12,true);
 if(size>bytes.byteLength-20)throw Error('Invalid GLB JSON chunk');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
 if([...(doc.buffers||[]),...(doc.images||[])].some(x=>x.uri&&!x.uri.startsWith('data:')))throw Error('External asset resources forbidden');
 if(!(doc.textures||[]).length||!(doc.meshes||[]).some(m=>m.primitives.some(p=>p.attributes?.TEXCOORD_0!==undefined)))throw Error('Missing mapped livery textures');
 const parsed=await loader.parseAsync(bytes.slice(0),'');
 assetCache.put(key,bytes);
 return parsed;
}
