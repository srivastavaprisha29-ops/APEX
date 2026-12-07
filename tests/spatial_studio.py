"""Synthetic camera and landmarks exercise the real browser camera lifecycle."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect

MOCK = """
export const FilesetResolver={forVisionTasks:async()=>({})};
export const HandLandmarker={createFromOptions:async()=>({detectForVideo(){
const hand=(x)=>{const h=Array.from({length:21},()=>({x,y:.7,z:0}));h[0]={x,y:.8,z:0};h[9]={x,y:.6,z:0};for(const i of [8,12,16,20])h[i]={x,y:.35,z:0};h[4]={x:x+.15,y:.35,z:0};return h};
return {landmarks:[hand(.3),hand(.7)],handedness:[[{categoryName:'Left'}],[{categoryName:'Right'}]]};
}})};
"""
def run():
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory="dist"))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--disable-webgl","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
            page=browser.new_page(permissions=["camera"],viewport={"width":1440,"height":900})
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.route("**/vision_bundle.mjs",lambda route:route.fulfill(status=200,content_type="text/javascript",headers={"Access-Control-Allow-Origin":"*"},body=MOCK))
            page.goto(f"http://127.0.0.1:{server.server_port}/",wait_until="domcontentloaded")
            expect(page.locator("#scene svg")).to_be_visible()
            page.locator("#camera-settings").evaluate("(el)=>el.open=true")
            page.locator("#camera").click()
            expect(page.locator("#viewport.camera-active.spatial-studio")).to_be_visible(timeout=30000)
            expect(page.locator("#spatial-tools")).to_be_visible()
            expect(page.locator("#spatial-operation")).to_have_value("auto")
            expect(page.locator("#hand-cursor")).to_be_hidden()
            page.locator("#spatial-operation").select_option("independent")
            expect(page.locator("#hand-cursor")).to_be_visible()
            page.locator("#spatial-operation").select_option("zoom")
            expect(page.locator("#hand-cursor")).to_be_hidden()
            page.locator("#spatial-operation").select_option("assembly")
            expect(page.locator("#hand-cursor")).to_be_hidden()
            page.locator("#spatial-operation").select_option("independent")
            expect(page.locator("#hand-cursor")).to_be_visible()
            page.locator("#spatial-background").click()
            expect(page.locator("#spatial-background")).to_have_attribute("aria-pressed","false")
            page.locator("#spatial-background").click()
            expect(page.locator("#spatial-background")).to_have_attribute("aria-pressed","true")
            page.locator("#viewport").screenshot(path="spatial-studio.png")
            page.locator("#spatial-exit").click()
            expect(page.locator("#spatial-tools")).to_be_hidden()
            expect(page.locator("#hand-cursor")).to_be_hidden()
            assert page.locator("#video").evaluate("(v)=>v.srcObject===null")
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
if __name__=="__main__":run()
