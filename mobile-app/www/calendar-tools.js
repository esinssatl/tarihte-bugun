// Calendar conversion follows the source newspaper's Rumi reform convention.
// Browsing and content requests always use the Gregorian ISO date.
const calendarTypes=['miladi','hicri','rumi'];
let calendarType=calendarTypes.includes(localStorage.getItem('calendarType'))?localStorage.getItem('calendarType'):'miladi';
let calendarCursor=null;
const rumiMonths=['Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Teşrin-i Evvel','Teşrin-i Sani','Kanun-ı Evvel','Kanun-ı Sani','Şubat'];
const rumiMonthsEN=['March','April','May','June','July','August','September','October','November','December','January','February'];
function dayISO(d){return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function calendarDay(d,n=0){const result=new Date(d);result.setHours(12,0,0,0);result.setDate(result.getDate()+n);return result}
function julianParts(date){
  const month=date.getMonth()+1,day=date.getDate(),a=Math.floor((14-month)/12),y=date.getFullYear()+4800-a,m=month+12*a-3;
  const jdn=day+Math.floor((153*m+2)/5)+365*y+Math.floor(y/4)-Math.floor(y/100)+Math.floor(y/400)-32045;
  const b=jdn+32082,c=Math.floor((4*b+3)/1461),d=b-Math.floor(1461*c/4),e=Math.floor((5*d+2)/153);
  return {day:d-Math.floor((153*e+2)/5)+1,month:e+3-12*Math.floor(e/10),year:c-4800+Math.floor(e/10)};
}
function calendarParts(d,type=calendarType,english=en){
  if(type==='hicri'){
    const locale=english?'en-US':'tr-TR';
    let f=new Intl.DateTimeFormat(locale,{calendar:'islamic-umalqura',day:'numeric',month:'long',year:'numeric'});
    if(f.resolvedOptions().calendar!=='islamic-umalqura')f=new Intl.DateTimeFormat(locale,{calendar:'islamic',day:'numeric',month:'long',year:'numeric'});
    const p={};for(const part of f.formatToParts(d))p[part.type]=part.value;
    return {day:Number(p.day),month:p.month,year:Number(p.year),key:p.year+'|'+p.month};
  }
  if(type==='rumi'){
    const before=calendarDay(d)<new Date(1917,2,1,12);
    const p=before?julianParts(d):{day:d.getDate(),month:d.getMonth()+1,year:d.getFullYear()};
    const index=(p.month+9)%12,year=p.year-(before&&p.month<3?585:584);
    return {day:p.day,month:(english?rumiMonthsEN:rumiMonths)[index],year,key:year+'|'+index};
  }
  return {day:d.getDate(),month:d.toLocaleDateString(english?'en-US':'tr-TR',{month:'long'}),year:d.getFullYear(),key:d.getFullYear()+'|'+d.getMonth()};
}
function formatEditionDate(d,type=calendarType,english=en){
  if(type==='miladi')return d.toLocaleDateString(english?'en-US':'tr-TR',{day:'numeric',month:'long',year:'numeric'});
  const p=calendarParts(d,type,english);return p.day+' '+p.month+' '+p.year+(type==='hicri'?(english?' AH':' H'):(english?' Rumi':' Rumi'));
}
function monthDays(d,type=calendarType){
  let start=calendarDay(d),key=calendarParts(start,type).key;
  for(let n=0;n<40&&calendarParts(calendarDay(start,-1),type).key===key;n++)start=calendarDay(start,-1);
  const days=[];
  for(let n=0;n<40;n++){const day=calendarDay(start,n);if(calendarParts(day,type).key!==key)break;days.push(day)}
  return days;
}
function setCalendarType(type){
  if(!calendarTypes.includes(type))return;
  calendarType=type;localStorage.setItem('calendarType',type);calendarCursor=calendarDay(date);render();
}
function moveCalendarMonth(n){
  const days=monthDays(calendarCursor||date);
  calendarCursor=calendarDay(n<0?days[0]:days[days.length-1],n<0?-1:1);render();
}
function chooseCalendarDay(isoDay){calendarCursor=null;pick(isoDay)}
function calendarSelector(){
  const labels=[t('Miladi','Gregorian'),t('Hicri','Hijri'),t('Rumi','Rumi')];
  return '<div class="calendar-switch" role="group" aria-label="'+t('Takvim türü','Calendar type')+'">'+calendarTypes.map((type,i)=>'<button type="button" aria-pressed="'+(type===calendarType)+'" onclick="setCalendarType(\''+type+'\')">'+labels[i]+'</button>').join('')+'</div>';
}
function monthCalendar(){
  const cursor=calendarCursor||date,parts=calendarParts(cursor),days=monthDays(cursor),offset=(days[0].getDay()+6)%7;
  const weekdays=en?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
  return '<section class="month-calendar" aria-label="'+t('Ay takvimi','Month calendar')+'"><div class="month-head"><button type="button" aria-label="'+t('Önceki ay','Previous month')+'" onclick="moveCalendarMonth(-1)">‹</button><strong>'+esc(parts.month+' '+parts.year)+'</strong><button type="button" aria-label="'+t('Sonraki ay','Next month')+'" onclick="moveCalendarMonth(1)">›</button></div><div class="month-grid">'+weekdays.map(w=>'<span>'+w+'</span>').join('')+'<span aria-hidden="true"></span>'.repeat(offset)+days.map(d=>'<button type="button" aria-label="'+esc(formatEditionDate(d))+'" aria-pressed="'+(dayISO(d)===iso())+'" onclick="chooseCalendarDay(\''+dayISO(d)+'\')">'+calendarParts(d).day+'</button>').join('')+'</div></section>';
}
