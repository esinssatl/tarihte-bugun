const test = require("node:test");
const assert = require("node:assert/strict");
const handle = require("../api/mobile-translate.js");
function res() {
  return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.statusCode=c;return this},json(b){this.body=b;return this},end(){return this}};
}
const req = (text,origin="capacitor://localhost",method="POST")=>({method,body:{text},headers:{origin,host:"tarihte-bugun-mobile-test.vercel.app"},socket:{remoteAddress:"127.0.0.1"}});
test("UTF-8 byte limit, content preservation, native origin and untrusted origin", () => {
  for (const s of ["Türkçe sözcükler çığ öşüğ ".repeat(100),"😀".repeat(250),"x".repeat(1200)]) {
    const p = handle.chunks(s);
    assert(p.every(x=>Buffer.byteLength(x,"utf8")<=480));
    assert.equal(p.join("").replace(/\s/gu,""),s.replace(/\s/gu,""));
  }
  assert(!handle.plausibleTranslation("Bugün güzel bir gün.", "güzel"));
  assert(handle.plausibleTranslation("Türkiye Cumhuriyeti 1923 yılında kuruldu.", "The Republic of Türkiye was founded in 1923."));
  assert(handle.plausibleTranslation("Ankara", "Ankara"));
  assert(handle.allowedOrigin("capacitor://localhost"));
  assert(handle.allowedOrigin("https://tarihte-bugun-mobile-test.vercel.app"));
  assert(!handle.allowedOrigin("https://untrusted.example"));
});
test("rejects bad input and supports preflight without upstream calls", async () => {
  const response=res();await handle(req("x".repeat(1201)),response);assert.equal(response.statusCode,400);
  const denied=res();await handle(req("Türkçe","https://untrusted.example"),denied);assert.equal(denied.statusCode,403);
  const options=res();await handle(req("","capacitor://localhost","OPTIONS"),options);assert.equal(options.statusCode,204);assert.equal(options.headers["Access-Control-Allow-Origin"],"capacitor://localhost");
});
test("mocked rate guard, budget, translation and cache", async () => {
  const realFetch=global.fetch,oldURL=process.env.UPSTASH_REDIS_REST_URL,oldToken=process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL="https://fixture.upstash.io";process.env.UPSTASH_REDIS_REST_TOKEN="fixture-not-a-real-secret";
  let providerCalls=0,rate=1,budget=1,cache=null;
  global.fetch=async (url,opts={})=>{
    url=new URL(url);
    if(url.hostname==="fixture.upstash.io"){
      const [cmd]=JSON.parse(opts.body);
      let v=null;
      if(cmd[0]==="EVAL")v=(typeof cmd[4]==="string" && cmd[4].includes(":requests:"))?rate:budget;
      else if(cmd[0]==="GET")v=cache;
      else if(cmd[0]==="SET"){cache=cmd[2];v="OK";}
      return new Response(JSON.stringify([{result:v}]),{status:200});
    }
    assert.equal(url.hostname,"api.mymemory.translated.net");
    assert(Buffer.byteLength(url.searchParams.get("q"),"utf8")<=480);
    providerCalls++;
    return new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:"A beautiful day."}}));
  };
  try{
    const first=res();await handle(req("Güzel bir gün."),first);assert.equal(first.statusCode,200);assert.equal(first.body.text,"A beautiful day.");assert.equal(providerCalls,1);
    const hit=res();await handle(req("Güzel bir gün."),hit);assert.equal(hit.statusCode,200);assert.equal(providerCalls,1);
    cache=null;budget=0;const exhausted=res();await handle(req("Yeni gün."),exhausted);assert.equal(exhausted.statusCode,503);assert.equal(providerCalls,1);
    rate=0;const limited=res();await handle(req("Yeni gün."),limited);assert.equal(limited.statusCode,429);assert.equal(providerCalls,1);
  }finally{global.fetch=realFetch;if(oldURL===undefined)delete process.env.UPSTASH_REDIS_REST_URL;else process.env.UPSTASH_REDIS_REST_URL=oldURL;if(oldToken===undefined)delete process.env.UPSTASH_REDIS_REST_TOKEN;else process.env.UPSTASH_REDIS_REST_TOKEN=oldToken;}
});
