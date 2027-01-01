import test from 'node:test';import assert from 'node:assert/strict';
import {HandRoles,observations,recordingSlots,cameraFit} from './dist/hand-tracking.mjs';
const hand=x=>Array.from({length:21},()=>({x,y:.5,z:0}));
const item=(x,side)=>({points:hand(x),side});
test('invalid detector data cannot produce NaN training features or hide valid hands',()=>{
 const good=hand(.3),bad=hand(.7);bad[4].z=NaN;
 const items=observations({landmarks:[good,bad],handedness:[[{categoryName:'Left',score:.9}],[{categoryName:'Right',score:.9}]]});
 assert.equal(items.length,1);assert.deepEqual(recordingSlots(items),[good,null]);
 assert.deepEqual(recordingSlots([item(.3,'Left'),item(.8,'Left')]),[null,null]);
 assert.equal(observations({landmarks:[good],handedness:[[{categoryName:'Left',score:.4}]]})[0].side,null);
});
test('clear wrist continuity preserves roles through label flicker and reordered results',()=>{
 const h=new HandRoles();assert.deepEqual(h.update([item(.2,'Left'),item(.8,'Right')],0),['Left','Right']);
 assert.deepEqual(h.update([item(.79,'Left'),item(.21,'Left')],33),['Right','Left']);
 assert.deepEqual(h.update([item(.23,'Right'),item(.77,'Left')],66),['Left','Right']);
 assert.deepEqual(h.update([item(.24,null)],99),['Left']);
 assert.deepEqual(h.update([item(.24,null)],400),[null]);
});
test('ambiguous labels and close crossings suspend control but keep observations',()=>{
 const h=new HandRoles();assert.deepEqual(h.update([item(.2,'Left'),item(.8,'Left')],0),[null,null]);
 h.update([item(.4,'Left'),item(.6,'Right')],33);
 assert.deepEqual(h.update([item(.48,'Left'),item(.51,'Right')],66),[null,null]);
 assert.deepEqual(h.update([],100),[]);
});
test('camera fit preserves mirrored contain geometry for portrait and landscape',()=>{
 assert.deepEqual(cameraFit(800,400,640,480),{w:800/1.5,h:400,x:(800-800/1.5)/2,y:0});
 assert.deepEqual(cameraFit(400,800,640,320),{w:400,h:200,x:0,y:300});
});
