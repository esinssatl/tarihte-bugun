// All edition reads are public, date-scoped or approved. Never write to the newspaper.
async function request(url, options={}, timeout=12000, type='json') {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try {
    const response=await fetch(url,{...options,signal:controller.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    return await response[type]();
  } finally { clearTimeout(timer) }
}
async function query(table,params){
  const rows=await request(endpoint+table+'?'+new URLSearchParams(params),{
    headers:{apikey:publicKey,Authorization:'Bearer '+publicKey},cache:'no-store'
  });
  if(!Array.isArray(rows))throw Error('Invalid '+table+' response');
  return rows;
}
async function load(day){
  const daily=query('daily_content',{select:'section_key,title,body,extra_text,source_url,media_url,status',
    content_date:'eq.'+day,section_key:'neq.special_day',status:'eq.published',order:'sort_order.asc'});
  const jobs={
    daily,
    // Check suppression without retrieving unpublished text or media.
    suppressed:query('daily_content',{select:'section_key',content_date:'eq.'+day,section_key:'neq.special_day',status:'neq.published'}),
    history:loadHistory(day),
    people:query('historical_people',{select:'person_name,record_type,description',event_date:'eq.'+day,order:'person_name.asc'}),
    stories:query('reader_submissions',{select:'id,nickname,title,body,category,created_at,user_id',status:'eq.approved',order:'created_at.desc'}),
    columns:query('newspaper_content',{select:'section_key,title,body,source_url',status:'eq.published',order:'published_at.desc'}),
    word:query('daily_tdk_words',{select:'word,meaning,source_url',word_date:'eq.'+day,limit:'1'}),
    photo:daily.then(rows=>rows.some(x=>x.section_key==='photo'&&x.media_url)?[]:loadPhoto(day)),
    visuals:loadMemberVisuals(),
    calendar:query('daily_content',{select:'content_date,title,body,status',section_key:'eq.special_day',status:'in.(published,archived)',order:'content_date.asc',limit:'1000'})
  };
  const results={day,loadedAt:Date.now()};
  const responses=await Promise.allSettled(Object.values(jobs));
  Object.keys(jobs).forEach((key,i)=>{results[key]=responses[i].value??null});
  const published=x=>!x.status||x.status==='published';
  if(results.daily)results.daily=results.daily.filter(published);
  if(results.columns)results.columns=results.columns.filter(published);
  if(results.stories)results.stories=results.stories.filter(x=>!x.status||x.status==='approved');
  editionCache.set(day,results);
  pending.delete(day);
  if(iso()===day)render();
}
function refreshDay(day){
  if(!pending.has(day)){pending.set(day,true);load(day)}
}
function retryMessage(){
  return `<p>${t('Bağlantı kurulamadı.','Unable to load this section.')}</p><button onclick="editionCache.delete(iso());render()">${t('Tekrar dene','Retry')}</button>`;
}
function dayRow(results,key){
  const matching=results.daily.filter(x=>x.section_key===key);
  return matching[matching.length-1];
}
function suppressed(results,key){
  return results.suppressed?.some(x=>x.section_key===key)&&!dayRow(results,key);
}
function names(results){
  return ['girl_names','boy_names'].flatMap((key,j)=>{
    if(suppressed(results,key))return [];
    const label=j?t('Erkek isimleri','Boy names'):t('Kız isimleri','Girl names');
    const item=dayRow(results,key);
    if(item)return [{...item,title:label,keepTitle:true}];
    const list=j?dailyBoys:dailyGirls;
    const n=Math.floor(Date.parse(results.day+'T00:00:00Z')/86400000);
    const [name,meaning]=list[((n%list.length)+list.length)%list.length];
    return [{title:label+' · '+name,keepTitle:true,body:meaning,source_url:'https://sozluk.gov.tr/?ara='+encodeURIComponent(name)}];
  });
}
function eventRow(x){
  const international=String(x.id).startsWith('world-onthisday-');
  const turkishFeed=String(x.id).startsWith('tr-onthisday-');
  let body=cleanShareText(x.body);
  if(en&&(international||turkishFeed)){
    // Only the Turkish headline needs translation. Avoid charging twice for the same text.
    const year=body.split(' ')[0];
    body=year+' · '+(international?'International history feed':'Turkish history feed');
  }
  return {title:x.headline,body,keepTitle:international,keepBody:international||turkishFeed,
    extra_text:x.category,source_url:x.source_url,displaySources:x.displaySources,
    media_url:x.image_url,imageSource:x.image_source_url,alt:x.image_alt,
    tag:x.chronology_only?t('Osmanlı tarihinden seçki','Ottoman chronology')+' · '+x.event_year:''};
}
function records(i,r){
  if(i<2)return r.history?r.history.events.filter(x=>x.country_scope===(i===0?'turkiye':'world')).map(eventRow):null;
  if(i===11)return r.people?.map(x=>({title:x.person_name,body:x.description,group:x.record_type,keepTitle:true}))??null;
  if(i===15)return r.stories?.filter(readerVisible)??null;
  if(!r.daily)return null;
  if(i===12)return names(r);
  const key=keys[i];
  if(suppressed(r,key))return [];
  const item=dayRow(r,key);
  if(item){
    if(i===10&&!item.media_url&&r.photo?.length)return [{...r.photo[0],...item,media_url:r.photo[0].media_url}];
    return [item];
  }
  if(i===2&&r.word?.[0]?.word&&r.word[0].meaning){
    const x=r.word[0];
    return [{title:x.word[0].toLocaleUpperCase('tr-TR')+x.word.slice(1),body:x.meaning,
      source_url:x.source_url||'https://sozluk.gov.tr/?ara='+encodeURIComponent(x.word)}];
  }
  if(i===10)return r.photo;
  return sourceFallback(i,r.day);
}
function sourceLink(href,label){
  return safe(href)?`<a href="${esc(safe(href))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
}
function editorialRecord(x,i){
  const links=(x.displaySources||[]).filter(z=>safe(z.url));
  const photo=safe(x.media_url);
  const duplicate=(i===3||i===13)&&x.body&&x.title===sections[i][0];
  const heading=x.title&&!duplicate?`<h2${x.keepTitle?'':' data-editorial-copy'}>${esc(x.title)}</h2>`:'';
  const body=x.body&&x.body!==x.title?`<p${x.keepBody?'':' data-editorial-copy'}>${esc(x.body)}</p>`:'';
  return `<section class="live-record" data-translation-scope="editorial">
    ${x.tag?`<div class="history-tag">${esc(x.tag)}</div>`:''}${heading}
    ${photo?`<figure><img loading="lazy" class="live-photo" src="${esc(photo)}" alt="${esc(x.alt||x.title)}" onerror="this.hidden=true">
      ${sourceLink(x.imageSource,t('Görsel kaynağı','Image source'))}</figure>`:''}
    ${i===6&&body?`<details><summary>${t('Cevabı göster','Show answer')}</summary>${body}</details>`:body}
    ${x.extra_text?`<p class="notice"${i===10?'':' data-editorial-copy'}>${esc(x.extra_text)}</p>`:''}
    ${links.length?`<details><summary>${t('Kaynaklar','Sources')} (${links.length})</summary>
      ${links.map(z=>`<p>${sourceLink(z.url,z.label)}</p>`).join('')}</details>`:sourceLink(x.source_url,t('Kaynak','Source'))}
  </section>`;
}
function content(rows,i){
  if(rows===null)return retryMessage();
  if(i===11){
    const groups=[['born',t('Bugün doğanlar','Born today')],['died',t('Vefat edenler','Died today')]];
    return groups.map(([key,label])=>{
      const people=rows.filter(x=>x.group===key);
      return `<h2>${label}</h2>`+(people.length?people.map(x=>editorialRecord(x,i)).join(''):`<p>${t('Bu tarih için kayıt yok.','No entries for this date.')}</p>`);
    }).join('')+rows.filter(x=>!['born','died'].includes(x.group)).map(x=>editorialRecord(x,i)).join('');
  }
  if(!rows.length)return `<p>${t('Bu tarih için yayımlanmış kayıt bulunamadı.','No published record found for this date.')}</p>`;
  return rows.map(x=>editorialRecord(x,i)).join('');
}
function renderEdition(){
  const countdownOpen=document.getElementById('special-countdown')?.open;
  renderShell();
  const view=document.getElementById('view');
  if(page==='settings'){view.innerHTML=readerSettings();return}
  const day=iso(), results=editionCache.get(day);
  if((page==='home'||page==='calendar')&&window.SpecialDays){
    const anchor=view.querySelector(page==='home'?'.banner':'.date');
    anchor.after(SpecialDays.create(day,results?.calendar||[],en,countdownOpen,results?.calendar?'synced':results?'unavailable':'loading'));
  }
  if(!results||Date.now()-results.loadedAt>=300000)refreshDay(day);
  if(page==='detail'){
    let html=selected===15?readerSection(null):`<p role="status">${t('Yükleniyor…','Loading…')}</p>`;
    if(results){
      if(selected===15)html=readerSection(results);
      else{
        html='<p class="notice" id="translation-status" role="status"></p>';
        if(selected<2&&results.history?.partial)html+=`<p class="notice">${t('Bazı haber kaynaklarına ulaşılamadı.','Some history sources could not be reached.')}</p>`;
        html+=content(records(selected,results),selected);
      }
    }
    view.querySelector('article').innerHTML=html+sourceLink(url(),t('Kaynak gazete','Original newspaper'));
  }
  if(page!=='home'&&page!=='explore')return;
  if(results){
    if(page==='home'){
      const editorial=['today_headline','historical_slice'].map(key=>results.columns?.find(x=>x.section_key===key))
        .filter(Boolean).map(x=>editorialRecord(x,-1)).join('');
      if(editorial)view.querySelector('.hero').insertAdjacentHTML('afterend',editorial);
    }
    view.querySelectorAll(page==='home'?'#explore-section .tile':'.tile').forEach((el,j)=>{
      const i=j+2,row=records(i,results)?.[0];
      if(!row)return;
      const p=document.createElement('p');
      p.className='preview';
      p.dataset.translationScope=sectionTranslationScope(i);
      const useBody=(i===3||i===13)&&row.body||!row.title;
      if(i!==15&&!(useBody?row.keepBody:row.keepTitle))p.setAttribute('data-editorial-copy','');
      p.textContent=useBody?row.body||'':row.title;
      el.append(p);
    });
  }
  // Membership links and reader sections are present even during loading or on network failure.
  if(page==='home')view.insertAdjacentHTML('beforeend',memberSections(results));
  if(page==='home'){
    const status=document.createElement('p');
    status.className='notice';
    status.textContent=results?(results.daily?t('Yayımlanmış içerik kaynağına bağlanıldı.','Connected to published content source.'):t('Günlük içerik bağlantısı kurulamadı.','Daily content connection unavailable.')):t('Günlük içerik yükleniyor…','Loading daily content…');
    view.append(status);
  }
}
function render(){
  stopTranslation();
  renderEdition();
  if(en)translateEditorial();
}
let lastTurkey=turkeyEdition(),lastRefresh=Date.now();
function refreshEdition(){
  const today=turkeyEdition(),changed=today!==lastTurkey;
  if(changed&&iso()===lastTurkey)date=new Date(today+'T12:00:00');
  lastTurkey=today;
  if(changed||Date.now()-lastRefresh>=300000){
    lastRefresh=Date.now();
    refreshDay(iso());
    if(changed)render();
  }
}
setInterval(refreshEdition,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastRefresh=0;refreshEdition()}});
async function loadMemberVisuals(){const rows=await query('member_visual_submissions',{select:'id,user_id,visual_type,image_path,display_name,caption,created_at',status:'eq.approved',order:'created_at.desc'});const base=endpoint.replace('/rest/v1/','');return Promise.all(rows.filter(v=>!v.status||v.status==="approved").map(async v=>{try{const r=await request(base+'/storage/v1/object/sign/member-visuals/'+v.image_path.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{apikey:publicKey,Authorization:'Bearer '+publicKey,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})});const j=r;if(j.signedURL)v.media_url=base+'/storage/v1'+j.signedURL}catch{}return v}))}
async function loadPhoto(day){const a=dailyExtras.photo;const item=a[((Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%a.length)+a.length)%a.length];const terms=item.slice(1).filter(Boolean);
try{
let selected=null;
for(const term of terms){
 const u="https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch="+encodeURIComponent(term)+"&srlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&format=json&origin=*";
 const d=await request(u,{},3000),hits=d.query?.search||[];
 if(!hits.length)continue;
 const titles=hits.map(v=>v.title).filter(Boolean).slice(0,8);
 const infoUrl="https://commons.wikimedia.org/w/api.php?action=query&titles="+encodeURIComponent(titles.join("|"))+"&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&format=json&origin=*";
 const id=await request(infoUrl,{},3000);
 const pages=Object.values(id.query?.pages||{}),candidate=pages.find(p=>p.imageinfo?.[0]?.thumburl||p.imageinfo?.[0]?.url);
 if(candidate){selected=candidate;break;}
}
if(!selected)throw new Error("Uygun fotoğraf bulunamadı");
const info=selected.imageinfo[0],meta=info.extmetadata||{};
return [{title:item[0],media_url:info.thumburl||info.url,source_url:"https://commons.wikimedia.org/wiki/"+encodeURIComponent(selected.title.replace(/^File:/,"").replace(/ /g,"_")),extra_text:String(meta.Artist?.value||"").replace(/<[^>]*>/g," ")+" · "+String(meta.LicenseShortName?.value||"")}]}catch{return [{title:item[0],body:"Fotoğraf şu anda yüklenemedi."}]}}
function sourceFallback(i,day){const pick=a=>a[((Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%a.length)+a.length)%a.length];const k=keys[i],note='Tarihte Bugün · kültür arşivi';if(k==='daily_word'){let x=pick(dailyWordEntries);return [{title:x[0][0].toLocaleUpperCase('tr-TR')+x[0].slice(1),body:x[1],source_url:'https://sozluk.gov.tr/?ara='+encodeURIComponent(x[0]),extra_text:note}]}if(k==='quote')return [{title:'',body:pick(dailyQuotes),extra_text:note}];if(k==='girl_names')return [dailyGirls,dailyBoys].map(a=>{let x=pick(a);return {title:x[0],body:x[1],extra_text:note}});if(!dailyExtras[k]||k==='photo')return [];let x=pick(dailyExtras[k]);if(k==='joke')return [{title:'',body:x,extra_text:note}];return [{title:x[0],body:x[1],extra_text:k==='poem'?'Tarihte Bugün için özgün şiir':k==='proverb'?'Örnek: '+x[2]:x[2]||note}]}
