const LIMIT=30*1024*1024;
export async function readBoundedAsset(response,{limit=LIMIT,onProgress=()=>{}}={}){
 if(!response.ok)throw Error('Vehicle asset unavailable');
 const total=Number(response.headers?.get('content-length'))||0;
 if(total>limit)throw Error('Vehicle asset exceeds size limit');
 if(!response.body?.getReader){const b=await response.arrayBuffer();if(b.byteLength>limit)throw Error('Vehicle asset exceeds size limit');onProgress({received:b.byteLength,total});return b;}
 const reader=response.body.getReader(),chunks=[];let received=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;received+=value.byteLength;if(received>limit)throw Error('Vehicle asset exceeds size limit');chunks.push(value);onProgress({received,total});}}
 catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
 const bytes=new Uint8Array(received);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}return bytes.buffer;
}
export function createAssetCache(limit=60*1024*1024){
 const entries=new Map();let size=0;
 return {get(key){const b=entries.get(key);if(!b)return null;entries.delete(key);entries.set(key,b);return b.slice(0);},put(key,b){if(b.byteLength>limit)return;if(entries.has(key)){size-=entries.get(key).byteLength;entries.delete(key);}while(size+b.byteLength>limit){const k=entries.keys().next().value;size-=entries.get(k).byteLength;entries.delete(k);}entries.set(key,b.slice(0));size+=b.byteLength;},get bytes(){return size;}};
}
