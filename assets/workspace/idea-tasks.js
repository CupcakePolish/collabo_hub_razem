const twGroups={status:'Status',custom:'Własne kolumny',deadline:'Termin',person:'Wykonawca',project:'Projekt'};
const twSorts={manual:'Kolejność na tablicy',deadline:'Termin',name:'Nazwa'};
const twLanes={open:'Do podjęcia',progress:'W toku',done:'Gotowe'};
const twDates={late:'Po terminie',today:'Dzisiaj',tomorrow:'Jutro',week:'Do końca tygodnia',next:'Następny tydzień',later:'Później',none:'Bez terminu'};
const twColors=['purple','green','blue','orange','gray'];
const twBlank=()=>({id:'default',name:'Tablica zadań',group:'status',sort:'manual',columns:[],positions:{},order:[],filters:{},progress:false});
const twDrag={column:'',task:''};
let twDatePicker=null;
function twArgs(...args){return args.map(value=>escAttr(JSON.stringify(value))).join(',');}
function twIcon(key){
  const paths={list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',board:'<rect x="3" y="5" width="7" height="14" rx="1"/><rect x="14" y="5" width="7" height="14" rx="1"/>',filter:'<path d="M3 5h18l-7 8v5l-4 2v-7z"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',chat:'<path d="M20 11a8 8 0 0 1-12 7l-4 2 1-5a8 8 0 1 1 15-4z"/>',file:'<path d="m8 13 6-6a3 3 0 1 1 4 4l-7 7a5 5 0 0 1-7-7l7-7m0 9 5-5"/>',check:'<path d="m5 12 4 4L19 6"/>',person:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m3-12v8m-4-4h8"/>',chevron:'<path d="m6 9 6 6 6-6"/>',skill:'<path d="m3 8 9-5 9 5-9 5zm0 4 9 5 9-5m-18 4 9 5 9-5"/>'};
  return key==='calendar'?IC.cal:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]||'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'}</svg>`;
}
function twPrefKey(id,key){return 'collabohub-task-workspace:'+currentUserSubject()+':'+id+':'+key;}
function twLoad(id,key,fallback){try{return JSON.parse(localStorage.getItem(twPrefKey(id,key)))??fallback;}catch{return fallback;}}
function twStore(id,key,value){try{localStorage.setItem(twPrefKey(id,key),JSON.stringify(value));return true;}catch{return false;}}
function twViews(idea){
  const shared=Array.isArray(idea.taskBoardViews)?idea.taskBoardViews:[];
  return [shared.find(view=>view.id==='default')||twBlank(),...shared.filter(view=>view.id!=='default'),...twLoad(idea.id,'views',[])];
}
function twView(idea){const id=taskWorkspaceState(idea.id).boardView||twLoad(idea.id,'active','default');return twViews(idea).find(view=>view.id===id)||twViews(idea)[0];}
function twCanStructure(idea,view){
  if(!canAccessTw(idea))return false;
  if(view.private)return view.owner===currentUserSubject();
  return taskWorkspaceCanEdit(idea)||isActiveProjectMember(idea)&&idea.taskBoardMemberStructure===true;
}
function canAccessTw(idea){return !!idea&&(!isPrivateIdeaDraft(idea)||canOpenPrivateIdeaDraft(idea));}
function twCanChange(idea,task){
  return canAccessTw(idea)&&isActiveProjectMember(idea)&&(task.createdBy===MY_NAME||taskWorkspacePeople(task).includes(MY_NAME)||!task.createdBy&&taskWorkspaceCanEdit(idea));
}
function twSaveView(idea,view){
  if(!twCanStructure(idea,view))return false;
  if(view.private){
    const others=twLoad(idea.id,'views',[]).filter(item=>item.id!==view.id);
    return twStore(idea.id,'views',[...others,view]);
  }
  const others=(idea.taskBoardViews||[]).filter(item=>item.id!==view.id);
  idea.taskBoardViews=[...others,view];queuePersistence();return true;
}
function twMode(id){
  const state=taskWorkspaceState(id);
  if(!state.twInitialized){state.view=twLoad(id,'mode',state.view)==='board'?'board':'list';state.twInitialized=true;state.listGroup=twLoad(id,'listGroup','');}
  return state.view;
}
function twDeadGroup(task,today){
  const info=workspaceDeadline(task.deadline||task.termin,{today,done:taskWorkspaceStatus(task).key==='done'});
  if(!info)return 'none';
  if(info.delta<0)return 'late';
  if(info.delta===0)return 'today';
  if(info.delta===1)return 'tomorrow';
  const sunday=(7-new Date(today).getUTCDay())%7;
  return info.delta<=sunday?'week':info.delta<=sunday+7?'next':'later';
}
function twLaneDays(key,today){
  const sunday=(7-new Date(today).getUTCDay())%7;
  return {late:['',workspaceDateOffset(today,-1)],today:[today,today],tomorrow:[workspaceDateOffset(today,1),workspaceDateOffset(today,1)],
    week:[workspaceDateOffset(today,2),workspaceDateOffset(today,sunday)],
    next:[workspaceDateOffset(today,Math.max(2,sunday+1)),workspaceDateOffset(today,sunday+7)],
    later:[workspaceDateOffset(today,sunday+8),'']}[key];
}
function twRows(idea,view){
  const state=taskWorkspaceState(idea.id);
  const filters=twMode(idea.id)==='board'?{...view.filters,...state.boardFilters}:{status:state.status,skill:state.skill};
  const query=(state.search||'').trim().toLocaleLowerCase('pl');
  return (idea.tasks||[]).filter(task=>{
    const people=taskWorkspacePeople(task);
    const matches=state.participant&&state.search===state.participant?people.includes(state.participant):
      !query||[task.tytul,task.title,task.opis,task.desc,...people].join(' ').toLocaleLowerCase('pl').includes(query);
    return matches&&(!state.mine||people.includes(MY_NAME))&&(!state.free||twUnclaimed(task))&&(!filters.status||taskWorkspaceStatus(task).key===filters.status)&&(!filters.skill||twSkills(task).includes(filters.skill));
  }).sort((a,b)=>{
    const sort=twMode(idea.id)==='board'?(state.boardSort||view.sort):state.listSort;
    if(sort==='name')return twTitle(a).localeCompare(twTitle(b),'pl');
    if(sort==='deadline')return (workspaceDateKey(a.deadline||a.termin)||'9999').localeCompare(workspaceDateKey(b.deadline||b.termin)||'9999');
    const order=view.order||[],index=id=>{const i=order.indexOf(String(id));return i===-1?Infinity:i;};
    return index(a.id)-index(b.id)||0;
  });
}
function twTitle(task){return task.tytul||task.title||'Zadanie bez nazwy';}
function twSkills(task){return [...new Set([task.skill,...(task.fazy||[]).map(phase=>phase.kompetencja)].filter(Boolean))];}
function twUnclaimed(task){return !task.ukonczone&&(task.fazy||[]).some(phase=>!phase.wlasciciele?.length&&phase.stan!=='zrobiona');}
function twLanesFor(idea,rows,view,group,today=workspaceDateKey(new Date())){
  if(!group)return [{id:'all',name:'',tasks:rows}];
  const projects=taskWorkspaceProjects(idea);
  const people=[...new Set([...(participantsOf(idea)||[]),...rows.flatMap(taskWorkspacePeople)])].sort((a,b)=>a.localeCompare(b,'pl'));
  const choices=group==='status'?Object.entries(twLanes):group==='deadline'?Object.entries(twDates):group==='person'?
    [['', 'Bez wykonawcy'],...people.map(name=>[name,name])]:group==='project'?
    [['','Pojedyncze zadania'],...projects.map(project=>[String(project.id),project.name])]:
    [['','Nieprzypisane'],...(view.columns||[]).map(column=>[column.id,column.name,column.color,column])];
  const matches=(task,key)=>{
    if(group==='status')return taskWorkspaceStatus(task).key===key;
    if(group==='deadline')return twDeadGroup(task,today)===key;
    if(group==='person'){const names=taskWorkspacePeople(task);return key?names.includes(key):!names.length;}
    if(group==='project')return (projects.some(project=>String(project.id)===String(task.taskProjectId))?String(task.taskProjectId):'')===key;
    const pos=view.positions?.[task.id];return ((view.columns||[]).some(column=>column.id===pos)?pos:'')===key;
  };
  return choices.map(([id,name,color,column],index)=>({id,name,color:twColors.includes(color)?color:twColors[index%twColors.length],column,tasks:rows.filter(task=>matches(task,id))}));
}
function twMenu(label,button,content,extra=''){
  return `<details class="tw-menu ${extra}" onkeydown="if(event.key==='Escape'&&this.open){event.stopPropagation();this.open=false;this.querySelector('summary').focus()}" onfocusout="if(!this.contains(event.relatedTarget))this.open=false"><summary aria-label="${escAttr(label)}">${button}</summary><div class="tw-menu-content">${content}</div></details>`;
}
function twOption(label,action,selected=false){return `<button type="button" aria-pressed="${selected}" onclick="${action}">${escHtml(label)}</button>`;}
function twDropdown(label,current,choices,action){
  return twMenu(label,`${escHtml(label)}: <b>${escHtml(choices.find(([id])=>id===current)?.[1]||'—')}</b>${twIcon('chevron')}`,choices.map(([value,name])=>twOption(name,action(value),value===current)).join(''));
}
function twQuickFilter(id,key){
  const state=taskWorkspaceState(id);
  Object.assign(state,{mine:key==='mine',free:key==='free'});
  twRefresh(id);
}
function twFilter(id,key,value){
  const state=taskWorkspaceState(id),board=twMode(id)==='board';
  if(board&&['status','skill'].includes(key))state.boardFilters={...state.boardFilters,[key]:value};
  else state[key]=value;
  if(key==='search')delete state.participant;
  if(key==='view'){state.modalTask='';twStore(id,'mode',value);}
  if(key==='listGroup')twStore(id,'listGroup',value);
  twRefresh(id,key==='search');
}
function twToolbar(idea,state,view){
  const {id}=idea,board=twMode(id)==='board',args=twArgs(id);
  const skills=[...new Set((idea.tasks||[]).flatMap(twSkills))].sort((a,b)=>a.localeCompare(b,'pl'));
  const filters=board?{...view.filters,...state.boardFilters}:state;
  const sort=board?state.boardSort||view.sort:state.listSort||'manual';
  const filterBody=twDropdown('Status',filters.status||'',[['','Wszystkie'],...Object.entries(twLanes)],key=>`twFilter(${twArgs(id,'status',key)})`)+
    twDropdown('Kompetencje',filters.skill||'',[['','Wszystkie'],...skills.map(name=>[name,name])],name=>`twFilter(${twArgs(id,'skill',name)})`)+
    twDropdown('Sortowanie',sort,Object.entries(twSorts),key=>`twFilter(${twArgs(id,board?'boardSort':'listSort',key)})`);
  const filtersMenu=twMenu('Filtry',twIcon('filter')+'Filtry',filterBody,'tw-filter-popover');
  const add=taskWorkspaceCanEdit(idea)?twMenu('Dodaj','＋ Dodaj '+twIcon('chevron'),twOption('Dodaj zadanie',`openWorkspaceTaskCreate(${args})`)+twOption('Dodaj projekt zadań',`openTaskProjectCreate(${args})`),'tw-add'):'';
  return `<header class="tw-toolbar"><h2>Zadania</h2><nav class="tw-mode" aria-label="Widok zadań">${[['list','Lista'],['board','Tablica']].map(([key,label])=>`<button type="button" aria-pressed="${state.view===key}" onclick="twFilter(${twArgs(id,'view',key)})">${twIcon(key)}${label}</button>`).join('')}</nav>
    <label class="itw-search global-search-form">${twIcon('search')}<input class="global-search-input tw-search" type="search" aria-label="Szukaj zadań" placeholder="Szukaj zadań…" value="${escAttr(state.search||'')}" oninput="twFilter(${twArgs(id,'search')},this.value)"></label>${filtersMenu}${add}</header>`;
}
function twAvatars(idea,task){
  const people=taskWorkspacePeople(task);
  if(!people.length)return twUnclaimed(task)&&taskWorkspaceCanEdit(idea)?`<button type="button" class="tw-icon" title="Dołącz do zadania" aria-label="Dołącz do zadania" onclick="taskWorkspaceJoin(${twArgs(idea.id,task.id)})">${twIcon('person')}</button>`:'';
  return `<span class="tw-avatars" title="${escAttr(people.join(', '))}" aria-label="${escAttr(people.join(', '))}">${people.slice(0,3).map(name=>`<span title="${escAttr(name)}">${memberAvatarContent(name)}</span>`).join('')}${people.length>3?`<small>+${people.length-3}</small>`:''}</span>`;
}
function twChecklistCount(task){
  const rows=task.checklist||[];
  return rows.length?`${rows.filter(row=>row.done).length}/${rows.length}`:'';
}
function twCard(idea,task,state,board,view){
  const id=idea.id,args=twArgs(id,task.id),status=taskWorkspaceStatus(task),selected=String(task.id)===String(state.selected);
  const date=workspaceDeadline(task.deadline||task.termin,{done:status.key==='done'});
  const attachments=taskWorkspaceMaterialCount(idea,task);
  const count=twMessages(idea,task).length,check=twChecklistCount(task);
  const canEdit=twCanChange(idea,task)&&!task.ukonczone;
  return `<article class="tw-card ${selected?'on':''}" data-tw-task="${escAttr(task.id)}" ${board&&isActiveProjectMember(idea)?`draggable="true" ondragstart="twDragTask(event,${args})" ondragend="twClearDrag()" ondragover="twHoverDrop(event,this)" ondrop="twDropBefore(event,${args})"`:''}>
    <button class="tw-status-icon ${status.key}" type="button" title="${status.label}" aria-label="${status.label}" onclick="${canEdit?`openWorkspaceTaskStatus(${args})`:`twOpenTask(${args},this)`}">${status.key==='done'?twIcon('check'):''}</button>
    <div class="tw-card-copy"><button type="button" class="tw-card-title" aria-current="${selected}" onclick="twOpenTask(${args},this)">${escHtml(twTitle(task))}</button>
      <div class="tw-card-meta">${date?`<button type="button" class="${date.tone}" title="${escAttr(date.exact)}" onclick="${canEdit?`twOpenDate(${args})`:`twOpenTask(${args},this)`}">${twIcon('calendar')}${escHtml(date.label)}</button>`:''}
      ${count?`<button type="button" title="Otwórz rozmowę" aria-label="Otwórz rozmowę, wiadomości: ${count}" onclick="twOpenChat(${args})">${twIcon('chat')}${count}</button>`:''}
      ${attachments?`<span title="Załączniki">${twIcon('file')}${attachments}</span>`:''}
      ${check?`<span title="Lista kontrolna">${twIcon('check')}${check}</span>`:''}</div></div>
    <div class="tw-card-end">${twAvatars(idea,task)}${board&&isActiveProjectMember(idea)?twMenu('Opcje zadania','⋯',twOption('Przenieś do…',`twMovePicker(${args})`)+(canEdit?twOption('Zmień termin',`twOpenDate(${args})`)+twOption('Zaproś wykonawcę',`twInvite(${args})`):'')) :''}</div>
  </article>`;
}
function twTaskField(idea,task,key,label,value,multiline=false){
  if(!twCanChange(idea,task)||task.ukonczone)return escHtml(value||'—');
  const attrs=`class="tw-edit-field" aria-label="${escAttr(label)}" placeholder="${escAttr(label)}" data-idea="${idea.id}" data-task="${escAttr(task.id)}" data-field="${key}" onkeydown="twEditKey(event,this)" onchange="twEdit(this)"`;
  return multiline?`<textarea rows="2" ${attrs}>${escHtml(value||'')}</textarea>`:`<input ${attrs} value="${escAttr(value||'')}">`;
}
function twDetail(idea,task,modal=false){
  const args=twArgs(idea.id,task.id),status=taskWorkspaceStatus(task),people=taskWorkspacePeople(task),skills=twSkills(task),mine=twCanChange(idea,task)&&!task.ukonczone;
  const project=taskWorkspaceProjects(idea).find(item=>String(item.id)===String(task.taskProjectId));
  const deadline=workspaceDeadline(task.deadline||task.termin),created=workspaceDeadline(task.createdAt||task.date),unread=twUnread(idea,task);
  const check=task.checklist||[];
  const line=(icon,label,body)=>`<div><dt>${twIcon(icon)}${label}</dt><dd>${body}</dd></div>`;
  const phaseControls=`<details class="tw-disclosure"><summary>${twIcon('chevron')} Fazy zadania</summary>${(task.fazy||[]).map(phase=>`<p><b>${escHtml(phase.tytul||'Faza')}</b> · ${escHtml(phase.stan||'otwarta')}</p>`).join('')}<button class="tw-link" type="button" onclick="taskWorkspaceModalDetailBefore(${args})">Otwórz pełny widok faz i postępu</button></details>`;
  return `<div class="tw-detail-content"><header><div class="tw-detail-bar"><span>${escHtml(project?.name||'Pojedyncze zadanie')}</span><div>
    ${modal?`<button class="tw-icon" aria-label="Poprzednie zadanie" onclick="twStep(${idea.id},-1)">↑</button><button class="tw-icon" aria-label="Następne zadanie" onclick="twStep(${idea.id},1)">↓</button>`:''}
    <button class="tw-chat" type="button" aria-label="Rozmowa o zadaniu${unread?', nieprzeczytane: '+unread:''}" onclick="twOpenChat(${args})">${twIcon('chat')}${unread||''}</button>
    ${twMenu('Opcje zadania','⋯',twOption('Kopiuj link',`copyWorkspaceTaskLink(${args})`)+twOption('Pełny widok faz',`taskWorkspaceModalDetailBefore(${args})`)+(mine?twOption('Przenieś do…',`twMovePicker(${args})`):''))}
    ${modal?`<button class="tw-icon" aria-label="Zamknij szczegóły" onclick="twCloseTask(${idea.id})">×</button>`:''}</div></div>
    <h3>${twTaskField(idea,task,'title','Nazwa zadania',twTitle(task))}</h3>
    <p class="tw-created">Autor: <b>${escHtml(task.createdBy||'Nieznana osoba')}</b>${created?` · <time title="${escAttr(created.exact)}">${escHtml(twCreated(created))}</time>`:''}</p></header>
    <dl class="tw-facts">
     ${line('status','Status',`<button class="tw-chip" onclick="openWorkspaceTaskStatus(${args})">${status.label} ${twIcon('chevron')}</button>`)}
     ${line('calendar','Termin',mine?`<button class="tw-link" onclick="twOpenDate(${args})">${escHtml(deadline?.exact||'Dodaj termin')}</button>`:escHtml(deadline?.exact||'Bez terminu'))}
     ${line('person','Wykonawcy',people.map(name=>`<span class="tw-assignee">${memberAvatarContent(name)}${escHtml(name)}</span>`).join('')+(mine?`<button class="tw-icon" aria-label="Zaproś wykonawcę" onclick="twInvite(${args})">＋</button>`:!people.length&&twUnclaimed(task)&&taskWorkspaceCanEdit(idea)?`<button class="tw-link" onclick="taskWorkspaceJoin(${args})">Dołącz</button>`:''))}
     ${skills.length||mine?line('skill','Kompetencje',skills.map(name=>{const term=dictionaryEntries().find(term=>term.category==='competency'&&term.name===name);return term?`<a class="tw-chip" href="#dictionary/${encodeURIComponent(term.id)}">${escHtml(name)}</a>`:`<span class="tw-chip">${escHtml(name)}</span>`;}).join('')+(mine?`<button class="tw-icon" aria-label="Wybierz kompetencję" onclick="twSkillPicker(${args})">＋</button>`:'')):''}
     ${project||mine?line('board','Projekt',mine?twDropdown('Projekt',String(task.taskProjectId||''),[['','Pojedyncze zadanie'],...taskWorkspaceProjects(idea).map(item=>[String(item.id),item.name])],value=>`twMove(${twArgs(idea.id,task.id,'project',value)})`):escHtml(project?.name||'Pojedyncze zadanie')):''}
    </dl>
    <section class="tw-detail-section"><h4>${twIcon('status')} Cel zadania</h4>${twTaskField(idea,task,'opis','Dodaj cel zadania',task.opis||task.desc,true)}</section>
    ${task.deliverable||task.rezultat||mine?`<section class="tw-detail-section"><h4>Oczekiwany rezultat</h4>${twTaskField(idea,task,'deliverable','Dodaj oczekiwany rezultat',task.deliverable||task.rezultat,true)}</section>`:''}
    ${check.length||mine?`<section class="tw-detail-section"><h4>${twIcon('list')} Lista kontrolna <small>${twChecklistCount(task)}</small></h4>
      ${check.map(item=>`<label class="tw-check"><input type="checkbox" ${item.done?'checked':''} ${mine?'':'disabled'} onchange="twChecklistToggle(${twArgs(idea.id,task.id,item.id)},this.checked)"><span>${escHtml(item.title)}</span></label>`).join('')}
      ${mine?`<form class="tw-check-add" onsubmit="event.preventDefault();twChecklistAdd(${args},this.elements.title.value)"><input name="title" placeholder="Dodaj pozycję" aria-label="Nowa pozycja listy kontrolnej" required maxlength="160"><button type="submit" class="tw-link">Dodaj</button></form>`:''}</section>`:''}
    <section class="tw-detail-section"><h4>${twIcon('file')} Materiały</h4>${renderTaskFileManager(idea.id,task)}${isActiveProjectMember(idea)?`<button class="tw-link" onclick="openWorkspaceTaskMaterial(${args})">＋ Dodaj materiał</button>`:''}</section>
    <section class="tw-detail-section">${phaseControls}<details class="tw-disclosure"><summary>${twIcon('chevron')} Aktywność</summary>${taskWorkspaceActivityHTML(task)||'<p>Brak aktywności.</p>'}</details>${twProposals(idea,task)}</section>
  </div>`;
}
function twCreated(date){
  const n=-date.delta;
  if(n<0)return date.exact;
  if(n===0)return 'dzisiaj';
  if(n===1)return 'wczoraj';
  return new Intl.RelativeTimeFormat('pl',{numeric:'always'}).format(n>=14?-Math.floor(n/7):-n,n>=14?'week':'day');
}
