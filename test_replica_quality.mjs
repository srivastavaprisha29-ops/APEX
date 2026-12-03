import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replicaCandidates} from './dist/replica-quality.mjs';
const v=(name,reviewed=true)=>({asset:'models/'+name+'.glb',sha256:'a'.repeat(64),visualReviewed:reviewed});
const entry={...v('original'),variants:{desktop:v('desktop'),mobile:v('mobile')}};
test('device and data saving preference select reviewed variants',()=>{assert.deepEqual(replicaCandidates(entry,{compact:true}).map(x=>x.asset),['models/mobile.glb','models/desktop.glb','models/original.glb']);assert.equal(replicaCandidates(entry)[0].asset,'models/desktop.glb');assert.equal(replicaCandidates(entry,{saveData:true})[0].asset,'models/mobile.glb');});
test('unreviewed variants excluded and original retained',()=>{assert.deepEqual(replicaCandidates({...entry,variants:{mobile:v('mobile',false)}}).map(x=>x.asset),['models/original.glb']);});
