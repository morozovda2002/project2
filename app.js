const $ = s => document.querySelector(s);
const fmt = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0}).format(n);
const pct = (a,b) => b ? `${(a/b*100).toFixed(1).replace('.', ',')}%` : '—';
const money = n => `${fmt(n)} ₽`;
const shortMoney = n => n >= 1e6 ? `${(n/1e6).toFixed(2).replace('.', ',')} млн ₽` : money(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors = {standard:'#347c67',promo:'#e6a161',invitation:'#809eb9', entrance:'#d98572',staff:'#dda963',sound:'#829db9',visibility:'#a694bd',bar:'#96b99f', 'Северный':'#347c67','Южный':'#e6a161','Западный':'#809eb9'};
const types = {standard:'Обычный',promo:'Промо',invitation:'Приглашение'};
const tags = {entrance:'Вход',staff:'Персонал',sound:'Звук',visibility:'Видимость',bar:'Бар'};
let db, maps, state = {page:'overview',type:null,rating:null,tag:null,gate:null,bin:10,feedbackId:null};
const dt = s => new Date(s).getTime();
const date = s => s.slice(0,10).split('-').reverse().join('.');
const sum = (a, fn) => a.reduce((n,x) => n + fn(x), 0);
const by = (xs,key) => Object.fromEntries(xs.map(x => [x[key],x]));
function options(el, values, label, chosen){ el.innerHTML = `<option value="">${label}</option>` + values.map(([v,t])=>`<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(t)}</option>`).join(''); }
function init(data){
  db=data; maps={venues:by(db.venues,'venue_id'),events:by(db.events,'event_id'),tickets:by(db.tickets,'ticket_id'),gates:by(db.gates,'gate_id'),admissions:by(db.admissions,'ticket_id')};
  maps.tags={}; db.feedback_tags.forEach(x => (maps.tags[x.feedback_id] ||= []).push(x.tag));
  db.feedback.forEach(f=>{f.event_id=maps.tickets[f.ticket_id].event_id; f.admission=maps.admissions[f.ticket_id]; f.gate_id=f.admission?.gate_id; f.tags=maps.tags[f.feedback_id]||[]});
  db.admissions.forEach(a=>{a.event_id=maps.tickets[a.ticket_id].event_id; a.type=maps.tickets[a.ticket_id].ticket_type; a.minutes=(dt(a.scanned_at)-dt(maps.events[a.event_id].starts_at))/60000; a.gate_name=maps.gates[a.gate_id].gate_name});
  $('#from').value='2025-09-04'; $('#to').value='2025-11-09';
  options($('#venue'),db.venues.map(x=>[x.venue_id,x.venue_name]),'Все площадки');
  options($('#genre'),[...new Set(db.events.map(x=>x.genre))].sort().map(x=>[x,x]),'Все жанры');
  refreshEvents();
  ['from','to','venue','genre'].forEach(id=>$('#'+id).addEventListener('change',()=>{refreshEvents(); render()}));
  $('#event').addEventListener('change',()=>{state.gate=null;state.feedbackId=null;render()});
  $('#reset').addEventListener('click',()=>{ $('#from').value='2025-09-04';$('#to').value='2025-11-09';$('#venue').value='';$('#genre').value='';state.type=state.rating=state.tag=state.gate=state.feedbackId=null;refreshEvents();render() });
  document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{state.page=b.dataset.page;state.gate=null;state.feedbackId=null;document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n===b));render()}));
  render();
}
function baseEvents(){return db.events.filter(e=>e.starts_at.slice(0,10)>=$('#from').value && e.starts_at.slice(0,10)<=$('#to').value && (!$('#venue').value||e.venue_id===$('#venue').value) && (!$('#genre').value||e.genre===$('#genre').value));}
function refreshEvents(){const old=$('#event').value;const ev=baseEvents();options($('#event'),ev.map(e=>[e.event_id,`${date(e.starts_at)} · ${e.event_name}`]),'Все концерты',old);}
function subset(){
  const events=baseEvents().filter(e=>!$('#event').value||e.event_id===$('#event').value), ids=new Set(events.map(e=>e.event_id));
  const tickets=db.tickets.filter(t=>ids.has(t.event_id)&&(!state.type||t.ticket_type===state.type));
  const ticketIDs=new Set(tickets.map(t=>t.ticket_id));
  let admissions=db.admissions.filter(a=>ticketIDs.has(a.ticket_id)&&(!state.gate||a.gate_name===state.gate));
  let feedback=db.feedback.filter(f=>ticketIDs.has(f.ticket_id)&&(!state.gate||maps.gates[f.gate_id]?.gate_name===state.gate));
  const feedbackBase=feedback;
  feedback=feedback.filter(f=>(!state.rating||f.rating===state.rating)&&(!state.tag||f.tags.includes(state.tag)));
  return {events,tickets,admissions,feedback,feedbackBase,gates:db.gates.filter(g=>ids.has(g.event_id)&&(!state.gate||g.gate_name===state.gate))};
}
function kpi(label,value,sub,icon,color){return `<div class="kpi" style="--accent:${color}"><span class="kpi-icon">${icon}</span><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub}</div></div>`}
function panel(title,sub,body,extra=''){return `<section class="panel"><div class="panel-head"><div><h3>${title}</h3><div class="sub">${sub}</div></div>${extra}</div>${body}</section>`}
function section(title,sub='',right=''){return `<div class="section-head"><div><h2>${title}</h2>${sub?`<p>${sub}</p>`:''}</div><span class="overline">${right}</span></div>`}
function render(){
  const d=subset(), entry=state.page==='entry';
  $('#breadcrumb').textContent=entry?'ВХОДЫ И КОМАНДА':'ОБЗОР';
  $('#page-title').innerHTML=entry?'Входы и команда<span>.</span>':'Концерты в цифрах<span>.</span>';
  $('#page-desc').textContent=entry?'Поток зрителей, нагрузка на входы и опыт посетителей.':'От продажи билета до впечатления после концерта.';
  const selected=[state.type&&['type',types[state.type]],state.rating&&['rating',`Оценка ${state.rating}`],state.tag&&['tag',tags[state.tag]],state.gate&&['gate',state.gate]].filter(Boolean);
  $('#selection').innerHTML=selected.length?'ВЫБРАНО: '+selected.map(([k,v])=>`<button data-clear="${k}">${esc(v)} ×</button>`).join(''):'';
  $('#selection').classList.toggle('show',!!selected.length);
  $('#content').innerHTML=d.events.length?(entry?entryPage(d):overview(d)):'<div class="panel empty">Нет концертов для выбранных фильтров.</div>';
  bindActions();
}
function overview(d){
  const valid=d.tickets.filter(t=>t.status==='valid'), paid=valid.filter(t=>t.ticket_type!=='invitation');
  const revenue=sum(d.tickets,t=>t.paid_amount-t.refund_amount), positive=d.feedbackBase.filter(f=>f.rating>=4).length;
  return `${section('Показатели сезона',`${d.events.length} концертов в выбранном периоде`,'ОБНОВЛЕНО ИЗ EXCEL')}
  <div class="kpis">${kpi('Выручка после возвратов',shortMoney(revenue),'оплаты за вычетом возвратов','₽','#347c67')}${kpi('Продано билетов',fmt(paid.length),`${fmt(valid.length-paid.length)} приглашений отдельно`,'◇','#e6a161')}${kpi('Фактические проходы',fmt(d.admissions.length),`из ${fmt(valid.length)} действительных билетов`,'↗','#809eb9')}${kpi('Явка',pct(d.admissions.length,valid.length),'от действительных билетов','◉','#9cbfa5')}${kpi('CSAT',pct(positive,d.feedbackBase.length),`оценки 4–5 · ${fmt(d.feedbackBase.length)} ответов`,'☆','#e6a161')}${kpi('Отклик на опрос',pct(d.feedbackBase.length,d.admissions.length),'от фактически прошедших','▤','#ad9bb8')}</div>
  ${section('Продажи и посещаемость','Нажмите на тип билета или концерт, чтобы уточнить выборку','01 / РЕЗУЛЬТАТЫ')}
  <div class="grid two">${panel('Билеты по типам','Действительные билеты · приглашения отдельно',salesChart(d),'<span class="panel-badge">ТИП БИЛЕТА</span>')}${panel('От билета к посещению','Действительные билеты и фактические проходы по концертам',concertChart(d),'<span class="panel-badge">ПО КОНЦЕРТАМ</span>')}</div>
  ${section('Впечатления зрителей','Оценки и комментарии только от прошедших посетителей','02 / ОБРАТНАЯ СВЯЗЬ')}
  <div class="grid half">${panel('Как оценили концерт','Нажмите на оценку для фильтрации отзывов',ratings(d))}${panel('Что отмечают зрители','Нажмите на тему, чтобы увидеть связанные отзывы',tagChart(d))}</div>
  <div style="height:12px"></div>${panel('Отзывы зрителей',`Показано ${fmt(d.feedback.length)} из ${fmt(d.feedbackBase.length)} ответов · нажмите на оценку или тему выше`,feedbackList(d))}
  ${section('Сравнение концертов','Нажмите на строку, чтобы выбрать концерт','03 / ДЕТАЛИ')}${panel('Все концерты','Результат, посещаемость и оценки в одной таблице',concertTable(d))}`;
}
function salesChart(d){const valid=d.tickets.filter(t=>t.status==='valid');const max=Math.max(1,...Object.keys(types).map(k=>valid.filter(t=>t.ticket_type===k).length));return Object.keys(types).map(k=>{const ts=valid.filter(t=>t.ticket_type===k),rev=sum(d.tickets.filter(t=>t.ticket_type===k),t=>t.paid_amount-t.refund_amount);return `<div class="sales-row ${state.type===k?'selected':''}"><button data-type="${k}"><i class="dot" style="background:${colors[k]}"></i> ${types[k]}</button><div class="track"><div class="bar clickable" data-type="${k}" style="width:${ts.length/max*100}%;background:${colors[k]};cursor:pointer"></div></div><strong>${fmt(ts.length)}</strong><div class="caption">${k==='invitation'?'Бесплатные места':`${money(rev)} после возвратов`}</div></div>`}).join('')+`<div class="note">Нажмите на тип билета, чтобы отфильтровать показатели и отзывы. Повторное нажатие отменяет выбор.</div>`}
function concertChart(d){
 const events=d.events.slice(0,12), h=Math.max(170,events.length*24+35), max=Math.max(1,...events.map(e=>d.tickets.filter(t=>t.event_id===e.event_id&&t.status==='valid').length));
 let s=`<svg class="chart" viewBox="0 0 600 ${h}" role="img" aria-label="Действительные билеты и проходы по концертам">`;
 events.forEach((e,i)=>{let y=19+i*24, v=d.tickets.filter(t=>t.event_id===e.event_id&&t.status==='valid').length, a=d.admissions.filter(x=>x.event_id===e.event_id).length;s+=`<g class="clickable" data-event="${e.event_id}"><text x="0" y="${y+7}">${date(e.starts_at).slice(0,5)} · ${esc(e.event_name.slice(0,19))}</text><rect x="165" y="${y}" width="${v/max*335}" height="10" rx="2" fill="#dcebe0"/><rect x="165" y="${y}" width="${a/max*335}" height="10" rx="2" fill="#347c67"/><text x="${172+v/max*335}" y="${y+8}">${a} / ${v}</text></g>`});
 return s+'</svg><div class="legend"><span><i class="dot" style="background:#347c67"></i> Проходы</span><span><i class="dot" style="background:#dcebe0"></i> Действительные билеты</span></div>'+ (d.events.length>12?'<p class="hint">Показаны первые 12 концертов; полный список — в таблице ниже.</p>':'');
}
function ratings(d){const fs=d.feedbackBase,n=fs.length, avg=n?(sum(fs,f=>f.rating)/n).toFixed(2).replace('.',','):'—'; return `<div class="ratings-layout"><div class="score"><strong>${avg}</strong><div class="stars">★★★★★</div><span>из 5 · ${fmt(n)} ответов</span></div><div>${[5,4,3,2,1].map(r=>{const count=fs.filter(f=>f.rating===r).length;return `<div class="rating-row" data-rating="${r}"><span>${r} ★</span><div class="track"><div class="bar" style="width:${n?count/n*100:0}%;${state.rating===r?'background:#347c67':''}"></div></div><span>${fmt(count)}</span></div>`}).join('')}</div></div><div class="note">CSAT = доля оценок 4 и 5. Это оценки ответивших, не всех посетителей.</div>`}
function tagChart(d){const fs=d.feedbackBase;return Object.keys(tags).map(k=>{const n=fs.filter(f=>f.tags.includes(k)).length;return `<div class="tag-row ${state.tag===k?'selected':''}"><button data-tag="${k}">${tags[k]}</button><div class="tag-track"><div class="bar" data-tag="${k}" style="width:${fs.length?n/fs.length*100:0}%;background:${colors[k]};cursor:pointer"></div></div><span>${pct(n,fs.length)}</span></div>`}).join('')+'<div class="hint">Доля от всех ответов; в одном отзыве может быть несколько тем.</div>'}
function feedbackList(d){return d.feedback.length?`<div class="feedback-list">${d.feedback.slice(0,100).map(f=>{const entrance=f.tags.includes('entrance');return `<div class="feedback-item ${state.feedbackId===f.feedback_id?'selected':''} ${entrance?'clickable-feedback':''}" ${entrance?`data-feedback="${f.feedback_id}" title="Показать первый проход на потоке"`:''}><span class="rating">${f.rating} ★</span><div>${esc(f.comment)}<small>${esc(maps.events[f.event_id].event_name)} · ${date(f.submitted_at)}${f.tags.length?' · '+f.tags.map(t=>tags[t]).join(', '):''}${entrance?' · нажмите, чтобы увидеть первый проход':''}</small></div></div>`}).join('')}</div>${d.feedback.length>100?'<div class="hint">Показаны первые 100 отзывов. Уточните выборку фильтрами.</div>':''}`:'<div class="empty">Нет отзывов для выбранных условий.</div>'}
function selectedFeedback(d){const f=state.feedbackId&&db.feedback.find(x=>x.feedback_id===state.feedbackId);if(!f?.admission)return '';const e=maps.events[f.event_id],g=maps.gates[f.gate_id],minute=Math.round((dt(f.admission.scanned_at)-dt(e.starts_at))/60000);return `<div class="selected-feedback"><div class="selected-feedback-label">ТОЧКА НЕГАТИВНОГО ОПЫТА · ОТЗЫВ ${esc(f.feedback_id)}</div><strong>Билет ${esc(f.ticket_id)}</strong><span>первый проход: <b>${dateTime(f.admission.scanned_at)}</b></span><span>вход: <b>${esc(g.gate_name)}</b></span><span>до начала: <b>${minute<0?Math.abs(minute)+' мин':'после начала на '+minute+' мин'}</b></span><button data-clear-feedback>×</button></div>`}
function dateTime(s){return new Date(s).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
function concertTable(d){return `<div class="table-wrap"><table><thead><tr><th>Концерт</th><th>Площадка</th><th>Выручка</th><th>Платные</th><th>Приглаш.</th><th>Прошли</th><th>Явка</th><th>CSAT</th><th>Отзывы</th><th>Вход</th></tr></thead><tbody>${d.events.map(e=>{const t=d.tickets.filter(x=>x.event_id===e.event_id),v=t.filter(x=>x.status==='valid'),a=d.admissions.filter(x=>x.event_id===e.event_id),f=d.feedbackBase.filter(x=>x.event_id===e.event_id);return `<tr data-event="${e.event_id}" class="${$('#event').value===e.event_id?'selected':''}"><td><strong>${esc(e.event_name)}</strong><br><span class="hint">${date(e.starts_at)} · ${esc(e.genre)}</span></td><td>${esc(maps.venues[e.venue_id].venue_name)}</td><td>${money(sum(t,x=>x.paid_amount-x.refund_amount))}</td><td>${v.filter(x=>x.ticket_type!=='invitation').length}</td><td>${v.filter(x=>x.ticket_type==='invitation').length}</td><td>${a.length}</td><td>${pct(a.length,v.length)}</td><td><span class="pill">${pct(f.filter(x=>x.rating>=4).length,f.length)}</span></td><td>${f.length}</td><td>${pct(f.filter(x=>x.tags.includes('entrance')).length,f.length)}</td></tr>`}).join('')}</tbody></table></div>`}
function entryPage(d){
 const f=d.feedbackBase, late=d.admissions.filter(a=>a.minutes>=-20&&a.minutes<0).length, after=d.admissions.filter(a=>a.minutes>=0).length;
 const openings=d.gates.map(g=>(dt(g.opens_at)-dt(maps.events[g.event_id].starts_at))/60000), lo=Math.min(...openings),hi=Math.max(...openings);
 const openLabel=openings.length?(lo===hi?`${fmt(-lo)} мин`:`${fmt(-hi)}–${fmt(-lo)} мин`):'—';
 const peak=peakLoads(d), maxpeak=peak.length?Math.max(...peak.map(x=>x.perScanner)):0;
 return `${section('Поток и организация',`${d.events.length} концертов · ${fmt(d.admissions.length)} проходов в выборке`,'ОПЕРАЦИОННЫЙ ОБЗОР')}
 <div class="kpis">${kpi('Открытие до начала',openLabel,'диапазон времени входов','◷','#347c67')}${kpi('Последние 20 минут',pct(late,d.admissions.length),`${fmt(late)} проходов до начала`,'↗','#e6a161')}${kpi('После начала',pct(after,d.admissions.length),`${fmt(after)} проходов`,'◉','#809eb9')}${kpi('Пик на сканер',maxpeak?maxpeak.toFixed(1).replace('.',','):'—','макс. проходов за 10 мин / сканер','▥','#a8ba96')}${kpi('Жалобы на вход',pct(f.filter(x=>x.tags.includes('entrance')).length,f.length),`${fmt(f.length)} ответов`,'!','#d98572')}${kpi('Жалобы на персонал',pct(f.filter(x=>x.tags.includes('staff')).length,f.length),'доля от ответивших','◇','#dda963')}</div>
 ${section('Когда приходят зрители','Время успешного прохода относительно начала концерта','01 / ДИНАМИКА')}
 <div class="grid entry">${panel('Поток по входам','Сумма проходов за интервал; нажмите на название входа в легенде',flowChart(d),`<div class="controls"><button data-bin="5" class="${state.bin===5?'active':''}">5 МИН</button><button data-bin="10" class="${state.bin===10?'active':''}">10 МИН</button></div>`)}${panel('Как распределён поток','Нажмите на вход, чтобы изучить его подробнее',gateBars(d),'<span class="panel-badge">ВХОДЫ</span>')}</div>
 ${section('Нагрузка и опыт зрителей','Сравнивайте входы внутри концерта или похожие концерты одной площадки','02 / КОМАНДА')}
 ${panel('Сравнение входов','Пик — максимальное число проходов за 10 минут на одном концерте',gateTable(d))}
 <div style="height:12px"></div><div class="grid half">${panel('Оценки посетителей','Оценки авторов, прошедших через выбранный вход',ratings(d))}${panel('Проблемы в отзывах','Доля от ответов прошедших через выбранный вход',tagChart(d))}</div>
 <div style="height:12px"></div>${panel('Отзывы зрителей',`Показано ${fmt(d.feedback.length)} из ${fmt(d.feedbackBase.length)} ответов`,feedbackList(d))}
  ${selectedFeedback(d)}<div class="note">Проход — время успешного сканирования, не время прихода в очередь. Длину очереди, ожидание и требуемое число сотрудников эти данные не измеряют. Отзывы привязаны к входу автора, но могут относиться к организации концерта в целом. При нескольких концертах сотрудники и сканеры в таблице — сумма назначений, а не одновременно работающая команда.</div>`;
}
function peakLoads(d){
 const buckets={};d.admissions.forEach(a=>{const key=`${a.gate_id}|${Math.floor(a.minutes/10)}`;buckets[key]=(buckets[key]||0)+1});
 return d.gates.map(g=>{const count=Math.max(0,...Object.entries(buckets).filter(([k])=>k.startsWith(g.gate_id+'|')).map(([,n])=>n));return {gate:g,count,perScanner:g.scanner_count?count/g.scanner_count:0,perStaff:g.staff_count?count/g.staff_count:0}});
}
function flowChart(d){
  const names=['Северный','Южный','Западный'].filter(n=>!state.gate||state.gate===n), step=state.bin, start=-90,end=40, buckets=[];
  for(let t=start;t<end;t+=step){const row={time:t};names.forEach(n=>row[n]=d.admissions.filter(a=>a.gate_name===n&&a.minutes>=t&&a.minutes<t+step).length);buckets.push(row)}
  const max=Math.max(1,...buckets.map(b=>sum(names,n=>b[n]))), W=670,H=245,left=40,right=15,top=15,bottom=35,plotW=W-left-right,plotH=H-top-bottom;
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Проходы и число жалоб по входам во времени"><defs><pattern id="complaintStripe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="8" height="8" fill="#d94f45" fill-opacity=".18"/><rect width="3" height="8" fill="#d94f45" fill-opacity=".95"/></pattern></defs>`;
  for(let i=0;i<=4;i++){let y=top+plotH*i/4;s+=`<line class="axis" x1="${left}" y1="${y}" x2="${W-right}" y2="${y}"/><text x="0" y="${y+3}">${fmt(max*(4-i)/4)}</text>`}
  buckets.forEach((b,i)=>{let y=top+plotH;const x=left+i*plotW/buckets.length, w=plotW/buckets.length-2;names.forEach(n=>{let h=b[n]/max*plotH; y-=h;
    const complaints=d.feedbackBase.filter(f=>f.tags.includes('entrance')&&f.admission&&f.admission.gate_name===n&&f.admission.minutes>=b.time&&f.admission.minutes<b.time+step).length;
    s+=`<rect class="clickable" data-gate="${n}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${colors[n]}"><title>${n}: ${b[n]} проходов; ${b.time}…${b.time+step} мин</title></rect>`;
    const complaintH=complaints/max*plotH;
    if(complaints>0&&complaintH>0)s+=`<rect class="complaint-overlay" x="${x+.8}" y="${y+h-complaintH}" width="${Math.max(0,w-1.6)}" height="${complaintH}" fill="url(#complaintStripe)" pointer-events="none"><title>${complaints} из ${b[n]} прошедших затем оставили отзыв с тегом «Вход»</title></rect>`;
    if(complaints>0&&complaintH>=11)s+=`<text x="${x+w/2}" y="${y+h-complaintH/2+3}" text-anchor="middle" fill="#fff" pointer-events="none" style="font-size:8px;font-weight:700">${complaints}</text>`;
  });if(b.time%20===0)s+=`<text x="${x}" y="${H-12}">${b.time>0?'+':''}${b.time}</text>`});
  const zero=left+(0-start)/(end-start)*plotW;s+=`<line x1="${zero}" y1="${top}" x2="${zero}" y2="${top+plotH}" stroke="#c6d1c7" stroke-dasharray="3 3"/><text x="${zero+4}" y="${top+10}">начало</text>`;
  const focus=state.feedbackId&&db.feedback.find(f=>f.feedback_id===state.feedbackId);
  if(focus?.admission && d.events.some(e=>e.event_id===focus.event_id)){
    const minute=(dt(focus.admission.scanned_at)-dt(maps.events[focus.event_id].starts_at))/60000;
    if(minute>=start&&minute<=end){const x=left+(minute-start)/(end-start)*plotW; const color=colors[maps.gates[focus.gate_id]?.gate_name]||colors.entrance;
      s+=`<line x1="${x}" y1="${top}" x2="${x}" y2="${top+plotH}" stroke="${color}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${x}" cy="${top+18}" r="6" fill="${color}" stroke="#fff" stroke-width="3"/><text x="${Math.min(x+8,W-150)}" y="${top+12}" fill="${color}" style="font-weight:700">плохой опыт · ${Math.round(minute)} мин</text>`;
    }
  }
  s+='</svg>';
  return s+`<div class="legend">${['Северный','Южный','Западный'].map(n=>`<span data-gate="${n}" style="${state.gate&&state.gate!==n?'opacity:.35':''}"><i class="dot" style="background:${colors[n]}"></i> ${n}</span>`).join('')}<span><i class="complaint-key"></i> прошли и позже пожаловались на вход</span><span>минуты до / после начала</span></div><div class="hint" style="margin-top:10px">Каждый временной столбец сложен из трёх входов. Высота цветной части — все первые проходы. Красные косые полоски внутри неё — число этих посетителей, которые затем оставили отзыв с тегом «Вход».</div>`;
}
function gateBars(d){const counts=['Северный','Южный','Западный'].map(n=>{const a=d.admissions.filter(x=>x.gate_name===n),f=d.feedbackBase.filter(x=>x.admission?.gate_name===n&&x.tags.includes('entrance')),g=d.gates.filter(x=>x.gate_name===n);return {n,c:a.length,bad:f.length,share:a.length?f.length/a.length:0,perScanner:g.length? a.length/sum(g,x=>x.scanner_count):0}}),max=Math.max(1,...counts.map(x=>x.c));return counts.map(x=>`<div class="gate-bullet ${state.gate===x.n?'selected':''}" data-gate="${x.n}"><div class="gate-bullet-head"><span><i class="dot" style="background:${colors[x.n]}"></i> ${x.n}</span><strong>${fmt(x.c)}</strong></div><div class="bullet-track"><div class="bullet-fill" style="width:${x.c/max*100}%;background:${colors[x.n]}"></div><i class="complaint-marker" style="left:${x.share*100}%;background:${colors.entrance}" title="Жалобы после прохода: ${fmt(x.bad)} из ${fmt(x.c)} · ${pct(x.bad,x.c)}"></i></div><div class="gate-bullet-meta"><span>${pct(x.c,d.admissions.length)} потока</span><span>${x.perScanner.toFixed(1)} прохода / сканер</span><span class="complaint-text">${fmt(x.bad)} жалоб · ${pct(x.bad,x.c)}</span></div></div>`).join('')+'<div class="note">Длина полосы — проходы. Маркер и подпись показывают число и долю прошедших, которые позже пожаловались на вход. Нажмите на строку для фильтрации.</div>'}
function gateTable(d){const peaks=peakLoads(d);return `<div class="table-wrap"><table><thead><tr><th>Вход</th><th>Назначений</th><th>Сотрудники*</th><th>Сканеры*</th><th>Проходы</th><th>За 20 мин до</th><th>Пик / сотрудника</th><th>Пик / сканер</th><th>Отзывы</th><th>Жалобы на вход</th></tr></thead><tbody>${['Северный','Южный','Западный'].filter(n=>!state.gate||state.gate===n).map(n=>{let gates=d.gates.filter(g=>g.gate_name===n),a=d.admissions.filter(x=>x.gate_name===n),f=d.feedbackBase.filter(x=>maps.gates[x.gate_id]?.gate_name===n),p=peaks.filter(x=>x.gate.gate_name===n);return `<tr data-gate="${n}"><td><i class="dot" style="background:${colors[n]}"></i> <strong>${n}</strong></td><td>${gates.length}</td><td>${fmt(sum(gates,g=>g.staff_count))}</td><td>${fmt(sum(gates,g=>g.scanner_count))}</td><td>${fmt(a.length)}</td><td>${fmt(a.filter(x=>x.minutes>=-20&&x.minutes<0).length)}</td><td>${p.length?Math.max(...p.map(x=>x.perStaff)).toFixed(1):'—'}</td><td>${p.length?Math.max(...p.map(x=>x.perScanner)).toFixed(1):'—'}</td><td>${f.length}</td><td>${pct(f.filter(x=>x.tags.includes('entrance')).length,f.length)}</td></tr>`}).join('')}</tbody></table></div><div class="hint" style="margin-top:10px">* Сумма назначений за выбранные концерты; показатель пика — максимум среди отдельных входов концертов.</div>`}
function bindActions(){
 document.querySelectorAll('[data-type]').forEach(el=>el.addEventListener('click',()=>{state.type=state.type===el.dataset.type?null:el.dataset.type;render()}));
 document.querySelectorAll('[data-rating]').forEach(el=>el.addEventListener('click',()=>{let r=Number(el.dataset.rating);state.rating=state.rating===r?null:r;render()}));
 document.querySelectorAll('[data-tag]').forEach(el=>el.addEventListener('click',()=>{state.tag=state.tag===el.dataset.tag?null:el.dataset.tag;render()}));
 document.querySelectorAll('[data-gate]').forEach(el=>el.addEventListener('click',()=>{state.gate=state.gate===el.dataset.gate?null:el.dataset.gate;render()}));
  document.querySelectorAll('[data-event]').forEach(el=>el.addEventListener('click',()=>{$('#event').value=$('#event').value===el.dataset.event?'':el.dataset.event;state.gate=null;render()}));
  document.querySelectorAll('[data-feedback]').forEach(el=>el.addEventListener('click',()=>{const f=db.feedback.find(x=>x.feedback_id===el.dataset.feedback);if(!f?.admission)return;state.feedbackId=f.feedback_id;$('#event').value=f.event_id;state.gate=maps.gates[f.gate_id].gate_name;state.page='entry';document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page==='entry'));render()}));
  document.querySelectorAll('[data-clear-feedback]').forEach(el=>el.addEventListener('click',()=>{state.feedbackId=null;render()}));
 document.querySelectorAll('[data-clear]').forEach(el=>el.addEventListener('click',()=>{state[el.dataset.clear]=null;render()}));
 document.querySelectorAll('[data-bin]').forEach(el=>el.addEventListener('click',()=>{state.bin=Number(el.dataset.bin);render()}));
}
fetch('./data.json').then(r=>{if(!r.ok)throw Error('Ошибка загрузки данных');return r.json()}).then(init).catch(err=>{$('#content').innerHTML=`<div class="panel empty">Не удалось загрузить данные: ${esc(err.message)}</div>`;console.error(err)});
