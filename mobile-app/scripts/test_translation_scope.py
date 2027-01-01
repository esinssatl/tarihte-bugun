"""End-to-end edition and privacy checks. No traffic leaves the test browser."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlsplit
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=ROOT / "www"))
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
native_url = "https://tarihte-bugun-mobile-test.vercel.app/api/mobile-translate"
cors = {"access-control-allow-origin": "*"}
newspaper = "https://4mevsimsarkilar-star.github.io/tarihte-bugun/"
sent, requests, errors = [], [], []
keys = ["daily_word","quote","poem","recipe","riddle","proverb","discover","music",
        "photo",None,"girl_names","joke","fact","boy_names"]
articles = [dict(section_key=k,title="EDITORIAL_TITLE_"+k,body="EDITORIAL_BODY_"+k,
                 extra_text="CREDIT_FIXTURE" if k=="photo" else "EDITORIAL_EXTRA_"+k,
                 source_url="https://example.invalid/SOURCE_FIXTURE",status="published",is_suppressed=False)
            for k in keys if k]
articles[8]["media_url"]="https://example.invalid/photo"
stories = [
    dict(id="story&cc=sensitive",user_id="ID_PRIVATE",nickname="READER_AUTHOR",title="READER_TITLE",
         body="READER_BODY <script>throw 1</script> "*15,category="READER_CATEGORY",created_at="2026-12-17T22:30:00Z"),
    dict(id="story-2",user_id=None,nickname="READER_GUEST",title="READER_OTHER",body="READER_NEXT",
         category="ARCHIVE",created_at=None),
]
visuals = [dict(id="visual-"+k,user_id="ID_PRIVATE",visual_type=k,image_path="ID_PRIVATE/"+k,
                display_name="READER_NAME",caption="READER_CAPTION") for k in ("avatar","photo")]
state = {"failure":False,"offline":False}
def intercept(route):
    req=route.request
    url=urlsplit(req.url)
    params={k:v[0] for k,v in parse_qs(url.query).items()}
    requests.append((url.path,params))
    def reply(data,code=200):
        route.fulfill(status=code,json=data,headers=cors)
    if req.method=="OPTIONS":
        route.fulfill(status=204,headers={**cors,"access-control-allow-methods":"POST,GET,OPTIONS",
            "access-control-allow-headers":"apikey,authorization,content-type"})
    elif req.url in [origin+"/api/mobile-translate",native_url]:
        body=req.post_data_json
        assert req.method=="POST" and set(body)=={"text"}
        assert "cookie" not in req.headers and "authorization" not in req.headers and "referer" not in req.headers
        value=body["text"]
        assert 0<len(value)<=1200 and len(value.encode())<=3200
        sent.append((req.url,value))
        if state["failure"]: reply({"error":"fixture unavailable"},503)
        else: reply({"text":"EN "+value})
    elif req.url.startswith(origin+"/"):
        route.continue_()
    elif state["offline"]:
        route.abort()
    elif "/rest/v1/" in url.path:
        table=url.path.rsplit("/",1)[1]
        data=[]
        if table=="daily_content" and params.get("status")=="eq.published":
            data=articles
        if table=="reader_submissions": data=stories
        if table=="member_visual_submissions": data=visuals
        if table=="historical_events":
            # The live source excludes foreign-language narratives. Mark the synthetic
            # world record as Turkish rather than disabling the production filter.
            data=[dict(id=k,headline="EDITORIAL_TITLE_"+k+" — Türkçe kayıt",body="EDITORIAL_BODY_"+k,country_scope=k,
                       category="EDITORIAL_HISTORY",is_published=True,is_suppressed=False) for k in ("turkiye","world")]
        if table=="historical_people":
            data=[dict(person_name="PERSON_FIXTURE",description="EDITORIAL_BODY_people",record_type="born"),
                  dict(person_name="OTHER_PERSON",description="EDITORIAL_BODY_death",record_type="died")]
        if table=="event_sources": data=[{"event_id":"turkiye","source_id":"a"}]
        if table=="sources": data=[dict(id="a",institution="SOURCE_LABEL",source_url="https://example.invalid/SOURCE_URL")]
        if table=="newspaper_content":
            data=[dict(section_key="today_headline",title="EDITORIAL_COLUMN",body="EDITORIAL_HEADLINE"),
                  dict(section_key="historical_slice",title="EDITORIAL_SLICE",body="EDITORIAL_SLICE_BODY")]
        reply(data)
    elif req.method=="POST" and "/object/sign/" in url.path:
        reply({"signedURL":"/object/sign/ID_PRIVATE/"+url.path.rsplit("/",1)[1]+"?token=TOKEN_FIXTURE"})
    elif req.resource_type=="image":
        route.fulfill(content_type="image/svg+xml",body='<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>',headers=cors)
    elif "onthisday" in url.path:
        reply({"events":[]})
    elif url.path.endswith("events.csv"):
        route.fulfill(body="id,name_tr,year\n",headers=cors)
    else: route.abort()

def settle(page):
    page.wait_for_function("typeof pending !== 'undefined' && !pending.has(iso()) && !activeTranslation",timeout=35000)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),page.evaluate("[page, selected, innerWidth,document.documentElement.scrollWidth]")
    assert not errors,errors

def visit(page,index):
    page.locator(".tile").nth(index).click()
    settle(page)
    expect(page.locator("article")).to_be_visible()

def home(page):
    page.locator("#nav button").first.click()
    settle(page)

def test_device(browser,width,height,native):
    sent.clear()
    ctx=browser.new_context(service_workers="block",viewport={"width":width,"height":height},
                            timezone_id="America/New_York",is_mobile=True,has_touch=True)
    ctx.route("**/*",intercept)
    page=ctx.new_page()
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.set_default_timeout(7000)
    if native:
        page.add_init_script("window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios'};AbortSignal.timeout=undefined")
    page.goto(origin+"/",wait_until="domcontentloaded")
    expect(page.locator(".tile")).to_have_count(16)
    # Links/sections must be visible without waiting for remote data.
    expect(page.locator("#reader-archive")).to_be_attached()
    expect(page.locator('a[href$="auth.html"]')).to_be_attached()
    expect(page.locator('a[href$="gonderi.html"]')).to_be_attached()
    expect(page.locator(".member-gallery")).to_be_attached()
    settle(page)
    expect(page.locator(".tile")).to_have_count(16)
    expect(page.locator("#special-countdown")).to_be_visible()
    expect(page.locator(".reader-story")).to_have_count(2)
    expect(page.locator(".reader-story .reader-avatar")).to_have_count(1)
    page.wait_for_function("""() => document.querySelector(".reader-story .reader-avatar")?.naturalWidth > 0""")
    expect(page.locator(".reader-badge")).to_have_text(["ÜYE","MİSAFİR"])
    expect(page.locator(".reader-byline time")).to_have_text("18.12.2026")
    expect(page.locator(".reader-story script")).to_have_count(0)
    assert page.locator(".reader-list").evaluate("x=>x.scrollHeight<=x.clientHeight+1")
    assert not sent
    sections=["turkiye","world",*keys[:-1]]
    sections[11]="people"
    for lang in ("tr","en"):
        if lang=="en":
            page.locator("#lang").click()
            settle(page)
            expect(page.locator("dialog")).to_have_count(0)
            expect(page.locator(".reader-badge")).to_have_text(["MEMBER","GUEST"])
            expect(page.locator(".reader-byline time")).to_have_text("Dec 18, 2026")
            expect(page.locator(".preview[data-translation-scope=reader]")).to_have_text("READER_TITLE")
            expect(page.locator(".member-gallery")).to_contain_text("READER_CAPTION")
            expect(page.locator("#view")).to_contain_text("EN EDITORIAL_COLUMN")
            expect(page.locator("#view")).to_contain_text("EN EDITORIAL_SLICE_BODY")
        for i,key in enumerate(sections):
            visit(page,i)
            if i==6:page.locator("article details summary").first.click()
            prefix="EN " if lang=="en" else ""
            expect(page.locator("article")).to_contain_text(prefix+"EDITORIAL_BODY_"+key)
            if i==0:
                expect(page.locator("article a[href$=SOURCE_URL]")).to_have_text("SOURCE_LABEL ↗")
            if i==11:
                expect(page.locator("article")).to_contain_text(prefix+"EDITORIAL_BODY_death")
                expect(page.locator("article")).to_contain_text("Born today" if lang=="en" else "Bugün doğanlar")
            if i==12:
                expect(page.locator("article")).to_contain_text(prefix+"EDITORIAL_BODY_boy_names")
            if lang=="tr":assert not sent
            home(page)
        before=len(sent)
        visit(page,15)
        expect(page.locator("article .reader-story")).to_have_count(2)
        expect(page.locator("article .reader-avatar")).to_have_count(1)
        expect(page.locator(".reader-story .reader-text").first).to_contain_text("READER_BODY")
        expand=page.locator(".reader-actions button[aria-expanded]")
        if lang=="tr":
            expect(expand).to_have_attribute("aria-expanded","false")
            expand.click()
        # Reading position is shared across filters, home, details and language switches.
        expect(expand).to_have_attribute("aria-expanded","true")
        expect(page.locator(".reader-text.clipped")).to_have_count(0)
        expand.click()
        expect(expand).to_have_attribute("aria-expanded","false")
        expect(page.locator(".reader-text.clipped")).to_have_count(1)
        expand.click()
        expect(page.locator(".reader-text.clipped")).to_have_count(0)
        page.locator(".reader-filter select").first.select_option("category")
        page.locator(".reader-filter select").last.select_option("ARCHIVE")
        expect(page.locator(".reader-story h2")).to_have_text("READER_OTHER")
        page.locator(".reader-filter select").first.select_option("author")
        page.locator(".reader-filter select").last.select_option("member:ID_PRIVATE")
        expect(page.locator(".reader-story h2")).to_have_text("READER_TITLE")
        page.locator(".reader-filter select").first.select_option("all")
        assert len(sent)==before
        home(page)
    assert sent and all(u==(native_url if native else origin+"/api/mobile-translate") for u,_ in sent)
    assert all(value.startswith("EDITORIAL_") for _,value in sent),sent
    assert len({value for _,value in sent})==len(sent),sent
    assert "story%26cc%3Dsensitive" in page.locator(".reader-story .report-link").first.get_attribute("href")
    page.once("dialog",lambda d:d.accept())
    page.locator(".reader-story button[data-reader-id]").click()
    expect(page.locator(".reader-story h2")).to_have_text("READER_OTHER")
    expect(page.locator(".member-gallery .live-record")).to_have_count(0)
    page.reload(wait_until="domcontentloaded")
    settle(page)
    expect(page.locator(".reader-story h2")).to_have_text("READER_OTHER")
    page.locator("#settings-label").click()
    expect(page.locator("#admin-login-link")).to_have_attribute("href",newspaper+"admin-login.html")
    expect(page.locator(".admin-settings")).to_contain_text("separate website")
    expect(page.locator(".admin-settings")).to_contain_text("no administration console")
    # Prevent actual navigation to the original site while verifying target and click behavior.
    target=page.locator("#admin-login-link").evaluate("""(link) => {
        link.addEventListener('click', ev => ev.preventDefault(), {once:true});
        link.click();
        return link.target;
    }""")
    assert target==("_self" if native else "_blank")
    expect(page.locator("#admin-login-link")).to_have_attribute("rel","noopener noreferrer")
    expect(page.locator(".admin-settings form,.admin-settings input")).to_have_count(0)
    expect(page.locator("#account-deletion-link")).to_have_attribute("href",newspaper+"uye-paneli.html#close-member-account")
    expect(page.locator("#view h2").first).to_have_text("Automatic editorial translation")
    page.get_by_role("button",name="Unhide",exact=True).click()
    page.locator("#lang").click()
    expect(page.locator("#admin-login-link")).to_have_text("Yönetici girişi (web sitesi) ↗")
    page.locator("#lang").click()
    home(page)
    expect(page.locator(".reader-story")).to_have_count(2)
    page.evaluate("translationCache.clear()")
    state["failure"]=True
    visit(page,3)
    expect(page.locator("#translation-status")).to_contain_text("unavailable")
    expect(page.locator("article")).to_contain_text("EDITORIAL_BODY_quote")
    state["failure"]=False
    page.get_by_role("button",name="Retry translation").click()
    settle(page)
    expect(page.locator("article")).to_contain_text("EN EDITORIAL_BODY_quote")
    page.locator("#lang").click()
    expect(page.locator("article")).not_to_contain_text("EN EDITORIAL_BODY_quote")
    page.evaluate("editionCache.get(iso()).daily.find(x=>x.section_key==='quote').body='Her yeni gün, öğrenmek için yeni bir fırsattır.'")
    count=len(sent)
    page.locator("#lang").click()
    settle(page)
    expect(page.locator("article")).to_contain_text("Every new day is a chance to learn something new.")
    assert len(sent)==count
    page.locator("#lang").click()
    state["offline"]=True
    page.evaluate("pick('2024-02-29')")
    settle(page)
    expect(page.locator("article")).to_contain_text("Bağlantı kurulamadı")
    state["offline"]=False
    page.locator("article button").click()
    settle(page)
    expect(page.locator("article")).to_contain_text("EDITORIAL_BODY_quote")
    page.locator("#lang").click()
    page.locator("#settings-label").click()
    page.locator("#privacy-policy-link").click()
    expect(page).to_have_url(origin+"/privacy.html#en")
    for selector,words in [("#en",["90 days","automatically","MyMemory","Upstash"]),("#tr",["90 gün","otomatik","MyMemory","Upstash"])]:
        for word in words: expect(page.locator(selector)).to_contain_text(word)
    page.locator('a[href="./index.html"]').first.click()
    expect(page.locator(".tile")).to_have_count(16)
    assert all(value.startswith("EDITORIAL_") for _,value in sent),sent
    assert not errors,errors
    print(f"PASS {width}x{height}, native bridge={native}: 16 sections × 2 languages, privacy, retry, filters, gallery, hide/restore, account links. {len(sent)} editorial-only requests.")
    ctx.close()

def test_local_reader_translation(browser):
    # Native bridge stub processes synthetic content only. The network interceptor
    # continues asserting that the editorial endpoint never receives reader data.
    sent.clear()
    ctx=browser.new_context(service_workers="block",viewport={"width":402,"height":874},
                            timezone_id="America/New_York",is_mobile=True,has_touch=True)
    ctx.route("**/*",intercept)
    page=ctx.new_page()
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.set_default_timeout(10000)
    page.add_init_script("""window.readerNativeCalls=[];
        window.readerNativeFailure=false;
        window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',
          isPluginAvailable:name=>name==='ReaderTranslation',
          Plugins:{ReaderTranslation:{
            translate:async ({texts})=>{window.readerNativeCalls.push(...texts);
              if(window.readerNativeFailure)throw Error('fixture cancellation');
              return {translations:texts.map(x=>'LOCAL EN '+x)}},
            cancel:async ()=>({})
          }}};
        AbortSignal.timeout=undefined;""")
    page.goto(origin+"/",wait_until="domcontentloaded");settle(page)
    assert not page.evaluate("readerNativeCalls.length")
    page.locator("#lang").click();settle(page)
    preview=page.locator(".preview[data-translation-scope=reader]")
    preview.scroll_into_view_if_needed()
    expect(preview).to_have_text("LOCAL EN READER_TITLE")
    story=page.locator(".reader-story").first
    story.scroll_into_view_if_needed()
    expect(story.locator("h2")).to_have_text("LOCAL EN READER_TITLE")
    expect(story.locator(".reader-category")).to_have_text("LOCAL EN READER_CATEGORY")
    expect(story.locator(".reader-text")).to_contain_text("LOCAL EN READER_BODY")
    expect(story.locator(".reader-byline strong")).to_have_text("READER_AUTHOR")
    expect(story.locator("script")).to_have_count(0)
    gallery=page.locator(".member-gallery [data-reader-caption]").first
    gallery.scroll_into_view_if_needed()
    expect(gallery).to_have_text("LOCAL EN READER_CAPTION")
    button=page.locator("[data-reader-original-toggle]").first
    button.scroll_into_view_if_needed();button.click()
    expect(story.locator("h2")).to_have_text("READER_TITLE")
    expect(preview).to_have_text("READER_TITLE")
    expect(gallery).to_have_text("READER_CAPTION")
    expect(button).to_have_text("Show English")
    button.click()
    expect(story.locator("h2")).to_have_text("LOCAL EN READER_TITLE")
    page.locator(".reader-filter select").first.select_option("category")
    page.wait_for_function("Array.from(document.querySelectorAll('.reader-filter select:last-child option')).some(x=>x.textContent==='LOCAL EN READER_CATEGORY')")
    page.locator(".reader-filter select").last.select_option("READER_CATEGORY")
    expect(page.locator(".reader-story").first.locator("h2")).to_have_text("LOCAL EN READER_TITLE")
    # Original-language fallback and explicit retry after a native failure.
    page.evaluate("readerTranslation.cache.clear(); window.readerNativeFailure=true; readerView.mode='all'; render()")
    page.locator(".reader-story").first.scroll_into_view_if_needed()
    expect(page.locator("[data-reader-status]").first).to_contain_text("unavailable")
    expect(page.locator(".reader-story h2").first).to_have_text("READER_TITLE")
    page.evaluate("window.readerNativeFailure=false")
    page.locator("[data-reader-translate-retry]").first.click()
    page.locator(".reader-story").first.scroll_into_view_if_needed()
    expect(page.locator(".reader-story h2").first).to_have_text("LOCAL EN READER_TITLE")
    page.locator("#lang").click();settle(page)
    expect(page.locator(".reader-story h2").first).to_have_text("READER_TITLE")
    assert all(value.startswith("EDITORIAL_") for _,value in sent),sent
    calls=page.evaluate("readerNativeCalls")
    assert calls and all("ID_PRIVATE" not in text and "READER_AUTHOR" not in text and "READER_NAME" not in text for text in calls),calls
    assert "READER_CAPTION" in calls
    assert not errors,errors
    print("PASS mocked iOS member translation: story, caption, preview, categories, original, retry, privacy.")
    ctx.close()

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
        for spec in [(360,780,False),(402,874,True),(1032,1376,True)]:
            test_device(browser,*spec)
        test_local_reader_translation(browser)
        browser.close()
    for table in ("reader_submissions","member_visual_submissions"):
        assert all(p["status"]=="eq.approved" for path,p in requests if path.endswith("/"+table))
    assert any(path.endswith("historical_events") and p["is_published"]=="eq.true" and
               p["is_suppressed"]=="eq.false" and p["order"]=="quality_score.desc,created_at.asc" for path,p in requests)
finally:
    server.shutdown()
