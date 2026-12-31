// Run with node --test scripts/test-*.cjs. No network, credentials or third-party libraries.
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const assert=require("node:assert/strict");
const test=require("node:test");
const root=path.resolve(__dirname,"../www");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const html=read("index.html");
function app(){
  const context=vm.createContext({
    URL,URLSearchParams,AbortController,TextEncoder,Response,setTimeout,clearTimeout,console,
    document:{addEventListener(){}},window:{},localStorage:{getItem(){return null}},setInterval(){},
    fetch:async()=>{throw Error("Unexpected request")}
  });
  const run=code=>vm.runInContext(code,context);
  for(const m of html.matchAll(/<script(?: src="(.*?)")?>([\s\S]*?)<\/script>/g)){
    const source=m[1]?read(m[1]):m[2];
    new vm.Script(source);
    if(!source.trim().startsWith('render();'))run(source);
  }
  return {context,run};
}
test("the native frontend and offline shell contain all scripts and preserve the newspaper art",()=>{
  const {run}=app();
  assert.equal(run("sections.length"),16);
  assert.equal(run("Object.keys(art).length"),14);
  const sw=read("sw.js");
  for(const f of fs.readdirSync(root))if(f!=="sw.js")assert.ok(sw.includes("./"+f),f);
  for(const m of html.matchAll(/<script src="\.\/(.*?)"/g))assert.ok(read(m[1]).length);
  assert.doesNotMatch(html,/translation-choice|setTranslationConsent|translation disabled/);
  assert.doesNotMatch(read("support.html")+read("privacy.html"),/optional editorial translation|translation is optional|İsteğe bağlı editoryal/i);
});
test("all built-in editions for a leap year have local English equivalents",()=>{
  const {run}=app();
  const missing=run(`(()=>{
    const missing=new Set();
    for(let d=0;d<366;d++){
      const day=new Date(Date.UTC(2024,0,d+1)).toISOString().slice(0,10);
      for(const i of [2,3,4,5,6,7,8,9,12,13,14]){
        const rows=records(i,{daily:[],day});
        if(!rows?.length)throw Error('Blank daily section '+i);
        for(const x of rows)for(const field of [x.keepTitle?'':x.title,x.body,x.extra_text])
          if(field&&!englishText.has(field))missing.add(field);
      }
    }
    for(const [caption] of dailyExtras.photo)if(!englishText.has(caption))missing.add(caption);
    return [...missing];
  })()`);
  assert.equal(missing.length,0,missing.join(","));
  assert.equal(run("englishText.get('Her yeni gün, öğrenmek için yeni bir fırsattır.')"),"Every new day is a chance to learn something new.");
  assert.equal(run("englishText.has('Her yeni gün, öğrenmek için yeni bir fırsattır. Düzeltme')"),false);
});
test("published edition wins over TDK and defaults, archived keys cannot reappear",()=>{
  const {run}=app();
  run("const r={day:'2026-12-20',daily:[],word:[{word:'ışık',meaning:'aydınlık'}],suppressed:[{section_key:'poem'},{section_key:'girl_names'}]}");
  assert.equal(run("records(2,r)[0].title"),"Işık");
  assert.equal(run("records(4,r).length"),0);
  assert.equal(run("records(12,r).length"),1);
  run("r.daily.push({section_key:'daily_word',title:'Bir'},{section_key:'daily_word',title:'İki'})");
  assert.equal(run("records(2,r)[0].title"),"İki");
  assert.equal(run("records(3,{daily:null})"),null);
  assert.match(run("content([],11)"),/Bugün doğanlar/);
  assert.match(run("en=true;content([],11)"),/Died today/);
});
test("newspaper event order, scope, images, sources, duplicate collapse and date paths",async()=>{
  const {run,context}=app();
  const seen=[];
  context.fetch=async input=>{
    const u=new URL(input),p=u.pathname;
    seen.push(u);
    if(p.endsWith("/historical_events"))return Response.json([
      {id:"primary",country_scope:"turkiye",headline:"İlk kayıt",body:"1923 yılında ilk kayıt",is_published:true},
      {id:"suppressed",is_suppressed:true},{id:"unpublished",is_published:false}]);
    if(p.endsWith("/period_history_events"))return Response.json([{id:"period",event_year:1750,event_text:"Londra arşivi"}]);
    if(p.endsWith("/event_sources"))return Response.json([{event_id:"primary",source_id:"a"},{event_id:"primary",source_id:"b"}]);
    if(p.endsWith("/sources"))return Response.json([{id:"a",institution:"Arşiv",source_url:"https://example.org/document"},
      {id:"b",source_title:"Katalog araması",source_url:"https://example.org/search"}]);
    if(p.includes("/en/"))return Response.json({events:[{year:1850,text:"London city bridge opens"},{year:1800,text:"Ottoman court"}]});
    if(p.includes("/tr/"))return Response.json({events:[
      {year:1912,text:"Trabzon yeni liman açılışı",pages:[{title:"Trabzon_Limanı",thumbnail:{source:"https://example.org/image"}}]},
      {year:1912,text:"Trabzon yeni liman açılışı"},{year:1934,text:"Paris yeni müze açılışı"}]});
    if(p.endsWith("events.csv"))return new Response('id,name_tr,year,type_tr,sultan_tr,source_url\n1,"Bursa, saray",1420,olay,,https://example.org/chronology\n');
    throw Error("Unexpected endpoint");
  };
  const result=await run("loadHistory('2026-03-04')");
  assert.equal(result.partial,false);
  const list=Array.from(result.events);
  assert.deepEqual(list.map(x=>x.country_scope),["turkiye","world","turkiye","world","world","turkiye"]);
  assert.deepEqual(list.map(x=>x.id),["primary","world-onthisday-03-04-1850-0","tr-onthisday-03-04-1912-0","tr-onthisday-03-04-1934-2","gaste-period","ottoman-chronology-1"]);
  assert.equal(list[0].displaySources.length,1);
  assert.equal(list[2].image_url,"https://example.org/image");
  assert.equal(list.at(-1).headline,"1420 — Bursa, saray");
  assert.equal(seen.filter(u=>u.pathname.endsWith("events.csv")).length,1);
  assert.ok(seen.some(u=>u.pathname.endsWith("/en/onthisday/events/3/4")));
  assert.ok(seen.some(u=>u.pathname.endsWith("/tr/onthisday/events/03/04")));
  const params=seen[0].searchParams;
  assert.equal(params.get("event_date"),"eq.2026-03-04");
  assert.equal(params.get("is_published"),"eq.true");
  assert.equal(params.get("is_suppressed"),"eq.false");
  assert.equal(params.get("order"),"quality_score.desc,created_at.asc");
  assert.equal(run("cleanShareText('Yazı. Bu olay otomatik takvim akışında keşfedilmiştir. Ek')"),"Yazı.");
});
test("Istanbul 00:01 rollover follows today while a selected archive stays on its date",()=>{
  const {run}=app();
  run("refreshDay=()=>{};render=()=>{};Date.now=()=>Date.parse('2026-12-20T21:00:30Z');date=new Date('2026-12-20T12:00:00');lastTurkey=turkeyEdition()");
  assert.equal(run("lastTurkey"),"2026-12-20");
  assert.equal(run("Date.now=()=>Date.parse('2026-12-20T21:01:00Z'); refreshEdition(); iso()"),"2026-12-21");
  assert.equal(run("pick('2024-02-29');Date.now=()=>Date.parse('2026-12-21T21:01:00Z'); refreshEdition(); iso()"),"2024-02-29");
});
test("member and guest control isolation, date localization and untrusted text",()=>{
  const {run}=app();
  run(`const fixture={stories:[{id:'2',nickname:'Guest',body:'<script>bad()</script>'},
    {id:'1',nickname:'Member',user_id:'u',created_at:'2026-12-17T22:30:00Z'}],
    visuals:[{user_id:'u',visual_type:'avatar',media_url:'https://example.org/avatar'}]}`);
  const all=run("readerArchive(fixture)");
  assert.match(all,/MİSAFİR/);assert.match(all,/ÜYE/);assert.match(all,/18.12.2026/);
  assert.doesNotMatch(all,/<script>|1970/);
  assert.equal((all.match(/data-reader-id/g)||[]).length,1);
  assert.equal((all.match(/reader-avatar/g)||[]).length,1);
  assert.doesNotMatch(all,/data-editorial-copy/);
  assert.doesNotMatch(run("hiddenReaders.set('u','Member');readerArchive(fixture)"),/Member|avatar/);
  assert.equal(run("safe('javascript:alert(1)')"),"");
});
test("translation preserves Unicode, rejects contact data, coalesces repeats and cancels stale work",async()=>{
  const {run,context}=app();
  const value="ş🙂中".repeat(2200);
  context.value=value;
  const parts=run("translationParts(value)");
  assert.equal(parts.join(""),value);
  assert.ok(parts.every(p=>p.length<=1200&&Buffer.byteLength(p)<=3200&&!p.includes("\uFFFD")));
  for(const v of ["name@example.org","+1 (404) 555-3210","https://example.org","3f366b0c-d14a-486a-9e2e-3bc2baad7792"]){
    context.value=v;assert.equal(run("eligibleText(value)"),false);
  }
  const nodes=["Original Turkish","Original Turkish","READER","test@example.org"].map(text=>({
    textContent:text,isConnected:true,closest(){return this.textContent==="READER"}
  }));
  const status={setAttribute(){},append(){}};
  Object.assign(context.document,{querySelectorAll:()=>nodes,getElementById:()=>status,createElement:()=>({})});
  let calls=0,signal;
  context.fetch=async (url,opts)=>{
    assert.equal(url,"/api/mobile-translate");
    assert.deepEqual(JSON.parse(opts.body),{text:"Original Turkish"});
    calls++;signal=opts.signal;
    return Response.json({text:"Translated"});
  };
  await run("en=true;translateEditorial()");
  assert.equal(calls,1);
  assert.deepEqual(nodes.map(n=>n.textContent),["Translated","Translated","READER","test@example.org"]);
  nodes[0].textContent=nodes[1].textContent="Original Turkish";
  const pending=run("translationCache.clear();translateEditorial()");
  run("stopTranslation();en=false");
  await pending;
  assert.ok(signal.aborted);
  assert.equal(nodes[0].textContent,"Original Turkish");
  assert.equal(run("translationCache.size"),0);
});

test("pages with no editorial fields leave no translation running",async()=>{
  const {context,run}=app();
  context.document.querySelectorAll=()=>[];
  await run("en=true;translateEditorial()");
  assert.equal(run("activeTranslation"),null);
});

test("review visibility is independent of network state or locale",()=>{
  const {run}=app();
  for(const lang of [false,true]){
    run('en='+lang);
    const pending=run("memberSections(null)");
    const failed=run("memberSections({stories:null,visuals:null})");
    for(const page of [pending,failed,run("readerSection(null)"),run("readerSettings()")]){
      assert.match(page,/auth\.html|uye-paneli\.html/);
      assert.match(page,/web sitesi|website/);
    }
    assert.match(pending,/reader-archive/);
    assert.match(pending,/member-gallery/);
    assert.match(pending,/role="status"/);
    assert.match(failed,/Retry|Tekrar dene/);
    const settings=run("readerSettings()");
    assert.match(settings,/admin-login\.html/);
    assert.match(settings,/close-member-account/);
    assert.match(settings,/privacy\.html/);
    assert.match(settings,/support\.html/);
    assert.match(settings,/no administration console|yönetim ekranı yoktur/);
  }
  const config=JSON.parse(fs.readFileSync(path.join(root,"../capacitor.config.json"),"utf8"));
  assert.deepEqual(config.server.allowNavigation,[]);
  assert.equal(config.server.cleartext,false);
  assert.equal(config.server.url,undefined);
  assert.match(read("privacy.html"),/href="\.\/index\.html"/);
});

test("public requests do not depend on the iOS 16 AbortSignal.timeout API",async()=>{
  const {context,run}=app();
  // The VM intentionally does not supply AbortSignal, just AbortController.
  assert.equal(run("typeof AbortSignal"),"undefined");
  context.fetch=async (url,{signal})=>{
    assert.equal(signal.aborted,false);
    return new Response(JSON.stringify([{published:true}]),{status:200});
  };
  assert.equal((await run("query('test',{status:'eq.published'})"))[0].published,true);
});
