const imViews=new Map();
const imTabs={agenda:'Agenda',protocol:'Protokół',materials:'Materiały'};
const imIcons={
  poll:'<rect x="3" y="13" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>',
  crown:'<path d="M3 6l5 4 4-7 4 7 5-4-2 12H5zM6 21h12"/>',
  play:'<path d="M6 4v16l13-8z"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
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
  if(!imViews.has(id))imViews.set(id,{selected:'',tab:'agenda',mode:'list',query:'',format:'all',filter:'all',month:''});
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
    const format=row.link?'online':'onsite';
    return (!state.format||state.format==='all'||state.format===format)&&(!query||[row.title,row.description,row.location].join(' ').toLocaleLowerCase('pl').includes(query));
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
  const idea=ideas.find(item=>String(item.id)===String(id));
  const dates=(idea?.tasks||[]).flatMap(task=>(task.workElements||[]).filter(row=>row.type==='deadline').map(row=>({task,row})));
  const start=new Date((state.month||workspaceDateKey(new Date()).slice(0,7))+'-01T12:00Z');
  const first=(start.getUTCDay()+6)%7,days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  const dayKey=start.toISOString().slice(0,7);
  return `<div class="im-calendar"><header>${imButton('chevron','',`imMoveMonth(${id},-1)`).replace('<button','<button aria-label="Poprzedni miesiąc"')}<b>${escHtml(start.toLocaleDateString('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'}))}</b>${imButton('chevron','',`imMoveMonth(${id},1)`).replace('<button','<button aria-label="Następny miesiąc"')}</header>
    <div class="im-calendar-grid">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(first)}${Array.from({length:days},(_,index)=>{
      const day=dayKey+'-'+String(index+1).padStart(2,'0'),events=rows.filter(row=>workspaceDateKey(row.date)===day);
      return `<div class="im-calendar-day"><b>${index+1}</b>${dates.filter(({row})=>row.day===day).map(({task,row})=>
        `<button type="button" onclick="delete taskWorkspaceState(${imArgs(id)}).canvas;location.hash='#idea/${encodeURIComponent(id)}/zadania?task=${encodeURIComponent(task.id)}'">Termin · ${escHtml([row.time,row.name,twTitle(task)].filter(Boolean).join(' · '))}</button>`).join('')}${events.map(row=>`<button type="button" onclick="imSelect(${imArgs(id,row.id)})" aria-pressed="${state.selected===row.id}">${escHtml(row.title||'Spotkanie')}</button>`).join('')}</div>`;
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
      ${protocol?imRecord(point):''}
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
  const live=imLive(meeting);
  const exportMenu=valid&&!meeting.cancelled?imOptions('Dodaj do kalendarza','addCalendar',
      imButton('google','Kalendarz Google',`imExport(${args},'google')`)+imButton('outlook','Outlook',`imExport(${args},'outlook')`)+imButton('download','Pobierz plik .ics',`imExport(${args},'ics')`),'im-export'):'';
  return `<article class="im-detail"><header class="im-heading"><h3>${escHtml(meeting.title||'Spotkanie')}</h3>${imActions(idea,meeting,ended)}</header>
    <div class="im-meta">${valid?`<span>${imIcon('calendar')}${escHtml(date.toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))}</span><span>${imIcon('clock')}${escHtml(projectMeetingTimeRange(meeting))}</span>`:''}
    ${link?`<a href="${escAttr(link)}" target="_blank" rel="noopener noreferrer">${imIcon('video')} Online</a>`:meeting.location?`<span>${imIcon('pin')}${escHtml(meeting.location)}</span>`:''}</div>
    <div class="im-attendance">${live?imLiveStatus(idea,meeting):imPeople(meeting,ended)}
      ${ended?`${meeting.protocol?.author?`<span>Protokół: ${escHtml(meeting.protocol.author)}</span>`:''}${meeting.protocol?.published?`<span class="im-published">${imIcon('check')} Opublikowano</span>`:''}`:`<div class="im-attendance-actions">${exportMenu}
      ${canEdit&&!meeting.cancelled?imSessionActions(idea,meeting):''}</div>`}</div>
    <nav class="im-tabs" aria-label="Szczegóły spotkania">${Object.entries(imTabs).map(([key,label])=>`<button type="button" aria-pressed="${state.tab===key}" onclick="imSet(${imArgs(idea.id,'tab',key)})">${label}${key==='materials'&&count?` <small>${count}</small>`:''}</button>`).join('')}</nav>
    <div class="im-content">${state.tab==='materials'?`<div class="im-files">${imFiles(idea,meeting)||'<p class="im-muted">Brak materiałów.</p>'}</div>${canEdit?projectMeetingAssetCard(idea.id,meeting,'agenda',true)+projectMeetingAssetCard(idea.id,meeting,'report',true):''}`:
      !protocol?imPlan(idea,meeting,state,canEdit&&!ended&&!meeting.cancelled):
      `${meeting.protocol?.text||meeting.notes?`<p class="im-notes">${escHtml(meeting.protocol?.text||meeting.notes)}</p>`:''}
      ${imTimeline(idea,meeting,true)}${!meeting.protocol?.text&&!meeting.notes&&!meeting.report&&!imAgendaPoints(meeting).some(point=>point.notes||point.entries?.length||point.poll||point.voteId||point.taskIds?.length)?'<p class="im-muted">Protokół nie został jeszcze uzupełniony.</p>':''}${imFiles(idea,meeting,['report'])}
      ${canEdit&&ended?`<button class="im-secondary" onclick="imProtocol(${args})">${imIcon('file')} ${meeting.protocol?.published?'Edytuj protokół':'Uzupełnij protokół'}</button>`:''}` }</div></article>`;
}
function renderIdeaMeetings(idea,id){
  const state=imState(id),matches=imRows(idea,state);
  const ended=matches.filter(projectMeetingEnded);
  const scopes=[['all','Wszystkie',matches.length],['future','Nadchodzące',matches.length-ended.length],['past','Minione',ended.length]];
  const rows=state.filter==='past'?ended:state.filter==='future'?matches.filter(row=>!projectMeetingEnded(row)):matches;
  const running=rows.filter(imLive),future=rows.filter(row=>!imLive(row)&&!projectMeetingEnded(row)),past=rows.filter(projectMeetingEnded).reverse();
  const selected=rows.find(row=>row.id===state.selected)||running[0]||future[0]||past[0];
  if(selected?.id!==state.selected){state.selected=selected?.id||'';state.tab=selected&&projectMeetingEnded(selected)?'protocol':'agenda';}
  const showPlan=imLive(selected)&&state.mode==='list'&&state.browse!==selected.id&&!state.query;
  const create=isActiveProjectMember(idea)&&projectLifecycleStatus(idea)==='in_progress';
  return `<section class="im-workspace" data-im-idea="${id}"><div class="im-layout"><div class="im-browser"><header class="im-toolbar"><h2>Spotkania</h2>
    <nav class="im-modes" aria-label="Widok spotkań">${[['list','Lista','list'],['calendar','Kalendarz','calendar']].map(([key,label,icon])=>`<button type="button" ${ideaTeamHint(label)} aria-pressed="${state.mode===key}" onclick="imSet(${imArgs(id,'mode',key)})">${imIcon(icon)}</button>`).join('')}</nav>
    ${create?ideaAddButton('Dodaj spotkanie',`openScheduleProjectMeeting(${id})`):''}</header>
    <nav class="im-scope" aria-label="Termin spotkań">${scopes.map(([key,label,count])=>`<button type="button" aria-pressed="${state.filter===key}" onclick="imSet(${imArgs(id,'filter',key)})">${label}<small>${count}</small></button>`).join('')}</nav>
    <div class="im-tools">
      <label class="im-search global-search-form">${imIcon('search')}<input class="global-search-input" type="search" aria-label="Szukaj spotkań" placeholder="Szukaj spotkań" value="${escAttr(state.query)}" oninput="imSearch(${id},this)"></label>
      <details class="im-menu" onkeydown="if(event.key==='Escape'){this.open=false;this.querySelector('summary').focus()}">
        <summary ${ideaTeamHint('Filtry spotkań')} class="${state.format && state.format!=='all'?'on':''}">${resourceReferenceControlIcon('filter')}</summary>
        <div>${[['all','Wszystkie formy'],['online','Online'],['onsite','Stacjonarne']].map(([key,label])=>`<button type="button" aria-pressed="${(state.format||'all')===key}" onclick="imSet(${imArgs(id,'format',key)})">${label}</button>`).join('')}</div>
      </details>
    </div>
    <aside class="im-list" aria-label="${showPlan?'Agenda':'Spotkania'}">${showPlan?imSidebar(idea,selected,state):state.mode==='calendar'?imCalendar(id,state,rows):
      [...(running.length?[['Trwające',running]]:[]),...(state.filter==='past'||(running.length&&!future.length)?[]:[['Nadchodzące',future]]),...(state.filter==='future'?[]:[['Minione',past]])].map(([label,group])=>`<section><h3>${label}</h3>${group.map(row=>imRow(idea,row,state)).join('')||'<p class="im-muted">Brak spotkań.</p>'}</section>`).join('')}</aside></div>
      <div class="im-panel">${imDetail(idea,selected,state)}</div></div></section>`;
}
function imRefresh(id){
  const root=document.querySelector(`[data-im-idea="${id}"]`),idea=ideas.find(row=>row.id===id);
  if(!root||!idea)return;
  const selection=root.querySelector('.im-ballot input:checked:enabled');
  const ballotId=selection?.form.dataset.poll;
  const list=root.querySelector('.im-list').scrollTop,panel=root.querySelector('.im-panel').scrollTop;
  root.outerHTML=renderIdeaMeetings(idea,id);
  const next=document.querySelector(`[data-im-idea="${id}"]`);
  const ballot=next.querySelector('.im-ballot');
  if(selection&&ballot?.dataset.poll===ballotId){
    const option=[...ballot.querySelectorAll('input:enabled')].find(input=>input.value===selection.value);
    if(option)option.checked=true;
  }
  next.querySelector('.im-list').scrollTop=list;next.querySelector('.im-panel').scrollTop=panel;
}
function imSet(id,key,value){
  hideBoardDateTooltip();
  imState(id)[key]=value;imRefresh(id);
  if(['filter','format','query','mode'].includes(key)){
    const root=document.querySelector(`[data-im-idea="${id}"]`);
    if(!root)return;
    root.querySelector('.im-list').scrollTop=0;
    const target={filter:'.im-scope',mode:'.im-modes'}[key];
    if(key!=='query')root.querySelector(target?target+' [aria-pressed=true]':'.im-tools summary')?.focus({preventScroll:true});
  }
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
  const state=imState(id);state.selected=key;state.browse=null;state.peek=null;state.tab=projectMeetingEnded(meeting)?'protocol':'agenda';imRefresh(id);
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
  closeAppModal();Object.assign(imState(id),{selected:meeting.id,query:'',format:'all',filter:'all',tab:projectMeetingEnded(meeting)?'protocol':'agenda'});
  switchIdeaTab(id,'spotkania');
};

const imKinds={
  discussion:['Dyskusja','chat'],presentation:['Prezentacja','video'],poll:['Głosowanie','poll'],
  document:['Dokument','file'],decision:['Ustalenie','gavel'],break:['Przerwa','clock']
};
function imLive(m){return !!m?.liveSession?.startedAt&&!m.liveSession.endedAt&&!m.cancelled;}
function imHost(m){return imLive(m)&&m.liveSession.host===MY_NAME;}
function imWritable(idea,m){
  return m&&!m.cancelled&&!projectMeetingEnded(m)&&isActiveProjectMember(idea)&&projectLifecycleStatus(idea)==='in_progress';
}
function imOpenPoll(p){return !!p?.poll?.until&&!p.poll.closed&&p.poll.until>Date.now();}
function imClosePoll(p){if(p?.poll?.until)p.poll.closed=true;}
function imPointKey(p,i){return String(p.id??'legacy-'+i);}
function imPointIcon(p){return imIcon(imKinds[p.kind]?.[1]||'chat');}
function imKind(p){return imKinds[p.kind]?.[0]||'Dyskusja';}
function imStage(id,m){
  const state=imState(id);
  Object.assign(state,{selected:m.id,tab:'agenda',mode:'list',browse:null,query:'',peek:null,filter:'all'});
}
function imLiveStatus(idea,m){
  const s=m.liveSession;
  return `<span class="im-live">Na żywo</span><span class="im-role">${imIcon('crown')}${imHost(m)?'Prowadzisz spotkanie':'Prowadzi '+escHtml(s.host)}</span>
    <span class="im-role">${imIcon('file')}Protokół · ${escHtml(s.clerk)}</span>`;
}
function imSessionActions(idea,m){
  const args=imArgs(idea.id,m.id);
  if(!imLive(m))return `<button class="im-secondary" onclick="imRSVP(${args})">${imIcon('check')}${m.rsvp?.[MY_NAME]==='yes'?'Udział potwierdzony':'Wezmę udział'}</button>
    <button class="im-primary" onclick="imRoles(${args})">${imIcon('play')}Rozpocznij spotkanie</button>`;
  if(!imHost(m)&&isActiveProjectMember(idea,m.liveSession.host))return '';
  return `<button class="im-secondary" onclick="imRoles(${args})">${imIcon('crown')}Role</button>
    ${imHost(m)?`<button class="im-primary" onclick="imEnd(${args})">${imIcon('stop')}Zakończ spotkanie</button>`:''}`;
}
function imRoles(id,key){
  const {idea,meeting:m}=imLookup(id,key);
  if(!imWritable(idea,m))return;
  const live=imLive(m),s=m.liveSession;
  const options=name=>participantsOf(idea).map(person=>`<option value="${escAttr(person)}" ${person===name?'selected':''}>${escHtml(person)}</option>`).join('');
  appModal(`<h3>${live?'Role na spotkaniu':'Rozpocznij spotkanie'}</h3>
    <form class="im-editor im-session-form" onsubmit="event.preventDefault();imAct(${imArgs(id,key,live?'roles':'start')},'',this)">
    <label>Prowadzący<select name="host">${options(s?.host||MY_NAME)}</select></label>
    <label>Minutnik · osoba spisująca ustalenia<select name="clerk">${options(s?.clerk||MY_NAME)}</select></label>
    <p>Prowadzący prezentuje punkty i otwiera głosowania. Każdy uczestnik może dopisać uwagę do punktu.</p>
    <button class="im-primary">${live?'Zapisz role':'Rozpocznij spotkanie'}</button></form>`);
}
function imEnd(id,key){
  appModal(`<h3>Zakończyć spotkanie?</h3><p>Głosowania zostaną zamknięte. Notatki i wyniki pozostaną w protokole.</p>
    <div class="im-editor"><button class="im-secondary" onclick="closeAppModal()">Anuluj</button>
    <button class="im-primary" onclick="imAct(${imArgs(id,key,'end')})">Zakończ spotkanie</button></div>`);
}
function imPropose(id,key,kind='discussion'){
  const {idea,meeting:m}=imLookup(id,key);
  if(!imWritable(idea,m)||!Object.hasOwn(imKinds,kind))return;
  const poll=kind==='poll';
  appModal(`<h3>${imKinds[kind][0]}</h3><form class="im-editor im-session-form" onsubmit="event.preventDefault();imAct(${imArgs(id,key,'add',kind)},this)">
    <label>${poll?'Pytanie':'Nazwa punktu'}<input name="title" maxlength="160" required autofocus></label>
    <label>Czas w minutach<input name="minutes" type="number" min="1" max="480" value="${poll?5:10}" required></label>
    ${poll?'<label>Odpowiedzi · każda w osobnym wierszu<textarea name="options" required rows="3" maxlength="1200" placeholder="Tak&#10;Nie&#10;Wstrzymuję się"></textarea></label>':''}
    <label>Treść do prezentacji<textarea name="description" rows="4" maxlength="12000" placeholder="**Pogrubienie**, *kursywa*, - lista" oninput="this.form.querySelector('.im-copy').innerHTML=mdRender(this.value)"></textarea></label>
    <div class="im-copy"></div>
    ${idea.docs?.length||kind==='document'?`<label>Dokument<select name="documentId" ${kind==='document'?'required':''}><option value="">${idea.docs?.length?'Wybierz dokument':'Brak dokumentów w pomyśle'}</option>${(idea.docs||[]).map(doc=>`<option value="${escAttr(doc.did)}">${escHtml(doc.title)}</option>`).join('')}</select></label>`:''}
    <button class="im-primary">Dodaj do agendy</button></form>`);
}
// Synchronize only meeting fields, never another tab's profile or navigation.
function imMerge(m,other){
  if(!other?.agendaRevision||other.agendaRevision<=(m.agendaRevision||0))return false;
  m.agendaRevision=other.agendaRevision;
  m.agendaItems=other.agendaItems;
  m.liveSession=other.liveSession;
  return true;
}
function imSavedIdeas(raw){
  const envelope=JSON.parse(raw||'null');
  return (envelope?.encoding?decodePersistentEnvelope(envelope):envelope?.data)?.ideas||[];
}
window.addEventListener('storage',event=>{
  if(event.key!==COLLABOHUB_STORAGE_KEY||!event.newValue)return;
  let saved;
  try{saved=imSavedIdeas(event.newValue);}catch{return;}
  for(const idea of ideas){
    if(!idea.meetings?.length)continue;
    const rows=saved.find(item=>item.id===idea.id)?.meetings;
    if(!rows)continue;
    for(const m of imRecords(idea.meetings)){
      const wasLive=imLive(m),previousIndex=m.liveSession?.index;
      if(!imMerge(m,rows.find(row=>row?.id===m.id)))continue;
      const state=imViews.get(idea.id);
      if(state?.selected!==m.id)continue;
      if(wasLive&&!imLive(m))Object.assign(state,{tab:'protocol',filter:'all',peek:null});
      if(!wasLive&&imLive(m))imStage(idea.id,m);
      imRefresh(idea.id);
      if(previousIndex!==m.liveSession?.index&&state.tab==='agenda'&&state.peek==null)imReveal(idea.id);
    }
  }
});
function imReveal(id){
  const root=document.querySelector(`[data-im-idea="${id}"]`);
  if(!root)return;
  root.querySelector('.im-panel').scrollTop=0;
  root.querySelector('.im-jump.on')?.scrollIntoView({block:'nearest'});
}
function imAct(id,key,action,ref='',form=null){
  const actor=MY_NAME,values=form?new FormData(form):null;
  const commit=()=>{
    const {idea,meeting:m}=imLookup(id,key);
    if(!m||actor!==MY_NAME)return;
    try{
      const saved=imSavedIdeas(localStorage.getItem(COLLABOHUB_STORAGE_KEY));
      imMerge(m,saved.find(item=>item.id===id)?.meetings?.find(row=>row?.id===key));
    }catch{return toast('Nie można odczytać stanu spotkania.','warn');}
    if(!imWritable(idea,m)||!requireProjectWorkOpen(idea))return;
    const prev={agendaRevision:m.agendaRevision,agendaItems:m.agendaItems,liveSession:m.liveSession};
    const points=structuredClone(imAgendaPoints(m)),now=Date.now();
    let s=structuredClone(m.liveSession);
    const live=imLive(m),host=imHost(m),current=points[s?.index],point=points.find((p,i)=>imPointKey(p,i)===ref);
    if(action==='start'||action==='roles'){
      if((action==='start')===live||live&&!host&&isActiveProjectMember(idea,s.host))return;
      const leader=values.get('host'),clerk=values.get('clerk');
      if(!isActiveProjectMember(idea,leader)||!isActiveProjectMember(idea,clerk))return;
      if(!live)s={startedAt:now,index:0,since:now,completed:[]};
      Object.assign(s,{host:leader,clerk});
    }else if(action==='add'){
      if(!Object.hasOwn(imKinds,ref))return;
      const title=values.get('title').trim(),minutes=Number(values.get('minutes'));
      if(!title||!Number.isInteger(minutes)||minutes<1||minutes>480)return toast('Podaj nazwę i czas punktu.','warn');
      const documentId=idea.docs?.find(doc=>String(doc.did)===values.get('documentId'))?.did;
      if(ref==='document'&&documentId==null)return toast('Wybierz dokument.','warn');
      const row={id:crypto.randomUUID(),title,kind:ref,minutes,description:values.get('description').trim(),documentId,by:MY_NAME};
      if(ref==='poll'){
        const options=[...new Set(values.get('options').split('\n').map(v=>v.trim()).filter(Boolean))];
        if(options.length<2||options.length>10)return toast('Podaj od 2 do 10 różnych odpowiedzi.','warn');
        row.poll={options,votes:[]};
      }
      if(live&&!points.length)s.since=now;
      points.push(row);
    }else if(!live)return;
    else if(action==='note'){
      const text=values.get('note').trim();
      if(!point||!text)return;
      (point.entries||=[]).push({text,by:actor,at:now,official:s.clerk===actor});
    }else if(action==='vote'){
      const choice=Number(values.get('choice'));
      if(!point||point!==current||!imOpenPoll(point)||!values.has('choice')||!point.poll.options[choice]||point.poll.votes.some(v=>v.by===actor))return toast('Nie można już oddać głosu.','warn');
      point.poll.votes.push({by:actor,choice});
    }else if(!host)return;
    else if(action==='end'){
      imClosePoll(current);s.endedAt=now;
    }else if(action==='show'&&point&&point!==current){
      if(imOpenPoll(current))return toast('Najpierw zamknij głosowanie.','warn');
      imClosePoll(current);
      s.index=points.indexOf(point);s.since=now;
    }else if(action==='done'&&point&&point===current){
      if(imOpenPoll(point))return toast('Najpierw zamknij głosowanie.','warn');
      if(point.poll&&!point.poll.until)return toast('Otwórz głosowanie przed zakończeniem punktu.','warn');
      if(!s.completed.includes(ref))s.completed.push(ref);
      if(points[s.index+1]){s.index++;s.since=now;}
    }else if(action==='open'&&point&&point===current&&point.poll&&!point.poll.until){
      point.poll.until=now+point.minutes*60000;
    }else if(action==='close'&&point&&point===current&&imOpenPoll(point))imClosePoll(point);
    else return;
    Object.assign(m,{agendaItems:points,liveSession:s,agendaRevision:(m.agendaRevision||0)+1});
    if(!persistNow()){Object.assign(m,prev);return toast('Nie zapisano zmiany spotkania.','warn');}
    if(['roles','start','end','add','note'].includes(action))closeAppModal();
    if(['start','show','done'].includes(action))imStage(id,m);
    if(action==='end')Object.assign(imState(id),{tab:'protocol',filter:'all',peek:null});
    imRefresh(id);
    if(['start','show','done','end'].includes(action))imReveal(id);
  };
  return navigator.locks?navigator.locks.request('collabohub-meeting',commit):commit();
}
function imSidebar(idea,m,state){
  const id=idea.id,s=m.liveSession;
  return `<button class="im-back" onclick="imSet(${imArgs(id,'browse',m.id)})">‹ Wszystkie spotkania</button>
    <h3>Agenda</h3>${imAgendaPoints(m).map((p,i)=>{
      const ref=imPointKey(p,i),active=i===s.index;
      const click=imHost(m)&&!active?`imAct(${imArgs(id,m.id,'show',ref)})`:`imPeek(${imArgs(id,active?null:ref)})`;
      return `<button class="im-row im-jump ${active?'on':''}" ${active?'aria-current="step"':''} onclick="${click}">
        ${s.completed.includes(ref)?imIcon('check'):imPointIcon(p)}<span class="im-row-copy"><strong>${escHtml(p.title)}</strong><small>${[active?'Na żywo':'',p.minutes?Number(p.minutes)+' min':''].filter(Boolean).join(' · ')}</small></span></button>`;
    }).join('')||'<p class="im-muted">Dodaj pierwszy punkt.</p>'}`;
}
function imPeek(id,ref){
  Object.assign(imState(id),{peek:ref,tab:'agenda'});imRefresh(id);imReveal(id);
}
function imNote(id,key,ref){
  const {meeting:m}=imLookup(id,key);
  const point=imAgendaPoints(m).find((p,i)=>imPointKey(p,i)===ref);
  if(!point||!imLive(m))return;
  appModal(`<h3>${escHtml(point.title)}</h3><form class="im-editor im-session-form" onsubmit="event.preventDefault();imAct(${imArgs(id,key,'note',ref)},this)">
    <label>${m.liveSession.clerk===MY_NAME?'Ustalenie do protokołu':'Uwaga uczestnika'}<textarea rows="5" name="note" maxlength="4000" required autofocus></textarea></label>
    <button class="im-primary">Zapisz przy punkcie</button></form>`);
}
function imRecord(p){
  const poll=p.poll;
  const results=poll?.until&&!imOpenPoll(p)?`<div class="im-results"><b>Wyniki głosowania</b>${poll.options.map((option,i)=>`<div>${escHtml(option)}<strong>${poll.votes.filter(v=>v.choice===i).length}</strong></div>`).join('')}</div>`:'';
  return results+imRecords(p.entries).map(n=>`<div class="im-entry ${n.official?'official':''}"><small>${n.official?'Ustalenie · ':''}${escHtml(n.by)} · ${new Date(n.at).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'})}</small><div>${mdRender(n.text)}</div></div>`).join('');
}
function imClock(until){
  const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function imBallot(idea,m,p,ref,write){
  const poll=p.poll,open=imOpenPoll(p),mine=poll.votes.find(v=>v.by===MY_NAME);
  const args=imArgs(idea.id,m.id),canVote=open&&write&&!mine;
  if(poll.until&&!open)return '';
  return `<form class="im-ballot" data-poll="${escAttr(JSON.stringify([m.id,ref]))}" onsubmit="event.preventDefault();imAct(${args},'vote',${imArgs(ref)},this)">
    ${poll.options.map((option,i)=>`<label><input type="radio" name="choice" value="${i}" ${canVote?'required':'disabled'} ${mine?.choice===i?'checked':''}>${escHtml(option)}</label>`).join('')}
    <div class="im-flex"><small>${open?(mine?'Twój głos zapisano · ':'')+'Oddane głosy: '+poll.votes.length:'Głosowanie jeszcze się nie rozpoczęło.'}</small>
    ${canVote?'<button class="im-primary">Oddaj głos</button>':''}
    ${write&&imHost(m)?`<button type="button" class="${open?'im-secondary':'im-primary'}" onclick="imAct(${args},'${open?'close':'open'}',${imArgs(ref)})">${imIcon(open?'stop':'play')}${open?'Zamknij':'Otwórz'} głosowanie</button>`:''}</div></form>`;
}
function imPlan(idea,m,state,write){
  const id=idea.id,points=imAgendaPoints(m),s=m.liveSession,live=imLive(m),args=imArgs(id,m.id);
  const menu=write?imOptions('Dodaj punkt','plus',Object.entries(imKinds).map(([kind,[label,icon]])=>imButton(icon,label,`this.closest('details').open=false;imPropose(${args},'${kind}')`)).join(''),'im-add-point'):'';
  const header=`<div class="im-flex im-plan"><h4>Plan spotkania</h4>${imFiles(idea,m,['agenda'])}${menu}</div>`;
  const present=i=>{
    const p=points[i],ref=imPointKey(p,i),current=live&&i===s.index;
    const doc=(idea.docs||[]).find(d=>p.documentId!=null&&String(d.did)===String(p.documentId));
    const until=imOpenPoll(p)?p.poll.until:!p.poll&&p.minutes?s?.since+Number(p.minutes)*60000:0;
    return `<section class="im-stage" data-kind="${escAttr(p.kind||'discussion')}">
      <div class="im-flex"><b>${imPointIcon(p)} ${imOpenPoll(p)?'Głosowanie otwarte':imKind(p)}</b>
      ${current&&until?`<span class="im-count">${imIcon('clock')} <time data-im-until="${until}" ${p.poll?'data-ballot-clock':''}>${imClock(until)}</time></span>`:''}
      <small>Punkt ${i+1} z ${points.length}</small></div>
      <h3>${escHtml(p.title)}</h3>${p.description?`<div class="im-copy">${mdRender(p.description)}</div>`:''}
      ${doc?`<button class="im-file" onclick="openDoc(${imArgs(id,doc.did)})">${imIcon('file')}${escHtml(doc.title)}</button>`:''}
      ${p.poll?imBallot(idea,m,p,ref,current&&write):''}${imRecord(p)}
      ${write&&live?`<div class="im-flex im-stage-actions"><button class="im-secondary" onclick="imNote(${args},${imArgs(ref)})">${imIcon('plus')}${s.clerk===MY_NAME?'Zapisz ustalenie':'Dodaj uwagę'}</button>
      ${imHost(m)&&current?`${i?`<button class="im-secondary" onclick="imAct(${args},'show',${imArgs(imPointKey(points[i-1],i-1))})">Poprzedni</button>`:''}
      ${!s.completed.includes(ref)||points[i+1]?`<button class="im-primary" onclick="imAct(${args},'done',${imArgs(ref)})">${points[i+1]?'Następny punkt':'Zakończ punkt'}</button>`:'<small>Zakończono</small>'}`:''}</div>`:''}</section>`;
  };
  if(!points.length)return header+`<p class="im-muted">${escHtml(m.description||'Brak punktów agendy.')}</p>`;
  if(live){
    const peek=imHost(m)?-1:points.findIndex((p,i)=>imPointKey(p,i)===state.peek);
    const i=peek<0?s.index:peek,next=points[i+1];
    return header+(peek>=0?`<button class="im-back" onclick="imPeek(${id},null)">Podgląd · Wróć do prezentacji</button>`:'')+present(i)+
      (next?`<h4 class="im-up-next">Następny punkt</h4><div class="im-flex im-outline">${imPointIcon(next)}<b>${escHtml(next.title)}</b>${next.minutes?`<small>${Number(next.minutes)} min</small>`:''}</div>`:'');
  }
  return header+(m.description?`<div class="im-copy">${mdRender(m.description)}</div>`:'')+points.map((p,i)=>`<details class="im-outline"><summary class="im-flex">${imPointIcon(p)}<b>${escHtml(p.title)}</b>${s?.completed.includes(imPointKey(p,i))?imIcon('check'):''}${p.minutes?`<small>${Number(p.minutes)} min</small>`:''}${imIcon('chevron')}</summary>${present(i)}</details>`).join('');
}
setInterval(()=>{
  const clock=document.querySelector('[data-im-until]');
  if(!clock)return;
  const until=Number(clock.dataset.imUntil);
  if(clock.hasAttribute('data-ballot-clock')&&Date.now()>=until){
    imRefresh(Number(clock.closest('[data-im-idea]').dataset.imIdea));return;
  }
  clock.textContent=imClock(until);
},1000);
