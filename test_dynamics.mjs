import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lapDynamics} from './dist/lap-dynamics.mjs';
const input={speed:40,acceleration:5,lateral:20,drag:1000,downforce:2000,power:40000};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
test('SI analytical reference and axle conservation',()=>{
 const d=lapDynamics(input);
 near(d.weight,7845.32); near(d.normal,9845.32);
 near(d.tyre,5000); near(d.lateralForce,16000);
 near(d.front+d.rear,d.normal); near(d.radius,80);
 near(d.yawRate,.5); near(d.kineticEnergy,640000);
 near(d.kineticPower,160000); near(d.dragPower,40000);
});
test('stationary convention and invalid inputs',()=>{
 const d=lapDynamics({speed:0,acceleration:0,lateral:0,drag:0,downforce:0,power:0});
 assert.equal(d.yawRate,0); assert.equal(d.radius,Infinity);
 assert.throws(()=>lapDynamics({...input,speed:-1}),RangeError);
 assert.throws(()=>lapDynamics({...input,lateral:NaN}),TypeError);
 assert.throws(()=>lapDynamics({...input,power:undefined}),TypeError);
});
