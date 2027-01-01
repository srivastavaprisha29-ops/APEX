"""Synthetic camera and controllable landmarks exercise real browser input and graphics."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

MOCK = """
export const FilesetResolver={forVisionTasks:async()=>({})};
export const HandLandmarker={createFromOptions:async()=>({detectForVideo(){
const state=window.__gestureFixture??={calls:0,hands:[{x:.3,side:'Left',pose:'open'},{x:.7,side:'Right',pose:'open'}]};
state.calls++;
const hand=({x,pose})=>{const h=Array.from({length:21},()=>({x,y:.7,z:0}));h[0]={x,y:.8,z:0};h[9]={x,y:.6,z:0};for(const i of [8,12,16,20])h[i]={x,y:pose==='fist'?.7:.35,z:0};h[4]={x:x+(pose==='pinch'?.01:.15),y:h[8].y,z:0};return h};
return {landmarks:state.hands.map(hand),handedness:state.hands.map(h=>[{categoryName:h.side,score:.95}])};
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
            page.goto(os.environ.get("APEX_SITE_URL",f"http://127.0.0.1:{server.server_port}/"),wait_until="domcontentloaded")
            expect(page.locator("#scene svg")).to_be_visible()
            expect(page.locator("#asset-loading")).to_be_hidden(timeout=90000)
            page.locator("#camera-settings").evaluate("(el)=>el.open=true")
            page.locator("#camera").click()
            expect(page.locator("#viewport.camera-active.spatial-studio")).to_be_visible(timeout=30000)
            expect(page.locator("#spatial-tools")).to_be_visible()
            expect(page.locator("#spatial-operation")).to_have_value("independent")
            expect(page.locator("#tracking-status")).to_contain_text("2 hands tracked")
            expect(page.locator("#hand-cursor")).to_be_visible()
            def hands(*items):
                target=page.evaluate("(hands)=>{const s=window.__gestureFixture;s.hands=hands;return s.calls+5}",list(items))
                page.wait_for_function("(target)=>window.__gestureFixture.calls>=target",arg=target,timeout=15000)
            def pair(a,b,pose="open",side2="Right"):
                hands({"x":a,"side":"Left","pose":pose},{"x":b,"side":side2,"pose":pose})
            def yellow():
                return page.locator("#stage-hands").evaluate("""c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>150&&d[i+1]>160&&d[i+2]<150&&d[i+3]>100)n++;return n}""")
            assert yellow()>50,"No yellow landmark pixels in HUD"
            page.locator("#spatial-operation").select_option("zoom")
            pair(.3,.65)
            expect(page.locator("#hand-cursor")).to_be_hidden()
            expect(page.locator("#gesture-state")).to_contain_text("SCALE")
            def scale():
                return page.locator("#gesture-state").evaluate("e=>Number(e.textContent.match(/(\\d+)% scale/)[1])")
            baseline=scale()
            for a,b in [(.27,.69),(.24,.73),(.21,.77),(.18,.81),(.15,.85)]:pair(a,b)
            expect(page.locator("#gesture-state")).to_contain_text("SCALE")
            assert scale()>baseline,(baseline,scale())
            pair(.15,.85,"fist")
            expect(page.locator("#gesture-state")).to_contain_text("Show two open palms")
            page.locator("#spatial-operation").select_option("assembly")
            pair(.3,.65,"pinch")
            for a,b in [(.27,.70),(.24,.75),(.21,.80),(.18,.85)]:pair(a,b,"pinch")
            opened=int(page.locator("#amount").inner_text().rstrip("%"))
            assert opened>0,opened
            for a,b in [(.21,.80),(.24,.75),(.27,.70),(.30,.65)]:pair(a,b,"pinch")
            closed=int(page.locator("#amount").inner_text().rstrip("%"))
            assert closed<opened,(opened,closed)
            if closed==0:expect(page.locator("#assembled")).to_have_class("selected")
            page.locator("#spatial-operation").select_option("independent")
            pair(.3,.7)
            expect(page.locator("#hand-cursor")).to_be_visible()
            pair(.48,.51,side2="Left")
            expect(page.locator("#tracking-status")).to_contain_text("role uncertain")
            expect(page.locator("#hand-cursor")).to_be_hidden()
            assert yellow()>50,"Ambiguous roles hid tracked landmarks"
            hands()
            expect(page.locator("#tracking-status")).to_contain_text("No hands detected")
            assert yellow()==0,"Stale landmark pixels after hand loss"
            pair(.3,.7)
            expect(page.locator("#hand-cursor")).to_be_visible()
            page.locator("#overlay-hands").uncheck()
            assert yellow()==0
            page.locator("#overlay-hands").check()
            page.wait_for_function("window.__gestureFixture.calls>0")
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
            calls=page.evaluate("window.__gestureFixture.calls")
            page.wait_for_timeout(300)
            assert page.evaluate("window.__gestureFixture.calls")==calls,"Tracking continued after stop"
            page.locator("#camera").click()
            expect(page.locator("#viewport.camera-active")).to_be_visible(timeout=30000)
            expect(page.locator("#hand-cursor")).to_be_visible()
            page.locator("#spatial-exit").click()
            # Cancel a pending camera request; a late stream must be stopped.
            page.evaluate("""()=>{const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async opts=>{const stream=await original(opts);window.__lateCamera=stream;await new Promise(resolve=>window.__releaseCamera=resolve);return stream}}""")
            page.locator("#camera").click()
            page.wait_for_function("typeof window.__releaseCamera==='function'")
            expect(page.locator("#camera")).to_have_text("Cancel camera setup")
            page.locator("#camera").click()
            page.evaluate("window.__releaseCamera()")
            page.wait_for_function("window.__lateCamera.getTracks().every(t=>t.readyState==='ended')")
            expect(page.locator("#spatial-tools")).to_be_hidden()
            assert page.locator("#video").evaluate("v=>v.srcObject===null")
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
if __name__=="__main__":run()
