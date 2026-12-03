"""Chromium smoke tests against the static site; local Three.js assets required."""
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect

def run():
    target = os.environ.get('APEX_SITE_URL')
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()
    base = target or f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--disable-webgl"])
            page = browser.new_page()
            page.route('https://**/*', lambda route: route.continue_() if target and route.request.url.startswith(base) else route.abort())
            page.set_default_timeout(30000)
            page.goto(base, wait_until="domcontentloaded")
            expect(page).to_have_title("APEX — F1 Engineering & Gesture Lab")
            expect(page.locator("#scene svg")).to_be_visible()
            expect(page.locator("#mode")).to_contain_text("SOFTWARE 3D")
            expect(page.locator("#finish")).to_have_value("material")
            expect(page.locator("#asset-loading")).to_be_hidden(timeout=60000)
            expect(page.locator("#asset-status")).to_contain_text("Lightweight model")
            page.locator("#scene").screenshot(path="car-visual-preview.png")
            page.locator("#exploded").click()
            expect(page.locator("#amount")).to_have_text("100%")
            page.locator("#assembled").click()
            expect(page.locator("#amount")).to_have_text("0%")
            page.locator('nav [data-tab="engineering"]').click()
            expect(page.locator("#engineering")).to_be_visible()
            page.locator('nav [data-tab="track"]').click()
            expect(page.locator("#sector-form")).to_be_visible()
            expect(page.locator("#sector-status")).to_contain_text("Synthetic sample data")
            page.locator("#sector-form button").click()
            expect(page.locator("#sector-results")).to_be_visible()
            expect(page.locator("#sector-results caption")).to_contain_text("Synthetic")
            page.route("**/data/monza-sector-fixture.json", lambda route: route.abort())
            page.reload(wait_until="domcontentloaded")
            page.locator('nav [data-tab="track"]').click()
            expect(page.locator("#sector-retry")).to_be_visible()
            page.unroute("**/data/monza-sector-fixture.json")
            page.locator("#sector-retry").click()
            expect(page.locator("#sector-form")).to_be_visible()
            page.locator("#track-filter").select_option("layouts")
            expect(page.locator("#track-select option").first).to_be_attached()
            options = page.locator("#track-select option").evaluate_all("(nodes) => nodes.map(n => ({value:n.value,label:n.textContent}))")
            assert len(options) > 1
            for option in options[:2]:
                page.locator("#track-select").select_option(option["value"])
                expect(page.locator("#track-name")).to_have_text(option["label"])
                expect(page.locator("#track-unavailable")).to_be_hidden()
            mobile = browser.new_page(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
            mobile.goto(base, wait_until="domcontentloaded")
            expect(mobile.locator("#scene svg")).to_be_visible()
            mobile.locator('nav [data-tab="track"]').tap()
            expect(mobile.locator("#sector-form")).to_be_visible()
            expect(mobile.locator("#sector-status")).to_contain_text("Synthetic sample data")
            mobile.locator("#sector-form button").tap()
            expect(mobile.locator("#sector-results")).to_be_visible()
            mobile.close()
            for width in (360,390,768,1440):
                layout = browser.new_page(viewport={"width":width,"height":900})
                layout.goto(base, wait_until="domcontentloaded")
                expect(layout.locator("#scene svg")).to_be_visible()
                for tab in ("explore","engineering","track","physics-lap","race-engineering","lab"):
                    layout.locator(f'nav [data-tab="{tab}"]').click()
                    expect(layout.locator(f"#{tab}")).to_be_visible()
                    if tab == "track":
                        expect(layout.locator("#sector-form")).to_be_visible()
                    layout.evaluate("document.fonts.ready")
                    sizes = layout.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
                    assert sizes[0] <= sizes[1]+1, f"Horizontal overflow: {width}px {tab}: {sizes}"
                layout.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    run()
