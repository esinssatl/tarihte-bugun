/* Special-day calendar from the original Tarihte Bugün newspaper.
   Fixed religious dates are the source site's 2027/2028 data, not inferred dates.
   Editor-published entries override defaults; archived entries hide matching defaults. */
(function(root){
"use strict";
const religious=[["2027-01-04","Miraç Kandili","Dinî gün"],["2027-01-22","Berat Kandili","Dinî gün"],["2027-02-08","Ramazan ayının başlangıcı","Dinî gün"],["2027-03-05","Kadir Gecesi","Dinî gün"],["2027-03-09","Ramazan Bayramı","Dinî bayram"],["2027-05-16","Kurban Bayramı","Dinî bayram"],["2027-06-06","Hicrî Yılbaşı","Dinî gün"],["2027-06-15","Aşure Günü","Dinî gün"],["2027-08-13","Mevlid Kandili","Dinî gün"],["2027-11-29","Üç Ayların Başlangıcı","Dinî gün"],["2027-12-02","Regaib Kandili","Dinî gün"],["2027-12-24","Miraç Kandili","Dinî gün"],["2028-02-27","Ramazan Bayramı","Dinî bayram"],["2028-05-05","Kurban Bayramı","Dinî bayram"],["2028-01-11","Berat Kandili","Dinî gün"],["2028-01-28","Ramazan ayının başlangıcı","Dinî gün"],["2028-02-22","Kadir Gecesi","Dinî gün"],["2028-02-27","Ramazan Bayramı","Dinî bayram"],["2028-05-05","Kurban Bayramı","Dinî bayram"],["2028-05-25","Hicrî Yılbaşı","Dinî gün"],["2028-06-03","Aşure Günü","Dinî gün"],["2028-08-02","Mevlid Kandili","Dinî gün"],["2028-11-18","Üç Ayların Başlangıcı","Dinî gün"],["2028-11-23","Regaib Kandili","Dinî gün"],["2028-12-13","Miraç Kandili","Dinî gün"],["2028-12-30","Berat Kandili","Dinî gün"]];
const annual=[
["01-01","Yılbaşı","Resmî gün"],["02-14","Sevgililer Günü","Önemli gün"],["03-08","Dünya Kadınlar Günü","Önemli gün"],
["04-23","Ulusal Egemenlik ve Çocuk Bayramı","Millî bayram"],["05-01","Emek ve Dayanışma Günü","Resmî gün"],
["05-19","Atatürk’ü Anma, Gençlik ve Spor Bayramı","Millî bayram"],["06-05","Dünya Çevre Günü","Önemli gün"],
["07-15","Demokrasi ve Millî Birlik Günü","Millî gün"],["08-30","Zafer Bayramı","Millî bayram"],
["10-29","Cumhuriyet Bayramı","Millî bayram"],["11-20","Dünya Çocuk Hakları Günü","Önemli gün"],["11-24","Öğretmenler Günü","Önemli gün"]
];
const english=new Map([
["Yılbaşı","New Year's Day"],["Sevgililer Günü","Valentine's Day"],["Dünya Kadınlar Günü","International Women's Day"],
["Ulusal Egemenlik ve Çocuk Bayramı","National Sovereignty and Children's Day"],["Emek ve Dayanışma Günü","Labour and Solidarity Day"],
["Atatürk’ü Anma, Gençlik ve Spor Bayramı","Commemoration of Atatürk, Youth and Sports Day"],["Dünya Çevre Günü","World Environment Day"],
["Demokrasi ve Millî Birlik Günü","Democracy and National Unity Day"],["Zafer Bayramı","Victory Day"],["Cumhuriyet Bayramı","Republic Day"],
["Dünya Çocuk Hakları Günü","World Children's Day"],["Öğretmenler Günü","Teachers' Day"],["Anneler Günü","Mother's Day"],["Babalar Günü","Father's Day"],
["Miraç Kandili","Night of Ascension"],["Berat Kandili","Mid-Sha'ban"],["Ramazan ayının başlangıcı","Start of Ramadan"],["Kadir Gecesi","Laylat al-Qadr"],
["Ramazan Bayramı","Eid al-Fitr"],["Kurban Bayramı","Eid al-Adha"],["Hicrî Yılbaşı","Islamic New Year"],["Aşure Günü","Ashura"],
["Mevlid Kandili","Mawlid"],["Üç Ayların Başlangıcı","Start of the Three Sacred Months"],["Regaib Kandili","Laylat al-Raghaib"],
["Resmî gün","Official holiday"],["Önemli gün","Special day"],["Millî bayram","National holiday"],["Millî gün","National day"],["Dinî gün","Religious observance"],["Dinî bayram","Religious holiday"]
]);
const pad=n=>String(n).padStart(2,"0");
function dayNumber(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
 const stamp=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?stamp/86400000:NaN;
}
function nthWeekday(year,month,nth){
 const first=new Date(String(year).padStart(4,"0")+"-"+pad(month)+"-01T00:00:00Z").getUTCDay();
 return String(year).padStart(4,"0")+"-"+pad(month)+"-"+pad(1+(7-first)%7+7*(nth-1));
}
function upcoming(reference,managed=[]){
 const start=dayNumber(reference);if(!Number.isFinite(start))return [];
 const year=Number(reference.slice(0,4)), map=new Map(), suppressed=new Set();
 const key=(date,name)=>date+"|"+name;
 const valid=(row)=>row&&Number.isFinite(dayNumber(row.content_date))&&typeof row.title==="string"&&row.title.trim().length>0;
 const entries=Array.isArray(managed)?managed.filter(valid):[];
 for(const r of entries)if(r.status==="archived")suppressed.add(key(r.content_date,r.title));
 const add=(date,name,type,override=false)=>{
   const when=dayNumber(date), id=key(date,name);
   if(!Number.isFinite(when)||when<start||(!override&&suppressed.has(id)))return;
   map.set(id,{date,name,type,days:when-start});
 };
 for(let y=year;y<=Math.min(year+2,9999);y++){
   const prefix=String(y).padStart(4,"0");
   for(const [md,name,type] of annual)add(prefix+"-"+md,name,type);
   add(nthWeekday(y,5,2),"Anneler Günü","Önemli gün");add(nthWeekday(y,6,3),"Babalar Günü","Önemli gün");
 }
 for(const e of religious)add(...e);
 for(const r of entries)if(r.status==="published")add(r.content_date,r.title,typeof r.body==="string"&&r.body.trim()?r.body:"Önemli gün",true);
 return [...map.values()].sort((a,b)=>a.days-b.days||a.name.localeCompare(b.name,"tr")).slice(0,6);
}
function label(name,en){return en?(english.get(name)||name):name}
function remaining(n,en,short=false){
 if(n===0)return en?"Today":"Bugün";
 return en?(n===1?"1 day":n+" days")+(short?"":" left"):n+" gün"+(short?"":" kaldı");
}
function create(reference,managed,en,expanded=false,syncStatus="loading"){
 const entries=upcoming(reference,managed), box=document.createElement("details");box.id="special-countdown";box.className="special-countdown";box.open=Boolean(expanded);
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const summary=el("summary","special-countdown-summary"), line=el("span","special-countdown-text"),next=entries[0];
 if(next){line.append(el("span","special-countdown-name",label(next.name,en)),el("strong","special-countdown-days",remaining(next.days,en)))}
 else line.append(el("span","special-countdown-name",en?"Special-day calendar unavailable":"Özel gün takvimi hazırlanıyor"));
 summary.append(line,el("span","special-countdown-chevron","⌄"));box.append(summary);
 const pane=el("div","special-days-panel");
 pane.append(el("h2","special-days-heading",en?"Upcoming special days":"Yaklaşan özel günler"));
 const list=el("ul","special-days-list");
 for(const e of entries){
  const li=el("li","special-day-row"),left=el("div","special-day-info"),title=el("strong","",label(e.name,en)),meta=el("span","special-day-meta",label(e.type,en)+" · "+new Intl.DateTimeFormat(en?"en-US":"tr-TR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(e.date+"T00:00:00Z")));
  left.append(title,meta);li.append(left,el("b","special-day-remaining",remaining(e.days,en,true)));list.append(li);
 }
 pane.append(list);
 if(syncStatus==="unavailable")pane.append(el("p","special-day-note",en?"Standard calendar. Editor updates may be unavailable.":"Standart takvim. Editör güncellemeleri şu anda alınamayabilir."));
 if(syncStatus==="loading")pane.append(el("p","special-day-note",en?"Checking calendar updates…":"Takvim güncellemeleri kontrol ediliyor…"));
 box.append(pane);return box;
}
const api=Object.freeze({upcoming,remaining,label,create});
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.SpecialDays=api;
})(typeof globalThis!=="undefined"?globalThis:this);
