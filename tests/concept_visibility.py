"""Check actual viewer pixels, not just the presence of a canvas."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from io import BytesIO
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from PIL import Image
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
    for name,args in [('software',['--disable-webgl']),('webgl',['--use-angle=swiftshader','--enable-unsafe-swiftshader'])]:
        browser=p.chromium.launch(args=args)
        page=browser.new_page(viewport={'width':1440,'height':1000})
        base=os.environ.get('APEX_SITE_URL',f'http://127.0.0.1:{server.server_port}/')
        page.route('https://**/*',lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(base).netloc else r.abort())
        page.goto(base,wait_until='domcontentloaded')
        expect(page.locator('#asset-loading')).to_be_hidden(timeout=90000)
        expect(page.locator('#scene '+('svg' if name=='software' else 'canvas'))).to_be_visible()
        if name=='webgl':
            expected='Fast-detail licensed model loaded.' if os.environ.get('REQUIRE_FAST_MODEL')=='1' else 'Full-detail licensed model loaded.'
            expect(page.locator('#asset-status')).to_contain_text(expected,timeout=90000)
        page.mouse.move(0,0)
        page.wait_for_timeout(1000)
        page.locator('#scene').evaluate("(e)=>e.scrollIntoView({block:'center',behavior:'instant'})")
        box=page.locator('#scene').bounding_box(timeout=60000)
        assert box and box['width']>0 and box['height']>0, box
        png=page.screenshot(clip=box,path=f'concept-{name}.png',timeout=120000,animations='disabled')
        im=Image.open(BytesIO(png)).convert('RGB')
        red=sum(r>85 and r>g*1.45 and r>b*1.35 for r,g,b in im.getdata())
        assert red>max(300,im.width*im.height*.002), (name,red,im.size)
        if name=='webgl' and os.environ.get('REQUIRE_FAST_MODEL')=='1':
            page.locator('#model-detail').select_option('full')
            expect(page.locator('#asset-status')).to_contain_text('Full-detail licensed model loaded.',timeout=90000)
            page.locator('#model-detail').select_option('fast')
            expect(page.locator('#asset-status')).to_contain_text('Fast-detail licensed model loaded.',timeout=90000)
        if name == 'webgl':
            # Free the desktop model and software-GPU context before testing mobile.
            browser.close()
            browser=p.chromium.launch(args=args)
            mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
            mobile.route('https://**/*',lambda r:r.continue_() if urlsplit(r.request.url).netloc==urlsplit(base).netloc else r.abort())
            # Explicit lightweight route tests the low-power renderer on every build.
            mobile.goto(base+'?detail=proxy',wait_until='domcontentloaded',timeout=120000)
            expect(mobile.locator('#asset-loading')).to_be_hidden(timeout=90000)
            expect(mobile.locator('#scene canvas')).to_be_visible()
            expect(mobile.locator('#asset-status')).to_contain_text('Lightweight model',timeout=90000)
            mobile.wait_for_timeout(1000)
            mobile.screenshot(path='concept-mobile-webgl.png',timeout=120000,animations='disabled')
            box=mobile.locator('#scene').bounding_box()
            img=Image.open(BytesIO(mobile.screenshot(clip=box,timeout=120000))).convert('RGB')
            red=sum(r>85 and r>g*1.45 and r>b*1.35 for r,g,b in img.getdata())
            assert red>max(300,img.width*img.height*.002), ('mobile webgl',red,img.size)
            mobile.close()
        browser.close()
finally:
 server.shutdown();server.server_close()
