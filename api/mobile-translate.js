const crypto = require("node:crypto");
const MAX_BYTES = 480;
const DAILY_CHARS = 4500; // Below MyMemory's documented anonymous daily quota.
const CACHE_SECONDS = 30 * 86400;
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const RATE_SCRIPT = "local a=tonumber(redis.call('GET',KEYS[1]) or '0'); local b=tonumber(redis.call('GET',KEYS[2]) or '0'); if a>=60 or b>=1500 then return 0 end; redis.call('INCR',KEYS[1]); redis.call('EXPIRE',KEYS[1],120); redis.call('INCR',KEYS[2]); redis.call('EXPIRE',KEYS[2],172800); return 1";
const BUDGET_SCRIPT = "local n=tonumber(redis.call('GET',KEYS[1]) or '0'); local a=tonumber(ARGV[1]); if n+a>tonumber(ARGV[2]) then return 0 end; redis.call('INCRBY',KEYS[1],a); redis.call('EXPIRE',KEYS[1],172800); return 1";
function chunks(text) {
  const parts = [];
  let pending = "";
  // Prefer a word boundary, with a code-point fallback for long single words.
  for (const token of text.match(/\S+\s*|\s+/gu) || []) {
    if (Buffer.byteLength(pending + token, "utf8") <= MAX_BYTES) {
      pending += token; continue;
    }
    if (pending.trim()) parts.push(pending.trim());
    pending = "";
    for (const c of token) {
      if (Buffer.byteLength(pending + c, "utf8") > MAX_BYTES) {
        if (pending.trim()) parts.push(pending.trim());
        pending = "";
      }
      pending += c;
    }
  }
  if (pending.trim()) parts.push(pending.trim());
  return parts;
}
function allowedOrigin(origin, host) {
  if (!origin) return true; // Native HTTP requests may omit Origin.
  if (["capacitor://localhost", "http://localhost", "https://localhost"].includes(origin)) return true;
  if (origin === "https://tarihte-bugun-mobile-test.vercel.app") return true;
  return typeof host === "string" && origin === "https://" + host;
}
async function redis(command) {
  const address = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!address || !token) throw Error("Cache not configured");
  const url = new URL(address);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".upstash.io") || url.username || url.password)
    throw Error("Invalid cache configuration");
  const response = await fetch(new URL("/pipeline", url), {
    method: "POST", headers: {"Authorization":"Bearer "+token, "Content-Type":"application/json"},
    body: JSON.stringify([command]), signal: AbortSignal.timeout(4000)
  });
  if (!response.ok) throw Error("Cache unavailable");
  const data = await response.json();
  if (!Array.isArray(data) || !data[0] || data[0].error || !("result" in data[0])) throw Error("Cache unavailable");
  return data[0].result;
}
function plausibleTranslation(source, translated) {
  if (typeof translated !== "string" || !translated.trim() || /MYMEMORY WARNING/i.test(translated)) return false;
  const inputLength = Array.from(source.trim()).length;
  const outputLength = Array.from(translated.trim()).length;
  // Reject grossly incomplete output; proper names and genuinely short titles may remain unchanged.
  return inputLength < 18 || outputLength >= inputLength * 0.32;
}
async function translatePart(part) {
  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", part);
  url.searchParams.set("langpair", "tr|en");
  const r = await fetch(url, {signal:AbortSignal.timeout(8500)});
  if (!r.ok) throw Error("Provider unavailable");
  const d = await r.json();
  const translated = d.responseData?.translatedText;
  if (Number(d.responseStatus) !== 200 || !plausibleTranslation(part, translated)) throw Error("Provider unavailable");
  return translated;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin");
  const origin = req.headers.origin;
  if (!allowedOrigin(origin, req.headers.host)) return res.status(403).json({error:"Origin not allowed"});
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({error:"Method not allowed"});
  const text = req.body?.text;
  if (typeof text !== "string" || !text.trim() || Array.from(text).length > 1200 || Buffer.byteLength(text, "utf8") > 3200)
    return res.status(400).json({error:"Invalid translation request"});
  const input = text.trim();
  const now = new Date();
  const day = now.toISOString().slice(0,10);
  const minute = Math.floor(now.getTime()/60000);
  const ip = String(req.headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const ipKey = "mobile:tr:v1:rate:"+minute+":"+hash(ip).slice(0,24);
  const requestKey = "mobile:tr:v1:requests:"+day;
  const cacheKey = "mobile:tr:v1:cache:"+hash(input);
  let stage = "rate";
  try {
    if (Number(await redis(["EVAL",RATE_SCRIPT,2,ipKey,requestKey])) !== 1) {
      res.setHeader("Retry-After","60"); return res.status(429).json({error:"Rate limit reached"});
    }
    stage = "cache-read";
    const cached = await redis(["GET",cacheKey]);
    if (plausibleTranslation(input, cached)) return res.status(200).json({text:cached});
    stage = "budget";
    const parts = chunks(input);
    const chars = parts.reduce((n,part)=>n+Array.from(part).length,0);
    if (!parts.length || Number(await redis(["EVAL",BUDGET_SCRIPT,1,"mobile:tr:v1:budget:"+day,chars,DAILY_CHARS])) !== 1)
      return res.status(503).json({error:"Daily translation budget reached"});
    stage = "provider";
    const translated = (await Promise.all(parts.map(translatePart))).join(" ");
    stage = "cache-write";
    await redis(["SET",cacheKey,translated,"EX",CACHE_SECONDS]);
    return res.status(200).json({text:translated});
  } catch (error) {
    // Do not log article text, IPs, or upstream credentials.
    console.error("Mobile translation unavailable", stage);
    return res.status(503).json({error:"Translation unavailable"});
  }
};
module.exports.chunks = chunks;
module.exports.plausibleTranslation = plausibleTranslation;
module.exports.allowedOrigin = allowedOrigin;
