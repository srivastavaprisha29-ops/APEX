"""Chromium smoke tests against the static site; local Three.js assets required."""
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect

def run():
    target = os.environ.get("APEX_SITE_URL")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()
    base = target or f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--disable-webgl"])
            for width, height in [(320, 568), (360, 800), (390, 844), (430, 932), (844, 390)]:
                page = browser.new_page(viewport={"width": width,"height": height}, is_mobile=True, has_touch=True, device_scale_factor=1)
                page.route("https://**/*", lambda route: route.continue_() if target and route.request.url.startswith(base) else route.abort())
                page.goto(base, wait_until="domcontentloaded")
                expect(page.locator("#scene svg")).to_be_visible()
                expect(page.locator("#asset-loading")).to_be_hidden(timeout=60000)
                nav = page.locator("header nav")
                geometry = nav.evaluate("""nav => {
                  const buttons = [...nav.querySelectorAll('button')];
                  return {scrollWidth:nav.scrollWidth,clientWidth:nav.clientWidth,
                    tops:buttons.map(b=>Math.round(b.getBoundingClientRect().top)),
                    heights:buttons.map(b=>b.getBoundingClientRect().height)};
                }""")
                assert geometry["scrollWidth"] > geometry["clientWidth"], geometry
                assert len(set(geometry["tops"])) == 1, geometry
                assert min(geometry["heights"]) >= 44, geometry
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), width
                assert page.locator("#viewport").bounding_box()["width"] >= width - 34
                assert page.locator("#viewport").bounding_box()["height"] >= 340
                assert page.locator("#assembly-controls").evaluate("el => el.parentElement.id") == "mobile-assembly-slot"
                expect(page.locator("#exploded")).to_be_visible()
                expect(page.locator("#machine-panel")).not_to_have_attribute("open", "")
                expect(page.locator("#inspector-panel")).not_to_have_attribute("open", "")
                expect(page.locator("#viewer-extra-controls")).to_be_hidden()
                expect(page.locator("#gesture-state")).to_be_hidden()
                assert page.locator("#mobile-stage-meta").bounding_box()["y"] >= page.locator("#viewport").bounding_box()["y"] + page.locator("#viewport").bounding_box()["height"]
                assert page.locator("#fullscreen").bounding_box()["x"] >= page.locator(".view-presets").bounding_box()["x"] + page.locator(".view-presets").bounding_box()["width"] - 1
                if width in (320, 390, 430, 844):
                    page.screenshot(path=f"mobile-explore-{width}.png")
                if width == 390:
                    # Actual touch swipe through the rail, then tap a formerly offscreen section.
                    client = page.context.new_cdp_session(page)
                    r = nav.bounding_box()
                    y = r["y"] + 20
                    client.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":width-30,"y":y}]})
                    for x in range(width-50, 30, -30):
                        client.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":x,"y":y}]})
                        page.wait_for_timeout(30)
                    client.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
                    page.wait_for_function("document.querySelector('header nav').scrollLeft > 30")
                    nav.locator('[data-tab="engineering"]').tap()
                    expect(page.locator("#engineering")).to_be_visible()
                    expect(nav.locator('[data-tab="engineering"]')).to_have_attribute("aria-current", "page")
                    nav.locator('[data-tab="explore"]').tap()
                    expect(page.locator(".experience-heading h1")).to_have_text("Explore F1 engineering.")
                    # Same physical DOM controls preserve assembly state and event handlers.
                    page.locator("#exploded").tap()
                    expect(page.locator("#amount")).to_have_text("100%")
                    page.locator("#assembled").tap()
                    expect(page.locator("#amount")).to_have_text("0%")
                    page.locator("#machine-panel > summary").tap()
                    page.locator("#components button").first.tap()
                    expect(page.locator("#inspector-panel")).to_have_attribute("open", "")
                    expect(page.locator("#mobile-inspector-title")).not_to_have_text("")
                    page.locator("#inspector-panel").scroll_into_view_if_needed()
                    page.screenshot(path="mobile-inspector-390.png")
                    page.locator("#mobile-view-options summary").tap()
                    expect(page.locator("#wireframe")).to_be_visible()
                    expect(page.locator("#auto")).to_be_visible()
                    page.locator("#camera-settings summary").tap()
                    expect(page.locator("#camera")).to_be_visible()
                    # Fullscreen control remains inside the viewer.
                    page.locator("#fullscreen").tap()
                    expect(page.locator("#fullscreen")).to_have_attribute("aria-pressed", "true")
                    page.locator("#fullscreen").tap()
                    expect(page.locator("#fullscreen")).to_have_attribute("aria-pressed", "false")
                    for tab in ("track","engineering","physics-lap","race-engineering","atlas","lab"):
                        nav.locator(f'[data-tab="{tab}"]').tap()
                        expect(page.locator(f"#{tab}")).to_be_visible()
                        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), tab
                    nav.locator('[data-tab="explore"]').tap()
                    page.set_viewport_size({"width":1440,"height":900})
                    expect(page.locator("#assembly-controls")).to_be_visible()
                    assert page.locator("#assembly-controls").evaluate("el=>el.closest('aside') !== null")
                    assert page.locator("#camera-settings").evaluate("el=>el.closest('aside') !== null")
                    expect(page.locator("#viewer-extra-controls")).to_be_visible()
                    page.set_viewport_size({"width":390,"height":844})
                    assert page.locator("#assembly-controls").evaluate("el=>el.parentElement.id") == "mobile-assembly-slot"
                print(f"PASS mobile {width}x{height}")
                page.close()
            desktop = browser.new_page(viewport={"width":1440,"height":900})
            desktop.route("https://**/*", lambda route: route.continue_() if target and route.request.url.startswith(base) else route.abort())
            desktop.goto(base, wait_until="domcontentloaded")
            expect(desktop.locator("#scene svg")).to_be_visible()
            expect(desktop.locator("#viewer-extra-controls")).to_be_visible()
            expect(desktop.locator("#machine-panel")).to_have_attribute("open", "")
            assert desktop.locator("#machine-panel").evaluate("el=>getComputedStyle(el.closest('aside')).position") == "absolute"
            expect(desktop.locator("#mobile-assembly-slot")).to_be_hidden()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    run()
