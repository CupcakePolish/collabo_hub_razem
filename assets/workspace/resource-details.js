const rdStates = new Map();
const rdHours = Array.from({length:24},(_,i)=>i);
const rdLabels = {pending:'Oczekuje na potwierdzenie',confirmed:'Potwierdzona',issued:'Wydana',returned:'Zwrócona',consumed:'Pobrana',cancelled:'Anulowana',inquiry:'Zapytanie'};
function rdRow(){return catalogResources.find(row=>row.id===catalogResourceDetailId);}
function rdBookable(row){return ['item','space'].includes(rcType(row,duRecord(row.termId)))&&duRecord(row.termId)?.reusable!==false;}
function rdDayAdd(day,offset){return new Date(Date.parse(day+'T12:00Z')+offset*86400000).toISOString().slice(0,10);}
function rdWeek(day){return rdDayAdd(day,-((new Date(day+'T12:00Z').getUTCDay()+6)%7));}
function rdFormat(day,opts={day:'numeric',month:'long'}){return new Date(day+'T12:00Z').toLocaleDateString('pl-PL',{...opts,timeZone:'UTC'});}
function rdState(row=rdRow()){
  if(!rdStates.has(row.id)){
    const day=rcRange()?.[0].slice(0,10)||rcDay();
    rdStates.set(row.id,{day,week:rdWeek(day),strip:day,mode:'week',from:rcRange()?.[0]||'',to:rcRange()?.[1]||'',quantity:1,scope:'individual',target:'',linked:'',note:'',repeatUntil:'',allDay:false,history:'',photo:0,consent:false});
  }
  return rdStates.get(row.id);
}
function rdEditor(row){return [row.owner,row.caretaker,row.addedBy].includes(MY_NAME);}
function rdMayApprove(row,booking){
  return booking.approval==='team'?teamAcceptedMembers(projectTeams.find(team=>team.id===booking.approvalTeamId)||{}).includes(MY_NAME):rdEditor(row);
}
function rdMayRead(row,booking){return booking.by===MY_NAME||rdMayApprove(row,booking);}
function rdLinkedQuantity(ideaId,needId){
  return catalogResources.flatMap(row=>row.reservations||[]).filter(item=>['confirmed','issued','returned','consumed'].includes(item.status)&&item.scope==='idea'&&String(ideaId)===item.target&&item.linked==='need:'+needId).reduce((sum,item)=>sum+Number(item.quantity||0),0);
}
function rdBookings(row){
  const records=[...(row.reservations||[]),...ideas.flatMap(idea=>(idea.resourceReservations||[]).filter(record=>record.catalogId===row.id))];
  return [...new Map(records.map(record=>[record.id,record])).values()];
}
function rdEnd(day,time){return time==='24:00'?rdDayAdd(day,1)+'T00:00':day+'T'+time;}
function rdOccurrences(row,day,buffer=0){
  const left=Date.parse(day+'T00:00'),right=Date.parse(rdDayAdd(day,1)+'T00:00');
  return rdBookings(row).filter(record=>!['cancelled','inquiry','returned','consumed'].includes(record.status)).flatMap(record=>{
    const from=Date.parse(record.from),to=Date.parse(record.to);
    if(!Number.isFinite(from)||!Number.isFinite(to))return [];
    const first=record.from.slice(0,10),last=record.to.slice(0,10);
    const daysBetween=(a,b)=>(Date.parse(b+'T12:00Z')-Date.parse(a+'T12:00Z'))/86400000;
    const padding=Math.ceil(buffer/86400000);
    const earliest=Math.max(0,Math.ceil((daysBetween(last,day)-padding)/7));
    const latest=Math.floor((daysBetween(first,day)+padding)/7);
    const offsets=record.repeatUntil?Array.from({length:Math.max(0,latest-earliest+1)},(_,i)=>(earliest+i)*7):[0];
    return offsets.flatMap(offset=>{
      const date=rdDayAdd(first,offset);
      if(record.repeatUntil&&date>record.repeatUntil)return [];
      const start=(offset?Date.parse(date+record.from.slice(10)):from)-buffer;
      const end=(offset?Date.parse(rdDayAdd(last,offset)+record.to.slice(10)):to)+buffer;
      return start<right&&left<end?[{...record,start:Math.max(left,start),end:Math.min(right,end)}]:[];
    });
  });
}
function rdScheduled(row,from,to){
  if(row.paused||['unavailable','maintenance','broken','service'].includes(row.status))return false;
  const schedule=row.schedule;
  if(!schedule&&row.status==='reserved'&&!rdBookings(row).length)return false;
  if(schedule?.mode==='period')return from>=schedule.from&&to<=schedule.to;
  if(schedule?.mode==='weekly'){
    const day=from.slice(0,10);
    return schedule.days?.includes(new Date(day+'T12:00Z').getUTCDay())&&from>=day+'T'+schedule.start&&to<=rdEnd(day,schedule.end);
  }
  return true;
}
function rdCapacity(row,from,to,exclude=''){
  if(!from||!to||from>=to||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||to>rdDayAdd(from.slice(0,10),367)+'T00:00')return 0;
  let day=from.slice(0,10),min=Number(row.capacity)||1;
  const buffer=Math.max(0,Number(row.preparationMinutes)||0)+Math.max(0,Number(row.transportMinutes)||0)+Math.max(0,Number(row.turnaroundMinutes)||0);
  for(let i=0;i<367&&day+'T00:00'<to;i++,day=rdDayAdd(day,1)){
    const a=from>day+'T00:00'?from:day+'T00:00',b=to<rdEnd(day,'24:00')?to:rdEnd(day,'24:00');
    if(!rdScheduled(row,a,b))return 0;
    const points=[];
    for(const record of rdOccurrences(row,day,buffer*60000)){
      if(record.id===exclude)continue;
      const start=Math.max(Date.parse(a),record.start),end=Math.min(Date.parse(b),record.end);
      if(start<end){const quantity=Number(record.quantity)||1;points.push([start,quantity],[end,-quantity]);}
    }
    let used=0;points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).forEach(([,delta])=>{used+=delta;min=Math.min(min,(Number(row.capacity)||1)-used);});
  }
  return Math.max(0,min);
}
function rdSlots(row,day){
  if(!rdBookable(row))return [];
  const slots=[];
  const now=Date.now();
  for(let minute=0;minute<1440;minute+=30){
    const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    const from=time(minute),to=time(minute+30);
    const capacity=Date.parse(day+'T'+from)>=now?rdCapacity(row,day+'T'+from,rdEnd(day,to)):0;
    if(!capacity)continue;
    const prev=slots.at(-1);
    if(prev?.to===from&&prev.capacity===capacity)prev.to=to;else slots.push({from,to,capacity});
  }
  return slots;
}
function rdSelect(day,from='',to=''){
  const row=rdRow(),state=rdState(row);
  Object.assign(state,{day,week:rdWeek(day),from:from?day+'T'+from:'',to:to?rdEnd(day,to):''});
  renderCatalogResourceDetail();
}
function rdNavigate(amount,strip=false){
  const state=rdState();
  if(strip)state.strip=rdDayAdd(state.strip,amount*7);
  else if(!amount){state.day=rcDay();state.week=rdWeek(state.day);}
  else if(state.mode==='month'){
    const date=new Date(state.day.slice(0,7)+'-01T12:00Z');date.setUTCMonth(date.getUTCMonth()+amount);
    state.day=date.toISOString().slice(0,10);state.week=rdWeek(state.day);
  }else{state.week=rdDayAdd(state.week,amount*7);state.day=state.week;}
  renderCatalogResourceDetail();
}
function rdChange(key,value,rerender=false){
  const state=rdState();state[key]=value;
  if(key==='scope'){state.target='';state.linked='';}
  if(rerender)renderCatalogResourceDetail();else rdUpdateStatus();
}
function rdTab(tab){setCatalogResourceTab(tab);}
function rdBadge(row){
  const contact=rdContact(row),messages=discoverChatMessages(contact);
  const unread=messages.filter(message=>message.by!==MY_NAME&&message.at>(chatSetting(contact,'readAt')||'')).length;
  return `<button class="rc-chat-circle rd-chat" aria-label="Rozmowa o zasobie${unread?', nieprzeczytane: '+unread:''}" onclick="rdChat()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M21 11a9 8 0 1 1-15 6l-3 3 1-6a9 8 0 1 1 17-3Z"/><path d="M7 11h2m2 0h2m2 0h2"/></svg>${unread?`<small>${unread}</small>`:''}</button>`;
}
function rdContact(row,booking){return {key:'catalog-chat:'+encodeURIComponent(row.id)+(booking?':'+encodeURIComponent(booking.id):''),type:'catalog-resource',name:booking?'Ustalenia rezerwacji · '+row.name:row.name,ini:'◇'};}
function rdChat(id=''){
  const row=rdRow(),booking=id&&rdBookings(row).find(item=>item.id===id);
  if(!row||!rcVisible(row)||id&&(!booking||!rdMayRead(row,booking)))return;
  const contact=rdContact(row,booking);
  if(row.id==='mower-001'&&!booking&&!localStorage.getItem(discoverChatStorageKey(contact))){
    persistChatMessages(contact,[
      {id:'mower-discussion-1',by:'Anna Wiśniewska',at:'2026-06-15T08:26:00Z',text:'Po użyciu proszę podłączyć akumulator do ładowarki i odłożyć wszystkie akcesoria na oznaczoną półkę.'},
      {id:'mower-discussion-2',by:'Patrycja Kowalska',at:'2026-06-18T07:14:00Z',text:'Sprawdzone — zasób jest kompletny i gotowy do kolejnej rezerwacji.'}
    ]);
  }
  chatSetting(contact,'readAt',new Date().toISOString());
  openDiscoverChat(contact.key);
  renderCatalogResourceDetail();
}
const rdContactsBefore=discoverChatContacts;
discoverChatContacts=function(){
  const contacts=rdContactsBefore();
  const keys=new Set([discoverChatUI.active,...(discoverChatUI.minimized||[])]);
  for(const key of keys){
    if(!String(key).startsWith('catalog-chat:'))continue;
    const [,id,ref]=key.split(':');
    const row=catalogResources.find(item=>encodeURIComponent(item.id)===id);
    const booking=ref&&row&&rdBookings(row).find(item=>encodeURIComponent(item.id)===ref);
    if(row&&rcVisible(row)&&(!ref||booking&&rdMayRead(row,booking)))contacts.push(rdContact(row,booking));
  }
  return contacts;
};
function rdPhotos(row){return [...new Set([row.photo,...(row.photos||[]).map(photo=>typeof photo==='string'?photo:photo.src)].map(url=>safeUserUrl(url,'image')).filter(Boolean))];}
function rdPhoto(index,zoom=false){
  const row=rdRow(),photos=rdPhotos(row);if(!photos.length)return;
  rdState(row).photo=(index+photos.length)%photos.length;
  if(!zoom)return renderCatalogResourceDetail();
  appModal(`<div class="rd-lightbox"><img src="${escAttr(photos[rdState(row).photo])}" alt="${escAttr(row.name)}"><div><button onclick="rdPhoto(${rdState(row).photo-1},true)">‹ Poprzednie</button><button onclick="rdPhoto(${rdState(row).photo+1},true)">Następne ›</button><button onclick="closeAppModal();renderCatalogResourceDetail()">Zamknij</button></div></div>`);
}
function rdGallery(row){
  const photos=rdPhotos(row),index=rdState(row).photo;
  return photos.length?`<div class="rd-gallery"><button class="rd-main-photo" aria-label="Powiększ zdjęcie" onclick="rdPhoto(${index},true)"><img src="${escAttr(photos[index]||photos[0])}" alt="${escAttr(row.name)}"></button>${photos.length>1?`<div class="rd-thumbnails">${photos.map((src,i)=>`<button aria-label="Zdjęcie ${i+1}" aria-pressed="${index===i}" onclick="rdPhoto(${i})"><img src="${escAttr(src)}" alt=""></button>`).join('')}</div>`:''}</div>`:`<div class="rd-gallery rd-placeholder">${rcImage(row,duRecord(row.termId))}</div>`;
}
function rdFacts(row){
  const term=duRecord(row.termId),used=new Set();
  const values=(term?.parameters||[]).flatMap(parameter=>{
    const value=rcParameterText(row.parameterValues?.[parameter.id]);
    if(!value)return [];
    used.add(duNorm(parameter.name));
    return [[parameter.name,[value,parameter.unit].filter(Boolean).join(' ')]];
  });
  const legacy=[['Zasilanie',row.power],['Wyposażenie',row.accessories],['Nr inwentarzowy',row.code],['Pojemność lub ilość',row.quantity],['Wersja',row.version]];
  for(const [key,value] of legacy)if(value&&value!=='—'&&!used.has(duNorm(key)))values.push([key,value]);
  return values.length?`<section class="rd-panel"><h2>Parametry i wyposażenie</h2><dl class="rd-facts">${values.map(([key,value])=>`<dt>${escHtml(key)}</dt><dd>${escHtml(value)}</dd>`).join('')}</dl></section>`:'';
}
function rdPerson(name){
  if(!name)return '';
  const person=members.find(person=>person.name===name),team=projectTeams.find(team=>team.name===name);
  if(person)return `<a href="#member/${encodeURIComponent(person.id)}">${memberAvatarContent(name)} ${escHtml(name)}</a>`;
  if(team)return `<a href="${teamHash(team.id)}">${catalogResourceIcon('box')} ${escHtml(name)}</a>`;
  return name==='Organizacja'?'<a href="#about">Organizacja</a>':escHtml(name);
}
function rdOverview(row,view){
  const provider=rcProvider(row).name,caretaker=row.caretaker||row.owner;
  const identities=[['Właściciel',row.owner],['Udostępnia',provider],['Opiekun',caretaker]].filter(([,name],index,all)=>name&&all.findIndex(([,other])=>other===name)===index);
  const related=new Set([...(row.relatedResourceIds||[]),...(duRecord(row.termId)?.relatedIds||[])]);
  const links=rcRows().filter(item=>item.id!==row.id&&!item.paused&&(related.has(item.id)||related.has(item.termId)));
  const rules=[row.conditions,row.requirements,rcTerms[row.sharing],row.leadTime].filter(Boolean);
  return `<div class="rd-overview"><div>${rdGallery(row)}${rdFacts(row)}</div><div><header class="rd-heading"><div><h1>${escHtml(view.displayName)}</h1>${row.description?`<p>${escHtml(row.description)}</p>`:''}</div>${rdBadge(row)}</header>
  <dl class="rd-facts">${identities.map(([label,name])=>`<dt>${label}</dt><dd>${rdPerson(name)}</dd>`).join('')}${row.location||row.locationDetail?`<dt>Odbiór</dt><dd>${escHtml([...new Set([row.location,row.locationDetail].filter(Boolean))].join(' · '))}</dd>`:''}${row.condition&&row.condition!=='—'?`<dt>Stan techniczny</dt><dd>${escHtml(row.condition)}</dd>`:''}${row.review&&row.review!=='—'?`<dt>Ostatni przegląd</dt><dd>${escHtml(row.review)}</dd>`:''}</dl>
  ${rdBookable(row)?rdStrip(row):['service','consumable'].includes(view.resourceType)?`<button class="inv-primary" onclick="openResourceReservation('${escAttr(row.id)}')">${view.resourceType==='service'?'Zapytaj o usługę':'Zgłoś zapotrzebowanie'}</button>`:''}
  ${rules.length?`<details class="rd-disclosure"><summary>Zasady korzystania</summary>${rules.map(rule=>`<p>${escHtml(rule)}</p>`).join('')}</details>`:''}
  ${row.sourceDocument||/^https?:\/\//i.test(row.digitalUrl||'')?`<details class="rd-disclosure" open><summary>${row.sourceDocument?'Dokumenty':'Dostęp cyfrowy'}</summary>${row.sourceDocument?`<button class="inv-secondary" onclick="rcAction('${escAttr(row.id)}')">Otwórz dokument źródłowy</button>`:`<a href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank">Otwórz zasób cyfrowy</a>`}</details>`:''}
  ${links.length?`<details class="rd-disclosure"><summary>Powiązane zasoby</summary>${links.map(item=>`<p><a href="${resourceHash(item.id)}">${escHtml(item.displayName)}</a></p>`).join('')}</details>`:''}</div></div>`;
}
function rdStrip(row){
  const state=rdState(row),slots=rdSlots(row,state.day);
  return `<section class="rd-panel rd-tinted"><header class="rd-heading"><h2>${IC.cal} Najbliższe terminy</h2><button class="rd-text" onclick="rdTab('availability')">Pełny kalendarz ›</button></header>
  <div class="rd-days"><button aria-label="Poprzednie siedem dni" onclick="rdNavigate(-1,true)">‹</button>${Array.from({length:7},(_,i)=>rdDayAdd(state.strip,i)).map(day=>{
    const hours=rdSlots(row,day),status=hours.length?'Dostępne godziny':'Brak potwierdzonego wolnego terminu';
    return `<button aria-pressed="${state.day===day}" title="${status}" aria-label="${rdFormat(day,{weekday:'long',day:'numeric',month:'long'})} · ${status}" onclick="rdSelect('${day}')"><small>${rdFormat(day,{weekday:'short'})}</small><b>${Number(day.slice(-2))}</b><span class="${hours.length?'rd-dot':'rd-dot empty'}"></span></button>`;
  }).join('')}<button aria-label="Następne siedem dni" onclick="rdNavigate(1,true)">›</button></div>
  <p><b>${rdFormat(state.day,{day:'numeric',month:'long',year:'numeric'})}</b> · ${slots.length?slots.map(slot=>`<button class="rd-text" onclick="rdSelect('${state.day}','${slot.from}','${slot.to}');rdTab('availability')">${slot.from}–${slot.to}${Number(row.capacity)>1?' · '+slot.capacity+' '+escHtml(row.unit||'szt.'):''}</button>`).join(''):'Brak potwierdzonego wolnego terminu'}</p>
  <div class="rd-actions"><button class="inv-primary" onclick="rdTab('availability')">Wybierz godziny</button><button class="inv-secondary" onclick="rdChange('scope','idea');rdTab('availability')">Powiąż z pomysłem</button></div></section>`;
}
function rdMonth(row,state){
  const start=state.day.slice(0,7)+'-01',date=new Date(start+'T12:00Z');
  const pad=(date.getUTCDay()+6)%7;date.setUTCMonth(date.getUTCMonth()+1);
  const days=(Date.parse(date.toISOString().slice(0,10))-Date.parse(start))/86400000;
  return `<div class="rd-month">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>'<b>'+day+'</b>').join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,i)=>{
    const day=rdDayAdd(start,i),slots=rdSlots(row,day);
    return `<button aria-current="${day===rcDay()?'date':'false'}" onclick="rdChange('mode','week');rdSelect('${day}')"><b>${i+1}</b><small>${slots.length?slots.length+' '+polishCountWord(slots.length,'przedział','przedziały','przedziałów'):'Brak wolnych godzin'}</small></button>`;
  }).join('')}</div>`;
}
function rdWeekGrid(row,state){
  const days=Array.from({length:7},(_,i)=>rdDayAdd(state.week,i));
  return `<div class="rd-week-scroll"><div class="rd-week"><div class="rd-axis"><div>Godziny</div>${rdHours.map(hour=>`<span>${String(hour).padStart(2,'0')}:00</span>`).join('')}</div>${days.map(day=>{
    const blocks=rdOccurrences(row,day),start=Date.parse(day+'T00:00');
    return `<div><button class="rd-week-day" aria-current="${day===rcDay()?'date':'false'}" onclick="rdSelect('${day}')">${rdFormat(day,{weekday:'short'})}<b>${Number(day.slice(-2))}</b></button><div class="rd-day-track" data-day="${day}" onpointerdown="rdPointerStart(event,this)" onpointerup="rdPointerEnd(event,this)" onpointermove="rdPointerMove(event,this)">${rdHours.map(hour=>{
      const from=String(hour).padStart(2,'0')+':00',to=String(hour+1).padStart(2,'0')+':00';
      const allowed=rdScheduled(row,day+'T'+from,rdEnd(day,to));
      return `<button class="rd-hour ${allowed?'':row.status==='maintenance'||row.status==='broken'?'maintenance':'unavailable'}" aria-label="${day} ${from} · ${allowed?'Wybierz godzinę':'Poza dostępnością'}" onclick="if(event.detail===0)rdSelect('${day}','${from}','${to}')"></button>`;
    }).join('')}${blocks.map(record=>{
      const top=(record.start-start)/864000, height=(record.end-record.start)/864000,label=record.status==='pending'?'Oczekuje':'Zajęte';
      return `<span class="rd-booking ${record.status==='pending'?'pending':'confirmed'}" style="top:${top}%;height:${height}%" title="${label}">${label}</span>`;
    }).join('')}${day===rcDay()?`<span class="rd-now" aria-label="Aktualna godzina" style="top:${rdNowMinutes()/14.4}%"></span>`:''}<span class="rd-selection" hidden></span></div></div>`;
  }).join('')}</div></div>`;
}
function rdNowMinutes(){
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  const [hours,minutes]=time.split(':').map(Number);return hours*60+minutes;
}
let rdDrag=null;
function rdPointerMinute(event,track){const box=track.getBoundingClientRect();return Math.max(0,Math.min(1410,Math.floor((event.clientY-box.top)/box.height*48)*30));}
function rdPointerStart(event,track){if(event.button!==0||event.pointerType==='touch')return;rdDrag={minute:rdPointerMinute(event,track),track};track.setPointerCapture(event.pointerId);}
function rdPointerMove(event,track){
  if(rdDrag?.track!==track)return;
  const minute=rdPointerMinute(event,track);
  rdPickMinutes(track.dataset.day,Math.min(rdDrag.minute,minute),Math.max(rdDrag.minute,minute)+30);
}
function rdPointerEnd(event,track){
  if(event.pointerType==='touch'){const minute=rdPointerMinute(event,track);rdPickMinutes(track.dataset.day,minute,minute+30);return;}
  if(rdDrag?.track!==track)return;
  rdPointerMove(event,track);rdDrag=null;
}
function rdPickMinutes(day,start,end){
  const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  Object.assign(rdState(),{day,from:day+'T'+fmt(start),to:rdEnd(day,fmt(end))});
  document.getElementById('rd-from').value=rdState().from;document.getElementById('rd-to').value=rdState().to;
  rdUpdateStatus();
}
function rdTargets(scope){
  if(scope==='idea')return ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&canManageProjectMembers(idea)).map(idea=>[String(idea.id),idea.title]);
  if(scope==='team')return projectTeams.filter(team=>!team.draft&&teamAcceptedMembers(team).includes(MY_NAME)).map(team=>[team.id,team.name]);
  return [];
}
function rdSuggest(input){
  const q=duNorm(input.value);
  document.getElementById('rd-target-results').innerHTML=rdTargets(rdState().scope).filter(([,label])=>duNorm(label).includes(q)).slice(0,8).map(([id,label])=>`<button type="button" data-id="${escAttr(id)}" onclick="rdChooseTarget(this.dataset.id)">${escHtml(label)}</button>`).join('');
}
function rdChooseTarget(id){Object.assign(rdState(),{target:id,linked:''});renderCatalogResourceDetail();}
function rdLink(value){
  const state=rdState();state.linked=value;
  const need=ideas.find(idea=>String(idea.id)===state.target)?.materialResources?.find(item=>'need:'+item.id===value);
  if(need?.neededFrom&&need.neededFrom>=rcDay()){
    state.day=need.neededFrom;state.week=rdWeek(state.day);state.from=state.day+'T00:00';state.to=rdDayAdd(need.neededTo||state.day,1)+'T00:00';
  }
  renderCatalogResourceDetail();
}
function rdPanel(row){
  const state=rdState(row),scope=state.scope;
  const idea=scope==='idea'?ideas.find(idea=>String(idea.id)===state.target):null;
  const needs=idea?rcNeeds().filter(item=>item.idea.id===idea.id&&item.term.id===row.termId):[];
  const targets=rdTargets(scope);
  const fields=[['from','Od','datetime-local'],['to','Do','datetime-local'],...(Number(row.capacity)>1?[['quantity','Ilość','number']]:[]),['repeatUntil','Powtarzaj co tydzień do','date']];
  const bookingLabel=state.edit?'Zapisz zmianę terminu':row.approval==='automatic'?'Zarezerwuj':'Poproś o rezerwację';
  return `<aside class="rd-panel rd-tinted rd-your-slot"><h2>${IC.cal} Twój termin</h2><p><b>${rdFormat(state.day,{weekday:'long',day:'numeric',month:'long'})}</b></p>
  <div class="rd-time-fields">${fields.map(([key,label,type])=>`<label>${label}<input type="${type}" id="rd-${key}" value="${escAttr(state[key])}" ${type==='number'?'min="1" step="1"':''} oninput="rdChange('${key}',${type==='number'?'Number(this.value)':'this.value'})"></label>`).join('')}</div>
  <button type="button" class="rd-text" onclick="rdPickMinutes('${state.day}',0,1440)">Wybierz cały dzień</button>
  <p id="rd-status" role="status"></p><div id="rd-alternatives"></div>
  <fieldset><legend>Dla kogo?</legend>${[['idea','W ramach pomysłu'],['team','W ramach zespołu'],['individual','Indywidualnie']].filter(([key])=>key==='individual'?row.allowIndividual!==false:rdTargets(key).length).map(([key,label])=>`<label><input type="radio" name="rd-scope" ${scope===key?'checked':''} onchange="rdChange('scope','${key}',true)"> ${label}</label>`).join('')}</fieldset>
  ${scope==='individual'?'':`<label>${scope==='idea'?'Pomysł':'Zespół'}<input type="search" value="${escAttr(targets.find(([id])=>id===state.target)?.[1]||'')}" oninput="rdChange('target','');rdSuggest(this)"></label><div id="rd-target-results" class="rc-suggestions"></div>`}
  ${idea?`<label>Powiązana potrzeba lub zadanie<select onchange="rdLink(this.value)">${duSelectOptions([['','Bez powiązania'],...needs.map(item=>['need:'+item.need.id,item.displayName]),...(idea.tasks||[]).map(task=>['task:'+task.id,task.tytul||task.title])],state.linked)}</select></label>`:''}
  ${row.location||row.locationDetail?`<p><b>Odbiór i zwrot</b> · ${escHtml(row.locationDetail||row.location)}</p>`:''}
  <label>Wiadomość do opiekuna<textarea oninput="rdChange('note',this.value)">${escHtml(state.note)}</textarea></label>
  ${row.conditions||row.requirements?`<p>${escHtml([row.conditions,row.requirements].filter(Boolean).join(' · '))}</p><label><input type="checkbox" ${state.consent?'checked':''} onchange="rdChange('consent',this.checked)"> Akceptuję warunki korzystania</label>`:''}
  <button class="inv-primary" onclick="rdSubmit()">${bookingLabel}</button></aside>`;
}
function rdUpdateStatus(){
  const output=document.getElementById('rd-status'),row=rdRow();if(!output||!row)return;
  const state=rdState(row),minutes=Math.round((Date.parse(state.to)-Date.parse(state.from))/60000);
  const capacity=rdCapacity(row,state.from,state.to,state.edit);
  const valid=minutes>0&&Date.parse(state.from)>=Date.now();
  output.textContent=!state.from||!state.to?'Wybierz początek i koniec terminu.':!valid?'Wybierz poprawny termin w przyszłości.':capacity>=state.quantity?`Termin wolny · ${Math.floor(minutes/60)} godz. ${minutes%60} min`:capacity>0?`Częściowa dostępność · ${capacity} ${row.unit||'szt.'}`:'Termin zajęty lub poza dostępnością.';
  output.classList.toggle('available',valid&&capacity>=state.quantity);
  const alternatives=document.getElementById('rd-alternatives');
  if(alternatives)alternatives.innerHTML=valid&&capacity<state.quantity?`<button class="rd-text" onclick="rdFindAlternative()">Znajdź najbliższy wolny termin</button><button class="rd-text" onclick="rdWatch()">Powiadom o dostępności</button>`:'';
  document.querySelectorAll('.rd-day-track').forEach(track=>{
    const selection=track.querySelector('.rd-selection'),day=track.dataset.day;
    const start=Date.parse(day+'T00:00'),end=Date.parse(rdDayAdd(day,1)+'T00:00'),from=Math.max(start,Date.parse(state.from)),to=Math.min(end,Date.parse(state.to));
    selection.hidden=!(to>from);
    if(!selection.hidden){selection.style.top=(from-start)/864000+'%';selection.style.height=(to-from)/864000+'%';selection.textContent='Twój wybór';}
  });
}
function rdFindAlternative(){
  const row=rdRow(),state=rdState(row),duration=Date.parse(state.to)-Date.parse(state.from);
  for(let offset=0;offset<31;offset++){
    const day=rdDayAdd(state.day,offset);
    for(const slot of rdSlots(row,day)){
      const from=day+'T'+slot.from,to=rdEnd(day,slot.to);
      if(slot.capacity>=state.quantity&&Date.parse(to)-Date.parse(from)>=duration){
        const minutes=Number(slot.from.slice(0,2))*60+Number(slot.from.slice(3))+duration/60000;
        const end=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
        rdSelect(day,slot.from,end);return;
      }
    }
  }
  toast('Brak pasującego terminu w ciągu 30 dni.','warn');
}
function rdWatch(){
  const row=rdRow(),state=rdState(row);
  const watches=row.availabilityWatches||(row.availabilityWatches=[]);
  if(watches.some(watch=>watch.by===MY_NAME&&watch.from===state.from&&watch.to===state.to))return toast('Obserwujesz już ten termin.','ok');
  watches.push({by:MY_NAME,from:state.from,to:state.to,quantity:state.quantity});if(!persistNow()){watches.pop();return;}toast('Zapisano obserwację terminu.','ok');
}
function rdCheckWatches(row){
  const watches=(row.availabilityWatches||[]).filter(watch=>watch.by===MY_NAME&&!watch.notified&&Date.parse(watch.from)>=Date.now()&&rdCapacity(row,watch.from,watch.to)>=watch.quantity);
  if(!watches.length)return;
  watches.forEach(watch=>{watch.notified=true;});queuePersistence();
  toast('Zwolnił się obserwowany termin · '+row.name,'ok');
}
function rdLog(row,kind,text,booking){(row.resourceHistory||(row.resourceHistory=[])).push({id:crypto.randomUUID(),kind,text,bookingId:booking?.id||'',by:MY_NAME,at:new Date().toISOString()});}
function rdPersist(row,snapshot){
  if(persistNow())return true;
  Object.assign(row,snapshot);return false;
}
function rdSubmit(){
  const row=rdRow(),state=rdState(row),{from,to,quantity,scope,target,linked,repeatUntil}=state;
  if(!rdBookable(row)||!rcVisible(row)||row.paused)return;
  if(!rcEnabledTerms().some(([key])=>key===(row.sharing||'free')))return toast('Warunki tej oferty są wyłączone.','warn');
  if(Date.parse(from)<Date.now()||!Number.isInteger(quantity)||quantity<1||row.limit&&quantity>row.limit||rdCapacity(row,from,to,state.edit)<quantity)return toast('Sprawdź termin i dostępną ilość.','warn');
  if(scope==='individual'?row.allowIndividual===false:!rdTargets(scope).some(([id])=>id===target))return toast('Wybierz uprawniony pomysł lub zespół.','warn');
  if((row.conditions||row.requirements)&&!state.consent)return toast('Zaakceptuj warunki korzystania.','warn');
  if(repeatUntil){
    const first=from.slice(0,10),last=Date.parse(repeatUntil),start=Date.parse(first);
    if(last<start||last-start>366*86400000||Date.parse(to)-Date.parse(from)>=604800000)return toast('Sprawdź okres cyklu, maksymalnie rok.','warn');
    const durationDays=Math.round((Date.parse(to.slice(0,10))-start)/86400000);
    for(let i=7;Date.parse(rdDayAdd(first,i))<=last;i+=7){
      if(rdCapacity(row,rdDayAdd(first,i)+from.slice(10),rdDayAdd(first,i+durationDays)+to.slice(10),state.edit)<quantity)return toast('Co najmniej jeden termin cyklu jest zajęty.','warn');
    }
  }
  const approval=row.approval||'caretaker',existing=state.edit&&rdBookings(row).find(booking=>booking.id===state.edit);
  if(state.edit&&(!existing||existing.by!==MY_NAME||!['pending','confirmed'].includes(existing.status)))return;
  const snapshot={reservations:duClone(row.reservations||[]),resourceHistory:duClone(row.resourceHistory||[])};
  const item={id:existing?.id||crypto.randomUUID(),from,to,quantity,scope,target,linked,repeatUntil,note:state.note,by:MY_NAME,status:approval==='automatic'?'confirmed':'pending',approval,approvalTeamId:row.approvalTeamId||'',createdAt:existing?.createdAt||new Date().toISOString()};
  row.reservations=[...(row.reservations||[]).filter(booking=>booking.id!==item.id),item];
  rdLog(row,'reservation',existing?'Zmieniono termin':item.status==='confirmed'?'Potwierdzono rezerwację':'Zgłoszono prośbę o rezerwację',item);
  if(!rdPersist(row,snapshot))return;
  state.edit='';queuePersistence();renderCatalogResourceDetail();toast(item.status==='confirmed'?'Rezerwacja potwierdzona.':'Prośba czeka na zatwierdzenie.','ok');
}
function rdSeriesFits(row,item,exclude=''){
  const first=item.from.slice(0,10),durationDays=Math.round((Date.parse(item.to.slice(0,10))-Date.parse(first))/86400000);
  for(let offset=0;offset<=366;offset+=7){
    const day=rdDayAdd(first,offset);
    if(offset&&(!item.repeatUntil||day>item.repeatUntil))break;
    if(rdCapacity(row,day+item.from.slice(10),rdDayAdd(day,durationDays)+item.to.slice(10),exclude)<item.quantity)return false;
  }
  return true;
}
function rdOperate(id,action){
  const row=rdRow(),item=row.reservations?.find(booking=>booking.id===id);if(!item||!rdMayRead(row,item))return;
  const editor=rdMayApprove(row,item),own=item.by===MY_NAME;
  if(action==='edit'&&own&&['pending','confirmed'].includes(item.status)){
    Object.assign(rdState(row),{...item,edit:item.id,day:item.from.slice(0,10),week:rdWeek(item.from.slice(0,10))});return rdTab('availability');
  }
  const next=action==='approve'&&editor&&item.status==='pending'?'confirmed':action==='cancel'&&(editor||own)&&['pending','confirmed'].includes(item.status)?'cancelled':action==='issue'&&editor&&item.status==='confirmed'?(rcType(row,duRecord(row.termId))==='consumable'?'consumed':'issued'):action==='return'&&editor&&item.status==='issued'?'returned':'';
  if(!next)return;
  if(next==='confirmed'&&(Date.parse(item.from)<Date.now()||!rdSeriesFits(row,item,item.id)))return toast('Termin nie jest już dostępny.','warn');
  const snapshot={reservations:duClone(row.reservations),resourceHistory:duClone(row.resourceHistory||[])};
  item.status=next;rdLog(row,action==='issue'?'issue':action==='return'?'return':'reservation',rdLabels[next],item);
  if(!rdPersist(row,snapshot))return;
  rdCheckWatches(row);renderCatalogResourceDetail();
}
function rdHistory(row){
  const state=rdState(row);
  const ownRecords=rdBookings(row).filter(item=>rdMayRead(row,item));
  const owned=new Set(ownRecords.map(item=>item.id));
  const events=[...(row.resourceHistory||[]).filter(event=>!event.bookingId||owned.has(event.bookingId)),
    ...(row.review&&row.review!=='—'?[{kind:'inspection',text:'Przegląd techniczny',at:row.review}]:[]),
    ...ownRecords.filter(item=>!(row.resourceHistory||[]).some(event=>event.bookingId===item.id)).map(item=>({kind:'reservation',text:rdLabels[item.status]||'Rezerwacja',at:item.createdAt||item.from}))];
  const options=[['','Wszystkie zdarzenia'],['reservation','Rezerwacje'],['issue','Wydania'],['return','Zwroty'],['inspection','Przeglądy'],['parameters','Parametry'],['service','Serwis i usterki']];
  return `<section class="rd-panel"><h2>Historia</h2><select aria-label="Typ zdarzenia" onchange="rdChange('history',this.value,true)">${duSelectOptions(options,state.history)}</select>
    <ul class="rd-event-list">${events.filter(event=>!state.history||event.kind===state.history).sort((a,b)=>(rcDate(b.at)?.getTime()||0)-(rcDate(a.at)?.getTime()||0)).map(event=>`<li><b>${escHtml(event.text)}</b><small>${escHtml(rcDate(event.at)?.toLocaleString('pl-PL')||event.at||'')}</small></li>`).join('')||'<li>Brak zdarzeń.</li>'}</ul></section>
  ${ownRecords.length?`<section class="rd-panel"><h2>Rezerwacje i zgłoszenia</h2>${ownRecords.map(item=>{
    const approve=rdMayApprove(row,item),own=item.by===MY_NAME;
    const actions=[['approve','Potwierdź',approve&&item.status==='pending'],['edit','Zmień termin',own&&['pending','confirmed'].includes(item.status)],['cancel','Anuluj',(own||approve)&&['pending','confirmed'].includes(item.status)],['issue',rcType(row,duRecord(row.termId))==='consumable'?'Potwierdź pobranie':'Wydaj zasób',approve&&item.status==='confirmed'],['return','Potwierdź zwrot',approve&&item.status==='issued']];
    return `<article class="rd-booking-entry"><b>${escHtml(rdLabels[item.status]||item.status||'Rezerwacja')}</b><p>${escHtml([item.from,item.to].filter(Boolean).join(' – '))} · ${Number(item.quantity)||1} ${escHtml(row.unit||'szt.')}</p>${item.note?`<p>${escHtml(item.note)}</p>`:''}<div class="rd-actions">${actions.filter(([, ,show])=>show&&row.reservations?.includes(item)).map(([action,label])=>`<button class="inv-secondary" onclick="rdOperate('${escAttr(item.id)}','${action}')">${label}</button>`).join('')}<button class="inv-secondary" onclick="rdChat('${escAttr(item.id)}')">Prywatne ustalenia</button></div></article>`;
  }).join('')}</section>`:''}`;
}
function rdSettings(){
  const row=rdRow();if(!row||!rdEditor(row))return;
  const teams=projectTeams.filter(team=>!team.draft&&teamAcceptedMembers(team).length).map(team=>[team.id,team.name]);
  appModal(`<h3>Ustawienia rezerwacji</h3><div class="rc-request"><label>Zatwierdzanie<select id="rd-policy">${duSelectOptions([['automatic','Automatyczne'],['caretaker','Przez opiekuna'],['team','Przez wskazany zespół']],row.approval||'caretaker')}</select></label><label>Zespół zatwierdzający<select id="rd-approval-team">${duSelectOptions([['','Wybierz'],...teams],row.approvalTeamId)}</select></label><label>Przygotowanie lub transport (min)<input type="number" min="0" id="rd-prep" value="${Number(row.preparationMinutes)||0}"></label><label>Ładowanie lub przygotowanie po zwrocie (min)<input type="number" min="0" id="rd-turn" value="${Number(row.turnaroundMinutes)||0}"></label><label class="rc-check"><input type="checkbox" id="rd-individual" ${row.allowIndividual!==false?'checked':''}> Zezwalaj na rezerwacje indywidualne</label><label>Stan<select id="rd-condition">${duSelectOptions([['available','Sprawny'],['maintenance','Serwis'],['broken','Awaria']],['maintenance','broken'].includes(row.status)?row.status:'available')}</select></label><button class="inv-primary" onclick="rdSaveSettings()">Zapisz ustawienia</button></div>`);
}
function rdSaveSettings(){
  const row=rdRow();if(!row||!rdEditor(row))return;
  const value=id=>document.getElementById(id).value;
  const approval=value('rd-policy'),approvalTeamId=value('rd-approval-team'),condition=value('rd-condition');
  if(approval==='team'&&!projectTeams.some(team=>team.id===approvalTeamId&&!team.draft&&teamAcceptedMembers(team).length))return toast('Wybierz zespół zatwierdzający.','warn');
  const snapshot={...row,resourceHistory:duClone(row.resourceHistory||[])};
  Object.assign(row,{approval,approvalTeamId,preparationMinutes:Math.max(0,Number(value('rd-prep'))||0),turnaroundMinutes:Math.max(0,Number(value('rd-turn'))||0),allowIndividual:document.getElementById('rd-individual').checked,status:condition,statusLabel:{available:'Dostępny',maintenance:'Serwis',broken:'Awaria'}[condition]});
  rdLog(row,condition==='available'?'parameters':'service',condition==='available'?'Zmieniono ustawienia rezerwacji':row.statusLabel);
  if(rdPersist(row,snapshot)){closeAppModal();renderCatalogResourceDetail();}
}
function rdOptions(){
  const row=rdRow();if(!row||!rdEditor(row))return;
  appModal(`<h3>Opcje zasobu</h3><div class="rd-actions">${rdBookable(row)?'<button class="inv-secondary" onclick="closeAppModal();rdSettings()">Ustawienia rezerwacji</button>':''}<button class="inv-secondary" onclick="rcToggleSharing('${escAttr(row.id)}');renderCatalogResourceDetail()">${row.paused?'Wznów':'Wstrzymaj'} udostępnianie</button>${row.termId?`<button class="inv-secondary" onclick="closeAppModal();duEditCatalogParameters('${escAttr(row.id)}')">Edytuj parametry</button>`:''}</div>`);
}
function rdAvailability(row,view){
  const state=rdState(row),end=rdDayAdd(state.week,6);
  return `<header class="rd-heading rd-compact"><div class="rd-thumb">${rcImage(row,view.term)}</div><h1>${escHtml(view.displayName)}</h1><p>${escHtml(row.location||'')}</p>${rdBadge(row)}</header>
  <div class="rd-calendar-layout"><section class="rd-panel rd-calendar-panel"><header class="rd-calendar-toolbar"><button onclick="rdNavigate(0)">Dzisiaj</button><button aria-label="Poprzedni okres" onclick="rdNavigate(-1)">‹</button><button aria-label="Następny okres" onclick="rdNavigate(1)">›</button><h2>${state.mode==='month'?rdFormat(state.day,{month:'long',year:'numeric'}):rdFormat(state.week)+' – '+rdFormat(end,{day:'numeric',month:'long',year:'numeric'})}</h2><div class="rc-mode"><button aria-pressed="${state.mode==='week'}" onclick="rdChange('mode','week',true)">Tydzień</button><button aria-pressed="${state.mode==='month'}" onclick="rdChange('mode','month',true)">Miesiąc</button></div></header>
  ${state.mode==='month'?rdMonth(row,state):rdWeekGrid(row,state)}
  <ul class="rd-legend">${[['free','Wolne'],['confirmed','Potwierdzone'],['pending','Oczekujące'],['unavailable','Poza dostępnością'],['maintenance','Awaria lub serwis'],['selected','Twój wybór']].map(([key,label])=>`<li class="${key}">${label}</li>`).join('')}</ul></section>${rdPanel(row)}</div>`;
}
const rdPreviousDetail=renderCatalogResourceDetail;
renderCatalogResourceDetail=function(){
  const row=rdRow(),host=document.getElementById('resource-page');
  if(!row||!host)return;
  if(!rcVisible(row)||row.paused&&!rcOwn(row)||row.sourceDocument&&!rcDocument(row))return go('resources');
  const view=rcRows().find(item=>item.id===row.id);if(!view)return rdPreviousDetail();
  const tabs=[['overview','Przegląd','box'],...(rdBookable(row)?[['availability','Dostępność','calendar']]:[]),['opinions','Opinie','opinion'],['history','Historia','clock']];
  if(!tabs.some(([key])=>key===catalogResourceDetailTab))catalogResourceDetailTab='overview';
  const reviews=catalogReviewsFor(row),rating=reviews.length?(reviews.reduce((sum,review)=>sum+Number(review.rating||0),0)/reviews.length).toLocaleString('pl-PL',{minimumFractionDigits:1,maximumFractionDigits:1}):'';
  const body=catalogResourceDetailTab==='overview'?rdOverview(row,view):catalogResourceDetailTab==='availability'?rdAvailability(row,view):catalogResourceDetailTab==='opinions'?catalogResourceOpinionsViewV2(row):rdHistory(row);
  host.innerHTML=`<div class="rd-resource"><header class="rd-nav"><a href="#resources" onclick="event.preventDefault();rcRestore=true;go('resources')">‹ Katalog zasobów</a><nav aria-label="Sekcje zasobu">${tabs.map(([key,label,icon])=>`<button aria-current="${catalogResourceDetailTab===key?'page':'false'}" onclick="rdTab('${key}')">${icon==='calendar'?IC.cal:catalogResourceIcon(icon)}${label}${key==='opinions'&&rating?` <strong>${rating} ★</strong>`:''}</button>`).join('')}</nav><div>${rdEditor(row)?`<button class="inv-secondary" onclick="editCatalogResource('${escAttr(row.id)}')">Edytuj</button><button class="inv-secondary" aria-label="Opcje zasobu" onclick="rdOptions()">⋮</button>`:''}</div></header><main class="rd-body">${body}</main></div>`;
  rdUpdateStatus();rdCheckWatches(row);
  const week=host.querySelector('.rd-week-scroll');
  const state=rdState(row);
  if(week)week.scrollTop=state.weekScroll??(8*36);
  week?.addEventListener('scroll',()=>{state.weekScroll=week.scrollTop;},{passive:true});
};
const rdNeedStatusBefore=resourceWorkspaceNeedStatus;
resourceWorkspaceNeedStatus=function(idea,need){
  const status=rdNeedStatusBefore(idea,need);
  if(status.key==='ready')return status;
  const covered=rdLinkedQuantity(idea.id,need.id);
  const offered=(need.offers||[]).filter(item=>item.state==='accepted').reduce((sum,item)=>sum+Number(item.quantity||0),0);
  return covered>0&&covered+offered>=Number(need.quantity||1)?{key:'ready',label:'Zarezerwowano'}:status;
};
const rdParametersBefore=duSaveCatalogParameters;
duSaveCatalogParameters=function(id){
  const row=catalogResources.find(item=>item.id===id),before=JSON.stringify(row?.parameterValues||{});
  rdParametersBefore(id);
  if(row&&before!==JSON.stringify(row.parameterValues||{})){rdLog(row,'parameters','Zmieniono parametry zasobu');queuePersistence();}
};
if(document.getElementById('s-resource')?.classList.contains('on'))renderCatalogResourceDetail();

const rdSaveDetailsBefore=saveCatalogResourceEdit;
saveCatalogResourceEdit=function(id){
  const row=catalogResources.find(item=>item.id===id);
  if(!row||!rdEditor(row))return;
  const previous=[row.description,row.location];
  rdSaveDetailsBefore(id);
  if(previous[0]!==row.description||previous[1]!==row.location){rdLog(row,'parameters','Zmieniono opis lub miejsce odbioru');queuePersistence();}
};

const rdOpenReservationBefore=openResourceReservation;
openResourceReservation=function(id){
  const row=catalogResources.find(item=>item.id===id);
  if(!row||!rdBookable(row))return rdOpenReservationBefore(id);
  if(!rcVisible(row)||row.paused)return;
  if(catalogResourceDetailId!==id||!document.getElementById('s-resource')?.classList.contains('on'))openCatalogResource(id);
  if(catalogResourceDetailId===id)rdTab('availability');
};
