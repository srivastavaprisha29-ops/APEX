import {test} from 'node:test';
import assert from 'node:assert/strict';
import {timingProvenance,validateTimingInventory} from './dist/timing-source.mjs';
import {timingError,logTimingFailure} from './timing/errors.mjs';
test('source classification and revision consistency',()=>{
 const inventory={revision:'r',laps:[{driver_number:1,lap:1}]};
 assert.equal(timingProvenance('fixture','r').kind,'fixture');
 assert.equal(timingProvenance('OpenF1','r').kind,'measured');
 assert.throws(()=>timingProvenance('unknown','r'));
 assert.equal(validateTimingInventory(inventory,'fixture','r'),inventory);
 assert.throws(()=>validateTimingInventory(inventory,'fixture','other'));
 assert.throws(()=>validateTimingInventory({...inventory,laps:[...inventory.laps,...inventory.laps]},'fixture','r'));
});
test('structured errors do not expose internal messages',async()=>{
 const response=timingError('TIMING_UNAVAILABLE','Unavailable',503);
 assert.equal(response.status,503);
 assert.equal((await response.json()).code,'TIMING_UNAVAILABLE');
 let line;logTimingFailure('catalog',new Error('secret'),{error:v=>line=v});
 assert.equal(JSON.parse(line).component,'timing');
 assert.ok(!line.includes('secret'));
});
