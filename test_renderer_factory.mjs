import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRenderer} from './dist/renderer-factory.mjs';
class GL{shadowMap={};setPixelRatio(v){this.ratio=v}setClearColor(...v){this.clear=v}}
class SVG{setQuality(v){this.quality=v}setClearColor(...v){this.clear=v}}
test('compact renderer limits pixel ratio and disables shadows',()=>{
 const result=createRenderer({THREE:{WebGLRenderer:GL,PCFSoftShadowMap:7},SVGRenderer:SVG,compact:true,pixelRatio:3,shadows:true});
 assert.equal(result.software,false);assert.equal(result.renderer.ratio,1.5);assert.equal(result.renderer.shadowMap.enabled,false);
});
test('unsupported WebGL uses software renderer',()=>{
 const result=createRenderer({THREE:{WebGLRenderer:class{constructor(){throw Error('unsupported')}}},SVGRenderer:SVG,fallbackColor:123});
 assert.equal(result.software,true);assert.equal(result.renderer.quality,'low');assert.deepEqual(result.renderer.clear,[123,0]);
});
