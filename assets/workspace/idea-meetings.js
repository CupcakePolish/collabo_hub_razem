const imViews=new Map();
const imTabs={agenda:'Agenda',protocol:'Protokół',materials:'Materiały'};
const imIcons={
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  addCalendar:'<rect x="3" y="5" width="16" height="16" rx="2"/><path d="M7 3v4m8-4v4M3 10h16m1 4v8m-4-4h8"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  video:'<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 9 6-4v14l-6-4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  filter:'<path d="M3 5h18M3 12h18M3 19h18M8 3v4m8 3v4m-9 3v4"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  chat:'<path d="M21 11a9 8 0 0 1-9 8H8l-5 3 1-6a9 8 0 1 1 17-5Z"/>',
  dots:'<path d="M4 12h.01M12 12h.01M20 12h.01" stroke-width="3"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  file:'<path d="M5 3h9l5 5v13H5Z M14 3v6h5 M8 13h8m-8 4h8"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  gavel:'<path d="m13 3 8 8-3 3-8-8Zm-1 6-8 8m5-4 3 3M3 21h12"/>',
  arrow:'<path d="M6 18 18 6M8 6h10v10"/>'
};
function imIcon(key){
  if(key==='google')return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="3" fill="#4285f4"/><path fill="#fbbc04" d="M18 6h4v11h-4z"/><path fill="#34a853" d="M6 18h12v4H6z"/><path fill="#ea4335" d="M18 18h4l-4 4z"/><rect x="6" y="6" width="12" height="12" fill="#fff"/><text x="12" y="15" text-anchor="middle" fill="#1860cf" font-size="8" font-weight="700">31</text></svg>';
  if(key==='outlook')return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="14" height="18" rx="2" fill="#0078d4"/><path fill="#50b9eb" d="M10 12l6 4 6-4v9H10z"/><rect x="2" y="7" width="12" height="12" rx="2" fill="#005a9e"/><circle cx="8" cy="13" r="2.8" fill="none" stroke="#fff" stroke-width="1.5"/></svg>';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${imIcons[key]||''}</svg>`;
}
const imArgs=(...values)=>values.map(value=>escAttr(JSON.stringify(value))).join(',');
function imState(id){
  if(!imViews.has(id))imViews.set(id,{selected:'',tab:'agenda',mode:'list',query:'',filter:'all',month:''});
  return imViews.get(id);
}
function imRecords(value){
  return Array.isArray(value)?value.filter(row=>row&&typeof row==='object'):[];
}
function imAgendaPoints(meeting){
  return imRecords(meeting.agendaItems);
}
function imLookup(id,key){
  const idea=ideas.find(row=>row.id===id);
  return {idea,meeting:imRecords(idea?.meetings).find(row=>String(row.id)===String(key))};
}
function imRows(idea,state){
  const query=state.query.trim().toLocaleLowerCase('pl');
  return imRecords(idea.meetings).filter(row=>{
    const ended=projectMeetingEnded(row);
    return (state.filter==='all'||(state.filter==='past'?ended:!ended))&&(!query||[row.title,row.description,row.location].join(' ').toLocaleLowerCase('pl').includes(query));
  }).sort((a,b)=>new Date(a.date)-new Date(b.date));
}
function imOptions(label,icon,body,extra=''){
  return `<details class="im-menu ${extra}" onkeydown="if(event.key==='Escape'){this.open=false;this.querySelector('summary').focus()}"><summary aria-label="${escAttr(label)}">${imIcon(icon)}${extra==='im-round'?'':escHtml(label)}${extra==='im-export'?imIcon('chevron'):''}</summary><div>${body}</div></details>`;
}
function imButton(icon,label,action){
  return `<button type="button" onclick="${action}">${imIcon(icon)}${label}</button>`;
}
function imRow(idea,meeting,state){
  const ended=projectMeetingEnded(meeting),date=new Date(meeting.date),valid=Number.isFinite(date.getTime());
  const parts=projectMeetingDateParts(meeting),protocol=ended&&(meeting.report||meeting.notes||meeting.protocol?.published);
  const tone=ended?'mint':meeting.link?'violet':'blue';
  return `<button type="button" class="im-row ${state.selected===meeting.id?'on':''}" aria-pressed="${state.selected===meeting.id}" onclick="imSelect(${imArgs(idea.id,meeting.id)})">
    <span class="im-date ${tone}"><b>${escHtml(parts.day)}</b><small>${escHtml(parts.month)}</small></span>
    <span class="im-row-copy"><strong>${escHtml(meeting.title||'Spotkanie')}</strong><small>${valid?escHtml(date.toLocaleDateString('pl-PL',{weekday:'long'})+' · '+parts.time):''}</small></span>
    <span class="im-row-type ${protocol?'protocol':''}">${protocol?imIcon('file')+'Protokół':imIcon(meeting.link?'video':'pin')}</span></button>`;
}
function imCalendar(id,state,rows){
  const start=new Date((state.month||workspaceDateKey(new Date()).slice(0,7))+'-01T12:00Z');
  const first=(start.getUTCDay()+6)%7,days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  const dayKey=start.toISOString().slice(0,7);
  return `<div class="im-calendar"><header>${imButton('chevron','',`imMoveMonth(${id},-1)`).replace('<button','<button aria-label="Poprzedni miesiąc"')}<b>${escHtml(start.toLocaleDateString('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'}))}</b>${imButton('chevron','',`imMoveMonth(${id},1)`).replace('<button','<button aria-label="Następny miesiąc"')}</header>
    <div class="im-calendar-grid">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(first)}${Array.from({length:days},(_,index)=>{
      const day=dayKey+'-'+String(index+1).padStart(2,'0'),events=rows.filter(row=>workspaceDateKey(row.date)===day);
      return `<div class="im-calendar-day"><b>${index+1}</b>${events.map(row=>`<button type="button" onclick="imSelect(${imArgs(id,row.id)})" aria-pressed="${state.selected===row.id}">${escHtml(row.title||'Spotkanie')}</button>`).join('')}</div>`;
    }).join('')}</div></div>`;
}
function imMoveMonth(id,offset){
  const state=imState(id),date=new Date((state.month||workspaceDateKey(new Date()).slice(0,7))+'-01T12:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);state.month=date.toISOString().slice(0,7);imRefresh(id);
}
function imPeople(meeting,ended){
  const people=ended?meetingConfirmedAttendanceNames(meeting):meetingConfirmedParticipants(meeting);
  return `<div class="im-people">${people.length?`<span class="im-avatars">${people.slice(0,3).map(name=>`<span title="${escAttr(name)}">${memberAvatarContent(name)}</span>`).join('')}${people.length>3?`<b>+${people.length-3}</b>`:''}</span>`:''}<span>${people.length} ${ended?'obecnych':'potwierdzeń'}</span></div>`;
}
function imFiles(idea,meeting,keys=['agenda','report']){
  const files=keys.flatMap(key=>meeting[key]?.name?[[key,meeting[key]]]:[]);
  if(keys.length===2&&Array.isArray(meeting.materials)){
    meeting.materials.forEach((file,index)=>{if(file&&typeof file==='object')files.push([index,file]);});
  }
  return files.map(([key,file])=>`<button class="im-file" type="button" onclick="imDownload(${imArgs(idea.id,meeting.id,key)})">${imIcon('file')}${escHtml(file.name||file.title||'Materiał')}</button>`).join('');
}
function imDownload(id,key,fileKey){
  const {meeting}=imLookup(id,key);
  const file=meeting&&(typeof fileKey==='number'?meeting.materials?.[fileKey]:meeting[fileKey]);
  if(!/^data:[^,]*;base64,/i.test(file?.data||''))return toast('Brak zapisanej zawartości pliku.','warn');
  const link=document.createElement('a');link.href=file.data;link.download=file.name||'materiał';link.click();
}
function imTimeline(idea,meeting,protocol){
  let start=new Date(meeting.date).getTime();
  const points=imAgendaPoints(meeting);
  return `<ol class="im-timeline">${points.map((point,index)=>{
    const time=point.time||(Number.isFinite(start)?new Date(start).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'}):'');
    start+=Math.max(0,Number(point.minutes)||0)*60000;
    const doc=(idea.docs||[]).find(row=>String(row.did)===String(point.documentId));
    const decision=protocol&&(idea.votes||[]).find(row=>String(row.id)===String(point.voteId));
    const tasks=protocol?(idea.tasks||[]).filter(row=>(Array.isArray(point.taskIds)?point.taskIds:[point.taskIds]).some(id=>id!=null&&String(id)===String(row.id))):[];
    const notes=protocol?point.notes:point.description;
    return `<li><time>${escHtml(time)}</time><span class="im-point-number">${index+1}</span><div><h4>${escHtml(point.title||'Punkt spotkania')}</h4>
      ${!protocol&&point.minutes?`<span class="im-muted"> · ${Number(point.minutes)} min</span>`:''}
      ${notes?`<p>${escHtml(notes)}</p>`:''}
      ${doc?`<button class="im-file" onclick="openDoc(${imArgs(idea.id,doc.did)})">${imIcon('file')}${escHtml(doc.title)}</button>`:''}
      ${decision?`<button class="im-vote" onclick="openVote(${imArgs(idea.id,decision.id)})">${imIcon('gavel')} ${escHtml(decision.prop||decision.title)} <span>${decision.open?'Do głosowania':'Zobacz decyzję'}</span></button>`:''}
      ${tasks.map(task=>`<button class="im-linked-task" onclick="switchIdeaTab(${idea.id},'zadania');taskWorkspaceSelect(${imArgs(idea.id,task.id)})">${imIcon('check')}<b>${escHtml(task.tytul||task.title)}</b><span>${escHtml(task.assignedTo||'')}</span><span>${escHtml(workspaceDeadline(task.deadline||task.termin)?.exact||'')}</span></button>`).join('')}</div></li>`;
  }).join('')}</ol>`;
}
function imActions(idea,meeting,ended){
  const args=imArgs(idea.id,meeting.id),canEdit=isActiveProjectMember(idea);
  const menu=imOptions('Akcje spotkania','dots',
    imButton('file','Szczegóły i ustawienia',`openProjectMeetingBeforeSummary(${args})`)+
    (ended&&canEdit?imButton('check','Potwierdź obecność',`openProjectMeetingAttendance(${args})`):'')+
    (canEdit?imButton('pin','Przypnij do pomysłu',`openProjectMeetingPin(${args})`):''),'im-round');
  return `<div class="im-actions"><button title="Rozmowa o spotkaniu" aria-label="Rozmowa o spotkaniu" class="im-round-button" onclick="imChat(${args})">${imIcon('chat')}</button>${menu}</div>`;
}
function imDetail(idea,meeting,state){
  if(!meeting)return '<p class="im-empty">Brak spotkań do wyświetlenia.</p>';
  const ended=projectMeetingEnded(meeting),date=new Date(meeting.date),valid=Number.isFinite(date.getTime());
  const args=imArgs(idea.id,meeting.id),canEdit=isActiveProjectMember(idea)&&projectLifecycleStatus(idea)==='in_progress';
  const link=/^https?:\/\//i.test(meeting.link||'')?meeting.link:'';
  const count=meetingMaterialList(meeting).length, protocol=state.tab==='protocol';
  const mins=valid?(new Date(meeting.endDate||date.getTime()+3600000)-date)/60000:0;
  const exportMenu=valid&&!meeting.cancelled?imOptions('Dodaj do kalendarza','addCalendar',
      imButton('google','Kalendarz Google',`imExport(${args},'google')`)+imButton('outlook','Outlook',`imExport(${args},'outlook')`)+imButton('download','Pobierz plik .ics',`imExport(${args},'ics')`),'im-export'):'';
  return `<article class="im-detail"><header class="im-heading"><h3>${escHtml(meeting.title||'Spotkanie')}</h3>${imActions(idea,meeting,ended)}</header>
    <div class="im-meta">${valid?`<span>${imIcon('calendar')}${escHtml(date.toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</span><span>${imIcon('clock')}${escHtml(projectMeetingTimeRange(meeting))}</span>`:''}
    ${link?`<a href="${escAttr(link)}" target="_blank" rel="noopener noreferrer">${imIcon('video')} Online</a>`:meeting.location?`<span>${imIcon('pin')}${escHtml(meeting.location)}</span>`:''}</div>
    <div class="im-attendance">${imPeople(meeting,ended)}
      ${ended?`${meeting.protocol?.author?`<span>Protokół: ${escHtml(meeting.protocol.author)}</span>`:''}${meeting.protocol?.published?`<span class="im-published">${imIcon('check')} Opublikowano</span>`:''}`:`<div class="im-attendance-actions">${exportMenu}
      ${canEdit&&!meeting.cancelled?`<button class="im-primary" onclick="imRSVP(${args})">${imIcon('check')}${meeting.rsvp?.[MY_NAME]==='yes'?'Udział potwierdzony':'Wezmę udział'}</button>`:''}</div>`}</div>
    <nav class="im-tabs" aria-label="Szczegóły spotkania">${Object.entries(imTabs).map(([key,label])=>`<button type="button" aria-pressed="${state.tab===key}" onclick="imSet(${imArgs(idea.id,'tab',key)})">${label}${key==='materials'&&count?` <small>${count}</small>`:''}</button>`).join('')}</nav>
    <div class="im-content">${state.tab==='materials'?`<div class="im-files">${imFiles(idea,meeting)||'<p class="im-muted">Brak materiałów.</p>'}</div>${canEdit?projectMeetingAssetCard(idea.id,meeting,'agenda',true)+projectMeetingAssetCard(idea.id,meeting,'report',true):''}`:
      `${!protocol?`<h4 class="im-plan-title">Plan spotkania ${mins>0?`<span>${imIcon('clock')} ${Math.round(mins)} min</span>`:''}</h4>${meeting.description?`<p class="im-muted">${escHtml(meeting.description)}</p>`:''}`:
      (meeting.protocol?.text||meeting.notes)?`<p class="im-notes">${escHtml(meeting.protocol?.text||meeting.notes)}</p>`:''}
      ${imTimeline(idea,meeting,protocol)}${protocol&&!meeting.protocol?.text&&!meeting.notes&&!meeting.report&&!imAgendaPoints(meeting).some(point=>point.notes||point.voteId||point.taskIds?.length)?'<p class="im-muted">Protokół nie został jeszcze uzupełniony.</p>':''}${imFiles(idea,meeting,protocol?['report']:['agenda'])}
      ${protocol?(canEdit&&ended?`<button class="im-secondary" onclick="imProtocol(${args})">${imIcon('file')} ${meeting.protocol?.published?'Edytuj protokół':'Uzupełnij protokół'}</button>`:''):(canEdit&&!ended&&!meeting.cancelled?`<button class="im-secondary" onclick="imPropose(${args})">${imIcon('plus')} Zaproponuj punkt</button>`:'')}`}</div></article>`;
}
function renderIdeaMeetings(idea,id){
  const state=imState(id),rows=imRows(idea,state),future=rows.filter(row=>!projectMeetingEnded(row)),past=rows.filter(projectMeetingEnded).reverse();
  const selected=rows.find(row=>row.id===state.selected)||future[0]||past[0];
  if(selected?.id!==state.selected){state.selected=selected?.id||'';state.tab=selected&&projectMeetingEnded(selected)?'protocol':'agenda';}
  const create=isActiveProjectMember(idea)&&projectLifecycleStatus(idea)==='in_progress';
  return `<section class="im-workspace" data-im-idea="${id}"><header class="im-toolbar"><h2>Spotkania</h2>
    <nav class="im-modes" aria-label="Widok spotkań">${[['list','Lista','list'],['calendar','Kalendarz','calendar']].map(([key,label,icon])=>`<button type="button" aria-pressed="${state.mode===key}" onclick="imSet(${imArgs(id,'mode',key)})">${imIcon(icon)}${label}</button>`).join('')}</nav>
    <label class="im-search">${imIcon('search')}<input type="search" aria-label="Szukaj spotkań" placeholder="Szukaj spotkań" value="${escAttr(state.query)}" oninput="imSearch(${id},this)"></label>
    ${imOptions('Filtry','filter',[['all','Wszystkie'],['future','Nadchodzące'],['past','Minione']].map(([key,label])=>`<button type="button" aria-pressed="${state.filter===key}" onclick="imSet(${imArgs(id,'filter',key)})">${label}</button>`).join(''))}
    ${create?ideaAddButton('Dodaj spotkanie',`openScheduleProjectMeeting(${id})`):''}</header>
    <div class="im-layout"><aside class="im-list" aria-label="Spotkania">${state.mode==='calendar'?imCalendar(id,state,rows):
      [['Nadchodzące',future],['Minione',past]].map(([label,group])=>`<section><h3>${label}</h3>${group.map(row=>imRow(idea,row,state)).join('')||'<p class="im-muted">Brak spotkań.</p>'}</section>`).join('')}</aside>
      <div class="im-panel">${imDetail(idea,selected,state)}</div></div></section>`;
}
function imRefresh(id){
  const root=document.querySelector(`[data-im-idea="${id}"]`),idea=ideas.find(row=>row.id===id);
  if(!root||!idea)return;
  const list=root.querySelector('.im-list').scrollTop,panel=root.querySelector('.im-panel').scrollTop;
  root.outerHTML=renderIdeaMeetings(idea,id);
  const next=document.querySelector(`[data-im-idea="${id}"]`);
  next.querySelector('.im-list').scrollTop=list;next.querySelector('.im-panel').scrollTop=panel;
}
function imSet(id,key,value){
  imState(id)[key]=value;imRefresh(id);
}
function imSearch(id,input){
  const position=input.selectionStart;
  imSet(id,'query',input.value);
  const replacement=document.querySelector(`[data-im-idea="${id}"] input`);
  replacement?.focus({preventScroll:true});
  if(position!=null)replacement?.setSelectionRange(position,position);
}
function imSelect(id,key){
  const {meeting}=imLookup(id,key);if(!meeting)return;
  const state=imState(id);state.selected=key;state.tab=projectMeetingEnded(meeting)?'protocol':'agenda';imRefresh(id);
  const panel=document.querySelector(`[data-im-idea="${id}"] .im-panel`);
  if(panel){panel.scrollTop=0;if(matchMedia('(max-width:760px)').matches)panel.scrollIntoView({block:'start'});}
}
function imChat(id,key){
  const {idea,meeting}=imLookup(id,key);
  if(!meeting)return;
  const threadId='meeting:'+key;
  const threads=ensureIdeaDiscussionThreads(idea);
  if(!threads.some(thread=>thread.id===threadId)){
    if(!isActiveProjectMember(idea)||!requireProjectWorkOpen(idea))return;
    threads.unshift({id:threadId,kind:'general',title:meeting.title||'Rozmowa o spotkaniu',symbol:'S',date:TODAY,posts:[]});
    queuePersistence();
  }
  openIdeaWorkspaceChat(id,threadId);
}
function imRSVP(id,key){
  const {idea,meeting}=imLookup(id,key);
  if(!meeting||meeting.cancelled||projectMeetingEnded(meeting)||!isActiveProjectMember(idea)||!requireProjectWorkOpen(idea))return;
  const rsvp=meeting.rsvp||={};rsvp[MY_NAME]=rsvp[MY_NAME]==='yes'?'no':'yes';
  queuePersistence();imRefresh(id);
}
function imExport(id,key,provider){
  const {meeting}=imLookup(id,key);
  if(!meeting||meeting.cancelled)return;
  const start=new Date(meeting.date),end=new Date(meeting.endDate||start.getTime()+3600000);
  if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime()))return;
  const title=meeting.title||'Spotkanie',place=meeting.location||meeting.link||'',text=meeting.description||'';
  const compact=date=>date.toISOString().replace(/[-:]|\.\d{3}/g,'');
  if(provider==='google'||provider==='outlook'){
    const google=provider==='google',query=new URLSearchParams(google?
      {action:'TEMPLATE',text:title,dates:compact(start)+'/'+compact(end),details:text,location:place}:
      {path:'/calendar/action/compose',rru:'addevent',subject:title,startdt:start.toISOString(),enddt:end.toISOString(),body:text,location:place});
    window.open((google?'https://calendar.google.com/calendar/render':'https://outlook.live.com/calendar/0/deeplink/compose')+'?'+query,'_blank','noopener,noreferrer');
  }else if(provider==='ics'){
    const encode=value=>String(value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
    const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CollaboHub//Spotkania//PL','BEGIN:VEVENT','UID:'+encode(id+'-'+key)+'@collabohub','DTSTAMP:'+compact(new Date()),'DTSTART:'+compact(start),'DTEND:'+compact(end),'SUMMARY:'+encode(title),'DESCRIPTION:'+encode(text),'LOCATION:'+encode(place),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download='spotkanie.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  document.querySelector('.im-export[open]')?.removeAttribute('open');
}
function imPropose(id,key){
  const {idea,meeting}=imLookup(id,key);
  if(!meeting||!isActiveProjectMember(idea)||projectMeetingEnded(meeting))return;
  appModal(`<h3>Zaproponuj punkt agendy</h3><form class="im-editor" onsubmit="event.preventDefault();imSavePoint(${imArgs(id,key)},this)"><label>Nazwa<input name="title" maxlength="160" required></label><label>Czas w minutach<input name="minutes" type="number" min="1" max="480"></label><label>Opis<textarea name="description" rows="3"></textarea></label>
  ${idea.docs?.length?`<fieldset><legend>Dokument (opcjonalnie)</legend><label><input type="radio" name="documentId" value="" checked> Bez dokumentu</label>${idea.docs.map(doc=>`<label><input type="radio" name="documentId" value="${escAttr(doc.did)}"> ${escHtml(doc.title)}</label>`).join('')}</fieldset>`:''}
  <button class="im-primary">Dodaj do agendy</button></form>`);
}
function imSavePoint(id,key,form){
  const {idea,meeting}=imLookup(id,key),title=form.elements.title.value.trim();
  if(!meeting||!title||!isActiveProjectMember(idea)||projectMeetingEnded(meeting)||!requireProjectWorkOpen(idea))return;
  const documentId=form.elements.documentId?.value;
  (meeting.agendaItems||=[]).push({id:crypto.randomUUID(),title,minutes:Number(form.elements.minutes.value)||null,description:form.elements.description.value.trim(),documentId:idea.docs?.find(doc=>String(doc.did)===documentId)?.did,by:MY_NAME});
  queuePersistence();closeAppModal();imRefresh(id);
}
function imProtocol(id,key){
  const {idea,meeting}=imLookup(id,key);
  if(!meeting||!isActiveProjectMember(idea)||!projectMeetingEnded(meeting))return;
  const fields=imAgendaPoints(meeting).map((point,index)=>`<label>${escHtml(point.title)}<textarea name="point-${index}" rows="2">${escHtml(point.notes||'')}</textarea></label>`).join('');
  appModal(`<h3>Protokół spotkania</h3><form class="im-editor" onsubmit="event.preventDefault();imSaveProtocol(${imArgs(id,key)},this)"><label>Podsumowanie<textarea name="text" rows="4">${escHtml(meeting.protocol?.text||meeting.notes||'')}</textarea></label>${fields}<button class="im-primary">Opublikuj protokół</button></form>`);
}
function imSaveProtocol(id,key,form){
  const {idea,meeting}=imLookup(id,key);
  if(!meeting||!isActiveProjectMember(idea)||!projectMeetingEnded(meeting)||!requireProjectWorkOpen(idea))return;
  const text=form.elements.text.value.trim(),points=imAgendaPoints(meeting);
  const notes=points.map((point,index)=>form.elements['point-'+index]?.value.trim()||'');
  if(!text&&!notes.some(Boolean))return toast('Uzupełnij podsumowanie lub ustalenia.','warn');
  points.forEach((point,index)=>{point.notes=notes[index];});
  meeting.protocol={...meeting.protocol,text,author:MY_NAME,published:true,publishedAt:new Date().toISOString()};
  queuePersistence();closeAppModal();imRefresh(id);
}
renderProjectMeetingsTab=renderIdeaMeetings;
const imOpenMeetingBefore=openProjectMeeting;
openProjectMeeting=function(id,key){
  if(document.querySelector(`[data-im-idea="${Number(id)}"]`)){
    closeAppModal();imSelect(Number(id),key);
  }else imOpenMeetingBefore(id,key);
};
const imOpenMeetingPageBefore=openMeetingPage;
openMeetingPage=function(scope,id,key){
  if(scope!=='idea')return imOpenMeetingPageBefore(scope,id,key);
  id=Number(id);const {meeting}=imLookup(id,key);if(!meeting)return;
  closeAppModal();Object.assign(imState(id),{selected:meeting.id,query:'',filter:'all',tab:projectMeetingEnded(meeting)?'protocol':'agenda'});
  switchIdeaTab(id,'spotkania');
};
