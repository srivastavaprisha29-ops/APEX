import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVehicleAsset,loadVerifiedVehicle} from './dist/vehicle-assets.mjs';
const entry={id:'test',status:'verified-replica',asset:'models/test.glb',source:'https://example.com/model',creator:'Test',license:'test',redistributionReviewed:true,liveryReviewed:true,sha256:'a'.repeat(64),livery:{year:2023,driverNumber:1,driver:'Test',variant:'launch',references:['https://example.com/reference']}};
test('only reviewed assets can load',()=>{assert.equal(validateVehicleAsset(entry),entry);for(const change of [{status:'concept'},{asset:'models/../test.glb'},{liveryReviewed:false},{sha256:'bad'},{livery:null}])assert.throws(()=>validateVehicleAsset({...entry,...change}));});
test('digest mismatch rejects before parsing',async()=>{await assert.rejects(loadVerifiedVehicle(entry,{fetcher:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(20)}),loader:{parseAsync:()=>{throw Error('must not parse')}}}),/digest mismatch/);});
