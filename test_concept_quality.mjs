import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conceptOptions,initialConceptTier,conceptTierPlan} from './dist/concept-quality.mjs';
test('compact WebGL chooses the surface-preserving model unless constrained',()=>{
  assert.equal(initialConceptTier({compact:true}), 'fast');
  assert.equal(initialConceptTier({compact:true,saveData:true}), 'proxy');
  assert.equal(initialConceptTier({compact:true,deviceMemory:2}), 'proxy');
  assert.equal(initialConceptTier({compact:true,hardwareConcurrency:2}), 'proxy');
  assert.equal(initialConceptTier({compact:true,effectiveType:'2g'}), 'proxy');
  assert.equal(initialConceptTier({compact:true,deviceMemory:8,hardwareConcurrency:8}), 'fast');
  assert.equal(initialConceptTier({compact:true,saveData:true,requested:'fast'}),'fast');
});
test('mobile never downloads full resolution; software cannot request fast',()=>{
  assert.deepEqual(conceptOptions({compact:true}),['fast','proxy']);
  assert.deepEqual(conceptTierPlan({compact:true,requested:'full'}),['fast','proxy']);
  assert.deepEqual(conceptTierPlan({software:true,requested:'full'}),['proxy']);
  assert.deepEqual(conceptTierPlan({compact:true,requested:'proxy'}),['proxy']);
  assert.deepEqual(conceptTierPlan({requested:'full'}),['full','fast','proxy']);
  assert.deepEqual(conceptTierPlan({}),['fast','full','proxy']);
});
test('failed changes retain the previously loaded geometry rather than triggering extra downloads',()=>{
  assert.deepEqual(conceptTierPlan({compact:true,current:'proxy',requested:'fast'}),['fast']);
  assert.deepEqual(conceptTierPlan({current:'full',requested:'fast'}),['fast']);
});
