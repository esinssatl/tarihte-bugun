// Mirror of 4mevsimsarkilar-star/tarihte-bugun script.js @ eea1f61 (read-only).
// Keep the feed order, per-language limits, ranking and duplicate logic in sync.
function cleanShareText(value=""){
 const text=String(value||"");
 const markers=["Bu olay otomatik takvim akışında keşfedilmiştir.","Bu kayıt otomatik tarih akışından keşfedilmiştir."];
 const positions=markers.map(marker=>text.toLocaleLowerCase("tr-TR").indexOf(marker.toLocaleLowerCase("tr-TR"))).filter(index=>index>=0);
 return (positions.length?text.slice(0,Math.min(...positions)):text).trim();
}
    const isTurkishEvent=text=>{
      const normalized=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
      const tokens=new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
      const markers=["turkiye","turk","turkey","turkish","osmanli","ottoman","selcuklu","seljuk","ankara","istanbul","izmir","bursa","edirne","konya","samsun","erzurum","sivas","canakkale","sakarya","amasya","trabzon","adana","antalya","diyarbakir","urfa","gaziantep","eskisehir","kayseri","corum","rize","mardin","bitlis","hakkari","tunceli","kars","agri","bingol","balikesir","kutahya","afyon","manisa","aydin","mersin","hatay","malatya","elazig","kirsehir","yozgat","tokat","giresun","artvin","bolu","duzce","zonguldak","kastamonu","nigde","nevsehir","mus","sirnak","batman","siirt","igdir","osmaniye","kilis","aksaray","karaman","bayburt","gumushane","sinop","tekirdag","kirklareli","bilecik","isparta","burdur","mugla","denizli","usak","kocaeli","yalova","tbmm","ataturk","necatigil","yok"];
      if(markers.some(marker=>tokens.has(marker)))return true;
      const phrases=["mustafa kemal","ismet inonu","adnan menderes","cumhuriyet halk partisi","turkiye cumhuriyeti","turkiye buyuk millet meclisi","meclis i mebusan","kurtulus savasi","milli mucadele","buyuk taarruz","misak i milli","demokratik toplum partisi","demokrasi partisi","demokrat parti","refah partisi","milliyetci hareket partisi","milli nizam partisi","milli selamet partisi","milli guvenlik kurulu","dogu illeri","birinci genel mufettislik","fikir ve sanat eserleri kanunu","hurriyet gazetesi","ahmet oktay","bebek maksim","van golu","van deprem","van cig","van da","lakap ve unvanlar kaldirildi","adana gorusmesi","sivas kongresi","erzurum kongresi","anadolu ve rumeli mudafaai hukuk","trabzon muhafaza i hukuk"];
      if(phrases.some(phrase=>normalized.includes(phrase)))return true;
      return normalized.includes("anayasa mahkemesi")&&!/(kanada|abd|amerika|birlesik krallik|guney afrika|isvec|fransa|almanya)/.test(normalized);
    };
async function loadHistory(day) {
  const month=Number(day.slice(5,7)), date=Number(day.slice(8));
  const feeds=await Promise.allSettled([
    query('historical_events',{select:'id,event_date,headline,body,country_scope,category,verification_status,is_published,is_suppressed,quality_score',
      event_date:'eq.'+day, is_suppressed:'eq.false', is_published:'eq.true', order:'quality_score.desc,created_at.asc'}),
    query('period_history_events',{select:'id,event_year,event_text,source_url,source_name',day_month:'eq.'+day.slice(5),order:'event_year.asc',limit:'100'}),
    readFeed('en',month+'/'+date), readFeed('tr',day.slice(5).replace('-','/')),
    request('https://raw.githubusercontent.com/padisahlaratlasi/padisahlar-atlasi-data/main/events.csv',{cache:'force-cache'},8000,'text')
  ]);
  if(feeds.every(r=>r.status==='rejected'))throw Error('History unavailable');
  const [primary,period,world,tr,csv]=feeds.map(r=>r.value);
  const events=(primary||[]).filter(e=>e.is_published!==false && !e.is_suppressed);
  const merged=await sourceEvents(day,events,period||[],world||[],tr||[],csv);
  if(!primary&&!merged.length) throw Error('History unavailable');
  return {events:merged,partial:feeds.some(r=>r.status==='rejected')};
}
async function readFeed(lang,path){
  const feed=await request('https://api.wikimedia.org/feed/v1/wikipedia/'+lang+'/onthisday/events/'+path,
    {headers:{accept:'application/json'}});
  if(!Array.isArray(feed.events))throw Error('Invalid history feed');
  return feed.events;
}
async function sourceEvents(dateValue,events,periodHistoryEvents,worldItems,turkishItems,csv){
  const eventSourceMap=new Map();
  try{
    const ids=events.map(e=>e.id);
    if(ids.length){
      const links=await query('event_sources',{select:'event_id,source_id',event_id:'in.('+ids.join(',')+')'});
      const sourceIds=[...new Set(links.map(x=>x.source_id))];
      if(sourceIds.length){
        const sources=await query('sources',{select:'id,institution,source_title,source_url,notes',id:'in.('+sourceIds.join(',')+')'});
        const map=new Map(sources.map(x=>[x.id,x]));
        for(const link of links){
          if(!map.has(link.source_id))continue;
          if(!eventSourceMap.has(link.event_id))eventSourceMap.set(link.event_id,[]);
          eventSourceMap.get(link.event_id).push(map.get(link.source_id));
        }
      }
    }
  } catch { console.warn('Linked sources unavailable'); }
        worldItems.slice(0,30).forEach((item,index)=>{
          if(!item)return;
          const text=String(item.text||"").trim();
          const year=Number(item.year);
          const page=Array.isArray(item.pages)?item.pages.find(x=>x&&x.title):null;
          const pageTitle=String(page?.title||"").replaceAll("_"," ").trim();
          if(!text||!Number.isFinite(year)||isTurkishEvent(text+" "+pageTitle))return;
          const titleKey=(year+" "+text).toLocaleLowerCase("en").replace(/[^a-z0-9]+/g," ").trim();
          if(events.some(ev=>(String(ev.headline||"")+" "+String(ev.body||"")).toLocaleLowerCase("en").replace(/[^a-z0-9]+/g," ").includes(titleKey)))return;
          const articleUrl=String(page?.content_urls?.desktop?.page||(
            pageTitle?"https://en.wikipedia.org/wiki/"+encodeURIComponent(pageTitle.replace(/ /g,"_")):""
          ));
          events.push({
            id:"world-onthisday-"+dateValue.slice(5)+"-"+year+"-"+index,
            event_date:dateValue,
            country_scope:"world",
            headline:text,
            body:year+" yılında: "+text+"\n\nUluslararası tarih akışından alınan keşif kaydıdır. Ayrıntılar bağlantılı ansiklopedi sayfasından incelenebilir.",
            category:"Dünya tarihi",
            verification_status:"source_pending",
            source_url:articleUrl,
            source_name:"Uluslararası tarih akışı • Wikipedia (İngilizce)"
          });
        });
        turkishItems.slice(0,40).forEach((item,index)=>{
          if(!item)return;
          const text=String(item.text||"").trim();
          const year=Number(item.year);
          const page=Array.isArray(item.pages)?item.pages.find(x=>x&&x.title):null;
          const pageTitle=String(page?.title||"").replaceAll("_"," ").trim();
          if(!text||!Number.isFinite(year))return;
          const articleUrl=String(page?.content_urls?.desktop?.page||(
            pageTitle?"https://tr.wikipedia.org/wiki/"+encodeURIComponent(pageTitle.replace(/ /g,"_")):""
          ));
          const imageUrl=String(page?.thumbnail?.source||page?.originalimage?.source||"");
          events.push({
            id:"tr-onthisday-"+dateValue.slice(5)+"-"+year+"-"+index,
            event_date:dateValue,
            country_scope:isTurkishEvent(text+" "+pageTitle)?"turkiye":"world",
            headline:text,
            body:year+" yılında: "+text+"\n\nTürkçe tarih kaynağından alınan kayıttır.",
            category:"Türkçe tarih arşivi",
            verification_status:"source_pending",
            source_url:articleUrl,
            source_name:"Türkçe tarih akışı • Türkçe Wikipedia",
            image_url:imageUrl,
            image_source_url:articleUrl,
            image_alt:pageTitle||text
          });
        });
    const existingEventKeys=new Set(events.map(e=>(e.headline||"").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim()));
    periodHistoryEvents.forEach(record=>{
      if(!record?.event_text)return;
      const headline=String(record.event_year)+" — "+record.event_text;
      const key=record.event_text.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim();
      if(existingEventKeys.has(key))return;
      events.push({id:"gaste-"+record.id,event_date:dateValue,country_scope:isTurkishEvent(record.event_text)?"turkiye":"world",headline,body:"Kaynak bağlantısı eklenmiştir; okuyucu ayrıntıları ilgili kaynaktan inceleyebilir.",category:"Arşiv kaydı",verification_status:"source_pending",source_url:record.source_url,source_name:record.source_name});
      existingEventKeys.add(key);
    });
    if(csv){
        const parseCsv=(value)=>{
          const rows=[];let row=[],field="",quoted=false;
          for(let i=0;i<value.length;i++){
            const ch=value[i];
            if(quoted){
              if(ch==='"'&&value[i+1]==='"'){field+='"';i++;}
              else if(ch==='"')quoted=false;
              else field+=ch;
            }else if(ch==='"')quoted=true;
            else if(ch===","){row.push(field);field="";}
            else if(ch==="\n"){row.push(field);rows.push(row);row=[];field="";}
            else if(ch!=="\r")field+=ch;
          }
          if(field.length||row.length){row.push(field);rows.push(row);}
          return rows;
        };
        const rows=parseCsv(csv),headers=rows.shift()||[];
        const col=name=>headers.indexOf(name);
        const sourceRows=rows.map(row=>({
          id:row[col("id")],name:row[col("name_tr")],year:Number(row[col("year")]),
          type:row[col("type_tr")],sultan:row[col("sultan_tr")],source:row[col("source_url")]
        })).filter(x=>x.name&&Number.isFinite(x.year)&&String(x.year)!=="0"&&x.year>=1200&&x.year<=2026);
        if(sourceRows.length){
          const seed=(Number(dateValue.slice(5,7))*31+Number(dateValue.slice(8,10)))%sourceRows.length;
          const selected=Array.from({length:6},(_,i)=>sourceRows[(seed+i*7)%sourceRows.length]);
          selected.forEach(item=>{
            const id="ottoman-chronology-"+item.id;
            if(events.some(ev=>ev.id===id))return;
            events.push({
              id,event_date:dateValue,country_scope:"turkiye",
              headline:item.year+" — "+item.name,
              body:"Osmanlı tarihinden kronolojik seçki. Dönem: "+item.year+"; olay türü: "+(item.type||"tarihî olay")+(item.sultan?" • Hükümdar: "+item.sultan:"")+".",
              category:"Osmanlı tarihi",verification_status:"source_pending",
              source_url:item.source||"https://padisahlaratlasi.com/acik-veri/",
              source_name:"Osmanlı kronolojisi • Padişahlar Atlası",chronology_only:true,event_year:item.year
            });
          });
        }
    }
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
