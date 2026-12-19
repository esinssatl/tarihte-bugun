"""Check the countdown against isolated source fixtures, without using real reader data."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=ROOT / "www"))
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
managed = []
calendar_requests = []
unavailable = False

def intercept(route):
    url = urlparse(route.request.url)
    if route.request.url.startswith(origin + "/"):
        route.continue_()
    elif "/rest/v1/" in url.path:
        params = parse_qs(url.query)
        if url.path.endswith("/daily_content") and params.get("section_key") == ["eq.special_day"]:
            calendar_requests.append(params)
            if unavailable:
                route.fulfill(status=503, json={"message":"fixture unavailable"})
            else:
                route.fulfill(json=managed, headers={"access-control-allow-origin":"*"})
        else:
            route.fulfill(json=[], headers={"access-control-allow-origin":"*"})
    else:
        route.abort()

def settle(page):
    page.wait_for_function("typeof pending !== 'undefined' && !pending.has(iso())", timeout=60000)

try:
    with sync_playwright() as p:
        executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
        browser = p.chromium.launch(**({"executable_path": executable} if executable else {}))
        context = browser.new_context(service_workers="block", viewport={"width":360,"height":780}, timezone_id="America/New_York")
        context.route("**/*", intercept)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + "/", wait_until="domcontentloaded")
        page.evaluate("pick('2026-12-16')")
        settle(page)
        expect(page.locator(".special-countdown-name")).to_have_text("Yılbaşı")
        expect(page.locator(".special-countdown-days")).to_have_text("16 gün kaldı")
        assert calendar_requests and calendar_requests[-1]["status"] == ["in.(published,archived)"]
        page.locator("#special-countdown summary").click()
        expect(page.locator(".special-days-list li")).to_have_count(6)
        expect(page.locator(".special-day-row").first).to_contain_text("1 Ocak 2027")
        page.locator(".date .round").last.click()
        settle(page)
        expect(page.locator(".special-countdown-days")).to_have_text("15 gün kaldı")
        expect(page.locator("#special-countdown")).to_have_attribute("open","")
        page.locator("#lang").click()
        page.get_by_role("button", name="Continue without translation", exact=True).click()
        expect(page.locator(".special-countdown-name")).to_have_text("New Year's Day")
        expect(page.locator(".special-countdown-days")).to_have_text("15 days left")
        page.locator("#nav button").nth(1).click()
        expect(page.locator("#special-countdown")).to_be_visible()
        page.evaluate("pick('2027-01-01')")
        settle(page)
        expect(page.locator(".special-countdown-days")).to_have_text("Today")
        page.evaluate("pick('2027-05-08')")
        settle(page)
        expect(page.locator(".special-countdown-name")).to_have_text("Mother's Day")
        expect(page.locator(".special-countdown-days")).to_have_text("1 day left")
        managed.extend([
            {"content_date":"2026-12-20","title":"<img src=x> Editor fixture","status":"published","body":"Önemli gün"},
            {"content_date":"2027-01-01","title":"Yılbaşı","status":"archived"},
            {"content_date":"2026-12-19","title":"Draft fixture","status":"draft"},
        ])
        page.evaluate("editionCache.delete('2026-12-18'); pick('2026-12-18')")
        settle(page)
        expect(page.locator(".special-countdown-name")).to_have_text("<img src=x> Editor fixture")
        expect(page.locator(".special-countdown-days")).to_have_text("2 days left")
        expect(page.locator("#special-countdown img")).to_have_count(0)
        assert "New Year's Day" not in page.locator(".special-days-list").inner_text()
        assert "Draft fixture" not in page.locator(".special-days-list").inner_text()
        unavailable = True
        page.evaluate("editionCache.delete('2026-12-19'); pick('2026-12-19')")
        settle(page)
        expect(page.locator(".special-countdown-name")).to_have_text("New Year's Day")
        expect(page.locator(".special-day-note")).to_contain_text("Editor updates may be unavailable")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors
        print("PASS: source calendar request, selected-date countdown, six-item expansion, both languages, editor overrides, archival, offline fallback and narrow display.")
        context.close()
        browser.close()
finally:
    server.shutdown()
