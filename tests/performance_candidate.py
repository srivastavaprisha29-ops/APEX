import time, statistics
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from PIL import Image
import numpy as np
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
assets={'original':Path('dist/models/car.glb.gz'),'candidate':Path('dist/models/car-surface-preview.glb.gz')}
status={'original':'Full-detail licensed model loaded.','candidate':'Fast-detail licensed model loaded.'}
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    images={}
    sizes={}
    medians={}
    for mode in ('original','candidate'):
        sizes[mode]=assets[mode].stat().st_size
        times=[]
        for trial in range(3):
            page=browser.new_page(viewport={'width':1440,'height':1000})
            session=page.context.new_cdp_session(page)
            session.send('Network.enable')
            session.send('Network.setCacheDisabled',{'cacheDisabled':True})
            session.send('Network.emulateNetworkConditions',{'offline':False,'latency':40,'downloadThroughput':2500000,'uploadThroughput':1250000})
            requested=[]
            page.on('request',lambda req:requested.append(req.url))
            start=time.monotonic()
            detail='full' if mode=='original' else 'fast'
            page.goto(f'http://127.0.0.1:{server.server_port}/?detail={detail}',wait_until='domcontentloaded')
            expect(page.locator('#asset-status')).to_contain_text(status[mode],timeout=90000)
            assert any(u.endswith('/'+assets[mode].name) for u in requested)
            other='candidate' if mode=='original' else 'original'
            assert not any(u.endswith('/'+assets[other].name) for u in requested), 'Unexpected model download'
            times.append(time.monotonic()-start)
            if trial==0:
                page.locator('#reset').evaluate('(e)=>e.click()')
                page.mouse.move(0,0)
                page.locator('#scene').evaluate("(e)=>e.scrollIntoView({block:'center',behavior:'instant'})")
                page.wait_for_timeout(1500)
                box=page.locator('#scene').bounding_box(timeout=60000)
                assert box and box['width']>0 and box['height']>0
                page.screenshot(clip=box,path=f'performance-{mode}.png',timeout=120000,animations='disabled')
                images[mode]=np.asarray(Image.open(f'performance-{mode}.png').convert('RGB')).astype(float)
            page.close()
        medians[mode]=statistics.median(times)
        print(mode,'median seconds',medians[mode],'gzip bytes',sizes[mode],flush=True)
    assert images['original'].shape==images['candidate'].shape
    a,b=images['original'],images['candidate']
    mae=float(np.mean(np.abs(a-b))/255)
    # Exclude side panels, colour swatches and toolbar from the paint test.
    h,w=a.shape[:2]
    roi=(slice(int(h*.18),int(h*.79)),slice(int(w*.20),int(w*.77)))
    def red_mask(im):
        r,g,b=im[:,:,0],im[:,:,1],im[:,:,2]
        return (r>85)&(r>g*1.45)&(r>b*1.35)
    ma,mb=red_mask(a[roi]),red_mask(b[roi])
    union=np.logical_or(ma,mb)
    iou=float(np.logical_and(ma,mb).sum()/max(1,union.sum()))
    paint_ratio=float(mb.sum()/max(1,ma.sum()))
    paint_mae=float(np.mean(np.abs(a[roi][union]-b[roi][union]))/255) if union.any() else 1.0
    print('Reset-view RGB MAE',mae,'paint mask IoU',iou,'paint coverage ratio',paint_ratio,'paint RGB MAE',paint_mae,flush=True)
    diff=np.clip(np.abs(a-b)*4,0,255).astype(np.uint8)
    Image.fromarray(diff).save('performance-difference.png')
    import json
    gates={'minimum_paint_pixels':3000,'minimum_paint_iou':.90,'paint_ratio_range':[.90,1.10],'maximum_paint_mae':.08,'maximum_scene_mae':.02}
    Path('performance-report.json').write_text(json.dumps({'median_seconds':medians,'gzip_bytes':sizes,'reset_view_rgb_mae':mae,'paint_mask_iou':iou,'paint_coverage_ratio':paint_ratio,'paint_rgb_mae':paint_mae,'paint_pixels':{'original':int(ma.sum()),'candidate':int(mb.sum())},'visual_gates':gates,'visual_review_required':True},indent=2))
    assert ma.sum()>=gates['minimum_paint_pixels'] and mb.sum()>=gates['minimum_paint_pixels'], 'Missing painted vehicle in central viewport'
    assert iou>=gates['minimum_paint_iou'], f'Paint shape/colour regression (IoU={iou:.3f})'
    assert .90<=paint_ratio<=1.10, f'Paint coverage regression ({paint_ratio:.3f})'
    assert paint_mae<=gates['maximum_paint_mae'], f'Paint shading regression ({paint_mae:.3f})'
    assert mae<=gates['maximum_scene_mae'], f'Scene visual regression ({mae:.3f})'
    assert medians['candidate']<medians['original'], 'Candidate failed to improve measured load time'
    # Real default route, explicit upgrade and return to fast detail.
    page=browser.new_page(viewport={'width':1440,'height':1000})
    base=f'http://127.0.0.1:{server.server_port}/'
    page.goto(base,wait_until='domcontentloaded')
    expect(page.locator('#asset-status')).to_contain_text(status['candidate'],timeout=90000)
    page.locator('#model-detail').select_option('full')
    expect(page.locator('#asset-status')).to_contain_text(status['original'],timeout=90000)
    page.locator('#model-detail').select_option('fast')
    expect(page.locator('#asset-status')).to_contain_text(status['candidate'],timeout=90000)
    page.close()
    # A missing candidate must automatically fall back to the original.
    page=browser.new_page(viewport={'width':1440,'height':1000})
    page.route('**/models/car-surface-preview.glb.gz',lambda r:r.fulfill(status=404,body='missing'))
    page.goto(base,wait_until='domcontentloaded')
    expect(page.locator('#asset-status')).to_contain_text(status['original'],timeout=90000)
    page.close()
    browser.close()
finally:
 server.shutdown();server.server_close()
