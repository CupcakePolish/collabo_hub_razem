const rdStates = new Map();
const rdHours = Array.from({length:24},(_,i)=>i);
const rdLabels = {pending:'Oczekuje na potwierdzenie',confirmed:'Potwierdzona',issued:'Wydana',returned:'Zwrócona',consumed:'Pobrana',cancelled:'Anulowana',inquiry:'Zapytanie'};
function rdRow(){return catalogResources.find(row=>row.id===catalogResourceDetailId);}
function rdBookable(row){return ['item','space'].includes(rcType(row,duRecord(row.termId)))&&duRecord(row.termId)?.reusable!==false;}
function rdDayAdd(day,offset){return new Date(Date.parse(day+'T12:00Z')+offset*86400000).toISOString().slice(0,10);}
function rdWeek(day){return rdDayAdd(day,-((new Date(day+'T12:00Z').getUTCDay()+6)%7));}
function rdFormat(day,opts={day:'numeric',month:'long'}){return new Date(day+'T12:00Z').toLocaleDateString('pl-PL',{...opts,timeZone:'UTC'});}
let rdSample=null;
function rdActiveSample(){return rdSample&&document.querySelector('.screen.on .re-layout[data-booking-sample]')?rdSample:null;}
function rdBookingRow(){return rdActiveSample()||rdRow();}
function rdRefreshBooking(){if(rdActiveSample())reRender();else renderCatalogResourceDetail();}
function rdState(row=rdBookingRow()){
  const key=row===rdSample?'sample:'+row.id:row.id;
  if(!rdStates.has(key)){
    const day=rcRange()?.[0].slice(0,10)||rcDay();
    rdStates.set(key,{day,week:rdWeek(day),mode:'week',from:'',to:'',endDay:day,quantity:1,scope:'individual',target:'',targetQuery:'',linked:'',note:'',repeatUntil:'',repeatOpen:false,history:'',photo:0,consent:false});
  }
  return rdStates.get(key);
}
function rdEditor(row){return (row.space?.items?[row.owner,row.caretaker]:[row.owner,row.caretaker,row.addedBy]).includes(MY_NAME);}
function rdMayApprove(row,booking){
  if(row.space?.items)return row.owner===MY_NAME;
  if(booking.approval==='owner')return row.owner===MY_NAME||(row.owner==='Organizacja'&&rdEditor(row));
  if(booking.approval==='team'){const team=projectTeams.find(team=>team.id===booking.approvalTeamId);return !!team&&teamAcceptedMembers(team).includes(MY_NAME);}
  return rdEditor(row);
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
function rdParts(item){
  return item.parts?.length?item.parts:[{from:item.from,to:item.to}];
}
function rdOccurrences(row,day,buffer=0){
  const left=Date.parse(day+'T00:00'),right=Date.parse(rdDayAdd(day,1)+'T00:00');
  return rdBookings(row).filter(record=>!['cancelled','inquiry','returned','consumed'].includes(record.status)).flatMap(booking=>rdParts(booking).flatMap(part=>{
    const record={...booking,...part};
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
  }));
}
function rdScheduled(row,from,to){
  if(row.paused||['unavailable','maintenance','broken','service'].includes(row.status))return false;
  const schedule=row.schedule;
  const day=from.slice(0,10),override=schedule?.dayOverrides?.[day];
  if(override)return override.kind==='available'||override.kind==='limited'&&from>=rdEnd(day,override.start)&&to<=rdEnd(day,override.end);
  const exceptions=schedule?.exceptions||[];
  if(exceptions.some(period=>period.kind!=='available'&&from<period.to&&period.from<to))return false;
  if(exceptions.some(period=>period.kind==='available'&&from>=period.from&&to<=period.to))return true;
  if(schedule?.weeklySlots){
    const weekday=(new Date(day+'T12:00Z').getUTCDay()+6)%7;
    const windows=(schedule.weeklySlots[weekday]||[]).map(([a,b])=>[rdEnd(day,a),rdEnd(day,b)]);
    for(const period of exceptions)if(period.kind==='available')windows.push([period.from,period.to]);
    let cursor=from;
    for(const [a,b] of windows.sort((x,y)=>x[0].localeCompare(y[0])))if(a<=cursor&&b>cursor)cursor=b;
    return cursor>=to;
  }
  if(['negotiable','selected'].includes(schedule?.mode))return false;
  if(!schedule&&row.status==='reserved'&&!rdBookings(row).length)return false;
  if(schedule?.mode==='period')return from>=schedule.from&&to<=schedule.to;
  if(schedule?.mode==='weekly'){
    return schedule.days?.includes(new Date(day+'T12:00Z').getUTCDay())&&from>=day+'T'+schedule.start&&to<=rdEnd(day,schedule.end);
  }
  return true;
}
function rdCapacity(row,from,to,exclude=''){
  if(!from||!to||from>=to||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||to>rdDayAdd(from.slice(0,10),367)+'T00:00')return 0;
  const capacity=row.space?.items&&row.schedule?.parallel?2:Number(row.capacity)||1;
  let day=from.slice(0,10),min=capacity;
  const buffer=Math.max(0,Number(row.preparationMinutes)||0)+Math.max(0,Number(row.transportMinutes)||0)+Math.max(0,Number(row.turnaroundMinutes)||0);
  for(let i=0;i<367&&day+'T00:00'<to;i++,day=rdDayAdd(day,1)){
    const a=from>day+'T00:00'?from:day+'T00:00',b=to<rdEnd(day,'24:00')?to:rdEnd(day,'24:00');
    if(!rdScheduled(row,a,b))return 0;
    const points=[];
    for(const record of rdOccurrences(row,day,buffer*60000)){
      if(record.id===exclude||row.space?.items&&record.status==='pending')continue;
      const start=Math.max(Date.parse(a),record.start),end=Math.min(Date.parse(b),record.end);
      if(start<end){const quantity=Number(record.quantity)||1;points.push([start,quantity],[end,-quantity]);}
    }
    let used=0;points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).forEach(([,delta])=>{used+=delta;min=Math.min(min,capacity-used);});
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
function rdClock(value){return value?.slice(11,16)||'';}
function rdDaySelection(row,state,day,now=Date.now()){
  const start=rdClock(state.from),end=rdClock(state.to)==='00:00'&&state.to?.slice(0,10)!==state.from?.slice(0,10)?'24:00':rdClock(state.to);
  const oldStart=state.from?.slice(0,10),oldEnd=state.to?.slice(0,10);
  const span=oldStart&&oldEnd&&end!=='24:00'?Math.max(0,Math.round((Date.parse(oldEnd)-Date.parse(oldStart))/86400000)):0;
  const from=start?rdEnd(day,start):'',to=end?rdEnd(rdDayAdd(day,span),end):'';
  if(from&&Date.parse(from)>=now){
    if(to&&rdCapacity(row,from,to,state.edit)>=state.quantity)return {from,to,endDay:to.slice(0,10)};
    if(!end){
      const nextMinute=new Date(Date.parse(from+'Z')+60000).toISOString().slice(0,16);
      if(rdCapacity(row,from,nextMinute,state.edit)>=state.quantity)return {from,to:'',endDay:day};
    }
  }
  return {from:'',to:'',endDay:day};
}
function rdSelect(day,from='',to=''){
  const row=rdBookingRow(),state=rdState(row);
  const selection=from&&to?{from:rdEnd(day,from),to:rdEnd(day,to),endDay:rdEnd(day,to).slice(0,10)}:rdDaySelection(row,state.fullDay?{...state,from:'',to:''}:state,day);
  Object.assign(state,{day,rangeStart:day,rangeEnd:day,rangeAnchor:'',fullDay:false,week:rdWeek(day),calendarMonth:day.slice(0,7),overviewMonth:day.slice(0,7),scrollToSelection:true,...selection});
  rdRefreshBooking();
}
function rdNavigate(amount){
  const state=rdState();
  if(!amount)return rdSelect(rcDay());
  if(state.mode==='month'){
    const date=new Date((state.calendarMonth||state.day.slice(0,7))+'-01T12:00Z');
    date.setUTCMonth(date.getUTCMonth()+amount);
    state.calendarMonth=date.toISOString().slice(0,7);
  }else state.week=rdDayAdd(state.week,amount*7);
  rdRefreshBooking();
}
function rdChange(key,value,rerender=false){
  const state=rdState();
  if(key==='scope'&&state.scope!==value){state.target='';state.targetQuery='';state.linked='';}
  state[key]=value;
  if(rerender)rdRefreshBooking();else rdUpdateStatus();
}
function rdTab(tab){
  const row=rdRow();
  if(row)setAppHash(resourceHash(row.id)+(tab==='overview'?'':'/'+tab));
  setCatalogResourceTab(tab);
}
function rdBadge(row){
  const contact=rdContact(row),messages=discoverChatMessages(contact);
  const unread=messages.filter(message=>message.by!==MY_NAME&&message.at>(chatSetting(contact,'readAt')||'')).length;
  return `<button type="button" class="rc-chat-circle rd-chat" aria-label="Komunikatorek · ${escAttr(row.name)}${unread?', nieprzeczytane: '+unread:''}"
    data-date-tooltip="Komunikatorek" onmouseenter="showBoardDateTooltip(this)" onmouseleave="hideBoardDateTooltip()"
    onfocus="if(this.matches(':focus-visible'))showBoardDateTooltip(this)" onblur="hideBoardDateTooltip()" onclick="hideBoardDateTooltip();rdChat()">
    <span class="rc-thumb" aria-hidden="true">${rcImage(row,duRecord(row.termId))}</span>${unread?`<small>${unread}</small>`:''}</button>`;
}
function rdContact(row,booking){return {key:'catalog-chat:'+encodeURIComponent(row.id)+(booking?':'+encodeURIComponent(booking.id):''),type:'catalog-resource',photo:rdPhotos(row)[0],name:booking?'Rezerwacja · '+(row.displayTitle||row.name)+' · '+booking.from.slice(0,10):row.name,ini:'◇'};}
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
  renderCatalogResourceDetail();
  openDiscoverChat(contact.key);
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
function rdGallery(row,{editing=false,preview=false}={}){
  if(editing||preview){
    const term=duRecord(row.termId),image=term||row.photo?rcImage(row,term):rdIcon('box');
    return `<div class="rd-gallery re-photo"><div class="rc-thumb" id="${editing?'re-crop-preview':''}">${image}</div>${editing?rePhotoControls(row):''}</div>`;
  }
  const photos=rdPhotos(row),index=rdState(row).photo;
  return photos.length?`<div class="rd-gallery"><button class="rd-main-photo" aria-label="Powiększ zdjęcie" onclick="rdPhoto(${index},true)">${index===0&&photos[0]===row.photo&&row.photoFormat?competencyFormattedIcon(photos[0],row.photoFormat):`<img src="${escAttr(photos[index]||photos[0])}" alt="${escAttr(row.name)}">`}</button>${photos.length>1?`<div class="rd-thumbnails">${photos.map((src,i)=>`<button aria-label="Zdjęcie ${i+1}" aria-pressed="${index===i}" onclick="rdPhoto(${i})"><img src="${escAttr(src)}" alt=""></button>`).join('')}</div>`:''}</div>`:`<div class="rd-gallery rd-placeholder">${rcImage(row,duRecord(row.termId))}</div>`;
}
function rdIcon(kind){
  const paths={
    person:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    team:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',
    idea:'<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 2H9z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 2 2 4-4"/>',
    check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    power:'<path d="m13 3-8 11h6l-1 7 9-11h-6z"/>',
    tools:'<path d="M14 6a4 4 0 0 0-5 5l-5 5 4 4 5-5a4 4 0 0 0 5-5l-3 3-3-3z"/>',
    issue:'<path d="M4 13v7h16v-7m-8 2V3m-4 4 4-4 4 4"/>',
    return:'<path d="M4 13v7h16v-7m-8-10v12m-4-4 4 4 4-4"/>',
    tag:'<path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7.5" cy="8" r="1"/>'
  };
  return paths[kind]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`:catalogResourceIcon('box');
}
function rdFactValues(row){
  const term=duRecord(row.termId),used=new Set();
  const values=(term?.parameters||[]).flatMap(parameter=>{
    const value=rcParameterText(row.parameterValues?.[parameter.id]);
    if(!value)return [];
    used.add(duNorm(parameter.name));
    return [[parameter.name,[value,parameter.unit].filter(Boolean).join(' '),'tag',parameter]];
  });
  const type=rcType(row,term);
  const quantityLabel={item:'Liczba egzemplarzy',space:'Liczba przestrzeni',consumable:'Ilość materiału',service:'Liczba realizacji'}[type];
  const legacy=[['Zasilanie',row.power,'power','power'],['Wyposażenie',row.accessories,'box','accessories'],['Nr inwentarzowy',row.code,'tag','code'],[quantityLabel,row.quantity||(Number(row.capacity)>0?row.capacity+' / '+row.capacity+' '+(term?.unit||'szt.'):'') ,'box','capacity'],['Wersja',row.version,'tag','version'],['Stan techniczny',row.condition,'check','condition']];
  for(const [key,value,icon,field] of legacy)if(key&&value&&value!=='—'&&!used.has(duNorm(key)))values.push([key,value,icon,field]);
  return values;
}
function rdFacts(row,editing=false){
  const values=rdFactValues(row);
  if(editing)reAdditionalFacts(row,values);
  const tone=['broken','maintenance','service'].includes(row.status)?'attention':/dobr|sprawn|gotow/i.test(row.condition||'')?'positive':'neutral';
  return values.length?`<dl class="rd-facts">${values.map(([key,value,icon,field])=>{
    const display=icon==='check'&&value?`<span class="re-condition ${tone}">${escHtml(value)}</span>`:escHtml(value);
    return `<dt>${rdIcon(icon)}${escHtml(key)}</dt><dd>${editing?reFactControl(row,key,field,display):display}</dd>`;
  }).join('')}</dl>`:'';
}
function rdResourceOwner(row){
  const organization=(row.source||'organization')==='organization';
  return organization?(projectTeams.some(team=>team.name===row.owner)?row.owner:'Organizacja'):row.owner;
}
function rdResourceCaretaker(row){
  return row.caretaker||(row.owner&&row.owner!==rdResourceOwner(row)?row.owner:row.owner!=='Organizacja'?row.owner:'');
}
function rdPerson(name,id,renderMember){
  if(!name)return '';
  const person=members.find(person=>id!=null&&String(person.id)===String(id))||members.find(person=>person.name===name);
  const team=projectTeams.find(team=>team.name===name);
  if(person){
    const link=renderMember?renderMember(person):`<a class="board-comment-author-name" href="#member/${encodeURIComponent(person.id)}">${escHtml(person.name)}</a>`;
    const card=members.filter(item=>item.name===person.name).length===1?boardPersonHoverCardHTML(person.name):'';
    return card?`<span class="board-person-hover-target board-comment-person-hover re-profile">${link}${card}</span>`:link;
  }
  if(team)return `<a href="${teamHash(team.id)}">${rdIcon('team')} ${escHtml(name)}</a>`;
  return name==='Organizacja'?'<a href="#about">Organizacja</a>':escHtml(name);
}
function rdWeekGrid(row,state){
  const days=Array.from({length:7},(_,i)=>rdDayAdd(state.week,i));
  return `<div class="rd-week-scroll"><div class="rd-week"><div class="rd-axis"><div>Godziny</div>${rdHours.map(hour=>`<span>${String(hour).padStart(2,'0')}:00</span>`).join('')}</div>${days.map(day=>{
    const blocks=rdOccurrences(row,day),start=Date.parse(day+'T00:00');
    return `<div><button class="rd-week-day" aria-current="${day===rcDay()?'date':'false'}" aria-pressed="${day===state.day}" onclick="rdSelect('${day}')">${rdFormat(day,{weekday:'short'})}<b>${Number(day.slice(-2))}</b></button><div class="rd-day-track" data-day="${day}" onpointerdown="rdPointerStart(event,this)" onpointerup="rdPointerEnd(event,this)" onpointercancel="rdDrag=null" onpointermove="rdPointerMove(event,this)">${rdHours.map(hour=>{
      const from=String(hour).padStart(2,'0')+':00',to=String(hour+1).padStart(2,'0')+':00';
      const allowed=rdScheduled(row,day+'T'+from,rdEnd(day,to));
      return `<button class="rd-hour ${allowed?'':row.status==='maintenance'||row.status==='broken'?'maintenance':'unavailable'}" aria-label="${day} ${from} · ${allowed?'Wybierz godzinę':'Poza dostępnością'}" onclick="if(event.detail===0)rdSelect('${day}','${from}','${to}')"></button>`;
    }).join('')}${blocks.map(record=>{
      const top=(record.start-start)/864000, height=(record.end-record.start)/864000,label=record.status==='pending'?'Oczekuje':'Zajęte';
      return `<span class="rd-booking ${record.status==='pending'?'pending':'confirmed'}" style="top:${top}%;height:${height}%" title="${label}">${label}</span>`;
    }).join('')}${day===rcDay()?`<span class="rd-now" aria-label="Aktualna godzina" style="top:${rdNowMinutes()/14.4}%"><b>${reHour(rdNowMinutes())}</b></span>`:''}<span class="rd-selection" hidden></span></div></div>`;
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
  if(event.pointerType==='touch'){
    const minute=rdPointerMinute(event,track);rdPickMinutes(track.dataset.day,minute,minute+30);
  }else{
    if(rdDrag?.track!==track)return;
    rdPointerMove(event,track);rdDrag=null;
  }
  rdRefreshBooking();
}
function rdPickMinutes(day,start,end){
  const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const state=rdState(),to=rdEnd(day,fmt(end));
  Object.assign(state,{day,rangeStart:day,rangeEnd:day,rangeAnchor:'',fullDay:false,from:day+'T'+fmt(start),to,endDay:to.slice(0,10)});
  for(const key of ['from','to']){
    const field=document.querySelector(`.re-hours details[data-field="${key}"] summary`);
    if(field)field.querySelector('.re-choice-value').textContent=fmt(key==='from'?start:end);
  }
  const date=document.getElementById('re-booking-stage');
  if(date)date.textContent=rdFormat(day,{weekday:'long',day:'numeric',month:'long'});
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
function rdChooseTarget(id){Object.assign(rdState(),{target:id,targetQuery:'',linked:''});rdRefreshBooking();}
function rdLink(value){
  const state=rdState();state.linked=value;
  const need=ideas.find(idea=>String(idea.id)===state.target)?.materialResources?.find(item=>'need:'+item.id===value);
  if(need?.neededFrom&&need.neededFrom>=rcDay()){
    return rdSelect(need.neededFrom.slice(0,10));
  }
  rdRefreshBooking();
}
function rdApprover(row){
  if(row.approval==='automatic')return '';
  const team=row.approval==='team'?projectTeams.find(item=>item.id===row.approvalTeamId):null;
  const owner=rdResourceOwner(row),caretaker=rdResourceCaretaker(row);
  const name=team?.name||(row.approval==='owner'&&owner!=='Organizacja'?owner:caretaker||owner);
  const identity=team?rdPerson(name):rdPerson(name,row.approval==='owner'&&name===owner?row.ownerId:row.caretakerId);
  return `<div class="re-approver"><span>Zatwierdza</span> ${identity||'opiekun zasobu'}</div>`;
}
function rdPanel(row,showCalendar=true,sample=false){
  const state=rdState(row),scope=state.scope;
  const idea=scope==='idea'?ideas.find(idea=>String(idea.id)===state.target):null;
  const needs=idea?rcNeeds().filter(item=>item.idea.id===idea.id&&item.term.id===row.termId):[];
  const targets=rdTargets(scope);
  const bookingLabel=state.edit?'Zapisz zmianę terminu':row.approval==='automatic'?'Zarezerwuj':'Poproś o rezerwację';
  const remoteTarget=state.targetQuery||targets.find(([id])=>String(id)===state.target)?.[1]||'';
  const multi=state.rangeStart&&state.rangeEnd>state.rangeStart;
  return `<section class="rd-panel rd-your-slot">
    ${showCalendar?reSmallCalendar(row):''}
    <h2 class="re-details-title">Szczegóły rezerwacji</h2>
    <div class="re-date-summary">
    <h3 id="re-booking-stage" tabindex="-1">${reRangeLabel(state)}</h3>
    ${state.rangeStart?`<button type="button" class="rd-text" onclick="reClearBooking()">Wyczyść wybór</button>`:''}
    </div>
    ${!multi&&state.rangeStart?`<label class="rc-check"><input type="checkbox" ${state.fullDay?'checked':''} onchange="reFullDay(this.checked)"> Cały dzień</label>${state.fullDay?'':reTimeControls(state)}`:''}
    ${Number(row.capacity)>1?`<label class="re-field">Ilość<input type="number" min="1" step="1" value="${Number(state.quantity)||1}" onchange="rdChange('quantity',Number(this.value))"></label>`:''}
    <p id="rd-status" role="status"></p><div id="rd-alternatives"></div>
      <div class="re-scope" role="group" aria-label="Dla kogo?"><b>Dla kogo?</b><div>${[['individual','Dla mnie','person'],['idea','Pomysł','idea'],['team','Zespół','team']].map(([key,label,icon])=>`<button type="button" aria-pressed="${scope===key}" ${(key==='individual'?row.allowIndividual===false:!rdTargets(key).length)?'disabled':''} onclick="rdChooseScope('${key}')">${rdIcon(icon)}${label}</button>`).join('')}</div></div>
      ${scope==='individual'?'':`<label>${scope==='idea'?'Pomysł':'Zespół'}<input type="search" value="${escAttr(remoteTarget)}" oninput="rdTargetQuery(this)"></label><div id="rd-target-results" class="rc-suggestions"></div>`}
      ${idea?reChoiceField('linked','Powiązana potrzeba lub zadanie',[['','Bez powiązania'],...needs.map(item=>['need:'+item.need.id,item.displayName]),...(idea.tasks||[]).map(task=>['task:'+task.id,task.tytul||task.title])],state.linked,'rdLink(this.dataset.value)'):''}
      <label>Wiadomość do opiekuna<textarea oninput="rdChange('note',this.value)">${escHtml(state.note)}</textarea></label>
      <label class="re-repeat-switch"><input type="checkbox" ${state.repeatOpen?'checked':''} onchange="rdToggleRepeat(this.checked)"> Powtarzaj co tydzień</label>
      ${state.repeatOpen?reBookingDate('repeatUntil','Powtarzaj do',state.repeatUntil,state.day):''}
    ${row.conditions||row.requirements?`<label class="rc-check"><input type="checkbox" ${state.consent?'checked':''} onchange="rdChange('consent',this.checked)"> Akceptuję warunki korzystania</label>`:''}
    ${rdApprover(row)}
    <div class="re-booking-action"><button type="button" class="inv-primary" id="rd-booking-submit" onclick="rdSubmit()">${sample?'Przetestuj rezerwację':bookingLabel}</button></div></section>`;
}
function rdToggleRepeat(open){
  if(!open)rdChange('repeatUntil','');
  rdChange('repeatOpen',open,true);
}
function rdChooseScope(scope){
  rdChange('scope',scope,true);
  document.querySelector('.re-scope button[aria-pressed=true]')?.focus();
}
function rdTargetQuery(field){
  const state=rdState();
  Object.assign(state,{target:'',linked:'',targetQuery:field.value});
  rdSuggest(field);
}
function rdRememberDisclosure(element,key){
  if(element.isConnected&&rdBookingRow())rdChange(key,element.open);
}
function rdDuration(minutes){
  return [minutes>=60?Math.floor(minutes/60)+' godz.':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ');
}
function rdUpdateStatus(){
  const output=document.getElementById('rd-status'),row=rdBookingRow();if(!output||!row)return;
  const state=rdState(row),minutes=Math.round((Date.parse(state.to)-Date.parse(state.from))/60000);
  const capacity=rdCapacity(row,state.from,state.to,state.edit);
  const valid=minutes>0&&Date.parse(state.from)>=Date.now();
  const conflict=state.fullDay&&state.rangeStart&&state.rangeEnd?reRangeDays(state.rangeStart,state.rangeEnd).find(day=>rdCapacity(row,rdEnd(day,'00:00'),rdEnd(day,'24:00'),state.edit)<state.quantity):'';
  output.textContent=conflict?`Niedostępny dzień: ${rdFormat(conflict)}.`:!state.rangeStart&&!state.from?'Wybierz dzień lub zakres.':!state.from||!state.to?'Wybierz początek i koniec terminu.':!valid?'Wybierz poprawny termin w przyszłości.':capacity>=state.quantity?`Termin wolny · ${state.fullDay?(state.rangeStart===state.rangeEnd?'cały dzień':reRangeDays(state.rangeStart,state.rangeEnd).length+' dni'):rdDuration(minutes)}`:capacity>0?`Częściowa dostępność · ${capacity} ${row.unit||'szt.'}`:'Termin zajęty lub poza dostępnością.';
  output.classList.toggle('available',valid&&capacity>=state.quantity);
  const submit=document.getElementById('rd-booking-submit');
  if(submit)submit.disabled=!(valid&&capacity>=state.quantity);
  const alternatives=document.getElementById('rd-alternatives');
  if(alternatives)alternatives.innerHTML=valid&&capacity<state.quantity?`<button class="rd-text" onclick="rdFindAlternative()">Znajdź najbliższy wolny termin</button>${rdActiveSample()?'':'<button class="rd-text" onclick="rdWatch()">Powiadom o dostępności</button>'}`:'';
  document.querySelectorAll('.rd-day-track').forEach(track=>{
    const selection=track.querySelector('.rd-selection'),day=track.dataset.day;
    const start=Date.parse(day+'T00:00'),end=Date.parse(rdDayAdd(day,1)+'T00:00'),from=Math.max(start,Date.parse(state.from)),to=Math.min(end,Date.parse(state.to));
    selection.hidden=!(to>from);
    if(!selection.hidden){selection.style.top=(from-start)/864000+'%';selection.style.height=(to-from)/864000+'%';selection.textContent='Twój wybór';}
  });
}
function rdFindAlternative(){
  const row=rdBookingRow(),state=rdState(row),duration=Date.parse(state.to)-Date.parse(state.from);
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
  if(rdActiveSample())return;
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
function rdSubmit(parts=null){
  const sample=rdActiveSample(),row=sample||rdRow();if(!row)return;
  const state=rdState(row),{from,to,quantity,scope,target,linked,repeatUntil}=state;
  if(!rdBookable(row)||(!sample&&!rcVisible(row))||row.paused)return;
  if(!rcEnabledTerms().some(([key])=>key===(row.sharing||'free')))return toast('Warunki tej oferty są wyłączone.','warn');
  const room=row.space?.items&&Array.isArray(parts);
  const fits=(start,end)=>room&&row.approval!=='automatic'?rdScheduled(row,start,end):rdCapacity(row,start,end,state.edit)>=quantity;
  const ranges=room?parts:[{from,to}];
  if(!from||!to||Date.parse(from)<Date.now()||!Number.isInteger(quantity)||quantity<1||row.limit&&quantity>row.limit||!ranges.length||ranges.some(p=>p.from>=p.to||!fits(p.from,p.to)))return toast('Sprawdź termin i dostępną ilość.','warn');
  if(scope==='individual'?row.allowIndividual===false:!rdTargets(scope).some(([id])=>id===target))return toast('Wybierz uprawniony pomysł lub zespół.','warn');
  if((row.conditions||row.requirements)&&!state.consent)return toast('Zaakceptuj warunki korzystania.','warn');
  if(repeatUntil){
    const first=from.slice(0,10),last=Date.parse(repeatUntil),start=Date.parse(first);
    if(last<start||last-start>366*86400000||Date.parse(to)-Date.parse(from)>=604800000)return toast('Sprawdź okres cyklu, maksymalnie rok.','warn');
    const shift=(value,i)=>rdDayAdd(value.slice(0,10),i)+value.slice(10);
    for(let i=7;Date.parse(rdDayAdd(first,i))<=last;i+=7){
      if(ranges.some(p=>!fits(shift(p.from,i),shift(p.to,i))))return toast('Co najmniej jeden termin cyklu jest niedostępny.','warn');
    }
  }
  if(sample)return toast('Rezerwacja testowa przeszła weryfikację.','ok');
  const approval=row.approval||'caretaker',existing=state.edit&&rdBookings(row).find(booking=>booking.id===state.edit);
  if(state.edit&&(!existing||existing.by!==MY_NAME||!['pending','confirmed'].includes(existing.status)))return;
  const snapshot={reservations:duClone(row.reservations||[]),resourceHistory:duClone(row.resourceHistory||[])};
  const item={id:existing?.id||crypto.randomUUID(),from,to,quantity,scope,target,linked,repeatUntil,note:state.note,by:MY_NAME,status:approval==='automatic'?'confirmed':'pending',approval,approvalTeamId:row.approvalTeamId||'',createdAt:existing?.createdAt||new Date().toISOString()};
  if(room){
    if(parts.length>1)item.parts=parts;
    item.purpose=state.purpose?.trim()||'';
  }
  row.reservations=[...(row.reservations||[]).filter(booking=>booking.id!==item.id),item];
  rdLog(row,'reservation',existing?'Zmieniono termin':item.status==='confirmed'?'Potwierdzono rezerwację':'Zgłoszono prośbę o rezerwację',item);
  if(!rdPersist(row,snapshot))return;
  state.edit='';queuePersistence();renderCatalogResourceDetail();toast(item.status==='confirmed'?'Rezerwacja potwierdzona.':'Prośba czeka na zatwierdzenie.','ok');
}
function rdSeriesFits(row,item,exclude=''){
  if(item.parts?.length)return item.parts.every(part=>rdSeriesFits(row,{...item,...part,parts:null},exclude));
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
  if(row.space?.items&&(action==='edit'||item.alternative&&action==='approve'))return;
  if(action==='edit'&&own&&['pending','confirmed'].includes(item.status)){
    const first=item.from.slice(0,10),last=item.to.slice(0,10);
    const fullDay=rdClock(item.from)==='00:00'&&rdClock(item.to)==='00:00'&&last>first;
    Object.assign(rdState(row),{purpose:'',...item,rangeStart:first,rangeEnd:fullDay?rdDayAdd(last,-1):first,rangeAnchor:'',fullDay,overviewMonth:first.slice(0,7),edit:item.id,day:item.from.slice(0,10),endDay:item.to.slice(0,10),scrollToSelection:true,repeatOpen:!!item.repeatUntil,week:rdWeek(item.from.slice(0,10))});return rdTab(row.space?.items?'reservations':'overview');
  }
  const next=action==='approve'&&editor&&item.status==='pending'?'confirmed':action==='cancel'&&(editor||own)&&['pending','confirmed'].includes(item.status)?'cancelled':action==='issue'&&editor&&item.status==='confirmed'?(rcType(row,duRecord(row.termId))==='consumable'?'consumed':'issued'):action==='return'&&editor&&item.status==='issued'?'returned':'';
  if(!next)return;
  if(next==='confirmed'&&(Date.parse(item.from)<Date.now()||!rdSeriesFits(row,item,item.id)))return toast('Termin nie jest już dostępny.','warn');
  const snapshot={reservations:duClone(row.reservations),resourceHistory:duClone(row.resourceHistory||[])};
  if(row.space?.items&&next==='confirmed'){item.confirmedAt=new Date().toISOString();item.confirmedBy=MY_NAME;}
  if(row.space?.items&&next==='cancelled')item.cancelledBy=MY_NAME;
  item.status=next;delete item.alternative;rdLog(row,action==='issue'?'issue':action==='return'?'return':'reservation',rdLabels[next],item);
  if(!rdPersist(row,snapshot))return;
  rdCheckWatches(row);renderCatalogResourceDetail();
}
function rdWhen(value,{relative=false}={}){
  const date=rcDate(value);if(!date)return value||'';
  const dateTime=/[T ]\d{1,2}:\d{2}/.test(String(value));
  const options={day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Warsaw'};
  const time=date.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'});
  if(relative){
    const days=Math.round((Date.parse(rcDay(date))-Date.parse(rcDay()))/86400000);
    if(days===0||days===-1)return (days===0?'Dziś':'Wczoraj')+(dateTime?' o '+time:'');
  }
  return date.toLocaleDateString('pl-PL',options)+(dateTime?' · '+time:'');
}
function rdEmpty(kind,heading,description,label,action){
  return `<section class="re-empty"><span class="re-empty-icon">${rdIcon(kind)}</span><h2>${heading}</h2><p>${description}</p>${label?`<button type="button" class="inv-secondary" onclick="${action}">${label}</button>`:''}</section>`;
}
function rdHistory(row,bookingsOnly=false){
  const state=rdState(row);
  const ownRecords=rdBookings(row).filter(item=>rdMayRead(row,item));
  const owned=new Set(ownRecords.map(item=>item.id));
  const events=[...(row.createdAt&&!(row.resourceHistory||[]).some(event=>event.text==='Opublikowano zasób')?[{kind:'parameters',text:'Dodano zasób',at:row.createdAt}]:[]),...(row.resourceHistory||[]).filter(event=>!event.bookingId||owned.has(event.bookingId)),
    ...(row.review&&row.review!=='—'?[{kind:'inspection',text:'Przegląd techniczny',at:row.review}]:[]),
    ...ownRecords.filter(item=>!(row.resourceHistory||[]).some(event=>event.bookingId===item.id)).map(item=>({kind:'reservation',text:rdLabels[item.status]||'Rezerwacja',at:item.createdAt||item.from}))];
  const options=[['','Wszystkie zdarzenia'],['reservation','Rezerwacje'],['issue','Wydania'],['return','Zwroty'],['inspection','Przeglądy'],['parameters','Parametry'],['service','Serwis i usterki']];
  const eventIcons={reservation:'calendar',issue:'issue',return:'return',inspection:'check',parameters:'tag',service:'tools'};
  return `${bookingsOnly?'':`<section class="re-history" aria-label="Oś zdarzeń">${reChoiceField('history','Typ zdarzenia',options,state.history,'rdChange(this.dataset.name,this.dataset.value,true)')}
    <ol class="rd-event-list re-timeline">${events.filter(event=>!state.history||event.kind===state.history).sort((a,b)=>(rcDate(b.at)?.getTime()||0)-(rcDate(a.at)?.getTime()||0)).map(event=>`<li><span class="re-event-icon ${escAttr(event.kind)}">${rdIcon(eventIcons[event.kind]||'clock')}</span><div><b>${escHtml(event.text)}</b><small>${escHtml(rdWhen(event.at,{relative:true}))}</small></div></li>`).join('')||'<li>Brak zdarzeń.</li>'}</ol></section>`}
  ${ownRecords.length?`<section aria-label="Lista rezerwacji i zgłoszeń">${ownRecords.map(item=>{
    const approve=rdMayApprove(row,item),own=item.by===MY_NAME;
    const actions=[['approve','Potwierdź',approve&&item.status==='pending'],['edit','Zmień termin',own&&['pending','confirmed'].includes(item.status)],['cancel','Anuluj',(own||approve)&&['pending','confirmed'].includes(item.status)],['issue',rcType(row,duRecord(row.termId))==='consumable'?'Potwierdź pobranie':'Wydaj zasób',!row.space?.items&&approve&&item.status==='confirmed'],['return','Potwierdź zwrot',approve&&item.status==='issued']];
    return `<article class="rd-booking-entry"><b>${escHtml(rdLabels[item.status]||item.status||'Rezerwacja')}</b><p>${[item.from,item.to].filter(Boolean).map(date=>escHtml(rdWhen(date))).join(' – ')} · ${Number(item.quantity)||1} ${escHtml(row.unit||'szt.')}</p>${item.note?`<p>${escHtml(item.note)}</p>`:''}<div class="rd-actions">${actions.filter(([, ,show])=>show&&row.reservations?.includes(item)).map(([action,label])=>`<button class="inv-secondary" onclick="rdOperate('${escAttr(item.id)}','${action}')">${label}</button>`).join('')}<button class="inv-secondary" onclick="rdChat('${escAttr(item.id)}')">Prywatne ustalenia</button></div></article>`;
  }).join('')}</section>` :bookingsOnly?rdEmpty('calendar','Brak rezerwacji','Twoje rezerwacje i prośby pojawią się w tym miejscu.',rdBookable(row)?'Sprawdź dostępność':'Zapytaj o zasób',rdBookable(row)?(row.space?.items?"rdTab('reservations')":"rdTab('overview')"):"rdChat()"):''}`;
}
function rdSettings(){
  const row=rdRow();if(!row||!rdEditor(row))return;
  const teams=projectTeams.filter(team=>!team.draft&&teamAcceptedMembers(team).length).map(team=>[team.id,team.name]);
  appModal(`<h3>Ustawienia rezerwacji</h3><div class="rc-request"><label>Zatwierdzanie<select id="rd-policy">${duSelectOptions([['automatic','Automatyczne'],['owner','Przez właściciela'],['caretaker','Przez opiekuna'],['team','Przez wskazany zespół']],row.approval||'caretaker')}</select></label><label>Zespół zatwierdzający<select id="rd-approval-team">${duSelectOptions([['','Wybierz'],...teams],row.approvalTeamId)}</select></label><label>Przygotowanie lub transport (min)<input type="number" min="0" id="rd-prep" value="${Number(row.preparationMinutes)||0}"></label><label>Ładowanie lub przygotowanie po zwrocie (min)<input type="number" min="0" id="rd-turn" value="${Number(row.turnaroundMinutes)||0}"></label><label class="rc-check"><input type="checkbox" id="rd-individual" ${row.allowIndividual!==false?'checked':''}> Zezwalaj na rezerwacje indywidualne</label><label>Stan<select id="rd-condition">${duSelectOptions([['available','Sprawny'],['maintenance','Serwis'],['broken','Awaria']],['maintenance','broken'].includes(row.status)?row.status:'available')}</select></label><button class="inv-primary" onclick="rdSaveSettings()">Zapisz ustawienia</button></div>`);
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
function rdAvailability(row){
  const state=rdState(row),end=rdDayAdd(state.week,6);
  return `<section class="rd-calendar-panel" aria-label="Kalendarz dostępności"><header class="rd-calendar-toolbar"><button onclick="rdNavigate(0)">Dzisiaj</button><button aria-label="Poprzedni okres" onclick="rdNavigate(-1)">‹</button><button aria-label="Następny okres" onclick="rdNavigate(1)">›</button><h2>${state.mode==='month'?rdFormat((state.calendarMonth||state.day.slice(0,7))+'-01',{month:'long',year:'numeric'}):rdFormat(state.week)+' – '+rdFormat(end,{day:'numeric',month:'long',year:'numeric'})}</h2><div class="rc-mode"><button aria-pressed="${state.mode==='week'}" onclick="rdChange('mode','week',true)">Tydzień</button><button aria-pressed="${state.mode==='month'}" onclick="rdChange('mode','month',true)">Miesiąc</button></div></header>
  ${state.mode==='month'?reSmallCalendar(row,false,state,state.calendarMonth||state.week.slice(0,7)):rdWeekGrid(row,state)}
  <ul class="rd-legend">${[['free','Wolne'],['confirmed','Potwierdzone'],['pending','Oczekujące'],['unavailable','Poza dostępnością'],['maintenance','Awaria lub serwis'],['selected','Twój wybór']].map(([key,label])=>`<li class="${key}">${label}</li>`).join('')}</ul></section>`;
}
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
  if(catalogResourceDetailId===id)rdTab(row.space?.items?'reservations':'overview');
};
