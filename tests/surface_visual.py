"""Capture comparable views of the old and new geometry, without publishing either."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect

out=Path('visual-evidence')
out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--disable-webgl'])
        for width,height in [(1440,900),(390,844)]:
            for candidate in [False,True]:
                page=browser.new_page(viewport={'width':width,'height':height},is_mobile=width==390,has_touch=width==390)
                page.route('https://**/*',lambda route:route.abort())
                if candidate:
                    page.route('**/models/car-preview.glb',lambda route:route.fulfill(path='dist/models/car-surface-preview.glb',content_type='model/gltf-binary'))
                page.goto(base,wait_until='domcontentloaded')
                expect(page.locator('#asset-loading')).to_be_hidden(timeout=90000)
                expect(page.locator('#asset-status')).to_contain_text('Lightweight model')
                expect(page.locator('#scene svg path').first).to_be_attached()
                for view in ['perspective','side','top']:
                    page.locator(f'[data-view="{view}"]').click()
                    page.wait_for_timeout(1500)
                    page.locator('#scene').screenshot(path=str(out/f'{width}-{"candidate" if candidate else "old"}-{view}.png'),timeout=90000)
                page.locator('#exploded').click()
                expect(page.locator('#amount')).to_have_text('100%')
                page.wait_for_timeout(1500)
                page.locator('#scene').screenshot(path=str(out/f'{width}-{"candidate" if candidate else "old"}-exploded.png'),timeout=90000)
                page.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
