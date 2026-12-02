"""Chromium smoke tests against the static site; external CDN required."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect

def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="dist"))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--disable-webgl"])
            page = browser.new_page()
            page.set_default_timeout(30000)
            page.goto(f"http://127.0.0.1:{server.server_port}/", wait_until="domcontentloaded")
            expect(page).to_have_title("APEX — F1 Engineering & Gesture Lab")
            expect(page.locator("#scene svg")).to_be_visible()
            expect(page.locator("#mode")).to_contain_text("SOFTWARE 3D")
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
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    run()
