// Reader text and media are always rendered through this separate, untranslated path.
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
  const option=(key,label,current)=>`<option value="${esc(key)}"${current===key?' selected':''}>${esc(label)}</option>`;
  const modes=[['all',t('Tüm yazılar','All stories')],['category',t('Kategorilere göre','By category')],['author',t('Yazarlara göre','By author')]];
  let html=`<div class="reader-filter"><select aria-label="${t('Yazıları gruplandır','Group stories')}" onchange="changeReaderFilter(this.value,'')">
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
      ${items.map(([k,label])=>option(k,label,readerView.value)).join('')}</select>`;
  }
  return html+'</div>';
}
function changeReaderFilter(mode,value) {
  readerView.mode=mode; readerView.value=value;
  const target=document.getElementById('reader-archive');
  if(target)target.innerHTML=readerArchive(editionCache.get(iso()));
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
    <small class="reader-category">${esc(x.category||t('Okur katkısı','Reader contribution'))}</small>
    <h2>${esc(x.title)}</h2>
    <div class="reader-byline">${avatar(avatars,x)}<strong>${esc(readerName(x))}</strong>
      <span class="reader-badge${readerId(x)?'':' guest'}">${readerRole(x)}</span>
      ${published?`<time datetime="${esc(x.created_at)}">${esc(published)}</time>`:''}
    </div>
    <p class="reader-text${long&&!open?' clipped':''}">${esc(x.body)}</p>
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
  return (en?'<p class="notice">Reader contributions are shown in their original language.</p>':'')+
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
      ${group.map(v=>`<div>${safe(v.media_url)?`<a href="${esc(safe(v.media_url))}" target="_blank" rel="noopener noreferrer"><img class="live-photo" loading="lazy" src="${esc(safe(v.media_url))}" alt="${esc(v.caption||v.display_name)}"></a>`:t('Görsel yüklenemedi.','Image unavailable.')}
      <p>${esc(v.caption)}</p>${reportControl(v,'photo')}</div>`).join('')}
    </div>${readerControl(group[0])}</section>`).join('')||t('Henüz yayımlanmış fotoğraf yok.','No published photos yet.');
}
function memberSections(results){
  return `<section><div class="orn">❧ ★ ❧</div><h2>${t('Mürekkebin İzinde – Sizden Gelenler','Reader Contributions')}</h2>
    ${readerSection(results)}<div class="orn">❧ ★ ❧</div><h2>${t('Kadrajın İzinde','Through the Lens')}</h2>
    <div style="margin:10px 0"><a class="member-action" href="${base}uye-paneli.html" target="_blank" rel="noopener">${t('Fotoğraf paylaş / Üye paneli (web sitesi)','Share photos / Member account (website)')} ↗</a></div>
    <div class="member-scroll member-gallery" tabindex="0" aria-label="${t('Fotoğraf albümleri','Photo albums')}">${results?gallery(results.visuals):'<p role="status">'+t('Fotoğraflar yükleniyor…','Loading photos…')+'</p>'}</div></section>`;
}
