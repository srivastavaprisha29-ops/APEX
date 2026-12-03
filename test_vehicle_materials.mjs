import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conceptMaterialSpec} from './dist/vehicle-materials.mjs';
test('concept palette distinguishes rubber, metal and paint',()=>{
 const tyre=conceptMaterialSpec('front-left-wheel'),metal=conceptMaterialSpec('rear-suspension'),paint=conceptMaterialSpec('chassis');
 assert.equal(tyre.metalness,0);assert.ok(tyre.roughness>paint.roughness);assert.ok(metal.metalness>paint.metalness);
 assert.notEqual(tyre.color,paint.color);
});
