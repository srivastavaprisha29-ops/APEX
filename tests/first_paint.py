"""Verify the first visible mobile layout with the entire application module graph delayed."""
import asyncio
import base64
from pathlib import Path
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from urllib.parse import urlsplit
from playwright.async_api import async_playwright, expect

GEOMETRY = """() => {
  const q=s=>document.querySelector(s), box=s=>{const r=q(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)};
  const nav=q('header nav'), buttons=[...nav.querySelectorAll('button')];
  return {rail:box('header nav'),heading:box('.experience-heading'),viewport:box('#viewport'),
    metadata:box('#mobile-stage-meta'),assembly:box('#mobile-assembly-slot'),machine:box('#machine-panel'),
    navRows:new Set(buttons.map(b=>Math.round(b.getBoundingClientRect().top))).size,
    navScroll:nav.scrollWidth>nav.clientWidth,
    overflow:document.documentElement.scrollWidth>innerWidth+1,
    extraInViewer:!!q('#viewport #viewer-extra-controls'),
    assemblyInSlot:!!q('#mobile-assembly-slot #assembly-controls'),
    detailInSlot:!!q('#mobile-stage-meta #model-detail'),
    cameraInSlot:!!q('#mobile-camera-slot #camera-settings'),
    machineOpen:q('#machine-panel').open,inspectorOpen:q('#inspector-panel').open,
    sceneReady:q('#scene').childElementCount>0}
}"""
MONITOR = """(() => {
  window.__apexStartupFrames=[];
  const tick=()=>{
    const q=s=>document.querySelector(s),nav=q('header nav'),stage=q('#viewport'),camera=q('#camera-settings');
    if(nav&&stage&&camera&&getComputedStyle(nav).display==='flex'&&stage.getBoundingClientRect().width>0){
      const buttons=[...nav.querySelectorAll('button')],rowCount=new Set(buttons.map(b=>Math.round(b.getBoundingClientRect().top))).size;
      const good=rowCount===1&&!!q('#mobile-assembly-slot #assembly-controls')&&!!q('#mobile-stage-meta #model-detail')&&
        !!q('#mobile-camera-slot #camera-settings')&&!q('#viewport #viewer-extra-controls')&&
        !q('#machine-panel').open&&!q('#inspector-panel').open;
      if(window.__apexStartupFrames.length<600)window.__apexStartupFrames.push({good,sceneReady:q('#scene').childElementCount>0});
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();"""

def assert_mobile(state):
    assert state['navRows']==1 and state['navScroll'] and not state['overflow'],state
    assert state['assemblyInSlot'] and state['detailInSlot'] and state['cameraInSlot'],state
    assert not state['extraInViewer'] and not state['machineOpen'] and not state['inspectorOpen'],state
    assert state['metadata'][1]>=state['viewport'][1]+state['viewport'][3],state

async def run(base):
    async with async_playwright() as p:
        browser=await p.chromium.launch(args=['--disable-webgl'])
        try:
            # No script execution whatsoever: correct phone arrangement is native HTML/CSS.
            for width,height in [(320,568),(390,844),(844,390)]:
                page=await browser.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=1,java_script_enabled=False)
                await page.route('https://**/*',lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(base).netloc else r.abort())
                await page.goto(base,wait_until='load')
                state=await page.evaluate(GEOMETRY)
                assert_mobile(state)
                assert not state['sceneReady'],state
                if width==390:await page.screenshot(path='startup-no-js-390.png')
                await page.close()
            # Hold the module graph for >1.5s after the actual HTML/CSS is visible.
            page=await browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
            page.set_default_timeout(60000)
            release=asyncio.Event()
            blocked=asyncio.Event()
            async def gate(route):
                if urlsplit(route.request.url).netloc!=urlsplit(base).netloc:
                    await route.abort()
                    return
                if route.request.resource_type=='script':
                    blocked.set()
                    await release.wait()
                try:await route.continue_()
                except Exception:pass
            await page.route('**/*',gate)
            await page.add_init_script(MONITOR)
            await page.goto(base,wait_until='commit')
            await asyncio.wait_for(blocked.wait(),15)
            await expect(page.locator('html')).to_have_attribute('data-apex-layout','mobile')
            await expect(page.locator('#mobile-assembly-slot #assembly-controls')).to_be_visible()
            await expect(page.locator('#mobile-stage-meta #model-detail')).to_be_visible()
            await expect(page.locator('#viewer-extra-controls')).to_be_hidden()
            await page.wait_for_timeout(1800)
            before=await page.evaluate(GEOMETRY)
            assert_mobile(before)
            assert not before['sceneReady'],before
            # Playwright's normal screenshot waits on document.fonts.ready, which can
            # itself wait for deferred module loading. Capture the composited frame now.
            cdp=await page.context.new_cdp_session(page)
            frame=await cdp.send('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False,'fromSurface':True})
            Path('startup-before-app-390.png').write_bytes(base64.b64decode(frame['data']))
            release.set()
            await expect(page.locator('#scene svg')).to_be_visible()
            await expect(page.locator('#asset-loading')).to_be_hidden(timeout=90000)
            after=await page.evaluate(GEOMETRY)
            assert_mobile(after)
            assert after['sceneReady'],after
            # No jump in core layout geometry as the 3D app initializes.
            for key in ('rail','heading','viewport','metadata','assembly','machine'):
                assert max(abs(a-b) for a,b in zip(before[key],after[key]))<=2,(key,before[key],after[key])
            frames=await page.evaluate('window.__apexStartupFrames')
            assert any(not frame['sceneReady'] for frame in frames),frames
            assert all(frame['good'] for frame in frames),frames
            await page.screenshot(path='startup-after-app-390.png')
            # Controls are the same nodes, still wired after initialization.
            await page.locator('#exploded').tap()
            await expect(page.locator('#amount')).to_have_text('100%')
            print(f'PASS first paint: {len(frames)} sampled frames, no incorrect mobile arrangement; stable geometry during a delayed app load',flush=True)
            await page.close()
            # The parser-time bootstrap also sets desktop before deferred modules.
            desktop=await browser.new_page(viewport={'width':1440,'height':900})
            await desktop.route('**/*',lambda r:r.abort() if r.request.resource_type=='script' or urlsplit(r.request.url).netloc!=urlsplit(base).netloc else r.continue_())
            await desktop.goto(base,wait_until='domcontentloaded')
            await expect(desktop.locator('html')).to_have_attribute('data-apex-layout','desktop')
            await expect(desktop.locator('#desktop-assembly-slot #assembly-controls')).to_be_visible()
            await expect(desktop.locator('#desktop-view-options-slot #viewer-extra-controls')).to_be_visible()
            await expect(desktop.locator('#machine-panel')).to_have_attribute('open','')
            await desktop.close()
        finally:
            browser.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
    Thread(target=server.serve_forever,daemon=True).start()
    try:asyncio.run(run(os.environ.get('APEX_SITE_URL') or f'http://127.0.0.1:{server.server_port}/'))
    finally:server.shutdown();server.server_close()
