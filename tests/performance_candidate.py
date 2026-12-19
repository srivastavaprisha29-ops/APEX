import gzip, time, statistics
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from PIL import Image
import numpy as np
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
asset=Path('dist/models/car.glb.gz')
original=asset.read_bytes()
candidate=gzip.compress(Path('dist/models/car-surface-preview.glb').read_bytes(),mtime=0)
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    images={}
    for mode in ('original','candidate'):
        asset.write_bytes(original if mode=='original' else candidate)
        times=[]
        for trial in range(3):
            page=browser.new_page(viewport={'width':1440,'height':1000})
            session=page.context.new_cdp_session(page)
            session.send('Network.enable')
            session.send('Network.setCacheDisabled',{'cacheDisabled':True})
            session.send('Network.emulateNetworkConditions',{'offline':False,'latency':40,'downloadThroughput':2500000,'uploadThroughput':1250000})
            start=time.monotonic()
            page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
            expect(page.locator('#asset-status')).to_contain_text('Full-detail licensed model loaded.',timeout=90000)
            times.append(time.monotonic()-start)
            if trial==0:
                page.locator('#scene').screenshot(path=f'performance-{mode}.png',timeout=120000)
                images[mode]=np.asarray(Image.open(f'performance-{mode}.png').convert('RGB')).astype(float)
            page.close()
        print(mode,'median seconds',statistics.median(times),flush=True)
    assert images['original'].shape==images['candidate'].shape
    print('Unaligned screenshot mean absolute pixel difference',np.mean(np.abs(images['original']-images['candidate']))/255)
    browser.close()
finally:
 asset.write_bytes(original)
 server.shutdown();server.server_close()
