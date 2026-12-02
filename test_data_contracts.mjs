import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCircuit,validateTiming,validateTelemetrySeries,validateProvenance} from './dist/contracts.mjs';
test('circuit rejects invalid and degenerate coordinates',()=>{
 const feature={geometry:{type:'LineString',coordinates:[[0,0],[1,0],[1,1]]}};
 assert.equal(validateCircuit(feature),feature);
 assert.throws(()=>validateCircuit({geometry:{type:'LineString',coordinates:[[0,0],[0,0],[0,0]]}}));
 assert.throws(()=>validateCircuit({geometry:{type:'LineString',coordinates:[[181,0],[1,0],[1,1]]}}));
});
test('timing preserves null and rejects invalid milliseconds',()=>{
 const row={s1:1000,s2:null,s3:1000,total:3000};
 assert.equal(validateTiming(row),row);
 assert.throws(()=>validateTiming({...row,s1:1.5}));
});
test('telemetry ordering and provenance',()=>{
 const samples=[{time:0,speed:0},{time:1,speed:20,curvature:-.1}];
 assert.equal(validateTelemetrySeries(samples),samples);
 assert.throws(()=>validateTelemetrySeries([...samples,samples[1]]));
 assert.throws(()=>validateProvenance({kind:'unknown',provider:'fixture',revision:'1'}));
 assert.doesNotThrow(()=>validateProvenance({kind:'fixture',provider:'fixture',revision:'1'}));
});
