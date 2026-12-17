"""Privacy regression test with synthetic fixtures and intercepted network.

No real reader content or translation-provider request is used.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0),
                             partial(QuietHandler, directory=ROOT / "www"))
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
sent = []

def intercept(route):
    request = route.request
    if request.url == origin + "/api/mobile-translate":
        assert request.method == "POST"
        payload = request.post_data_json
        assert isinstance(payload.get("text"), str)
        sent.append(payload["text"])
        route.fulfill(json={"text": "Translated: " + payload["text"]})
    elif request.url.startswith(origin + "/"):
        route.continue_()
    elif "/rest/v1/" in request.url:
        route.fulfill(json=[], headers={"access-control-allow-origin": "*"})
    else:
        route.abort()

def wait_for_translation(page):
    expect(page.get_by_text("Editorial content translated automatically.", exact=True)).to_be_visible(timeout=30000)

try:
    with sync_playwright() as p:
        executable = os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE')
        browser = p.chromium.launch(**({'executable_path': executable} if executable else {}))
        context = browser.new_context(service_workers="block", viewport={"width": 402, "height": 874})
        context.route("**/*", intercept)
        page = context.new_page()
        page.goto(origin + "/", wait_until="domcontentloaded")
        page.wait_for_function("typeof pending !== 'undefined' && !pending.has(iso())", timeout=60000)
        page.evaluate("""() => {
          const records = [
            [{section_key:'daily_word', title:'EDITORIAL_WORD_TITLE_FIXTURE', body:'EDITORIAL_WORD_BODY_FIXTURE'}],
            [{id:'historical-test', headline:'EDITORIAL_HISTORY_TITLE_FIXTURE', body:'EDITORIAL_HISTORY_BODY_FIXTURE',
              country_scope:'turkiye', category:'EDITORIAL_CATEGORY_FIXTURE',
              displaySources:[{label:'SOURCE_LINK_LABEL_FIXTURE',url:'https://example.invalid/source'}]}],
            [],
            [{id:'story-test',user_id:'member-test',nickname:'READER_NICKNAME_FIXTURE',
              title:'READER_STORY_TITLE_FIXTURE',body:'READER_STORY_BODY_FIXTURE',category:'fixture',created_at:'2026-12-17'}],
            [], [], [], [], [],
            [{id:'photo-test',user_id:'member-test',display_name:'READER_PHOTO_NAME_FIXTURE',
              caption:'READER_PHOTO_CAPTION_FIXTURE',visual_type:'photo'}]
          ];
          editionCache.set(iso(), records.map(value => ({status:'fulfilled',value})));
          en=true; page='home'; render();
        }""")
        wait_for_translation(page)
        reader = page.locator('section[data-translation-scope="reader"]')
        expect(reader).to_have_count(2)
        for original in (
            "READER_STORY_TITLE_FIXTURE", "READER_NICKNAME_FIXTURE",
            "READER_STORY_BODY_FIXTURE", "READER_PHOTO_NAME_FIXTURE",
            "READER_PHOTO_CAPTION_FIXTURE",
        ):
            expect(reader.filter(has_text=original)).to_have_count(1)
        assert any("EDITORIAL_WORD_TITLE_FIXTURE" in text for text in sent), sent
        assert not any("READER_" in text for text in sent), sent
        before = len(sent)
        page.evaluate("page='detail';selected=15;render()")
        expect(page.get_by_text("Reader contributions are shown in their original language.", exact=True)).to_be_visible()
        expect(page.locator("article h2")).to_have_text("READER_STORY_TITLE_FIXTURE")
        expect(page.locator('article [data-translation-scope="reader"]')).to_contain_text("READER_NICKNAME_FIXTURE")
        page.wait_for_timeout(700)
        assert len(sent) == before, sent
        page.evaluate("page='detail';selected=0;render()")
        wait_for_translation(page)
        expect(page.locator("article h2")).to_have_text("Translated: EDITORIAL_HISTORY_TITLE_FIXTURE")
        assert any("EDITORIAL_HISTORY_BODY_FIXTURE" in text for text in sent)
        expect(page.locator('article a[href="https://example.invalid/source"]')).to_have_text("SOURCE_LINK_LABEL_FIXTURE ↗")
        assert not any("SOURCE_LINK_LABEL_FIXTURE" in text for text in sent)
        page.evaluate("page='explore';render()")
        wait_for_translation(page)
        for tile in page.locator('.preview[data-translation-scope="reader"]').all():
            assert not tile.inner_text().startswith("Translated:")
        assert not any("READER_" in text for text in sent), sent
        assert page.evaluate("[sectionTranslationScope(-1), sectionTranslationScope(15), sectionTranslationScope(16)]") == ["none", "reader", "none"]
        print(f"PASS: intercepted {len(sent)} synthetic editorial requests; no reader text or source-link label transmitted.")
        context.close()
        browser.close()
finally:
    server.shutdown()
