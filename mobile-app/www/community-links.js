// Only explicit, user-initiated links to the source newspaper and its public resources.
const publicResources=[
 ['https://4mevsimsarkilar-star.github.io/Trabzon-Namaz-Vakitleri/','Namaz Vakitleri (Trabzon)','Prayer Times (Trabzon)'],
 ['https://www.youtube.com/channel/UCipCjQD1NXNHy-T6Mf34jZg','4mevsimşarkılar · YouTube','4mevsimşarkılar · YouTube'],
 [base+'arsiv.html','Tarih Arşivi','History Archive'],
 [base+'#open-work-policy','Çalışma Politikamız','Editorial Policy']
];
function newspaperURL(anchor=''){
  const u=new URL(base);u.searchParams.set('date',iso());
  if(calendarType!=='miladi')u.searchParams.set('calendar',calendarType);
  if(anchor)u.hash=anchor;return u.href;
}
function resourceLinks(){
  return '<section class="external-resources"><h2>'+t('Gazetenin diğer sayfaları','More from the newspaper')+'</h2><p class="notice">'+t('Bu bağlantılar ayrı web sitelerini açar.','These links open external websites.')+'</p>'+publicResources.map(([href,tr,eng])=>'<a class="resource-link" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(t(tr,eng))+' ↗</a>').join('')+'</section>';
}
function shareAnchor(i,record){
  if((i===0||i===1)&&record?.eventId)return 'event-'+record.eventId;
  return ['turkiye','dunya','daily-word','daily-quote','daily-poem-title','daily-recipe-title','daily-riddle','daily-proverb','daily-discover-title','daily-music-title','daily-photo-image','kisiler','daily-girl-names','daily-joke','daily-fact-title','murekkep'][i]||'';
}
function shareControls(label,anchor=''){
  const href=newspaperURL(anchor);
  // Data attributes are escaped. No private reader fields or raw editorial body are transmitted.
  return '<details class="share-tools"><summary>'+t('Paylaş','Share')+' ↗</summary><div class="share-buttons"><button type="button" data-share-title="'+esc(label)+'" data-share-url="'+esc(href)+'" onclick="shareNewspaper(this)">'+t('Diğer uygulamalar','Share with other apps')+'</button><button type="button" data-share-url="'+esc(href)+'" onclick="copyNewspaper(this)">'+t('Bağlantıyı kopyala','Copy link')+'</button><a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text='+esc(encodeURIComponent(label+' '+href))+'">WhatsApp ↗</a><a target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u='+esc(encodeURIComponent(href))+'">Facebook ↗</a><a target="_blank" rel="noopener noreferrer" href="https://twitter.com/intent/tweet?url='+esc(encodeURIComponent(href))+'&amp;text='+esc(encodeURIComponent(label))+'">X ↗</a><a target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url='+esc(encodeURIComponent(href))+'&amp;text='+esc(encodeURIComponent(label))+'">Telegram ↗</a><a href="mailto:?subject='+esc(encodeURIComponent(label))+'&amp;body='+esc(encodeURIComponent(href))+'">'+t('E-posta','Email')+'</a></div><label class="share-url">'+t('Paylaşım bağlantısı','Share link')+'<input readonly value="'+esc(href)+'" onclick="this.select()"></label><p class="notice" role="status"></p></details>';
}
function shareStatus(button,text){const host=button.closest('.share-tools');if(host)host.querySelector('[role="status"]').textContent=text}
async function copyNewspaper(button){
  const href=button.dataset.shareUrl;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(href);shareStatus(button,t('Bağlantı kopyalandı.','Link copied.'));return}}
  catch{}
  const input=button.closest('.share-tools')?.querySelector('input');input?.focus();input?.select();
  try{if(document.execCommand('copy')){shareStatus(button,t('Bağlantı kopyalandı.','Link copied.'));return}}catch{}
  shareStatus(button,t('Bağlantıyı seçip kopyalayabilirsiniz.','Select and copy the link manually.'));
}
async function shareNewspaper(button){
  if(navigator.share){
    try{await navigator.share({title:button.dataset.shareTitle,url:button.dataset.shareUrl});return}
    catch(e){if(e?.name==='AbortError')return}
  }
  await copyNewspaper(button);
}
