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
        # English UI is independent of permission to send editorial text.
        expect(page.get_by_role("dialog", name="Translate articles?")).to_be_visible()
        expect(page.locator('#view > header')).to_be_visible()
        expect(page.locator('#view section[aria-label="Translation choices"]')).to_have_count(0)
        # Dismissing does not send data and the decision survives toggles and reloads.
        page.get_by_role("button", name="Continue without translation", exact=True).click()
        expect(page.get_by_role("dialog")).not_to_be_visible()
        assert page.evaluate("localStorage.getItem(translationConsentKey) === 'no'")
        page.evaluate("en=false; render(); en=true; render()")
        expect(page.get_by_role("dialog")).not_to_be_visible()
        page.wait_for_timeout(700)
        assert not sent, sent
        assert page.evaluate("translationConsent === false")
        page.evaluate("page='settings'; render()")
        expect(page.get_by_role("heading", name="Optional editorial translation")).to_be_visible()
        page.get_by_role("button", name="Enable editorial translation", exact=True).click()
        page.evaluate("page='home'; render()")
        wait_for_translation(page)
        assert page.locator("#view > header").count() == 1
        assert page.evaluate("document.querySelector('#view').firstElementChild.tagName === 'HEADER'")
        assert page.evaluate("localStorage.getItem(translationConsentKey) === 'yes'")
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
        page.evaluate("page='settings';render()")
        expect(page.get_by_role("link", name="Privacy policy ↗", exact=True)).to_have_attribute("href", "./privacy.html#en")
        page.get_by_role("button", name="Disable editorial translation", exact=True).click()
        expect(page.get_by_text("Translation permission disabled.", exact=True)).to_be_visible()
        assert page.evaluate("localStorage.getItem(translationConsentKey) === 'no' && translationCache.size === 0")
        before = len(sent)
        page.evaluate("page='detail';selected=0;render()")
        expect(page.locator("article h2")).to_have_text("EDITORIAL_HISTORY_TITLE_FIXTURE")
        expect(page.get_by_role("dialog")).not_to_be_visible()
        expect(page.get_by_text("Original Turkish content · optional translation disabled", exact=True)).to_be_visible()
        page.wait_for_timeout(700)
        assert len(sent) == before, sent
        page.evaluate("page='settings';render()")
        # Admin entry is a link only, never a local password form; preserve the trusted origin.
        admin = page.locator("#admin-login-link")
        expect(admin).to_have_text("Admin Login ↗")
        expect(admin).to_have_attribute("href", "https://4mevsimsarkilar-star.github.io/tarihte-bugun/admin-login.html")
        expect(admin).to_have_attribute("target", "_blank")
        expect(admin).to_have_attribute("rel", "noopener noreferrer")
        expect(page.locator(".admin-settings input, .admin-settings form")).to_have_count(0)
        page.locator("#lang").click()
        expect(admin).to_have_text("Yönetici Girişi ↗")
        page.locator("#lang").click()
        expect(admin).to_have_text("Admin Login ↗")
        page.evaluate("page='home';render()")
        expect(admin).to_have_count(0)
        page.evaluate("page='settings';render()")
        expect(admin).to_be_visible()
        print("PASS: bilingual Settings admin link uses the original trusted login with no app credential form.")
        # Reload while English and declined; never show the choice again or send text.
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("typeof pending !== 'undefined' && !pending.has(iso())", timeout=60000)
        expect(page.get_by_role("dialog")).not_to_be_visible()
        assert page.evaluate("translationDecision === 'no' && translationConsent === false")
        assert len(sent) == before, sent
        page.evaluate("page='settings';render()")
        page.locator("#privacy-policy-link").click()
        expect(page).to_have_url(origin + "/privacy.html#en")
        expect(page.locator("h1")).to_contain_text("Privacy Policy")
        expect(page.locator("#en")).to_contain_text("90 days")
        expect(page.locator("#tr")).to_contain_text("90 gün")
        print(f"PASS: intercepted {len(sent)} synthetic editorial requests; no reader text or source-link label transmitted.")
        context.close()
        # Fresh user: the explicit opt-in button and persisted affirmative choice.
        fresh = browser.new_context(service_workers="block", viewport={"width": 320, "height": 568})
        fresh.route("**/*", intercept)
        first = fresh.new_page()
        first.goto(origin + "/", wait_until="domcontentloaded")
        first.locator("#lang").click()
        choice = first.get_by_role("dialog", name="Translate articles?")
        expect(choice).to_be_visible()
        choice.get_by_role("button", name="Enable editorial translation", exact=True).click()
        expect(choice).not_to_be_visible()
        assert first.evaluate("localStorage.getItem(translationConsentKey) === 'yes'")
        first.reload(wait_until="domcontentloaded")
        expect(choice).not_to_be_visible()
        assert first.evaluate("translationConsent === true")
        fresh.close()
        browser.close()
finally:
    server.shutdown()
