// Member content is rendered separately; only the local iOS translation bridge may translate it.
const readerView={mode:'all',value:'',expanded:new Set()};
function readerDate(value) {
  if(!value)return '';
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return '';
  return new Intl.DateTimeFormat(en?'en-US':'tr-TR',{
    year:'numeric',month:en?'short':'2-digit',day:'2-digit',timeZone:'Europe/Istanbul'
  }).format(date);
}
function readerName(x){return x.nickname||t('Bir okur','A reader')}
function readerRole(x){return readerId(x)?t('ÜYE','MEMBER'):t('MİSAFİR','GUEST')}
function readerKey(x) {
  if(readerView.mode==='category')return x.category||t('Genel','General');
  return readerId(x)?'member:'+readerId(x):'guest:'+String(x.nickname||'').toLocaleLowerCase('tr');
}
function readerFilters(stories) {
  const option=(key,label,current,translate=false)=>`<option${translate?' data-reader-copy':''} value="${esc(key)}"${current===key?' selected':''}>${esc(label)}</option>`;
  const modes=[['all',t('Tüm yazılar','All stories')],['category',t('Kategorilere göre','By category')],['author',t('Yazarlara göre','By author')]];
  let html=`<div class="reader-filter" data-translation-scope="reader"><select aria-label="${t('Yazıları gruplandır','Group stories')}" onchange="changeReaderFilter(this.value,'')">
    ${modes.map(([k,label])=>option(k,label,readerView.mode)).join('')}</select>`;
  if(readerView.mode!=='all'){
    const choices=new Map();
    for(const story of stories) {
      const key=readerKey(story);
      choices.set(key,readerView.mode==='author'?readerName(story)+' · '+readerRole(story):key);
    }
    const items=[...choices].sort((a,b)=>a[1].localeCompare(b[1],'tr'));
    if(!choices.has(readerView.value))readerView.value=items[0]?.[0]||'';
    html+=`<select aria-label="${t('Kategori veya yazar seç','Choose category or author')}" onchange="changeReaderFilter(readerView.mode,this.value)">
      ${items.map(([k,label])=>option(k,label,readerView.value,readerView.mode==='category'&&stories.some(x=>x.category===k))).join('')}</select>`;
  }
  return html+'</div>';
}
function changeReaderFilter(mode,value) {
  readerView.mode=mode; readerView.value=value;
  const target=document.getElementById('reader-archive');
  if(target){target.innerHTML=readerArchive(editionCache.get(iso()));refreshReaderTranslation()}
}
function expandStory(button) {
  const expanded=button.getAttribute('aria-expanded')!=='true';
  const section=button.closest('.reader-story');
  const key=section.dataset.story;
  if(expanded)readerView.expanded.add(key);else readerView.expanded.delete(key);
  section.querySelector('.reader-text').classList.toggle('clipped',!expanded);
  button.setAttribute('aria-expanded',String(expanded));
  button.textContent=expanded?t('Kısalt','Show less'):t('Devamını oku','Read more');
}
function avatarMap(visuals) {
  const avatars=new Map();
  for(const v of visuals||[]){
    const id=readerId(v);
    if(id&&v.visual_type==='avatar'&&readerVisible(v)&&safe(v.media_url)&&!avatars.has(id))avatars.set(id,safe(v.media_url));
  }
  return avatars;
}
function avatar(avatars,x) {
  const url=avatars.get(readerId(x));
  return url?`<img class="reader-avatar" alt="" loading="lazy" src="${esc(url)}" onerror="this.remove()">`:'';
}
function readerCard(x,avatars) {
  const key=String(x.id??''), published=readerDate(x.created_at);
  const long=String(x.body||'').length>150||String(x.body||'').split('\n').length>4;
  const open=readerView.expanded.has(key);
  return `<section class="live-record reader-story" data-translation-scope="reader" data-story="${esc(key)}">
    <small class="reader-category"${x.category?' data-reader-copy':''}>${esc(x.category||t('Okur katkısı','Reader contribution'))}</small>
    <h2 data-reader-copy>${esc(x.title)}</h2>
    <div class="reader-byline">${avatar(avatars,x)}<strong>${esc(readerName(x))}</strong>
      <span class="reader-badge${readerId(x)?'':' guest'}">${readerRole(x)}</span>
      ${published?`<time datetime="${esc(x.created_at)}">${esc(published)}</time>`:''}
    </div>
    <p data-reader-copy class="reader-text${long&&!open?' clipped':''}">${esc(x.body)}</p>
    <div class="reader-actions">
      ${long?`<button type="button" class="reader-control" aria-expanded="${open}" onclick="expandStory(this)">${open?t('Kısalt','Show less'):t('Devamını oku','Read more')}</button>`:''}
      ${readerControl(x)}${reportControl(x,'story')}
    </div>
  </section>`;
}
function readerArchive(results) {
  if(!results.stories)return retryMessage();
  const stories=results.stories.filter(readerVisible);
  if(!stories.length)return t('Gösterilecek okur yazısı yok.','No visible reader stories.');
  const filters=readerFilters(stories), avatars=avatarMap(results.visuals);
  const chosen=stories.filter(x=>readerView.mode==='all'||readerKey(x)===readerView.value);
  return filters+`<div class="reader-list" aria-label="${t('Okur yazıları','Reader stories')}">${chosen.map(x=>readerCard(x,avatars)).join('')}</div>`;
}
function readerSection(results) {
  return readerTranslationToolbar()+
    memberLinks()+'<div id="reader-archive">'+(results?readerArchive(results):'<p role="status">'+t('Okur yazıları yükleniyor…','Loading reader stories…')+'</p>')+'</div>';
}
function gallery(visuals) {
  if(!visuals)return retryMessage();
  const groups=new Map(), avatars=avatarMap(visuals);
  for(const v of visuals){
    if(v.visual_type==='avatar'||!readerVisible(v))continue;
    const k=readerId(v)||v.display_name;
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(v);
  }
  return [...groups.values()].map(group=>`<section class="live-record" data-translation-scope="reader">
    <h2 class="reader-byline">${avatar(avatars,group[0])}${esc(group[0].display_name)}</h2>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
      ${group.map(v=>`<div data-reader-photo>${safe(v.media_url)?`<a href="${esc(safe(v.media_url))}" target="_blank" rel="noopener noreferrer"><img class="live-photo" loading="lazy" src="${esc(safe(v.media_url))}" alt="${esc(v.caption||v.display_name)}" data-original-alt="${esc(v.caption||v.display_name)}"></a>`:t('Görsel yüklenemedi.','Image unavailable.')}
      <p data-reader-copy data-reader-caption>${esc(v.caption)}</p>${reportControl(v,'photo')}</div>`).join('')}
    </div>${readerControl(group[0])}</section>`).join('')||t('Henüz yayımlanmış fotoğraf yok.','No published photos yet.');
}
function memberSections(results){
  return `<section><div class="orn">❧ ★ ❧</div><h2>${t('Mürekkebin İzinde – Sizden Gelenler','Reader Contributions')}</h2>
    ${readerSection(results)}<div class="orn">❧ ★ ❧</div><h2>${t('Kadrajın İzinde','Through the Lens')}</h2>
    <div style="margin:10px 0"><a class="member-action" href="${base}uye-paneli.html" target="_blank" rel="noopener">${t('Fotoğraf paylaş / Üye paneli (web sitesi)','Share photos / Member account (website)')} ↗</a></div>
    <div class="member-scroll member-gallery" tabindex="0" aria-label="${t('Fotoğraf albümleri','Photo albums')}">${results?gallery(results.visuals):'<p role="status">'+t('Fotoğraflar yükleniyor…','Loading photos…')+'</p>'}</div></section>`;
}

// Member text never enters translateEditorial or the network translation endpoint.
// This cache is in memory only and is discarded when the app is restarted.
const readerTranslation={
  cache:new Map(), originals:new WeakMap(), queue:new Set(), observed:new Map(),
  observer:null, running:false, blocked:false, showOriginal:false, epoch:0, activeBridge:null
};
function readerBridge(){
  const cap=window.Capacitor;
  if(!cap?.isNativePlatform?.()||cap.getPlatform?.()!=='ios')return null;
  if(cap.isPluginAvailable?.('ReaderTranslation')===false)return null;
  try{
    const plugin=cap.Plugins?.ReaderTranslation||cap.registerPlugin?.('ReaderTranslation');
    return plugin&&typeof plugin.translate==='function'?plugin:null;
  }catch{return null}
}
function readerTranslationToolbar(){
  if(!en)return '';
  return '<div class="notice reader-translation-toolbar"><p data-reader-status role="status">Reader contributions are shown in their original language until on-device translation is available.</p>'+
    '<button class="reader-control" type="button" data-reader-original-toggle onclick="toggleReaderOriginal()" hidden>Show Original</button> '+
    '<button class="reader-control" type="button" data-reader-translate-retry onclick="retryReaderTranslation()" hidden>Retry translation</button></div>';
}
function readerCopyNodes(){
  return [...document.querySelectorAll('[data-translation-scope="reader"] [data-reader-copy], [data-translation-scope="reader"][data-reader-copy]')];
}
function readerOriginal(node){
  if(!readerTranslation.originals.has(node))readerTranslation.originals.set(node,node.textContent);
  return readerTranslation.originals.get(node);
}
function paintReaderCopy(node){
  const original=readerOriginal(node);
  const translated=en&&!readerTranslation.showOriginal?readerTranslation.cache.get(original):undefined;
  const value=translated??original;
  if(node.textContent!==value)node.textContent=value;
  if(node.hasAttribute('data-reader-caption')){
    const img=node.parentElement?.querySelector('img');
    if(img)img.alt=value||img.dataset.originalAlt||'';
  }
}
function updateReaderTranslationStatus(){
  if(!en)return;
  const native=readerBridge(),s=readerTranslation;
  const cached=readerCopyNodes().some(node=>s.cache.has(readerOriginal(node)));
  const text=!native?'Reader contributions are shown in their original language on this device.':
    s.showOriginal?'Showing the authors’ original text.':
    s.blocked?'On-device translation is unavailable. Original text is shown where translation could not be completed.':
    s.running||s.queue.size?'Translating reader contributions on your device… Language downloads may be needed once.':
    cached?'Reader contributions are translated on your device as you scroll.':
    'Reader contributions will translate on your device as you scroll.';
  for(const node of document.querySelectorAll('[data-reader-status]'))if(node.textContent!==text)node.textContent=text;
  for(const button of document.querySelectorAll('[data-reader-original-toggle]')){
    button.hidden=!native||(!cached&&!s.showOriginal);
    button.style.display=button.hidden?'none':'';
    button.textContent=s.showOriginal?'Show English':'Show Original';
  }
  for(const button of document.querySelectorAll('[data-reader-translate-retry]')){
    button.hidden=!native||!s.blocked;button.style.display=button.hidden?'none':'';
  }
}
function toggleReaderOriginal(){
  readerTranslation.showOriginal=!readerTranslation.showOriginal;
  refreshReaderTranslation();
}
function retryReaderTranslation(){
  readerTranslation.blocked=false;
  readerTranslation.showOriginal=false;
  refreshReaderTranslation();
}
function stopReaderTranslation(){
  const s=readerTranslation;
  s.observer?.disconnect();s.observer=null;s.observed.clear();s.queue.clear();
  s.epoch++;s.blocked=false;s.showOriginal=false;
  if(s.running){
    // Cancel the native view/session as well; a late result is ignored via the epoch.
    const bridge=s.activeBridge;
    try{Promise.resolve(bridge?.cancel?.()).catch(()=>{})}catch{}
  }
}
function refreshReaderTranslation(){
  const s=readerTranslation;
  s.observer?.disconnect();s.observer=null;s.observed.clear();s.queue.clear();
  if(!en){stopReaderTranslation();return}
  const nodes=readerCopyNodes();
  for(const node of nodes)paintReaderCopy(node);
  if(!readerBridge()||s.blocked||s.showOriginal){updateReaderTranslationStatus();return}
  const enqueue=node=>{
    if(!node.isConnected)return;
    const source=readerOriginal(node);
    if(source.trim()&&!s.cache.has(source))s.queue.add(source);
  };
  // Translate the visible fields and the category select labels. Observe the
  // nearest card rather than hidden/overflowed individual fields.
  if(typeof IntersectionObserver==='function'){
    const observer=new IntersectionObserver(entries=>{
      if(s.observer!==observer)return;
      for(const entry of entries)if(entry.isIntersecting){
        for(const node of s.observed.get(entry.target)||[])enqueue(node);
        s.observer?.unobserve(entry.target);
      }
      pumpReaderTranslation();
    },{rootMargin:'240px 0px',threshold:0});
    s.observer=observer;
  }
  for(const node of nodes){
    if(s.cache.has(readerOriginal(node)))continue;
    if(node.tagName==='OPTION'||!s.observer){enqueue(node);continue}
    const root=node.closest('.reader-story,[data-reader-photo],.tile')||node;
    if(!s.observed.has(root)){s.observed.set(root,[]);s.observer.observe(root)}
    s.observed.get(root).push(node);
  }
  pumpReaderTranslation();
}
function readerTextParts(source){
  // Preserve paragraph breaks; split long paragraphs before passing to Apple.
  return source.split(/(\r?\n+)/).map(value=>/^(?:\r?\n)+$/.test(value)||!value.trim()?
    {literal:value}:{parts:translationParts(value)});
}
async function translateReaderSource(source,bridge,epoch){
  const groups=readerTextParts(source),pieces=groups.flatMap(group=>group.parts||[]);
  const outputs=[];
  for(let i=0;i<pieces.length;i+=12){
    if(epoch!==readerTranslation.epoch||!en)throw Error('Stopped');
    const texts=pieces.slice(i,i+12);
    const response=await bridge.translate({texts});
    const translated=response?.translations;
    if(!Array.isArray(translated)||translated.length!==texts.length||translated.some((v,j)=>
      typeof v!=='string'||!v.trim()||(texts[j].length>=18&&v.length<texts[j].length*.25)))throw Error('Incomplete');
    outputs.push(...translated);
  }
  let offset=0;
  return groups.map(group=>group.parts?outputs.slice(offset,offset+=group.parts.length).join(' '):group.literal).join('');
}
async function pumpReaderTranslation(){
  const s=readerTranslation,bridge=readerBridge();
  if(!en||!bridge||s.showOriginal||s.blocked||s.running||!s.queue.size){updateReaderTranslationStatus();return}
  s.running=true;s.activeBridge=bridge;
  const epoch=s.epoch;
  updateReaderTranslationStatus();
  try{
    while(en&&epoch===s.epoch&&!s.showOriginal&&!s.blocked&&s.queue.size){
      const source=s.queue.values().next().value;s.queue.delete(source);
      if(s.cache.has(source))continue;
      // A rerender may remove a queued contribution (e.g. hidden member).
      if(!readerCopyNodes().some(node=>readerOriginal(node)===source))continue;
      try{
        const value=await translateReaderSource(source,bridge,epoch);
        if(epoch!==s.epoch||!en)return;
        if(s.cache.size>=500)s.cache.delete(s.cache.keys().next().value);
        s.cache.set(source,value);
        for(const node of readerCopyNodes())if(readerOriginal(node)===source)paintReaderCopy(node);
      }catch{
        if(epoch===s.epoch&&en){s.blocked=true;s.queue.clear();s.observer?.disconnect()}
      }
    }
  }finally{
    s.running=false;s.activeBridge=null;updateReaderTranslationStatus();
    // A language switch while a native request was cancelling may have queued new work.
    if(en&&!s.blocked&&!s.showOriginal&&s.queue.size)pumpReaderTranslation();
  }
}
