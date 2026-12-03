import {test} from 'node:test';
import assert from 'node:assert/strict';
import {disposeVehicleTree,eachMaterial} from './dist/vehicle-lifecycle.mjs';
test('shared resources and material arrays disposed exactly once',()=>{
 const counts={g:0,m:0,t:0};const t={isTexture:true,dispose(){counts.t++}},m={map:t,normalMap:t,dispose(){counts.m++}},g={dispose(){counts.g++}};
 const root={traverse(fn){fn({isMesh:true,geometry:g,material:[m,m]});fn({isMesh:true,geometry:g,material:m});}};
 assert.deepEqual(disposeVehicleTree([root,root]),{geometries:1,materials:1,textures:1});assert.deepEqual(counts,{g:1,m:1,t:1});
});
test('material iteration handles absent and array materials',()=>{const result=[];eachMaterial([null,1,2],m=>result.push(m));eachMaterial(undefined,m=>result.push(m));assert.deepEqual(result,[1,2]);});
