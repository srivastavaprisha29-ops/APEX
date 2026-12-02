import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateVehicle,validateDynamics,validateLapLength,validateSimulationSample} from './dist/contracts.mjs';
import {dynamicsAssumptions} from './dist/lap-dynamics.mjs';
const sample={speed:30,acceleration:-2,lateral:-3,drag:10,downforce:20,power:300,x:0,z:0,angle:0,distance:0};
test('valid SI contracts preserve signed acceleration',()=>{
 assert.equal(validateSimulationSample(sample),sample);
 assert.equal(validateVehicle(dynamicsAssumptions),dynamicsAssumptions);
 assert.equal(validateLapLength(100),100);
});
test('invalid values rejected',()=>{
 for(const speed of [-1,NaN,Infinity,'30']) assert.throws(()=>validateDynamics({...sample,speed}));
 assert.throws(()=>validateVehicle({...dynamicsAssumptions,mass:0}));
 assert.throws(()=>validateVehicle({...dynamicsAssumptions,frontShare:1.1}));
 assert.throws(()=>validateLapLength(0));
 assert.throws(()=>validateSimulationSample({...sample,x:NaN}));
});
