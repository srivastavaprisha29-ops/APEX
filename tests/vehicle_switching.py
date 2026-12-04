"""Exercise actual viewer selection with delayed and failed catalog requests."""
import asyncio
import os
from urllib.parse import urlsplit
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.async_api import async_playwright, expect

async def run(base):
    async with async_playwright() as p:
        browser=await p.chromium.launch(args=['--disable-webgl'])
        page=await browser.new_page()
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        async def filter_external(route):
            if urlsplit(route.request.url).netloc==urlsplit(base).netloc: await route.continue_()
            else: await route.abort()
        await page.route('https://**/*',filter_external)
        await page.goto(base,wait_until='domcontentloaded')
        await expect(page.locator('#asset-loading')).to_be_hidden(timeout=60000)
        selector=page.locator('#car-select')
        caption=page.locator('#stage-caption')
        first=asyncio.Event()
        released=asyncio.Event()
        count=0
        async def delayed(route):
            nonlocal count
            count+=1
            if count==1:
                first.set()
                await released.wait()
                try: await route.abort()
                except Exception: pass
            else: await route.continue_()
        pattern='**/models/vehicle-catalog.json'
        await page.route(pattern,delayed)
        await selector.select_option('rb19')
        await asyncio.wait_for(first.wait(),10)
        await selector.select_option('qvist')
        await expect(caption).to_contain_text('QVIST 2026 CONCEPT')
        released.set()
        await page.unroute(pattern,delayed)
        for _ in range(5):
            await selector.select_option('rb19')
            await selector.select_option('mcl38')
            await selector.select_option('qvist')
        await expect(selector).to_have_value('qvist')
        await expect(caption).to_contain_text('QVIST 2026 CONCEPT')
        await page.route(pattern,lambda route: route.abort())
        await selector.select_option('rb19')
        await expect(caption).to_contain_text('REPLICA UNAVAILABLE')
        await page.unroute(pattern)
        await selector.select_option('mcl38')
        await expect(caption).to_contain_text('PROFILE DATA ONLY')
        await expect(page.locator('#scene svg')).to_be_visible()
        assert not errors,errors
        await browser.close()
if __name__=='__main__':
    if os.environ.get('APEX_SITE_URL'):
        asyncio.run(run(os.environ['APEX_SITE_URL']))
        raise SystemExit(0)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
    Thread(target=server.serve_forever,daemon=True).start()
    try: asyncio.run(run(f'http://127.0.0.1:{server.server_port}/'))
    finally: server.shutdown();server.server_close()
