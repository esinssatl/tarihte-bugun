// Mirror of the public source newspaper, latest inspected commit 89764094761c6bb9ffd634ad99ffb4ef8a7fedfc.
// No live discovery feeds: only the already-published, unsuppressed historical archive.
function cleanShareText(value=""){
 const text=String(value||"");
 const markers=["Bu olay otomatik takvim akışında keşfedilmiştir.","Bu kayıt otomatik tarih akışından keşfedilmiştir."];
 const positions=markers.map(marker=>text.toLocaleLowerCase("tr-TR").indexOf(marker.toLocaleLowerCase("tr-TR"))).filter(index=>index>=0);
 return (positions.length?text.slice(0,Math.min(...positions)):text).trim();
}
    const isLikelyForeignLanguageEvent=value=>{
      const narrative=String(value||"").split(/\n{2,}/)[0].trim();
      if(!narrative)return false;
      const normalized=narrative.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
      const words=normalized.split(/[^a-z0-9]+/).filter(Boolean);
      if(words.length<5)return false;
      const english=new Set(["the","and","of","from","with","during","under","after","before","first","last","was","were","is","are","by","on","in","at","for","to","as","when","who","which","that","its","his","her","their","has","had","have","been","into","over","against","between","until","while","born","died","captured","launched","opened","closed","signed","king","queen","president","army","forces","city","town","united","states","world","election","coronation","formed","founded","established","documented","sign","celebration","christmas","rome","recorded","released","published","announced","takes","took","control","becomes","became","kingdom","battle","death","birth","recognized","proclaimed","reigned","ruled","fought","defeated","invaded","founded"]);
      const german=new Set(["der","die","das","den","dem","des","ein","eine","einer","eines","und","oder","von","vom","zum","zur","mit","nach","uber","unter","durch","gegen","wird","wurde","werden","ist","war","sind","hat","haben","bei","als","auf","im","am","an","aus","fur","seine","ihrer","nicht","auch","stadt","krieg","schlacht","geboren","gestorben","koenig","koenigs","papst","kaiser","kaisers","reich","heiligen","getauft","taufen","nachweislich","ersten","übernimmt","uebernimmt","krönt","kroent","wird","wurden","wurde","lässt","laesst","sich","seine","seiner","ihre","ihren","ihrem","zum","zur","auf","aus","einer","einem","einen","denen","dass","auch","noch","hatte","hatten","während","waehrend"]);
      const turkish=new Set(["ve","bir","bu","su","ile","olarak","icin","olan","ise","hem","sonra","once","yilinda","tarihinde","tarafindan","oldu","edildi","yapildi","basladi","kabul","ilan","doneminde","acildi","kuruldu","imzalandi","secildi","dogdu","sehrinde","ulkesinde","sirasinda","sonucunda","uzerine","hakkinda","arasinda","gerceklesti","tamamlandi"]);
      const enCount=words.filter(w=>english.has(w)).length;
      const deCount=words.filter(w=>german.has(w)).length;
      const trCount=words.filter(w=>turkish.has(w)).length;
      const hasTrChars=/[çğışıÇĞİŞ]/.test(narrative);
      const hasTrMorphology=/\b[a-z]{4,}(?:larini|lerini|lari|leri|sinda|sinde|dan|den|tan|ten|dir|dır|dur|dür|tir|tır|tur|tür|mis|mış|mus|muş|di|dı|du|dü|ti|tı|tu|tü|yor|arak|erek|ince|irken|nin|nın|nun|nün)\b/i.test(normalized);
      if(trCount>=2||hasTrChars||hasTrMorphology)return false;
      return enCount>=2||deCount>=2;
    };

async function loadHistory(day) {
  const events=(await query('historical_events',{
    select:'id,event_date,event_month_day,headline,body,country_scope,category,verification_status,is_published,is_suppressed,quality_score',
    event_month_day:'eq.'+day.slice(5),is_suppressed:'eq.false',is_published:'eq.true',order:'quality_score.desc,created_at.asc'
  })).filter(e=>e.is_published===true&&e.is_suppressed===false&&['turkiye','world'].includes(e.country_scope)&&!isLikelyForeignLanguageEvent(String(e.headline||'')+' '+String(e.body||'')));
  const eventSourceMap=new Map();
  let partial=false;
  // Chunk IDs so a long published edition cannot exceed URL limits.
  const ids=events.map(e=>String(e.id)).filter(id=>/^[a-zA-Z0-9_-]+$/.test(id));
  const batch=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
  try{
    const links=(await Promise.all(batch(ids,60).map(x=>query('event_sources',{select:'event_id,source_id',event_id:'in.('+x.join(',')+')'})))).flat();
    const sourceIds=[...new Set(links.map(x=>String(x.source_id)).filter(id=>/^[a-zA-Z0-9_-]+$/.test(id)))];
    const sources=(await Promise.all(batch(sourceIds,60).map(x=>query('sources',{select:'id,institution,source_title,source_url,notes',id:'in.('+x.join(',')+')'})))).flat();
    const map=new Map(sources.map(x=>[String(x.id),x]));
    for(const link of links){
      const source=map.get(String(link.source_id));if(!source)continue;
      if(!eventSourceMap.has(link.event_id))eventSourceMap.set(link.event_id,[]);
      eventSourceMap.get(link.event_id).push(source);
    }
  }catch{partial=true}
  return {events:dedupePublishedEvents(events,eventSourceMap),partial};
}
function dedupePublishedEvents(events,eventSourceMap){
    // Aynı tarihî olayı farklı cümlelerle veren kayıtları tek haberde birleştir.
    const normalizeEventText=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US").replace(/\b(19|20)\d{2}\b/g," ").replace(/[^a-z0-9]+/g," ").trim();
    const stopEventWords=new Set(["yilinda","oldu","olarak","ile","icin","bir","the","and","was","were","from","that","this","its","of","in","on","at","to","ve","da","de","nin","nın","nun","nün","sonra","once"]);
    const eventTokens=value=>new Set(normalizeEventText(value).split(" ").filter(w=>w.length>2&&!stopEventWords.has(w)));
    const getEventYear=ev=>{const match=String(ev.body||ev.headline||"").match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);return match?Number(match[0]):null;};
    const dedupedEvents=[];
    for(const ev of events){
      const tokens=eventTokens((ev.headline||"")+" "+(ev.body||""));
      const year=getEventYear(ev);
      let duplicate=null;
      if(tokens.size>=2&&year){
        duplicate=dedupedEvents.find(existing=>{
          if(getEventYear(existing)!==year)return false;
          const other=eventTokens((existing.headline||"")+" "+(existing.body||""));
          let overlap=0;for(const token of tokens)if(other.has(token))overlap++;
          return overlap/Math.max(1,Math.min(tokens.size,other.size))>=0.82 && Math.min(tokens.size,other.size)>=3;
        })||null;
      }
      if(!duplicate){dedupedEvents.push(ev);continue;}
      const merged=eventSourceMap.get(duplicate.id)||[];
      const incoming=eventSourceMap.get(ev.id)||[];
      eventSourceMap.set(duplicate.id,[...merged,...incoming]);
      if(ev.image_url&&!duplicate.image_url){
        duplicate.image_url=ev.image_url;
        duplicate.image_source_url=ev.image_source_url||ev.source_url;
        duplicate.image_alt=ev.image_alt||ev.headline;
      }
      if(ev.source_url){
        duplicate._mergedSources=duplicate._mergedSources||[];
        duplicate._mergedSources.push({institution:ev.source_name||"İlişkili kaynak",source_title:ev.headline,source_url:ev.source_url,notes:"Aynı olayın eşleşen ikinci kaydı; ayrı haber olarak gösterilmedi."});
      }
    }
    events.splice(0,events.length,...dedupedEvents);
    for(const ev of events){
        const linkedSources=(eventSourceMap.get(ev.id)||[])
          .filter(sourceRecord=>{
            const institution=String(sourceRecord.institution||"");
            const title=String(sourceRecord.source_title||"");
            const notes=String(sourceRecord.notes||"");
            if(/wikimedia|wikipedia/i.test(institution))return false;
            // Genel arama formları ve sorgu sayfaları gerçek belge eşleşmesi değildir.
            if(/katalog araması|katalog arama:|tutanak ve karar araması|gazete ve dergi araması|arama bağlantısıdır|formda aranacak ifade/i.test(title+" "+notes))return false;
            if(/^(Library of Congress — resmî dijital koleksiyon|Europeana — Avrupa kültürel miras koleksiyonları)$/.test(institution))return false;
            return true;
          })
          .sort((a,b)=>{
            const rank=name=>["T.C. Cumhurbaşkanlığı Devlet Arşivleri Başkanlığı","Türk Tarih Kurumu Arşivi — katalog sonucu (otomatik aday)","Türk Tarih Kurumu Arşivi","Türkiye Büyük Millet Meclisi — Tutanak Arşivi","Millî Kütüphane — Süreli Yayınlar","Library of Congress — SRU katalog sonucu (otomatik aday)","Library of Congress — katalog sonucu (otomatik aday)","Library of Congress — resmî dijital koleksiyon","Europeana — Avrupa kültürel miras koleksiyonları"].indexOf(name);
            const ar=rank(a.institution),br=rank(b.institution);
            return (ar<0?99:ar)-(br<0?99:br);
          });
        const sourceItems=[...linkedSources,...(ev._mergedSources||[])].slice(0,8).filter(sourceRecord=>sourceRecord.source_url).map(sourceRecord=>({
          label:/^Library of Congress — (?:SRU )?katalog sonucu/i.test(sourceRecord.institution||"") ? "Library of Congress: "+String(sourceRecord.source_title||"Katalog kaydı").slice(0,72) : /^Türk Tarih Kurumu Arşivi — katalog sonucu/i.test(sourceRecord.institution||"") ? "Türk Tarih Kurumu: "+String(sourceRecord.source_title||"Katalog kaydı").slice(0,72) : sourceRecord.institution,
          url:sourceRecord.source_url,
          note:sourceRecord.notes||sourceRecord.source_title||sourceRecord.institution
        }));
        if(ev.source_url)sourceItems.push({label:ev.source_name||"Kaynak kaydı",url:ev.source_url,note:""});
        const uniqueSources=[...new Map(sourceItems.map(item=>[item.url,item])).values()];
        ev.displaySources=uniqueSources;
    }
    return events;
}
