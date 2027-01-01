import {test} from 'node:test';
import assert from 'node:assert/strict';
import {viewerFovForAspect} from './dist/mobile-layout.mjs';
test('portrait viewer preserves horizontal framing without changing desktop FOV',()=>{
  for(const aspect of [.65,.8,1]) {
    assert.ok(viewerFovForAspect(aspect)>35);
    const horizontal=Math.tan(viewerFovForAspect(aspect)*Math.PI/360)*aspect;
    assert.ok(Math.abs(horizontal-Math.tan(35*Math.PI/360)*1.12)<1e-10);
  }
  for(const aspect of [1.12,1.5,2,0,NaN]) assert.equal(viewerFovForAspect(aspect),35);
});
