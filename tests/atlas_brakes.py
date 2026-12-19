from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
    expect(page.locator('#atlas-view canvas')).to_have_count(0)
    page.locator('nav [data-tab=atlas]').click()
    expect(page.locator('#atlas-view')).to_have_attribute('data-rendered','true',timeout=60000)
    assert int(page.locator('#atlas-view').get_attribute('data-triangles')) > 5000
    for part in ['disc','caliper','pads','hub','duct']:
        page.locator('#atlas-part').select_option(part)
        expect(page.locator('#atlas-detail')).not_to_be_empty()
    page.locator('#atlas-spread').evaluate("(e)=>{e.value=2;e.dispatchEvent(new Event('input'))}")
    expect(page.locator('#atlas-view')).to_have_attribute('data-explosion','2')
    page.locator('#atlas-force').evaluate("(e)=>{e.value=20000;e.dispatchEvent(new Event('input'))}")
    expect(page.locator('#atlas-result')).to_contain_text('960 N·m')
    page.locator('#atlas-system').select_option('suspension')
    for part in ['upper','lower','pushrod','rocker','damper','rack','upright']:
        page.locator('#atlas-part').select_option(part)
        expect(page.locator('#atlas-detail')).not_to_be_empty()
    page.locator('#atlas-focus').click()
    page.locator('#atlas-reset-view').click()
    page.locator('#atlas-isolate').check()
    expect(page.locator('#atlas-view')).to_have_attribute('data-visible-parts','1')
    page.locator('#atlas-isolate').uncheck()
    expect(page.locator('#atlas-view')).to_have_attribute('data-visible-parts','7')
    expect(page.locator('#atlas-spring-result')).to_contain_text('1536 N')
    page.locator('#atlas-system').select_option('brakes')
    expect(page.locator('#atlas-part option')).to_have_count(5)
    page.locator('#atlas-return').click()
    expect(page.locator('#atlas')).to_be_hidden()
    expect(page.locator('#explore')).to_be_visible()
    page.locator('nav [data-tab=atlas]').click()
    expect(page.locator('#atlas-view canvas')).to_have_count(1)
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_function("document.querySelector('#atlas-view canvas').clientWidth <= document.querySelector('#atlas-view').clientWidth")
    page.locator('#atlas-view').screenshot(path='atlas-brakes.png',timeout=60000)
    assert not errors,errors
    browser.close()
finally:
 server.shutdown();server.server_close()
