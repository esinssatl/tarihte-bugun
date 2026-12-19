"""Capture review-only screenshots from the real mobile web source.

No substituted content or design mockups. Browser screenshots are not native
device screenshots; inspect them before submitting anything to a store.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
import struct
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "store-screenshot-drafts"
OUT.mkdir(exist_ok=True)
DEVICES = {
    "iphone-69": (440, 956, 3, (1320, 2868)),
    "iphone-medium": (402, 874, 3, (1206, 2622)),
    "ipad-13": (1032, 1376, 2, (2064, 2752)),
    "android-phone": (360, 640, 3, (1080, 1920)),
}
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=ROOT / "www"))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
results = []

def capture(page, device, locale, name, dims):
    target = OUT / device / locale / f"{name}.png"
    target.parent.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(target), animations="disabled", omit_background=False)
    with target.open("rb") as png:
        assert png.read(8) == b"\x89PNG\r\n\x1a\n"
        png.read(8)
        width, height = struct.unpack(">II", png.read(8))
        # Skip bit depth; inspect PNG color type. Chromium should emit RGB.
        png.read(1)
        color_type = png.read(1)[0]
    assert (width, height) == dims, (target.name, width, height)
    if color_type != 2:
        from PIL import Image
        with Image.open(target) as src:
            rgb = src.convert("RGB")
        rgb.save(target)
    results.append({"file": str(target.relative_to(OUT)), "pixels": [width, height]})

def settle(page):
    # Wait until actual source requests finish. A rejected source is not
    # replaced with invented records; the app's own error treatment is used.
    page.wait_for_function("typeof pending !== 'undefined' && !pending.has(iso())", timeout=90000)
    page.evaluate("document.fonts.ready")

try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for device, (w, h, scale, dims) in DEVICES.items():
            context = browser.new_context(viewport={"width": w, "height": h},
                device_scale_factor=scale, is_mobile=True, has_touch=True,
                locale="tr-TR", timezone_id="Europe/Istanbul")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url, wait_until="domcontentloaded")
            expect(page.locator("header h1")).to_have_text("Tarihte Bugün")
            settle(page)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            capture(page, device, "tr", "01-ana-sayfa", dims)
            page.locator("#nav button").nth(1).click()
            expect(page.locator("input[type=date]")).to_be_visible()
            day = page.locator("input[type=date]").input_value()
            page.locator(".date .round").last.click()
            assert page.locator("input[type=date]").input_value() != day
            page.locator(".date .round").first.click()
            assert page.locator("input[type=date]").input_value() == day
            settle(page)
            capture(page, device, "tr", "02-takvim", dims)
            page.locator("#nav button").nth(2).click()
            expect(page.locator("#explore-title")).to_be_visible()
            page.locator("#explore-title").scroll_into_view_if_needed()
            page.wait_for_timeout(450)
            capture(page, device, "tr", "03-kesfet", dims)
            page.locator("#nav button").first.click()
            page.locator(".tile.history").first.click()
            expect(page.locator("article")).to_be_visible()
            settle(page)
            page.locator("button.detail").click()
            expect(page.locator("button.detail")).to_contain_text("Kaydedildi")
            page.locator("#nav button").nth(3).click()
            expect(page.locator("#view h1")).to_have_text("Kaydedilenler")
            expect(page.locator("#view button.detail")).to_have_count(1)
            capture(page, device, "tr", "04-kaydedilenler", dims)
            page.reload(wait_until="domcontentloaded")
            settle(page)
            page.locator("#nav button").nth(3).click()
            expect(page.locator("#view button.detail")).to_have_count(1)
            page.locator("#lang").click()
            expect(page.get_by_role("dialog", name="Translate articles?")).to_be_visible()
            page.get_by_role("button", name="Continue without translation", exact=True).click()
            expect(page.locator("#view h1")).to_have_text("Saved")
            capture(page, device, "en", "01-saved", dims)
            page.locator("#nav button").nth(1).click()
            expect(page.locator("header h1")).to_have_text("Today in History")
            capture(page, device, "en", "02-calendar", dims)
            page.locator("#settings-label").click()
            expect(page.locator("#view h1")).to_have_text("Settings")
            expect(page.locator("#view h2").first).to_have_text("Optional editorial translation")
            capture(page, device, "en", "03-settings", dims)
            # Verify the direct source link without visiting it or deleting any account.
            delete_url = "https://4mevsimsarkilar-star.github.io/tarihte-bugun/uye-paneli.html#close-member-account"
            expect(page.locator("#account-deletion-link")).to_have_attribute("href", delete_url)
            # Exercise device-only clearing with this isolated browser context's test records.
            page.evaluate("hiddenReaders.set('fixture-test-reader','Test fixture'); persistHiddenReaders()")
            page.once("dialog", lambda d: d.dismiss())
            page.locator("#clear-device-data").click()
            assert page.evaluate("saved.length === 1 && hiddenReaders.has('fixture-test-reader')")
            page.once("dialog", lambda d: d.accept())
            page.locator("#clear-device-data").click()
            expect(page.locator("#device-data-status")).to_contain_text("cleared from this device")
            assert page.evaluate("saved.length === 0 && hiddenReaders.size === 0 && localStorage.getItem('saved') === null && localStorage.getItem(hiddenReadersKey) === null && localStorage.lang === 'en'")
            # Verify the report link opens a correctly escaped email draft, without sending.
            report = page.evaluate("""() => {
                const div = document.createElement('div');
                div.innerHTML = reportControl({id: 'fixture&cc=invalid@example.test'}, 'photo');
                return div.querySelector('a').getAttribute('href');
            }""")
            assert report.startswith("mailto:editor.todayinhistory@gmail.com?subject=")
            assert "fixture%26cc%3Dinvalid%40example.test" in report
            page.get_by_role("link", name="Support page").click()
            expect(page.locator("#title")).to_have_text("Support and contact")
            expect(page.locator("#en .contact p a")).to_have_text("editor.todayinhistory@gmail.com")
            expect(page.locator("#en .contact .action")).to_have_attribute("href",
                "mailto:editor.todayinhistory@gmail.com?subject=Today%20in%20History%20-%20Support")
            expect(page.locator("#en [data-account-deletion]")).to_have_attribute("href", delete_url)
            page.locator("#tr-link").click()
            expect(page.locator("#title")).to_have_text("Destek ve iletişim")
            expect(page.locator("#tr [data-account-deletion]")).to_have_attribute("href", delete_url)
            expect(page.locator("#tr .contact p a")).to_have_text("editor.todayinhistory@gmail.com")
            capture(page, device, "tr", "05-destek", dims)
            page.locator("#en-link").click()
            expect(page.locator("#title")).to_have_text("Support and contact")
            capture(page, device, "en", "04-support", dims)
            page.locator("#back").click()
            expect(page.locator("header h1")).to_have_text("Today in History")
            assert not errors, errors
            context.close()
        browser.close()
finally:
    server.shutdown()
    (OUT / "capture-report.json").write_text(json.dumps({
        "type": "Chromium browser draft, not native iOS or Android",
        "translation": "English static interface screens only; live translation requires deployed endpoint",
        "source_commit": os.environ.get("GITHUB_SHA", "local"),
        "screenshots": results,
    }, indent=2), encoding="utf-8")
