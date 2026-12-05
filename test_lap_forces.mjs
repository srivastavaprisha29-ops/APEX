import test from 'node:test';import assert from 'node:assert/strict';import {aero,forceEnvelope} from './dist/lap-forces.mjs';
test('aerodynamic square law and power limitation',()=>{assert.equal(aero(60).drag,4*aero(30).drag);assert(forceEnvelope(88,0).accel<forceEnvelope(30,0).accel);assert(forceEnvelope(50,.008).accel<=forceEnvelope(50,0).accel)});
