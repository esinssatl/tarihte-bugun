// The app sends only published editorial fields. Reader elements never enter the queue.
const translationCache=new Map();
let activeTranslation=null;
function translationSettings(){
  return '<h2 style="margin-top:24px">'+t('Otomatik editoryal çeviri','Automatic editorial translation')+'</h2><p>'+
    t('İngilizce seçildiğinde yayımlanmış editoryal metinler otomatik çevrilir. Hazır çeviri yoksa metin Vercel üzerinden MyMemory’ye iletilir. MyMemory başka sağlayıcılar kullanabilir ve metni uzun süre saklayabilir. Okur yazıları, üye bilgileri ve fotoğraf açıklamaları bu harici hizmete gönderilmez. Desteklenen iOS cihazlarında okur yazıları, başlıklar, kategoriler ve açıklamalar cihazda Apple Çeviri ile çevrilir; isterseniz özgün metni görebilirsiniz. Dil paketlerinin indirilmesi gerekebilir. Türkçeyi seçtiğinizde çeviri istekleri durur.',
      'English automatically translates published articles. When a built-in translation is unavailable, the app sends editorial text through Vercel to MyMemory. MyMemory may use other providers and retain text for extended periods. Reader stories, member details and reader photo captions are never sent to this external service. On supported iOS devices, reader stories, titles, categories and captions are translated on the device using Apple Translation. You can show the original at any time. Language downloads may be required. Switch to Turkish to stop new requests.')+'</p>';
}
function stopTranslation(){
  if(!activeTranslation)return;
  activeTranslation.stopped=true;
  for(const c of activeTranslation.requests)c.abort();
  activeTranslation=null;
}
function translationParts(text){
  const parts=[],encoder=new TextEncoder();
  let rest=text;
  while(rest.length>1200||encoder.encode(rest).length>3200){
    let cut=Math.min(rest.length,1200);
    while(encoder.encode(rest.slice(0,cut)).length>3200)cut-=50;
    const space=rest.lastIndexOf(' ',cut);
    if(space>cut/2)cut=space;
    if(/[\uD800-\uDBFF]/.test(rest[cut-1]))cut--;
    parts.push(rest.slice(0,cut));rest=rest.slice(cut).trimStart();
  }
  if(rest)parts.push(rest);
  return parts;
}
function eligibleText(text){
  // Keep contact details, embedded links and identifiers out of translation.
  return !/(?:@|https?:\/\/|www\.|mailto:|tel:|\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b|(?:\+?\d[\s().-]*){10,})/iu.test(text);
}
async function translatePart(text,run){
  if(run.stopped||run.limited)throw Error('Stopped');
  const controller=new AbortController();
  run.requests.add(controller);
  const deadline=setTimeout(()=>controller.abort(),20000);
  try{
    const url=window.Capacitor?.isNativePlatform?.()?'https://tarihte-bugun-mobile-test.vercel.app/api/mobile-translate':'/api/mobile-translate';
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text}),signal:controller.signal,credentials:url.startsWith('/')?'same-origin':'omit',referrerPolicy:'no-referrer'});
    if(response.status===429)run.limited=true;
    if(!response.ok)throw Error('Unavailable');
    const value=(await response.json()).text;
    if(typeof value!=='string'||!value.trim()||/MYMEMORY WARNING/i.test(value)||
       (text.length>=18&&value.length<text.length*0.32))throw Error('Incomplete');
    return value.trim();
  } finally {clearTimeout(deadline);run.requests.delete(controller)}
}
async function translateEditorial(){
  const run={requests:new Set(),stopped:false,limited:false};
  activeTranslation=run;
  const nodes=document.querySelectorAll('section[data-translation-scope="editorial"] [data-editorial-copy],.preview[data-translation-scope="editorial"][data-editorial-copy]');
  const queue=new Map();
  let failed=0,done=0;
  for(const node of nodes){
    if(node.closest('[data-translation-scope="reader"]'))continue;
    const original=node.textContent.trim();
    if(!original)continue;
    const cached=englishText.get(original)||translationCache.get(original);
    if(cached){node.textContent=cached;done++;continue}
    if(!eligibleText(original)){failed++;continue}
    if(!queue.has(original))queue.set(original,[]);
    queue.get(original).push(node);
  }
  if(!queue.size&&!failed&&!done){activeTranslation=null;return}
  let note=document.getElementById('translation-status');
  if(!note){
    note=document.createElement('p');
    note.id='translation-status';note.className='notice';note.setAttribute('role','status');
    document.getElementById('explore-title')?.after(note);
  }
  if(queue.size)note.textContent='Translating editorial content…';
  // Share one iterator so repeated titles are charged once, including previews.
  const entries=queue.entries();
  async function worker(){
    for(const [original,targets] of entries){
      if(run.stopped)return;
      try{
        const pieces=[];
        for(const part of translationParts(original))pieces.push(await translatePart(part,run));
        if(run.stopped)return;
        const translated=pieces.join(' ');
        if(translationCache.size>=500)translationCache.delete(translationCache.keys().next().value);
        translationCache.set(original,translated);
        for(const node of targets)if(node.isConnected)node.textContent=translated;
      }catch{failed++}
    }
  }
  await Promise.all(Array.from({length:Math.min(3,queue.size)},worker));
  if(run.stopped)return;
  note.textContent=failed?'Some translations are unavailable. Original text is shown.':'Editorial content translated automatically.';
  if(failed){
    const retry=document.createElement('button');
    retry.textContent='Retry translation';retry.type='button';retry.onclick=render;
    note.append(' ',retry);
  }
  activeTranslation=null;
}
