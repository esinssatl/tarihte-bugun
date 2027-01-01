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
async function publishedIssue(day){
  const rows=await query('issues',{select:'id,issue_date',issue_date:'eq.'+day,limit:'1'});
  return rows[0]||null;
}
async function publishedDaily(day,issuePromise){
  // Match the source's issue-aware date scoping. If the issue service is down,
  // query the public date directly instead; never fetch archived or suppressed bodies.
  const issue=await issuePromise.catch(()=>null);
  const params={select:'section_key,title,body,extra_text,source_url,media_url,status,is_suppressed',
    section_key:'neq.special_day',status:'eq.published',is_suppressed:'eq.false',order:'sort_order.asc'};
  if(issue?.id!=null)params.issue_id='eq.'+issue.id;else params.content_date='eq.'+day;
  return (await query('daily_content',params)).filter(isPublishedDaily);
}
function isPublishedDaily(x){return x.status==='published'&&x.is_suppressed===false}
async function issueCover(issuePromise){
  const issue=await issuePromise;
  if(issue?.id==null)return [];
  return query('archive_items',{select:'title,media_url,origin_url,license,attribution',issue_id:'eq.'+issue.id,order:'created_at.desc',limit:'1'});
}
async function load(day){
  const issue=publishedIssue(day);
  const jobs={
    daily:publishedDaily(day,issue),
    history:loadHistory(day),
    people:query('historical_people',{select:'person_name,record_type,description',event_month_day:'eq.'+day.slice(5),order:'person_name.asc'}),
    stories:query('reader_submissions',{select:'id,nickname,title,body,category,created_at,user_id',status:'eq.approved',order:'created_at.desc'}),
    columns:query('newspaper_content',{select:'section_key,title,body,source_url',status:'eq.published',order:'published_at.desc'}),
    cover:issueCover(issue),
    visuals:loadMemberVisuals(),
    calendar:query('daily_content',{select:'content_date,title,body,status',section_key:'eq.special_day',status:'in.(published,archived)',order:'content_date.asc',limit:'1000'})
  };
  const results={day,loadedAt:Date.now()};
  const responses=await Promise.allSettled(Object.values(jobs));
  Object.keys(jobs).forEach((key,i)=>{results[key]=responses[i].value??null});
  if(results.daily)results.daily=results.daily.filter(isPublishedDaily);
  if(results.columns)results.columns=results.columns.filter(x=>!x.status||x.status==='published');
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
  const matching=results.daily.filter(x=>x.section_key===key&&isPublishedDaily(x));
  return matching[matching.length-1];
}
function names(results){
  return ['girl_names','boy_names'].flatMap((key,j)=>{
    const item=dayRow(results,key);
    return item?[{...item,title:j?t('Erkek isimleri','Boy names'):t('Kız isimleri','Girl names'),keepTitle:true}]:[];
  });
}
function eventRow(x){
  return {eventId:x.id,title:x.headline,body:cleanShareText(x.body),extra_text:x.category,
    source_url:x.source_url,displaySources:x.displaySources,media_url:x.image_url,imageSource:x.image_source_url,alt:x.image_alt,
    tag:x.verification_status==='verified'?t('Doğrulandı','Verified'):t('Yayımlanmış tarih kaydı','Published historical record')};
}
function records(i,r){
  if(i<2)return r.history?r.history.events.filter(x=>x.country_scope===(i===0?'turkiye':'world')).map(eventRow):null;
  if(i===11)return r.people?.map(x=>({title:x.person_name,body:x.description,group:x.record_type,keepTitle:true}))??null;
  if(i===15)return r.stories?.filter(readerVisible)??null;
  if(!r.daily)return null;
  if(i===12)return names(r);
  const item=dayRow(r,keys[i]);
  return item?[item]:[];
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
    ${i>=0&&i!==15?shareControls(x.title||title(i),shareAnchor(i,x)):''}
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
  if(page==='settings'){view.innerHTML=readerSettings()+resourceLinks();return}
  const day=iso(), results=editionCache.get(day);
  if((page==='home'||page==='calendar')&&window.SpecialDays){
    const anchor=view.querySelector(page==='home'?'.banner':'.date');
    anchor.after(SpecialDays.create(day,results?.calendar||[],en,countdownOpen,results?.calendar?'synced':results?'unavailable':'loading'));
  }
  if((page==='home'||page==='calendar'))view.querySelector('.date').insertAdjacentHTML('afterend',shareControls(t('Tarihte Bugün','Today in History')+' · '+formatEditionDate(date)));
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
      const cover=results.cover?.find(x=>safe(x.media_url)&&safe(x.origin_url));
      if(cover){
        const image='<figure class="archive-cover"><img src="'+esc(safe(cover.media_url))+'" alt="'+esc(cover.title||t('Arşiv fotoğrafı','Archive photograph'))+'" onerror="this.parentElement.hidden=true"><figcaption>'+esc([cover.title,cover.attribution,cover.license].filter(Boolean).join(' · '))+' '+sourceLink(cover.origin_url,t('Görsel kaynağı','Image source'))+'</figcaption></figure>';
        view.querySelector('.hero').insertAdjacentHTML('afterend',image);
      }
      view.querySelectorAll('.tile.history').forEach((el,i)=>{
        if(!results.history)return;
        const count=document.createElement('span');count.className='record-count';count.textContent=results.history.events.filter(x=>x.country_scope===(i===0?'turkiye':'world')).length+' '+t('haber','records');el.append(count);
      });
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
      if(i===15)p.setAttribute('data-reader-copy','');
      else if(!(useBody?row.keepBody:row.keepTitle))p.setAttribute('data-editorial-copy','');
      p.textContent=useBody?row.body||'':row.title;
      el.append(p);
    });
  }
  // Membership links and reader sections are present even during loading or on network failure.
  if(page==='home')view.insertAdjacentHTML('beforeend',memberSections(results)+resourceLinks());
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
  refreshReaderTranslation();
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
