import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
// Read-only production acceptance probe. No deployment or data mutation.
const base=new URL(process.argv[2]??'https://srivastavaprisha29-ops.github.io/APEX/');
const checks=[];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function check(path,validate,required=true){
 try{
  const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const mime=response.headers.get('content-type')??'';
  const bytes=Buffer.from(await response.clone().arrayBuffer());
  const evidence={status:response.status,mime,bytes:bytes.length,sha256:digest(bytes),htmlFallback:/^\s*<!doctype html|^\s*<html/i.test(bytes.toString('utf8',0,100))};
  try{await validate(response);checks.push({path,required,passed:true,...evidence});}catch(error){checks.push({path,required,passed:false,...evidence,error:error.message});}
 }catch(error){checks.push({path,required,passed:false,error:error.message});}
}
function assert(ok,message){if(!ok)throw Error(message)}
await check('./',async r=>{const html=await r.text();assert(html.includes('APEX')&&html.includes('app.js'),'Unexpected entry point')});
for(const path of ['app.js','track.js','renderer-factory.mjs','resource-loader.mjs','timing-client.mjs','vehicle-assets.mjs','vehicle-lifecycle.mjs','vehicle-materials.mjs','replica-quality.mjs','render-quality.mjs','asset-download.mjs'])await check(path,async r=>{assert(/javascript|ecmascript/.test(r.headers.get('content-type')??''),'Unexpected module MIME type');const body=await r.text();assert(body.length>0,'Empty module');const expected=await readFile(new URL('../dist/'+path,import.meta.url));assert(digest(Buffer.from(body))===digest(expected),'Deployed module differs from checkout')});
await check('data/circuit-layouts.geojson',async r=>{const d=await r.json();assert(d.type==='FeatureCollection'&&d.features.length>0,'Missing circuit geometry')});
await check('data/monza-sector-fixture.json',async r=>{const d=await r.json();assert(d.provider==='fixture'&&d.laps.length===106,'Invalid synthetic fixture')});
await check('models/vehicle-catalog.json',async r=>{const bytes=Buffer.from(await r.arrayBuffer());const expected=await readFile(new URL('../dist/models/vehicle-catalog.json',import.meta.url));assert(digest(bytes)===digest(expected),'Catalog differs from checkout')});
await check('models/car-preview.glb',async r=>{const bytes=Buffer.from(await r.arrayBuffer());assert(bytes.length>=20&&bytes.readUInt32LE(0)===0x46546c67&&bytes.readUInt32LE(8)===bytes.length,'Invalid preview GLB');const expected=await readFile(new URL('../dist/models/car-preview.glb',import.meta.url));assert(digest(bytes)===digest(expected),'Preview differs from checkout')});
await check('api/v1/timing/sessions',async r=>{const d=await r.json();assert(Array.isArray(d.sessions)&&d.sessions.some(s=>s.session_key===9590),'Missing Monza session')},process.env.REQUIRE_TIMING_API==='1');
console.log(JSON.stringify({base:base.href,checks},null,2));
if(checks.some(c=>c.required&&!c.passed))process.exitCode=1;
