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
test("daily editions use only published, unsuppressed records; no invented fallback",()=>{
  const {run}=app();
  const r=run(`(()=>{
    const live=(section_key,title)=>({section_key,title,status:'published',is_suppressed:false});
    const r={day:'2026-12-20',daily:[live('daily_word','Işık'),live('boy_names','Names'),
      {section_key:'poem',title:'Archived',status:'archived',is_suppressed:false},
      {section_key:'photo',title:'Suppressed',status:'published',is_suppressed:true}]};
    return [records(2,r)[0].title,records(4,r).length,records(10,r).length,records(12,r).length,records(3,r).length,records(3,{daily:null})]
  })()`);
  assert.deepEqual(Array.from(r),["Işık",0,0,1,0,null]);
  assert.match(run("content([],11)"),/Bugün doğanlar/);
  assert.match(run("en=true;content([],11)"),/Died today/);
});
test("daily content matches the selected issue, date fallback, and explicit publication filters",async()=>{
  const {run,context}=app();const urls=[];
  context.fetch=async input=>{
    const u=new URL(input);urls.push(u);
    if(u.pathname.endsWith("/issues"))return Response.json([{id:47,issue_date:"2026-03-04"}]);
    if(u.pathname.endsWith("/daily_content"))return Response.json([{
      section_key:"poem",title:"Published",status:"published",is_suppressed:false
    },{section_key:"poem",title:"Suppressed",status:"published",is_suppressed:true}]);
    throw Error("Unexpected endpoint");
  };
  let result=await run("publishedDaily('2026-03-04',publishedIssue('2026-03-04'))");
  assert.equal(result.length,1);assert.equal(result[0].title,"Published");
  let params=urls.at(-1).searchParams;
  assert.equal(params.get("issue_id"),"eq.47");assert.equal(params.get("status"),"eq.published");assert.equal(params.get("is_suppressed"),"eq.false");
  await run("publishedDaily('2026-03-05',Promise.resolve(null))");
  assert.equal(urls.at(-1).searchParams.get("content_date"),"eq.2026-03-05");
});
test("historical archive reads every matching month/day, only published records, and filters duplicates and foreign-language material",async()=>{
  const {run,context}=app();const seen=[];
  context.fetch=async input=>{
    const u=new URL(input),p=u.pathname;seen.push(u);
    const live={is_published:true,is_suppressed:false,country_scope:"turkiye"};
    if(p.endsWith("/historical_events"))return Response.json([
      {...live,id:"primary",headline:"İlk liman açılışı",body:"1923 yılında Trabzon limanı açıldı."},
      {...live,id:"duplicate",headline:"İlk liman açılışı",body:"1923 yılında Trabzon limanı açıldı."},
      {...live,id:"world",country_scope:"world",headline:"Paris'te yeni müze",body:"Bu tarihte müze açıldı."},
      {...live,id:"foreign",headline:"The new king",body:"The king was crowned in the city and the army arrived."},
      {...live,id:"suppressed",is_suppressed:true},{...live,id:"unpublished",is_published:false}]);
    if(p.endsWith("/event_sources"))return Response.json([{event_id:"primary",source_id:"a"},{event_id:"duplicate",source_id:"b"}]);
    if(p.endsWith("/sources"))return Response.json([{id:"a",institution:"Arşiv",source_url:"https://example.org/document"},
      {id:"b",institution:"Arşiv",source_title:"Katalog araması",source_url:"https://example.org/search"}]);
    throw Error("Unexpected endpoint");
  };
  const result=await run("loadHistory('2026-03-04')");
  assert.equal(result.partial,false);assert.deepEqual(Array.from(result.events,x=>x.id),["primary","world"]);
  assert.equal(result.events[0].displaySources.length,1);
  assert.equal(seen.length,3);
  const params=seen[0].searchParams;
  assert.equal(params.get("event_month_day"),"eq.03-04");assert.equal(params.get("event_date"),null);
  assert.equal(params.get("is_published"),"eq.true");assert.equal(params.get("is_suppressed"),"eq.false");
  assert.equal(params.get("order"),"quality_score.desc,created_at.asc");
  assert.equal(run("cleanShareText('Yazı. Bu olay otomatik takvim akışında keşfedilmiştir. Ek')"),"Yazı.");
});
test("calendar types preserve Gregorian day selection, month navigation, Rumi reform and leap day",()=>{
  const {run}=app();
  run("date=new Date('2024-02-29T12:00:00');calendarType='miladi'");
  assert.equal(run("monthDays(date).length"),29);
  assert.equal(run("calendarParts(date,'rumi').year"),1440);
  assert.equal(run("calendarParts(new Date('1917-03-01T12:00:00'),'rumi').day"),1);
  assert.match(run("formatEditionDate(date,'hicri',true)"),/AH$/);
  assert.ok(run("monthDays(date,'hicri').length")>=29);
  assert.ok(run("monthDays(date,'hicri').length")<=30);
  assert.match(run("calendarType='hicri';newspaperURL('event-1')"),/date=2024-02-29&calendar=hicri#event-1$/);
  assert.equal(run("iso()"),"2024-02-29");
});
test("new links and share controls are bilingual, external, and do not expose reader data",()=>{
  const {run}=app();
  for(const lang of [true,false]){
    run('en='+lang);
    assert.match(run('resourceLinks()'),/Trabzon-Namaz-Vakitleri/);
    assert.match(run('resourceLinks()'),/youtube\.com\/channel/);
    assert.match(run('resourceLinks()'),/arsiv\.html/);
    assert.match(run("shareControls('A & B','event-12')"),/event-12/);
    assert.match(run("shareControls('A & B','event-12')"),/A &amp; B/);
    assert.doesNotMatch(run("editorialRecord({title:'<script>test</script>'},0)"),/<script>/);
  }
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
