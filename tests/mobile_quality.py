"""Real mobile WebGL quality switching, cancellation/fallback and rendering evidence."""
import os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from urllib.parse import urlsplit
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright,expect

def pixels(page,path):
    page.wait_for_timeout(800)
    page.screenshot(path=path,timeout=120000,animations='disabled')
    box=page.locator('#scene').bounding_box()
    img=Image.open(BytesIO(page.screenshot(clip=box,timeout=120000))).convert('RGB')
    red=sum(r>85 and r>g*1.45 and r>b*1.35 for r,g,b in img.getdata())
    assert red>max(300,img.width*img.height*.002),(path,red,img.size)

def run(base):
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
            page.set_default_timeout(90000)
            page.route('https://**/*',lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(base).netloc else r.abort())
            # Deterministic capability hints: verify the default policy, not the CI host's CPU.
            page.add_init_script("""Object.defineProperty(navigator,'deviceMemory',{value:8});
              Object.defineProperty(navigator,'hardwareConcurrency',{value:8});
              Object.defineProperty(navigator,'connection',{value:{saveData:false,effectiveType:'4g'}});""")
            requested=[]
            errors=[]
            page.on('request',lambda req:requested.append(req.url))
            page.on('pageerror',lambda err:errors.append(str(err)))
            page.goto(base,wait_until='domcontentloaded',timeout=120000)
            expect(page.locator('#scene canvas')).to_be_visible()
            expect(page.locator('#asset-status')).to_contain_text('Fast-detail licensed model loaded.')
            expect(page.locator('#model-detail')).to_have_value('fast')
            expect(page.locator('#model-detail')).to_be_enabled()
            expect(page.locator('#model-detail option[value="full"]')).to_be_disabled()
            assert page.locator('#model-detail').evaluate("el=>el.closest('#mobile-stage-meta')!==null")
            assert page.locator('#components button').count()==16
            assert any(u.endswith('/models/car-surface-preview.glb.gz') for u in requested)
            assert not any(u.endswith('/models/car.glb.gz') for u in requested)
            pixels(page,'mobile-quality-fast.png')
            page.locator('#exploded').tap()
            expect(page.locator('#amount')).to_have_text('100%')
            page.locator('#machine-panel > summary').tap()
            page.locator('#components button[data-id="front-wing"]').tap()
            expect(page.locator('#part-title')).to_have_text('Front wing')
            expect(page.locator('#inspector-panel')).to_have_attribute('open','')
            page.locator('#model-detail').select_option('proxy')
            expect(page.locator('#asset-status')).to_contain_text('Lightweight model')
            expect(page.locator('#amount')).to_have_text('100%')
            expect(page.locator('#components button[data-id="front-wing"]')).to_have_class('selected')
            expect(page.locator('#part-title')).to_have_text('Front wing')
            # Failed upgrade retains the currently displayed proxy and the pinned component.
            pattern='**/models/car-surface-preview.glb.gz'
            page.route(pattern,lambda r:r.fulfill(status=503,body='temporary failure'))
            page.locator('#model-detail').select_option('fast')
            expect(page.locator('#asset-status')).to_contain_text('previous concept retained')
            expect(page.locator('#model-detail')).to_have_value('proxy')
            expect(page.locator('#detail-feedback')).to_contain_text('Lightweight retained')
            expect(page.locator('#part-title')).to_have_text('Front wing')
            page.unroute(pattern)
            page.locator('#model-detail').select_option('fast')
            expect(page.locator('#asset-status')).to_contain_text('Fast-detail licensed model loaded.')
            expect(page.locator('#amount')).to_have_text('100%')
            expect(page.locator('#part-title')).to_have_text('Front wing')
            expect(page.locator('#components button[data-id="front-wing"]')).to_have_class('selected')
            assert not any(u.endswith('/models/car.glb.gz') for u in requested)
            assert not errors,errors
            page.locator('#show-all').tap()
            page.locator('#assembled').tap()
            page.locator('#viewport').scroll_into_view_if_needed()
            pixels(page,'mobile-quality-recovered.png')
            page.close()
            # Verify startup fallback under a missing enhanced asset on a new page.
            page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
            page.set_default_timeout(90000)
            requested=[]
            page.on('request',lambda req:requested.append(req.url))
            page.route('https://**/*',lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(base).netloc else r.abort())
            page.route(pattern,lambda r:r.fulfill(status=404,body='missing'))
            page.goto(base+'?detail=fast',wait_until='domcontentloaded',timeout=120000)
            expect(page.locator('#asset-status')).to_contain_text('Lightweight model')
            expect(page.locator('#detail-feedback')).to_contain_text('Lightweight loaded instead')
            expect(page.locator('#model-detail')).to_have_value('proxy')
            assert not any(u.endswith('/models/car.glb.gz') for u in requested)
            pixels(page,'mobile-quality-fallback.png')
            page.close()
            print('PASS mobile enhanced model, expansion, selection, downgrade, failed upgrade, retry and startup fallback',flush=True)
        finally:
            browser.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        run(os.environ.get('APEX_SITE_URL') or f'http://127.0.0.1:{server.server_port}/')
    finally:
        server.shutdown();server.server_close()
