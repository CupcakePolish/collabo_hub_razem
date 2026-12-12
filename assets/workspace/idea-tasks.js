const twGroups={status:'Status',custom:'Własne kolumny',deadline:'Termin',person:'Wykonawca',project:'Projekt'};
const twSorts={manual:'Kolejność na tablicy',deadline:'Termin',name:'Nazwa'};
const twLanes={open:'Do podjęcia',progress:'W toku',done:'Gotowe'};
const twDates={late:'Po terminie',pastDone:'Ukończone z minionym terminem',today:'Dzisiaj',tomorrow:'Jutro',week:'Do końca tygodnia',next:'Następny tydzień',later:'Później',none:'Bez terminu'};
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
function twView(idea){
  const state=taskWorkspaceState(idea.id),id=state.boardView||twLoad(idea.id,'active','default'),views=twViews(idea);
  const view=views.find(view=>view.id===id)||views[0];
  return state.boardGroup?{...view,group:state.boardGroup}:view;
}
function twCanSetStructure(idea){
  return canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&
    (idea.authorSubject?idea.authorSubject===currentUserSubject():authorOf(idea).name===MY_NAME);
}
function twCanStructure(idea,view){
  if(!canAccessTw(idea))return false;
  if(view.private)return view.owner===currentUserSubject();
  return twCanSetStructure(idea)||taskWorkspaceCanEdit(idea)&&idea.taskBoardMemberStructure===true;
}
function canAccessTw(idea){return !!idea&&(!isPrivateIdeaDraft(idea)||canOpenPrivateIdeaDraft(idea));}
function twCanChange(idea,task){
  return canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&(task.createdBy===MY_NAME||taskWorkspacePeople(task).includes(MY_NAME)||!task.createdBy&&twCanSetStructure(idea));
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
  const state=taskWorkspaceState(id),actor=currentUserSubject();
  if(state.twActor!==actor){
    if(state.twActor)Object.assign(state,{boardView:'',boardGroup:'',boardFilters:{},boardSort:'',selected:'',modalTask:'',modalFocus:'',search:'',participant:'',mine:false,free:false,status:'',skill:''});
    state.twActor=actor;
    state.view=!state.participant&&twLoad(id,'mode',state.view)==='board'?'board':'list';
    state.listGroup=twLoad(id,'listGroup','');
    if(state.view==='board'){
      const idea=ideas.find(item=>item.id===id),view=idea&&twView(idea);
      if(view?.filters)Object.assign(state,{search:view.filters.search||'',mine:!!view.filters.mine,free:!!view.filters.free});
    }
  }
  return state.view;
}
function twDeadGroup(task,today){
  const info=workspaceDeadline(task.deadline||task.termin,{today,done:taskWorkspaceStatus(task).key==='done'});
  if(!info)return 'none';
  if(info.delta<0)return taskWorkspaceStatus(task).key==='done'?'pastDone':'late';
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
function twFindTask(id,tid){
  const idea=ideas.find(item=>item.id===id);
  return {idea,t:idea?.tasks?.find(task=>String(task.id)===String(tid))};
}
function twTitle(task){return task.tytul||task.title||'Zadanie bez nazwy';}
function twSkills(task){return [...new Set([(task.skillTermId?duRecord(task.skillTermId)?.name:task.skill)||task.skill,...(task.fazy||[]).map(phase=>phase.kompetencja)].filter(Boolean))];}
function twUnclaimed(task){return !task.ukonczone&&(task.fazy||[]).some(phase=>!phase.wlasciciele?.length&&phase.stan!=='zrobiona');}
function twLanesFor(idea,rows,view,group,today=workspaceDateKey(new Date())){
  if(!group)return [{id:'all',name:'',tasks:rows}];
  const projects=taskWorkspaceProjects(idea);
  const people=[...new Set([...(participantsOf(idea)||[]),...rows.flatMap(taskWorkspacePeople)])].sort((a,b)=>a.localeCompare(b,'pl'));
  const choices=group==='status'?Object.entries(twLanes):group==='deadline'?Object.entries(twDates).filter(([key])=>key!=='pastDone'||rows.some(task=>twDeadGroup(task,today)===key)):group==='person'?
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
    twDropdown('Sortowanie',sort,Object.entries(twSorts),key=>`twFilter(${twArgs(id,board?'boardSort':'listSort',key)})`)+
    (board?twDropdown('Zakres',state.mine?'mine':state.free?'free':'all',[['all','Wszystkie'],['mine','Moje'],['free','Do dołączenia']],key=>`twQuickFilter(${twArgs(id,key)})`):'');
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
  const mayMove=board&&(isActiveProjectMember(idea)||view?.private&&view.group==='custom'&&twCanStructure(idea,view));
  const statusMark=status.key==='done'?twIcon('check'):'';
  const dateText=date?twIcon('calendar')+escHtml(date.label):'';
  return `<article class="tw-card ${selected?'on':''}" data-tw-task="${escAttr(task.id)}" onclick="if(!event.target.closest('button,a,input,summary,.tw-menu-content'))twOpenTask(${args},this)" ${mayMove?`draggable="true" ondragstart="twDragTask(event,${args})" ondragend="twClearDrag()" ondragover="twHoverDrop(event,this)" ondrop="twDropBefore(event,${args})"`:''}>
    ${canEdit?`<button class="tw-status-icon ${status.key}" type="button" title="${status.label}" aria-label="${status.label}" onclick="openWorkspaceTaskStatus(${args})">${statusMark}</button>`:`<span class="tw-status-icon ${status.key}" title="${status.label}" aria-label="${status.label}">${statusMark}</span>`}
    <div class="tw-card-copy"><button type="button" class="tw-card-title" aria-current="${selected}" onclick="twOpenTask(${args},this)">${escHtml(twTitle(task))}</button>
      <div class="tw-card-meta">${date?canEdit?`<button type="button" class="${date.tone}" title="${escAttr(date.exact)}" onclick="twOpenDate(${args})">${dateText}</button>`:`<span class="${date.tone}" title="${escAttr(date.exact)}">${dateText}</span>`:''}
      ${count?`<button type="button" title="Otwórz rozmowę" aria-label="Otwórz rozmowę, wiadomości: ${count}" onclick="twOpenChat(${args})">${twIcon('chat')}${count}</button>`:''}
      ${attachments?`<span title="Załączniki">${twIcon('file')}${attachments}</span>`:''}
      ${check?`<span title="Lista kontrolna">${twIcon('check')}${check}</span>`:''}</div></div>
    <div class="tw-card-end">${twAvatars(idea,task)}${mayMove?twMenu('Opcje zadania','⋯',twOption('Przenieś do…',`twMovePicker(${args})`)+(canEdit?twOption('Zmień termin',`twOpenDate(${args})`)+twOption('Zaproś wykonawcę',`twInvite(${args})`):'')) :''}</div>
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
     ${skills.length||mine?line('skill','Kompetencje',skills.map(name=>{const term=dictionaryEntries().find(term=>term.category==='competency'&&(term.id===task.skillTermId&&name===task.skill||term.name===name));return term?`<a class="tw-chip" href="#dictionary/${encodeURIComponent(term.id)}">${escHtml(name)}</a>`:`<span class="tw-chip">${escHtml(name)}</span>`;}).join('')+(mine?`<button class="tw-icon" aria-label="Wybierz kompetencję" onclick="twSkillPicker(${args})">＋</button>`:'')):''}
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
function twBoard(idea,state,view,rows){
  const id=idea.id,group=view.group||'status',canEdit=twCanStructure(idea,view);
  const grouping=twDropdown('Grupuj według',group,Object.entries(twGroups),key=>`twGroup(${twArgs(id,key)})`);
  const views=twDropdown('Widok',view.id,twViews(idea).map(v=>[v.id,v.name+(v.private?' · prywatny':'')]),key=>`twSelectView(${twArgs(id,key)})`);
  const options=twMenu('Ustawienia widoku','⋯',twOption('Zapisz jako nowy widok',`twViewForm(${id})`)+(canEdit?twOption('Zapisz bieżące filtry i sortowanie',`twSaveFilters(${id})`)+twOption('Pokaż lub ukryj postęp kolumn',`twToggleProgress(${id})`)+(view.id!=='default'?twOption('Usuń widok',`twDeleteViewPrompt(${id})`):''):''));
  const columns=twLanesFor(idea,rows,view,group).map(lane=>{
    const actions=lane.column&&canEdit?twMenu('Ustawienia kolumny','⋯',twOption('Edytuj kolumnę',`twColumnForm(${twArgs(id,lane.id)})`)+twOption('Przesuń w lewo',`twColumnStep(${twArgs(id,lane.id,-1)})`)+twOption('Przesuń w prawo',`twColumnStep(${twArgs(id,lane.id,1)})`)+twOption('Usuń kolumnę',`twDeleteColumnPrompt(${twArgs(id,lane.id)})`)):'';
    const headerDrag=lane.column&&canEdit?`draggable="true" ondragstart="twDragColumn(event,${twArgs(lane.id)})" ondragend="twClearDrag()"`:'';
    const add=taskWorkspaceCanEdit(idea)?`<button type="button" class="tw-link tw-column-add" onclick="twCreateIn(${twArgs(id,group,lane.id)})">＋ Dodaj zadanie</button>`:'';
    return `<section class="tw-column tone-${lane.color}" data-lane="${escAttr(lane.id)}" ondragover="twHoverDrop(event,this)" ondragleave="if(!this.contains(event.relatedTarget))this.classList.remove('tw-drop')" ondrop="twDropLane(event,${twArgs(id,group,lane.id)})">
      <header ${headerDrag}><h3>${escHtml(lane.name)} <small>${lane.tasks.length}</small></h3>${actions}</header>
      ${lane.column?.description?`<p class="tw-column-note">${escHtml(lane.column.description)}</p>`:''}
      ${lane.column?.from||lane.column?.to?`<small class="tw-column-note">${[lane.column.from,lane.column.to].filter(Boolean).map(day=>escHtml(fmtDate(day))).join(' – ')}</small>`:''}
      ${view.progress&&lane.tasks.length?`<small class="tw-column-note">Ukończono ${lane.tasks.filter(task=>taskWorkspaceStatus(task).key==='done').length} z ${lane.tasks.length}</small>`:''}
      <div class="tw-cards">${lane.tasks.map(task=>twCard(idea,task,state,true,view)).join('')}${add}</div></section>`;
  }).join('');
  return `<div class="tw-board-controls">${views}<button type="button" class="tw-link" onclick="twViewForm(${id})">＋ Widok</button><div class="tw-board-options">${grouping}${options}</div></div>
    <div class="tw-board" tabindex="0" aria-label="Kolumny tablicy">${columns}${group==='custom'&&canEdit?`<button class="tw-add-column" type="button" onclick="twColumnForm(${id})">＋ Dodaj kolumnę</button>`:''}</div>`;
}
function twList(idea,state,view,rows){
  const id=idea.id,group=state.listGroup||'';
  const filter=state.mine?'mine':state.free?'free':'all';
  const quick=[['all','Wszystkie'],['mine','Moje'],['free','Do dołączenia']].map(([key,label])=>`<button type="button" aria-pressed="${filter===key}" onclick="twQuickFilter(${twArgs(id,key)})">${label}${key==='all'?` <small>${(idea.tasks||[]).length}</small>`:''}</button>`).join('');
  const groups=twLanesFor(idea,rows,view,group).filter(lane=>lane.tasks.length||group==='project'&&lane.id);
  const selected=rows.find(task=>String(task.id)===String(state.selected))||rows[0];
  const project=taskWorkspaceProjects(idea).find(item=>'project:'+item.id===state.selected);
  if(!project)state.selected=selected?.id||'';
  const left=groups.map(lane=>`<section>${lane.name?`<div class="tw-group-title"><h3>${escHtml(lane.name)} <small>${lane.tasks.length}</small></h3>${group==='project'&&lane.id?`<button type="button" class="tw-link" onclick="twSelectProject(${twArgs(id,lane.id)})">Szczegóły projektu</button>`:''}</div>`:''}${lane.tasks.map(task=>twCard(idea,task,state,false)).join('')}</section>`).join('');
  return `<div class="tw-list-layout"><div class="tw-list-scroll"><div class="tw-quick">${quick}</div><div class="tw-list-group">${twDropdown('Grupuj',group,[['','Bez grupowania'],...Object.entries(twGroups)],key=>`twFilter(${twArgs(id,'listGroup',key)})`)}</div>${left||'<p class="tw-empty">Brak zadań pasujących do filtrów.</p>'}</div>
    <div class="tw-detail-scroll"><div class="tw-selected-detail">${project?renderTaskProjectDetail(idea,project):selected?twDetail(idea,selected):'<p class="tw-empty">Wybierz zadanie z listy.</p>'}</div></div></div>`;
}
function twModal(idea,task){
  return `<div class="tw-overlay" onclick="if(event.target===this)twCloseTask(${idea.id})"><section class="tw-modal" tabindex="-1" role="dialog" aria-modal="true" aria-label="${escAttr(twTitle(task))}" onkeydown="twModalKey(event,${idea.id})">${twDetail(idea,task,true)}</section></div>`;
}
function twModalKey(event,id){
  if(event.key==='Escape'){event.preventDefault();twCloseTask(id);return;}
  if(event.key!=='Tab')return;
  const buttons=[...event.currentTarget.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],summary')].filter(el=>el.getClientRects().length);
  if(!buttons.length)return;
  if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1).focus();}
  if(!event.shiftKey&&document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0].focus();}
}
function twRender(idea,id){
  const state=taskWorkspaceState(id),mode=twMode(id),view=twView(idea);
  for(const task of idea.tasks||[]){migrateTaskModel(task);processTaskCompletion(idea,task);}
  const rows=twRows(idea,view);
  const modal=rows.find(task=>String(task.id)===String(state.modalTask));
  return `<section class="tw" data-task-workspace="${id}" data-mode="${mode}">${twToolbar(idea,state,view)}${mode==='board'?twBoard(idea,state,view,rows):twList(idea,state,view,rows)}${modal&&(mode==='board'||typeof matchMedia==='function'&&matchMedia('(max-width:680px)').matches)?twModal(idea,modal):''}</section>`;
}
function twRoot(id){return document.querySelector(`#s-idea.on [data-task-workspace="${id}"]`);}
function twRefresh(id,focusSearch=false){
  const root=twRoot(id),idea=ideas.find(idea=>idea.id===id);
  if(!idea)return;
  if(!root)return taskWorkspaceRefresh(id);
  const selectors=['.tw-list-scroll','.tw-detail-scroll','.tw-board','.tw-modal'];
  const offsets=selectors.map(selector=>{const el=root.querySelector(selector);return [el?.scrollLeft||0,el?.scrollTop||0];});
  const columnScroll=new Map([...root.querySelectorAll('.tw-column')].map(column=>[column.dataset.lane,column.querySelector('.tw-cards')?.scrollTop||0]));
  const position=root.querySelector('.tw-search')?.selectionStart;
  const filtersOpen=!!root.querySelector('.tw-filter-popover[open]');
  root.outerHTML=twRender(idea,id);
  const next=twRoot(id);
  selectors.forEach((selector,index)=>{const el=next.querySelector(selector);if(el){el.scrollLeft=offsets[index][0];el.scrollTop=offsets[index][1];}});
  next.querySelectorAll('.tw-column').forEach(column=>{
    const cards=column.querySelector('.tw-cards');
    if(cards)cards.scrollTop=columnScroll.get(column.dataset.lane)||0;
  });
  if(filtersOpen){const filter=next.querySelector('.tw-filter-popover');if(filter)filter.open=true;}
  if(focusSearch){const search=next.querySelector('.tw-search');search?.focus({preventScroll:true});if(position!=null)search?.setSelectionRange(position,position);}
}
function twCloseTask(id){
  const state=taskWorkspaceState(id),root=twRoot(id),taskId=state.modalFocus||state.modalTask;
  state.modalTask='';state.modalFocus='';
  root?.querySelector('.tw-overlay')?.remove();
  [...(root?.querySelectorAll('[data-tw-task]')||[])].find(el=>el.dataset.twTask===String(taskId))?.querySelector('.tw-card-title')?.focus({preventScroll:true});
}
function twOpenTask(id,tid,trigger){
  const root=twRoot(id),idea=ideas.find(item=>item.id===id),state=taskWorkspaceState(id);
  const task=idea&&twRows(idea,twView(idea)).find(item=>String(item.id)===String(tid));
  if(!root||!task)return;
  state.selected=task.id;
  if(twMode(id)==='board'||matchMedia('(max-width:680px)').matches){
    if(trigger||!state.modalFocus)state.modalFocus=task.id;
    state.modalTask=task.id;root.querySelector('.tw-overlay')?.remove();
    root.insertAdjacentHTML('beforeend',twModal(idea,task));root.querySelector('.tw-modal')?.focus({preventScroll:true});
  }else{
    const panel=root.querySelector('.tw-selected-detail');
    panel.innerHTML=twDetail(idea,task);
    panel.parentElement.scrollTop=0;
  }
  root.querySelectorAll('[data-tw-task]').forEach(card=>{const selected=card.dataset.twTask===String(tid);card.classList.toggle('on',selected);card.querySelector('.tw-card-title').setAttribute('aria-current',String(selected));});
}
function twStep(id,offset){
  const idea=ideas.find(item=>item.id===id),state=taskWorkspaceState(id);
  if(!idea)return;
  const view=twView(idea),visible=twRows(idea,view);
  const rows=twMode(id)==='board'?[...new Map(twLanesFor(idea,visible,view,view.group).flatMap(lane=>lane.tasks).map(task=>[task.id,task])).values()]:visible;
  const index=rows.findIndex(task=>String(task.id)===String(state.modalTask));
  if(rows[index+offset])twOpenTask(id,rows[index+offset].id);
}
function twSelectProject(id,key){taskWorkspaceState(id).selected='project:'+key;twRefresh(id);}
function twEditKey(event,field){
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();field.value=field.defaultValue;field.blur();}
  if(event.key==='Enter'&&field.tagName==='INPUT'){event.preventDefault();field.blur();}
}
function twEdit(field){
  const {idea,t}=twFindTask(Number(field.dataset.idea),field.dataset.task),key=field.dataset.field,value=field.value.trim();
  if(!t||!twCanChange(idea,t)||t.ukonczone||!['title','opis','deliverable'].includes(key)||key==='title'&&!value){field.value=field.defaultValue;return;}
  t[key]=value;if(key==='title')t.tytul=value;if(key==='opis')t.desc=value;
  field.defaultValue=value;taskActivity(t,'Zmieniono treść zadania');queuePersistence();
  if(key==='title')twRoot(idea.id)?.querySelectorAll('[data-tw-task]').forEach(card=>{if(card.dataset.twTask===String(t.id))card.querySelector('.tw-card-title').textContent=value;});
}
function twChecklistAdd(id,tid,title){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!twCanChange(idea,t)||t.ukonczone||!title.trim())return;
  (t.checklist||=[]).push({id:crypto.randomUUID(),title:title.trim().slice(0,160),done:false});queuePersistence();twRefresh(id);
}
function twChecklistToggle(id,tid,key,value){
  const {idea,t}=twFindTask(id,tid),item=t?.checklist?.find(row=>row.id===key);
  if(!item||!twCanChange(idea,t)||t.ukonczone)return;
  item.done=value;queuePersistence();twRefresh(id);
}
function twSkillPicker(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!twCanChange(idea,t)||t.ukonczone)return;
  const rows=dictionaryEntries().filter(term=>term.category==='competency'&&term.status==='active');
  appModal(`<h3>Kompetencja zadania</h3><div class="tw-form">${twDropdown('Kompetencja',t.skillTermId||'',[['','Bez kompetencji'],...rows.map(term=>[term.id,term.name])],value=>`twSetSkill(${twArgs(id,tid,value)})`)}</div>`);
}
function twSetSkill(id,tid,key){
  const {idea,t}=twFindTask(id,tid),term=dictionaryEntries().find(term=>term.id===key&&term.category==='competency'&&term.status==='active');
  if(!t||!twCanChange(idea,t)||t.ukonczone||key&&!term)return;
  t.skill=term?.name||'';t.skillTermId=term?.id||'';queuePersistence();closeAppModal();twRefresh(id);
}
function twInvite(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!twCanChange(idea,t)||t.ukonczone)return;
  const phases=(t.fazy||[]).filter(phase=>phase.stan!=='zrobiona'&&(!phase.wlasciciele?.length||phase.wlasciciele[0]===MY_NAME));
  if(!phases.length)return toast('Zaproszenie może wysłać osoba prowadząca aktywną fazę.','warn');
  if(phases.length===1)return openTaskPhaseInviteModal(id,tid,phases[0].id);
  appModal('<h3>Wybierz fazę zadania</h3>'+phases.map(phase=>twOption(phase.tytul||'Faza',`openTaskPhaseInviteModal(${twArgs(id,tid,phase.id)})`)).join(''));
}
function twSelectView(id,key){
  const idea=ideas.find(idea=>idea.id===id);
  if(!idea||!twViews(idea).some(view=>view.id===key))return;
  const view=twViews(idea).find(item=>item.id===key),filters=view.filters||{};
  Object.assign(taskWorkspaceState(id),{boardView:key,boardFilters:{},boardSort:'',boardGroup:'',modalTask:'',search:filters.search||'',mine:!!filters.mine,free:!!filters.free,participant:''});
  twStore(id,'active',key);twRefresh(id);
}
function twGroup(id,key){
  if(!Object.hasOwn(twGroups,key))return;
  taskWorkspaceState(id).boardGroup=key;twRefresh(id);
}
function twViewForm(id){
  const idea=ideas.find(idea=>idea.id===id);if(!canAccessTw(idea))return;
  const shared=twCanStructure(idea,twBlank());
  appModal(`<h3>Zapisz widok tablicy</h3><form class="tw-form" onsubmit="event.preventDefault();twCreateView(${id},this)">
    <label>Nazwa<input name="name" required maxlength="80"></label>
    ${shared?'<label class="tw-check"><input name="shared" type="checkbox"> Udostępnij widok zespołowi</label>':''}
    <button class="inv-primary">Zapisz widok</button></form>`);
}
function twCreateView(id,form){
  const idea=ideas.find(idea=>idea.id===id),name=form.elements.name.value.trim();
  if(!canAccessTw(idea)||!name)return;
  const state=taskWorkspaceState(id),base=duClone(twView(idea));
  const view={...base,id:crypto.randomUUID(),name,owner:currentUserSubject(),private:!form.elements.shared?.checked,filters:{...base.filters,...state.boardFilters,search:state.search||'',mine:!!state.mine,free:!!state.free},sort:state.boardSort||base.sort};
  if(!twSaveView(idea,view))return toast('Nie udało się zapisać widoku.','warn');
  closeAppModal();twSelectView(id,view.id);
}
function twSaveFilters(id){
  const idea=ideas.find(idea=>idea.id===id);if(!idea)return;
  const state=taskWorkspaceState(id),view=twView(idea);
  if(twSaveView(idea,{...view,filters:{...view.filters,...state.boardFilters,search:state.search||'',mine:!!state.mine,free:!!state.free},sort:state.boardSort||view.sort})){
    Object.assign(state,{boardFilters:{},boardGroup:'',boardSort:''});twRefresh(id);
  }
}
function twToggleProgress(id){
  const idea=ideas.find(idea=>idea.id===id);if(!idea)return;
  const view=twView(idea);
  if(twSaveView(idea,{...view,progress:!view.progress}))twRefresh(id);
}
function twDeleteViewPrompt(id){
  const idea=ideas.find(item=>item.id===id),view=idea&&twView(idea);
  if(!view||view.id==='default'||!twCanStructure(idea,view))return;
  appModal(`<h3>Usunąć widok „${escHtml(view.name)}”?</h3><p>Zadania pozostaną na tablicy.</p><div class="app-modal-actions"><button class="inv-secondary" onclick="closeAppModal()">Anuluj</button><button class="inv-primary" onclick="twDeleteView(${twArgs(id,view.id)})">Usuń widok</button></div>`);
}
function twDeleteView(id,key){
  const idea=ideas.find(item=>item.id===id),view=idea&&twViews(idea).find(item=>item.id===key);
  if(!view||key==='default'||!twCanStructure(idea,view))return;
  if(view.private){if(!twStore(id,'views',twLoad(id,'views',[]).filter(item=>item.id!==key)))return;}
  else{idea.taskBoardViews=(idea.taskBoardViews||[]).filter(item=>item.id!==key);queuePersistence();}
  closeAppModal();twSelectView(id,'default');
}
function twColumnForm(id,key=''){
  const idea=ideas.find(idea=>idea.id===id),view=idea&&twView(idea),column=view?.columns?.find(item=>item.id===key);
  if(!view||!twCanStructure(idea,view)||key&&!column)return;
  appModal(`<h3>${key?'Edytuj kolumnę':'Dodaj kolumnę'}</h3><form class="tw-form" onsubmit="event.preventDefault();twSaveColumn(${twArgs(id,key)},this)">
    <label>Nazwa<input name="name" value="${escAttr(column?.name||'')}" required maxlength="80"></label>
    <label>Opis<textarea name="description">${escHtml(column?.description||'')}</textarea></label>
    <div class="tw-form-dates"><label>Od<input name="from" inputmode="numeric" placeholder="RRRR-MM-DD" value="${escAttr(column?.from||'')}"></label><label>Do<input name="to" inputmode="numeric" placeholder="RRRR-MM-DD" value="${escAttr(column?.to||'')}"></label></div>
    <div class="tw-color-options" role="group" aria-label="Kolor kolumny"><input name="color" type="hidden" value="${escAttr(column?.color||'purple')}">${twColors.map((color,index)=>`<button type="button" class="tone-${color}" aria-label="${['Fioletowy','Zielony','Niebieski','Pomarańczowy','Szary'][index]}" aria-pressed="${color===(column?.color||'purple')}" data-color="${color}" onclick="this.parentElement.querySelector('input').value=this.dataset.color;this.parentElement.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===this)))"></button>`).join('')}</div>
    <button class="inv-primary">Zapisz kolumnę</button></form>`);
}
function twSaveColumn(id,key,form){
  const idea=ideas.find(idea=>idea.id===id),view=idea&&twView(idea);if(!view||!twCanStructure(idea,view))return;
  const {name,description,from,to,color}=form.elements;
  const start=workspaceDateKey(from.value),end=workspaceDateKey(to.value);
  if(from.value&&!start||to.value&&!end||start&&end&&start>end)return toast('Podaj poprawny zakres dat.','warn');
  const column={id:key||crypto.randomUUID(),name:name.value.trim(),description:description.value.trim(),from:start,to:end,color:twColors.includes(color.value)?color.value:'purple'};
  if(!column.name)return;
  const columns=key?view.columns.map(item=>item.id===key?column:item):[...view.columns,column];
  if(twSaveView(idea,{...view,columns})){closeAppModal();twRefresh(id);}
}
function twDeleteColumnPrompt(id,key){
  const idea=ideas.find(idea=>idea.id===id),view=idea&&twView(idea),column=view?.columns?.find(item=>item.id===key);
  if(!column||!twCanStructure(idea,view))return;
  appModal(`<h3>Usunąć kolumnę „${escHtml(column.name)}”?</h3><p>Zadania trafią do grupy Nieprzypisane.</p><div class="app-modal-actions"><button class="inv-secondary" onclick="closeAppModal()">Anuluj</button><button class="inv-primary" onclick="twDeleteColumn(${twArgs(id,key)})">Usuń kolumnę</button></div>`);
}
function twDeleteColumn(id,key){
  const idea=ideas.find(idea=>idea.id===id),view=idea&&twView(idea);
  if(!view||!twCanStructure(idea,view))return;
  const positions=Object.fromEntries(Object.entries(view.positions||{}).filter(([,column])=>column!==key));
  if(twSaveView(idea,{...view,columns:view.columns.filter(item=>item.id!==key),positions})){closeAppModal();twRefresh(id);}
}
function twColumnStep(id,key,offset){
  const idea=ideas.find(idea=>idea.id===id),view=idea&&twView(idea);
  if(!view||!twCanStructure(idea,view))return;
  const columns=[...view.columns],from=columns.findIndex(item=>item.id===key),to=from+offset;
  if(from<0||to<0||to>=columns.length)return;
  [columns[from],columns[to]]=[columns[to],columns[from]];
  if(twSaveView(idea,{...view,columns}))twRefresh(id);
}
function twClearDrag(){
  twDrag.column=twDrag.task='';
  document.querySelectorAll('.tw-drop').forEach(el=>el.classList.remove('tw-drop'));
}
function twDragColumn(event,key){
  twDrag.column=key;
  event.dataTransfer.setData('text/plain',key);event.dataTransfer.effectAllowed='move';
}
function twDragTask(event,id,tid){
  twDrag.task=String(tid);
  event.dataTransfer.setData('text/plain',String(tid));event.dataTransfer.effectAllowed='move';
}
function twHoverDrop(event,element){
  if(!twDrag.task&&!twDrag.column)return;
  if(twDrag.column&&element.matches('.tw-card'))return;
  event.preventDefault();event.stopPropagation();
  document.querySelectorAll('.tw-drop').forEach(el=>{if(el!==element)el.classList.remove('tw-drop');});
  element.classList.add('tw-drop');
}
function twDropLane(event,id,group,key){
  if(!twDrag.task&&!twDrag.column)return;
  event.preventDefault();event.stopPropagation();
  const {column,task}=twDrag;twClearDrag();
  if(task)return twMove(id,task,group,key);
  const idea=ideas.find(item=>item.id===id),view=idea&&twView(idea);
  if(!view||!twCanStructure(idea,view)||!key||key===column)return;
  const columns=[...view.columns],from=columns.findIndex(item=>item.id===column),to=columns.findIndex(item=>item.id===key);
  if(from<0||to<0)return;
  const [picked]=columns.splice(from,1);columns.splice(to,0,picked);
  if(twSaveView(idea,{...view,columns}))twRefresh(id);
}
function twDropBefore(event,id,next){
  if(!twDrag.task)return;
  event.preventDefault();event.stopPropagation();
  const key=event.currentTarget.closest('[data-lane]').dataset.lane,tid=twDrag.task;
  twClearDrag();
  if(tid===String(next))return;
  const idea=ideas.find(item=>item.id===id),view=idea&&twView(idea);
  if(view)twMove(id,tid,view.group,key,String(next));
}
function twMovePicker(id,tid){
  const {idea,t}=twFindTask(id,tid);if(!t||!canAccessTw(idea))return;
  const view=twView(idea),group=twMode(id)==='board'?view.group:'project';
  if(!isActiveProjectMember(idea)&&!(group==='custom'&&view.private&&twCanStructure(idea,view)))return;
  appModal(`<h3>Przenieś zadanie</h3><div class="tw-form">${twLanesFor(idea,twRows(idea,view),view,group).filter(lane=>group!=='deadline'||lane.id!=='pastDone').map(lane=>twOption(lane.name,`closeAppModal();twMove(${twArgs(id,tid,group,lane.id)})`)).join('')}</div>`);
}
function twMove(id,tid,group,key,before=''){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea)||!Object.hasOwn(twGroups,group)||group==='deadline'&&key==='pastDone')return;
  const view=twView(idea);
  if(group==='custom'&&view.private)return twApplyMove(idea,t,view,group,key,before);
  if(!taskWorkspaceCanEdit(idea))return;
  if(!twCanChange(idea,t)){
    if(t.ukonczone&&group!=='custom')return;
    if(group==='deadline')return twOpenDate(id,tid,key,true);
    if(group==='person'&&!key)return toast('Wybierz osobę, której dotyczy propozycja.','warn');
    return twPropose(idea,t,{group,key,before,viewId:view.id});
  }
  twApplyMove(idea,t,view,group,key,before);
}
function twApplyMove(idea,task,view,group,key,before=''){
  const id=idea.id,tid=task.id;
  if(!twCanChange(idea,task)&&!(group==='custom'&&view.private&&twCanStructure(idea,view)))return;
  const lane=twLanesFor(idea,[task],view,group).find(item=>item.id===key);
  if(!lane||group==='deadline'&&key==='pastDone')return;
  if(group==='custom'){
    if(view.private&&!twCanStructure(idea,view))return;
    const updated={...view,positions:{...view.positions,[tid]:key}};
    if(before){
      const ids=[...(view.order||[]),...(idea.tasks||[]).map(item=>String(item.id))];
      const order=[...new Set(ids)].filter(item=>item!==String(tid));
      const index=order.indexOf(before);order.splice(index<0?order.length:index,0,String(tid));updated.order=order;
    }
    const saved=twCanStructure(idea,view)?twSaveView(idea,updated):
      !view.private&&twCanChange(idea,task)&&twSharedPosition(idea,updated);
    if(saved)twRefresh(id);
    return;
  }
  if(task.ukonczone)return;
  if(before&&lane.tasks.includes(task)){
    const order=[...new Set([...(view.order||[]),...(idea.tasks||[]).map(item=>String(item.id))])].filter(item=>item!==String(tid));
    const index=order.indexOf(before);order.splice(index<0?order.length:index,0,String(tid));
    if(twCanStructure(idea,view))twSaveView(idea,{...view,order});else if(!view.private)twSharedPosition(idea,{...view,order});
    return twRefresh(id);
  }
  if(group==='project'){
    if(String(task.taskProjectId||'')===key)return;
    task.taskProjectId=key||null;taskActivity(task,'Zmieniono projekt zadania');queuePersistence();return twRefresh(id);
  }
  if(group==='deadline')return twOpenDate(id,tid,key,false);
  if(group==='person'){
    if(!key)return toast('Zmianę wykonawcy ustal w szczegółach fazy zadania.','warn');
    const phase=(task.fazy||[]).find(item=>item.stan!=='zrobiona'&&(!item.wlasciciele?.length||item.wlasciciele[0]===MY_NAME)&&!item.zaproszeni?.includes(key)&&!taskPhaseCanContribute(item,key));
    if(!phase)return twInvite(id,tid);
    phase.zaproszeni=[...(phase.zaproszeni||[]),key];
    taskActivity(task,'Zaproponowano dołączenie do fazy: '+key);
    notifyDemoPerson(key,'Zaproszenie do zadania: '+twTitle(task),id,'zadania','tasks',{taskId:tid,phaseId:phase.id,phaseJoinType:'invite'});
    queuePersistence();twRefresh(id);toast('Wysłano zaproszenie do fazy.','ok');return;
  }
  if(group==='status'){
    if(taskWorkspaceStatus(task).key===key)return;
    if(key==='done')return finishWorkspaceTask(id,tid);
    if(key==='progress'&&twUnclaimed(task))return appModal(`<h3>Rozpocząć pracę nad zadaniem?</h3><p>Dołączysz do wolnej fazy jako wykonawca.</p><div class="app-modal-actions"><button class="inv-secondary" onclick="closeAppModal()">Anuluj</button><button class="inv-primary" onclick="closeAppModal();twJoinProgress(${twArgs(id,tid)})">Dołącz do fazy</button></div>`);
    openWorkspaceTaskStatus(id,tid);
  }
}
function twJoinProgress(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!twCanChange(idea,t)||!twUnclaimed(t))return;
  const phase=t.fazy.find(item=>!item.wlasciciele?.length&&item.stan!=='zrobiona');
  if(phase){joinTaskPhase(id,tid,phase.id);queuePersistence();twRefresh(id);}
}
function twSharedPosition(idea,view){
  if(!taskWorkspaceCanEdit(idea)||view.private)return false;
  const source=(idea.taskBoardViews||[]).find(item=>item.id===view.id)||(view.id==='default'?twBlank():null);
  if(!source)return false;
  idea.taskBoardViews=[...(idea.taskBoardViews||[]).filter(item=>item.id!==view.id),{...source,positions:view.positions,order:view.order}];
  queuePersistence();return true;
}
function twPropose(idea,task,proposal){
  const proposals=task.boardProposals||=[];
  if(proposals.some(item=>item.by===MY_NAME&&item.group===proposal.group&&item.key===proposal.key&&item.viewId===proposal.viewId))return toast('Taka propozycja już oczekuje.','warn');
  proposals.push({...proposal,id:crypto.randomUUID(),by:MY_NAME});
  taskActivity(task,'Zaproponowano zmianę organizacji zadania');queuePersistence();twRefresh(idea.id);toast('Propozycja czeka na decyzję autora lub wykonawcy.','ok');
}
function twProposals(idea,task){
  if(!isActiveProjectMember(idea))return '';
  const proposals=(task.boardProposals||[]).filter(item=>item.by===MY_NAME||twCanChange(idea,task));
  return proposals.length?`<div class="tw-proposals"><h4>Propozycje przeniesienia</h4>${proposals.map(item=>`<p>${escHtml(item.by)} · ${escHtml(twGroups[item.group]||'Termin')}${twCanChange(idea,task)?` <button class="tw-link" onclick="twAnswer(${twArgs(idea.id,task.id,item.id,true)})">Rozpatrz</button> <button class="tw-link" onclick="twAnswer(${twArgs(idea.id,task.id,item.id,false)})">Odrzuć</button>`:''}</p>`).join('')}</div>`:'';
}
function twAnswer(id,tid,key,accept){
  const {idea,t}=twFindTask(id,tid),proposal=t?.boardProposals?.find(item=>item.id===key);
  if(!proposal||!twCanChange(idea,t))return;
  const view=twViews(idea).find(item=>item.id===proposal.viewId);
  t.boardProposals=t.boardProposals.filter(item=>item.id!==key);queuePersistence();
  if(!accept)return twRefresh(id);
  if(proposal.group==='date'&&!t.ukonczone)return twSaveDeadline(idea,t,proposal.key);
  if(view)twApplyMove(idea,t,view,proposal.group,proposal.key,proposal.before);
  else twRefresh(id);
}
function twOpenDate(id,tid,group='',proposal=false){
  const {idea,t}=twFindTask(id,tid);
  if(group==='pastDone'||!t||t.ukonczone||!taskWorkspaceCanEdit(idea)||!proposal&&!twCanChange(idea,t))return;
  const today=workspaceDateKey(new Date()),bounds=group?twLaneDays(group,today):null;
  if(group==='none'){
    return appModal(`<h3>Usunąć termin zadania?</h3><div class="app-modal-actions"><button class="inv-secondary" onclick="closeAppModal()">Anuluj</button><button class="inv-primary" onclick="twChooseDate(${twArgs(id,tid,'',proposal,group)})">${proposal?'Zaproponuj zmianę':'Usuń termin'}</button></div>`);
  }
  if(bounds?.[0]&&bounds?.[1]&&bounds[0]>bounds[1])return toast('W tej grupie nie ma już dat w tym tygodniu.','warn');
  const current=workspaceDateKey(t.deadline||t.termin);
  const day=bounds?.[0]||bounds?.[1]||current||today;
  twDatePicker={id,tid,group,proposal,bounds,month:day.slice(0,7)};
  appModal(`<h3>${proposal?'Zaproponuj termin':'Termin zadania'}</h3><div id="tw-date-picker">${twDateGrid()}</div>`);
}
function twDateGrid(){
  const {id,tid,month,bounds,proposal,group}=twDatePicker;
  const first=month+'-01',date=new Date(first+'T12:00Z'),pad=(date.getUTCDay()+6)%7;
  date.setUTCMonth(date.getUTCMonth()+1);
  const days=(date-Date.parse(first+'T12:00Z'))/86400000;
  return `<div class="tw-date-bar"><button type="button" aria-label="Poprzedni miesiąc" onclick="twDateMonth(-1)">‹</button><b>${new Date(first+'T12:00Z').toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</b><button type="button" aria-label="Następny miesiąc" onclick="twDateMonth(1)">›</button></div>
    <div class="tw-date-grid">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,index)=>{
      const day=workspaceDateOffset(first,index),fits=!bounds||(!bounds[0]||day>=bounds[0])&&(!bounds[1]||day<=bounds[1]);
      return `<button type="button" aria-label="${escAttr(fmtDate(day))}" ${fits?'':'disabled'} onclick="twChooseDate(${twArgs(id,tid,day,proposal,group)})">${index+1}</button>`;
    }).join('')}</div>
    ${!group?`<button type="button" class="tw-link" onclick="twChooseDate(${twArgs(id,tid,'',proposal,group)})">Wyczyść termin</button>`:''}`;
}
function twDateMonth(offset){
  if(!twDatePicker)return;
  const date=new Date(twDatePicker.month+'-01T12:00Z');date.setUTCMonth(date.getUTCMonth()+offset);
  twDatePicker.month=date.toISOString().slice(0,7);document.getElementById('tw-date-picker').innerHTML=twDateGrid();
}
function twChooseDate(id,tid,day,proposal,group=''){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!taskWorkspaceCanEdit(idea)||t.ukonczone||!proposal&&!twCanChange(idea,t)||day&&workspaceDateKey(day)!==day)return;
  if(group==='none'&&day||group&&group!=='none'&&(!day||twDeadGroup({...t,deadline:day},workspaceDateKey(new Date()))!==group))return;
  closeAppModal();
  if(proposal)return twPropose(idea,t,{group:'date',key:day,viewId:twView(idea).id});
  twSaveDeadline(idea,t,day);
}
function twSaveDeadline(idea,t,day){
  t.deadline=t.termin=day;taskActivity(t,'Zmieniono termin: '+(day?fmtDate(day):'bez terminu'));queuePersistence();twRefresh(idea.id);
}
let twCreateTarget=null;
const twCreateBefore=openWorkspaceTaskCreate;
function twReplaceSelect(id,label){
  const select=document.getElementById(id);
  if(!select)return;
  const choices=[...select.options].map(option=>[option.value,option.text]);
  const input=document.createElement('input');
  Object.assign(input,{type:'hidden',id,value:select.value});
  select.replaceWith(input);
  const component=document.createElement('div');component.className='tw-modal-select';
  component.innerHTML=twDropdown(label,input.value,choices,value=>`twChooseModalOption(this,${twArgs(id,value)})`);
  input.after(component);
}
function twChooseModalOption(button,id,value){
  const input=document.getElementById(id);
  if(!input)return;
  input.value=value;
  const details=button.closest('details'),summary=details.querySelector('summary');
  details.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  summary.querySelector('b').textContent=button.textContent;
  details.open=false;summary.focus();
}
openWorkspaceTaskCreate=function(...args){
  twCreateTarget=null;
  const result=twCreateBefore(...args);
  twReplaceSelect('workspace-task-project','Projekt');
  return result;
};
const twTaskMaterialBefore=openWorkspaceTaskMaterial;
openWorkspaceTaskMaterial=function(...args){
  const result=twTaskMaterialBefore(...args);
  twReplaceSelect('itw-task-document','Dokument');
  return result;
};
function twCreateIn(id,group,key){
  const idea=ideas.find(idea=>idea.id===id);if(!idea||!taskWorkspaceCanEdit(idea))return;
  openWorkspaceTaskCreate(id,group==='project'?key:'');
  twCreateTarget={id,group,key,viewId:twView(idea).id};
}
const twAddBefore=addTask;
addTask=function(id){
  const idea=ideas.find(item=>item.id===id),before=new Set((idea?.tasks||[]).map(task=>task.id));
  const result=twAddBefore(id),created=idea?.tasks?.find(task=>!before.has(task.id));
  if(created&&twCreateTarget?.id===id){
    const target=twCreateTarget;twCreateTarget=null;
    const view=twViews(idea).find(item=>item.id===target.viewId);
    if(view&&(target.group==='custom'||target.group==='deadline'&&target.key!=='none'||target.group==='person'&&target.key))twApplyMove(idea,created,view,target.group,target.key);
  }
  return result;
};

function twChatContact(idea,task){
  return {key:'idea-task:'+idea.id+':'+encodeURIComponent(task.id),name:twTitle(task),type:'idea-task',ideaId:idea.id,taskId:task.id,ini:'✓'};
}
function twChatRecord(key){
  const match=String(key||'').match(/^idea-task:(\d+):(.+)$/);
  if(!match)return null;
  let tid;try{tid=decodeURIComponent(match[2]);}catch{return null;}
  const {idea,t}=twFindTask(Number(match[1]),tid);
  return t&&canAccessTw(idea)&&!isPrivateIdeaDraft(idea)&&isActiveProjectMember(idea)?{idea,t}:null;
}
function twMessages(idea,task){
  if(!twChatRecord(twChatContact(idea,task).key))return [];
  const legacy=[];
  const visit=(thread,posts)=>{for(const post of posts||[]){
    const date=parsePlDateTime(post.kiedy),time=String(post.kiedy||'').match(/(?:^|\s)([0-2]?\d):([0-5]\d)/);
    if(date&&time)date.setHours(Number(time[1]),Number(time[2]));
    const id='legacy:'+thread.id+':'+post.id;
    legacy.push({id,by:post.osoba,text:post.tekst||'',at:date?.toISOString()||'',files:post.pliki||[],reactions:post.reakcje||{},...task.workspaceLegacyChatMeta?.[id]});
    visit(thread,post.odpowiedzi);
  }};
  for(const thread of task.watki||[])visit(thread,thread.posty);
  return [...legacy,...(task.workspaceMessages||[])].sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));
}
function twUnread(idea,task){
  const read=chatSetting(twChatContact(idea,task),'readAt')||'';
  return twMessages(idea,task).filter(message=>message.by!==MY_NAME&&message.at&&message.at>read).length;
}
function twOpenChat(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t)return;
  const c=twChatContact(idea,t);if(!twChatRecord(c.key))return;
  chatSetting(c,'readAt',[new Date().toISOString(),...twMessages(idea,t).map(message=>message.at||'')].sort().at(-1));
  openDiscoverChat(c.key);
  twRoot(id)?.querySelectorAll('.tw-chat').forEach(button=>{if(button.getAttribute('aria-label')?.includes('nieprzeczytane')){button.setAttribute('aria-label','Rozmowa o zadaniu');[...button.childNodes].filter(node=>node.nodeType===3).forEach(node=>node.remove());}});
}
const twContactsBefore=discoverChatContacts;
discoverChatContacts=function(){
  const rows=twContactsBefore();
  const keys=[...new Set([discoverChatUI.active,...(discoverChatUI.minimized||[])])];
  for(const key of keys){
    const record=twChatRecord(key);
    if(record&&!rows.some(row=>row.key===key))rows.push(twChatContact(record.idea,record.t));
  }
  return rows;
};
const twMessagesBefore=discoverChatMessages;
discoverChatMessages=function(contact){
  if(contact.type!=='idea-task')return twMessagesBefore(contact);
  const record=twChatRecord(contact.key);
  return record?twMessages(record.idea,record.t):[];
};
const twPersistChatBefore=persistChatMessages;
persistChatMessages=function(contact,rows){
  if(contact.type!=='idea-task')return twPersistChatBefore(contact,rows);
  const record=twChatRecord(contact.key);
  if(!record||record.t.ukonczone)return;
  const metadata=record.t.workspaceLegacyChatMeta||={};
  for(const row of rows.filter(row=>String(row.id).startsWith('legacy:'))){
    metadata[row.id]={reactions:row.reactions||{},readBy:row.readBy||[],readAt:row.readAt||{}};
  }
  record.t.workspaceMessages=rows.filter(row=>!String(row.id).startsWith('legacy:')).map(row=>row.id?row:{...row,id:crypto.randomUUID()});
  queuePersistence();
};
const twProjectSettingsBefore=renderProjectSettingsTab;
renderProjectSettingsTab=function(idea,id){
  const html=twProjectSettingsBefore(idea,id);
  if(!twCanSetStructure(idea))return html;
  return html+`<section class="tw-settings"><h3>Wspólna tablica zadań</h3><label class="tw-check"><input type="checkbox" ${idea.taskBoardMemberStructure?'checked':''} onchange="twSetStructure(${id},this.checked)"> Członkowie pomysłu mogą zarządzać wspólnymi widokami i kolumnami</label></section>`;
};
function twSetStructure(id,value){
  const idea=ideas.find(idea=>idea.id===id);
  if(twCanSetStructure(idea)){idea.taskBoardMemberStructure=!!value;queuePersistence();}
}
renderIdeaTaskWorkspace=twRender;
const twLegacySelect=taskWorkspaceSelect;
taskWorkspaceSelect=function(id,tid){
  if(!twRoot(id))return twLegacySelect(id,tid);
  if(String(tid).startsWith('project:'))return twSelectProject(id,String(tid).slice(8));
  if(tid)return twOpenTask(id,tid);
  const state=taskWorkspaceState(id);
  if(String(state.selected).startsWith('project:')){state.selected='';return twRefresh(id);}
  twCloseTask(id);
};


const twLegacyDiscussionToggle=toggleTaskDiscussion;
toggleTaskDiscussion=function(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(t&&idea&&twRoot(id)&&twChatRecord(twChatContact(idea,t).key))return twOpenChat(id,tid);
  return twLegacyDiscussionToggle(id,tid);
};
const twLegacyThreadLink=openTaskThreadFromDiscussion;
openTaskThreadFromDiscussion=function(id,tid,threadId){
  const {idea,t}=twFindTask(id,tid);
  if(t&&idea&&twChatRecord(twChatContact(idea,t).key))return twOpenChat(id,tid);
  return twLegacyThreadLink(id,tid,threadId);
};
const twLegacyRefresh=taskWorkspaceRefresh;
taskWorkspaceRefresh=function(id){return twRoot(id)?twRefresh(id):twLegacyRefresh(id);};

const twInitialRoute=parseAppRoute();
if(document.getElementById('s-idea')?.classList.contains('on')&&twInitialRoute.tab==='zadania'&&!twRoot(twInitialRoute.ideaId)){
  openIdea(twInitialRoute.ideaId,true,{fromRoute:true});
}
