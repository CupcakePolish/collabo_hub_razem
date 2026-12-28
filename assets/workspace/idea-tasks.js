const twGroups={status:'Status',custom:'Własne kolumny',deadline:'Termin',person:'Wykonawca'};
const twSorts={manual:'Kolejność na tablicy',deadline:'Termin',name:'Nazwa'};
const twLanes={open:'Do podjęcia',progress:'W toku',done:'Gotowe'};
const twDates={late:'Po terminie',pastDone:'Ukończone z minionym terminem',today:'Dzisiaj',tomorrow:'Jutro',week:'Do końca tygodnia',next:'Następny tydzień',later:'Później',none:'Bez terminu'};
const twColors=['purple','green','blue','orange','gray'];
const twBlank=()=>({id:'default',name:'Tablica zadań',group:'status',sort:'manual',columns:[],positions:{},order:[],filters:{},progress:false});
const twDrag={column:'',task:''};
let twDatePicker=null;
function twArgs(...args){return args.map(value=>escAttr(JSON.stringify(value))).join(',');}
function twIcon(key){
  if(key==='gallery')return tbIcon('arrange');
  const paths={
    expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 4v16"/>',
    grip:'<path stroke-width="3" d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    resize:'<path d="m6 19 13-13m-6 13 6-6"/>',
    dots:'<path d="M4 12h.01M12 12h.01M20 12h.01" stroke-width="3"/>',undo:'<path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-2"/>',history:'<path d="M3 12a9 9 0 1 1 2.6 6.4M3 6v6h6m3-5v5l3 2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',pen:'<path d="m3 17 13-13 4 4L7 21H3Zm10-10 4 4"/>',home:'<path d="m3 10 9-7 9 7v11H3Z M9 21v-7h6v7"/>',box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5Z M3 7l9 5 9-5m-9 5v10m-5-17 10 5"/>',activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',document:'<path d="M5 2h10l5 5v15H5Z M15 2v6h5 M8 13h9m-9 4h9"/>',plus:'<path d="M12 4v16M4 12h16"/>',list:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',board:'<rect x="3" y="8" width="4.5" height="13" rx="1.25"/><rect x="9.75" y="5" width="4.5" height="16" rx="1.25"/><rect x="16.5" y="5" width="4.5" height="12" rx="1.25"/>',filter:'<path d="M3 5h18l-7 8v5l-4 2v-7z"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',chat:'<path d="M20 11a8 8 0 0 1-12 7l-4 2 1-5a8 8 0 1 1 15-4z"/>',file:'<path d="m8 13 6-6a3 3 0 1 1 4 4l-7 7a5 5 0 0 1-7-7l7-7m0 9 5-5"/>',check:'<path d="m5 12 4 4L19 6"/>',person:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m3-12v8m-4-4h8"/>',chevron:'<path d="m6 9 6 6 6-6"/>',skill:'<path d="m3 8 9-5 9 5-9 5zm0 4 9 5 9-5m-18 4 9 5 9-5"/>'};
  return key==='calendar'?IC.cal:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]||'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'}</svg>`;
}
function twActionIcon(key){
  if(key==='gear')return profileGearIcon();
  if(key==='close')return draftHeaderIcon('discard');
  if(key==='more')return typeof imIcon==='function'?imIcon('dots'):twIcon('dots');
  return twIcon(key);
}
function twHint(label,tooltip=label){
  return `aria-label="${escAttr(label)}" data-date-tooltip="${escAttr(tooltip)}" onmouseenter="showBoardDateTooltip(this)" onmouseleave="hideBoardDateTooltip()" onfocus="if(!twRestoringWorkFocus)showBoardDateTooltip(this)" onblur="hideBoardDateTooltip()"`;
}
function twAction(label,icon,action='',{primary=false,submit=false}={}){
  return `<button type="${submit?'submit':'button'}" class="tw-icon tw-action ${primary?'inv-primary':'inv-secondary'}" ${twHint(label)} ${action?`onclick="${action}"`:''}>${twActionIcon(icon)}</button>`;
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
  const group=state.boardGroup||view.group;
  return group===view.group&&Object.hasOwn(twGroups,group)?view:{...view,group:Object.hasOwn(twGroups,group)?group:'status'};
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
  return canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&(task.createdBy===MY_NAME||twTaskOwners(task).includes(MY_NAME)||!task.createdBy&&twCanSetStructure(idea));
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
    if(state.twActor)Object.assign(state,{boardView:'',boardGroup:'',boardFilters:{},boardSort:'',selected:'',modalTask:'',modalFocus:'',search:'',participant:'',mine:false,free:false,status:'',skill:'',skillTermId:'',teamTaskReturn:null});
    state.twActor=actor;
    const mode=twLoad(id,'taskModeV2','gallery');
    state.view=state.participant?'list':['board','list'].includes(mode)?mode:'gallery';
    state.galleryTab='all';
    state.listGroup=twLoad(id,'listGroup','');
    if(!Object.hasOwn(twGroups,state.listGroup))state.listGroup='';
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
  const competencyCatalog=state.skillTermId?duCatalog():null;
  return (idea.tasks||[]).filter(task=>{
    const people=taskWorkspacePeople(task);
    const matches=state.participant&&state.search===state.participant?people.includes(state.participant):
      !query||[task.tytul,task.title,task.opis,task.desc,task.workspaceSummary,...people].join(' ').toLocaleLowerCase('pl').includes(query);
    return matches&&(!state.mine||people.includes(MY_NAME))&&(!state.free||taskWorkspaceCanEdit(idea)&&twUnclaimed(task))&&(!filters.status||taskWorkspaceStatus(task).key===filters.status)&&(!filters.skill||twSkills(task).includes(filters.skill))&&(!state.skillTermId||twTaskCompetencyIds(task,competencyCatalog).has(state.skillTermId));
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
function twSkillTerm(value,terms){
  const legacy=typeof LEGACY_PLATFORM_SKILL_ALIASES==='undefined'?null:LEGACY_PLATFORM_SKILL_ALIASES[duNorm(duUnlevel(value))];
  return duFind(value,'competency',terms)||(legacy?duFind(legacy,'competency',terms):null);
}
function twWorkSkills(work){
  const refs=Array.isArray(work.skillTermIds)?work.skillTermIds:[work.skillTermId,work.competencyId];
  const names=[...new Set(refs.filter(Boolean).flatMap(id=>{
    const term=duRecord(id);
    return term?.category==='competency'?[term.name]:[];
  }))];
  if(names.length)return names;
  const legacy=duUnlevel(work.kompetencja||work.skill||(!Array.isArray(work.skillTermIds)&&work.umiejetnosc)||'');
  return legacy?[twSkillTerm(legacy)?.name||legacy]:[];
}
function twSkills(task){return [...new Set([twWorkSkills(task),...(task.fazy||[]).map(twWorkSkills)].flat())];}
function twTaskCompetencyIds(task,catalog=duCatalog()){
  const ids=new Set(),terms=catalog.rows.filter(term=>term.category==='competency');
  const byId=id=>terms.find(term=>term.id===duResolveId(id,catalog));
  const add=term=>{if(term)ids.add(term.id);};
  for(const work of [task,...(task.fazy||[])]){
    if(Array.isArray(work.skillTermIds)){
      work.skillTermIds.filter(Boolean).forEach(id=>add(byId(id)));
      continue;
    }
    const refs=[work.skillTermId,work.competencyId,...(Array.isArray(work.competencyIds)?work.competencyIds:[])];
    const linked=refs.filter(Boolean).map(byId).filter(Boolean);
    linked.forEach(add);
    if(!linked.length)add(twSkillTerm(work.kompetencja||work.skill||work.umiejetnosc,terms));
    const legacy=[work.skills,work.competencies].flatMap(entries=>Array.isArray(entries)?entries:[]);
    for(const entry of legacy)add(byId(entry?.termId||entry?.id||entry)||twSkillTerm(entry,terms));
  }
  return ids;
}
function twStatusSymbol(key){return key==='done'?twIcon('check'):'';}
function twStatusIndicator(key){return `<span class="tw-status-icon ${key}" aria-hidden="true">${twStatusSymbol(key)}</span>`;}
function twOpenTeamTasks(id,termId,status){
  const idea=ideas.find(row=>row.id===id),term=duRecord(termId);
  if(!canAccessTw(idea)||term?.category!=='competency'||!Object.hasOwn(twLanes,status))return;
  twMode(id);
  const state=taskWorkspaceState(id),keyList=['view','search','participant','mine','free','status','skill','skillTermId','selected','modalTask','createTask','historyTask','editTask','thPreview'];
  state.teamTaskReturn={scroll:document.querySelector('#idea-body .idea-team-cards')?.scrollTop||0,termId:term.id,status,
    state:Object.fromEntries(keyList.map(key=>[key,state[key]]))};
  Object.assign(state,{view:'list',search:'',participant:'',mine:false,free:false,status,skill:'',skillTermId:term.id,selected:'',modalTask:'',createTask:null,historyTask:'',editTask:null,thPreview:null});
  idea.viewTab='zadania';idea.openDoc=null;idea.invitationPage=false;
  openIdea(id,true,{replaceRoute:false});
  twRoot(id)?.querySelector('.tw-team-return')?.focus({preventScroll:true});
}
function twRestoreTeamTaskView(idea){
  const state=taskWorkspaceState(idea.id),previous=state.teamTaskReturn;
  if(!previous||idea.viewTab!=='zespol')return;
  Object.assign(state,previous.state);delete state.teamTaskReturn;
  requestAnimationFrame(()=>{
    const list=document.querySelector('#s-idea.on #idea-body .idea-team-cards');
    if(!list)return;
    list.scrollTop=previous.scroll;
    [...list.querySelectorAll('[data-team-task-term]')].find(button=>button.dataset.teamTaskTerm===previous.termId&&button.dataset.teamTaskStatus===previous.status)?.focus({preventScroll:true});
  });
}
function twTeamTaskFilters(idea,state){
  const term=state.skillTermId&&duRecord(state.skillTermId),status=state.status;
  if(!state.teamTaskReturn&&!term)return '';
  const controls=[
    term&&[term.name,'skillTermId'],status&&[status==='done'?'Ukończone':twLanes[status],'status']
  ].filter(Boolean).map(([label,key])=>`<button type="button" class="tw-chip" ${twHint('Usuń filtr: '+label)} onclick="twFilter(${twArgs(idea.id,key,'')})">${escHtml(label)} ${twActionIcon('close')}</button>`).join('');
  return `<div class="tw-team-task-filters" aria-label="Aktywne filtry">
    ${state.teamTaskReturn?`<button type="button" class="tw-link tw-team-return" onclick="switchIdeaTab(${idea.id},'zespol')">Wróć do zespołu</button>`:''}${controls}
  </div>`;
}
function twTaskOwners(task){
  return [...new Set([task.assignedTo,...(task.assignees||[])].filter(Boolean))];
}
function twPhasePeople(phase){return [...new Set([...(phase.wlasciciele?.length?phase.wlasciciele:[phase.wlasciciel]),...(phase.wspolpracownicy||[])].filter(Boolean))];}
function twPeopleAcrossPhases(phases){
  return [...new Set(phases.flatMap(twPhasePeople).filter(Boolean))];
}
function twCarryTaskAssignments(task,previousPhases){
  const next=task.fazy||[];
  if(!previousPhases.length&&next.length){
    const first=next[0],people=[...new Set([...twPhasePeople(first),...twTaskOwners(task)])];
    Object.assign(first,{wlasciciel:people[0]||null,wlasciciele:people.slice(0,1),wspolpracownicy:people.slice(1)});
    task.phaseAssignmentsFromTask=true;
  }else if(previousPhases.length&&!next.length){
    const legacy=task.phaseAssignmentsFromTask?[]:twTaskOwners(task);
    const people=[...new Set([...twPeopleAcrossPhases(previousPhases),...legacy])];
    Object.assign(task,{assignedTo:people[0]||null,assignees:people});
    delete task.phaseAssignmentsFromTask;
  }
}
function twArchiveTaskPhases(task){
  const phases=task.fazy||[];
  if(!phases.length)return;
  const merge=(existing,added,key)=>{
    const entries=new Map((existing||[]).map(item=>[key(item),item]));
    for(const item of added)if(!entries.has(key(item)))entries.set(key(item),item);
    return [...entries.values()];
  };
  const people=taskWorkspacePeople(task);
  const skills=[...twTaskCompetencyIds(task)];
  const phaseResults=phases.flatMap(twResultItems);
  const status=taskComputedStatus(task);
  task.archivedPhases=merge(task.archivedPhases,phases,phase=>phase.id);
  Object.assign(task,{fazy:[],assignedTo:people[0]||null,assignees:people,
    workTimeline:true,workStatus:status==='w_toku'?'progress':'open'});
  if(skills.length){
    task.skillTermIds=skills;
    task.skillTermId=skills[0];
  }
  task.materialDocs=[...new Set([...(task.materialDocs||[]),...phases.flatMap(phase=>phase.materialDocs||[])])];
  task.pliki=merge(task.pliki,phases.flatMap(phase=>[...(phase.pliki||[]),...(phase.postep||[]).flatMap(update=>update.pliki||[]),...twResultFiles(phase)]),
    file=>file.id||JSON.stringify(file));
  task.resources=merge(task.resources,phases.flatMap(phase=>phase.resources||[]),item=>item.kind+':'+item.id);
  task.links=merge(task.links,phases.flatMap(phase=>phase.links||[]),item=>item.url);
  task.checklist=merge(task.checklist,phases.flatMap(phase=>phase.checklist||[]),item=>item.id||item.title);
  if(phaseResults.length)task.results=[...(Array.isArray(task.results)?task.results:task.results?[task.results]:[]),...phaseResults];
  delete task.phaseAssignmentsFromTask;
}
function twSupportSlots(work,phase=false){
  if(work.ukonczone||work.stan==='zrobiona'||work.support?.enabled===false)return 0;
  const people=phase?twPhasePeople(work):twTaskOwners(work);
  if(work.support?.enabled)return Math.max(0,Number(work.support.count||0)-people.length);
  return people.length?0:1;
}
function twJoinTargets(task,name=MY_NAME){
  if(task.ukonczone)return [];
  return twSupportSlots(task)>0&&!taskWorkspacePeople(task).includes(name)&&
    !(task.joinRequests||[]).some(request=>request.person===name&&request.status==='pending')?[null]:[];
}
function twSupportTarget(task){
  const targets=twJoinTargets(task);
  if(!targets.length)return null;
  return {phase:targets[0]};
}
function twUnclaimed(task){return twJoinTargets(task).length>0;}
function twProgress(task){
  const total=(task.fazy||[]).length,done=(task.fazy||[]).filter(phase=>phase.stan==='zrobiona').length;
  return {total,done};
}
function twLanesFor(idea,rows,view,group,today=workspaceDateKey(new Date())){
  if(!group)return [{id:'all',name:'',tasks:rows}];
  const people=[...new Set([...(participantsOf(idea)||[]),...rows.flatMap(taskWorkspacePeople)])].sort((a,b)=>a.localeCompare(b,'pl'));
  const choices=group==='status'?Object.entries(twLanes):group==='deadline'?Object.entries(twDates).filter(([key])=>key!=='pastDone'||rows.some(task=>twDeadGroup(task,today)===key)):group==='person'?
    [['', 'Bez wykonawcy'],...people.map(name=>[name,name])]:
    [['','Nieprzypisane'],...(view.columns||[]).map(column=>[column.id,column.name,column.color,column])];
  const matches=(task,key)=>{
    if(group==='status')return taskWorkspaceStatus(task).key===key;
    if(group==='deadline')return twDeadGroup(task,today)===key;
    if(group==='person'){const names=taskWorkspacePeople(task);return key?names.includes(key):!names.length;}
    const pos=view.positions?.[task.id];return ((view.columns||[]).some(column=>column.id===pos)?pos:'')===key;
  };
  return choices.map(([id,name,color,column],index)=>({id,name,color:twColors.includes(color)?color:twColors[index%twColors.length],column,tasks:rows.filter(task=>matches(task,id))}));
}
function twFitMenu(menu){
  const content=menu.querySelector(':scope > .tw-menu-content');
  if(!content)return;
  content.style.removeProperty('--tw-menu-inline-offset');
  content.style.removeProperty('--tw-menu-block-offset');
  content.style.removeProperty('--tw-menu-max-width');
  content.style.removeProperty('--tw-menu-max-height');
  if(!menu.open||getComputedStyle(content).position!=='absolute')return;
  const panel=menu.closest('.tg-scroll,.tw-list-scroll,.tw-detail-scroll,.tw-modal,.tw-history-panel,.tw-board,.tw-compare');
  const bounds=panel?.getBoundingClientRect();
  const left=Math.max(0,bounds?.left??0)+6,right=Math.min(window.innerWidth,bounds?.right??window.innerWidth)-6;
  const top=Math.max(0,bounds?.top??0)+6,bottom=Math.min(window.innerHeight,bounds?.bottom??window.innerHeight)-6;
  const anchor=menu.querySelector('summary').getBoundingClientRect();
  const below=Math.max(0,bottom-anchor.bottom-5),above=Math.max(0,anchor.top-top-5);
  content.style.setProperty('--tw-menu-max-width',Math.max(0,right-left)+'px');
  const up=content.scrollHeight+14>below&&above>below;
  content.style.setProperty('--tw-menu-max-height',Math.max(0,up?above:below)+'px');
  const box=content.getBoundingClientRect();
  content.style.setProperty('--tw-menu-inline-offset',(Math.max(left,Math.min(box.left,right-box.width))-box.left)+'px');
  if(up)content.style.setProperty('--tw-menu-block-offset',(anchor.top-5-box.height-box.top)+'px');
}
function twMenu(label,button,content,extra='',summaryClass='',{hint=true}={}){
  return `<details class="tw-menu ${extra}" ontoggle="twFitMenu(this)" onkeydown="if(event.key==='Escape'&&this.open){event.stopPropagation();this.open=false;this.querySelector('summary').focus()}" onfocusout="if(!this.contains(event.relatedTarget))this.open=false"><summary ${summaryClass?`class="${summaryClass}"`: ''} ${label?(hint?twHint(label):`aria-label="${escAttr(label)}"`):''}>${button}</summary><div class="tw-menu-content">${content}</div></details>`;
}
function twOption(label,action,selected=false){return `<button type="button" aria-pressed="${selected}" onclick="${action}">${escHtml(label)}</button>`;}
function twDropdown(label,current,choices,action,{hint=true}={}){
  return twMenu(hint?label:'',`${escHtml(label)}: <b>${escHtml(choices.find(([id])=>id===current)?.[1]||'—')}</b>${twIcon('chevron')}`,choices.map(([value,name])=>twOption(name,action(value),value===current)).join(''));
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
  if(key==='skill')state.skillTermId='';
  if(key==='search')delete state.participant;
  if(key==='view'){if(value==='gallery'){state.mine=false;state.free=false;}state.modalTask='';delete state.editTask;twStore(id,'taskModeV2',value);}
  if(key==='listGroup')twStore(id,'listGroup',value);
  twRefresh(id,key==='search');
}
function twToolbar(idea,state,view,part="all"){
  const {id}=idea,board=twMode(id)==='board',args=twArgs(id);
  const skills=[...new Set((idea.tasks||[]).flatMap(twSkills))].sort((a,b)=>a.localeCompare(b,'pl'));
  const filters=board?{...view.filters,...state.boardFilters}:state;
  const sort=board?state.boardSort||view.sort:state.listSort||'manual';
  const filterBody=twDropdown('Status',filters.status||'',[['','Wszystkie'],...Object.entries(twLanes)],key=>`twFilter(${twArgs(id,'status',key)})`,{hint:false})+
    twDropdown('Kompetencje',filters.skill||(state.skillTermId?duRecord(state.skillTermId)?.name:'')||'',[['','Wszystkie'],...skills.map(name=>[name,name])],name=>`twFilter(${twArgs(id,'skill',name)})`,{hint:false})+
    (state.view==='gallery'?'':twDropdown('Sortowanie',sort,Object.entries(twSorts),key=>`twFilter(${twArgs(id,board?'boardSort':'listSort',key)})`,{hint:false}))+
    (board?twDropdown('Zakres',state.mine?'mine':state.free?'free':'all',[['all','Wszystkie'],['mine','Moje'],['free','Do dołączenia']],key=>`twQuickFilter(${twArgs(id,key)})`):'');
  const filterCount=[filters.status,filters.skill||state.skillTermId,board&&(state.mine||state.free)].filter(Boolean).length;
  const filtersMenu=twMenu(filterCount?`Filtry · aktywne: ${filterCount}`:'Filtry',resourceReferenceControlIcon('filter')+(filterCount?`<small class="tw-filter-count">${filterCount}</small>`:''),filterBody,'tw-filter-popover tw-action-menu'+(filterCount?' tw-action-active':''),'',{hint:false});
  const add=taskWorkspaceCanEdit(idea)?ideaAddButton('Dodaj zadanie',`openWorkspaceTaskCreate(${args})`):'';
  const controls=`<h2>Zadania</h2><nav class="tw-mode" aria-label="Widok zadań">${[['gallery','Galeria'],['list','Lista'],['board','Tablica']].map(([key,label])=>`<button type="button" ${twHint(label)} aria-pressed="${state.view===key}" onclick="twFilter(${twArgs(id,'view',key)})">${twIcon(key)}</button>`).join('')}</nav>`;
  const search=`<label class="itw-search global-search-form">${twIcon('search')}<input class="global-search-input tw-search" type="search" aria-label="Szukaj zadań" placeholder="Szukaj zadań" value="${escAttr(state.search||'')}" oninput="twFilter(${twArgs(id,'search')},this.value)"></label>${filtersMenu}`;
  if(part==='search')return search;
  return `<header class="tw-toolbar">${controls}${part==='all'?filtersMenu:''}${add}</header>`;
}
function twChecklistCount(task){
  const rows=(task.workHiddenTiles?.includes('checklist')?[]:task.checklist||[]).concat(
    (task.workElements||[]).filter(row=>row.type==='checklist').flatMap(row=>row.rows||[]));
  const notes=[...(task.workElements||[]).filter(r=>r.type==='note').map(r=>r.richNote),task.workTileMetadata?.materials?.richNote];
  for(const note of notes)for(const part of [note,...(note?.parts||[])]){
    for(const match of (part?.html||'').matchAll(/<li\b[^>]*\bdata-tb-step="(open|done)"/g))rows.push({done:match[1]==='done'});
  }
  return rows.length?`${rows.filter(row=>row.done).length}/${rows.length}`:'';
}
function twCard(idea,task,state,board,view){
  const id=idea.id,args=twArgs(id,task.id),status=taskWorkspaceStatus(task),selected=String(task.id)===String(state.selected);
  const date=twTaskDeadline(task,status);
  const attachments=taskWorkspaceMaterialCount(idea,task);
  const count=twMessages(idea,task).length,check=twChecklistCount(task);
  const canEdit=twCanChange(idea,task)&&!task.ukonczone;
  const mayMove=board&&(isActiveProjectMember(idea)||view?.private&&view.group==='custom'&&twCanStructure(idea,view));
  const statusMark=twStatusSymbol(status.key);
  const dateText=date?(board?twIcon('calendar'):'')+escHtml(date.label):'Bez terminu';
  const people=taskWorkspacePeople(task);
  const joinable=taskWorkspaceCanEdit(idea)&&twUnclaimed(task);
  const joinLabel='Dołącz do zadania',joinAction=`twJoinTask(${args})`;
  if(!board)return `<article class="tw-card ${selected?'on':''}" data-tw-task="${escAttr(task.id)}" onclick="if(!event.target.closest('button,a'))twOpenTask(${args},this)">
    <button type="button" class="tw-card-open" aria-current="${selected}" aria-label="${escAttr(twTitle(task))}" onclick="twOpenTask(${args},this)">
      <span class="tw-status-icon ${status.key}" title="${status.label}" aria-hidden="true">${statusMark}</span>
      <span class="tw-card-copy">
        <span class="tw-card-title">${escHtml(twTitle(task))}</span>
        <span class="tw-card-meta tw-list-meta"><span class="${date?.tone||''}" title="${escAttr(date?.exact||'')}">${dateText}</span></span>
      </span>
    </button>
    ${people.length?`<div class="tw-list-people">${twCompactNames(people.map(twPerson))}</div>`:''}
    ${joinable?`<button class="tw-take-task tw-card-support" type="button" onclick="${joinAction}">${joinLabel}</button>`:''}
  </article>`;
  return `<article class="tw-card ${selected?'on':''}" data-tw-task="${escAttr(task.id)}" onclick="if(!event.target.closest('button,a,input,summary,.tw-menu-content'))twOpenTask(${args},this)" ${mayMove?`draggable="true" ondragstart="twDragTask(event,${args})" ondragend="twClearDrag()" ondragover="twHoverDrop(event,this)" ondrop="twDropBefore(event,${args})"`:''}>
    ${canEdit?`<button class="tw-status-icon ${status.key}" type="button" title="${status.label}" aria-label="${status.label}" onclick="twOpenTask(${args},this)">${statusMark}</button>`:`<span class="tw-status-icon ${status.key}" title="${status.label}" aria-label="${status.label}">${statusMark}</span>`}
    <div class="tw-card-copy"><button type="button" class="tw-card-title" aria-current="${selected}" onclick="twOpenTask(${args},this)">${escHtml(twTitle(task))}</button>
      <div class="tw-card-meta">${people.length?twCompactNames(people.map(twPerson)):''}${date?canEdit?`<button type="button" class="${date.tone}" title="${escAttr(date.exact)}" onclick="twEditBoardTaskDate(${args})">${dateText}</button>`:`<span class="${date.tone}" title="${escAttr(date.exact)}">${dateText}</span>`:''}
      ${count?`<button type="button" title="Otwórz rozmowę" aria-label="Otwórz rozmowę, wiadomości: ${count}" onclick="twOpenChat(${args})">${twIcon('chat')}${count}</button>`:''}
      ${attachments?`<span title="Załączniki">${twIcon('file')}${attachments}</span>`:''}
      ${check?`<span title="Lista kontrolna">${twIcon('check')}${check}</span>`:''}
      ${joinable?`<button class="tw-take-task" type="button" onclick="${joinAction}">${joinLabel}</button>`:''}</div>
    </div>
    ${board?`<div class="tw-card-end">${mayMove?twMenu('Opcje zadania',twActionIcon('more'),twOption('Przenieś do…',`twMovePicker(${args})`)+(canEdit?twOption('Edytuj termin',`twEditBoardTaskDate(${args})`)+twOption('Zaproś wykonawcę',`twInvite(${args})`):'')) :''}</div>`:''}
  </article>`;
}
function twTaskDraft(id,tid){
  const draft=taskWorkspaceState(id).editTask;
  return draft?.taskId===tid&&draft.owner===currentUserSubject()?draft:null;
}
const twSetupFields=new Set(['title','opis','deliverable','tytul','expected','deadline','estymata','people','skill','dependencies','support']);
function twCanSetup(idea,task){
  return !!task&&!task.ukonczone&&!projectWorkLocked(idea)&&(twCanChange(idea,task)||
    canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&(task.fazy||[]).some(phase=>twPhasePeople(phase).includes(MY_NAME)));
}
function twSetupDraft(idea,task){return twCanSetup(idea,task)?twTaskDraft(idea.id,task.id):null;}
function twCanStageField(context,pid,field){
  const {draft,structure,work,setupPhase}=context;
  if(!draft||pid&&!setupPhase||field==='support'||field==='people'&&(!pid&&twDraftPhases(context.t,draft).length))return false;
  return structure||!!pid&&work&&!['people','dependencies','support','tytul'].includes(field);
}
function twDraftPhases(task,draft){
  if(!draft)return task.fazy||[];
  const current=new Map((task.fazy||[]).map(phase=>[phase.id,phase]));
  const order=[...(draft.order||current.keys()),...[...current.keys()].filter(id=>draft.order&&!draft.order.includes(id)&&!draft.removed.has(id))];
  return order.flatMap(id=>{
    const phase=current.get(id)||draft.added.get(id);
    return phase&&!draft.removed.has(id)?[{...phase,...draft.phases.get(id)}]:[];
  });
}
function twStagePhaseOrder(task,draft){draft.order=twDraftPhases(task,draft).map(phase=>phase.id);return draft.order;}
function twDateMarkup(date,label){
  if(!date)return escHtml(label||'Bez terminu');
  return boardRelativeTimeHTML(label||date.label,date.exact,'board-relative-time tw-date-label')
    .replace('<time ','<time ontouchend="showBoardDateTooltip(this)" ');
}
function twCompactNames(items){
  if(!items.length)return '';
  return `<tw-compact-names>${items.map(item=>`<span class="tw-name-item">${item}</span>`).join('')}<button type="button" class="tw-link tw-names-more" aria-expanded="false" hidden>Więcej</button></tw-compact-names>`;
}
if(typeof customElements!=='undefined'){
  customElements.define('tw-compact-names',class extends HTMLElement{
    connectedCallback(){
      this.resizeObserver=new ResizeObserver(()=>this.fitNames());
      this.resizeObserver.observe(this);
      this.addEventListener('click',this.toggleNames);
    }
    disconnectedCallback(){
      this.resizeObserver?.disconnect();
      this.removeEventListener('click',this.toggleNames);
    }
    toggleNames(event){
      const button=event.target.closest('.tw-names-more');
      if(!button)return;
      event.stopPropagation();
      const expanded=button.getAttribute('aria-expanded')==='true';
      button.setAttribute('aria-expanded',String(!expanded));
      this.fitNames();
      if(button.hidden)this.querySelector('.tw-name-item a')?.focus();
    }
    fitNames(){
      const items=[...this.querySelectorAll('.tw-name-item')],button=this.querySelector('.tw-names-more');
      if(!button||!items.length||!this.clientWidth)return;
      items.forEach(item=>{item.hidden=false;});
      if(button.getAttribute('aria-expanded')==='true'){
        button.hidden=false;button.textContent='Zwiń';return;
      }
      button.hidden=true;
      const lines=[...new Set(items.map(item=>item.offsetTop))];
      if(lines.length<=2)return;
      let shown=items.findIndex(item=>item.offsetTop>lines[1]);
      items.slice(shown).forEach(item=>{item.hidden=true;});
      button.hidden=false;
      button.textContent=`+${items.length-shown} więcej`;
      while(shown>0&&button.offsetTop>lines[1]){
        items[--shown].hidden=true;
        button.textContent=`+${items.length-shown} więcej`;
      }
    }
  });
}
function twSkillNames(skills){
  if(!skills.length)return '';
  const terms=dictionaryEntries();
  return twCompactNames(skills.map(name=>{
    const term=twSkillTerm(name,terms);
    if(!term)return escHtml(name);
    const description=term.definition||'Brak opisu w słowniku.';
    return `<span class="board-person-hover-target tw-skill-preview" onkeydown="if(event.key==='Escape'&&this.classList.contains('board-person-hover-open')){event.stopPropagation();cancelBoardPersonHover(this)}">
      <a class="tw-skill-name" href="#dictionary/${encodeURIComponent(term.id)}" aria-description="${escAttr(description)}">${escHtml(term.name)}</a>
      <span class="board-person-hover-card tw-skill-card">
        <span class="tw-skill-picture" aria-hidden="true">${duEntryIcon(term)}</span>
        <span class="tw-skill-copy"><strong>${escHtml(term.name)}</strong><span>${escHtml(description)}</span></span>
      </span>
    </span>`;
  }));
}
function twSkillPicker(work,args='',inline=false){
  const names=twWorkSkills(work);
  const terms=dictionaryEntries().filter(term=>term.category==='competency'&&(term.status==='active'||names.includes(term.name)));
  const options=terms.map(term=>term.name);
  for(const name of names)if(!options.includes(name))options.push(name);
  options.sort((a,b)=>a.localeCompare(b,'pl'));
  return `<details class="tw-skill-picker" ${inline?'':'open'} onfocusout="if(!this.contains(event.relatedTarget))this.open=false"
    onkeydown="if(event.key==='Escape'&&this.open){event.preventDefault();event.stopPropagation();this.open=false;this.querySelector('summary').focus()}">
    <summary><span>${escHtml(names.join(', ')||'Wybierz kompetencje')}</span>${twIcon('chevron')}</summary>
    <div class="tw-skill-options">
      <label class="tw-skill-search">${twIcon('search')}<input type="search" aria-label="Szukaj kompetencji" placeholder="Szukaj kompetencji…" oninput="twSearchSkills(this)" onkeydown="if(event.key==='Enter')event.preventDefault()"></label>
      <div class="tw-skill-choices">${options.map(name=>`<label class="tw-check"><input name="skills" type="checkbox" value="${escAttr(name)}" ${names.includes(name)?'checked':''} onchange="twChangeSkillPicker(this${args?','+args:''})"><span>${escHtml(name)}</span></label>`).join('')}</div>
      <small class="tw-skill-empty" ${options.length?'hidden':''}>Brak pasujących kompetencji.</small>
    </div>
  </details>`;
}
function twReadSkillPicker(picker){
  return [...(picker?.querySelectorAll('input[name=skills]:checked')||[])].map(input=>input.value);
}
function twSearchSkills(input){
  const picker=input.closest('.tw-skill-picker'),query=duNorm(input.value);
  const rows=[...picker.querySelectorAll('.tw-skill-choices>label')];
  for(const row of rows)row.hidden=!duNorm(row.textContent).includes(query);
  picker.querySelector('.tw-skill-empty').hidden=rows.some(row=>!row.hidden);
}
function twChangeSkillPicker(input,id,tid,pid){
  const picker=input.closest('.tw-skill-picker');
  picker.querySelector('summary>span').textContent=twReadSkillPicker(picker).join(', ')||'Wybierz kompetencje';
  if(tid!=null)twStageWorkCompetencies(id,tid,pid,picker);
}
function twPerson(name){
  return typeof thProfile==='function'?thProfile({by:name}):escHtml(name);
}
function twTaskField(idea,task,key,label,value,multiline=false,placeholder=label){
  const draft=twTaskDraft(idea.id,task.id);
  if(!draft||!twCanChange(idea,task)||task.ukonczone||projectWorkLocked(idea))return escHtml(value||'—');
  const current=draft.values[key]??value??'';
  const attrs=`class="tw-edit-field" aria-label="${escAttr(label)}" placeholder="${escAttr(placeholder)}" data-tw-draft-field="${key}"`;
  const save=`twEditTaskValue(${twArgs(idea.id,task.id,key)},this.value)`;
  if(key==='title')return `<span class="tw-title-editor"><span aria-hidden="true">${escHtml(current||label)}</span><textarea rows="1" maxlength="160" required ${attrs}
    onkeydown="if(event.key==='Enter')event.preventDefault()"
    oninput="this.previousElementSibling.textContent=this.value||this.placeholder;${save}">${escHtml(current)}</textarea></span>`;
  return multiline?`<textarea rows="2" ${attrs} oninput="${save}">${escHtml(current)}</textarea>`:`<input ${attrs} oninput="${save}" value="${escAttr(current)}">`;
}
function twDescriptionFiles(task){
  return (task?.pliki||[]).filter(file=>file.descriptionAttachment);
}
function twDescriptionDownload(idea,task,file){
  return `<button type="button" class="project-card-attachment" onclick="twDownloadWorkFile(${twArgs(idea.id,task.id,'',file.id)})">${twIcon('file')}<span>${escHtml(file.nazwa||'Plik')}</span></button>`;
}
function twDescriptionEditorFiles(idea,task,draft){
  const rows=[...twDescriptionFiles(task).filter(file=>!draft.descriptionRemoved?.has(file.id)),...(draft.descriptionFiles||[])];
  const pending=draft.descriptionFiles||[];
  return rows.map(file=>`<span class="project-card-pending-file">${pending.includes(file)?`<b>${escHtml(file.nazwa)}</b>`:twDescriptionDownload(idea,task,file)}
    ${twAction('Usuń załącznik '+file.nazwa,'close',`twRemoveDescriptionFile(this,${twArgs(idea.id,task?.id||'',file.id)})`)}</span>`).join('');
}
function twDescriptionEditor(idea,task,draft,value){
  const id=idea.id,tid=task?.id||'',args=twArgs(id,tid),key='task-description-'+safeId(id+'-'+(tid||'new'));
  const files=twDescriptionEditorFiles(idea,task,draft);
  return richDescriptionEditor(key,value,{
    label:'Opis zadania',placeholder:'Dodaj opis zadania…',name:task?'':'description',
    oninput:task?`twEditTaskValue(${twArgs(id,tid,'opis')},this.value)`:'',
    fileId:key+'-files',onfiles:`twAddDescriptionFiles(this,${args})`,extraClass:'tw-description-editor',
    pending:`<div class="project-card-selected-files ${files?'on':''}" aria-live="polite">${files}</div>`
  });
}
function twDescriptionDraft(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!canAccessTw(idea)||!taskWorkspaceCanEdit(idea))return;
  if(tid&&(!t||t.ukonczone||!twCanChange(idea,t)))return;
  const draft=tid?twTaskDraft(id,tid):taskWorkspaceState(id).createTask;
  if(draft)return {idea,t,draft};
}
function twRefreshDescriptionFiles(control,context){
  const list=control.closest('.tw-description-editor')?.querySelector('.project-card-selected-files');
  if(!list)return;
  list.innerHTML=twDescriptionEditorFiles(context.idea,context.t,context.draft);
  list.classList.toggle('on',!!list.childElementCount);
}
function twAddDescriptionFiles(input,id,tid){
  const context=twDescriptionDraft(id,tid);
  if(!context)return;
  const rows=Array.from(input.files);
  input.value='';
  if(rows.some(file=>file.size>2000000))toast('Maksymalny rozmiar załącznika to 2 MB.','warn');
  (context.draft.descriptionFiles||=[]).push(...rows.filter(file=>file.size<=2000000).map(file=>({
    id:crypto.randomUUID(),nazwa:file.name,kto:MY_NAME,kiedy:TODAY,descriptionAttachment:true,file
  })));
  twRefreshDescriptionFiles(input,context);
}
function twRemoveDescriptionFile(control,id,tid,fileId){
  const context=twDescriptionDraft(id,tid);
  if(!context)return;
  const {t,draft}=context,files=draft.descriptionFiles||[];
  if(files.some(file=>file.id===fileId))draft.descriptionFiles=files.filter(file=>file.id!==fileId);
  else if(twDescriptionFiles(t).some(file=>file.id===fileId))(draft.descriptionRemoved||=new Set()).add(fileId);
  const input=control.closest('.tw-description-editor')?.querySelector('.mb-attach');
  twRefreshDescriptionFiles(control,context);
  input?.focus({preventScroll:true});
}
function twPrepareDescriptionFiles(draft,isCurrent,save){
  const pending=(draft.descriptionFiles||[]).filter(row=>row.file);
  if(!pending.length)return false;
  if(!draft.descriptionReading){
    draft.descriptionReading=Promise.allSettled(pending.map(async row=>{
      const data=await fileAsData(row.file);
      if(!/^data:[^,]*;base64,/i.test(data))throw Error('Nie udało się odczytać pliku: '+row.nazwa);
      row.dane=data;delete row.file;
    })).then(results=>{
      delete draft.descriptionReading;
      if(!isCurrent())return;
      const failure=results.find((result,index)=>result.status==='rejected'&&draft.descriptionFiles.includes(pending[index]));
      if(failure){toast(failure.reason.message,'warn');return;}
      save();
    });
  }
  return true;
}
function twApplyDescriptionFiles(task,draft){
  const entries=task.pliki||[],rows=draft.descriptionFiles||[];
  const kept=entries.filter(file=>!file.descriptionAttachment||!draft.descriptionRemoved?.has(file.id));
  if(kept.length===entries.length&&!rows.length)return false;
  task.pliki=[...kept,...rows];
  return true;
}
function twCloseDescriptionEmoji(){
  document.querySelectorAll?.('body > .emoji-panel.on[id^="epanel-task-description-"]').forEach(closeEmojiPanel);
}

const twWorkModuleTypes={
  table:['Tabela','violet'],
  checklist:['Checklista','violet'],poll:['Sondaż','green'],note:['Notatka','amber'],
  competency:['Kompetencja','teal'],resources:['Potrzeba zasobu','blue'],block:['Blokada','red'],
  consultation:['Konsultacja','violet'],
  deadline:['Termin','violet'],result:['Rezultat','blue']
};
function twWorkModuleIcon(type){
  if(type==='table')return tbIcon('tableGrid');
  const paths={
    competency:'<path d="M3 8l9-5 9 5-9 5zM6 10v6q6 5 12 0v-6m3-2v7"/>',
    checklist:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',
    poll:'<rect x="3" y="14" width="4" height="7" rx="1"/><rect x="10" y="9" width="4" height="12" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>',
    materials:'<path d="M3 19V5h7l3 3h8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    block:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    result:'<path d="M4 22V3m0 1c6-5 10 5 16 0v12c-6 5-10-5-16 0"/>',
    support:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m6 6 3 3m6 6 3 3M6 18l3-3m6-6 3-3"/>',
    consultation:'<circle cx="8" cy="7" r="3"/><circle cx="17" cy="8" r="2.5"/><path d="M2 21v-2a6 6 0 0 1 12 0v2m1-6a5 5 0 0 1 7 4v2"/>',
    dependency:'<path d="m9 15 6-6m-7 3-3 3a4 4 0 1 0 6 6l3-3m-4-12 3-3a4 4 0 1 1 6 6l-3 3"/>',
    blockMenu:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>'
  };
  return paths[type]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[type]}</svg>`:twIcon(({resources:'box',deadline:'calendar',link:'file'})[type]||'document');
}
function twCanLiveWork(idea,task){
  return !!task&&!task.ukonczone&&canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&taskWorkspacePeople(task).includes(MY_NAME);
}
function twWorkTile(type,title,body,actions='',attrs='',titleIsMarkup=false,canvas=false){
  if(canvas){
    const kind=twWorkModuleTypes[type][0];
    if(type==='note'&&body.includes('class="tb-copy')){
      if(!titleIsMarkup)body=body.replace('<div class="tb-copy">',match=>match+tbOldHeading(title));
    }else if(titleIsMarkup)body=title+body;
    else if(title&&title!==kind&&!(type==='checklist'&&title==='Do zrobienia'))
      body=`<h4 class="tb-title">${escHtml(title)}</h4>`+body;
    title=kind;
    titleIsMarkup=false;
  }
  return `<section class="tw-work-tile" data-work-kind="${type}" data-tone="${twWorkModuleTypes[type][1]}" ${attrs}>
    <header class="tw-work-tile-head"><h5>${twWorkModuleIcon(type)}${titleIsMarkup?title:escHtml(title)}</h5>${actions}</header>${body}
  </section>`;
}
function twWorkDraftData(task){
  return JSON.parse(JSON.stringify({
    checklist:task.checklist||[],materialDocs:task.materialDocs||[],pliki:task.pliki||[],
    resources:task.resources||[],links:task.links||[],workElements:twNormalizedRows(task),
    layout:task.workLayout||{},noteText:task.workNoteText||'',legacyResult:task.legacyResult||{},metadata:task.workTileMetadata||{},
    names:task.workTileTitles||{},hidden:task.workHiddenTiles||[],hiddenDocs:task.workHiddenDocs||[]
  }));
}
function twWorkRevision(task){
  const data=twWorkDraftData(task);
  const checklist=rows=>(rows||[]).map(({id,title,person})=>({id,title,person}));
  data.checklist=checklist(data.checklist);
  data.workElements=data.workElements.map(({votes,voteTimes,voteStarted,resolved,rows,...row})=>({...row,rows:checklist(rows)}));
  return JSON.stringify(data);
}
function twActiveWorkDraft(id,tid){
  const draft=taskWorkspaceState(id).workSectionDraft;
  return draft?.taskId===tid&&draft.actor===currentUserSubject()?draft:null;
}
function twWorkDraftContext(id,tid){
  const {idea,t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  if(draft&&twCanLiveWork(idea,t))return {idea,t,draft};
}
function twToggleWorkEdit(id,tid,open,render=true){
  const {idea,t}=twFindTask(id,tid);
  if(open&&!twCanLiveWork(idea,t))return;
  const state=taskWorkspaceState(id);
  if(open){
    const data=twWorkDraftData(t);
    state.workSectionDraft={taskId:tid,actor:currentUserSubject(),revision:twWorkRevision(t),data,removed:[],restoredCount:0,reading:0,undo:[]};
  }else if(twActiveWorkDraft(id,tid))delete state.workSectionDraft;
  if(!render)return;
  twRefresh(id);
  twWorkAreaFocus(id,open?'[data-work-save]':'[data-work-edit]');
}
function twWorkAreaElement(id){
  const root=twRoot(id),panel=root?.querySelector('.tw-modal')||root?.querySelector('.tw-selected-detail');
  return panel?.querySelector('.tw-work-area');
}
let twRestoringWorkFocus=false;
function twWorkAreaFocus(id,selector,card=''){
  const area=twWorkAreaElement(id);
  const owner=card?[...(area?.querySelectorAll('[data-work-card]')||[])].find(el=>el.dataset.workCard===card):area;
  twRestoringWorkFocus=true;
  try{owner?.querySelector(selector)?.focus({preventScroll:true});}
  finally{twRestoringWorkFocus=false;}
}
function twWorkUndoStack(id,tid,create=false){
  const state=taskWorkspaceState(id),key=currentUserSubject()+'|'+tid;
  if(create){
    state.workTileUndo||=new Map();
    if(!state.workTileUndo.has(key))state.workTileUndo.set(key,[]);
  }
  return state.workTileUndo?.get(key);
}
function twRestoreRemovedTile(data,removed){
  if(!removed.row){
    data.hidden=data.hidden.filter(key=>key!==removed.key);
    return;
  }
  if(data.workElements.some(row=>row.id===removed.row.id))return;
  const following=data.workElements.findIndex(row=>removed.following.includes(row.id));
  const preceding=data.workElements.findLastIndex(row=>removed.preceding.includes(row.id));
  data.workElements.splice(following>=0?following:preceding+1,0,removed.row);
}
function twRememberWorkEdit(id,draft,field=''){
  const now=Date.now();
  if(draft.single)tbSchedule(id,draft);
  // Kolejne znaki wpisywane w tym samym polu tworzą jeden krok.
  if(!field||field!==draft.lastField||now-draft.lastInput>1000){
    const {data,removed,restoredCount}=draft;
    draft.undo.push(structuredClone({data,removed,restoredCount}));
    if(draft.undo.length>50)draft.undo.shift();
  }
  draft.lastField=field;
  draft.lastInput=now;
  const button=twWorkAreaElement(id)?.querySelector('[data-work-undo]');
  if(button)button.disabled=false;
}
function twUndoWorkTile(id,tid){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const {draft}=context;
  if(draft.reading)return toast('Trwa wczytywanie załączników.','warn');
  const previous=draft.undo.pop();
  if(previous){
    Object.assign(draft,previous);
  }else{
    const removed=twWorkUndoStack(id,tid)?.at(-1-draft.restoredCount);
    if(!removed)return;
    draft.restoredCount++;
    twRestoreRemovedTile(draft.data,structuredClone(removed));
  }
  draft.lastField='';
  twRefresh(id);
  twWorkAreaFocus(id,'[data-work-undo]:not(:disabled),[data-work-save]');
}
function twWorkRemoval(key,row,rows){
  const index=row?rows.indexOf(row):-1;
  return {key,row,following:index<0?[]:rows.slice(index+1).map(item=>item.id),
    preceding:index<0?[]:rows.slice(0,index).map(item=>item.id)};
}
function twWorkRow(data,key){return data.workElements?.find(row=>'module:'+row.id===key);}
function twPollLocked(row){return !!row?.voteStarted||Object.keys(row?.votes||{}).length>0;}
function twSaveWorkSection(id,tid,silent=false){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const {idea,t,draft}=context,data=silent?structuredClone(draft.data):draft.data;
  if(draft.reading)return toast('Trwa wczytywanie załączników.','warn');
  if(twWorkRevision(t)!==draft.revision)return toast('Elementy zmieniły się w trakcie edycji. Anuluj edycję i otwórz ją ponownie.','warn');
  const preserveChecks=(rows,live)=>rows.filter(row=>row.title.trim()).map(row=>({...row,title:row.title.trim(),done:draft.single?row.done:live?.find(item=>item.id===row.id)?.done??row.done}));
  const workElements=[],before=twWorkDraftData(t);
  if(!twGuardWorkData(t,data,before))return toast('Możesz zmieniać tylko własne kafelki.','warn');
  const editor={by:MY_NAME,actorId:twWorkActorId(MY_NAME),at:new Date().toISOString()};
  let lockedWhileEditing=false;
  for(const row of data.workElements){
    const live=(t.workElements||[]).find(item=>item.id===row.id);
    if(live&&!twOwnTile(t,'module:'+row.id)){workElements.push(live);continue;}
    const next={...row,name:row.name?.trim()||''};
    const changed=!live||twWorkContentChanged(live,next);
    if(changed||row.type==='deadline'||row.pendingNeed){
      if(row.type==='note'&&row.url&&!/^https?:\/\//i.test(safeUserUrl(row.url)))return toast('Podaj poprawny adres URL.','warn');
      if(row.type==='deadline'&&row.day&&(!/^\d{4}-\d{2}-\d{2}$/.test(row.day)||workspaceDateKey(row.day)!==row.day))return toast('Wybierz poprawny termin.','warn');
      if(row.type==='competency'&&row.teamNeed&&(!row.skillName||!row.text?.trim()))return toast('Wybierz kompetencję i opisz, co trzeba zrobić.','warn');
      if(row.type==='resources'&&row.resources?.length&&!row.pendingNeed&&!row.pendingBooking&&!row.reservationId){
        const ref=row.resources?.[0];
        if(!(ref?.kind==='material'?twWorkNeeds(idea).has(ref.id):ref?.kind==='resource'&&idea.sharedResources?.some(item=>String(item.id)===ref.id)))return toast('Wybierz zasób.','warn');
      }
    }
    if(row.type==='poll'){
      if(twPollLocked(live)){
        lockedWhileEditing ||= next.name!==(live.name||'')||next.text!==live.text||
          (row.optionText!==undefined&&row.optionText!==(live.options||[]).join('\n'));
        Object.assign(next,{name:live.name,text:live.text,options:live.options,votes:live.votes,voteTimes:live.voteTimes,voteStarted:true});
        for(const k of ['multiple','anonymous','allowChange','allowOwn','visibility'])next[k]=live[k];
      }else{
        const options=twPollOptions(row.optionText??(row.options||[]).join('\n'));
        next.text=(row.text||'').trim();
        next.incomplete=!next.text||!options;
        if(next.incomplete)next.optionText=row.optionText??(row.options||[]).join('\n');
        next.options=options||[];
      }
      if(!next.incomplete)delete next.optionText;
    }
    if(row.type==='checklist')next.rows=preserveChecks(row.rows||[],live?.rows);
    if(row.type==='block'&&live){
      next.resolved=live.resolved;
      next.resolution=live.resolution;
    }
    if(live&&changed){
      next.edited=editor;
      if(row.type==='result')delete next.review;
    }
    workElements.push(next);
  }
  const stages=workElements.filter(row=>row.type==='competency'&&row.teamNeed&&twOwnTile(t,'module:'+row.id,data)&&
    !t.workElements?.some(old=>old.id===row.id&&old.teamNeed&&old.skillName===row.skillName));
  const bookings=workElements.filter(row=>row.pendingBooking&&twOwnTile(t,'module:'+row.id,data));
  if((stages.length||bookings.length||workElements.some(row=>row.pendingNeed))&&(!isActiveProjectMember(idea)||silent))return;
  let records;
  try{records=bookings.map(row=>tbBookingRecord(idea,t,row.pendingBooking));}
  catch(error){return toast(error.message,'warn');}
  for(const row of stages){
    const skill=row.skillName;
    if(tbRole(idea,skill)||tbRoleVote(idea,skill))continue;
    const cap=projectCapabilityCatalog().find(c=>c.name===skill);
    const lvl=cap?.binary?null:Number(row.level||1);
    publishTeamRole(idea,{role:skill,skill,lvl,skills:[{name:skill,lvl}],task:row.text.trim()});
  }
  records.forEach((record,i)=>{
    const row=bookings[i];row.reservationId=record.id;delete row.pendingBooking;
    (idea.resourceReservations||=[]).push(record);
  });
  for(const row of workElements)if(row.pendingNeed){
    publishTaskNeed(idea,row.pendingNeed);
    delete row.pendingNeed;
  }
  if(twOwnTile(t,'result')&&data.legacyResult.review&&(
      twWorkContentChanged(t.legacyResult||{},data.legacyResult)||before.names.result!==data.names.result))delete data.legacyResult.review;
  if(draft.restoredCount)twWorkUndoStack(id,tid)?.splice(-draft.restoredCount);
  if(draft.removed.length){
    const live=t.workElements||[];
    const stack=twWorkUndoStack(id,tid,true);
    for(const removed of draft.removed){
      const row=removed.row?live.find(item=>item.id===removed.row.id):null;
      if(row||!removed.row)stack.push(twWorkRemoval(removed.key,row,live));
    }
  }
  const checklist=twOwnTile(t,'checklist')?preserveChecks(data.checklist,t.checklist):t.checklist||[];
  for(const [key,previous,current] of [
    ['checklist',before.checklist.map(({id,title})=>({id,title})),checklist.map(({id,title})=>({id,title}))],
    ['materials',[before.materialDocs,before.pliki,before.hiddenDocs,before.metadata.materials?.richNote],[data.materialDocs,data.pliki,data.hiddenDocs,data.metadata.materials?.richNote]],
    ['resources',before.resources,data.resources],['links',before.links,data.links],['result',null,null]
  ]){
    if(!twOwnTile(t,key))continue;
    if(JSON.stringify(previous)!==JSON.stringify(current)||(before.names[key]||'')!==(data.names[key]?.trim()||'')){
      data.metadata[key]={...data.metadata[key],edited:editor};
    }
  }
  Object.assign(t,{
    checklist,materialDocs:data.materialDocs,workNoteText:data.noteText,legacyResult:Object.keys(data.legacyResult).length?data.legacyResult:undefined,
    pliki:data.pliki,resources:data.resources,links:data.links,workElements,
    workTileTitles:Object.fromEntries(Object.entries(data.names).map(([key,name])=>[key,name.trim()]).filter(([,name])=>name)),
    workHiddenTiles:data.hidden,workHiddenDocs:data.hiddenDocs,workLayout:data.layout,workTileMetadata:data.metadata
  });
  if(silent){
    draft.revision=twWorkRevision(t);
    draft.saved=true;
    draft.savedSnapshot=JSON.stringify(twWorkDraftData(t));
    draft.removed=[];draft.restoredCount=0;
    draft.data=twWorkDraftData(t);
    queuePersistence();
    return true;
  }
  delete taskWorkspaceState(id).workSectionDraft;
  twWorkChanged(idea,t,null,'Zmieniono elementy pracy');
  twWorkAreaFocus(id,'[data-work-edit]');
  if(lockedWhileEditing)toast('Pozostałe zmiany zapisano. Sondaż zablokował się po pierwszym głosie.','warn');
}
function twPollOptions(text){
  const options=[...new Set(String(text||'').split('\n').map(option=>option.trim()).filter(Boolean))];
  return options.length>=2&&options.length<=8?options:null;
}
function twWorkDraftField(id,tid,key,field,value){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const {t,draft:{data}}=context,row=twWorkRow(data,key);
  if(!row&&field==='text'&&['materials','result'].includes(key)){
    twRememberWorkEdit(id,context.draft,key+':text');
    if(key==='materials')data.noteText=value;
    else data.legacyResult.text=value;
    return;
  }
  if(row){
    if(row.type==='poll'&&(twPollLocked(row)||twPollLocked((t.workElements||[]).find(item=>item.id===row.id))))return;
    if(!['name','text','output','level','optionText','url','day','time','context','condition','resolution','target','needId','resources'].includes(field)||row[field]===value)return;
    twRememberWorkEdit(id,context.draft,key+':'+field);
    if(field==='needId')delete row.pendingNeed;
    if(field==='resources'){
      delete row.pendingNeed;delete row.pendingBooking;delete row.reservationId;
      const [kind,resourceId]=value.split(':');
      row.resources=resourceId?[{kind,id:resourceId}]:[];
    }else row[field]=value;
  }else if(field==='name'&&['checklist','materials','resources','links','result'].includes(key)){
    twRememberWorkEdit(id,context.draft,key+':name');
    data.names[key]=value;
  }
}
function twWorkDraftCheck(id,tid,key,point,value,action){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const data=context.draft.data,row=twWorkRow(data,key),rows=key==='checklist'?data.checklist:row?.rows;
  if(!rows)return;
  if(action==='add'){
    if(!value.trim())return;
    twRememberWorkEdit(id,context.draft);
    rows.push({id:crypto.randomUUID(),title:value.trim().slice(0,160),done:false});
  }else{
    const index=rows.findIndex(item=>item.id===point);
    if(index<0)return;
    twRememberWorkEdit(id,context.draft,action==='text'?key+':point:'+point:'');
    if(action==='text'){rows[index].title=value;return;}
    rows.splice(index,1);
  }
  twRefresh(id);twWorkAreaFocus(id,'[name=newPoint]',key);
}
function twWorkDraftRemove(id,tid,key){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const {draft}=context,data=draft.data,row=twWorkRow(data,key);
  twRememberWorkEdit(id,draft);
  const removed=twWorkRemoval(key,row,data.workElements);
  if(row)data.workElements=data.workElements.filter(item=>item!==row);
  else if(['checklist','materials','resources','links','result'].includes(key)&&!data.hidden.includes(key))data.hidden.push(key);
  else return;
  draft.removed.push(removed);
  twRefresh(id);twWorkAreaFocus(id,'[data-work-undo]');
}
function twWorkDraftMaterial(id,tid,key,kind,value,remove=false){
  const context=twWorkDraftContext(id,tid);
  if(!context)return;
  const data=context.draft.data,target=key==='materials'?data:key==='result'?data.legacyResult:twWorkRow(data,key);
  if(!target||target!==data&&key!=='result'&&!['note','block','consultation','result','competency'].includes(target.type))return;
  twRememberWorkEdit(id,context.draft);
  if(kind==='doc'){
    if(remove){
      target.materialDocs=(target.materialDocs||[]).filter(doc=>String(doc)!==value);
      if(key==='materials'&&context.idea.docs?.some(doc=>doc.taskId===tid&&String(doc.did)===value)){
        data.hiddenDocs=[...new Set([...data.hiddenDocs,value])];
      }
    }else if(context.idea.docs?.some(doc=>String(doc.did)===value)){
      target.materialDocs=[...new Set([...(target.materialDocs||[]),value])];
      if(key==='materials')data.hiddenDocs=data.hiddenDocs.filter(id=>String(id)!==value);
      if(tbInsertedDoc(id,tid,key,target,'doc:'+value))return;
    }
  }else if(kind==='file'&&remove){
    target.pliki=(target.pliki||[]).filter(file=>file.descriptionAttachment||String(file.id)!==value);
  }
  twRefresh(id);twWorkAreaFocus(id,'input[aria-label="Nazwa kafelka"]',key);
}
async function twWorkDraftFile(input,id,tid,key){
  const context=twWorkDraftContext(id,tid),file=input.files?.[0];
  if(!context||!file)return;
  input.value='';
  if(file.size>2000000)return toast('Maksymalny rozmiar pliku to 2 MB.','warn');
  const {draft}=context,target=key==='materials'?draft.data:key==='result'?draft.data.legacyResult:twWorkRow(draft.data,key);
  if(!target||target!==draft.data&&key!=='result'&&!['note','block','consultation','result','competency'].includes(target.type))return;
  draft.reading++;
  try{
    const dane=await fileAsData(file);
    if(!/^data:[^,]*;base64,/i.test(dane))throw Error();
    if(twWorkDraftContext(id,tid)?.draft!==draft)return;
    if(key!=='result'&&target!==draft.data&&twWorkRow(draft.data,key)!==target)return;
    twRememberWorkEdit(id,draft);
    const attachment={id:crypto.randomUUID(),nazwa:file.name,dane,kto:MY_NAME,kiedy:TODAY};
    (target.pliki||=[]).push(attachment);
    if(!tbPicture(attachment)&&tbInsertedDoc(id,tid,key,target,'file:'+attachment.id))return;
    twRefresh(id);
  }catch{if(twActiveWorkDraft(id,tid)===draft)toast('Nie udało się odczytać pliku.','warn');}
  finally{
    draft.reading--;
    if(!draft.reading&&draft.single&&twActiveWorkDraft(id,tid)===draft)tbSchedule(id,draft);
  }
}
function twWorkChecklistEditor(args,rows){
  return `<div class="tw-module-check-edit">
    ${rows.map(row=>`<div ${twCheckAttrs(args,row)}><input value="${escAttr(row.title)}" maxlength="160" aria-label="Treść punktu" oninput="twWorkDraftCheck(${args},${twArgs(row.id)},this.value,'text')">
    ${twAction('Usuń punkt','close',`twWorkDraftCheck(${args},${twArgs(row.id)},'','remove')`)}</div>`).join('')}
    <form onsubmit="event.preventDefault();twWorkDraftCheck(${args},'',this.elements.newPoint.value,'add')">
      <input name="newPoint" aria-label="Nowy punkt" placeholder="Dodaj krok…" maxlength="160" required>
      ${twAction('Dodaj punkt','plus','',{submit:true})}
    </form>
  </div>`;
}
function twMaterialPickers(docs,args=''){
  const options=docs.map(doc=>`<option value="${escAttr(doc.did)}">${escHtml(doc.title)}</option>`).join('');
  return `<div class="tw-material-tools">
    <button type="button" class="mb-attach tw-material-add" aria-label="Dodaj plik" onclick="this.nextElementSibling.click()">+ plik</button>
    <input hidden type="file" name="file" aria-label="Dodaj plik" onchange="${args?`twWorkDraftFile(this,${args})`:"this.closest('.tw-material-tools').querySelector('output').textContent=this.files[0]?.name||''"}">
    ${options?`<label class="tw-material-add">${twIcon('plus')} Dokument
      <select name="doc" aria-label="Dodaj dokument" onchange="${args?`if(this.value)twWorkDraftMaterial(${args},'doc',this.value)`:"this.closest('.tw-material-tools').querySelector('.tw-selected-doc').textContent=this.value?this.selectedOptions[0].text:''"}">
        <option value="">Wybierz dokument</option>${options}
      </select></label>`:''}
    ${args?'':'<output></output><output class="tw-selected-doc"></output>'}
  </div>`;
}
function twWorkMaterialsEditor(idea,task,work,args,looseDocs=[]){
  const docs=[...new Set([...(work.materialDocs||[]),...looseDocs.filter(id=>!work.hiddenDocs?.includes(String(id)))])].map(id=>[id,(idea.docs||[]).find(doc=>doc.did===id)?.title||'Dokument niedostępny']);
  const flow=twCanvasState(idea.id,task.id)&&twActiveWorkDraft(idea.id,task.id)?.single&&(work.type==='note'||work.noteText!==undefined);
  const files=(work.pliki||[]).filter(file=>!file.inlineNote&&!file.descriptionAttachment&&(!flow||tbPicture(file)||file.id==null));
  if(flow)docs.length=0;
  return `${flow?tbNoteBlocks(idea,task,work,looseDocs,args):''}<div class="tw-module-material-edit">
    ${docs.map(([id,title])=>`<div>${twWorkResult(idea,{materialDocs:[id]},'materials',twPhaseItem)||`<span>${escHtml(title)}</span>`}${twAction('Odłącz dokument','close',`twWorkDraftMaterial(${args},'doc',${twArgs(String(id))},true)`)}</div>`).join('')}
    ${files.map(file=>tbPicture(file)&&twCanvasState(idea.id,task.id)?tbImageView(file,work):`<div>${twPhaseItem('Plik',file.nazwa||file.name||'Plik',file.id!=null?`onclick="twDownloadWorkFile(${twArgs(idea.id,task.id,'',file.id)})"`:'',file.id!=null?'button':'div')}${file.id!=null?twAction('Usuń plik','close',`twWorkDraftMaterial(${args},'file',${twArgs(String(file.id))},true)`):''}</div>`).join('')}
    ${twCanvasState(idea.id,task.id)?tbAttachTools(args,work.type==='note'||work.noteText!==undefined):twMaterialPickers((idea.docs||[]).filter(doc=>!docs.some(([id])=>id===doc.did)),args)}
  </div>`;
}
function twWorkActorId(name){
  const matches=members.filter(member=>member.name===name);
  return matches.length===1?matches[0].id:null;
}

// Ownership follows the account, even after a profile rename.
function twOwnTile(task,key,data){
  if(!task||!key)return false;
  const layout=data?.layout||task.workLayout;
  if(key.startsWith('shared:task:')){
    const subject=layout?.cardOwners?.[key];
    return subject?subject===currentUserSubject():twIsCreator(task);
  }
  if(key.startsWith('shared:')){
    const idea=ideas.find(i=>i.tasks?.includes(task));
    for(const owner of idea?.tasks||[])for(const row of owner.workElements||[]){
      if('shared:'+owner.id+':'+row.id===key)return twIsCreator(row,owner);
    }
    return false;
  }
  if(key.startsWith('module:')){
    const row=twWorkRow(task,key)||(data&&twWorkRow(data,key));
    return !!row&&twIsCreator(row,task);
  }
  const meta=task.workTileMetadata?.[key];
  return meta&&twWorkCreator(task,meta)?twIsCreator(meta,task):twIsCreator(task);
}
function twIsCreator(row,task){
  if(row.createdSubject)return row.createdSubject===currentUserSubject();
  const author=task?twWorkCreator(task,row):{by:row.createdBy,actorId:row.createdById};
  const id=twWorkActorId(MY_NAME);
  if(!author||id==null)return false;
  return author.actorId!=null?String(author.actorId)===String(id):author.by===MY_NAME;
}
function tbOwn(v,key){
  if(!v||!key||v.actor!==currentUserSubject())return false;
  const {idea,t}=twFindTask(v.id,v.tid);
  if(key==='description')return tgCanDescribe(idea,t);
  if(!twCanLiveWork(idea,t))return false;
  if(key.startsWith('section:'))return v.layout[key]?.owner===v.actor;
  return twOwnTile(t,key,twActiveWorkDraft(v.id,v.tid)?.data);
}
function tbOwnedLayout(v,layout){
  const next=structuredClone(v.layout);
  for(const [key,box] of Object.entries(layout))if(tbOwn(v,key)||(box.section&&box.owner===v.actor&&!next[key]))next[key]=structuredClone(box);
  return next;
}
function twGuardWorkData(t,data,before){
  const owned=k=>twOwnTile(t,k,data);
  for(const row of before.workElements){
    const key='module:'+row.id;
    if(owned(key))continue;
    const i=data.workElements.findIndex(r=>r.id===row.id);
    if(i<0)return false;
    data.workElements[i]=structuredClone(row);
  }
  if(data.workElements.some(r=>!twWorkRow(t,'module:'+r.id)&&!owned('module:'+r.id)))return false;
  for(const [key,fields] of Object.entries({checklist:['checklist'],materials:['pliki','materialDocs','hiddenDocs','noteText'],resources:['resources'],result:['legacyResult'],links:['links']})){
    if(owned(key))continue;
    for(const field of fields)data[field]=structuredClone(before[field]);
    for(const group of ['names','metadata']){
      if(Object.hasOwn(before[group],key))data[group][key]=before[group][key];
      else delete data[group][key];
    }
    if(data.hidden.includes(key)!==before.hidden.includes(key))return false;
  }
  for(const group of ['pairs','connections']){
    const protectedEdges=layout=>(layout[group]||[]).filter(([a,b])=>!owned(a)||!owned(b));
    if(JSON.stringify(protectedEdges(before.layout))!==JSON.stringify(protectedEdges(data.layout)))return false;
  }
  return true;
}


function twWorkContentChanged(previous,current){
  const content=row=>[row.multiple,row.anonymous,row.visibility,row.allowOwn,row.allowChange,row.endsAt,row.name||'',row.text||'',row.sheet,row.noteCaption,row.richNote,row.url||'',row.options||[],row.materialDocs||[],row.pliki||[],
    row.skillName,row.level,row.teamNeed,row.output,row.productId,row.reservationId,row.day,row.time,row.taskIds,row.resources,row.needId,row.context,row.condition,row.resolution,
    (row.rows||[]).map(({id,title})=>({id,title}))];
  return JSON.stringify(content(previous))!==JSON.stringify(content(current));
}
function twWorkCreator(task,row){
  if(row.createdBy)return {by:row.createdBy,actorId:row.createdById};
  const activity=(task.aktywnosc||task.history||[]).filter(event=>event.text==='Dodano element pracy'&&event.by);
  const linked=activity.find(event=>event.workElementId===row.id&&event.workElementId!=null);
  if(linked)return {by:linked.by,actorId:linked.actorId};
  const created=Date.parse(row.createdAt);
  if(!Number.isFinite(created))return null;
  // Starszy zapis dodawał wpis historii zaraz po nadaniu kafelkowi daty utworzenia.
  const matches=activity.filter(event=>{
    const delay=Date.parse(event.at)-created;
    return event.workElementId==null&&delay>=0&&delay<=1000;
  });
  return matches.length===1?{by:matches[0].by,actorId:matches[0].actorId}:null;
}
function twWorkTime(at,person,label='',plain=false){
  const exact=at&&boardExactDateLabel(at);
  if(!exact)return '';
  const relative=boardRelativeDateLabel(at),day=workspaceDeadline(new Date(at));
  const when=day?.delta===-1?'wczoraj':day?.delta<=-2&&day.delta>=-6?twCreated(day):
    relative==='teraz'?'przed chwilą':relative.startsWith('za ')?relative:relative+' temu';
  if(plain)return escHtml(label+when);
  return boardRelativeTimeHTML(label+when,[person,exact].filter(Boolean).join(' · '));
}
function twWorkCreatedMarkup(task,row={}){
  const creator=twWorkCreator(task,row)||(!row.id&&task.createdBy?{by:task.createdBy,actorId:task.createdById}:null);
  const people=creator?members.filter(m=>creator.actorId!=null?String(m.id)===String(creator.actorId):m.name===creator.by):[];
  const name=creator?escHtml(creator.by):'Nieznany autor';
  const author=people.length===1
    ?`<a class="tf-author" href="${escAttr(memberHash(people[0].id))}" ${twHint(creator.by+' · Zobacz profil','Zobacz profil')} onclick="hideBoardDateTooltip();if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey){event.preventDefault();openMember(${twArgs(people[0].id)})}">${name}</a>`
    :`<span class="tf-author">${name}</span>`;
  const date=twWorkTime(row.createdAt||(!row.id?task.createdAt||task.date:null),creator?.by)||'<span>Brak daty utworzenia</span>';
  const edited=twWorkTime(row.edited?.at,row.edited?.by,'Edytowano ');
  return `<footer class="tw-work-created">${author}<span class="tf-times">${date}${edited}</span></footer>`;
}
function tbRefreshWorkTimes(footer,task,row){
  const template=document.createElement('template');
  template.innerHTML=twWorkCreatedMarkup(task,row);
  footer.querySelector('.tf-times')?.replaceWith(template.content.querySelector('.tf-times'));
}
function twEditableWorkTile(idea,task,draft,key,type,label,body='',looseDocs=[]){
  const data=draft.data,row=twWorkRow(data,key),args=twArgs(idea.id,task.id,key);
  if(type==='poll'&&draft.single)return twWorkTile('poll','',tpEditor(row,args,twWorkRow(task,key))+twWorkCreatedMarkup(task,row),'',`data-work-card="${escAttr(key)}"`,true,true);
  const locked=row?.type==='poll'&&(twPollLocked(row)||twPollLocked((task.workElements||[]).find(item=>item.id===row.id)));
  const name=row?row.name:data.names[key];
  const title=draft.single?`<textarea class="tb-title" rows="1" aria-label="Tytuł" placeholder="Dodaj tytuł…" maxlength="100" ${locked?'disabled':''} oninput="twWorkDraftField(${args},'name',this.value)">${escHtml(name===label?'':name||'')}</textarea>`:
    `<input aria-label="Nazwa kafelka" placeholder="${escAttr(label)}" maxlength="100" value="${escAttr((row?row.name:data.names[key])||label)}" ${locked?'disabled':''} oninput="twWorkDraftField(${args},'name',this.value)">`;
  const controls=draft.single?'':twAction('Usuń kafelek','close',`twWorkDraftRemove(${args})`);
  if(type==='table')body=tbSheetView(row.sheet,args,!draft.single,false,false,true);
  else if(type==='checklist')body=draft.single?tbChecks(idea,task,key,row?.rows||data.checklist):twWorkChecklistEditor(args,row?.rows||data.checklist);
  else if(key==='materials'||key==='result'){
    const source=key==='materials'?data:data.legacyResult;
    body+=(draft.single&&key==='materials'?tbNoteEditor(args,{name:data.names.materials,text:data.noteText,richNote:data.metadata.materials?.richNote}):twTextField(args,'text','Opis',key==='materials'?data.noteText:source.text))+twWorkMaterialsEditor(idea,task,source,args,looseDocs);
  }
  else if(type==='result'&&row){
    body=`<label>Opis rezultatu<textarea maxlength="1600" rows="2" oninput="twWorkDraftField(${args},'text',this.value)">${escHtml(row.text||'')}</textarea></label>`
      +twWorkMaterialsEditor(idea,task,row,args);
  }
  else if(type==='competency'&&row)body=tbStageEditor(idea,task,row,args);
  else if(type==='resources'&&row)body='';
  else if(row&&['poll','note','consultation','block','deadline'].includes(type)){
    const label=type==='poll'?'Pytanie sondażu':type==='consultation'?'Pytanie':type==='note'?'Treść':'Opis';
    body=`<label>${label}<textarea maxlength="1600" rows="2" ${locked?'disabled':''} oninput="twWorkDraftField(${args},'text',this.value)">${escHtml(row.text||'')}</textarea></label>`;
    if(type==='note'&&draft.single)body=tbNoteEditor(args,row);
    if(type==='poll')body+=`<label>Odpowiedzi, każda w osobnym wierszu<textarea maxlength="600" rows="3" ${locked?'disabled':''} oninput="twWorkDraftField(${args},'optionText',this.value)">${escHtml(row.optionText??(row.options||[]).join('\n'))}</textarea></label>`;
    if(locked)body+='<p class="tw-work-edit-note">Oddano pierwszy głos. Nazwa, pytanie i odpowiedzi są zablokowane.</p>';
  }
  if(row){
    if(type==='note'&&row.url)body+=`<label>Adres URL<input type="url" value="${escAttr(row.url)}" oninput="twWorkDraftField(${args},'url',this.value)"></label>`;
    if(type==='consultation')body+=twTextField(args,'context','Kontekst',row.context);
    if(type==='block')body+=twTextField(args,'condition','Warunek rozwiązania',row.condition);
    if(['note','consultation','block'].includes(type))body+=twWorkMaterialsEditor(idea,task,row,args);
    if(type==='deadline')body=reTemporalField('day','Termin','date',row.day,`twWorkDraftField(${args},'day',this.value)`)+`<label>Godzina (opcjonalnie)<input type="time" value="${escAttr(row.time||'')}" onchange="twWorkDraftField(${args},'time',this.value)"></label>`+body+twDeadlineTasks(idea,task,row,args);
    const option=(value,label,current)=>`<option value="${escAttr(value)}" ${value===current?'selected':''}>${escHtml(label)}</option>`;
    if(draft.single&&(type==='resources'||type==='block'))body+=tbNeedField(idea,row,args);
    else if(type==='resources'||type==='block'){
      const block=type==='block',ref=row.resources?.[0],current=block?row.needId:ref&&ref.kind+':'+ref.id;
      const picker=`<label>${block?'Powiązana potrzeba zasobu':'Zasób lub potrzeba'}<select onchange="twWorkDraftField(${args},'${block?'needId':'resources'}',this.value)">
        <option value="">${block?'Bez powiązania':'Wybierz potrzebę'}</option>
        ${row.pendingNeed?option('material:'+row.pendingNeed.id,row.pendingNeed.name+' · do zgłoszenia',current):''}
        ${[...twWorkNeeds(idea)].map(([key,item])=>option(block?key:'material:'+key,item.name,current)).join('')}
        ${block?'':(idea.sharedResources||[]).map(item=>option('resource:'+item.id,item.name,current)).join('')}</select></label>`;
      body=block?body+picker:picker+`<button type="button" class="tw-link" onclick="twQuickNeed(${args})">Zgłoś nową potrzebę zasobu</button>`;
    }
  }
  return twWorkTile(type,draft.single&&type==='table'?'':title,body+twWorkCreatedMarkup(task,row||(data.metadata[key]||{})),controls,`data-work-card="${escAttr(key)}"`,true,!!draft.single);
}
function twWorkTileChecks(idea,task,rows,editable,key='',view=twCanvasState(idea.id,task.id)){
  const box=view?.layout[key?'module:'+key:'checklist'];
  const count=rows.filter(r=>r.done).length;
  if(box?.doneLast)rows=[...rows].sort((a,b)=>Number(!!a.done)-Number(!!b.done));
  const progress=rows.length&&box?.progress?`<progress class="tb-progress" aria-label="Ukończone kroki" max="${rows.length}" value="${count}"></progress>`:'';
  if(!view&&editable&&!twActiveWorkDraft(idea.id,task.id))return progress+tbChecks(idea,task,key?'module:'+key:'checklist',rows);
  return `${progress}<div class="tw-work-checklist">${rows.map(row=>`<div class="tw-work-check-row ${row.done?'is-done':''}" ${editable?twCheckAttrs(twArgs(idea.id,task.id,key?'module:'+key:'checklist'),row):''}>${view&&editable?`<span class="tb-sort-step" title="Przeciągnij, aby zmienić kolejność kroku">${tbIcon('grip')}</span>`:''}<label class="tw-check">
    <input type="checkbox" ${row.done?'checked':''} ${editable?`onchange="twToggleWorkPoint(${twArgs(idea.id,task.id,key,row.id)},this.checked)"`:'disabled'}>
    <span class="tw-check-title">${escHtml(row.title)}</span></label>${row.person?twPerson(row.person):''}</div>`).join('')||'<p>Brak kroków.</p>'}</div>`;
}
function twToggleWorkPoint(id,tid,key,point,done){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanLiveWork(idea,t)||!twOwnTile(t,key?'module:'+key:'checklist')||twActiveWorkDraft(id,tid))return;
  const rows=key?t.workElements?.find(row=>row.id===key&&row.type==='checklist')?.rows:t.checklist;
  const item=rows?.find(row=>row.id===point);
  if(!item||item.done===!!done)return;
  const view=twCanvasState(id,tid),entry=view&&tbSnapshot(view,true);
  item.done=!!done;
  const meta=key?twWorkRow(t,'module:'+key):((t.workTileMetadata||={}).checklist||={});
  if(meta){meta.edited=tbEditor();meta.completion=rows.every(r=>r.done)?meta.edited:null;}
  if(entry)tbRemember(view,entry);
  twWorkChanged(idea,t,null,'Zmieniono stan punktu checklisty');
  const root=twRoot(id),panel=root?.querySelector('.tw-modal')||root?.querySelector('.tw-selected-detail');
  [...(panel?.querySelectorAll('[data-work-point]')||[])].find(el=>el.dataset.workPoint===point)?.querySelector('input')?.focus({preventScroll:true});
}
function twWorkModuleTile(idea,task,row,editable,interactive,historical=false,canvas=twCanvasState(idea.id,task.id)){
  const type=row.type,args=twArgs(idea.id,task.id,row.id);
  if(!Object.hasOwn(twWorkModuleTypes,type))return '';
  const text=`<p data-tb-text="text">${escHtml(row.text||'')}</p>`;
  let body=type==='note'?(row.boardImage&&!row.text?'':tbNote(row.text,row.richNote)):text;
  if(type==='table')body=tbSheetView({...row.sheet,number:tbSheetNumber(task,row)},twArgs(idea.id,task.id,'module:'+row.id),false,!editable||!twCanvasState(idea.id,task.id),historical);
  if(type==='checklist'){
    body=twWorkTileChecks(idea,task,row.rows||[],editable,row.id,canvas);
  }
  if(['note','result','consultation','block'].includes(type)){
    if(row.context)body+=`<p data-tb-text="context">${escHtml(row.context)}</p>`;
    if(row.condition)body+=`<p><b>Warunek rozwiązania</b> <span data-tb-text="condition">${escHtml(row.condition)}</span></p>`;
    body+=twAttachments(idea,task,row,canvas);
    if(type==='result')body+=twReview(row,args,editable,interactive);
  }
  if(type==='competency')body=tbStageView(idea,task,row,editable);
  if(type==='resources')body=tbBookLabel(tbBooking(idea,row))+twWorkLinks(idea,row,twPhaseItem)||'<p>Zasób niedostępny.</p>';
  if(type==='poll'){
    const active=!historical&&canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&!task.ukonczone&&!twActiveWorkDraft(idea.id,task.id);
    const compact=!canvas&&!historical;
    const poll=compact?`<button class="tp-compact" type="button" onclick="tpOpen(${args})"><strong>${escHtml(row.text||'Szkic sondażu')}</strong><small>${tpCount(row)} · ${tpStatus(row)}</small></button>`:tpView(idea,task,row,active,editable&&!historical);
    return twWorkTile('poll',canvas?'Sondaż':'Sondaż '+row.pollNumber,poll+twWorkCreatedMarkup(task,row),'','',false,!!canvas);
  }
  if(type==='block'){
    const linked=row.needId?twWorkLinks(idea,{resources:[{id:row.needId,kind:'material'}]},twPhaseItem):'';
    if(row.resolved)body+=`<p><b>Rozwiązano</b> <span data-tb-text="resolution">${escHtml(row.resolution||'')}</span></p>`;
    body+=linked+(editable?`<button type="button" class="inv-secondary tw-resolve-block" onclick="twResolveModule(${args})">${row.resolved?'Otwórz ponownie':'Rozwiąż blokadę'}</button>`:'');
  }
  if(type==='consultation'){
    body+=(row.answers||[]).map(reply=>`<p>${thProfile(reply)} · ${escHtml(reply.text)}</p>`).join('');
    if(row.closed)body+='<p>Konsultacja zakończona</p>';
    if(editable)body+=`<button type="button" class="tw-link" onclick="tbToggleDiscussion(${args})">${row.closed?'Wznów konsultację':'Zakończ konsultację'}</button>`;
    if(interactive&&!row.closed)body+=`<button type="button" class="tw-link" onclick="twRespond(${args},'reply')">Odpowiedz</button>`;
  }
  if(type==='deadline'){
    const deadline=row.day&&workspaceDeadline(row.day,{done:!!task.ukonczone});
    body=row.day?`<strong class="tb-date">${escHtml(new Date(row.day+'T12:00:00').toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'}))} ${escHtml(row.time||'')}</strong>${deadline?twDateMarkup(deadline):''}`+(row.text?text:'')+twDeadlineLinks(idea,row):text;
  }
  return twWorkTile(type,row.name||(type==='block'&&row.resolved?'Rozwiązana blokada':twWorkModuleTypes[type][0]),body+twWorkCreatedMarkup(task,row),'',row.resolved?'data-resolved="true"':'',false,!historical&&!!canvas);
}
function twTaskWorkArea(idea,task,{editable=false,historical=false,materials='',links='',looseDocs=[],preview=null}={}){
  const args=twArgs(idea.id,task.id),draft=editable?twActiveWorkDraft(idea.id,task.id):null;
  const layout=draft?.data.layout||task.workLayout||{};
  const canvas=preview||!historical&&twCanvasState(idea.id,task.id);
  const canEdit=key=>key==='description'?tgCanDescribe(idea,task):editable&&twOwnTile(task,key,draft?.data);
  const editing=key=>canEdit(key)&&draft&&(!canvas||!draft.single||draft.single===key);
  const interactive=!historical&&!draft&&!task.ukonczone&&canAccessTw(idea)&&taskWorkspaceCanEdit(idea);
  const types=new Map(),titles=new Map();
  const data=draft?.data,hidden=data?.hidden||task.workHiddenTiles||[],items=new Map();
  const add=(key,type,label,body,actions='',attrs='')=>{
    if(hidden.includes(key))return;
    types.set(key,type);titles.set(key,(data?.names||task.workTileTitles)?.[key]||label);
    items.set(key,editing(key)?twEditableWorkTile(idea,task,draft,key,type,label,key==='materials'?'':body,key==='materials'?looseDocs:[]):
      twWorkTile(type,task.workTileTitles?.[key]||label,body+twWorkCreatedMarkup(task,task.workTileMetadata?.[key]),actions,attrs,false,!!canvas));
  };
  if(task.workChecklist||task.checklist?.length){
    add('checklist','checklist','Do zrobienia',twWorkTileChecks(idea,task,task.checklist||[],canEdit('checklist'),'',canvas),'','data-work-checklist');
  }
  const legacyNote={noteText:task.workNoteText||'',metadata:task.workTileMetadata,materialDocs:task.materialDocs,pliki:task.pliki};
  if(materials||task.workNoteText||task.workTileMetadata?.materials?.richNote?.parts?.length)add('materials','note','Notatka',(canvas?tbNote(task.workNoteText,task.workTileMetadata?.materials?.richNote):`<p data-tb-text="text">${escHtml(task.workNoteText||'')}</p>`)+tbNoteBlocks(idea,task,legacyNote,looseDocs,'',canvas)+(task.pliki||[]).filter(f=>!f.inlineNote&&!f.descriptionAttachment&&(tbPicture(f)||f.id==null)).map(f=>canvas&&tbPicture(f)?tbImageView(f):twPhaseItem("Plik",f.nazwa||f.name||"Plik",`onclick="twDownloadWorkFile(${twArgs(idea.id,task.id,'',f.id)})"`)).join(""),'','data-tw-section="materials"');
  if(links)add('resources','resources','Zasoby i potrzeby',links,'','data-tw-section="resources"');
  const linkRows=(task.links||[]).flatMap(link=>{
    const url=safeUserUrl(link.url);
    return /^https?:\/\//i.test(url)?[twPhaseItem('Link',link.title||url,`href="${escAttr(url)}" target="_blank" rel="noopener noreferrer"`,'a')]:[];
  }).join('');
  if(linkRows)add('links','note','Notatka',linkRows);
  // Older tasks store results directly on the task. Keep their original references.
  const expected=twExpected(task),results=twWorkResult(idea,task,'result',twPhaseItem);
  if(expected||results||task.legacyResult)add('result','result','Rezultat',
    (expected?`<p><b>Oczekiwany rezultat</b> ${escHtml(expected)}</p>`:'')+results+(editing('result')?'':`<p data-tb-text="text">${escHtml(task.legacyResult?.text||'')}</p>`+twAttachments(idea,task,task.legacyResult||{},canvas)+twReview(task.legacyResult||{},twArgs(idea.id,task.id,null),canEdit('result'),false)),'','data-tw-section="result"');
  for(const row of data?.workElements||twNormalizedRows(task)){
    if(!Object.hasOwn(twWorkModuleTypes,row.type))continue;
    const key='module:'+row.id;
    types.set(key,row.type);titles.set(key,row.type==='poll'?'Sondaż '+row.pollNumber:row.type==='table'?tbSheetLabel(data||task,row):tbNumberedNote(row)?tbNoteLabel(data||task,row):row.name||twWorkModuleTypes[row.type][0]);
    items.set(key,editing(key)?twEditableWorkTile(idea,task,draft,key,row.type,twWorkModuleTypes[row.type][0]):twWorkModuleTile(idea,task,row,canEdit(key),interactive&&canEdit(key),historical,canvas));
  }
  if(!historical)twSharedDeadlines(idea,task,items,types,titles);
  if(canvas){
    tbTaskCards(idea,task,layout,types,titles,items);
    types.set('description','description');
    titles.set('description','Opis zadania');
    items.set('description',tgDescription(idea,task));
  }
  if(canvas?.focus&&!items.has(canvas.focus))canvas.focus='';
  if(canvas?.source&&!items.has(canvas.source))canvas.source='';
  const edges=twEdges(layout,types);
  if(canvas)canvas.flow=tbFlowState(idea,task,types,titles,layout,edges,data?.workElements||twNormalizedRows(task));
  const organize=!!draft&&[...items.keys()].every(canEdit);
  if(!historical)for(const [key,markup] of items){
    if(key==='description')continue;
    items.set(key,canvas?tbCard(canvas,markup,key,edges,canEdit(key),editing(key),layout):
      twDecorateTile(markup,key,edges,titles,args,canvas,!!draft&&canEdit(key),canEdit));
  }
  const groups=twWorkGroups(canvas?{...layout,pairs:[]}:layout,types);
  const tiles=groups.map(([key,note])=>{
    if(canvas?.focus&&canvas.focus!==key)return '';
    const controls=organize&&note?`<button type="button" class="tw-work-position inv-secondary"
      ${twHint('Rozłącz elementy')} onclick="twWorkSplit(this)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10 7V3m-3 7H3m5-2L5 5m9 12v4m3-7h4m-5 2 3 3M8 13l-3 3a3 3 0 0 0 4 4l3-3m0-10 3-3a3 3 0 0 1 4 4l-3 3"/>
      </svg></button>`:'';
    const keyboard=organize&&!canvas?`tabindex="0" aria-label="${escAttr(titles.get(key))}"
      aria-keyshortcuts="Alt+PageUp Alt+PageDown" onkeydown="twWorkStep(event,this,${args})"`:'';
    const noteRow=canvas&&twWorkRow(data||task,key);
    const photo=noteRow?.boardImage;
    const caption=noteRow?.type==='poll'?tpHeading(noteRow,titles.get(key),canEdit(key)&&!preview&&!canvas.present&&(!draft||editing(key)),twArgs(idea.id,task.id,key)):tbNumberedNote(noteRow)?tbNoteHeading(titles.get(key),noteRow,canEdit(key)&&!preview,editing(key),twArgs(idea.id,task.id,key)):'';
    return `<div class="tw-work-unit${photo?' tb-photo-unit':''}${note?' is-pair':''}" data-work-unit="${escAttr(key)}" data-work-note="${escAttr(note||'')}"
      data-work-type="${types.get(key)}" ${canEdit(key)?'':'data-readonly="true"'} data-work-title="${escAttr(titles.get(key))}" ${keyboard}>
      ${caption}<div class="tw-work-unit-content">${items.get(key)}${note?items.get(note):''}${controls}</div>${canvas&&!canvas.focus&&canEdit(key)?tbHandles(true):''}</div>`;
  }).join('');
  if(historical&&!tiles)return '';
  const menu=editable?twMenu('Dodaj element',twIcon('plus'),
    Object.entries(twWorkModuleTypes).filter(([type])=>type!=='checklist').map(([key,[label,tone]])=>
      `<button type="button" data-tone="${tone}" onclick="twAddModule(${args},${twArgs(key)},this)">${twWorkModuleIcon(key)}${label}</button>`).join(''),
    'tw-work-add-menu',canvas?'tb-btn':'tw-action inv-secondary'):'';
  const canUndo=draft&&(draft.undo.length>0||(twWorkUndoStack(idea.id,task.id)?.length||0)>draft.restoredCount);
  const undo=draft?`<button type="button" class="tw-action inv-secondary" data-work-undo
    ${twHint('Cofnij zmianę')} ${canUndo?'':'disabled'} onclick="twUndoWorkTile(${args})">${twIcon('undo')}</button>`:'';
  const actions=draft?`<div class="tw-work-section-actions">${undo}
    ${twAction('Anuluj','close',`twToggleWorkEdit(${args},false)`)}
    <button type="button" class="tw-action inv-secondary" data-work-save ${twHint('Zapisz')} onclick="twSaveWorkSection(${args})">${twIcon('check')}</button>
    ${menu}
  </div>`:editable?`<div class="tw-work-section-actions"><button type="button" class="tw-action inv-secondary" data-work-edit
    ${twHint('Edytuj elementy pracy')} onclick="twToggleWorkEdit(${args},true)">${twActionIcon('gear')}</button>${menu}</div>`:'';
  if(canvas)return tbArea(idea,task,canvas,tiles,menu,editable,draft,edges,titles);
  const heading=tiles||draft||editable?`<div class="tw-work-area-head"><h4>Elementy pracy</h4>${actions}</div>`:'';
  return `<section class="tw-work-area" data-tw-section="timeline" data-work-task="${escAttr(task.id)}" ${editable?`data-work-add-available="${draft?'draft':'live'}"`: ''}
    ${draft&&!canvas?`onkeydown="if(event.key==='Escape'){event.preventDefault();event.stopPropagation();twToggleWorkEdit(${args},false)}"`:''}>
    ${heading}
    ${!tiles?`<div class="tw-work-empty"><p>${draft?'W tej sekcji nie ma już kafelków.':editable?'Dodaj element, żeby zacząć pracować nad zadaniem.':'Elementy pracy pojawią się tutaj po dodaniu ich przez wykonawcę.'}</p></div>`:''}
    <div data-tw-section="add-work"></div><div class="tw-work-grid"
      ${organize&&!canvas?`data-work-organize onpointerdown="twWorkHold(event,this,${args})"`:''}
      data-work-idea="${escAttr(idea.id)}">${tiles}</div>
  </section>`;
}
function twAddModule(id,tid,type,trigger){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanLiveWork(idea,t)||!Object.hasOwn(twWorkModuleTypes,type))return;
  const menu=trigger?.closest('details');
  if(menu)menu.open=false;
  if(type==='poll'&&!twCanvasState(id,tid)){
    if(twActiveWorkDraft(id,tid))return toast('Najpierw zakończ edycję elementów pracy.','warn');
    tgOpen(id,tid);
  }
  if(tbFinish(twCanvasState(id,tid)))twCreateModule(id,tid,type);
}
function twWorkNeeds(idea){
  const needs=new Map((idea.materialResources||[]).map(need=>[String(need.id),need]));
  for(const vote of idea.votes||[]){
    if(vote.kind==='material-need-add'&&vote.newMaterial&&vote.open&&!needs.has(String(vote.newMaterial.id))){
      needs.set(String(vote.newMaterial.id),vote.newMaterial);
    }
  }
  return needs;
}
function twCreateModule(id,tid,type){
  if(type==='checklist')return;
  const {idea,t}=twFindTask(id,tid);
  if(!twCanLiveWork(idea,t)||!Object.hasOwn(twWorkModuleTypes,type))return;
  const area=twWorkAreaElement(id);
  if(area?.dataset.workTask!==String(tid)||!area.hasAttribute('data-work-add-available'))return;
  if(!twActiveWorkDraft(id,tid))twToggleWorkEdit(id,tid,true,false);
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft)return;
  const row={id:crypto.randomUUID(),type,createdAt:new Date().toISOString(),createdBy:MY_NAME,
    createdSubject:currentUserSubject(),createdById:twWorkActorId(MY_NAME),name:type==='checklist'?'Do zrobienia':twWorkModuleTypes[type][0],text:''};
  if(type==='note')row.noteNumber=tbNextNote(draft.data);
  if(type==='table')row.sheet={...tbNewSheet(),number:tbLastSheet(draft.data)+1};
  if(type==='poll')Object.assign(row,{pollNumber:tpNextNumber(draft.data),options:[],votes:{},incomplete:true,visibility:'vote',allowChange:true});
  if(['note','consultation','block','result','competency'].includes(type))Object.assign(row,{materialDocs:[],pliki:[]});
  twRememberWorkEdit(id,draft);
  draft.data.workElements.push(row);
  const canvas=twCanvasState(id,tid);
  if(canvas){
    canvas.focus='';canvas.tool='select';
    draft.single='module:'+row.id;
    draft.justAdded=draft.single;
    canvas.selected=[draft.single];
    tbSchedule(id,draft);
    canvas.editStart=twWorkDraftData(t);
    const point=canvas.spawn||tbCenter(canvas);
    if(!canvas.spawn&&canvas.placed){
      const offset=[...canvas.placed.values()].filter(b=>Math.abs(b.x-point.x)<100&&Math.abs(b.y-point.y)<100).length;
      point.x+=offset*28;point.y+=offset*36;
    }
    canvas.layout[draft.single]={...point,w:tbWidth(type)};
    canvas.spawn=null;tbStore(canvas);
  }
  twRefresh(id);
  const title=twWorkAreaElement(id)?.querySelector(`[data-work-card="module:${row.id}"] :is(.tb-title,h5 input,.tb-note-text)`);
  if(type==='poll'&&canvas)twWorkAreaElement(id)?.querySelector('.tp-question')?.focus({preventScroll:true});
  else if(type==='table'&&canvas)tbSheetHost(id,draft.single)?.focus({preventScroll:true});
  else{title?.focus();title?.select?.();}
}
function twResolveModule(id,tid,key){
  const {idea,t}=twFindTask(id,tid),row=t?.workElements?.find(item=>item.id===key&&item.type==='block');
  if(!twCanLiveWork(idea,t)||!twOwnTile(t,'module:'+key)||twActiveWorkDraft(id,tid)||!row)return;
  if(!row.resolved)return twRespond(id,tid,key,'resolve');
  row.resolved=false;
  delete row.resolution;
  twWorkChanged(idea,t,null,'Ponownie otwarto blokadę');
}
function twDetail(idea,task,modal=false,{historical=false,skills:historicSkills}={}){
  const id=idea.id,args=twArgs(id,task.id),workArgs=twArgs(id,task.id,'');
  const status=taskWorkspaceStatus(task),people=historical&&!task.fazy?.length?task.assignees||[]:taskWorkspacePeople(task),mine=!historical&&twCanChange(idea,task)&&!task.ukonczone;
  const canEditSetup=!historical&&twCanSetup(idea,task);
  const editSession=canEditSetup?twTaskDraft(id,task.id):null;
  const draft=mine?editSession:null;
  const setup={...task,...draft?.setup};
  const editControls=canEditSetup?`<div class="tw-task-edit-actions">${editSession
    ?twAction('Zatwierdź zmiany','check',`twFinishTaskEdit(${args},true)`,{primary:true})+twAction('Anuluj zmiany','close',`twFinishTaskEdit(${args},false)`)
    :`<span class="tw-task-confirm-space" aria-hidden="true"></span>`+twAction('Edytuj założenia zadania','gear',`twStartTaskEdit(${args})`)}</div>`:'';
  const deadline=draft?workspaceDeadline(draft.values.deadline??(task.deadline||task.termin)):historical?workspaceDeadline(task.deadline):twTaskDeadline(task,status),created=workspaceDeadline(task.createdAt||task.date),unread=twUnread(idea,task);
  const liveWork=!historical&&twCanLiveWork(idea,task);
  const line=(label,body)=>`<div><dt>${label}</dt><dd>${body}</dd></div>`;
  const statusMarkForDetail=twStatusIndicator(status.key);
  const completedLabel='Zakończone',statusLabel=status.key==='done'?completedLabel:status.label;
  const canSetStatus=!historical&&twCanSetWorkStatus(idea,task);
  const statusOptions=task.ukonczone
    ?twOption('Otwórz ponownie',`twReopenTask(${args})`)
    :twOption('W toku',`twSetWorkStatus(${args},'progress')`,status.key==='progress')+
      twOption('Do podjęcia',`twSetWorkStatus(${args},'open')`,status.key==='open')+
      twOption(completedLabel,`twSetWorkStatus(${args},'finish')`);
  const taskStatus=canSetStatus?twMenu('',statusMarkForDetail+' '+statusLabel+' '+twIcon('chevron'),
    statusOptions,'tw-status-menu'):`<span class="tw-chip">${statusMarkForDetail} ${statusLabel}</span>`;
  const support=task.support?.enabled?twSupportSlots(task):0,supportInfo=task.support||{},supportSkill=supportInfo.skill?duRecord(supportInfo.skill)?.name:'';
  const taskJoin=!historical&&canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&twJoinTargets(task).includes(null);
  const pendingJoin=!historical&&(task.joinRequests||[]).some(request=>request.person===MY_NAME&&request.status==='pending');
  const {materials,links,looseDocs}=twBoardAssets(idea,task);
  if(!historical&&twCanvasState(id,task.id))return twCanvasView(idea,task,twTaskWorkArea(idea,task,{editable:liveWork,materials,links,looseDocs}));
  const displayedPeople=draft?.setup.assignees??people;
  const take=taskJoin?`<button type="button" class="tw-take-task" onclick="twJoinTask(${args})">Dołącz do zadania</button>`:'';
  const displayedSkills=historicSkills??twWorkSkills(setup);
  const dateValue=deadline?escHtml(deadline.label):'<span class="tw-field-placeholder">Wybierz termin</span>';
  const dateTooltip=deadline?twHint(deadline.exact):'';
  const dateField=draft?`<button type="button" class="tw-edit-trigger tw-detail-deadline" ${dateTooltip||'aria-label="Wybierz termin"'} onclick="twOpenTaskEditDate(${args})">${twIcon('calendar')}${dateValue}</button>`
    :`<span class="tw-detail-deadline">${twIcon('calendar')}${twDateMarkup(deadline)}</span>`;
  const skillField=draft?twSkillPicker(setup,workArgs,true):twSkillNames(displayedSkills);
  const historyOpen=taskWorkspaceState(id).historyTask===task.id;
  const authorName=escHtml(task.createdBy||'Nieznana osoba');
  const canLeave=!task.ukonczone&&twTaskOwners(task).includes(MY_NAME)&&taskWorkspaceCanEdit(idea);
  return `<div class="tw-detail-content"><header><div class="tw-detail-bar">
    <h3>${historical?escHtml(twTitle(task)):twTaskField(idea,task,'title','Nazwa zadania',draft?(task.tytul||task.title||''):twTitle(task))}</h3><div class="tw-title-actions tw-task-header-actions">
    ${historical?'':twAction('Pełny ekran','expand',`twCanvas(${args},'open')`)}${editControls}${taskStatus}
    ${historical?'':`
    <button class="tw-chat" type="button" ${twHint("Rozmowa o zadaniu"+(unread?', nieprzeczytane: '+unread:''))} onclick="twOpenChat(${args})">${twIcon('chat')}${unread?`<sup>${unread}</sup>`:''}</button>
    <button class="tw-history-trigger" type="button" ${twHint('Historia zmian')} aria-expanded="${historyOpen}" onclick="twToggleHistory(${args})">${twIcon('history')}</button>
    <div class="tw-edit-menu">${twMenu('Opcje zadania',twActionIcon('more'),(modal?twOption('Poprzednie zadanie',`twStep(${id},-1)`)+twOption('Następne zadanie',`twStep(${id},1)`):'')+twOption('Kopiuj link',`copyWorkspaceTaskLink(${args})`)+(mine?twOption('Przenieś do…',`twMovePicker(${args})`):'')+(canLeave?twOption('Zrezygnuj z zadania',`twLeaveSupport(${workArgs})`):''),'tw-task-options tw-action-menu')}</div>
    ${modal?`<button class="tw-icon" aria-label="Zamknij szczegóły" onclick="twCloseTask(${id})">${twActionIcon('close')}</button>`:''}`}</div></div>
    <p class="tw-created">Utworzył(a) ${task.createdBy?twPerson(task.createdBy):authorName}${created?` · ${twDateMarkup(created,twCreated(created))}`:''}</p></header>
    <div data-tw-section="meta"><dl class="tw-facts">
     ${line(displayedPeople.length===1?'Wykonawca':'Wykonawcy',
       `<div class="tw-assignee-group">${twCompactNames(displayedPeople.map(twPerson))+
       (!displayedPeople.length&&!take?'<span class="tw-unassigned">Brak wykonawców</span>':'')+take}</div>`+
       (pendingJoin?'<small class="tw-unassigned">Prośba oczekuje na akceptację</small>':''))}
     ${line('Termin zadania',dateField)}
     ${displayedSkills.length||draft?line('Wymagane kompetencje',skillField):''}
     ${task.estymata?line('Szacowany czas',escHtml(task.estymata)):''}
    </dl>
    ${support?`<div class="tw-task-support"><span class="tw-support">Szukamy ${support} ${support===1?'osoby':'osób'}</span> ${escHtml([supportSkill,supportInfo.estimate,supportInfo.note].filter(Boolean).join(' · '))}</div>`:''}
    ${mine&&!setup.fazy.length?(task.joinRequests||[]).filter(request=>request.status==='pending').map(request=>`<p>${escHtml(request.person)} <button class="tw-link" onclick="twSupportAnswer(${workArgs},${twArgs(request.id)},true)">Akceptuj</button> <button class="tw-link" onclick="twSupportAnswer(${workArgs},${twArgs(request.id)},false)">Odrzuć</button></p>`).join(''):''}
    </div>
    <div class="tw-detail-tab-content">
      ${task.opis||task.desc||twDescriptionFiles(task).length||draft?`<section class="tw-detail-section" data-tw-section="goal"><h4>Opis zadania</h4>${draft
        ?twDescriptionEditor(idea,task,draft,draft.values.opis??task.opis??task.desc)
        :`<div class="tw-description-copy">${typeof mdRender==='function'?mdRender(task.opis||task.desc||''):escHtml(task.opis||task.desc||'')}</div>${twDescriptionFiles(task).length?`<div class="project-card-attachments tw-description-files">${twDescriptionFiles(task).map(file=>twDescriptionDownload(idea,task,file)).join('')}</div>`:''}`}</section>`:''}
      ${twTaskWorkArea(idea,task,{editable:liveWork,historical,materials,links,looseDocs})}

    </div>
    ${historical?'':twProposals(idea,task)}
  </div>`;
}
function twDeadlineShort(value){
  const day=workspaceDateKey(value);
  return day?new Intl.DateTimeFormat('pl',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00Z')).replace(/\.$/,''):'Bez terminu';
}
function twDeadlineCaption(date){
  if(!date)return 'Bez terminu';
  return escHtml(date.label===date.exact?twDeadlineShort(date.day):twDeadlineShort(date.day)+' · '+date.label.toLocaleLowerCase('pl'));
}
function twHistoryKind(row){
  if(row.kind)return row.kind;
  const text=String(row.text||'').toLocaleLowerCase('pl');
  return /termin/.test(text)?'deadline':/materiał|załącznik|dokument/.test(text)?'material':/faz|listę kontrolną/.test(text)?'phase':/zmien|edyt/.test(text)?'edit':'other';
}
function twHistoryRows(task,kind='all',now=new Date()){
  const today=workspaceDateKey(now),yesterday=workspaceDateOffset(today,-1);
  return (task.aktywnosc||task.history||[]).map((row,index)=>{
    const date=row.at?new Date(row.at):parsePlDateTime([row.date,row.time].filter(Boolean).join(' '));
    const valid=date&&Number.isFinite(date.getTime()),day=valid?workspaceDateKey(date):'';
    const minutes=valid?Math.floor((now-date)/60000):null;
    const label=minutes!==null&&minutes>=0&&day===today?(minutes<60?Math.max(1,minutes)+' min temu':Math.floor(minutes/60)+' godz. temu'):row.time||'';
    return {row,index,kind:twHistoryKind(row),stamp:valid?date.getTime():0,day,group:day===today?'Dzisiaj':day===yesterday?'Wczoraj':day?workspaceDeadline(day)?.exact:row.date||'Bez daty',label};
  }).filter(item=>kind==='all'||item.kind===kind).sort((a,b)=>b.stamp-a.stamp||b.index-a.index);
}
function twToggleHistory(id,tid){
  const {t}=twFindTask(id,tid);
  if(!t)return;
  const state=taskWorkspaceState(id),open=state.historyTask!==t.id;
  state.historyTask=open?t.id:'';
  twRefresh(id);
  const root=twRoot(id),scope=root?.querySelector('.tw-modal')||root;
  scope?.querySelector(open?'.tw-history-close':'.tw-history-trigger')?.focus({preventScroll:true});
}
function twHistoryPanel(idea,task,state){return thRenderPanel(idea,task,state);}
function twCurrentDetail(idea,task,modal=false){
  const preview=taskWorkspaceState(idea.id).thPreview;
  const row=preview?.taskId===task.id&&task.changeLog?.find(item=>item.id===preview.eventId);
  return row?thHistoricDetail(idea,task,row):twDetail(idea,task,modal);
}
function twSetDetailTab(id,tid,section){
  if(!['overview','materials','resources','activity'].includes(section)||!twFindTask(id,tid).t)return;
  if(section==='activity')return twToggleHistory(id,tid);
  if(section==='overview')return;
  const root=twRoot(id),panel=root?.querySelector('.tw-modal')||root?.querySelector('.tw-detail-scroll');
  panel?.querySelector(`[data-tw-section="${section}"]`)?.scrollIntoView({block:'start'});
}
function twCanSetWorkStatus(idea,task){
  return !!task&&twCanChange(idea,task);
}
function twSetWorkStatus(id,tid,status){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanSetWorkStatus(idea,t)||t.ukonczone||!['progress','open','finish'].includes(status))return;
  if(status==='finish'){
    const pending=twPendingRequirement(idea,t);
    if(pending)return toast(pending,'warn');
    const draft=twActiveWorkDraft(id,tid)?.data;
    if(draft){
      const unsaved=twPendingRequirement(idea,{...t,workElements:draft.workElements,workLayout:draft.layout,
        workHiddenTiles:draft.hidden,checklist:draft.checklist,legacyResult:draft.legacyResult,resources:draft.resources});
      if(unsaved)return toast(unsaved,'warn');
    }
    finalizeTaskCompletion(idea,t,false);
    queuePersistence();twRefresh(id);
    return;
  }
  if(status===taskWorkspaceStatus(t).key)return;
  t.workTimeline=true;t.workStatus=status;twWorkChanged(idea,t,null,'Zmieniono status zadania');
}
function twReopenTask(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanSetWorkStatus(idea,t)||!t.ukonczone)return;
  t.workTimeline=true;
  t.workStatus='progress';
  t.ukonczone=false;
  delete t.ukonczoneAt;
  delete t.completedAt;
  t.zamykanie=null;
  t.status=taskComputedStatus(t);
  twWorkChanged(idea,t,null,'Ponownie otwarto zadanie');
}
function twDownloadWorkFile(id,tid,pid,fileId){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea))return;
  const phase=[...(t.fazy||[]),...(t.removedPhases||[]),...(t.archivedPhases||[])].find(item=>item.id===pid);
  const draft=!pid&&twWorkDraftContext(id,tid)?.draft.data;
  const item=phase||t,file=[...Object.values(draft?.layout?.imageSlots||t.workLayout?.imageSlots||{}).flatMap(slot=>slot.pliki||[]),...(draft?.legacyResult?.pliki||[]),...(t.legacyResult?.pliki||[]),...(draft?.pliki||[]),...(draft?.workElements||[]).flatMap(row=>row.pliki||[]),...(item.pliki||[]),...(item.postep||[]).flatMap(update=>update.pliki||[]),...twResultFiles(item),...(!pid?(t.workElements||[]).flatMap(row=>row.pliki||[]):[])].find(record=>record?.id===fileId);
  if(file?.ref?.startsWith('doc:')){
    const did=file.ref.slice(4);
    if(idea.docs?.some(doc=>doc.did===did))openDoc(id,did);
    return;
  }
  if(file?.ref?.startsWith('file:')){
    const index=Number(file.ref.slice(5));
    if(Number.isInteger(index)&&idea.files?.[index])downloadFile(id,index);
    return;
  }
  const data=file?.dane||file?.data;
  if(!/^data:[^,]*;base64,/i.test(data))return;
  const link=document.createElement('a');link.href=data;link.download=file.nazwa||file.name||'plik';link.click();
}
function twTaskDeadline(task,status){
  const done=status.key==='done';
  const date=workspaceDeadline(task.deadline||task.termin,{done});
  const completed=done&&workspaceDeadline(task.ukonczoneAt?new Date(task.ukonczoneAt):task.completedAt);
  return completed?{...completed,label:'Ukończono '+twCreated(completed)}:date;
}
function twPhaseContext(id,tid,pid){
  const {idea,t}=twFindTask(id,tid),phase=t?.fazy?.find(item=>item.id===pid);
  const structure=!!t&&twCanChange(idea,t)&&!t.ukonczone;
  const work=pid?(structure||!!phase&&!t.ukonczone&&taskWorkspaceCanEdit(idea)&&twPhasePeople(phase).includes(MY_NAME)):twCanLiveWork(idea,t);
  const draft=twSetupDraft(idea,t);
  const setupPhase=draft&&pid?twDraftPhases(t,draft).find(item=>item.id===pid):phase;
  return {idea,t,phase,structure,work:work&&(!pid||!!phase),draft,setupPhase};
}
function twExpanded(idea,task){
  const state=taskWorkspaceState(idea.id);
  const phase=(task.fazy||[]).find(item=>twPhaseStatus(task,item)[0]==='progress');
  return (state.expandedPhases||={})[task.id]||=new Set(phase?[phase.id]:[]);
}
function twRememberPhase(element,id,tid,pid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!element.isConnected)return;
  const open=twExpanded(idea,t);
  if(element.open)open.add(pid);else open.delete(pid);
}
function twPhaseBlock(task,phase){
  if(phase.stan==='zrobiona')return '';
  const pending=(task.fazy||[]).filter(item=>phase.dependencies?.includes(item.id)&&item.stan!=='zrobiona');
  return phase.blockReason||(pending.length?'Czeka na fazy: '+pending.map(item=>item.tytul).join(', '):'');
}
function twPhaseStatus(task,phase){
  if(phase.stan==='zrobiona')return ['done','Ukończona'];
  if(twPhaseBlock(task,phase))return ['blocked','Zablokowana'];
  if(phase.paused)return ['paused','Wstrzymana'];
  return phase.stan==='w_toku'?['progress','W toku']:['open','Nierozpoczęta'];
}
function twPhaseActions(idea,task,phase,setup,historical){
  if(historical)return '';
  const args=twArgs(idea.id,task.id,phase.id),context=twPhaseContext(idea.id,task.id,phase.id),{work}=context;
  const edits=[['tytul','Nazwa fazy'],['opis','Opis pracy'],['people','Wykonawcy'],['deadline','Termin'],['skill','Kompetencje'],['estymata','Szacowany czas'],['expected','Oczekiwany rezultat'],['dependencies','Zależności']];
  const additions=[['checklist','Checklista','list'],['materials','Dokument lub plik','document'],['link','Link','file'],['resources','Zasób lub potrzeba','box'],['result','Rezultat pracy','check']];
  const items=(work?additions:[]).concat(edits.filter(([key])=>twCanStageField(context,phase.id,key)));
  const editIcons={tytul:'pen',opis:'document',people:'person',deadline:'calendar',skill:'skill',estymata:'clock',expected:'check',dependencies:'file',support:'person'};
  const add=items.length?twMenu('Dodaj lub uzupełnij fazę',twIcon('plus'),items.map(([key,label,icon])=>{
    const action=key==='checklist'?`twRevealPhaseChecklist(${args},this)`:`twWorkEditor(${args},${twArgs(key)})`;
    return `<button type="button" class="tw-phase-option" onclick="${action}">${twIcon(icon||editIcons[key])}${escHtml(label)}</button>`;
  }).join(''),'tw-phase-add-menu tw-action-menu'):'';
  const [status]=twPhaseStatus(task,phase);
  const options=(setup?twOption('Powiel',`twPhaseCopy(${args})`)+twOption('Przenieś wyżej',`twPhaseMove(${args},-1)`)+twOption('Przenieś niżej',`twPhaseMove(${args},1)`)+twOption('Wstaw fazę przed',`twStartPhase(${twArgs(idea.id,task.id,phase.id)})`)+twOption('Usuń fazę',`twPhaseRemove(${args})`):'')+
    (work&&status!=='done'?(status==='progress'?twOption('Wstrzymaj',`twPhaseTransition(${args},'paused')`):'')+twOption('Zgłoś blokadę',`twWorkEditor(${args},'blockReason')`):'')+
    (!task.ukonczone&&phase.stan!=='zrobiona'&&taskWorkspaceCanEdit(idea)&&twPhasePeople(phase).includes(MY_NAME)?twOption('Zrezygnuj z fazy',`twLeaveSupport(${args})`):'');
  return add+(options?twMenu('Opcje fazy',twActionIcon('more'),options,'tw-action-menu'):'');
}
function twPhaseOptions(idea,task,phase,historical=false){
  const id=idea.id,args=twArgs(id,task.id,phase.id);
  const {structure,work}=historical?{}:twPhaseContext(id,task.id,phase.id);
  const [status]=twPhaseStatus(task,phase);
  const pending=(phase.joinRequests||[]).filter(row=>row.status==='pending');
  const canApprove=structure||work&&phase.wlasciciele?.[0]===MY_NAME;
  const files=(phase.pliki||[]).map(file=>twPhaseItem('Plik',file.nazwa||file.name||'Załącznik',
    `onclick="${historical?'twDownloadWorkFile':'downloadTaskPhaseFile'}(${args},${twArgs(file.id)})"`)).join('');
  const links=(phase.links||[]).filter(link=>/^https?:\/\//i.test(safeUserUrl(link.url))).map(link=>
    twPhaseItem('Link',link.title||link.url,`href="${escAttr(safeUserUrl(link.url))}" target="_blank" rel="noopener noreferrer"`,'a')).join('');
  const expected=twExpected(phase);
  return `<div class="tw-phase-body">
    ${phase.opis?`<div class="tw-phase-section"><h5>Opis fazy</h5><p>${escHtml(phase.opis)}</p></div>`:''}
    ${twChecklist(idea,task,phase,work)}
    ${twPhaseSection('Materiały pomocnicze',twWorkResult(idea,phase,'materials',twPhaseItem)+files)}
    ${twPhaseSection('Linki',links)}
    ${twPhaseSection('Zasoby i potrzeby',twWorkLinks(idea,phase,twPhaseItem))}
    ${twPhaseSection('Rezultat pracy',
      (expected?`<p><b>Oczekiwany rezultat</b> ${escHtml(expected)}</p>`:'')+twWorkResult(idea,phase,'result',twPhaseItem))}
    ${(phase.postep||[]).map(update=>`<p>${escHtml(update.tekst||update.text||'')}</p>${(update.pliki||[]).map((file,index)=>
      twPhaseItem('Plik',file.nazwa||file.name||'Załącznik',`onclick="downloadPhaseUpdateFile(${args},${twArgs(update.id,index)})"`)).join('')}`).join('')}
    ${(phase.komentarze||[]).map(comment=>`<p><b>${escHtml(comment.osoba||'')}</b> ${escHtml(comment.tekst||'')}</p>`).join('')}

    ${phase.support?.note?`<p>${escHtml(phase.support.note)}</p>`:''}
    ${phase.dependencies?.length?`<p>Zależności · ${escHtml(task.fazy.filter(item=>phase.dependencies.includes(item.id)).map(item=>item.tytul).join(', '))}</p>`:''}
    ${pending.length&&canApprove?pending.map(row=>`<p>${escHtml(row.person)} <button class="tw-link" onclick="twSupportAnswer(${args},${twArgs(row.id)},true)">Akceptuj</button> <button class="tw-link" onclick="twSupportAnswer(${args},${twArgs(row.id)},false)">Odrzuć</button></p>`).join(''):''}
    ${work?`<div class="tw-phase-actions">
    ${work?(status==='done'?`<button class="tw-link" onclick="twPhaseTransition(${args},'progress')">Otwórz ponownie</button>`:`
      ${status!=='progress'?`<button class="tw-link" onclick="twPhaseTransition(${args},'progress')">Rozpocznij</button>`:''}
      <button class="tw-link tw-finish-phase" onclick="twWorkEditor(${args},'complete')">Zakończ fazę</button>`):''}
    </div>`:''}
  </div>`;
}
function twPhaseDeadlineInfo(value,done,today){
  const hasTime=/\d{1,2}:\d{2}/.test(value),stamp=hasTime?boardDateFromValue(value):null;
  const deadline=workspaceDeadline(stamp||value,{done,today});
  if(deadline&&stamp)deadline.exact=boardExactDateLabel(stamp);
  return deadline;
}
function twPhaseDeadline(value,done){
  const deadline=twPhaseDeadlineInfo(value,done);
  if(!deadline)return '';
  return twDateMarkup(deadline).replace('<time ',`<time datetime="${deadline.day}" data-tw-phase-deadline="${escAttr(value)}" data-tw-phase-done="${done}" `)
    .replace('aria-label="',`aria-label="Termin fazy: ${escAttr(deadline.label)}. `);
}
let twPhaseDateDay=workspaceDateKey(new Date());
function twRefreshPhaseDates(){
  const today=workspaceDateKey(new Date());
  if(today===twPhaseDateDay)return;
  twPhaseDateDay=today;
  for(const time of document.querySelectorAll('.tw [data-tw-phase-deadline]')){
    const deadline=twPhaseDeadlineInfo(time.dataset.twPhaseDeadline,time.dataset.twPhaseDone==='true',today);
    if(!deadline)continue;
    time.textContent=deadline.label;
    time.dataset.dateTooltip=deadline.exact;
    time.setAttribute('aria-label',`Termin fazy: ${deadline.label}. ${deadline.exact}`);
    if(time.matches(':focus,:hover'))showBoardDateTooltip(time);
  }
}
setInterval(()=>{if(!document.hidden)twRefreshPhaseDates();},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)twRefreshPhaseDates();});

function twPhaseTimeline(idea,task,editable,historical=false){
  const {total,done}=twProgress(task),id=idea.id,args=twArgs(id,task.id);
  const create=editable&&!historical?taskWorkspaceState(id).newPhase:null;
  const form=create?.task===task.id?`<form class="tw-phase-create" onsubmit="event.preventDefault();twSavePhase(${args},this.elements.title.value)" onkeydown="if(event.key==='Escape'){event.preventDefault();event.stopPropagation();twCancelPhase(${id})}"><input name="title" aria-label="Nazwa nowej fazy" maxlength="160" required>${twAction('Anuluj dodawanie fazy','close',`twCancelPhase(${id})`)}${twAction('Dodaj fazę do szkicu','check','',{primary:true,submit:true})}</form>`:'';
  return total||editable?`<section class="tw-detail-section tw-timeline">
    <div class="tw-section-heading"><h4>Fazy</h4>${total?`<span>Ukończono ${done} z ${total} faz</span>`:''}${editable?twAction('Dodaj fazę','plus',`twStartPhase(${args})`):''}</div>
    ${total?`<progress aria-label="Ukończone fazy" max="${total}" value="${done}"></progress>`:''}
    <ol>${(task.fazy||[]).map(phase=>{
      const [status,label]=twPhaseStatus(task,phase),phaseArgs=twArgs(id,task.id,phase.id),people=twPhasePeople(phase);
      const dateValue=phase.deadline||phase.support?.deadline;
      const completed=status==='done'&&phase.completedAt?twPhaseDeadlineInfo(phase.completedAt,true):null;
      const skills=twWorkSkills(phase);
      const liveTask=!historical&&twFindTask(id,task.id).t;
      const canJoin=liveTask&&taskWorkspaceCanEdit(idea)&&twJoinTargets(liveTask).some(target=>target?.id===phase.id);
      const supportSkill=phase.support?.enabled&&phase.support.skill?duRecord(phase.support.skill)?.name:'';
      return `${create?.before===phase.id?`<li class="tw-phase-insertion">${form}</li>`:''}<li data-tw-phase="${escAttr(phase.id)}" ${editable?`ondragover="if(twPhaseDrag?.task===${twArgs(task.id)})event.preventDefault()" ondrop="twPhaseDrop(event,${phaseArgs})"`:''}>
        <span class="tw-status-icon ${status}" role="img" aria-label="${label}">${status==='done'?twIcon('check'):''}</span>
        <div class="tw-phase-main"><details ${historical||twExpanded(idea,task).has(phase.id)?'open':''} ${historical?'':`ontoggle="twRememberPhase(this,${phaseArgs})"`}>
          <summary ${editable?'draggable="true"':''} ${editable?`ondragstart="twPhaseStartDrag(event,${phaseArgs})" ondragend="twPhaseDrag=null"`:''}>
            <span><b>${escHtml(phase.tytul)}</b></span>
            ${twIcon('chevron')}
          </summary>
        </details>
        <div class="tw-phase-meta">${dateValue?twPhaseDeadline(dateValue,status==='done'):''}${completed?twDateMarkup(completed,'Ukończono '+twCreated(completed)):''}${phase.estymata?`<span class="tw-phase-estimate">${twIcon('clock')} ${escHtml(phase.estymata)}</span>`:''}${twPhaseBlock(task,phase)?`<small>${escHtml(twPhaseBlock(task,phase))}</small>`:''}</div>
        ${people.length||skills.length||supportSkill?`<dl class="tw-phase-facts">
          ${people.length?`<div><dt>${people.length===1?'Wykonawca fazy':'Wykonawcy fazy'}</dt><dd>${twCompactNames(people.map(twPerson))}</dd></div>`:''}
          ${skills.length?`<div><dt>${skills.length===1?'Wymagana kompetencja':'Wymagane kompetencje'}</dt><dd>${twSkillNames(skills)}</dd></div>`:''}
          ${supportSkill&&!skills.includes(supportSkill)?`<div><dt>Kompetencja do wsparcia</dt><dd>${twSkillNames([supportSkill])}</dd></div>`:''}
        </dl>`:''}
        <div class="tw-phase-header-actions">${canJoin?`<button type="button" class="tw-take-task" onclick="twConfirmSupport(${phaseArgs})">Dołącz do fazy</button>`:''}${twPhaseActions(idea,task,phase,editable,historical)}</div>${twPhaseOptions(idea,task,phase,historical)}</div></li>`;
    }).join('')}</ol>
    ${!create?.before?form:''}
  </section>`:'';
}
function twStartPhase(id,tid,before=''){
  const {draft,t,structure}=twPhaseContext(id,tid);
  if(!draft||!structure)return;
  taskWorkspaceState(id).newPhase={task:t.id,before};
  twRefresh(id);
  const root=twRoot(id);
  (root?.querySelector('.tw-modal .tw-phase-create input')||root?.querySelector('.tw-phase-create input'))?.focus();
}
function twCancelPhase(id){delete taskWorkspaceState(id).newPhase;twRefresh(id);}
function twRenumber(task){task.fazy.forEach((phase,index)=>{phase.kolejnosc=index+1;});}
function twSavePhase(id,tid,title){
  const {t,draft,structure}=twPhaseContext(id,tid),pending=taskWorkspaceState(id).newPhase;
  if(!draft||!structure||pending?.task!==t.id||!title.trim())return;
  const phase={id:crypto.randomUUID(),tytul:title.trim().slice(0,160),workTimeline:true,stan:'nieobsadzona',wlasciciele:[],pliki:[],utworzona:TODAY};
  const order=twStagePhaseOrder(t,draft),index=order.indexOf(pending.before);
  draft.added.set(phase.id,phase);order.splice(index<0?order.length:index,0,phase.id);
  delete taskWorkspaceState(id).newPhase;twRefresh(id);
}
let twPhaseDrag;
function twPhaseStartDrag(event,id,tid,pid){
  const {draft,structure}=twPhaseContext(id,tid,pid);
  if(!draft||!structure)return event.preventDefault();
  twPhaseDrag={id,task:tid,phase:pid};event.dataTransfer.setData('text/plain',pid);event.dataTransfer.effectAllowed='move';
}
function twPhaseDrop(event,id,tid,pid){
  if(twPhaseDrag?.id!==id||twPhaseDrag.task!==tid)return;
  event.preventDefault();
  const {t,draft,structure}=twPhaseContext(id,tid,pid);
  if(!draft||!structure)return;
  const order=twStagePhaseOrder(t,draft);
  twPhaseMove(id,tid,twPhaseDrag.phase,order.indexOf(pid)-order.indexOf(twPhaseDrag.phase));twPhaseDrag=null;
}
function twPhaseMove(id,tid,pid,offset){
  const {t,draft,structure}=twPhaseContext(id,tid,pid);
  if(!draft||!structure||!offset)return;
  const order=twStagePhaseOrder(t,draft),from=order.indexOf(pid),to=from+offset;
  if(from<0||to<0||to>=order.length)return;
  order.splice(from,1);order.splice(to,0,pid);twRefresh(id);
}
function twPhaseCopy(id,tid,pid){
  const {t,draft,setupPhase,structure}=twPhaseContext(id,tid,pid);
  if(!draft||!structure||!setupPhase)return;
  const copy={id:crypto.randomUUID(),tytul:setupPhase.tytul+' – kopia',opis:setupPhase.opis,estymata:setupPhase.estymata,
    expected:setupPhase.expected,deadline:setupPhase.deadline,skillTermIds:setupPhase.skillTermIds,kompetencja:setupPhase.kompetencja,
    stan:'nieobsadzona',wlasciciele:[],checklist:(setupPhase.checklist||[]).map(item=>({...item,id:crypto.randomUUID(),done:false})),workTimeline:true};
  const order=twStagePhaseOrder(t,draft);
  draft.added.set(copy.id,copy);order.splice(order.indexOf(pid)+1,0,copy.id);twRefresh(id);
}
function twPhaseRemove(id,tid,pid){
  const {draft,setupPhase,structure}=twPhaseContext(id,tid,pid);
  if(!draft||!structure||!setupPhase)return;
  draft.removed.add(pid);draft.phases.delete(pid);twRefresh(id);
}
function twWorkChanged(idea,task,phase,label,change={}){
  taskActivity(task,phase?`${label}: „${phase.tytul}”`:label,{phaseTitle:phase?.tytul,phaseId:phase?.id,...change});
  if(phase){
    touchTaskPhase(phase);
    for(const person of twPhasePeople(phase).filter(person=>person!==MY_NAME))
      notifyDemoPerson(person,label+': '+phase.tytul,idea.id,'zadania','tasks',{taskId:task.id,phaseId:phase.id});
  }
  queuePersistence();twRefresh(idea.id);
}
function twCanDepend(task,phase,dependency){
  const seen=new Set(),pending=[dependency];
  while(pending.length){
    const id=pending.pop();
    if(id===phase.id)return false;
    if(seen.has(id))continue;
    seen.add(id);
    pending.push(...(task.fazy.find(item=>item.id===id)?.dependencies||[]));
  }
  return task.fazy.some(item=>item.id===dependency);
}
function twPhaseTransition(id,tid,pid,next,summary='',doc=''){
  const {work,idea,t,phase}=twPhaseContext(id,tid,pid);
  if(!work||!phase||!['progress','paused','done'].includes(next))return;
  if(next!=='paused'&&twPhaseBlock(t,{...phase,blockReason:''}))return toast('Najpierw ukończ fazy, od których zależy ta praca.','warn');
  const before=t.fazy.filter(item=>twPhaseBlock(t,item));
  phase.blockReason='';phase.paused=next==='paused';phase.stan=next==='done'?'zrobiona':next==='progress'?'w_toku':'nieobsadzona';phase.ruszyla=true;
  if(next==='done'){
    phase.completedAt=new Date().toISOString();
    twAppendResults(phase,summary,idea.docs?.some(item=>item.did===doc)?doc:'');
  }
  t.workTimeline=true;t.workStatus='progress';
  for(const item of before.filter(row=>row!==phase&&!twPhaseBlock(t,row)))
    for(const person of twPhasePeople(item))notifyDemoPerson(person,'Możesz rozpocząć fazę: '+item.tytul,id,'zadania','tasks',{taskId:tid,phaseId:item.id});
  twWorkChanged(idea,t,phase,{done:'Ukończono fazę',progress:'Rozpoczęto fazę',paused:'Wstrzymano fazę'}[next]);
}
function twChecklist(idea,task,phase,editable,force=false,compact=false){
  const rows=(phase||task).checklist||[],args=twArgs(idea.id,task.id,phase?.id||'');
  const editRows=editable&&(!!phase||force);
  if(!rows.length&&!force&&!editRows)return '';
  const count=rows.filter(row=>row.done).length;
  return `<section class="tw-work-checklist" ${rows.length||force?'':'hidden'}>
    ${compact?'':`<div class="tw-phase-section-heading">${force?'':'<h5>Checklista</h5>'}<small aria-label="${count} z ${rows.length} punktów ukończonych">${count}/${rows.length}</small></div>`}
    ${rows.map((row,index)=>{
      const rowArgs=twArgs(row.id);
      const option=(label,action)=>twOption(label,`twWorkCheck(${args},${rowArgs},${action},this)`);
      const options=(index>0?option('Przesuń wyżej',"'move',-1"):'')+
        (index+1<rows.length?option('Przesuń niżej',"'move',1"):'')+option('Usuń punkt',"'remove',null");
      return `<div class="tw-work-check-row ${row.done?'is-done':''}" data-tw-check-id="${escAttr(row.id)}">
        <label class="tw-check"><input type="checkbox" aria-label="${escAttr(row.title)}" ${row.done?'checked':''} ${editable?'':'disabled'} onchange="twWorkCheck(${args},${rowArgs},'done',this.checked,this)"></label>
        ${editRows?`<button type="button" class="tw-check-title tw-edit-trigger" onclick="twEditCheckTitle(this,true)">${escHtml(row.title)}</button>
          <form class="tw-check-edit" hidden onsubmit="event.preventDefault();twWorkCheck(${args},${rowArgs},'title',this.elements.title.value,this)" onkeydown="twCheckTitleKey(event,this)">
            <textarea name="title" rows="1" class="tw-edit-field" maxlength="160" aria-label="Treść punktu" required>${escHtml(row.title)}</textarea>
            ${twAction('Anuluj edycję punktu','close','twEditCheckTitle(this,false)')}
            ${twAction('Zapisz treść punktu','check','',{submit:true})}
          </form>`:`<span class="tw-check-title">${escHtml(row.title)}</span>`}
        ${editRows?twMenu('Opcje punktu',twActionIcon('more'),options,'tw-action-menu tw-check-menu'):''}
      </div>`;
    }).join('')}
    ${editRows?`<form class="tw-check-add" onsubmit="event.preventDefault();twWorkCheck(${args},'','add',this.elements.title.value,this)">
      <input name="title" class="tw-new-check" maxlength="160" placeholder="Dodaj punkt…" aria-label="Nowy punkt checklisty" required>
      ${twAction('Dodaj punkt','plus','',{submit:true})}
    </form>`:''}
  </section>`;
}
function twEditCheckTitle(control,open){
  const row=control.closest('.tw-work-check-row'),trigger=row.querySelector('button.tw-check-title');
  const form=row.querySelector('.tw-check-edit'),field=form.elements.title;
  form.hidden=!open;trigger.hidden=open;
  field.value=trigger.textContent;
  (open?field:trigger).focus({preventScroll:true});
  if(open)field.setSelectionRange(field.value.length,field.value.length);
}
function twCheckTitleKey(event,form){
  if(event.isComposing)return;
  if(event.key==='Enter'){
    event.preventDefault();form.requestSubmit();
  }else if(event.key==='Escape'){
    event.preventDefault();event.stopPropagation();twEditCheckTitle(form,false);
  }
}
function twRevealPhaseChecklist(id,tid,pid,trigger){
  const {idea,t,phase,work}=twPhaseContext(id,tid,pid);
  if(!phase||!work)return;
  const row=trigger.closest('[data-tw-phase]'),list=row.querySelector('.tw-work-checklist');
  if(!list)return;
  twExpanded(idea,t).add(pid);
  row.querySelector('details').open=true;
  list.hidden=false;
  list.querySelector('.tw-new-check')?.focus();
  trigger.closest('details').open=false;
}
function twWorkCheck(id,tid,pid,key,action,value,control){
  const {work,idea,t,phase}=twPhaseContext(id,tid,pid);
  if(!work||pid&&!phase)return;
  const rows=((phase||t).checklist||=[]),index=rows.findIndex(item=>item.id===key);
  let focusKey=key;
  if(action==='add'){
    if(!value.trim())return;
    rows.push({id:crypto.randomUUID(),title:value.trim().slice(0,160),done:false});
  }else{
    if(index<0)return;
    const row=rows[index];
    if(action==='done')row.done=!!value;
    if(action==='title'){
      const title=value.trim().slice(0,160);
      if(!title||title===row.title)return twEditCheckTitle(control,false);
      row.title=title;
    }
    if(action==='remove'){
      rows.splice(index,1);
      focusKey=(rows[index]||rows[index-1])?.id;
    }
    if(action==='move'){
      if(!rows[index+value])return;
      rows.splice(index,1);rows.splice(index+value,0,row);
    }
  }
  const inModal=!!control?.closest('.tw-modal');
  if(phase)twExpanded(idea,t).add(pid);
  twWorkChanged(idea,t,phase,'Zmieniono listę kontrolną');
  const panel=twRoot(id)?.querySelector(inModal?'.tw-modal':'.tw-selected-detail');
  const owner=phase?[...(panel?.querySelectorAll('[data-tw-phase]')||[])].find(item=>item.dataset.twPhase===String(pid)):
    panel?.querySelector('[data-work-checklist]');
  const list=owner?.querySelector('.tw-work-checklist');
  if(!list)return;
  list.hidden=false;
  const nextRow=[...list.querySelectorAll('[data-tw-check-id]')].find(item=>item.dataset.twCheckId===String(focusKey));
  const selector={done:'input',title:'.tw-check-title',move:'summary',remove:'summary'}[action];
  const next=selector&&nextRow?.querySelector(selector);
  (next||list.querySelector('.tw-new-check'))?.focus({preventScroll:true});
}
function twExpected(work){
  return [work.deliverable,work.expected,work.rezultat].find(value=>typeof value==='string'&&value.trim())||'';
}
function twResultItems(work){
  const normalize=value=>{
    if(Array.isArray(value))return value.flatMap(normalize);
    if(typeof value==='string'&&value.trim()){
      const url=safeUserUrl(value);
      return /^https?:\/\//i.test(url)?[{kind:'link',url,title:value}]:[{kind:'text',title:value}];
    }
    if(!value||typeof value!=='object')return [];
    const type=value.kind||value.type;
    if(type==='text')return normalize(value.text||value.title||'');
    const doc=value.documentId||value.docId||value.did||value.ref&&String(value.ref).startsWith('doc:')&&value.ref.slice(4)||(['doc','document'].includes(type)?value.id:'');
    if(doc)return [{kind:'document',id:doc,voteId:value.voteId,title:value.title||value.name}];
    if(value.file||value.attachment)return normalize([{...value.file||value.attachment,kind:'file'}]);
    if(type==='file'||value.fileId||value.dane)return [{kind:'file',id:value.fileId||value.id,title:value.title||value.name||value.nazwa}];
    if(value.url||value.href)return [{kind:'link',url:value.url||value.href,title:value.title||value.name}];
    if(['material','resource','need'].includes(type))return [{kind:type==='resource'?'resource':'material',id:value.id||value.resourceId,title:value.title||value.name}];
    if(type==='task'||value.taskId)return [{kind:'task',id:value.taskId||value.id,title:value.title||value.name}];
    return normalize(value.text||value.description||value.label||value.title||value.name||value.nazwa||'');
  };
  const rows=[...normalize(work.results),...normalize(work.result),...normalize(typeof work.rezultat==='object'?work.rezultat:null),
    ...normalize(typeof work.deliverable==='object'?work.deliverable:null),
    ...(work.resultDoc?[{kind:'document',id:work.resultDoc,voteId:work.resultOfficialVoteId}]:[]),
    ...(work.resultFile?[{kind:'file',id:work.resultFile.id,title:work.resultFile.nazwa||work.resultFile.name}]:[])];
  return [...new Map(rows.map(row=>[[row.kind,row.id||row.url||row.title,row.voteId||''].join(':'),row])).values()];
}
function twPhaseSection(label,content){
  return content?`<div class="tw-phase-section"><h5>${escHtml(label)}</h5>${content}</div>`:'';
}
function twPhaseItem(label,title,attrs='',tag='button',type){
  const icon=type||(/^Link/.test(label)?'file':/Zasób|Powiązanie|Potrzeba/.test(label)?'box':/^Zadanie/.test(label)?'list':'document');
  return `<${tag} ${tag==='button'?'type="button"':''} class="tw-phase-item" ${attrs}>
    ${twIcon(icon)}<span>${escHtml(title)}</span><small>${escHtml(label)}</small>
  </${tag}>`;
}
function twResultCard(label,title,attrs='',tag='button'){
  const body=`<span class="tw-doc-art">${twIcon(label==='Link'?'file':'document')}</span><span><b>${escHtml(title)}</b><small>${escHtml(label)}</small></span><span class="tw-doc-arrow">${twIcon('chevron')}</span>`;
  return `<${tag} ${tag==='button'?'type="button"':''} class="tw-doc-card" ${attrs}>${body}</${tag}>`;
}
function twWorkResult(idea,work,kind,render=twResultCard){
  const rows=kind==='result'?twResultItems(work):(work.materialDocs||[]).map(id=>({kind:'document',id}));
  return rows.map(row=>{
    if(row.kind==='document'){
      const doc=(idea.docs||[]).find(item=>item.did===row.id);
      if(!doc)return row.title?render('Dokument niedostępny',row.title,'','div'):'';
      const action=row.voteId?`sdOpenOfficial(${twArgs(idea.id,doc.did,row.voteId)})`:`openDoc(${twArgs(idea.id,doc.did)})`;
      const style=render===twResultCard?'tw-doc-card':'tw-phase-item';
      return `<button type="button" class="${style} document-row" onclick="${action}">
        ${documentRowContent(doc.title,row.voteId?'Wersja oficjalna':'')}
      </button>`;
    }
    if(row.kind==='file'){
      return row.id?render('Plik',row.title||'Załącznik',`onclick="twOpenResultFile(${twArgs(idea.id,row.id)})"`):render('Plik niedostępny',row.title||'Załącznik','','div');
    }
    if(row.kind==='link'){
      const url=safeUserUrl(row.url);
      return /^https?:\/\//i.test(url)?render('Link',row.title||url,`href="${escAttr(url)}" target="_blank" rel="noopener noreferrer"`,'a'):render('Link niedostępny',row.title||'Link','','div');
    }
    if(row.kind==='resource'||row.kind==='material'){
      const target=(row.kind==='resource'?idea.sharedResources:idea.materialResources)?.find(item=>item.id===row.id);
      return target?render('Zasób lub potrzeba',target.name,`onclick="twOpenWorkResource(${twArgs(idea.id,row.id,row.kind)})"`):render('Powiązanie niedostępne',row.title||'Zasób','','div');
    }
    if(row.kind==='task'){
      const target=(idea.tasks||[]).find(item=>String(item.id)===String(row.id));
      return target?render('Zadanie',twTitle(target),`href="#idea/${idea.id}/zadania?task=${encodeURIComponent(target.id)}"`,'a'):render('Zadanie niedostępne',row.title||'Zadanie','','div');
    }
    return render('Notatka',row.title,`onclick="twOpenResultNote(${twArgs(row.title)})"`);
  }).join('');
}
function twOpenResultNote(text){appModal(`<h3>Rezultat pracy</h3><p class="tw-result-note">${escHtml(text)}</p>`);}
function twResultFiles(work){
  return [work.resultFile,...[work.results].flat().filter(Boolean).map(row=>row.file),...[work.result,work.rezultat,work.deliverable].flatMap(value=>Array.isArray(value)?value:[value]).flatMap(value=>value?[value.file,value.attachment,value]:[])].filter(file=>file?.id&&file?.dane);
}
function twOpenResultFile(id,fileId){
  const idea=ideas.find(row=>row.id===id);
  if(!canAccessTw(idea))return;
  for(const task of idea.tasks||[]){
    const match=[task,...(task.fazy||[]),...(task.removedPhases||[])].find(item=>twResultFiles(item).some(file=>file.id===fileId)||item.pliki?.some(file=>file.id===fileId));
    if(match)return twDownloadWorkFile(id,task.id,match===task?'':match.id,fileId);
  }
}
function twAppendResults(work,value,doc,attachment){
  const addDoc=doc&&!twResultItems(work).some(item=>item.kind==='document'&&item.id===doc&&!item.voteId);
  if(!value&&!addDoc&&!attachment)return false;
  const rows=Array.isArray(work.results)?work.results:(work.results=work.results?[work.results]:[]);
  if(value)rows.push({kind:'text',text:value});
  if(addDoc)rows.push({kind:'document',id:doc});
  if(attachment)rows.push({kind:'file',file:attachment});
  return true;
}
function twWorkLinks(idea,work,render){
  return (work.resources||[]).map(link=>{
    const isNeed=link.kind==='material',row=(isNeed?idea.materialResources:idea.sharedResources)?.find(item=>String(item.id)===String(link.id));
    if(!row&&isNeed){
      const vote=(idea.votes||[]).find(item=>item.kind==='material-need-add'&&String(item.newMaterial?.id)===String(link.id));
      if(vote&&render)return render(vote.open?'Zgłoszona potrzeba':'Potrzeba nie została przyjęta',twNeedLabel(vote.newMaterial),
        vote.open?`onclick="openVote(${twArgs(idea.id,vote.id)})"`:'',vote.open?'button':'div','box');
      if(vote)return `<div class="tw-doc-row"><span>${escHtml(vote.newMaterial.name)}</span><small>${vote.open?'Głosowanie':'Potrzeba nie została przyjęta'}</small></div>`;
    }
    if(!row)return '';
    const status=isNeed?resourceWorkspaceNeedStatus(idea,row).label:row.usedAt?'Wykorzystany':'Zapewniony';
    if(render)return render(status,twNeedLabel(row),`onclick="twOpenWorkResource(${twArgs(idea.id,row.id,link.kind)})"`,'button','box');
    return `<div class="tw-doc-row"><button class="tw-link" onclick="twOpenWorkResource(${twArgs(idea.id,row.id,link.kind)})">${escHtml(row.name)}</button><small>${escHtml(status)}</small></div>`;
  }).join('');
}
function twOpenWorkResource(id,key,kind){switchIdeaTab(id,'zasoby');openResourceWorkspaceLifecycleRow(id,key,kind);}
function twChoiceInput(name,value,options,label){
  return `<div class="tw-work-choice"><input type="hidden" name="${name}" value="${escAttr(value||'')}">${twDropdown(label,value||'',options,key=>`twChooseWorkValue(this,${twArgs(key)})`)}</div>`;
}
function twChooseWorkValue(button,value){
  const container=button.closest('.tw-work-choice'),details=button.closest('details');
  const input=container.querySelector('input');input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));details.querySelector('summary b').textContent=button.textContent;
  details.open=false;
}
function twCompetencyPatch(work,picker,phase=false){
  const names=twReadSkillPicker(picker),current=twWorkSkills(work);
  const catalog=dictionaryEntries().filter(term=>term.category==='competency');
  const terms=names.map(name=>twSkillTerm(name,catalog))
    .filter(term=>term&&(term.status==='active'||current.includes(term.name)));
  return {skillTermIds:[...new Set(terms.map(term=>term.id))],skillTermId:terms[0]?.id||'',
    [phase?'kompetencja':'skill']:terms[0]?.name||names.find(name=>current.includes(name))||''};
}
function twStageWorkCompetencies(id,tid,pid,picker){
  const context=twPhaseContext(id,tid,pid),{t,draft,setupPhase}=context;
  if(!picker||!twCanStageField(context,pid,'skill'))return false;
  const patch=twCompetencyPatch(setupPhase||{...t,...draft.setup},picker,!!pid);
  if(pid)draft.phases.set(pid,{...draft.phases.get(pid),...patch});
  else Object.assign(draft.setup,patch);
  return true;
}
function twWorkEditor(id,tid,pid,field,trigger){
  const context=twPhaseContext(id,tid,pid),{idea,t,phase,work,draft,setupPhase}=context;
  const setup=twSetupFields.has(field);
  if(setup?!twCanStageField(context,pid,field):(!work||pid&&!phase))return;
  const item=setup?(setupPhase||{...t,...draft.setup}):(phase||t),args=twArgs(id,tid,pid,field);
  const title={tytul:'Nazwa fazy',opis:'Opis pracy',people:'Wykonawcy',skill:pid?'Kompetencje fazy':'Kompetencje zadania',deadline:'Termin',estymata:'Szacowany czas',checklist:'Checklista',materials:'Materiał pomocniczy',link:'Dodaj link',expected:'Oczekiwany rezultat',result:'Rezultat pracy',dependencies:'Zależności',resources:'Zasób lub potrzeba',blockReason:'Przyczyna blokady',complete:'Ukończ fazę'}[field];
  if(!title)return;
  const docs=(idea.docs||[]).map(doc=>[doc.did,doc.title]);
  const text=(name,value='',required=false)=>`<textarea name="${name}" aria-label="${escAttr(title)}" rows="2" ${required?'required':''}>${escHtml(value)}</textarea>`;
  const choice=(name,value,options,label)=>twChoiceInput(name,value,options,label);
  let body;
  switch(field){
    case 'people': body=participantsOf(idea).map(name=>`<label class="tw-check"><input type="checkbox" name="people" value="${escAttr(name)}" ${(pid?twPhasePeople(item):twTaskOwners(item)).includes(name)?'checked':''}>${escHtml(name)}</label>`).join('');break;
    case 'dependencies': body=twDraftPhases(t,draft).filter(other=>other.id!==pid).map(other=>`<label class="tw-check"><input type="checkbox" name="dependencies" value="${escAttr(other.id)}" ${item.dependencies?.includes(other.id)?'checked':''}>${escHtml(other.tytul)}</label>`).join('')||'<p>Dodaj inną fazę, aby określić zależność.</p>';break;
    case 'skill': body=twSkillPicker(item);break;
    case 'deadline': body=reTemporalField('value',title,'date',workspaceDateKey(item.deadline),'');break;
    case 'checklist': body=twChecklist(idea,t,phase,true,true);break;
    case 'link': body='<label>Nazwa linku<input name="title" maxlength="160"></label><label>Adres URL<input type="url" name="value" required></label>';break;
    case 'materials': body=choice('doc','',[['','Wybierz dokument'],...docs],'Dokument')+`<label>Lub plik<input type="file" name="file"></label><button type="button" class="tw-link" onclick="twCreateWorkDoc(${twArgs(id,tid,pid,'materials')})">＋ Utwórz dokument</button>`;break;
    case 'result': case 'complete':
      body=(field==='complete'&&item.checklist?.some(row=>!row.done)?'<p>Nie wszystkie punkty listy kontrolnej zostały wykonane.</p>':'')+text('value','')+choice('doc','',[['','Bez dokumentu'],...docs],'Dokument rezultatu')+(field==='result'?`<label>Lub plik<input type="file" name="file"></label><button type="button" class="tw-link" onclick="twCreateWorkDoc(${twArgs(id,tid,pid,'result')})">＋ Utwórz dokument</button>`:'');break;
    case 'resources': body=[...(idea.materialResources||[]).map(row=>['material',row]),...(idea.sharedResources||[]).map(row=>['resource',row])].map(([kind,row])=>`<label class="tw-check"><input type="checkbox" name="resources" value="${escAttr(kind+':'+row.id)}" ${item.resources?.some(link=>link.kind===kind&&link.id===row.id)?'checked':''}>${escHtml(row.name)}</label>`).join('')+`<button type="button" class="tw-link" onclick="twCreateWorkNeed(${twArgs(id,tid,pid)})">＋ Utwórz potrzebę</button>`;break;
    default: body=text('value',typeof item[field]==='string'?item[field]:'',['tytul','blockReason'].includes(field));
  }
  const root=twRoot(id),panel=trigger?.closest('.tw-detail-content')||
    root?.querySelector('.tw-modal .tw-detail-content')||root?.querySelector('.tw-selected-detail .tw-detail-content');
  const phaseRow=pid&&[...(panel?.querySelectorAll('[data-tw-phase]')||[])].find(el=>el.dataset.twPhase===pid);
  const owner=trigger?.closest('[data-tw-section=meta]')||phaseRow?.querySelector('.tw-phase-body')||(!pid&&!setup?panel?.querySelector('[data-tw-section=add-work]'):null)||panel?.querySelector('[data-tw-section="'+({result:'result',materials:'materials',resources:'resources',checklist:'timeline'}[field]||'meta')+'"]')||
    (['result','materials','resources'].includes(field)?panel?.querySelector('[data-tw-section="add-work"]'):null);
  if(!owner)return;
  panel.querySelector('.tw-work-editor')?.remove();
  panel.querySelectorAll('.tw-menu[open]').forEach(menu=>{menu.open=false;});
  if(phaseRow)phaseRow.querySelector('details')?.setAttribute('open','');
  const actions=`<div class="tw-title-actions">${twAction('Anuluj','close',"this.closest('.tw-work-editor').remove()")}${field==='checklist'?'':twAction(field==='complete'?'Potwierdź ukończenie':'Zatwierdź zmiany','check','',{primary:true,submit:true})}</div>`;
  const heading=`<div class="tw-section-heading"><b>${title}</b>${actions}</div>`;
  owner.insertAdjacentHTML('beforeend',field==='checklist'?`<div class="tw-work-editor">${heading}${body}</div>`:`<form class="tw-form tw-work-editor" onsubmit="event.preventDefault();twSaveWork(${args},this)">${heading}${body}</form>`);
  const edit=owner.querySelector('.tw-work-editor');
  const search=field==='skill'?edit.querySelector('.tw-skill-search input'):null;
  if(search){
    edit.dataset.twSkillPhase=pid;
    search.type='search';
    search.setAttribute('aria-label','Szukaj kompetencji w słowniku');
    search.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing)event.preventDefault();});
  }
  (search||edit.querySelector('textarea,input:not([type=hidden]),summary,button'))?.focus({preventScroll:true});
  edit.scrollIntoView({block:'nearest'});
}
async function twSaveWork(id,tid,pid,field,form){
  const context=twPhaseContext(id,tid,pid),{idea,t,phase,work,draft,setupPhase}=context;
  const setup=twSetupFields.has(field);
  if(setup?!twCanStageField(context,pid,field):(!work||pid&&!phase))return;
  const item=phase||t,data=new FormData(form),value=String(data.get('value')||'').trim();
  const doc=idea.docs?.find(row=>row.did===data.get('doc'));
  let change={};
  if(setup){
    let patch;
    switch(field){
      case 'people': {
        const names=[...new Set(data.getAll('people').filter(name=>participantsOf(idea).includes(name)))];
        const owner=names.includes(setupPhase?.wlasciciel)?setupPhase.wlasciciel:names[0]||null;
        patch=pid?{wlasciciel:owner,wlasciciele:owner?[owner]:[],wspolpracownicy:names.filter(name=>name!==owner)}:{assignedTo:owner,assignees:names};
        break;
      }
      case 'dependencies': {
        const dependencies=data.getAll('dependencies'),preview={fazy:twDraftPhases(t,draft)};
        if(!pid||dependencies.some(key=>!twCanDepend(preview,setupPhase,key)))return toast('Zależności utworzyłyby pętlę.','warn');
        patch={dependencies};break;
      }
      case 'skill':
        if(twStageWorkCompetencies(id,tid,pid,form.querySelector('.tw-skill-picker')))twRefresh(id);
        return;
      case 'deadline': if(value&&workspaceDateKey(value)!==value)return;patch={deadline:value};break;
      case 'tytul': if(!value)return;patch={tytul:value.slice(0,160)};break;
      default: patch={[field]:value};
    }
    if(pid)draft.phases.set(pid,{...draft.phases.get(pid),...patch});
    else Object.assign(draft.setup,patch);
    twRefresh(id);return;
  }
  switch(field){
    case 'complete': return twPhaseTransition(id,tid,pid,'done',value,doc?.did);
    case 'resources': item.resources=data.getAll('resources').flatMap(key=>{
      const split=key.indexOf(':'),kind=key.slice(0,split),resourceId=key.slice(split+1);
      const entries=kind==='material'?idea.materialResources:kind==='resource'?idea.sharedResources:[];
      return entries?.some(row=>row.id===resourceId)?[{kind,id:resourceId}]:[];
    });break;
    case 'result': case 'materials': {
      const file=data.get('file');
      if(file?.size>2000000)return toast('Maksymalny rozmiar pliku to 2 MB.','warn');
      let attachment;
      if(file?.size){
        try{attachment={id:crypto.randomUUID(),nazwa:file.name,dane:await fileAsData(file),kto:MY_NAME,kiedy:TODAY};}catch{return toast('Nie udało się odczytać pliku.','warn');}
        const current=twPhaseContext(id,tid,pid);
        if(!current.work||current.t!==t||current.phase!==phase)return;
      }
      if(field==='result'){
        if(!twAppendResults(item,value,doc?.did,attachment))return;
      }else{
        if(doc)item.materialDocs=[...new Set([...(item.materialDocs||[]),doc.did])];
        if(attachment)(item.pliki||=[]).push(attachment);
        if(doc||attachment)change={kind:'material',attachment:doc?{documentId:doc.did,title:doc.title}:{fileId:attachment.id,phaseId:pid,title:attachment.nazwa}};
      }
      break;
    }
    case 'link': {
      const url=safeUserUrl(value);
      if(!/^https?:\/\//i.test(url))return toast('Podaj adres zaczynający się od https:// lub http://.','warn');
      (item.links||=[]).push({url,title:String(data.get('title')||'').trim()});change={kind:'material'};break;
    }
    case 'blockReason': if(!phase||!value)return;phase.blockReason=value;phase.paused=false;break;
    default: return;
  }
  twWorkChanged(idea,t,phase,field==='opis'&&phase?'Zmieniono opis fazy':change.kind==='material'?'Dodano materiał':field==='deadline'?'Zmieniono termin':'Zmieniono informacje o pracy',change);
}
function twCreateWorkDoc(id,tid,pid,kind){
  const {work,idea,t,phase}=twPhaseContext(id,tid,pid);
  if(!work||pid&&!phase)return;
  appModal(`<h3>Utwórz dokument</h3><form class="tw-form" onsubmit="event.preventDefault();twSaveWorkDoc(${twArgs(id,tid,pid,kind)},this.elements.title.value)"><input name="title" aria-label="Tytuł dokumentu" required maxlength="160"><button class="inv-primary">Utwórz i otwórz</button></form>`);
}
function twSaveWorkDoc(id,tid,pid,kind,title){
  const {work,idea,t,phase}=twPhaseContext(id,tid,pid);
  if(!work||pid&&!phase||!title.trim()||!['result','materials'].includes(kind))return;
  const did=crypto.randomUUID(),name=title.trim(),html='<h2>'+escHtml(name)+'</h2>';
  (idea.docs||=[]).push({did,title:name,desc:'',by:MY_NAME,date:TODAY,html,docKind:'task',taskId:tid,sections:[{id:crypto.randomUUID(),title:name,html,state:'writing',penHolder:MY_NAME,penRequests:[],open:true,editing:true}],versions:[{date:TODAY,by:MY_NAME,note:'Utworzenie dokumentu'}]});
  const item=phase||t;
  if(kind==='result')twAppendResults(item,'',did);else item.materialDocs=[...(item.materialDocs||[]),did];
  closeAppModal();twWorkChanged(idea,t,phase,'Utworzono dokument');openDoc(id,did);
}
function twCreateWorkNeed(id,tid,pid){
  const {work,phase}=twPhaseContext(id,tid,pid);
  if(!work||pid&&!phase)return;
  switchIdeaTab(id,'zasoby');openResourceCreatePanel(id);
  Object.assign(resourceCreateDraft(id),{taskId:tid,taskPhaseId:pid,taskWorkspaceOrigin:tid});
  openIdea(id,true);
}
function twChooseSupport(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea)||!taskWorkspaceCanEdit(idea))return;
  const choices=twJoinTargets(t);
  if(choices.length===1)return twConfirmSupport(id,tid,choices[0]?.id||'');
  if(!choices.length)return;
  appModal(`<h3>Wybierz zakres pracy</h3><div class="tw-join-choices">${choices.map(phase=>
    `<button class="inv-secondary" type="button" onclick="twConfirmSupport(${twArgs(id,tid,phase?.id||'')})">${escHtml(phase?'Faza · '+phase.tytul:'Całe zadanie · '+twTitle(t))}</button>`).join('')}</div>`);
}
function twConfirmSupport(id,tid,pid){
  const {idea,t,phase}=twPhaseContext(id,tid,pid),item=phase||t;
  if(!t||pid&&!phase||!canAccessTw(idea)||!taskWorkspaceCanEdit(idea)||!twJoinTargets(t).includes(phase||null))return;
  const support=item.support||{},skill=duRecord(support.skill)?.name||phase?.kompetencja;
  const facts=[support.note||phase?.opis||t.opis,skill,workspaceDeadline(support.deadline||item.deadline)?.exact,support.estimate||phase?.estymata].filter(Boolean);
  appModal(`<h3>${phase?'Dołącz do fazy':'Podejmij całe zadanie'}</h3><p><b>${escHtml(phase?twTitle(t)+' · '+phase.tytul:twTitle(t))}</b></p><p>Dołączenie przypisuje odpowiedzialność. Pracę możesz rozpocząć osobno.</p>${facts.map(text=>`<p>${escHtml(text)}</p>`).join('')}<button class="tw-link" onclick="closeAppModal();twOpenChat(${twArgs(id,tid)})">Otwórz komunikator</button> <button class="inv-primary" onclick="twJoinSupport(${twArgs(id,tid,pid)})">${support.mode==='approval'?'Wyślij prośbę':'Potwierdź dołączenie'}</button>`);
}
function twAddWorker(task,phase,name){
  if(phase){
    if(phase.wlasciciele?.length)(phase.wspolpracownicy||=[]).push(name);
    else Object.assign(phase,{wlasciciele:[name],wlasciciel:name});
  }else{
    task.assignees=[...twTaskOwners(task),name];task.assignedTo=task.assignees[0];
  }
}
function twJoinTask(id,tid){
  const {t}=twFindTask(id,tid);
  if(!t)return;
  if(t.support?.mode==='approval')return twConfirmSupport(id,tid,'');
  twJoinSupport(id,tid,'');
}
function twJoinSupport(id,tid,pid){
  const {idea,t,phase}=twPhaseContext(id,tid,pid),item=phase||t;
  if(!t||pid&&!phase||!canAccessTw(idea)||!taskWorkspaceCanEdit(idea)||!twJoinTargets(t).includes(phase||null))return;
  const approval=item.support?.mode==='approval';
  if(approval){
    if(item.joinRequests?.some(row=>row.person===MY_NAME&&row.status==='pending'))return toast('Prośba już oczekuje na akceptację.','warn');
    (item.joinRequests||=[]).push({id:crypto.randomUUID(),person:MY_NAME,status:'pending'});
  }else twAddWorker(t,phase,MY_NAME);
  const recipients=[...new Set([t.createdBy,...(phase?twPhasePeople(phase):twTaskOwners(t))])].filter(name=>name&&name!==MY_NAME);
  recipients.forEach(name=>notifyDemoPerson(name,approval?'Nowa prośba o dołączenie':'Do pracy dołącza '+MY_NAME,id,'zadania','tasks',{taskId:tid,phaseId:pid}));
  closeAppModal();twWorkChanged(idea,t,phase,approval?MY_NAME+' prosi o dołączenie':MY_NAME+' dołącza do pracy');
}
function twSupportAnswer(id,tid,pid,key,approve){
  const {idea,t,phase,structure,work}=twPhaseContext(id,tid,pid),item=phase||t,request=item?.joinRequests?.find(row=>row.id===key);
  if(!structure&&!(work&&phase?.wlasciciele?.[0]===MY_NAME)||pid&&!phase||!pid&&t?.fazy?.length||request?.status!=='pending')return;
  if(approve&&!twSupportSlots(item,!!phase))return toast('Wszystkie miejsca są już zajęte.','warn');
  request.status=approve?'accepted':'rejected';request.resolvedBy=MY_NAME;request.resolvedAt=new Date().toISOString();
  if(approve&&!(phase?twPhasePeople(phase):twTaskOwners(t)).includes(request.person))twAddWorker(t,phase,request.person);
  notifyDemoPerson(request.person,approve?'Zaakceptowano prośbę o dołączenie':'Odrzucono prośbę o dołączenie',id,'zadania','tasks',{taskId:tid,phaseId:pid});
  twWorkChanged(idea,t,phase,(approve?'Zaakceptowano zgłoszenie: ':'Odrzucono zgłoszenie: ')+request.person);
}
function twLeaveSupport(id,tid,pid){
  const {idea,t,phase}=twPhaseContext(id,tid,pid);
  if(!t||pid&&!phase||!pid&&t.fazy?.length||t.ukonczone||phase?.stan==='zrobiona'||!taskWorkspaceCanEdit(idea))return;
  const people=phase?twPhasePeople(phase):twTaskOwners(t);
  if(!people.includes(MY_NAME))return;
  const remaining=people.filter(name=>name!==MY_NAME);
  if(phase)Object.assign(phase,{wlasciciel:remaining[0]||null,wlasciciele:remaining.slice(0,1),wspolpracownicy:remaining.slice(1)});
  else Object.assign(t,{assignees:remaining,assignedTo:remaining[0]||null});
  if(!remaining.length){
    if(phase&&phase.stan!=='zrobiona')Object.assign(phase,{stan:'nieobsadzona',paused:false,ruszyla:false});
    if(!twTaskOwners(t).length&&!(t.fazy||[]).some(item=>item.stan!=='zrobiona'&&twPhasePeople(item).length))t.workStatus='open';
  }

  if(t.createdBy&&t.createdBy!==MY_NAME)notifyDemoPerson(t.createdBy,MY_NAME+' rezygnuje z pracy',id,'zadania','tasks',{taskId:tid,phaseId:pid});
  twWorkChanged(idea,t,phase,MY_NAME+' rezygnuje z pracy');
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
    const actions=lane.column&&canEdit?twMenu('Ustawienia kolumny',twActionIcon('more'),twOption('Edytuj kolumnę',`twColumnForm(${twArgs(id,lane.id)})`)+twOption('Przesuń w lewo',`twColumnStep(${twArgs(id,lane.id,-1)})`)+twOption('Przesuń w prawo',`twColumnStep(${twArgs(id,lane.id,1)})`)+twOption('Usuń kolumnę',`twDeleteColumnPrompt(${twArgs(id,lane.id)})`)):'';
    const headerDrag=lane.column&&canEdit?`draggable="true" ondragstart="twDragColumn(event,${twArgs(lane.id)})" ondragend="twClearDrag()"`:'';
    const add=taskWorkspaceCanEdit(idea)?twAction('Dodaj zadanie','plus',`twCreateIn(${twArgs(id,group,lane.id)})`):'';
    return `<section class="tw-column tone-${lane.color}" data-lane="${escAttr(lane.id)}" ondragover="twHoverDrop(event,this)" ondragleave="if(!this.contains(event.relatedTarget))this.classList.remove('tw-drop')" ondrop="twDropLane(event,${twArgs(id,group,lane.id)})">
      <header ${headerDrag}><h3>${escHtml(lane.name)} <small>${lane.tasks.length}</small></h3><div class="tw-title-actions">${add}${actions}</div></header>
      ${lane.column?.description?`<p class="tw-column-note">${escHtml(lane.column.description)}</p>`:''}
      ${lane.column?.from||lane.column?.to?`<small class="tw-column-note">${[lane.column.from,lane.column.to].filter(Boolean).map(day=>escHtml(fmtDate(day))).join(' – ')}</small>`:''}
      ${view.progress&&lane.tasks.length?`<small class="tw-column-note">Ukończono ${lane.tasks.filter(task=>taskWorkspaceStatus(task).key==='done').length} z ${lane.tasks.length}</small>`:''}
      <div class="tw-cards">${lane.tasks.map(task=>twCard(idea,task,state,true,view)).join('')}</div></section>`;
  }).join('');
  return `<div class="tw-board-controls">${views}<button type="button" class="tw-link" onclick="twViewForm(${id})">＋ Widok</button><div class="tw-board-options">${grouping}${options}</div></div>
    <div class="tw-board" tabindex="0" aria-label="Kolumny tablicy">${columns}${group==='custom'&&canEdit?twAction('Dodaj kolumnę','plus',`twColumnForm(${id})`):''}</div>`;
}
function twList(idea,state,view,rows){
  const id=idea.id,group=Object.hasOwn(twGroups,state.listGroup)?state.listGroup:'';
  const filter=state.mine?'mine':state.free?'free':'all';
  const tasks=idea.tasks||[];
  const counts={all:tasks.length,mine:tasks.filter(task=>taskWorkspacePeople(task).includes(MY_NAME)).length,free:taskWorkspaceCanEdit(idea)?tasks.filter(twUnclaimed).length:0};
  const quick=[['all','Wszystkie'],['mine','Moje'],['free','Do dołączenia']].map(([key,label])=>
    `<button type="button" aria-pressed="${filter===key}" onclick="twQuickFilter(${twArgs(id,key)})">${label}<small>${counts[key]}</small></button>`).join('');
  const groups=twLanesFor(idea,rows,view,group).filter(lane=>lane.tasks.length);
  const selected=rows.find(task=>String(task.id)===String(state.selected))||rows[0];
  state.selected=selected?.id||'';
  const left=groups.map(lane=>`<section>${lane.name?`<div class="tw-group-title"><h3>${escHtml(lane.name)} <small>${lane.tasks.length}</small></h3></div>`:''}${lane.tasks.map(task=>twCard(idea,task,state,false)).join('')}</section>`).join('');
  const history=selected&&state.historyTask===selected.id&&!state.createTask?twHistoryPanel(idea,selected,state):'';
  return `<div class="tw-list-layout ${history?'tw-with-history':''}"><div class="tw-list-scroll">${twToolbar(idea,state,view,'title')}<nav class="tw-quick" aria-label="Zakres listy zadań">${quick}</nav><div class="tw-list-tools">${twToolbar(idea,state,view,'search')}<div class="tw-list-group">${twMenu('Grupuj zadania',twIcon('skill'),[['','Bez grupowania'],...Object.entries(twGroups)].map(([key,label])=>twOption(label,`twFilter(${twArgs(id,'listGroup',key)})`,group===key)).join(''),'','',{hint:false})}</div></div>${twTeamTaskFilters(idea,state)}${left||'<p class="tw-empty">Brak zadań pasujących do filtrów.</p>'}</div>
    <div class="tw-detail-scroll"><div class="tw-selected-detail">${state.createTask&&!(typeof matchMedia==='function'&&matchMedia('(max-width:680px)').matches)?twCreateTaskView(idea,state.createTask):selected?twCurrentDetail(idea,selected):'<p class="tw-empty">Wybierz zadanie z listy.</p>'}</div></div>${history}</div>`;
}
function twModal(idea,task){
  const state=taskWorkspaceState(idea.id),history=state.historyTask===task.id?twHistoryPanel(idea,task,state):'';
  return `<div class="tw-overlay" onclick="if(event.target===this)twCloseTask(${idea.id})"><section class="tw-modal" tabindex="-1" role="dialog" aria-modal="true" aria-label="${escAttr(twTitle(task))}" onkeydown="twModalKey(event,${idea.id})">${twCurrentDetail(idea,task,true)}${history}</section></div>`;
}
function twModalKey(event,id){
  const draft=taskWorkspaceState(id).editTask;
  if(event.key==='Escape'&&event.currentTarget.querySelector('.th-person.board-person-hover-open'))return;
  if(event.key==='Escape'&&draft&&twTaskDraft(id,draft.taskId)){event.preventDefault();twFinishTaskEdit(id,draft.taskId,false);return;}
  if(event.key==='Escape'){event.preventDefault();if(taskWorkspaceState(id).historyTask)twToggleHistory(id,taskWorkspaceState(id).historyTask);else twCloseTask(id);return;}
  if(event.key!=='Tab')return;
  const buttons=[...event.currentTarget.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],summary')].filter(el=>el.getClientRects().length);
  if(!buttons.length)return;
  if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1).focus();}
  if(!event.shiftKey&&document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0].focus();}
}
function twRender(idea,id){
  const state=taskWorkspaceState(id),mode=twMode(id),view=twView(idea);
  for(const task of idea.tasks||[]){
    migrateTaskModel(task);
    let lastPoll=tpLastNumber(task);
    for(const row of task.workElements||[]){
      if(row.type==='poll'&&!row.pollNumber)row.pollNumber=++lastPoll;
    }
    if(typeof thCapture==='function')thCapture(idea,task);
    if(task.fazy?.length){
      twArchiveTaskPhases(task);
      if(typeof thCapture==='function')thCapture(idea,task);
      queuePersistence();
    }
  }
  const full=idea.tasks?.find(task=>twCanvasState(id,task.id));
  if(full)return `<section class="tw tw-canvas-root" data-task-workspace="${id}">${twDetail(idea,full)}</section>`;
  const rows=twRows(idea,view);
  const modal=(idea.tasks||[]).find(task=>String(task.id)===String(state.modalTask));
  return `<section class="tw" data-task-workspace="${id}" data-mode="${mode}">${mode==='board'?twToolbar(idea,state,view):''}${mode==='gallery'?tgGallery(idea,state,view,rows):mode==='board'?twBoard(idea,state,view,rows):twList(idea,state,view,rows)}${state.createTask&&(mode!=='list'||typeof matchMedia==='function'&&matchMedia('(max-width:680px)').matches)?`<div class="tw-overlay"><section class="tw-modal" role="dialog" aria-modal="true" aria-label="Dodaj zadanie">${twCreateTaskView(idea,state.createTask)}</section></div>`:modal&&(mode!=='list'||typeof matchMedia==='function'&&matchMedia('(max-width:680px)').matches)?twModal(idea,modal):''}</section>`;
}
function twRoot(id){return document.querySelector(`#s-idea.on [data-task-workspace="${id}"]`);}
function twRefresh(id,focusSearch=false){
  const root=twRoot(id),idea=ideas.find(idea=>idea.id===id);
  if(!idea)return;
  if(!root)return taskWorkspaceRefresh(id);
  const ui=taskWorkspaceState(id);
  const oldGallery=root.querySelector('.tg-scroll');
  if(oldGallery&&ui.canvas)ui.galleryOffset=oldGallery.scrollTop;
  const pageOffset=[window.scrollX,window.scrollY];
  const selectors=['.tg-scroll','.tw-canvas-scroll','.tw-list-scroll','.tw-detail-scroll','.tw-board','.tw-modal','.tw-history-panel'];
  const offsets=selectors.map(selector=>{const el=root.querySelector(selector);return [el?.scrollLeft||0,el?.scrollTop||0];});
  const columnScroll=new Map([...root.querySelectorAll('.tw-column')].map(column=>[column.dataset.lane,column.querySelector('.tw-cards')?.scrollTop||0]));
  const disclosures=[...root.querySelectorAll('[data-tw-disclosure][open]')].map(el=>el.dataset.twDisclosure);
  const position=root.querySelector('.tw-search')?.selectionStart;
  const filtersOpen=!!root.querySelector('.tw-filter-popover[open]');
  twCloseDescriptionEmoji();
  root.outerHTML=twRender(idea,id);
  const next=twRoot(id);
  if(!document.activeElement?.closest('#discover-chats'))next.querySelector('.tw-canvas-scroll')?.focus({preventScroll:true});
  next.querySelectorAll('.tw-work-grid').forEach(twWorkPlace);
  selectors.forEach((selector,index)=>{const el=next.querySelector(selector);if(el){el.scrollLeft=offsets[index][0];el.scrollTop=offsets[index][1];}});
  if(next.querySelector('.tg-scroll')&&ui.galleryOffset!=null){
    next.querySelector('.tg-scroll').scrollTop=ui.galleryOffset;
    delete ui.galleryOffset;
  }
  next.querySelectorAll('.tw-column').forEach(column=>{
    const cards=column.querySelector('.tw-cards');
    if(cards)cards.scrollTop=columnScroll.get(column.dataset.lane)||0;
  });
  next.querySelectorAll('[data-tw-disclosure]').forEach(el=>{el.open=disclosures.includes(el.dataset.twDisclosure);});
  if(filtersOpen){const filter=next.querySelector('.tw-filter-popover');if(filter)filter.open=true;}
  if(window.scrollX!==pageOffset[0]||window.scrollY!==pageOffset[1]){
    window.scrollTo({left:pageOffset[0],top:pageOffset[1],behavior:'instant'});
  }
  if(focusSearch){const search=next.querySelector('.tw-search');search?.focus({preventScroll:true});if(position!=null)search?.setSelectionRange(position,position);}
}
function twCloseTask(id){
  twCloseDescriptionEmoji();
  const state=taskWorkspaceState(id),root=twRoot(id),taskId=state.modalFocus||state.modalTask;
  state.modalTask='';state.modalFocus='';delete state.workSectionDraft;delete state.createTask;delete state.historyTask;delete state.thPreview;delete state.editTask;
  root?.querySelector('.tw-overlay')?.remove();
  [...(root?.querySelectorAll('[data-tw-task]')||[])].find(el=>el.dataset.twTask===String(taskId))?.querySelector('.tg-more,.tw-card-open,button.tw-card-title')?.focus({preventScroll:true});
}
function twOpenTask(id,tid,trigger){
  const root=twRoot(id),idea=ideas.find(item=>item.id===id),state=taskWorkspaceState(id);
  const task=idea&&twRows(idea,twView(idea)).find(item=>String(item.id)===String(tid));
  if(!root||!task)return;
  twCloseDescriptionEmoji();
  if(state.editTask?.taskId!==task.id)delete state.editTask;
  if(state.workSectionDraft?.taskId!==task.id)delete state.workSectionDraft;
  delete state.createTask;
  if(state.historyTask&&state.historyTask!==task.id){
    state.historyTask=task.id;
    state.selected=task.id;
    if(twMode(id)!=='list'||matchMedia('(max-width:680px)').matches)state.modalTask=task.id;
    twRefresh(id);return;
  }
  state.selected=task.id;
  if(twMode(id)!=='list'||matchMedia('(max-width:680px)').matches){
    if(trigger||!state.modalFocus)state.modalFocus=task.id;
    state.modalTask=task.id;root.querySelector('.tw-overlay')?.remove();
    root.insertAdjacentHTML('beforeend',twModal(idea,task));root.querySelector('.tw-modal')?.focus({preventScroll:true});
  }else{
    const panel=root.querySelector('.tw-selected-detail');
    panel.innerHTML=twCurrentDetail(idea,task);
    panel.parentElement.scrollTop=0;
  }
  root.querySelectorAll('[data-tw-task]').forEach(card=>{const selected=card.dataset.twTask===String(tid);card.classList.toggle('on',selected);card.querySelector('.tg-more,.tw-card-open,button.tw-card-title').setAttribute('aria-current',String(selected));});
}
function twStep(id,offset){
  const idea=ideas.find(item=>item.id===id),state=taskWorkspaceState(id);
  if(!idea)return;
  const view=twView(idea),visible=twRows(idea,view);
  const rows=twMode(id)==='board'?[...new Map(twLanesFor(idea,visible,view,view.group).flatMap(lane=>lane.tasks).map(task=>[task.id,task])).values()]:visible;
  const index=rows.findIndex(task=>String(task.id)===String(state.modalTask));
  if(rows[index+offset])twOpenTask(id,rows[index+offset].id);
}
function twEditKey(event,field){
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();field.value=field.defaultValue;field.blur();}
  if(event.key==='Enter'&&field.tagName==='INPUT'){event.preventDefault();field.blur();}
}
function twStartTaskEdit(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanSetup(idea,t))return;
  const state=taskWorkspaceState(id);
  if(twTaskDraft(id,t.id))return;
  state.editTask={taskId:t.id,owner:currentUserSubject(),values:{},setup:{},phases:new Map(),added:new Map(),removed:new Set(),order:null};
  twRefresh(id);
  twRoot(id)?.querySelector('.tw-detail-content [data-tw-draft-field="title"]')?.focus({preventScroll:true});
}
function twEditTaskValue(id,tid,key,value){
  const draft=twTaskDraft(id,tid);
  const {idea,t}=twFindTask(id,tid);
  if(draft&&t&&twCanChange(idea,t)&&['title','opis','deliverable','deadline','estymata'].includes(key))draft.values[key]=value;
}
function twOpenTaskEditDate(id,tid){
  const {idea,t}=twFindTask(id,tid),draft=twTaskDraft(id,tid);
  if(!t||!draft||!twCanChange(idea,t))return;
  const day=workspaceDateKey(draft.values.deadline??(t.deadline||t.termin))||workspaceDateKey(new Date());
  twDatePicker={id,tid,month:day.slice(0,7),choose:value=>`twSetTaskEditDate(${twArgs(id,tid,value)})`};
  appModal(`<h3>Termin zadania</h3><div id="tw-date-picker">${twDateGrid()}</div>`);
}
function twEditBoardTaskDate(id,tid){
  twOpenTask(id,tid);
  if(!twTaskDraft(id,tid))twStartTaskEdit(id,tid);
  twOpenTaskEditDate(id,tid);
}
function twSetTaskEditDate(id,tid,day){
  if(day&&workspaceDateKey(day)!==day)return;
  twEditTaskValue(id,tid,'deadline',day);closeAppModal();twRefresh(id);
}
function twFinishTaskEdit(id,tid,save){
  const {idea,t}=twFindTask(id,tid),draft=twTaskDraft(id,tid),state=taskWorkspaceState(id);
  if(!t||!draft)return;
  if(save){
    if(!twCanSetup(idea,t))return;
    const root=twRoot(id),panel=root?.querySelector('.tw-modal .tw-detail-content')||root?.querySelector('.tw-selected-detail .tw-detail-content');
    const skillEditor=panel?.querySelector('.tw-work-editor[data-tw-skill-phase]');
    if(skillEditor&&!twStageWorkCompetencies(id,tid,skillEditor.dataset.twSkillPhase,skillEditor.querySelector('.tw-skill-picker')))return;
    if(!twCanChange(idea,t)&&(Object.keys(draft.values).length||Object.keys(draft.setup).length||draft.order||draft.removed.size))return;
    for(const [pid,patch] of draft.phases)if(Object.keys(patch).some(field=>!twCanStageField(twPhaseContext(id,tid,pid),pid,['wlasciciel','wlasciciele','wspolpracownicy'].includes(field)?'people':field)))return;
    if(draft.values.title!==undefined&&!draft.values.title.trim()){
      const input=twRoot(id)?.querySelector('[data-tw-draft-field="title"]');
      input?.reportValidity();input?.focus();return;
    }
    if(twPrepareDescriptionFiles(draft,()=>twTaskDraft(id,tid)===draft,()=>twFinishTaskEdit(id,tid,true)))return;
    const before={title:twTitle(t),opis:t.opis||t.desc||'',deliverable:twExpected(t),estymata:t.estymata||'',deadline:workspaceDateKey(t.deadline||t.termin)};
    let changed=twCanChange(idea,t)&&twApplyDescriptionFiles(t,draft);
    for(const [key,raw] of Object.entries(draft.values)){
      const value=raw.trim();
      if(value===before[key])continue;
      changed=true;
      t[key]=value;
      if(key==='title')t.tytul=value;
      if(key==='opis'){t.desc=value;delete t.workspaceSummary;}
      if(key==='deliverable'&&typeof t.rezultat!=='object')t.rezultat=value;
      if(key==='deadline')t.termin=value;
    }
    const previousOwners=new Map([['',twTaskOwners(t)],...(t.fazy||[]).map(phase=>[phase.id,twPhasePeople(phase)])]);
    const changesSetup=Object.entries(draft.setup).filter(([key,value])=>JSON.stringify(t[key])!==JSON.stringify(value));
    if(changesSetup.length){Object.assign(t,Object.fromEntries(changesSetup));changed=true;}
    if(draft.order||draft.removed.size||draft.phases.size){
      const previousPhases=t.fazy||[];
      const live=new Map(previousPhases.map(phase=>[phase.id,phase]));
      const preview=twDraftPhases(t,draft);
      const removed=(t.fazy||[]).filter(phase=>draft.removed.has(phase.id));
      for(const row of preview){
        const phase=live.get(row.id)||draft.added.get(row.id);
        Object.assign(phase,draft.phases.get(row.id)||{});
        if(phase.dependencies?.some(id=>draft.removed.has(id)))phase.dependencies=phase.dependencies.filter(id=>!draft.removed.has(id));
      }
      if(removed.length)(t.removedPhases||=[]).push(...removed);
      t.fazy=preview.map(row=>live.get(row.id)||draft.added.get(row.id));
      twCarryTaskAssignments(t,previousPhases);
      t.workTimeline=true;twRenumber(t);changed=true;
    }
    if(changed){
      if(typeof dictionaryUsageCache!=='undefined')dictionaryUsageCache?.clear();
      taskActivity(t,'Zmieniono założenia zadania');
      queuePersistence();
      for(const work of [t,...(t.fazy||[])]){
        const phase=work!==t,old=previousOwners.get(phase?work.id:'')||[],next=phase?twPhasePeople(work):twTaskOwners(t);
        for(const name of new Set([...old,...next]))if(name!==MY_NAME&&old.includes(name)!==next.includes(name)){
          notifyDemoPerson(name,(next.includes(name)?'Przydzielono Ci pracę: ':'Zmieniono Twój przydział: ')+(phase?work.tytul:twTitle(t)),id,'zadania','tasks',{taskId:t.id,phaseId:phase?work.id:''});
        }
      }
    }
  }
  delete state.editTask;delete state.newPhase;
  twRefresh(id);
  twRoot(id)?.querySelector('[aria-label="Edytuj założenia zadania"]')?.focus({preventScroll:true});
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
function twInvite(id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!twCanChange(idea,t)||t.ukonczone)return;
  const phases=(t.fazy||[]).filter(phase=>phase.stan!=='zrobiona'&&(!phase.wlasciciele?.length||phase.wlasciciele[0]===MY_NAME));
  if(!t.fazy?.length){
    if(!twTaskDraft(id,tid))twStartTaskEdit(id,tid);
    return twWorkEditor(id,tid,'','people');
  }
  if(!phases.length)return;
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
  const view=twView(idea),group=twMode(id)==='board'?view.group:'status';
  if(!isActiveProjectMember(idea)&&!(group==='custom'&&view.private&&twCanStructure(idea,view)))return;
  appModal(`<h3>Przenieś zadanie</h3><div class="tw-form">${twLanesFor(idea,twRows(idea,view),view,group).filter(lane=>group!=='deadline'||lane.id!=='pastDone').map(lane=>twOption(lane.name,`closeAppModal();twMove(${twArgs(id,tid,group,lane.id)})`)).join('')}</div>`);
}
function twMove(id,tid,group,key,before=''){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea)||!Object.hasOwn(twGroups,group)||group==='deadline'&&key==='pastDone')return;
  if(group==='person'&&t.fazy?.length&&!taskWorkspacePeople(t).includes(key))return toast('Wykonawców zmienisz w poszczególnych fazach.','warn');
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
  if(group==='deadline'){twEditBoardTaskDate(id,tid);return;}
  if(group==='person'){
    if(task.fazy?.length)return;
    twOpenTask(id,tid);
    if(!twSetupDraft(idea,task))twStartTaskEdit(id,tid);
    return twWorkEditor(id,tid,'','people');
  }
  if(group==='status'&&taskWorkspaceStatus(task).key!==key)twSetWorkStatus(id,tid,key==='done'?'finish':key);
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
  const {id,tid,month,bounds,proposal,group,clearLabel}=twDatePicker;
  const choose=twDatePicker.choose||((day)=>`twChooseDate(${twArgs(id,tid,day,proposal,group)})`);
  const first=month+'-01',date=new Date(first+'T12:00Z'),pad=(date.getUTCDay()+6)%7;
  date.setUTCMonth(date.getUTCMonth()+1);
  const days=(date-Date.parse(first+'T12:00Z'))/86400000;
  return `<div class="tw-date-bar"><button type="button" aria-label="Poprzedni miesiąc" onclick="twDateMonth(-1)">‹</button><b>${new Date(first+'T12:00Z').toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</b><button type="button" aria-label="Następny miesiąc" onclick="twDateMonth(1)">›</button></div>
    <div class="tw-date-grid">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,index)=>{
      const day=workspaceDateOffset(first,index),fits=!bounds||(!bounds[0]||day>=bounds[0])&&(!bounds[1]||day<=bounds[1]);
      return `<button type="button" aria-label="${escAttr(fmtDate(day))}" ${fits?'':'disabled'} onclick="${choose(day)}">${index+1}</button>`;
    }).join('')}</div>
    ${!group?`<button type="button" class="tw-link" onclick="${choose('')}">${clearLabel||'Wyczyść termin'}</button>`:''}`;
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
  const before=workspaceDateKey(t.deadline||t.termin);
  if(before===day)return;
  t.deadline=t.termin=day;taskActivity(t,'Zmieniono termin',{kind:'deadline',before,after:day});queuePersistence();twRefresh(idea.id);
}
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
openWorkspaceTaskCreate=function(id){
  const idea=ideas.find(row=>row.id===id);
  if(!twRoot(id))return twCreateBefore(id);
  if(!canAccessTw(idea)||!taskWorkspaceCanEdit(idea))return;
  const state=taskWorkspaceState(id);
  state.createTask={title:'',description:'',expected:'',deadline:''};
  state.modalTask='';
  twRefresh(id);const root=twRoot(id);
  (root?.querySelector('.tw-modal .tw-create-task [name="title"]')||root?.querySelector('.tw-create-task [name="title"]'))?.focus();
};
function twCreateTaskView(idea,draft){
  const id=idea.id;
  return `<form class="tw-detail-content tw-create-task" oninput="twUpdateTaskDraft(${id},event.target)" onchange="twUpdateTaskDraft(${id},event.target)" onsubmit="event.preventDefault();twCommitTaskDraft(${id},this)">
    <header><div class="tw-detail-bar"><h3><input class="tw-edit-field" name="title" value="${escAttr(draft.title)}" placeholder="Nazwa zadania" aria-label="Nazwa zadania" required maxlength="160"></h3><div class="tw-title-actions">${twAction('Anuluj tworzenie zadania','close',`twCancelTaskDraft(${id})`)}${twAction('Dodaj zadanie','check','',{primary:true,submit:true})}</div></div><p class="tw-created">Autor: <b>${escHtml(MY_NAME)}</b></p></header>
    <dl class="tw-facts"><div><dt class="tw-visually-hidden">Status</dt><dd><span class="tw-chip">Do podjęcia</span></dd></div><div><dt class="tw-visually-hidden">Termin</dt><dd>${reTemporalField('deadline','Termin','date',draft.deadline,'')}</dd></div>
    <div><dt>Wymagane kompetencje</dt><dd>${twSkillPicker(draft,'',true)}</dd></div></dl>
    <section class="tw-detail-section"><h4>Opis zadania</h4>${twDescriptionEditor(idea,null,draft,draft.description)}</section>
    </form>`;
}
function twUpdateTaskDraft(id,field){
  const draft=taskWorkspaceState(id).createTask;
  if(draft&&['title','description','expected','deadline'].includes(field.name))draft[field.name]=field.value;
  if(draft&&field.name==='skills')Object.assign(draft,twCompetencyPatch(draft,field.closest('.tw-skill-picker')));
}
function twCancelTaskDraft(id){delete taskWorkspaceState(id).createTask;twRefresh(id);}
function twCommitTaskDraft(id,form){
  const idea=ideas.find(row=>row.id===id),state=taskWorkspaceState(id),draft=state.createTask;
  if(!canAccessTw(idea)||!taskWorkspaceCanEdit(idea)||!draft)return;
  const title=form.elements.title.value.trim(),deadline=form.elements.deadline.value.trim();
  if(!title||deadline&&workspaceDateKey(deadline)!==deadline)return toast('Podaj nazwę i poprawny termin.','warn');
  if(twPrepareDescriptionFiles(draft,()=>taskWorkspaceState(id).createTask===draft&&form.isConnected,()=>form.requestSubmit()))return;
  const task=taskWorkspaceBuildTask(title,null);
  const description=form.elements.description.value.trim();
  Object.assign(task,twCompetencyPatch(draft,form.querySelector('.tw-skill-picker')),{workTimeline:true,fazy:[],opis:description,desc:description,deadline,termin:deadline,createdAt:new Date().toISOString()});
  twApplyDescriptionFiles(task,draft);
  (idea.tasks||=[]).push(task);taskActivity(task,'Utworzono zadanie');
  const target=draft.target;
  const view=target&&twViews(idea).find(row=>row.id===target.viewId);
  if(view&&(target.group==='custom'||target.group==='deadline'&&target.key!=='none'||target.group==='person'&&target.key))
    twApplyMove(idea,task,view,target.group,target.key);
  delete state.createTask;state.search='';state.mine=false;state.free=false;state.status='';state.skill='';state.selected=task.id;
  if(twMode(id)==='gallery'){
    const tabs=tgTabs(id),current=tabs.find(g=>g.id===state.galleryTab);
    if(current){
      current.ids.push(String(task.id));
      if(!twStore(id,'galleryGroups',tabs))toast('Nie udało się dodać zadania do zakładki.','warn');
    }else state.galleryTab='all';
    queuePersistence();tgOpen(id,task.id);return;
  }
  if(twMode(id)!=='list'||matchMedia('(max-width:680px)').matches)state.modalTask=task.id;
  queuePersistence();twRefresh(id);
}
const twTaskMaterialBefore=openWorkspaceTaskMaterial;
openWorkspaceTaskMaterial=function(...args){
  const result=twTaskMaterialBefore(...args);
  twReplaceSelect('itw-task-document','Dokument');
  return result;
};
function twCreateIn(id,group,key){
  const idea=ideas.find(row=>row.id===id);
  if(!canAccessTw(idea)||!taskWorkspaceCanEdit(idea))return;
  openWorkspaceTaskCreate(id);
  const draft=taskWorkspaceState(id).createTask;
  if(draft)draft.target={group,key,viewId:twView(idea).id};
}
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

function twWorkGroups(layout,types){
  const keys=[...new Set([...(Array.isArray(layout.order)?layout.order:[]),...types.keys()])].filter(key=>types.has(key));
  const pairs=new Map(),used=new Set();
  for(const [target,note] of Array.isArray(layout.pairs)?layout.pairs.filter(pair=>Array.isArray(pair)&&pair.length===2):[]){
    if(target===note||!types.has(target)||types.get(note)!=='note'||used.has(target)||used.has(note))continue;
    pairs.set(target,note);used.add(target);used.add(note);
  }
  const notes=new Set(pairs.values());
  return keys.filter(key=>!notes.has(key)).map(key=>[key,pairs.get(key)]);
}
function twWorkUnits(grid){
  return [...grid.querySelectorAll(':scope > [data-work-unit]')];
}
function twWorkApplyLayout(grid,units,change,id,tid){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||!grid.isConnected||!grid.hasAttribute('data-work-organize'))return;
  if(units.some(unit=>unit.hasAttribute('data-readonly')))return;
  const old=draft.data.layout||{};
  const keys=units.flatMap(unit=>[unit.dataset.workUnit,unit.dataset.workNote].filter(Boolean));
  const pairs=(old.pairs||[]).filter(pair=>!change?.remove?.some(key=>pair.includes(key)));
  if(change?.pair)pairs.push(change.pair);
  const layout={...old,order:[...keys,...(old.order||[]).filter(key=>!keys.includes(key))],pairs};
  twRememberWorkEdit(id,draft);
  draft.data.layout=layout;
  twRefresh(id);
}
function twWorkGridContext(control){
  const unit=control.closest('[data-work-unit]'),grid=unit?.parentElement;
  return {unit,grid,id:twRootIdeaId(grid),tid:grid?.closest('[data-work-task]')?.dataset.workTask};
}
function twRootIdeaId(grid){
  const value=grid?.dataset.workIdea;
  return ideas.find(idea=>String(idea.id)===value)?.id;
}
function twWorkStep(event,unit,id,tid){
  if(event.target!==unit||!event.altKey||!['PageUp','PageDown'].includes(event.key))return;
  if(!twWorkDraftContext(id,tid))return;
  event.preventDefault();event.stopPropagation();
  const grid=unit.parentElement,units=twWorkUnits(grid),from=units.indexOf(unit),to=from+(event.key==='PageUp'?-1:1);
  if(from<0||to<0||to>=units.length)return;
  units.splice(from,1);units.splice(to,0,unit);
  twWorkApplyLayout(grid,units,null,id,tid);
  const updated=twWorkAreaElement(id)?.querySelector('.tw-work-grid');
  if(updated)twWorkUnits(updated)[to]?.focus({preventScroll:true});
}
function twWorkTaskId(id,key){
  return ideas.find(idea=>idea.id===id)?.tasks?.find(task=>String(task.id)===key)?.id;
}
function twWorkSplit(control){
  const {unit,grid,id,tid:taskKey}=twWorkGridContext(control);
  const tid=twWorkTaskId(id,taskKey),{workUnit,workNote}=unit.dataset;
  if(!workNote||!twWorkDraftContext(id,tid))return;
  twWorkApplyLayout(grid,twWorkUnits(grid),{remove:[workUnit,workNote]},id,tid);
  const updated=twWorkAreaElement(id)?.querySelector('.tw-work-grid');
  if(updated)twWorkUnits(updated).find(item=>item.dataset.workUnit===workUnit)?.focus({preventScroll:true});
}
function twWorkConfirmPair(grid,source,target,id,tid){
  const area=grid.closest('.tw-work-area'),slot=area.querySelector('[data-tw-section="add-work"]');
  if(!source.dataset.workUnit||source.dataset.workNote||target.dataset.workNote||source.dataset.workType!=='note')return;
  slot.innerHTML=`<div class="tw-work-confirm" role="group" aria-label="Połączyć te dwa elementy?">
    <strong>Połączyć te dwa elementy?</strong>
    <span>${escHtml(target.dataset.workTitle)} + ${escHtml(source.dataset.workTitle)}</span>
    <div><button type="button" class="inv-secondary">Anuluj</button>
    <button type="button" class="inv-primary">Połącz</button></div></div>`;
  const [cancel,confirm]=slot.querySelectorAll('button');
  const close=()=>{slot.replaceChildren();area.querySelector('.tw-work-add-menu>summary')?.focus({preventScroll:true});};
  cancel.onclick=close;
  slot.onkeydown=event=>{
    if(event.key!=='Escape')return;
    event.preventDefault();event.stopPropagation();close();
  };
  confirm.onclick=()=>{
    if(!source.isConnected||!target.isConnected)return close();
    twWorkApplyLayout(grid,twWorkUnits(grid),{
      remove:[target.dataset.workUnit,source.dataset.workUnit],pair:[target.dataset.workUnit,source.dataset.workUnit]
    },id,tid);
    if(slot.isConnected)close();
    else twWorkAreaFocus(id,'.tw-work-add-menu>summary');
  };
  cancel.focus({preventScroll:true});
}
function twWorkPositions(width,sizes){
  const gap=10,columns=width>=470?2:1,cell=(width-gap*(columns-1))/columns;
  const bottom=Array(columns).fill(0);
  const positions=sizes.map(({height,full})=>{
    const col=bottom.indexOf(Math.min(...bottom)),wide=full||columns===1;
    const top=wide?Math.max(...bottom):bottom[col];
    if(wide)bottom.fill(top+height+gap);
    else bottom[col]=top+height+gap;
    return {top,left:wide?0:col*(cell+gap),width:wide?width:cell};
  });
  return {positions,height:Math.max(0,...bottom.map(value=>value-gap))};
}
function twWorkPlace(grid){
  if(grid.closest('.tw-canvas-root'))return twCanvasPlace(grid);
  const width=grid.clientWidth;
  if(!width)return;
  const units=[...grid.children],columns=width>=470?2:1;
  grid.classList.toggle('is-narrow',columns===1);
  grid.classList.add('is-positioned');
  for(const unit of units){
    const full=unit.classList.contains('is-pair');
    unit.style.width=(full||columns===1?width:(width-10)/2)+'px';
  }
  const sizes=units.map(unit=>({height:unit.getBoundingClientRect().height,full:unit.classList.contains('is-pair')}));
  const {positions,height}=twWorkPositions(width,sizes);
  positions.forEach(({top,left},index)=>{
    units[index].style.top=top+'px';
    units[index].style.left=left+'px';
  });
  grid.style.height=height+'px';
}
const twWorkObserved=new Set();
const twWorkResize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
  const grids=new Set(entries.map(({target})=>target.closest('.tw-work-grid')));
  grids.forEach(grid=>{if(grid?.isConnected&&grid.matches('.tw-work-grid'))twWorkPlace(grid);});
}):null;
function twWorkObserve(){
  if(!twWorkResize)return;
  const current=new Set(document.querySelectorAll('.tw-work-grid, .tw-work-grid > *, .tb-world .tw-work-created > *'));
  for(const node of twWorkObserved)if(!current.has(node)){twWorkResize.unobserve(node);twWorkObserved.delete(node);}
  for(const node of current)if(!twWorkObserved.has(node)){twWorkObserved.add(node);twWorkResize.observe(node);}
}
if(twWorkResize&&typeof MutationObserver==='function')new MutationObserver(records=>{
  if(records.some(({target,addedNodes,removedNodes})=>target.matches?.('.tw-work-grid')||target.closest?.('.tb-world')&&[...addedNodes].some(n=>n.matches?.('.tw-work-created'))||
    [...addedNodes,...removedNodes].some(node=>node.matches?.('.tw-work-grid')||node.querySelector?.('.tw-work-grid'))))twWorkObserve();
}).observe(document.documentElement,{childList:true,subtree:true});
twWorkObserve();

// A block of text can span the whole tile even when its last line is short.
function twWorkOverText(event){
  const range=document.createRange();
  const walker=document.createTreeWalker(event.target,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    if(!walker.currentNode.textContent.trim())continue;
    range.selectNodeContents(walker.currentNode);
    for(const rect of range.getClientRects()){
      if(event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom)return true;
    }
  }
  return false;
}
function twWorkHold(event,grid,id,tid){
  if(!grid.hasAttribute('data-work-organize')||!twWorkDraftContext(id,tid))return;
  if(!event.isPrimary||event.button!==0||event.target.closest('[draggable=true],button,a,input,select,textarea,summary,time,[contenteditable],[role=button]:not([data-work-unit]),.tw-work-tile [onclick],.tw-phase-item,.tw-work-position,.tw-material-add,.tw-check')||twWorkOverText(event))return;
  const source=event.target.closest('[data-work-unit]');
  if(!source||source.parentElement!==grid||grid.closest('.tw-work-area').querySelector('.tw-work-confirm'))return;
  const original=twWorkUnits(grid),pointer=event.pointerId,startX=event.clientX,startY=event.clientY;
  const scroller=grid.closest('.tw-detail-scroll,.tw-modal');
  let active=false,ghost,hover,merge,mergeTimer,frame,x=startX,y=startY;
  const clearMerge=()=>{
    clearTimeout(mergeTimer);
    hover?.classList.remove('is-merge-target');
    hover=null;merge=null;
  };
  const touch=event.pointerType==='touch';
  const hold=touch?setTimeout(start,400):null;
  function start(){
    if(!source.isConnected)return finish();
    const rect=source.getBoundingClientRect();
    ghost=document.createElement('div');
    ghost.className='tw-work-ghost';
    ghost.classList.toggle('is-narrow',grid.classList.contains('is-narrow'));
    ghost.setAttribute('aria-hidden','true');ghost.inert=true;
    const copy=source.cloneNode(true);
    copy.removeAttribute('data-work-unit');
    copy.removeAttribute('style');
    copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    const controls=source.querySelectorAll('input,textarea,select');
    copy.querySelectorAll('input,textarea,select').forEach((node,i)=>{
      node.removeAttribute('name');
      if(node.type!=='file')node.value=controls[i].value;
    });
    ghost.append(copy);
    Object.assign(ghost.style,{width:rect.width+'px',height:rect.height+'px',top:rect.top+'px',left:rect.left+'px',
      transformOrigin:(startX-rect.left)+'px '+(startY-rect.top)+'px'});
    // Stay in the task's style context while escaping scrolling/clipping ancestors.
    if(ghost.showPopover){
      ghost.popover='manual';
      grid.after(ghost);
      ghost.showPopover();
    }else document.body.append(ghost);
    copy.querySelectorAll('textarea,input,select').forEach((node,i)=>{
      node.scrollTop=controls[i].scrollTop;node.scrollLeft=controls[i].scrollLeft;
    });
    source.classList.add('is-work-dragging');
    grid.classList.add('is-work-sorting');
    active=true;
    frame=requestAnimationFrame(scroll);
  }
  function track(){
    if(!source.isConnected)return finish();
    ghost.style.transform=`translate3d(${x-startX}px,${y-startY}px,0)`;
    // Hit-test final slots, independent of the animation of their contents.
    const direct=twWorkUnits(grid).find(unit=>{
      const r=unit.getBoundingClientRect();
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
    });
    const gridBox=grid.getBoundingClientRect();
    if(x<gridBox.left||x>gridBox.right||y<gridBox.top-10||y>gridBox.bottom+10){clearMerge();return;}
    const candidates=twWorkUnits(grid).filter(unit=>unit!==source);
    const distance=unit=>{
      const r=unit.getBoundingClientRect();
      return Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
    };
    const target=direct&&direct!==source&&direct.parentElement===grid?direct:
      candidates.reduce((nearest,unit)=>!nearest||distance(unit)<distance(nearest)?unit:nearest,null);
    if(!target)return;
    const r=target.getBoundingClientRect(),rx=(x-r.left)/r.width,ry=(y-r.top)/r.height;
    const inside=direct===target&&rx>.24&&rx<.76&&ry>.24&&ry<.76;
    if(inside&&source.dataset.workType==='note'&&!source.dataset.workNote&&!target.dataset.workNote){
      if(hover!==target){
        clearMerge();hover=target;
        mergeTimer=setTimeout(()=>{if(hover===target){merge=target;target.classList.add('is-merge-target');}},320);
      }
      return;
    }
    clearMerge();
    if(direct===source)return;
    const before=ry<=.24||(ry<.76&&rx<.5);
    const anchor=before?target:target.nextElementSibling;
    if(anchor!==source&&source.nextElementSibling!==anchor){
      const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
      const moving=animate?candidates.map(unit=>unit.querySelector('.tw-work-unit-content')):[];
      const previous=moving.map(node=>node.getBoundingClientRect());
      grid.insertBefore(source,anchor);
      twWorkPlace(grid);
      moving.forEach(node=>node.getAnimations().filter(animation=>animation.id==='tw-slide').forEach(animation=>animation.cancel()));
      const current=moving.map(node=>node.getBoundingClientRect());
      moving.forEach((node,i)=>{
        const dx=previous[i].left-current[i].left,dy=previous[i].top-current[i].top;
        if(dx||dy)node.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],
          {id:'tw-slide',duration:180,easing:'cubic-bezier(.2,.75,.3,1)'});
      });
    }
  }
  function scroll(){
    if(!active)return;
    if(!grid.isConnected)return finish();
    if(scroller){
      const rect=scroller.getBoundingClientRect();
      const direction=y>rect.bottom-42?1:y<rect.top+42?-1:0;
      if(direction&&x>=rect.left&&x<=rect.right){
        const previous=scroller.scrollTop;
        scroller.scrollTop+=direction*9;
        if(previous!==scroller.scrollTop)track();
      }
    }
    if(active)frame=requestAnimationFrame(scroll);
  }
  function move(next){
    if(next.pointerId!==pointer)return;
    x=next.clientX;y=next.clientY;
    if(!active){
      const distance=Math.hypot(x-startX,y-startY);
      if(touch){if(distance>7)finish();return;}
      if(distance<4)return;
      start();
      if(!active)return;
    }
    if(next.cancelable)next.preventDefault();
    track();
  }
  function touchMove(next){if(active&&next.cancelable)next.preventDefault();}
  function key(next){if(next.key==='Escape'&&active){next.preventDefault();next.stopImmediatePropagation();finish();}}
  function release(next){
    if(next.pointerId!==pointer)return;
    const box=grid.getBoundingClientRect();
    const inside=x>=box.left-10&&x<=box.right+10&&y>=box.top-10&&y<=box.bottom+10;
    const target=active&&inside&&next.type==='pointerup'?merge:null;
    const order=active&&inside&&next.type==='pointerup'?twWorkUnits(grid):null;
    finish();
    if(target)twWorkConfirmPair(grid,source,target,id,tid);
    else if(order?.some((unit,i)=>unit!==original[i]))twWorkApplyLayout(grid,order,null,id,tid);
  }
  function finish(){
    clearTimeout(hold);clearMerge();cancelAnimationFrame(frame);
    window.removeEventListener('blur',finish);
    document.removeEventListener('pointermove',move);
    document.removeEventListener('pointerup',release);
    document.removeEventListener('pointercancel',release);
    document.removeEventListener('touchmove',touchMove);
    document.removeEventListener('keydown',key,true);
    if(!active)return;
    active=false;ghost.remove();source.classList.remove('is-work-dragging');grid.classList.remove('is-work-sorting');
    if(grid.isConnected){
      const tail=grid.querySelector(':scope > .tw-work-create');
      original.forEach(unit=>grid.insertBefore(unit,tail));
      twWorkPlace(grid);
    }
  }
  window.addEventListener('blur',finish);
  document.addEventListener('pointermove',move,{passive:false});
  document.addEventListener('pointerup',release);
  document.addEventListener('pointercancel',release);
  document.addEventListener('touchmove',touchMove,{passive:false});
  document.addEventListener('keydown',key,true);
}


// Preserve old references and attachment IDs when editing an older task.
function tbNumberedNote(row){return row?.type==='note'&&!row.boardImage;}
function tbNextNote(task){
  const notes=(task.workElements||[]).filter(tbNumberedNote);
  return Math.max(0,...notes.map(r=>Number(r.noteNumber)||0))+notes.filter(r=>!r.noteNumber).length+1;
}
function tbNoteLabel(task,row){
  const notes=task.workElements.filter(tbNumberedNote);
  const number=row.noteNumber||Math.max(0,...notes.map(r=>Number(r.noteNumber)||0))+1+notes.filter(r=>!r.noteNumber).findIndex(r=>r.id===row.id);
  return 'Notatka '+number+(row.noteCaption?' · '+row.noteCaption:'');
}
function tbNoteHeading(label,row,editable,editing,args){
  const caption=row.noteCaption||'';
  const field=!editable?`<span>${escHtml(caption)}</span>`:editing?
    `<input aria-label="Tytuł notatki" maxlength="100" placeholder="Dodaj tytuł…" value="${escAttr(caption)}" oninput="tbNoteCaption(this,${args})" onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();this.closest('[data-work-unit]').querySelector('.tb-note-text')?.focus({preventScroll:true})}">`:
    `<button type="button" data-tb="noteCaption" ${caption?'':'data-empty'} title="Edytuj tytuł notatki">${escHtml(caption||'Dodaj tytuł…')}</button>`;
  return `<div class="tb-note-heading"><strong>${escHtml(label.split(' · ')[0])}</strong>${field}</div>`;
}
function tbNoteCaption(input,id,tid,key){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||draft.single!==key||!twOwnTile(twFindTask(id,tid).t,key,draft.data))return;
  const row=twWorkRow(draft.data,key);
  if(!tbNumberedNote(row))return;
  twRememberWorkEdit(id,draft,key+':caption');
  row.noteCaption=input.value;
  const label=tbNoteLabel(draft.data,row);
  input.closest('[data-work-unit]').dataset.workTitle=label;
  twCanvasState(id,tid)?.titles.set(key,label);
}
function tpLastNumber(task){
  return Math.max(0,...(task.workElements||[]).filter(r=>r.type==='poll').map(r=>Number(r.pollNumber)||0));
}
function tpNextNumber(task){
  return tpLastNumber(task)+1+(task.workElements||[]).filter(r=>r.type==='poll'&&!r.pollNumber).length;
}
function twNormalizedRows(task){
  let pollNumber=tpLastNumber(task);
  let noteNumber=Math.max(0,...(task.workElements||[]).filter(tbNumberedNote).map(row=>Number(row.noteNumber)||0));
  let number=tbLastSheet(task);
  return (task.workElements||[]).map(row=>{
    if(row.type==='poll'&&!row.pollNumber)return {...row,pollNumber:++pollNumber};
    if(tbNumberedNote(row)&&!row.noteNumber)return {...row,noteNumber:++noteNumber};
    if(row.type==='table'&&!row.sheet.number)return {...row,sheet:{...row.sheet,number:++number}};
    if(!['materials','support','dependency','link'].includes(row.type))return row;
    const text=row.text||'';
    return {...row,type:'note',name:['Materiały','Wsparcie','Zależność','Link'].includes(row.name)?'Notatka':row.name,text};
  });
}
function twNeedLabel(row){
  return [row.name,[row.quantity,row.unit].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}
function twTextField(args,field,label,value){
  return `<label>${label}<textarea maxlength="1600" rows="2" oninput="twWorkDraftField(${args},'${field}',this.value)">${escHtml(value||'')}</textarea></label>`;
}
function tbPicture(file){
  return /^data:image\/(png|jpeg|webp|gif|avif);base64,/i.test(file?.dane||'');
}
function tbImageSurface(file){
  const img=`<img draggable="false" alt="${escAttr(file.caption||file.nazwa||'Zdjęcie')}" src="${escAttr(file.dane)}">`;
  const c=file.crop;
  if(!c||![c.x,c.y,c.w,c.h,c.ratio].every(Number.isFinite)||c.w<=0||c.h<=0||c.ratio<=0)return img;
  return `<span class="tb-cropped" style="aspect-ratio:${c.ratio};--iw:${100/c.w}%;--ix:${-100*c.x/c.w}%;--iy:${-100*c.y/c.h}%">${img}</span>`;
}
function tbImageView(file,owner){
  const standalone=owner?.boardImage&&owner.pliki?.[0]===file;
  return `<figure class="tb-image" data-image="${escAttr(file.id)}">
    ${tbImageSurface(file)}
    ${standalone?'':`<div>${tbButton('previewImage','Powiększ zdjęcie','expand')}${tbButton('imageMenu','Opcje zdjęcia','more')}</div>`}
    ${file.caption?`<figcaption>${escHtml(file.caption)}</figcaption>`:''}</figure>`;
}
function tbCropPhoto(v,key){
  const {t}=twFindTask(v.id,v.tid),row=twWorkRow(t,key),file=row?.pliki?.[0];
  if(!row?.boardImage||!tbPicture(file))return;
  const unit=twWorkUnits(v.grid).find(node=>node.dataset.workUnit===key);
  const surface=unit?.querySelector('.tb-image')?.firstElementChild;
  const bar=unit?.querySelector('.tb-card-actions');
  if(!surface||!bar||v.crop)return;
  const tools=[...bar.childNodes];
  const stage=document.createElement('span');
  stage.className='tb-crop-stage';
  const sides={n:'Górna',e:'Prawa',s:'Dolna',w:'Lewa'};
  stage.innerHTML=`<img draggable="false" alt="Oryginał" src="${escAttr(file.dane)}">
    <span class="tb-crop-box">${Object.entries(sides).map(([dir,label])=>`<button type="button" data-side="${dir}" aria-label="${label} krawędź kadru" style="left:${dir==='w'?0:dir==='e'?100:50}%;top:${dir==='n'?0:dir==='s'?100:50}%;cursor:${dir}-resize"></button>`).join('')}</span>`;
  const box=stage.querySelector('.tb-crop-box'),img=stage.querySelector('img');
  bar.innerHTML=`<button type="button" class="tb-btn" data-reset ${twHint('Całe zdjęcie')}>${tbIcon('undo')}</button>
    <button type="button" class="tb-btn" data-cancel ${twHint('Anuluj kadrowanie')}>${tbIcon('close')}</button>
    <button type="button" class="tb-btn" data-save>${tbIcon('check')} Zatwierdź</button>`;
  const light=img.cloneNode();
  light.setAttribute('aria-hidden','true');stage.insertBefore(light,box);
  const full={x:0,y:0,w:1,h:1};
  let crop={...(file.crop||full)};
  function draw(){
    stage.style.setProperty('--cut',`inset(${crop.y*100}% ${(1-crop.x-crop.w)*100}% ${(1-crop.y-crop.h)*100}% ${crop.x*100}%)`);
    Object.assign(box.style,{left:crop.x*100+'%',top:crop.y*100+'%',width:crop.w*100+'%',height:crop.h*100+'%'});
  }
  function change(c,side,dx,dy){
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    const minW=Math.min(c.w,36/stage.clientWidth),minH=Math.min(c.h,36/stage.clientHeight);
    let x=c.x,y=c.y,right=x+c.w,bottom=y+c.h;
    if(!side){
      crop={...c,x:clamp(x+dx,0,1-c.w),y:clamp(y+dy,0,1-c.h)};
    }else{
      if(side.includes('w'))x=clamp(x+dx,0,right-minW);
      if(side.includes('e'))right=clamp(right+dx,x+minW,1);
      if(side.includes('n'))y=clamp(y+dy,0,bottom-minH);
      if(side.includes('s'))bottom=clamp(bottom+dy,y+minH,1);
      crop={x,y,w:right-x,h:bottom-y};
    }
    draw();
  }
  box.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const c=crop,side=e.target.dataset.side,{width,height}=stage.getBoundingClientRect();
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    box.onpointermove=p=>{
      if(p.pointerId===e.pointerId)change(c,side,(p.clientX-e.clientX)/width,(p.clientY-e.clientY)/height);
    };
    box.onlostpointercapture=()=>box.onpointermove=null;
  };
  box.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const d=e.shiftKey?10:1;
    change(crop,e.target.dataset.side,((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*d/stage.clientWidth,
      ((e.key==='ArrowDown')-(e.key==='ArrowUp'))*d/stage.clientHeight);
  };
  function finish(save){
    if(save&&(!img.naturalWidth||!tbOwn(v,key)||twWorkRow(twFindTask(v.id,v.tid).t,key)?.pliki?.[0]!==file))return;
    v.crop=null;
    unit.classList.remove('tb-cropping');
    stage.replaceWith(surface);
    bar.replaceChildren(...tools);
    bar.querySelector('[data-tb=crop]')?.focus({preventScroll:true});
    twCanvasPlace(v.grid);
    if(!save)return;
    tbChange(v,()=>{
      if(crop.w===1&&crop.h===1)delete file.crop;
      else file.crop={...crop,ratio:img.naturalWidth*crop.w/(img.naturalHeight*crop.h)};
      row.edited=tbEditor();
    },'Zmieniono kadr zdjęcia');
  }
  v.crop={unit,finish};
  bar.querySelector('[data-reset]').onclick=()=>{crop={...full};draw();};
  bar.querySelector('[data-cancel]').onclick=()=>finish(false);
  bar.querySelector('[data-save]').onclick=()=>finish(true);
  unit.classList.add('tb-cropping');
  draw();
  surface.replaceWith(stage);
  bar.querySelector('[data-save]').focus({preventScroll:true});
  tbPositionActions(v);
}
function tbImagePreview(file){
  const dialog=document.createElement('dialog');
  dialog.className='tb-image-dialog';
  if(file.crop)dialog.style.setProperty('--ratio',String(Number(file.crop.ratio)));
  dialog.innerHTML=`${tbImageSurface(file)}<button type="button" aria-label="Zamknij podgląd">×</button>`;
  dialog.onclick=e=>{if(e.target.tagName!=='IMG')dialog.close();};
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();
}
function twAttachments(idea,task,row,canvas=twCanvasState(idea.id,task.id)){
  const url=safeUserUrl(row.url||''),target=idea.tasks?.find(t=>String(t.id)===row.target);
  return (target?twTaskAnchor(idea,target,'Zależność'):'')+
    (/^https?:\/\//i.test(url)?twPhaseItem('Link',url,`href="${escAttr(url)}" target="_blank" rel="noopener noreferrer"`,'a'):'')+
    (row.type==='note'?tbNoteBlocks(idea,task,row,[],'',canvas):twWorkResult(idea,row,'materials',twPhaseItem))+(row.pliki||[]).map(file=>{
      if(file.inlineNote||row.type==='note'&&file.id!=null&&!tbPicture(file))return '';
      if(tbPicture(file)&&canvas)return tbImageView(file,row);
      const action=`onclick="twDownloadWorkFile(${twArgs(idea.id,task.id,'',file.id)})"`;
      return /^data:image\/(png|jpeg|webp|gif);base64,/i.test(file.dane)
        ?`<button type="button" class="tw-photo" ${action}><img alt="${escAttr(file.nazwa)}" src="${escAttr(file.dane)}"></button>`
        :twPhaseItem('Plik',file.nazwa||'Plik',action);
    }).join('');
}
function twDialog(title,fields,submit,save){
  const dialog=document.createElement('dialog');
  dialog.className='tw-popup';
  dialog.innerHTML=`<form class="ch-fields"><header><strong>${title}</strong>${twAction('Zamknij','close',"this.closest('dialog').close()")}</header>
    ${fields}<output role="alert"></output><button class="inv-primary" type="submit">${submit}</button></form>`;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    try{
      save(Object.fromEntries(new FormData(e.target)));
      dialog.close();
    }catch(error){dialog.querySelector('output').textContent=error.message;}
  };
  dialog.showModal();
}
function twQuickNeed(id,tid,key){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft)return;
  const terms=dictionaryEntries().filter(t=>t.category==='resource'&&t.status==='active');
  twDialog('Nowa potrzeba',`<label>Zasób<select required name="termId"><option value="">Wybierz ze słownika</option>
    ${terms.map(t=>`<option value="${escAttr(t.id)}">${escHtml(t.name)} · ${escHtml(t.unit||'szt.')}</option>`).join('')}</select></label>
    <label>Ilość<input name="quantity" required type="number" min="1" value="1"></label>
    <label>Do czego jest potrzebny?<textarea name="why" maxlength="800" required></textarea></label>
    <small>Zgłoszenie trafi do zasobów po zapisaniu elementów pracy.</small>`,'Dodaj do zadania',fields=>{
      const context=twWorkDraftContext(id,tid),row=twWorkRow(draft.data,key);
      if(context?.draft!==draft||!['resources','block'].includes(row?.type))return;
      const need=resourceCreatePayload(context.idea,{...fields,termId:terms.find(t=>String(t.id)===fields.termId)?.id,hours:'',taskId:tid,taskWorkspaceOrigin:tid});
      twRememberWorkEdit(id,draft);
      delete row.pendingBooking;delete row.reservationId;row.pendingNeed=need;
      if(row.type==='block')row.needId=need.id;else row.resources=[{kind:'material',id:need.id}];
      twRefresh(id);
    });
}
function twReview(row,args,editable,interactive){
  const state=row.review?.state;
  const label={pending:'Oczekuje na akceptację',accepted:'Zaakceptowany',changes:'Wymaga poprawek'}[state];
  const button=(action,title)=>`<button type="button" class="inv-secondary" onclick="twRespond(${args},'${action}')">${title}</button>`;
  const controls=state==='pending'&&interactive&&row.review.subject!==currentUserSubject()
    ?button('accepted','Akceptuj')+button('changes','Zgłoś zastrzeżenia')
    :editable&&(!state||state==='changes')?button('pending','Zgłoś do akceptacji'):'';
  return `${label?`<p><b>${label}</b> · ${thProfile(row.review)}<br>${escHtml(row.review.text||'')}</p>`:''}<div class="tw-review">${controls}</div>`;
}
function twRespond(id,tid,key,action){
  const save=({text=''})=>{
    const {idea,t}=twFindTask(id,tid);
    if(!t||t.ukonczone||!canAccessTw(idea)||!taskWorkspaceCanEdit(idea)||twActiveWorkDraft(id,tid))return;
    if(!twOwnTile(t,key===null?'result':'module:'+key)&&!['accepted','changes'].includes(action))return;
    const row=key===null?(t.legacyResult||={}):t.workElements?.find(item=>item.id===key);
    if(!row)return;
    const entry={text:text.trim(),by:MY_NAME,actorId:twWorkActorId(MY_NAME),subject:currentUserSubject(),at:new Date().toISOString()};
    if(['changes','reply'].includes(action)&&!entry.text)throw Error('Uzupełnij treść.');
    let label;
    if(action==='reply'&&row.type==='consultation'&&!row.closed){
      (row.answers||=[]).push(entry);
      label='Odpowiedziano na konsultację';
    }else if(action==='resolve'&&row.type==='block'&&!row.resolved&&twCanLiveWork(idea,t)){
      row.resolution=entry.text;row.resolved=true;row.completion=tbEditor();label='Rozwiązano blokadę';
    }else if(row.type==='result'||key===null){
      if(action==='pending'){
        if(!twCanLiveWork(idea,t)||['pending','accepted'].includes(row.review?.state))return;
        label='Zgłoszono rezultat do akceptacji';
      }else{
        if(!['accepted','changes'].includes(action)||row.review?.state!=='pending'||row.review.subject===entry.subject)return;
        label=action==='accepted'?'Zaakceptowano rezultat':'Zgłoszono zastrzeżenia do rezultatu';
      }
      row.review={...entry,state:action};
      for(const person of participantsOf(idea).filter(name=>name!==MY_NAME))
        notifyDemoPerson(person,label+' · '+twTitle(t),id,'zadania','tasks',{taskId:tid});
    }else return;
    twWorkChanged(idea,t,null,label);
  };
  const title={resolve:'Rozwiąż blokadę',reply:'Odpowiedz',changes:'Zgłoś zastrzeżenia'}[action];
  if(!title)return save({});
  const prompt={resolve:'Sposób rozwiązania (opcjonalnie)',reply:'Twoja odpowiedź',changes:'Co wymaga poprawy?'}[action];
  twDialog(title,`<label>${prompt}<textarea autofocus rows="4" name="text" maxlength="1600" ${action==='resolve'?'':'required'}></textarea></label>`,title,save);
}

// A shared date lives on the source task only. Other tasks read it by reference.
function twDeadlineTasks(idea,task,row,args){
  const choices=idea.tasks.filter(t=>t!==task).map(t=>`<label class="tw-check">
    <input type="checkbox" ${row.taskIds?.includes(t.id)?'checked':''} onchange="twShareDate(${args},${twArgs(t.id)},this.checked)">${escHtml(twTitle(t))}</label>`);
  return choices.length?`<details class="tw-connections"><summary>Powiązane zadania</summary>${choices.join('')}</details>`:'';
}
function twShareDate(id,tid,key,target,checked){
  const context=twWorkDraftContext(id,tid);
  if(!context||tid===target||!context.idea.tasks.some(t=>t.id===target))return;
  const row=twWorkRow(context.draft.data,key);
  if(row?.type!=='deadline')return;
  twRememberWorkEdit(id,context.draft);
  row.taskIds=(row.taskIds||[]).filter(v=>v!==target);
  if(checked)row.taskIds.push(target);
}
function twTaskAnchor(idea,t,label){
  return twPhaseItem(label,twTitle(t),`href="#idea/${encodeURIComponent(idea.id)}/zadania?task=${encodeURIComponent(t.id)}" onclick="delete taskWorkspaceState(${twArgs(idea.id)}).canvas"`,'a','list');
}
function twDeadlineLinks(idea,row){
  return (idea.tasks||[]).filter(t=>row.taskIds?.includes(t.id)).map(t=>twTaskAnchor(idea,t,'Wspólny termin')).join('');
}
function twSharedDeadlines(idea,task,items,types,titles){
  for(const owner of idea.tasks||[])for(const row of owner.workElements||[]){
    if(owner===task||row.type!=='deadline'||!row.day||!row.taskIds?.includes(task.id))continue;
    const key='shared:'+owner.id+':'+row.id,label=row.name||'Termin';
    types.set(key,'deadline');titles.set(key,label);
    items.set(key,twWorkTile('deadline',label,`<strong>${escHtml(row.day)} ${escHtml(row.time||'')}</strong>
      <p>${escHtml(row.text||'')}</p>${twTaskAnchor(idea,owner,'Zadanie źródłowe')}${twWorkCreatedMarkup(owner,row)}`));
  }
}
function twEdges(layout,types){
  return [...(layout.pairs||[]).map(([a,b])=>[a,b,'related']),...(layout.connections||[])]
    .filter(([a,b])=>types.has(a)&&types.has(b)&&a!==b);
}
function twConnect(id,tid,key,other,kind){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||key===other||![key,other].every(k=>twOwnTile(twFindTask(id,tid).t,k,draft.data)))return;
  twRememberWorkEdit(id,draft);
  const layout=draft.data.layout;
  const keep=([a,b])=>!(a===key&&b===other||a===other&&b===key);
  layout.pairs=(layout.pairs||[]).filter(keep);
  layout.connections=(layout.connections||[]).filter(keep);
  if(kind)layout.connections.push(kind==='required'?[other,key,'depends']:[key,other,kind]);
  if(!twCanvasState(id,tid))twRefresh(id);
}
function twDecorateTile(markup,key,edges,titles,args,canvas,draft,canEdit){
  const controls=`
    ${!canvas?.focus?twAction('Tryb skupienia','expand',`twCanvas(${args},'focus',${twArgs(key)})`):''}`;
  let links='';
  for(const [other,title] of titles){
    if(key===other||draft&&!canEdit(other))continue;
    const edge=edges.find(pair=>pair.slice(0,2).includes(key)&&pair.slice(0,2).includes(other));
    const kind=edge?.[2]==='depends'&&edge[1]===key?'required':edge?.[2];
    const labels={...tbRelations,required:'Wymagany przez'};
    if(draft)links+=`<label>${escHtml(title)}<select onchange="twConnect(${args},${twArgs(key,other)},this.value)">
      <option value="">Brak</option>${Object.entries(labels).map(([v,label])=>`<option value="${v}" ${kind===v?'selected':''}>${label}</option>`).join('')}</select></label>`;
    else if(kind)links+=`<button type="button" class="tw-link" onclick="twCanvas(${args},'focus',${twArgs(other)})">${labels[kind]} · ${escHtml(title)}</button>`;
  }
  if(draft&&links)links=`<details class="tw-connections"><summary>Powiązania</summary>${links}</details>`;
  const withControls=markup.replace('</header>',()=>controls+'</header>');
  return withControls.includes('<footer class="tw-work-created">')?withControls.replace('<footer class="tw-work-created">',()=>links+'<footer class="tw-work-created">'):
    withControls.replace(/<\/section>\s*$/,()=>links+'</section>');
}



// Viewport transforms are personal. Only explicit shared layouts live on the task.
const tbRelations={next:'Następny krok',arrow:'Strzałka',related:'Powiązanie',depends:'Zależy od',blocks:'Blokuje',from:'Wynika z',solves:'Rozwiązuje'};
const tbColors={next:'#226d91',arrow:'#716095',related:'#9691a4',depends:'#d57832',blocks:'#d34848',from:'#8657c9',solves:'#319365'};
const tbPaths={
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 picture:'M3 4h18v16H3zM4 17l6-6 4 4 3-3 4 4M16 8h1',
 heading:'M5 4v16M19 4v16M5 12h14',
 listRows:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 tableGrid:'M3 4h18v16H3zM3 10h18M3 15h18M12 4v16',
 crop:'M6 3v13a2 2 0 0 0 2 2h13M3 6h13a2 2 0 0 1 2 2v13',
 next:'M3 4h7v6H3zM14 14h7v6h-7zM10 7h8v4m-3-3 3 3 3-3',
 task:'M4 3h16v18H4zM7 8l1 1 2-2m3 1h4M7 14l1 1 2-2m3 1h4',
 select:'M5 3l15 10-7 1-4 7z',pan:'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7q0 6-6 6h-2q-3 0-5-4l-3-5q0-3 4 0z',
 clip:'M20 11l-9 9a5.7 5.7 0 0 1-8-8l10-10a4 4 0 0 1 6 6L9 18a2.1 2.1 0 0 1-3-3l9-9',
 connect:'M9 15l6-6m-4-3 2-2a5 5 0 0 1 7 7l-3 3m-4 4-2 2a5 5 0 0 1-7-7l3-3',
 arrange:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 minus:'M5 12h14',show:'M3 4h18v13H3zM12 17v4m-4 0h8M10 8l5 3-5 3z',
 eye:'M2 12Q12-4 22 12 12 28 2 12zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 pin:'M8 3h8l-1 7 4 5H5l4-5zM12 15v7',edit:'M4 16 17 3l4 4L8 20l-5 1z'
};
function tbIcon(name){
  if(tbPaths[name])return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${tbPaths[name]}"/></svg>`;
  return Object.hasOwn(twWorkModuleTypes,name)?twWorkModuleIcon(name):twActionIcon(name);
}
function tbButton(key,label,icon=key,active=false){
  return `<button type="button" class="tb-btn${active?' active':''}" data-tb="${key}" ${twHint(label)}>${tbIcon(icon)}</button>`;
}
function twCanvasState(id,tid){
  const v=taskWorkspaceState(id).canvas;
  return v&&v.tid===tid&&v.actor===currentUserSubject()?v:null;
}
function twCanvas(id,tid,action,key=''){
  const state=taskWorkspaceState(id);
  let v=twCanvasState(id,tid);
  if(!v){
    const prefs=twLoad(id,'studio:'+tid,{});
    const task=twFindTask(id,tid).t;
    const previous=twLoad(id,'boxes:'+tid,{});
    const oldLayout=Object.fromEntries(Object.entries(previous).map(([k,b])=>[k,{x:b.x*100,y:b.y*32,w:Math.max(244,Math.min(720,b.w*88))}]));
    v=state.canvas={id,tid,actor:currentUserSubject(),direct:action==='focus',focus:'',tool:'select',selected:[],undo:[],
      layout:prefs.layout||structuredClone(task.workLayout?.sharedBoxes||oldLayout),panel:prefs.panel??twLoad(id,'panel:'+tid,false),x:prefs.x??88,y:prefs.y??44,z:prefs.z||1,hidden:!!prefs.hidden};
    const draft=twActiveWorkDraft(id,tid);
    if(draft){
      const latest=draft.data.workElements.at(-1);
      draft.single=key||(latest?'module:'+latest.id:'checklist');
      v.editStart=twWorkDraftData(twFindTask(id,tid).t);
    }
  }
  if(action==='focus'){
    v.focus=key;
    v.layout[key]||={w:tbWidth(twWorkRow(twFindTask(id,tid).t,key)?.type)};
  }
  if(action==='close'){
    clearTimeout(v.persist);tbStore(v);
    if(v.focus&&!v.direct){if(!tbFinish(v))return;v.focus='';}
    else if(tbFinish(v))delete state.canvas;
    else return;
  }
  twRefresh(id);
  if(state.canvas)twWorkAreaFocus(id,'[data-tb="close"]');
  else if(state.view==='gallery'){
    const card=[...twRoot(id)?.querySelectorAll('.tg-card')||[]].find(node=>node.dataset.twTask===String(tid));
    card?.querySelector('.tg-open')?.focus({preventScroll:true});
  }else twRoot(id)?.querySelector('[aria-label="Pełny ekran"]')?.focus({preventScroll:true});
}
function tbStore(v){
  const {id,tid,x,y,z,layout,panel,hidden}=v;
  if(!twStore(id,'studio:'+tid,{x,y,z,layout,panel,hidden}))toast('Brak miejsca na zapis układu.','warn');
}
function tbWidth(type){return ({poll:438,description:420,table:760,deadline:344,note:452,result:448,checklist:398,resources:384,section:280})[type]||400;}
function tbCenter(v){
  const frame=v.grid?.closest('.tb-frame');
  return {x:Math.round(((frame?.clientWidth||innerWidth)/2-v.x)/v.z-150),y:Math.round(((frame?.clientHeight||innerHeight)/2-v.y)/v.z-90)};
}
function tbCard(v,markup,key,edges,editable,editing,layout){
  const connections=edges.filter(([a,b])=>key===a||key===b).length;
  const count=layout.comments?.[key]?.length||0;
  const task=twFindTask(v.id,v.tid).t;
  const row=twWorkRow(task,key);
  const by=row?twWorkCreator(task,row)?.by:task.workTileMetadata?.[key]?.createdBy||(!key.startsWith('shared:')?task.createdBy:'');
  const tools=editing?'':
    `${editable&&v.layout[key]?.locked?tbButton('lock','Odblokuj pozycję','pin',true):''}
    ${connections?`<button class="tb-btn tb-count" data-tb="links" aria-label="Powiązania">${tbIcon('connect')}${connections}</button>`:''}
    ${count?`<button class="tb-btn tb-count" data-tb="comments" aria-label="Komentarze">${tbIcon('chat')}${count}</button>`:''}
    <span class="tb-hover">${!v.focus?tbButton('focus','Tryb skupienia','expand'):''}${editable?tbButton('more','Opcje elementu','more'):`<span class="tb-read" title="Tylko autor może zmieniać ten kafelek">${by?escHtml(by)+' · ':''}Tylko odczyt</span>`}</span>`;
  const note=v.flow.get(key)?.type==='note';
  if(note||['table','poll'].includes(v.flow.get(key)?.type))markup=markup.replace(/<header class="tw-work-tile-head">.*?<\/header>/s,'<header hidden></header>');
  const extraImages=(layout.imageSlots?.[key]?.pliki||[]).filter(tbPicture).map(file=>tbImageView(file)).join('');
  const {badge,action,stamp=''}=tbFlowBadge(v,key,editable,editing,layout,row||task.workTileMetadata?.[key]);
  const split=markup.lastIndexOf('<footer class="tw-work-created">');
  const end=split<0?markup.lastIndexOf('</section>'):split;
  const crop=editable&&!editing&&row?.boardImage&&tbPicture(row.pliki?.[0])?tbButton('crop','Kadruj zdjęcie'):'';
  const add=note&&editable&&key!=='links'&&(!row?.boardImage||editing)?tbButton('content','Dodaj zawartość','plus'):'';
  const readPhoto=!editable&&row?.boardImage&&tbPicture(row.pliki?.[0])?tbButton('imageMenu','Opcje zdjęcia','more'):'';
  const remove=editable&&key.startsWith('module:')?tbButton('removeTile','Usuń element','trash'):'';
  const actions=add+crop+action+remove+tools+readPhoto;
  const palette=actions?`<div class="tb-card-actions tw-work-tile-head" role="group" aria-label="Opcje kafelka">${actions}</div>`:'';

  return markup.slice(0,end).replace('</header>',()=>'</header>'+stamp+palette+'<div class="tf-content">')+
    extraImages+(split<0?badge:'')+'</div>'+markup.slice(end).replace('</footer>',()=>badge+'</footer>');
}
function tbHandles(editable){
  const corners={nw:'lewy górny',ne:'prawy górny',sw:'lewy dolny',se:'prawy dolny'};
  return Object.entries(corners).map(([dir,label])=>`<button type="button" class="tb-resize" data-corner="${dir}" aria-label="Zmień rozmiar, ${label} róg" data-grab="resize"></button>`).join('')+
    (editable?['n','s','e','w'].map(dir=>`<button class="tb-port ${dir}" data-grab="link" title="Przeciągnij do kafelka lub kliknij i wskaż cel" aria-label="Połącz elementy"></button>`).join(''):'');
}
function tbArea(idea,t,v,tiles,menu,editable,draft,edges,titles){
  Object.assign(v,{edges,titles,editable});
  if(v.preview)return tiles;
  const args=twArgs(idea.id,t.id),people=taskWorkspacePeople(t);
  const polls=!t.ukonczone&&taskWorkspaceCanEdit(idea)&&t.workElements?.some(r=>r.type==='poll'&&!r.incomplete&&!tpClosed(r))?tbButton('polls','Weź udział w sondażu','poll'):'';
  const review=tbPendingReviews(idea,t).length?tbButton('reviews','Rezultaty do oceny','result'):'';
  const buttons=tbButton('select','Zaznacz kafelki przeciągając po tle','select',v.tool==='select')+tbButton('pan','Przesuwaj planszę dłonią, dwoma palcami lub wciśniętą rolką','pan',v.tool==='pan')+
    (editable?menu+tbButton('note','Dodaj notatkę')+tbButton('table','Dodaj tabelę')+tbButton('competency','Kompetencja lub potrzeba zespołu')+tbButton('resources','Zasób lub rezerwacja')+tbButton('task','Dodaj zadanie z projektu')+tbButton('connect','Narysuj strzałkę między kafelkami','connect',v.tool==='connect')+tbButton('clip','Dodaj plik do notatki'):'');
  return `<section class="tw-work-area" data-work-task="${escAttr(t.id)}" ${editable?'data-work-add-available="live"':''}>
    <header class="tb-head">${!v.focus?tbButton('panel',v.panel?'Zwiń panel':'Pokaż zadanie','panel',v.panel):''}
      <h4>${escHtml(twTitle(t))}</h4><small>${escHtml(taskWorkspaceStatus(t).label)}</small>
      <span class="tb-faces">${people.slice(0,4).map(n=>invitationAvatarHTML(n)).join('')}${people.length>4?'+'+(people.length-4):''}</span>
      ${!v.focus?tbFlowSummary(v):''}${polls+review+tbButton('undo','Cofnij zmianę')+tbButton('chat','Rozmowa zadania')+tbButton('history','Historia zadania')+tbButton('options','Opcje planszy','more')+tbButton('close',v.focus?'Wróć z trybu skupienia':'Zamknij planszę','close')}
    </header>
    <div class="tb-body">
      ${v.panel&&!v.focus&&!v.present?`<aside><small>${escHtml(idea.title||'')}</small><h3>${escHtml(twTitle(t))}</h3><p>${escHtml(t.opis||t.desc||'')}</p>${twDateMarkup(twTaskDeadline(t,taskWorkspaceStatus(t)))}<div>${people.map(twPerson).join(' ')}</div></aside>`:''}
      <div class="tb-stage">
        ${draft?.single&&twWorkRow(draft.data,draft.single)?.type==='table'?tbSheetBar(twArgs(idea.id,t.id,draft.single)):''}
        ${draft?.single&&tiles.includes('class="tb-copy tb-note-text"')?tbTextToolbar():''}
      <div class="tb-frame" data-tool="${v.tool}">
        <div class="tb-instruction" role="status">${v.source?'Wskaż cel strzałki · Esc anuluje':v.tool==='connect'?'Przeciągnij między kafelkami lub kliknij je kolejno':''}</div>
        <div class="tb-world"><svg class="tb-wires" aria-label="Powiązania"></svg>
          <div class="tw-work-grid" data-work-idea="${escAttr(idea.id)}">${tiles}</div>
        </div>
        ${!tiles?`<div class="tb-empty">${editable?'Kliknij dwukrotnie, aby dodać pierwszy element.':'Tutaj pojawią się elementy pracy.'}</div>`:''}
        ${!v.focus?`<div class="tb-rail">${buttons}</div>
        <div class="tb-nav"><canvas width="320" height="180" aria-label="Minimapa"></canvas><div>${tbButton('arrange','Uporządkuj elementy')+tbButton('eye','Pokaż lub ukryj połączenia','eye',v.hidden)+tbButton('minus','Oddal')}<button data-tb="reset">100%</button>${tbButton('zoom','Przybliż','plus')+tbButton('fit','Dopasuj do okna','expand')+tbButton('show','Prezentacja')}</div></div>`:''}
        ${v.present?tbButton('show','Zakończ prezentację','close'):''}
      </div>
      </div>
    </div></section>`;
}
function twCanvasView(idea,t,area){
  const v=twCanvasState(idea.id,t.id);
  return `<div class="tw-selected-detail tw-canvas-scroll${v.focus?' tw-focused':''}${v.present?' tb-present':''}" tabindex="-1" role="region" aria-label="Elementy pracy">${area}</div>`;
}
function tbSnapshot(v,content=false){
  const t=twFindTask(v.id,v.tid).t;
  return {layout:structuredClone(v.layout),before:content?twWorkDraftData(t):null};
}
function tbRemember(v,entry){
  if(entry.before)entry.after=JSON.stringify(twWorkDraftData(twFindTask(v.id,v.tid).t));
  v.undo.push(entry);
  if(v.undo.length>25)v.undo.shift();
}
function tbRestore(v,before){
  const {idea,t}=twFindTask(v.id,v.tid);
  if(!twCanLiveWork(idea,t))return;
  const d=structuredClone(before);
  Object.assign(t,{workElements:d.workElements,checklist:d.checklist,materialDocs:d.materialDocs,pliki:d.pliki,
    workNoteText:d.noteText,workTileTitles:d.names,workTileMetadata:d.metadata,workHiddenTiles:d.hidden,
    workHiddenDocs:d.hiddenDocs,workLayout:d.layout,legacyResult:Object.keys(d.legacyResult).length?d.legacyResult:undefined});
  taskActivity(t,'Cofnięto zmianę elementów pracy');queuePersistence();
}
function tbUndo(v){
  const draft=twActiveWorkDraft(v.id,v.tid);
  if(draft?.reading)return toast('Trwa wczytywanie załączników.','warn');
  if(draft?.undo.length){
    // Undoing creation closes the editor too, including after a background save.
    if(draft.single?.startsWith('module:')&&!twWorkRow(draft.undo.at(-1).data,draft.single))
      return tbFinish(v,true);
    twUndoWorkTile(v.id,v.tid);
    tbSchedule(v.id,draft);
    return;
  }
  if(draft)return tbFinish(v,true);
  const entry=v.undo.at(-1);
  if(!entry)return;
  if(entry.before){
    if(entry.after!==JSON.stringify(twWorkDraftData(twFindTask(v.id,v.tid).t)))return toast('Zawartość zmieniła się. Nie można bezpiecznie cofnąć tej zmiany.','warn');
    tbRestore(v,entry.before);
  }
  v.undo.pop();v.layout=tbOwnedLayout(v,entry.layout);tbStore(v);twRefresh(v.id);
}
function tbSchedule(id,draft){
  clearTimeout(draft.timer);
  const v=twCanvasState(id,draft.taskId);
  if(!v||twWorkRow(draft.data,draft.single)?.type==='poll')return;
  draft.timer=setTimeout(()=>{
    if(twActiveWorkDraft(id,v.tid)!==draft||draft.reading)return;
    const row=twWorkRow(draft.data,draft.single);
    if(row?.type==='competency'&&row.teamNeed)return;
    const rows=draft.single==='checklist'?draft.data.checklist:row?.rows;
    if(rows?.some(step=>!step.title.trim())||draft.data.workElements.some(r=>r.pendingNeed||r.pendingBooking||r.type==='competency'&&r.teamNeed&&!twWorkRow(twFindTask(id,draft.taskId).t,'module:'+r.id)?.teamNeed))return;
    twSaveWorkSection(id,v.tid,true);
  },500);
}
function tbFinish(v,cancel=false){
  if(!v)return true;
  if(v.directEdit)return v.directEdit(cancel);
  const {id,tid}=v,draft=twActiveWorkDraft(id,tid);
  if(!draft)return true;
  clearTimeout(draft.timer);
  if(!cancel&&twWorkRow(draft.data,draft.single)?.type==='poll'){
    toast('Zapisz sondaż lub anuluj edycję.','warn');return false;
  }
  if(draft.reading){toast('Trwa wczytywanie pliku.','warn');return false;}
  const t=twFindTask(id,tid).t;
  const fresh=twWorkRow(draft.data,draft.single);
  if(cancel){
    if(fresh&&!twWorkRow(t,draft.single)){
      delete v.layout[draft.single];
      v.selected=v.selected.filter(k=>k!==draft.single);
      tbStore(v);
    }
    if(draft.single)twStore(id,'check-entry:'+tid+':'+draft.single,'');
    if(draft.saved&&v.editStart){
      if(JSON.stringify(twWorkDraftData(t))===draft.savedSnapshot)tbRestore(v,v.editStart);
      else toast('Zachowano nowszą wersję zadania. Odrzucono niezapisane zmiany.','warn');
    }
    twToggleWorkEdit(id,tid,false);
  }else{
    const input=v.grid?.querySelector('[data-work-card] [name=newPoint]');
    if(input?.value.trim()){
      twStore(id,'check-entry:'+tid+':'+draft.single,'');
      twWorkDraftCheck(id,tid,draft.single,'',input.value,'add');
    }
    clearTimeout(draft.timer);
    const entry=tbSnapshot(v);entry.before=v.editStart;
    if(draft.saved&&draft.savedSnapshot===JSON.stringify(draft.data)&&draft.savedSnapshot===JSON.stringify(twWorkDraftData(t))){
      if(entry.before&&JSON.stringify(entry.before)!==draft.savedSnapshot){
        tbRemember(v,entry);
        taskActivity(t,'Zmieniono elementy pracy');queuePersistence();
      }
      twToggleWorkEdit(id,tid,false);v.editStart=null;return true;
    }
    if(!draft.saved&&!draft.undo.length&&JSON.stringify(draft.data)===JSON.stringify(twWorkDraftData(t))){
      twToggleWorkEdit(id,tid,false);v.editStart=null;return true;
    }
    const pending=draft.data.workElements.some(r=>r.pendingNeed||r.pendingBooking||r.type==='competency'&&r.teamNeed&&!twWorkRow(twFindTask(id,draft.taskId).t,'module:'+r.id)?.teamNeed);
    twSaveWorkSection(id,tid);
    if(twActiveWorkDraft(id,tid))return false;
    if(entry.before&&!pending)tbRemember(v,entry);
  }
  v.editStart=null;return true;
}
function tbEdit(v,key,field='text'){
  if(!tbOwn(v,key)||key.startsWith('shared:')||!tbFinish(v))return;
  const {id,tid}=v;
  twToggleWorkEdit(id,tid,true,false);
  const d=twActiveWorkDraft(id,tid);
  if(!d)return;
  d.single=key;v.editStart=structuredClone(d.data);v.selected=[key];twRefresh(id);
  const tile=v.grid.querySelector('[data-work-card]');
  const question=tile?.querySelector('.tp-question');
  if(question){(question.matches(':disabled')?tile.querySelector('[type=datetime-local]'):question)?.focus({preventScroll:true});return;}
  const sheet=tile?.querySelector('.tb-sheet');
  if(sheet){sheet.focus({preventScroll:true});return;}
  const input=tile?.querySelector(field==='name'?'.tb-title,.tb-note-text':'.tb-note-text,textarea:not(.tb-title),[name=newPoint],input[type=date],.re-date-picker input')||tile?.querySelector('.tb-title');
  input?.focus({preventScroll:true});
  if(field==='name')input?.select?.();
}
function tbChange(v,fn,label='Zmieniono elementy pracy'){
  if(!tbFinish(v))return;
  const {idea,t}=twFindTask(v.id,v.tid);
  if(!twCanLiveWork(idea,t))return;
  const entry=tbSnapshot(v,true);
  fn(t,t.workLayout||={});
  tbRemember(v,entry);tbStore(v);twWorkChanged(idea,t,null,label);
}
function tbNoteHTML(source,rich){
  if(rich?.html&&rich.source===source)return sanitizeRichHtml(rich.html);

  const inline=text=>mdRender(text).replace(/__([^_]+)__/g,'<u>$1</u>');
  const lines=source.split('\n'),out=[],plain=[];
  const flush=()=>{if(plain.length)out.push(inline(plain.splice(0).join('\n')));};
  for(let i=0;i<lines.length;i++){
    if(lines[i]==='---'){flush();out.push('<hr>');continue;}
    if(/^\|.*\|$/.test(lines[i])&&/^\|(?:\s*---\s*\|)+$/.test(lines[i+1]||'')){
      flush();
      const cells=(line,tag)=>'<tr>'+line.slice(1,-1).split('|').map(cell=>'<'+tag+'>'+inline(cell.trim().replaceAll('&#124;','|'))+'</'+tag+'>').join('')+'</tr>';
      let rows=cells(lines[i++],'th');
      while(/^\|.*\|$/.test(lines[i+1]||''))rows+=cells(lines[++i],'td');
      out.push('<table><tbody>'+rows+'</tbody></table>');
    }else plain.push(lines[i]);
  }
  flush();return out.join('');
}



const tbCellStatuses=[
  ['todo','Do zrobienia','clock'],['doing','W trakcie','clock'],
  ['done','Zakończone','check'],['blocked','Zablokowane','block']
].map(([id,title,icon])=>({kind:'status',id,title,icon,group:'Status'}));

function tbCellToken(ref){
  const {kind,id}=ref;
  const status=kind==='status'&&tbCellStatuses.find(item=>item.id===id);
  const title=status?status.title:kind==='date'?new Date(id+'T12:00:00').toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'}):ref.title;
  const face=kind==='person'?`<span class="tb-cell-face">${memberAvatarContent(id,memberInitials(id))}</span>`:status?tbIcon(status.icon):kind==='date'?tbIcon('deadline'):'';
  return `<button type="button" class="tb-cell-ref" contenteditable="false" aria-haspopup="dialog"
    data-kind="${escAttr(kind)}" data-id="${escAttr(id)}" data-label="${escAttr(title)}" title="${escAttr(title)}">
    ${face}<span>${escHtml(title)}</span>${status?'<i aria-hidden="true"></i>':''}</button>`;
}
function tbCellMarkup(cell){
  if(!cell.parts)return escHtml(cell.text);
  return cell.parts.map(part=>typeof part==='string'?escHtml(part):tbCellToken(part)).join('');
}
function tbReadCell(td,cell){
  const parts=[];
  function append(text){
    if(typeof parts.at(-1)==='string')parts[parts.length-1]+=text;
    else if(text)parts.push(text);
  }
  function visit(parent){
    for(const node of parent.childNodes){
      if(node.nodeType===3){append(node.data);continue;}
      if(node.nodeType!==1)continue;
      if(node.matches('.tb-cell-ref')){
        const {kind,id,label}=node.dataset;
        parts.push({kind,id,title:label});
      }else if(node.tagName==='BR'){if(node.nextSibling)append('\n');}
      else{
        if(node.previousSibling&&node.matches('div,p'))append('\n');
        visit(node);
      }
    }
  }
  visit(td);
  cell.text=parts.map(part=>typeof part==='string'?part:part.title).join('');
  if(parts.some(part=>typeof part!=='string'))cell.parts=parts;
  else delete cell.parts;
}
function tbCellToBoard(v,key,item){
  if(!v||v.present||!v.editable||!tbFinish(v))return;
  const {idea,t}=twFindTask(v.id,v.tid);
  if(!twCanLiveWork(idea,t))return;
  const file=item.kind==='file'&&twWorkRow(t,key)?.pliki?.find(f=>String(f.id)===item.id);
  if(item.kind==='file'&&!file)return;
  const row={id:crypto.randomUUID(),createdAt:new Date().toISOString(),createdBy:MY_NAME,
    createdSubject:currentUserSubject(),createdById:twWorkActorId(MY_NAME),materialDocs:[],pliki:[]};
  if(item.kind==='date'){
    Object.assign(row,{type:'deadline',day:item.id,name:'Termin',text:'',taskIds:[]});
  }else{
    if(file){
      const copy={...file,id:crypto.randomUUID()};
      row.pliki.push(copy);
      item={...item,id:copy.id};
    }
    const href=tbRefHref(item,'preview');
    Object.assign(row,{type:'note',name:'Notatka',text:item.title,
      richNote:{source:item.title,html:`<a href="${escAttr(href)}">${escHtml(item.title)}</a>`}});
  }
  const newKey='module:'+row.id,box=v.placed?.get(key)||v.layout[key];
  const frame=v.grid.closest('.tb-frame');
  const w=tbWidth(row.type);
  const point=Number.isFinite(box?.x)&&Number.isFinite(box?.y)?{x:box.x+box.w+48,y:box.y}:tbCenter(v);
  const placed=[...(v.placed?.values()||[])];
  while(true){
    const hit=placed.find(b=>point.x<b.x+b.w+26&&point.x+w+26>b.x&&point.y<b.y+b.h+26&&point.y+320>b.y);
    if(!hit)break;
    point.y=hit.y+hit.h+36;
  }
  tbChange(v,task=>{
    (task.workElements||=[]).push(row);
    v.focus='';v.selected=[newKey];v.layout[newKey]={...point,w};
    v.x=Math.min(v.x,frame.clientWidth-48-(point.x+w)*v.z);
    v.x=Math.max(v.x,38-point.x*v.z);
    v.y=Math.max(80-point.y*v.z,Math.min(v.y,frame.clientHeight-160-point.y*v.z));
  },'Dodano element z tabeli');
}
function tbCellMenu(e,table,id,tid,key){
  const button=e.target.closest('.tb-cell-ref');
  if(!button)return;
  e.stopPropagation();e.preventDefault();
  const v=twCanvasState(id,tid),{idea,t}=twFindTask(id,tid);
  const {kind,id:refId,label}=button.dataset;
  const td=button.closest('td'),[r,c]=tbSheetPoint(td);
  const draft=twActiveWorkDraft(id,tid);
  const canEdit=!v?.present&&twCanLiveWork(idea,t)&&twOwnTile(t,key,draft?.data)&&(!draft?.single||draft.single===key);
  const project=tbProjectRefs(v||{id,tid});
  let item=project.find(it=>it.kind===kind&&it.id===refId);
  if(kind==='file')item={kind,id:refId,title:label,open:()=>twDownloadWorkFile(id,tid,'',refId)};
  if(kind==='date')item={kind,id:refId,title:label};
  if(kind==='person'&&!item&&personProfileByName(refId))item={kind,id:refId,title:label,open:()=>openProjectParticipantProfile(id,refId)};
  const index=[...td.querySelectorAll('.tb-cell-ref')].indexOf(button);
  function replace(next){
    if(!canEdit||!button.isConnected)return;
    const write=data=>{
      const cell=twWorkRow(data,key)?.sheet.cells[r]?.[c];
      const part=cell?.parts?.filter(p=>typeof p!=='string')[index];
      if(!part||part.kind!==kind||part.id!==refId)return;
      if(next)Object.assign(part,{kind:next.kind,id:next.id,title:next.title});
      else cell.parts.splice(cell.parts.indexOf(part),1);
      cell.text=cell.parts.map(p=>typeof p==='string'?p:p.title).join('');
      td.innerHTML=tbCellMarkup(cell);
    };
    if(draft&&draft===twWorkDraftContext(id,tid)?.draft&&twOwnTile(t,key,draft.data)){
      twRememberWorkEdit(id,draft);write(draft.data);
      table.focus({preventScroll:true});tbSelectCells(table,[r,c],[r,c]);
    }else if(v&&!draft&&tbOwn(v,key)){
      tbChange(v,task=>{write(task);twWorkRow(task,key).edited=tbEditor();},'Zmieniono zawartość komórki');
    }else if(!v&&!draft&&twCanLiveWork(idea,t)&&twOwnTile(t,key)){
      write(t);twWorkRow(t,key).edited=tbEditor();
      twWorkChanged(idea,t,null,'Zmieniono zawartość komórki');
    }
  }
  const menu=document.createElement('dialog');
  const openLabel=({doc:'Otwórz dokument',person:'Otwórz profil osoby',task:'Otwórz zadanie',element:'Otwórz zadanie',file:'Pobierz plik',material:'Otwórz potrzebę',resource:'Otwórz zasób'})[kind];
  tbMenu(button,[
    ...(kind==='status'&&canEdit?tbCellStatuses.map(option=>[option.title,()=>replace(option),option.icon,option.id===refId]):[]),
    item?.open&&[openLabel||'Otwórz',()=>{if(kind==='file'||!v||tbFinish(v))item.open();},'expand'],
    v?.editable&&!v.present&&item&&['Otwórz jako nowy kafelek',()=>tbCellToBoard(v,key,item),'plus'],
    !item&&!canEdit&&[label,()=>{},'note'],
    canEdit&&['Usuń z komórki',()=>replace(null),'close']
  ],false,menu);
  if(kind==='status'&&canEdit){
    [...menu.querySelectorAll('button')].slice(0,tbCellStatuses.length).forEach((choice,i)=>{
      choice.dataset.cellStatus=tbCellStatuses[i].id;
    });
  }
  if(kind==='date'){
    const date=document.createElement('input');
    date.type='date';date.value=refId;date.ariaLabel='Termin';date.disabled=!canEdit;
    date.onchange=()=>{
      if(!date.value)return;
      menu.close();replace({kind,id:date.value,title:date.value});
    };
    menu.prepend(date);
    menu.style.top=Math.max(4,Math.min(parseFloat(menu.style.top),innerHeight-menu.offsetHeight-8))+'px';
  }
}

function tbLastSheet(data){
  return Math.max(0,...(data.workElements||[]).filter(row=>row.type==='table').map(row=>row.sheet?.number||0));
}
function tbSheetNumber(data,row){
  if(row.sheet.number)return row.sheet.number;
  const legacy=data.workElements.filter(item=>item.type==='table'&&!item.sheet.number);
  return tbLastSheet(data)+1+legacy.findIndex(item=>item.id===row.id);
}
function tbSheetLabel(data,row){
  return 'Tabela '+tbSheetNumber(data,row)+(row.sheet.caption?' · '+row.sheet.caption:'');
}
function tbSheetCaption(input,id,tid,key){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||!twOwnTile(twFindTask(id,tid).t,key,draft.data))return;
  twRememberWorkEdit(id,draft,key+':caption');
  twWorkRow(draft.data,key).sheet.caption=input.value;
}
function tbNewSheet(){
  return {cells:Array.from({length:4},(_,r)=>Array.from({length:4},(_,c)=>({text:r?'':'Kolumna '+(c+1)}))),merges:[],stripes:true};
}
function tbSheetBar(args){
  const button=(action,label,icon='')=>`<button type="button" data-sheet-action="${action}" title="${label}" aria-label="${label}">${icon||label}</button>`;
  return `<div class="tb-sheet-bar" role="toolbar" aria-label="Tabela" onmousedown="if(event.target.closest('button'))event.preventDefault()"
    onclick="tbSheetTool(event,this,${args})" onchange="tbSheetTool(event,this,${args})">
    ${button('column','+ Kolumna')}${button('cols','Usuń zaznaczone kolumny','−')}
    ${button('row','+ Wiersz')}${button('rows','Usuń zaznaczone wiersze','−')}
    <select aria-label="Usuń z tabeli" data-sheet-action="remove"><option value="">Usuń…</option><option value="clear">Zawartość</option><option value="rows">Wiersze</option><option value="cols">Kolumny</option></select>
    ${button('merge','Scal komórki')}${button('fit','Dopasuj')}${button('symmetric','Symetrycznie')}
    <span></span>${['left','center','right'].map((align,i)=>button(align,['Do lewej','Wyśrodkuj','Do prawej'][i],`<svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7"><path d="M2 4h16M${2+3*i} 9h10M2 14h16"/></svg>`)).join('')}
    <input type="color" data-sheet-action="fill" value="#fff3cd" title="Tło komórek" aria-label="Tło komórek">
    ${button('stripes','Paski wierszy')}<span></span>
    ${button('bold','Pogrubienie','<b>B</b>')}${button('italic','Kursywa','<i>I</i>')}${button('underline','Podkreślenie','<u>U</u>')}
    <select data-sheet-action="font" aria-label="Krój pisma">${tbFonts.map(f=>`<option>${f}</option>`).join('')}</select>
    ${button('smaller','Zmniejsz tekst','−')}<output>15</output>${button('larger','Powiększ tekst','+')}
  </div>`;
}
function tbSheetView(sheet,args,local=false,readOnly=false,historical=false,editing=false){
  if(!sheet)return '';
  const click=historical?'':`onclick="tbCellMenu(event,this,${args})"`;
  const events=!readOnly?`tabindex="0" onpointerdown="tbSheetPick(event,this,${args})" onkeydown="tbSheetKey(event,this,${args})"
    ondblclick="if(!event.target.closest('.tb-cell-ref'))tbCellEdit(event.target.closest('td'))" oninput="tbCellInput(event,this,${args})"
    onfocusout="if(event.target.matches('td'))event.target.removeAttribute('contenteditable')"`:'';
  const caption=sheet.caption||'';
  const grip=readOnly||historical?'':`<button type="button" class="tb-sheet-grip" title="Kliknij, aby zaznaczyć całą tabelę. Przeciągnij, aby ją przenieść." aria-label="Zaznacz całą tabelę" onclick="tbSheetAll(this,${args})">${twIcon('grip')}</button>`;
  const heading=`<div class="tb-sheet-heading">${grip}<strong>Tabela ${sheet.number}</strong>${!editing?
    (readOnly?`<span>${escHtml(caption)}</span>`:`<button type="button" data-tb="sheetCaption" ${caption?'':'data-empty'} title="Edytuj tytuł" >${escHtml(caption||'Dodaj tytuł…')}</button>`):
    `<input aria-label="Tytuł tabeli" maxlength="100" placeholder="Dodaj tytuł…" value="${escAttr(caption)}" oninput="tbSheetCaption(this,${args})" onkeydown="if(event.key==='Enter'){event.preventDefault();this.closest('.tw-work-tile').querySelector('.tb-sheet').focus()}">`}</div>`;
  return (local?tbSheetBar(args):'')+heading+`<div class="tb-sheet-wrap"><table class="tb-sheet" data-symmetric="${!!sheet.symmetric}"  data-cols="${sheet.cells[0].length}" data-stripes="${sheet.stripes}" ${click} ${events}>${tbSheetRows(sheet)}</table></div>`;
}
function tbSheetAll(button,id,tid,key){
  const v=twCanvasState(id,tid);
  if(v&&(v.suppress||v.dragging||v.present||v.source||v.tool!=='select'||!tbOwn(v,key)))return;
  let table=button.closest('.tw-work-tile').querySelector('.tb-sheet');
  if(!table.closest('[data-work-card]')&&v){
    tbEdit(v,key);
    table=tbSheetHost(id,key);
  }
  if(!table?.closest('[data-work-card]'))return;
  table.focus({preventScroll:true});
  table.lastPick=null;
  tbSelectCells(table,[0,0],[table.rows.length-1,Number(table.dataset.cols)-1]);
}
function tbSheetRows(sheet){
  const {cells,merges,stripes,fit}=sheet;
  const widths=sheet.widths||cells[0].map((_,c)=>fit?Math.min(38,Math.max(8,...cells.map(row=>row[c].text.length))):1);
  const sum=widths.reduce((a,b)=>a+b,0);
  const cols=`<colgroup>${widths.map(n=>`<col style="width:${n/sum*100}%">`).join('')}</colgroup>`;
  return cols+'<tbody>'+cells.map((row,r)=>`<tr style="height:${Number(sheet.heights?.[r])||46}px" class="${!r?'title':stripes&&r%2===0?'striped':''}">${row.map((cell,c)=>{
    const merge=merges.find(([a,b,x,y])=>a<=r&&r<=x&&b<=c&&c<=y);
    if(merge&&(merge[0]!==r||merge[1]!==c))return '';
    const font=tbFonts.includes(cell.font)?cell.font:tbFonts[0];
    const size=Math.max(10,Math.min(36,Number(cell.size)||15));
    const align=['center','right'].includes(cell.align)?cell.align:'left';
    const fill=/^#[0-9a-f]{6}$/i.test(cell.fill)?cell.fill:'';
    const span=merge?`rowspan="${merge[2]-r+1}" colspan="${merge[3]-c+1}"`:'';
    const bottom=(merge?.[2]??r)===cells.length-1,right=(merge?.[3]??c)===row.length-1;
    const corners=[!r&&!c,!r&&right,bottom&&right,bottom&&!c].map(corner=>corner?'11px':'0').join(' ');
    return `<td data-r="${r}" data-c="${c}" ${span} style="border-radius:${corners};text-align:${align};font-family:'${font}';font-size:${size}px;font-weight:${(cell.bold??!r)?700:400};font-style:${cell.italic?'italic':'normal'};text-decoration:${cell.underline?'underline':'none'};background-color:${fill}">${tbCellMarkup(cell)}</td>`;
  }).join('')}</tr>`).join('')+'</tbody>';
}
function tbSheetHost(id,key){
  return [...(twWorkAreaElement(id)?.querySelectorAll('[data-work-card]')||[])].find(el=>el.dataset.workCard===key)?.querySelector('.tb-sheet');
}
function tbSheetPoint(td){return [+td.dataset.r,+td.dataset.c];}
function tbSheetAt(table,r,c){
  return [...table.querySelectorAll('td')].find(td=>{
    const [a,b]=tbSheetPoint(td);
    return a<=r&&r<a+td.rowSpan&&b<=c&&c<b+td.colSpan;
  });
}
function tbSelectCells(table,start,end){
  table.anchor=start;table.end=end;
  let a=Math.min(start[0],end[0]),b=Math.min(start[1],end[1]),x=Math.max(start[0],end[0]),y=Math.max(start[1],end[1]);
  // Grow to whole merged cells, even when crossing several adjacent merges.
  let changed;
  do{
    changed=false;
    for(const td of table.querySelectorAll('td[colspan]')){
      const [r,c]=tbSheetPoint(td),last=r+td.rowSpan-1,right=c+td.colSpan-1;
      if(r>x||c>y||last<a||right<b)continue;
      if(r<a||c<b||last>x||right>y)changed=true;
      a=Math.min(a,r);b=Math.min(b,c);x=Math.max(x,last);y=Math.max(y,right);
    }
  }while(changed);
  table.bounds=[a,b,x,y];
  for(const td of table.querySelectorAll('td')){
    const [r,c]=tbSheetPoint(td);
    td.classList.toggle('picked',r>=a&&r<=x&&c>=b&&c<=y);
  }
  const bar=table.closest('[data-work-card]').querySelector('.tb-sheet-bar')||table.closest('.tb-stage')?.querySelector('.tb-sheet-bar');
  if(!bar)return;
  const td=tbSheetAt(table,a,b),css=td.style;
  const control=name=>bar.querySelector(`[data-sheet-action="${name}"]`);
  for(const [name,on] of Object.entries({bold:css.fontWeight==='700',italic:css.fontStyle==='italic',underline:css.textDecoration.includes('underline'),stripes:!!table.querySelector('.striped')||table.dataset.stripes==='true'}))
    control(name).setAttribute('aria-pressed',String(on));
  for(const align of ['left','center','right'])control(align).setAttribute('aria-pressed',String(css.textAlign===align));
  control('symmetric').setAttribute('aria-pressed',table.dataset.symmetric);
  control('symmetric').title='Zmieniaj wszystkie kolumny lub wiersze równocześnie';
  control('font').value=css.fontFamily.replace(/['"]/g,'');
  bar.querySelector('output').value=parseInt(css.fontSize);
  const merged=!!table.querySelector('td.picked[colspan]');
  control('merge').textContent=merged?'Rozdziel':'Scal komórki';
  control('merge').disabled=a===x&&b===y;
}

function tbGoToSheet(v,key){
  if(!tbFinish(v))return;
  if(v.focus){v.focus='';twRefresh(v.id);}
  twCanvasPlace(v.grid);
  const box=v.placed.get(key);
  if(!box)return toast('Ten element nie jest już dostępny.','warn');
  const frame=v.grid.closest('.tb-frame');
  const unit=twWorkUnits(v.grid).find(node=>node.dataset.workUnit===key);
  v.z=Math.max(.2,Math.min(v.z,(frame.clientWidth-140)/box.w));
  v.x=(frame.clientWidth-box.w*v.z)/2-box.x*v.z;
  v.y=Math.max(84,(frame.clientHeight-box.h*v.z)/2)-box.y*v.z;
  tbSetSelection(v,twWorkUnits(v.grid),new Set([key]));
  tbTransform(v);
  frame.closest('.tw-canvas-scroll').focus({preventScroll:true});
  unit.querySelector('.tb-sheet,.tw-work-tile')?.animate?.([{boxShadow:'0 0 0 4px var(--p500)'},{boxShadow:'0 0 0 0 transparent'}],{duration:950});
}
function tbRevealCell(v,cell){
  if(!v||v.focus){cell.scrollIntoView({block:'nearest',inline:'nearest'});return;}
  const frame=v.grid.closest('.tb-frame').getBoundingClientRect(),box=cell.getBoundingClientRect();
  const top=(v.grid.closest('.tb-stage').querySelector('.tb-sheet-bar')?.getBoundingClientRect().bottom||frame.top)+10;
  const dx=Math.max(0,frame.left+76-box.left)-Math.max(0,box.right-frame.right+15);
  const dy=Math.max(0,top-box.top)-Math.max(0,box.bottom-frame.bottom+62);
  if(dx||dy){v.x+=dx;v.y+=dy;tbTransform(v);}
}
function tbSheetEdges(v,grid){
  let line=null,dragging=false,reveal,dismiss;
  const keep=()=>{clearTimeout(dismiss);dismiss=null;};
  const hide=()=>{keep();clearTimeout(reveal);line?.remove();line=null;};
  const leave=()=>{
    if(!line?.classList.contains('ready'))return hide();
    dismiss??=setTimeout(hide,380);
  };
  // Follow the active divider through intersections without enlarging its resize target.
  function nearDivider(e){
    const rect=line.getBoundingClientRect(),vertical=line.dataset.axis==='column';
    const across=vertical?e.clientX-rect.left-rect.width/2:e.clientY-rect.top-rect.height/2;
    const along=vertical?e.clientY-rect.top:e.clientX-rect.left;
    return Math.abs(across)<=16&&along>=-28&&along<=(vertical?rect.height:rect.width)+28;
  }
  grid.addEventListener('pointermove',e=>{
    if(dragging)return;
    if(e.buttons||v.present||v.tool!=='select'||v.source)return hide();
    if(line?.contains(e.target))return keep();
    if(line?.classList.contains('ready')&&nearDivider(e))return keep();
    const td=e.target.closest('.tb-sheet td');
    if(!td||e.target.closest('.tb-cell-ref'))return leave();
    const table=td.closest('table'),wrap=table.parentElement,key=td.closest('[data-work-unit]').dataset.workUnit;
    if(!tbOwn(v,key)||v.layout[key]?.locked)return hide();
    const rect=td.getBoundingClientRect(),base=wrap.getBoundingClientRect();
    const [r,c]=tbSheetPoint(td);
    const edges=[
      [Math.abs(e.clientY-rect.bottom),'row',r+td.rowSpan,rect.bottom-base.top],
      [Math.abs(e.clientX-rect.right),'column',c+td.colSpan,rect.right-base.left],
      [Math.abs(e.clientY-rect.top),'row',r,rect.top-base.top],
      [Math.abs(e.clientX-rect.left),'column',c,rect.left-base.left]
    ];
    const [distance,axis,index,position]=edges.sort((a,b)=>a[0]-b[0])[0];
    if(distance>5)return leave();
    const vertical=axis==='column',z=v.focus?1:v.z;
    if(line?.parentElement===wrap&&line.dataset.axis===axis&&+line.dataset.index===index)return;
    hide();
    line=document.createElement('div');line.className='tb-split-line';
    line.dataset.axis=axis;line.dataset.index=index;
    line.style[vertical?'left':'top']=position/z+'px';
    line.style.setProperty('--tb-hit',8/z+'px');
    const label=vertical?'kolumnę':'wiersz';
    const where=index===0?'na początku':vertical?'po lewej stronie':'powyżej';
    line.innerHTML=`<button type="button" data-add title="Wstaw ${label} w tym miejscu" aria-label="Wstaw ${label}">+</button>`+
      (index&&((vertical?Number(table.dataset.cols):table.rows.length)>1)?`<button type="button" data-minus title="Usuń ${label} ${where}" aria-label="Usuń ${label}">−</button>`:'');
    if(!index)line.classList.add('first');
    line.onpointerenter=keep;
    wrap.append(line);
    // Keep the resize hit area immediate, but wait before exposing structural edits.
    reveal=setTimeout(()=>{
      if(line?.isConnected&&!dragging&&!v.present&&v.tool==='select'&&!v.source)line.classList.add('ready');
    },450);
    line.onpointerdown=ev=>{
      if(ev.button!==0)return;
      ev.preventDefault();ev.stopPropagation();
      const button=ev.target.closest('button');
      if(!button&&!index)return;
      if(!table.closest('[data-work-card]'))tbEdit(v,key);
      const current=tbSheetHost(v.id,key);
      if(!current)return;
      if(button){
        const row=vertical?r:Math.max(index-1,0),col=vertical?Math.max(index-1,0):c;
        tbSelectCells(current,[row,col],[row,col]);
        hide();
        if(button.hasAttribute('data-add'))tbSheetModify(v.id,v.tid,key,axis,null,index);
        else tbSheetModify(v.id,v.tid,key,vertical?'cols':'rows');
        return;
      }
      hide();dragging=true;
      tbResizeSheet(v,current,key,vertical,index,ev,()=>dragging=false);
    };
  });
  grid.addEventListener('pointerleave',()=>{if(!dragging)leave();});
  grid.addEventListener('pointercancel',hide);
}
function tbResizeSheet(v,table,key,vertical,index,start,finish){
  const {id,tid}=v,draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||draft.single!==key||!tbOwn(v,key))return finish();
  const unit=table.closest('[data-work-unit]'),z=v.focus?1:v.z;
  const sheet=twWorkRow(draft.data,key).sheet;
  table.classList.add('tb-sizing');
  const tracks=vertical?[...table.querySelectorAll('col')]:[...table.rows];
  const sizes=tracks.map(node=>node.getBoundingClientRect()[vertical?'width':'height']/z);
  const total=sizes.reduce((a,b)=>a+b,0),startWidth=unit.offsetWidth;
  const controller=new AbortController(),options={signal:controller.signal};
  let next=null;
  const minimum=vertical?78:46;
  function move(e){
    if(e.pointerId!==start.pointerId||!table.isConnected)return;
    const delta=(vertical?e.clientX-start.clientX:e.clientY-start.clientY)/z;
    if(!next&&Math.abs(delta)<2)return;
    next=[...sizes];
    if(sheet.symmetric){
      // The dragged divider follows the pointer, even if it is the third or fourth.
      const offset=sizes.slice(0,index).reduce((a,b)=>a+b,0);
      next.fill(Math.max(minimum,(offset+delta)/index));
    }else if(vertical&&index<sizes.length){
      const diff=Math.min(sizes[index]-minimum,Math.max(minimum-sizes[index-1],delta));
      next[index-1]+=diff;next[index]-=diff;
    }else next[index-1]=Math.max(minimum,sizes[index-1]+delta);
    const sum=next.reduce((a,b)=>a+b,0);
    if(vertical)unit.style.width=Math.max(tbMinWidth(unit),startWidth+sum-total)+'px';
    tracks.forEach((node,i)=>{
      if(vertical)node.style.width=next[i]*100/sum+'%';
      else node.style.height=next[i]+'px';
    });
  }
  function stop(e){
    controller.abort();finish();table.classList.remove('tb-sizing');
    if(!next||!table.isConnected)return;
    if(e.type==='pointerup'&&twWorkDraftContext(id,tid)?.draft===draft&&tbOwn(v,key)){
      twRememberWorkEdit(id,draft);
      const live=twWorkRow(draft.data,key).sheet;
      if(vertical){
        live.widths=next;live.fit=false;
        v.layout[key].w=unit.offsetWidth;tbStore(v);
      }else live.heights=next;
    }else{
      unit.style.width=startWidth+'px';table.innerHTML=tbSheetRows(sheet);
    }
    tbSelectCells(table,table.anchor,table.end);
    table.focus({preventScroll:true});twCanvasPlace(v.grid);
  }
  window.addEventListener('pointermove',move,options);
  for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,stop,options);
}

function tbSheetPick(e,table,id,tid,key){
  const td=e.target.closest('td'),v=twCanvasState(id,tid);
  if(e.target.closest('.tb-cell-ref')){e.stopPropagation();return;}
  if(!td||td.isContentEditable||e.button!==0||v&&(v.present||v.tool!=='select'||v.source||!tbOwn(v,key)))return;
  e.preventDefault();e.stopPropagation();
  const point=tbSheetPoint(td);
  if(!table.closest('[data-work-card]')&&v){
    tbEdit(v,key);table=tbSheetHost(id,key);
    if(!table)return;
  }
  const anchor=e.shiftKey&&table.anchor?table.anchor:point;
  table.focus({preventScroll:true});tbSelectCells(table,anchor,point);
  const previous=table.lastPick;
  table.lastPick={point,at:e.timeStamp};
  if(previous&&e.timeStamp-previous.at<400&&point.join()===previous.point.join()&&!e.shiftKey){
    table.lastPick=null;
    return tbCellEdit(tbSheetAt(table,...point));
  }
  const abort=new AbortController(),opts={signal:abort.signal};
  window.addEventListener('pointermove',ev=>{
    const cell=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('td');
    if(cell&&table.contains(cell)&&table.end.join()!==tbSheetPoint(cell).join()){
      table.lastPick=null;tbSelectCells(table,anchor,tbSheetPoint(cell));
    }
  },opts);
  for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,()=>abort.abort(),opts);
}
function tbCellEdit(td,text){
  if(!td||!td.closest('[data-work-card]')||td.isContentEditable)return;
  td.contentEditable='plaintext-only';
  td.focus({preventScroll:true});
  const sel=getSelection();sel.selectAllChildren(td);
  if(text!==undefined)document.execCommand('insertText',false,text);
}
function tbCellInput(e,table,id,tid,key){
  const draft=twWorkDraftContext(id,tid)?.draft,td=e.target.closest('td');
  if(!draft||!td||table!==tbSheetHost(id,key)||!twOwnTile(twFindTask(id,tid).t,key,draft.data))return;
  const [r,c]=tbSheetPoint(td),cell=twWorkRow(draft.data,key).sheet.cells[r][c];
  twRememberWorkEdit(id,draft,key+':cell:'+r+':'+c);tbReadCell(td,cell);
}
function tbSheetKey(e,table,id,tid,key){
  if(e.isComposing||e.target.closest('.tb-cell-ref')&&!e.key.startsWith('Arrow'))return;
  const td=e.target.closest('td');
  if((e.key==='/'||e.key==='@')&&!e.ctrlKey&&!e.metaKey&&table.closest('[data-work-card]')){
    const field=td||tbSheetAt(table,...(table.end||[0,0]));
    const range=document.createRange(),selection=getSelection();
    if(td?.isContentEditable&&selection.rangeCount&&td.contains(selection.anchorNode)){
      const current=selection.getRangeAt(0);
      range.setStart(current.startContainer,current.startOffset);range.setEnd(current.endContainer,current.endOffset);
      const prefix=range.cloneRange();prefix.setStart(td,0);
      if(/(?:https?:\S*|\S+@\S*)$/i.test(prefix.toString()))return;
    }else{
      range.selectNodeContents(field);range.collapse(false);
    }
    e.preventDefault();e.stopPropagation();
    return tbInsertMenu(twCanvasState(id,tid)||{id,tid},field,range,e.key);
  }
  if(td?.isContentEditable&&e.key.startsWith('Arrow')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    table.focus({preventScroll:true});
  }else if(td?.isContentEditable){
    if(e.key==='Escape'||e.key==='Enter'&&!e.shiftKey){
      e.preventDefault();e.stopPropagation();table.focus({preventScroll:true});
    }
    return;
  }
  if(!table.closest('[data-work-card]')){
    const v=twCanvasState(id,tid);
    if(v&&tbOwn(v,key)&&(e.key==='Enter'||e.key.startsWith('Arrow'))){
      e.preventDefault();e.stopPropagation();tbEdit(v,key);
      const current=tbSheetHost(id,key);
      if(current&&e.key.startsWith('Arrow'))tbSheetKey(e,current,id,tid,key);
    }
    return;
  }
  if(!table.bounds)tbSelectCells(table,[0,0],[0,0]);
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const [r,c]=table.end,td0=tbSheetAt(table,r,c);
  if(['Backspace','Delete'].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)tbSheetModify(id,tid,key,'clear');
  }else if(e.key==='Enter'||e.key==='F2'||e.key.length===1){
    e.preventDefault();e.stopPropagation();
    tbCellEdit(td0,e.key.length===1?e.key:undefined);
  }else if(e.key.startsWith('Arrow')){
    e.preventDefault();e.stopPropagation();
    let row=r,col=c;
    if(e.key==='ArrowRight')col=+td0.dataset.c+td0.colSpan;
    if(e.key==='ArrowLeft')col=+td0.dataset.c-1;
    if(e.key==='ArrowDown')row=+td0.dataset.r+td0.rowSpan;
    if(e.key==='ArrowUp')row=+td0.dataset.r-1;
    const dest=tbSheetAt(table,row,col);
    if(dest){
      table.focus({preventScroll:true});
      tbSelectCells(table,e.shiftKey?table.anchor:tbSheetPoint(dest),tbSheetPoint(dest));
      tbRevealCell(twCanvasState(id,tid),dest);
    }
  }
}
function tbSheetTool(e,bar,id,tid,key){
  const control=e.target.closest('[data-sheet-action]');
  if(!control||((e.type==='click')!==control.matches('button')))return;
  e.stopPropagation();
  const name=control.dataset.sheetAction,action=name==='remove'?control.value:name;
  if(name==='remove')control.selectedIndex=0;
  if(action)tbSheetModify(id,tid,key,action,control.value);
}
function tbSheetModify(id,tid,key,action,value,boundary){
  const draft=twWorkDraftContext(id,tid)?.draft,table=tbSheetHost(id,key);
  if(!draft||!table||draft.single&&draft.single!==key||!twOwnTile(twFindTask(id,tid).t,key,draft.data))return;
  const sheet=twWorkRow(draft.data,key).sheet,{cells}=sheet;
  if(!table.bounds)tbSelectCells(table,[0,0],[0,0]);
  const [a,b,x,y]=table.bounds,first=cells[a][b];
  const each=fn=>{for(let r=a;r<=x;r++)for(let c=b;c<=y;c++)fn(cells[r][c],r,c);};
  if(action==='rows'&&x-a+1===cells.length||action==='cols'&&y-b+1===cells[0].length)return toast('Zostaw co najmniej jeden wiersz i jedną kolumnę.','warn');
  twRememberWorkEdit(id,draft);
  let start=[a,b],end=[x,y];
  if(action==='row'){
    const index=boundary??x+1;
    sheet.heights?.splice(index,0,sheet.symmetric?sheet.heights[0]:46);
    cells.splice(index,0,cells[0].map(()=>({text:''})));
    for(const m of sheet.merges)if(m[0]>=index){m[0]++;m[2]++;}else if(m[2]>=index)m[2]++;
    start=end=[index,b];
  }else if(action==='column'){
    const index=boundary??y+1;
    if(sheet.widths)sheet.widths.splice(index,0,sheet.widths[Math.max(0,index-1)]);
    for(const row of cells)row.splice(index,0,{text:''});
    for(const m of sheet.merges)if(m[1]>=index){m[1]++;m[3]++;}else if(m[3]>=index)m[3]++;
    start=end=[a,index];
  }else if(action==='rows'||action==='cols'){
    const axis=action==='rows'?0:1,lo=axis?b:a,hi=axis?y:x,n=hi-lo+1;
    (axis?sheet.widths:sheet.heights)?.splice(lo,n);
    if(axis)for(const row of cells)row.splice(lo,n);else cells.splice(lo,n);
    sheet.merges=sheet.merges.filter(m=>{
      if(m[axis]>hi){m[axis]-=n;m[axis+2]-=n;return true;}
      return m[axis+2]<lo;
    });
    start=end=[Math.min(a,cells.length-1),Math.min(b,cells[0].length-1)];
  }else if(action==='merge'){
    const count=sheet.merges.length;
    sheet.merges=sheet.merges.filter(([r,c])=>r<a||r>x||c<b||c>y);
    if(count===sheet.merges.length&&(a!==x||b!==y))sheet.merges.push([a,b,x,y]);
  }else if(action==='fit'){
    sheet.fit=!sheet.fit;delete sheet.widths;sheet.symmetric=false;
  }else if(action==='symmetric'){
    sheet.symmetric=!sheet.symmetric;
    if(sheet.symmetric){sheet.fit=false;delete sheet.widths;}
  }else if(action==='stripes')sheet.stripes=!sheet.stripes;
  else if(['bold','italic','underline'].includes(action)){
    const on=!(first[action]??(action==='bold'&&!a));
    each(cell=>cell[action]=on);
  }else each(cell=>{
    if(action==='clear'){cell.text='';delete cell.parts;}
    if(action==='fill'||action==='font')cell[action]=value;
    if(['left','center','right'].includes(action))cell.align=action;
    if(action==='larger'||action==='smaller')cell.size=Math.max(10,Math.min(36,(cell.size||15)+(action==='larger'?1:-1)));
  });
  table.closest('.tb-sheet-wrap').querySelector('.tb-split-line')?.remove();
  table.dataset.symmetric=String(!!sheet.symmetric);
  table.dataset.cols=cells[0].length;
  table.dataset.stripes=sheet.stripes;
  table.innerHTML=tbSheetRows(sheet);
  tbSelectCells(table,start,end);
  table.focus({preventScroll:true});
  const v=twCanvasState(id,tid);
  if(v)twCanvasPlace(v.grid);
}

function tbProjectRefs(v){
  const {idea}=twFindTask(v.id,v.tid);
  const items=[];
  const add=(kind,id,title,group,icon,detail,open,doc)=>items.push({kind,id:String(id),title,group,icon,detail,open,doc});
  for(const name of participantsOf(idea))add('person',name,name,'Osoba','person',members.find(m=>m.name===name)?.role||'Uczestnik projektu',()=>openProjectParticipantProfile(idea.id,name));
  for(const doc of idea.docs||[])add('doc',doc.did,doc.title,'Dokument','document','Dokument Collabohub',()=>openDoc(idea.id,doc.did),doc);
  for(const task of idea.tasks||[]){
    const go=()=>{delete taskWorkspaceState(v.id).canvas;location.hash=`idea/${encodeURIComponent(v.id)}/zadania?task=${encodeURIComponent(task.id)}`;};
    add('task',task.id,twTitle(task),'Zadanie','task',task.ukonczone?'Zakończone':task.opis||'Zadanie projektu',go);
    for(const row of twNormalizedRows(task)){
      if(row.type==='table'){
        const local=task.id===v.tid;
        add('element',task.id+':'+row.id,tbSheetLabel(task,row),'Tabela','table',twTitle(task),
          local&&v.grid?()=>tbGoToSheet(v,'module:'+row.id):go);
        items.at(-1).sheetKey=local?'module:'+row.id:null;
        continue;
      }
      const title=row.type==='poll'?'Sondaż '+row.pollNumber+(row.pollCaption?' · '+row.pollCaption:'')+(row.text?' · '+row.text:''):tbNumberedNote(row)?tbNoteLabel(task,row):row.name||row.text?.slice(0,70)||twWorkModuleTypes[row.type]?.[0];
      if(title&&task.id===v.tid&&v.grid){
        const key='module:'+row.id;
        add('element',task.id+':'+row.id,title,twWorkModuleTypes[row.type]?.[0]||'Element',row.type,twTitle(task),()=>tbGoToSheet(v,key));
        items.at(-1).localKey=key;
        continue;
      }
      if(title)add('element',task.id+':'+row.id,title,twWorkModuleTypes[row.type]?.[0]||'Element',row.type,[twTitle(task),row.day,row.text].filter(Boolean).join(' · ').slice(0,200),go);
    }
  }
  for(const [kind,rows] of [['resource',idea.sharedResources],['material',idea.materialResources]]){
    for(const row of rows||[])add(kind,row.id,twNeedLabel(row),kind==='material'?'Potrzeba':'Zasób','resources',
      kind==='material'?resourceWorkspaceNeedStatus(idea,row).label:'Zasób projektu',()=>twOpenWorkResource(idea.id,row.id,kind));
  }
  return items;
}
function tbRefHref(item,mode,due=''){
  return '#tb-ref/'+item.kind+'/'+encodeURIComponent(item.id)+'/'+mode+'/'+due;
}
function tbReadRef(v,link,items){
  const [,kind,token,mode,due]=link.getAttribute('href').split('/');
  let id;
  try{id=decodeURIComponent(token);}catch{return;}
  const key=link.closest('[data-work-unit]').dataset.workUnit;
  const {t}=twFindTask(v.id,v.tid),data=twActiveWorkDraft(v.id,v.tid)?.data||t;
  let item=items.find(r=>r.kind===kind&&r.id===id);
  if(kind==='file'){
    const file=tbNoteWork(data,key)?.pliki?.find(f=>String(f.id)===id&&f.inlineNote);
    if(file)item={kind,id,title:file.nazwa,group:'Plik',icon:tbPicture(file)?'picture':'clip',file,open:()=>twDownloadWorkFile(v.id,v.tid,'',id)};
  }
  if(kind==='gif'&&id.startsWith('gif:')){
    const gif=gifReactionMeta(id);
    if(gif.src)item={kind,id,title:gif.label,group:'GIF',icon:'picture',animation:gif.src};
  }
  if(kind==='date'&&/^\d{4}-\d\d-\d\d$/.test(id))item={kind,id,title:new Date(id+'T12:00:00').toLocaleDateString('pl-PL',{dateStyle:'long'}),group:'Termin',icon:'deadline'};
  if(!item&&kind==='person'&&personProfileByName(id))item={kind,id,title:id,icon:'person',group:'Osoba',open:()=>openProjectParticipantProfile(v.id,id)};
  if(!item)item={kind,id,title:link.dataset.refLabel||link.textContent,group:'Element niedostępny',icon:'connect'};
  const date=/^\d{4}-\d\d-\d\d$/.test(due)?due:'';
  return {item,mode:link.closest('li[data-tb-step]')?'link':mode,due:date,key};
}
function tbRenderRef(v,link,items){
  const data=tbReadRef(v,link,items);
  if(!data)return;
  const {item,mode,due}=data;
  link.contentEditable='false';
  link.removeAttribute('target');
  link.dataset.tbRef=mode;
  link.dataset.refLabel=item.title;
  link.setAttribute('aria-haspopup','dialog');
  const animation=item.animation||(/^data:image\/gif;/i.test(item.file?.dane||'')&&item.file.dane);
  link.classList.toggle('tb-animation',!!animation&&mode==='preview');
  if(animation&&mode==='preview'){
    const img=document.createElement('img');
    img.src=animation;img.alt=item.title;img.draggable=false;
    link.replaceChildren(img);
    if(due)link.insertAdjacentHTML('beforeend',`<small>Termin · ${escHtml(tpDate(due))}</small>`);
    return;
  }
  link.innerHTML=(mode==='link'?'':tbIcon(item.icon))+`<span>${escHtml(item.title)}</span>`;
  if(mode!=='link'&&item.kind==='person'&&item.open){
    const {idea}=twFindTask(v.id,v.tid),name=item.id;
    const active=participantsOf(idea).includes(name);
    const profile=personProfileByName(name),context=projectParticipantContext(idea,name);
    const skills=[...new Set([...context.competencies,...(profile?.skills||[]).map(skill=>typeof skill==='string'?skill:skill?.name)].filter(Boolean))];
    const visible=mode==='mini'?skills.slice(0,3):skills;
    link.innerHTML=`<span class="tb-ref-person">
      <span class="tb-ref-avatar">${memberAvatarContent(name,memberInitials(name))}</span>
      <span><strong>${escHtml(name)}</strong><span class="tb-ref-membership ${active?'active':''}">${active?'W tym pomyśle':'Poza pomysłem'}</span>
      ${mode==='preview'&&active?`<span class="tb-ref-role">${escHtml(context.roleDescription)}</span>`:''}</span>
      <span class="tb-ref-skills">${visible.map(skill=>`<span>${escHtml(skill)}</span>`).join('')||'Brak podanych kompetencji'}${skills.length>visible.length?`<span>+${skills.length-visible.length}</span>`:''}</span>
    </span>`;
  }else if(mode!=='link'){
    const details=document.createElement('small');
    details.textContent=mode==='preview'?item.detail||item.group:item.group;
    link.append(details);
  }
  if(due)link.insertAdjacentHTML('beforeend',`<small> · ${escHtml(new Date(due+'T12:00:00').toLocaleDateString('pl-PL'))}</small>`);
  if(mode==='preview'&&(item.doc||item.file)){
    const box=document.createElement('span');box.className='tb-ref-preview';
    box.innerHTML=tbPicture(item.file)?tbImageSurface(item.file):tbDocumentPreview(item.doc,item.file);
    link.append(box);
  }
}
function tbRefMenu(v,link){
  const {item,mode,due,key}=tbReadRef(v,link,tbProjectRefs(v));
  const owner=!v.present&&tbOwn(v,key);
  const input=link.closest('.tb-copy');
  const display=owner&&!link.closest('li[data-tb-step]');
  function change(next,date=due,replacement=item){
    if(!tbOwn(v,key))return;
    if(!input.isContentEditable){
      const links=[...link.closest('[data-work-unit]').querySelectorAll('[data-tb-ref]')];
      const index=links.indexOf(link);
      tbEdit(v,key);
      const target=v.grid.querySelectorAll('[data-work-card] [data-tb-ref]')[index];
      if(!target||target.getAttribute('href')!==link.getAttribute('href'))return;
      link=target;
    }
    const field=link.closest('.tb-note-text');
    field.focus({preventScroll:true});
    const range=document.createRange();
    range.setStartAfter(link);range.collapse(true);
    if(next==='remove')link.remove();
    else{
      link.href=tbRefHref(replacement,next,date);
      tbRenderRef(v,link,tbProjectRefs(v));
    }
    getSelection().removeAllRanges();getSelection().addRange(range);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function choosePerson(){
    const choices=tbProjectRefs(v).filter(p=>p.kind==='person'&&p.id!==item.id);
    if(!choices.length)return toast('W projekcie nie ma innych osób do wyboru.','warn');
    const picker=document.createElement('dialog');
    picker.dataset.reference='1';
    tbMenu(link,choices.map(p=>[p.title,()=>change(mode,due,p),'person']),true,picker);
    picker.querySelector('input').placeholder='Szukaj osoby…';
  }
  const menu=document.createElement('dialog');
  menu.dataset.reference='1';
  tbMenu(link,[
    display&&['Mini kafel',()=>change('mini'),'document',mode==='mini'],
    display&&['Sam link',()=>change('link'),'connect',mode==='link'],
    display&&['Z podglądem',()=>change('preview'),'eye',mode==='preview'],
    item.open&&[item.file?'Pobierz plik':item.doc?'Otwórz dokument':item.kind==='person'?'Otwórz profil':item.kind==='task'?'Otwórz zadanie':'Otwórz w projekcie',()=>{if(item.file||tbFinish(v))item.open();},'expand'],
    owner&&(item.kind==='person'?['Zmień osobę',choosePerson,'person']:['Usuń z treści',()=>change('remove'),'close']),
    !owner&&!item.open&&[item.title,()=>{},item.icon]
  ],false,menu);
  menu.classList.add('tb-reference-options');
  if(owner)menu.classList.add(display?'tb-doc-options':'tb-link-actions');
  if(display&&(item.doc||item.file)){
    const label=document.createElement('label');
    label.innerHTML=`Termin ukończenia<input type="date" value="${due}">`;
    label.onchange=e=>{menu.close();change(mode,e.target.value);};
    menu.insertBefore(label,menu.children[3]);
  }
  menu.style.top=Math.max(6,Math.min(parseFloat(menu.style.top),innerHeight-menu.offsetHeight-8))+'px';
  menu.style.left=Math.max(6,Math.min(parseFloat(menu.style.left),innerWidth-menu.offsetWidth-8))+'px';
}

function tbInsertMenu(v,input,range,trigger){
  const key=input.closest('[data-work-card]')?.dataset.workCard||input.closest('[data-work-unit]').dataset.workUnit;
  const {id,tid}=v,draft=twActiveWorkDraft(id,tid);
  const cell=input.matches('.tb-sheet td');
  const inStep=!!tbStepAt(range.startContainer);
  const allowed=()=>cell?twOwnTile(twFindTask(id,tid).t,key,draft.data):tbOwn(v,key);
  if(!draft||draft.single&&draft.single!==key||!allowed())return;
  const stage=input.closest('.tb-stage')||input.closest('.tw-work-area');
  const menu=document.createElement('div');
  menu.className='tb-insert';
  menu.innerHTML='<input type="search" autocomplete="off" aria-label="Wyszukaj" placeholder="Wstaw do treści"><div role="listbox"></div>';
  const search=menu.firstElementChild,list=menu.lastElementChild;
  const caret=range.getBoundingClientRect();
  const rect=caret.height?caret:input.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
  stage.append(menu);
  const items=tbProjectRefs(v);
  let entries=[],active=0,visible=[],nested=false;
  function position(){
    const x=Math.min(bounds.width-menu.offsetWidth-8,rect.left-bounds.left);
    const y=rect.bottom-bounds.top+5,above=rect.top-bounds.top-menu.offsetHeight-5;
    menu.style.left=Math.max(6,x)+'px';
    menu.style.top=Math.max(4,y+menu.offsetHeight<bounds.height?y:above>=0?above:bounds.height-menu.offsetHeight-5)+'px';
  }
  function restore(){
    if(!input.isConnected||!input.contains(range.commonAncestorContainer)||draft!==twActiveWorkDraft(id,tid)||!allowed())return false;
    if(cell)input.contentEditable='plaintext-only';
    input.focus({preventScroll:true});
    const selection=getSelection();
    selection.removeAllRanges();selection.addRange(range);
    return true;
  }
  function close(){
    menu.remove();
    document.removeEventListener('pointerdown',outside,true);
    stage.removeEventListener('wheel',wheel,true);
  }
  function outside(e){if(!menu.contains(e.target))close();}
  function wheel(e){if(!menu.contains(e.target)){close();restore();}}
  function insert(item,mode='link'){
    close();
    if(!restore())return;
    let link;
    if(cell){
      const holder=document.createElement('template');
      holder.innerHTML=tbCellToken(item);link=holder.content.firstChild;
    }else{
      link=document.createElement('a');link.href=tbRefHref(item,inStep?'link':mode);link.textContent=item.title;
    }
    range.deleteContents();range.insertNode(link);
    if(!cell)tbRenderRef(v,link,items);
    const tail=document.createTextNode('\u00a0');
    link.after(tail);
    getSelection().collapse(tail,1);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function block(kind){
    close();
    if(!restore())return;
    const markup={
      heading:'<div><span style="font-size:22px;font-weight:700">Nagłówek</span></div>',
      list:'<ul><li><br></li></ul>',
      rule:'<hr>'
    };
    const holder=document.createElement('template');
    holder.innerHTML=markup[kind];
    const node=holder.content.firstChild;
    range.deleteContents();range.insertNode(node);
    const target=node.querySelector('span,li,th');
    const next=document.createTextNode('\u200b');
    node.after(next);
    if(target)getSelection().selectAllChildren(target);
    else getSelection().collapse(next,1);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function upload(photo){
    const picker=document.createElement('input');picker.type='file';
    if(photo)picker.accept='image/png,image/jpeg,image/webp,image/gif,image/avif';
    close();restore();
    picker.onchange=async()=>{
      const file=picker.files[0];
      if(!file)return;
      if(file.size>2000000)return toast('Maksymalny rozmiar pliku to 2 MB.','warn');
      try{
        const data=await fileAsData(file);
        if(!restore())return;
        const work=tbNoteWork(draft.data,key);
        const attachment={id:crypto.randomUUID(),nazwa:file.name,dane:data,inlineNote:true,kto:MY_NAME,kiedy:TODAY};
        twRememberWorkEdit(id,draft);
        (work.pliki||=[]).push(attachment);
        insert({kind:'file',id:attachment.id,title:file.name},tbPicture(attachment)?'preview':'mini');
      }catch{toast('Nie udało się dodać pliku.','warn');}
    };
    picker.click();
  }
  function date(){
    search.hidden=true;list.replaceChildren();
    const day=document.createElement('input');day.type='date';day.ariaLabel='Termin';
    day.onchange=()=>{if(day.value)insert({kind:'date',id:day.value,title:day.value});};
    list.append(day);position();day.focus();
    try{day.showPicker?.();}catch{}
  }
  function render(){
    const normalize=text=>text.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
    const q=normalize(search.value.trim());
    visible=entries.filter(item=>normalize(item.title+' '+(item.group||'')).includes(q));
    active=0;list.replaceChildren();
    for(const [index,item] of visible.entries()){
      const button=document.createElement('button');
      button.type='button';button.tabIndex=-1;button.setAttribute('role','option');
      button.innerHTML=tbIcon(item.icon)+`<span>${escHtml(item.title)}</span><small>${escHtml(item.group||'')}</small>`;
      if(item.kind==='person'&&button.firstElementChild)button.firstElementChild.outerHTML=`<span class="tb-cell-face">${memberAvatarContent(item.id,memberInitials(item.id))}</span>`;
      button.onpointermove=()=>select(index);
      button.onmousedown=e=>e.preventDefault();
      button.onclick=()=>choose(item);
      list.append(button);
    }
    if(!visible.length)list.innerHTML=nested?'<small>Brak wyników</small>':'<small>Brak wyników · Enter wstawi wpisany tekst</small>';
    list.scrollTop=0;select(0);position();
  }
  function select(index){
    list.children[active]?.removeAttribute('aria-selected');
    active=index;
    list.children[active]?.setAttribute('aria-selected','true');
  }
  function choose(item){
    if(item.run)item.run();
    else insert(item,item.kind==='doc'&&trigger==='/'?'mini':'link');
  }
  function group(label,kinds){
    nested=true;
    entries=items.filter(item=>kinds.includes(item.kind));
    search.placeholder=label;search.value='';render();search.focus();
  }
  function start(){
    nested=false;
    const statuses=()=>{nested=true;entries=tbCellStatuses;search.value='';search.placeholder='Wybierz status';render();search.focus();};
    entries=trigger==='@'?(cell?[...items,...tbCellStatuses,{title:'Termin',icon:'deadline',run:date}]:items):[
      ...(cell?[['Status','checklist',statuses]]:[]),
      ['Osoba','person',()=>group('Szukaj osoby',['person'])],
      ['Termin','deadline',date],
      ['Zasób','resources',()=>group('Zasoby i potrzeby',['resource','material'])],
      ['Dokument','document',()=>group('Szukaj dokumentu',['doc'])],
      ['Zadanie','task',()=>group('Szukaj zadania',['task'])],
      ['Odnośnik do notatki','note',()=>{
        nested=true;entries=items.filter(item=>item.localKey&&item.icon==='note');search.placeholder='Szukaj notatki';search.value='';render();search.focus();
      }],
      ['Odnośnik do elementu','connect',()=>group('Szukaj elementu',['element'])],
      ...(!cell?[['Odnośnik do tabeli','table',()=>{
        nested=true;entries=items.filter(item=>item.sheetKey);search.placeholder='Szukaj tabeli';search.value='';render();search.focus();
      }]]:[]),
      ['Zdjęcie','picture',()=>upload(true)],['Plik','clip',()=>upload(false)],
      ...(cell||inStep?[]:[['Checklista','checklist',()=>{close();if(restore())tbStepList(input,v);}],['Nagłówek','heading',()=>block('heading')],['Lista','listRows',()=>block('list')],
      ['Separator','minus',()=>block('rule')]])
    ].map(([title,icon,run])=>({title,icon,run}));
    search.placeholder=trigger==='@'?'Szukaj w projekcie':'Wstaw do treści';
    search.hidden=false;search.value='';render();search.focus({preventScroll:true});
  }
  menu.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'||e.key==='Tab'){
      e.preventDefault();
      if(e.key==='Escape'&&(nested||search.hidden))start();
      else{close();restore();}
      return;
    }
    if(!nested&&!search.value&&e.target===search&&(e.key===trigger||e.key===' ')){
      e.preventDefault();close();
      if(restore())document.execCommand('insertText',false,trigger+(e.key===' '?' ':''));
      return;
    }
    if(e.target!==search||e.isComposing)return;
    if(e.key==='Backspace'&&!search.value){
      e.preventDefault();
      if(!nested){close();restore();}
      else start();
    }
    if(e.key==='Enter'){
      e.preventDefault();
      if(visible[active])choose(visible[active]);
      else if(!nested){
        close();
        if(restore())document.execCommand('insertText',false,trigger+search.value);
      }
    }
    if(['ArrowDown','ArrowUp'].includes(e.key)&&visible.length){
      e.preventDefault();select((active+visible.length+(e.key==='ArrowDown'?1:-1))%visible.length);
      const el=list.children[active];
      if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop;
      else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight;
    }
  };
  search.oninput=render;
  document.addEventListener('pointerdown',outside,true);
  stage.addEventListener('wheel',wheel,true);
  start();
}
function tbStepAt(node){
  return (node?.nodeType===1?node:node?.parentElement)?.closest('li[data-tb-step]');
}
function tbStepList(input,v){
  const selection=getSelection();
  if(!selection.rangeCount||!input.contains(selection.anchorNode))return;
  const current=tbStepAt(selection.anchorNode);
  if(current){
    for(const li of current.parentElement.children)delete li.dataset.tbStep;
    document.execCommand('insertUnorderedList');
  }else{
    if(!document.queryCommandState('insertUnorderedList'))document.execCommand('insertUnorderedList');
    const start=selection.anchorNode;
    const ul=(start?.nodeType===1?start:start?.parentElement)?.closest('ul');
    const range=selection.getRangeAt(0);
    for(const li of input.querySelectorAll('ul>li')){
      if(li.parentElement!==ul&&!range.intersectsNode(li))continue;
      li.dataset.tbStep||='open';
      for(const link of li.querySelectorAll('a[data-tb-ref]')){
        if(link.dataset.tbRef==='link')continue;
        const items=tbProjectRefs(v),ref=tbReadRef(v,link,items);
        if(!ref)continue;
        link.href=tbRefHref(ref.item,'link',ref.due);
        tbRenderRef(v,link,items);
      }
    }
  }
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
function tbStepEnter(e,input){
  const selection=getSelection(),li=tbStepAt(selection.anchorNode);
  if(!li||!input.contains(li)||!selection.isCollapsed||!selection.rangeCount)return;
  e.preventDefault();e.stopPropagation();
  const list=li.parentElement;
  let next;
  if(!li.textContent.replaceAll('\u200b','').trim()&&!li.querySelector('a,img')){
    next=document.createElement('div');next.append(document.createElement('br'));
    const tail=list.cloneNode(false);
    while(li.nextSibling)tail.append(li.nextSibling);
    li.remove();list.after(next);
    if(tail.children.length)next.after(tail);
    if(!list.children.length)list.remove();
  }else{
    const rest=selection.getRangeAt(0).cloneRange();
    rest.setEnd(li,li.childNodes.length);
    next=document.createElement('li');next.dataset.tbStep='open';
    next.append(rest.extractContents());
    if(!next.textContent&&!next.querySelector('br'))next.append(document.createElement('br'));
    if(!li.textContent&&!li.querySelector('br'))li.append(document.createElement('br'));
    li.after(next);
  }
  selection.collapse(next,0);
  input.dispatchEvent(new Event('input',{bubbles:true}));
}
function tbStepHit(e){
  const li=tbStepAt(e.target);
  if(!li||!li.closest('.tb-copy'))return;
  const r=li.getBoundingClientRect();
  return e.clientX-r.left<=32*r.width/li.offsetWidth?li:null;
}
function tbToggleInline(v,li){
  const unit=li.closest('[data-work-unit]'),key=unit.dataset.workUnit;
  if(v.suppress||v.present||v.tool!=='select'||v.source||!tbOwn(v,key))return;
  const input=li.closest('.tb-copy');
  const next=li.dataset.tbStep==='done'?'open':'done';
  if(input.isContentEditable){
    li.dataset.tbStep=next;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  const index=[...input.querySelectorAll('li[data-tb-step]')].indexOf(li);
  // Keep the board mounted so toggling a step preserves hover, focus and reference cards.
  const after=input.getAttribute('data-after');
  if(!tbFinish(v))return;
  const {idea,t:task}=twFindTask(v.id,v.tid);
  if(!twCanLiveWork(idea,task)||!tbOwn(v,key))return;
  const row=key==='materials'?task.workTileMetadata?.materials:twWorkRow(task,key);
  const rich=row?.richNote;
  const part=after===null?rich:rich?.parts?.find(p=>p.ref===after);
  if(!part?.html)return;
  const template=document.createElement('template');
  template.innerHTML=part.html;
  const step=template.content.querySelectorAll('li[data-tb-step]')[index];
  if(!step)return;
  const entry=tbSnapshot(v,true);
  step.dataset.tbStep=next;
  part.html=template.innerHTML;
  row.edited={by:MY_NAME,actorId:twWorkActorId(MY_NAME),at:new Date().toISOString()};
  tbRemember(v,entry);
  taskActivity(task,next==='done'?'Ukończono krok w notatce':'Ponownie otwarto krok w notatce');
  queuePersistence();

  // Finishing an edit in another tile can replace the original DOM nodes.
  const current=li.isConnected?unit:twWorkUnits(v.grid).find(u=>u.dataset.workUnit===key);
  const copy=li.isConnected?input:[...(current?.querySelectorAll('.tb-copy')||[])].find(el=>el.getAttribute('data-after')===after);
  const target=li.isConnected?li:copy?.querySelectorAll('li[data-tb-step]')[index];
  if(!target)return twRefresh(v.id);
  target.dataset.tbStep=next;
  const footer=target.closest('.tw-work-tile')?.querySelector('.tw-work-created');
  if(footer)tbRefreshWorkTimes(footer,task,row);
}
function tbBindReferences(v,grid){
  grid.addEventListener('pointerdown',e=>{
    if(e.button||v.present||v.tool!=='select'||v.source||!tbStepHit(e))return;
    e.preventDefault();e.stopPropagation();
  },true);
  grid.addEventListener('click',e=>{
    const li=tbStepHit(e);
    if(li){
      e.preventDefault();e.stopImmediatePropagation();
      return tbToggleInline(v,li);
    }
    const link=e.target.closest('.tb-copy a:not([data-tb-ref])');
    if(!link)return;
    e.preventDefault();e.stopImmediatePropagation();
    const href=safeUserUrl(link.getAttribute('href'));
    if(href)tbMenu(link,[['Otwórz odnośnik',()=>{if(tbFinish(v))window.open(href,'_blank','noopener,noreferrer');},'expand']]);
  },true);
  const links=grid.querySelectorAll('.tb-copy a[href^="#tb-ref/"]');
  if(links.length){
    const items=tbProjectRefs(v);
    for(const link of links)tbRenderRef(v,link,items);
  }
  grid.addEventListener('click',e=>{
    const ref=e.target.closest('[data-tb-ref]');
    if(!ref)return;
    e.preventDefault();e.stopPropagation();
    if(v.suppress)return;
    const target=tbReadRef(v,ref,tbProjectRefs(v))?.item;
    if((target?.sheetKey||target?.localKey)&&ref.dataset.tbRef==='link')return tbGoToSheet(v,target.sheetKey||target.localKey);
    tbRefMenu(v,ref);
  },true);
  const stage=grid.closest('.tb-stage');
  const plus=document.createElement('button');
  plus.type='button';plus.className='tb-paragraph-add';plus.hidden=true;
  plus.ariaLabel='Wstaw do treści';plus.title='Wstaw do treści (/)';plus.innerHTML=tbIcon('plus');
  stage.append(plus);
  plus.onmousedown=e=>e.preventDefault();
  stage.addEventListener('pointermove',e=>{
    if(plus.contains(e.target))return;
    const tile=e.target.closest('[data-work-unit]');
    const input=e.target.closest('.tb-note-text')||[...(tile?.querySelectorAll('.tb-note-text')||[])].find(el=>{
      const rect=el.getBoundingClientRect();return e.clientY>=rect.top&&e.clientY<=rect.bottom;
    });
    if(!input||v.dragging||v.present){plus.hidden=true;return;}
    const r=input.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
    if(e.clientX<r.left-24||e.clientX>r.left+32||e.clientY<r.top||e.clientY>r.bottom){plus.hidden=true;return;}
    const pos=document.caretPositionFromPoint?.(r.left+3,e.clientY);
    let range=document.caretRangeFromPoint?.(r.left+3,e.clientY);
    if(pos){range=document.createRange();range.setStart(pos.offsetNode,pos.offset);range.collapse(true);}
    if(!range||!input.contains(range.startContainer)){
      range=document.createRange();range.selectNodeContents(input);range.collapse(false);
    }
    const rect=range.getBoundingClientRect();
    plus.style.left=Math.max(0,r.left-bounds.left-22)+'px';
    plus.style.top=(rect.height?rect.top+rect.height/2:e.clientY)-bounds.top-11+'px';
    plus.hidden=false;
    plus.onclick=()=>{
      plus.hidden=true;
      const selection=getSelection();
      if(selection.rangeCount&&input.contains(selection.anchorNode)){
        const active=selection.getRangeAt(0);
        const line=active.getBoundingClientRect();
        if(Math.abs(line.top-rect.top)<8)range=active.cloneRange();
      }
      tbInsertMenu(v,input,range,'/');
    };
  });
  stage.addEventListener('pointerleave',()=>plus.hidden=true);
}

function tbContentMenu(v,key,button){
  const {id,tid}=v,{idea}=twFindTask(id,tid);
  const tile=button.closest('[data-work-card]');
  const input=tile.tbActiveNote||tile.querySelector('.tb-note-text');
  const insert=(kind,text,url)=>{
    if(!input.isConnected||!tbOwn(v,key))return;
    const el=document.createElement(kind==='steps'?'ul':kind);
    if(kind==='steps')el.innerHTML='<li data-tb-step="open"><br></li>';
    else if(kind==='a'){el.href=url;el.textContent=text;}
    else if(kind==='ul')el.innerHTML='<li><br></li>';
    else if(kind!=='hr'){
      if(kind==='div'&&text){el.className='mdh';el.textContent=text;}
      else el.append(document.createElement('br'));
    }
    if(!input.textContent&&!input.querySelector('table,hr,li[data-tb-step]'))input.replaceChildren();
    input.append(el);
    let focus=el.querySelector('th,li')||el;
    if(kind==='hr'||kind==='a'){
      focus=document.createElement('div');focus.append(document.createElement('br'));input.append(focus);
    }
    input.focus();
    const range=document.createRange();range.selectNodeContents(focus);
    if(!focus.textContent)range.collapse(true);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    input.dispatchEvent(new Event('input',{bubbles:true}));
    focus.scrollIntoView({block:'nearest'});
  };
  const upload=accept=>{
    const picker=button.closest('[data-work-card]').querySelector('input[type=file]');
    picker.accept=accept;picker.click();
  };
  const menu=document.createElement('dialog');
  tbMenu(button,[
    ['Tekst',()=>insert('div'),'note'],
    ['Nagłówek',()=>insert('div','Nagłówek'),'edit'],
    ['Lista',()=>insert('ul'),'listRows'],
    ['Checklista',()=>insert('steps'),'checklist'],
    ['Separator',()=>insert('hr'),'minus'],
    ['Plik z komputera',()=>upload(''),'clip'],
    ['Dokument z Collabohub',()=>{
      if(!idea.docs?.length)return toast('W tym pomyśle nie ma jeszcze dokumentów.','warn');
      tbMenu(button,idea.docs.map(doc=>[doc.title,()=>twWorkDraftMaterial(id,tid,key,'doc',String(doc.did)),'document']),true);
    },'document'],
    ['Zdjęcie lub obraz',()=>upload('image/png,image/jpeg,image/webp,image/gif,image/avif'),'clip'],
    ['Link',()=>twDialog('Dodaj link','<label>Adres<input required type="url" name="url" placeholder="https://"></label><label>Tekst linku<input name="label"></label>','Dodaj',({url,label})=>{
      const href=safeUserUrl(url);
      if(!/^https?:\/\//i.test(href))throw Error('Podaj adres HTTP lub HTTPS.');
      setTimeout(()=>insert('a',label.trim()||href,href),0);
    }),'connect']
  ],false,menu);
  menu.classList.add('tb-content-menu');
  const r=button.getBoundingClientRect();
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.left))+'px';
  menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,r.bottom+5))+'px';
}

// Only references and formatted paragraphs live in the flow. Files stay in pliki.
function tbNoteParts(work,loose=[]){
  const legacy=work.noteText!==undefined;
  const rich=legacy?work.metadata?.materials?.richNote:work.richNote;
  const refs=new Map();
  for(const id of [...(work.materialDocs||[]),...loose.filter(id=>!work.hiddenDocs?.includes(String(id)))])
    refs.set('doc:'+id,{id,kind:'doc'});
  for(const file of work.pliki||[]){
    if(!file.inlineNote&&!file.descriptionAttachment&&!tbPicture(file)&&file.id!=null)refs.set('file:'+file.id,{id:file.id,kind:'file',file});
  }
  const parts=[];
  for(const part of rich?.parts||[]){
    const item=refs.get(part.ref);
    if(item||part.source||part.html||part.ref.startsWith('text:'))parts.push({...part,item});
    refs.delete(part.ref);
  }
  for(const [ref,item] of refs)parts.push({ref,item});
  return parts;
}
function tbDocumentPreview(doc,file){
  if(doc){
    const sections=doc.sections||[];
    const content=sections.length?sections.map(section=>docSectionHtmlWithTitle({...section})).join(''):sanitizeRichHtml(doc.html||'');
    // Keep references inside a preview inert. The whole surface opens its menu.
    const page=document.createElement('template');
    page.innerHTML=content;
    for(const a of page.content.querySelectorAll('a'))a.replaceWith(...a.childNodes);
    return page.innerHTML||'<p>Pusty dokument</p>';
  }
  if(/^data:application\/pdf;base64,[a-z0-9+/=]+$/i.test(file?.dane||'')){
    return `<iframe title="Podgląd PDF" loading="lazy" src="${escAttr(file.dane)}#page=1&amp;toolbar=0&amp;view=FitH"></iframe>`;
  }
  if(/^data:text\/(plain|markdown|csv);base64,/i.test(file?.dane||'')){
    try{
      const bytes=Uint8Array.from(atob(file.dane.split(',')[1]),ch=>ch.charCodeAt(0));
      return '<pre>'+escHtml(new TextDecoder().decode(bytes))+'</pre>';
    }catch{}
  }
  return '<p>Podgląd niedostępny. Pobierz plik z menu dokumentu.</p>';
}
function tbNoteBlocks(idea,task,work,loose=[],args='',canvas=twCanvasState(idea.id,task.id)){
  return tbNoteParts(work,loose).map(part=>{
    const {item,ref,link,source=''}=part;
    let card='';
    if(item){
      const {kind,id,file}=item;
      const doc=kind==='doc'&&idea.docs?.find(d=>String(d.did)===String(id));
      const title=file?.nazwa||file?.name||doc?.title||'Dokument niedostępny';
      const action=file?`twDownloadWorkFile(${twArgs(idea.id,task.id,'',id)})`:doc?`openDoc(${twArgs(idea.id,id)})`:'';
      const ext=title.match(/\.([a-z0-9]{1,8})$/i)?.[1]?.toUpperCase()||'Plik';
      const size=file?.dane?Math.ceil((file.dane.length-file.dane.indexOf(',')-1)*.75/1024):0;
      const info=file?ext+(size?' · '+(size>=1024?(size/1024).toLocaleString('pl-PL',{maximumFractionDigits:1})+' MB':size+' KB'):''):'Dokument Collabohub';
      const mode=part.mode||(link?'link':'mini');
      const due=/^\d{4}-\d{2}-\d{2}$/.test(part.due||'')?part.due:'';
      const date=due?new Date(due+'T12:00:00').toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'}):'';
      const trigger=canvas?'data-tb="docMenu" aria-haspopup="dialog"':action?`onclick="${action}"`:'';
      card=`<div class="tb-document${mode==='link'?' compact':''}" data-ref="${escAttr(ref)}" data-mode="${escAttr(mode)}" data-due="${due}" ${canvas?'data-tb="docMenu"':''}>
        <button type="button" class="tb-doc-open" ${trigger} title="${canvas?'Opcje dokumentu':file?'Pobierz plik':'Otwórz dokument'}">
          ${mode==='link'?'':tbIcon('document')}<span>${escHtml(title)}${mode==='link'?'':`<small>${escHtml(info)}</small>`}
          ${date?`<time datetime="${due}">Termin · ${escHtml(date)}</time>`:''}</span>
        </button>
        ${mode==='preview'?`<div class="tb-doc-preview" tabindex="0" aria-label="Podgląd dokumentu">${tbDocumentPreview(doc,file)}</div>`:''}
      </div>`;
    }
    if(!item&&!source&&!part.html)return '';
    const attr=`data-after="${escAttr(ref)}"`;
    const body=source.trim()||part.html?tbNoteHTML(source,part):'';
    const text=args?`<div class="tb-copy tb-note-text tb-after" ${attr} contenteditable="true" role="textbox" aria-multiline="true" aria-label="Tekst po dokumencie" oninput="tbWriteNote(this,event,${args})">${body}</div>`:
      `<div class="tb-copy tb-after" ${attr}>${body}</div>`;
    return `<section class="tb-doc-block">${card}${text}</section>`;
  }).join('');
}
function tbNoteWork(data,key){
  return key==='materials'?data:twWorkRow(data,key);
}
function tbStoreParts(work,parts){
  const row=work.noteText!==undefined?(work.metadata.materials||={}):work;
  (row.richNote||={}).parts=parts.map(({item,...part})=>part);
}
function tbFocusAfter(v,ref){
  const input=[...v.grid.querySelectorAll('[data-work-card] .tb-after')].find(el=>el.dataset.after===ref);
  if(!input)return;
  input.focus({preventScroll:true});
  const selection=getSelection();
  selection.selectAllChildren(input);selection.collapseToStart();
  input.scrollIntoView({block:'nearest'});
}
function tbGoAfter(v,key,ref){
  if(!tbOwn(v,key))return;
  if(twActiveWorkDraft(v.id,v.tid)?.single!==key||v.directEdit)tbEdit(v,key);
  tbFocusAfter(v,ref);
}
function tbDocMenu(v,key,button){
  const {id,tid}=v,{idea}=twFindTask(id,tid);
  const card=button.closest('.tb-document'),ref=card.dataset.ref;
  const editable=tbOwn(v,key);
  const {mode,due}=card.dataset;
  const file=ref.startsWith('file:'),docId=ref.slice(ref.indexOf(':')+1);
  const doc=!file&&idea.docs?.find(d=>String(d.did)===docId);
  const anchor=card.querySelector('.tb-doc-open');
  const used=new Set([...button.closest('[data-work-unit]').querySelectorAll('.tb-document')].map(el=>el.dataset.ref));
  const choices=(idea.docs||[]).filter(doc=>!used.has('doc:'+doc.did));
  function change(mode,replacement){
    if(!tbOwn(v,key))return;
    if(twActiveWorkDraft(id,tid)?.single!==key||v.directEdit)tbEdit(v,key);
    const draft=twWorkDraftContext(id,tid)?.draft;
    if(draft?.single!==key)return;
    const work=tbNoteWork(draft.data,key);
    const parts=tbNoteParts(work,tbLooseRefs(v,key));
    const part=parts.find(p=>p.ref===ref);
    if(!part?.item)return;
    const {kind,id:old}=part.item;
    twRememberWorkEdit(id,draft);
    if(mode==='remove'||mode==='replace'){
      if(kind==='file')work.pliki=work.pliki.filter(f=>String(f.id)!==String(old));
      else{
        work.materialDocs=(work.materialDocs||[]).filter(d=>String(d)!==String(old));
        if(key==='materials')work.hiddenDocs=[...new Set([...work.hiddenDocs,String(old)])];
      }
      // Keep the following paragraph in place even if its attachment goes away.
      part.ref=replacement?'doc:'+replacement.did:'text:'+crypto.randomUUID();
      if(replacement)(work.materialDocs||=[]).push(replacement.did);
      delete part.due;
    }else if(mode==='date')part.due=replacement||'';
    else{part.mode=mode;delete part.link;}
    tbStoreParts(work,parts);
    twRefresh(id);
    tbFocusAfter(v,part.ref);
  }
  const menu=document.createElement('dialog');
  tbMenu(anchor,[
    editable&&['Mini kafel',()=>change('mini'),'document',mode==='mini'],
    editable&&['Sam link',()=>change('link'),'connect',mode==='link'],
    editable&&['Z podglądem',()=>change('preview'),'expand',mode==='preview'],
    file&&['Pobierz plik',()=>twDownloadWorkFile(id,tid,'',docId),'download'],
    doc&&['Otwórz dokument',()=>{if(tbFinish(v))openDoc(id,doc.did);},'expand'],
    editable&&!file&&choices.length&&['Zmień dokument',()=>tbMenu(anchor,choices.map(doc=>[doc.title,()=>change('replace',doc),'document']),true),'edit'],
    editable&&['Odłącz od notatki',()=>change('remove'),'close'],
    !file&&!doc&&!editable&&['Dokument niedostępny',()=>{},'document']
  ],false,menu);
  if(!editable)return;
  menu.classList.add('tb-doc-options');
  const label=document.createElement('label');
  label.innerHTML=`Termin ukończenia<input type="date" aria-label="Termin ukończenia dokumentu" value="${escAttr(due)}">`;
  menu.insertBefore(label,menu.children[3]);
  const date=label.querySelector('input');
  date.onchange=()=>{
    if(!date.validity.valid)return;
    menu.close();change('date',date.value);
  };
  if(due){
    const clear=document.createElement('button');
    clear.type='button';clear.title='Usuń termin';clear.ariaLabel=clear.title;clear.innerHTML=tbIcon('close');
    clear.onclick=e=>{e.preventDefault();menu.close();change('date','');};
    label.append(clear);
  }
  const rect=card.getBoundingClientRect();
  const left=rect.right+10+menu.offsetWidth<innerWidth?rect.right+10:rect.left-menu.offsetWidth-10;
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,left<8?rect.left:left))+'px';
  menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,rect.top))+'px';
}
function tbLooseRefs(v,key){
  if(key!=='materials')return [];
  return [...v.grid.querySelectorAll('[data-work-card] .tb-document[data-ref^="doc:"]')].map(el=>el.dataset.ref.slice(4));
}
function tbInsertedDoc(id,tid,key,work,ref){
  const v=twCanvasState(id,tid);
  if(!v||twActiveWorkDraft(id,tid)?.single!==key||!(key==='materials'||work.type==='note'))return false;
  const parts=tbNoteParts(work,tbLooseRefs(v,key));
  const added=parts.find(p=>p.ref===ref);
  if(!added)return false;
  const active=v.grid.querySelector('[data-work-card]')?.tbActiveNote;
  // A new document follows the paragraph used to open the insert menu.
  if(active&&parts.at(-1)===added){
    const index=parts.findIndex(p=>p.ref===active.dataset.after);
    parts.pop();parts.splice(index+1,0,added);
  }
  tbStoreParts(work,parts);
  twRefresh(id);
  tbFocusAfter(v,ref);
  return true;
}
function tbNote(value,rich){
  const source=String(value||'');
  const links=[...new Set(source.match(/https?:\/\/[^\s<>()"']+/g)||[])];
  return `<div class="tb-copy">${tbNoteHTML(source,rich)}</div>`+links.map(url=>{
    try{
      const link=new URL(url);
      return '<div class="tb-note-link">'+twPhaseItem(link.host,decodeURI(link.pathname).slice(1)||link.host,`href="${escAttr(link.href)}" target="_blank" rel="noopener noreferrer"`,'a','file')+'</div>';
    }catch{return '';}
  }).join('');
}
const tbFonts=['DM Sans','Arial','Georgia','Verdana','Times New Roman','Courier New'];
function tbTextToolbar(){
  const button=(cmd,label,icon)=>`<button type="button" data-command="${cmd}" ${twHint(label)}>${icon}</button>`;
  const lineIcon=align=>{
    const x=align==='left'?3:align==='right'?9:6;
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M3 5h18M${x} 10h12M3 15h18M${x} 20h12"/></svg>`;
  };
  return `<div class="tb-format-row"><div class="tb-formats" role="group" aria-label="Formatowanie treści notatki">
    <select aria-label="Krój pisma" data-font>${tbFonts.map(f=>`<option>${f}</option>`).join('')}</select>
    <div class="tb-size">${button('smaller','Zmniejsz tekst','−')}<input type="number" aria-label="Rozmiar tekstu" min="10" max="36" value="16">${button('larger','Powiększ tekst','+')}</div>
    <label class="tb-ink" title="Kolor tekstu">A<input type="color" aria-label="Kolor tekstu" value="#252335"></label>
    <div class="tb-highlight">
      <button type="button" data-mark ${twHint('Zakreśl zaznaczony tekst')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 12 17 2l5 5-10 10-5-5Zm1 1-4 4 3 3 4-4M3 19l-2 2h5"/></svg>
      </button>
      <button type="button" data-highlight title="Kolor zakreślacza" aria-label="Kolor zakreślacza" aria-expanded="false" value="#ffe78a"></button>
    </div>
    <button type="button" data-unmark ${twHint('Usuń zakreślenie')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 14 12-12 7 7-11 11H9l-6-6Zm5-5 7 7m-5 4h12"/></svg></button>
    ${button('bold','Pogrubienie' ,'<b>B</b>')}${button('italic','Kursywa','<i>I</i>')}${button('underline','Podkreślenie','<u>U</u>')}${button('strikeThrough','Przekreślenie','<s>S</s>')}
    <span></span>${['left','center','right'].map((side,i)=>button(side,['Do lewej','Wyśrodkuj','Do prawej'][i],lineIcon(side))).join('')}
    <span></span>${button('insertUnorderedList','Lista punktowana','• ☰')}${button('insertOrderedList','Lista numerowana','1 ☰')}${button('stepList','Checklista',tbIcon('checklist'))}
    <select aria-label="Interlinia" title="Interlinia" data-spacing>${[1,1.25,1.5,1.75,2].map(n=>`<option value="${n}" ${n===1.5?'selected':''}>↕ ${n.toLocaleString('pl')}</option>`).join('')}</select>
    <span data-paper-divider></span>
    <label class="tb-paper" title="Tło notatki"><input type="color" data-paper="fill" aria-label="Tło notatki" value="#faf7f2"></label>
    <button type="button" data-outline aria-expanded="false" ${twHint('Obramowanie i rogi')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke-width="2"/><path d="M8 8h8v8H8z" stroke-dasharray="2 2"/></svg>
    </button>
  </div>
  <div class="tb-outline" role="group" aria-label="Wygląd notatki" hidden>
    <label>Obramowanie<input type="color" data-paper="stroke" value="#be820a"></label>
    ${tbEdgeChoices('line','Rodzaj linii',[
      ['solid','Ciągła',''],['dash','Przerywana','8 5'],['dot','Kropkowana','0 6'],['mixed','Kreska i kropka','7 5 0 5']
    ])}
    ${tbEdgeRanges([['width','Grubość',0,10],['dash','Kreska',2,36],['gap','Odstęp',1,28]])}
    ${tbEdgeChoices('shape','Kształt krawędzi',[
      ['flat','Prosta'],['sine','Miękka fala'],['scallop','Łuki na zewnątrz'],['inset','Łuki do środka'],['zig','Zygzak']
    ])}
    ${tbEdgeRanges([['wave','Wysokość fal',0,10],['period','Długość fal',24,100],['radius','Rogi',0,64]])}
    <button type="button" data-paper-reset>Przywróć domyślny wygląd</button>
  </div></div>`;
}
// Legacy titles become part of the editable text on first write.
function tbOldHeading(name){
  return name&&name!==twWorkModuleTypes.note[0]?`<div><span style="font-size:25px;font-weight:700">${escHtml(name)}</span></div>`:'';
}
function tbNoteEditor(args,row){
  return `<div class="tb-copy tb-note-text" role="textbox" aria-multiline="true" contenteditable="true" spellcheck="true"
      aria-label="Treść notatki" aria-placeholder="Zacznij pisać…" oninput="tbWriteNote(this,event,${args})">${tbOldHeading(row.name)}${tbNoteHTML(row.text||'',row.richNote)}</div>`;
}
function tbAttachTools(args,note=false){
  if(note)return `<input class="tb-attach" hidden type="file" onchange="twWorkDraftFile(this,${args})">`;
  return `<div class="tb-attach">${tbButton('attach','Dodaj plik lub dokument','clip')}<input hidden type="file" onchange="twWorkDraftFile(this,${args})"></div>`;
}

// The same controls work for a new checklist and an already saved one.
function tbChecks(idea,task,key,rows){
  const args=twArgs(idea.id,task.id,key);
  const pending=twLoad(idea.id,'check-entry:'+task.id+':'+key,'');
  const input=(row,placeholder)=>`<input class="tb-line" value="${escAttr(row?row.title:pending)}" maxlength="160" placeholder="${placeholder}"
    aria-label="${placeholder}" ${row?'':`name="newPoint" oninput="tbStepPending(this,${args})"`} onkeydown="tbStepKey(event,this,${args})"
    onchange="tbStepCommit(this,${args})" onpaste="tbStepPaste(event,this,${args})">`;
  return `<div class="tb-steps">
    ${rows.map(r=>`<div class="tb-step" data-work-point="${escAttr(r.id)}">
      <button type="button" class="tb-step-handle" aria-label="Przesuń krok" title="Przeciągnij lub użyj strzałek" onpointerdown="tbStepDrag(event,this,${args})" onkeydown="tbStepKey(event,this,${args})">${tbIcon('grip')}</button>
      <input type="checkbox" ${r.done?'checked':''} aria-label="${escAttr(r.title||'Wykonano')}" onchange="tbStepAction(this,${args},'toggle',this.checked)">
      ${input(r,'Treść kroku')}
      <button type="button" class="tb-assignee${r.person?' assigned':''}" title="${escAttr(r.person||'Przypisz osobę')}" aria-label="Przypisz osobę" onclick="tbStepAssign(this,${args})">${r.person?escHtml(memberInitials(r.person)):tbIcon('person')}</button>
      <button type="button" class="tb-step-remove" aria-label="Usuń krok" onclick="tbStepAction(this,${args},'remove')">${tbIcon('close')}</button>
    </div>`).join('')}
    <div class="tb-step-add"><button type="button" aria-label="Dodaj krok" onclick="const field=this.nextElementSibling;if(field.value.trim())tbStepAction(field,${args},'add',[field.value.trim()]);else field.focus()">${tbIcon('plus')}</button>${input(null,'Dodaj krok…')}</div>
  </div>`;
}
function tbStepPending(el,id,tid,key){
  const ctx=tbStepContext(el,id,tid,key);
  if(ctx)twStore(id,'check-entry:'+tid+':'+key,el.value);
}
function tbStepContext(el,id,tid,key){
  const {idea,t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  if(!twCanLiveWork(idea,t)||!twOwnTile(t,key,draft?.data)||draft?.single&&draft.single!==key)return;
  const data=draft?.data||t;
  const rows=key==='checklist'?data.checklist:twWorkRow(data,key)?.rows;
  if(!rows)return;
  const point=el.closest('[data-work-point]')?.dataset.workPoint;
  const index=rows.findIndex(r=>String(r.id)===point);
  if(point!=null&&index<0)return;
  return {idea,t,draft,rows,index,v:twCanvasState(id,tid)};
}
function tbStepAction(el,id,tid,key,action,value){
  const ctx=tbStepContext(el,id,tid,key);
  if(!ctx)return;
  const {idea,t,draft,rows,index,v}=ctx,step=rows[index];
  if(!step&&action!=='add')return;
  const before=v&&!draft?tbSnapshot(v,true):null;
  if(draft)twRememberWorkEdit(id,draft);
  let focus;
  if(action==='add'){
    if(index<0)twStore(id,'check-entry:'+tid+':'+key,'');
    const items=value.map(title=>({id:crypto.randomUUID(),title:title.slice(0,160),done:false}));
    const at=index<0?rows.length:index+1;
    rows.splice(at,0,...items);focus=index<0?'new':items.at(-1).id;
  }else if(action==='remove'){
    rows.splice(index,1);focus=rows[Math.max(0,index-1)]?.id??'new';
  }else if(action==='move'){
    rows.splice(index,1);rows.splice(value,0,step);focus=step.id;
    if(v?.layout[key])v.layout[key].doneLast=false;
  }else if(action==='toggle')step.done=value;
  else if(action==='assign')step.person=value;
  else if(action==='rename')step.title=value;
  const meta=twWorkRow(draft?.data||t,key)||((draft?draft.data.metadata:(t.workTileMetadata||={}))[key]||={});
  meta.edited=tbEditor();
  if(before)tbRemember(v,before);
  if(!draft){taskActivity(t,'Zmieniono checklistę');queuePersistence();}
  if(action==='rename'||action==='toggle'&&!v){
    const footer=el.closest('.tw-work-tile')?.querySelector('.tw-work-created');
    if(footer)tbRefreshWorkTimes(footer,t,meta);
    const progress=el.closest('.tw-work-tile')?.querySelector('progress');
    if(progress)progress.value=rows.filter(r=>r.done).length;
    return;
  }
  twRefresh(id);
  const area=twWorkAreaElement(id);
  const tile=[...(area?.querySelectorAll('[data-work-unit]')||[])].find(n=>n.dataset.workUnit===key);
  const field=focus==='new'?tile?.querySelector('[name=newPoint]'):[...(tile?.querySelectorAll('[data-work-point]')||[])].find(n=>n.dataset.workPoint===String(focus))?.querySelector('.tb-line');
  field?.focus({preventScroll:true});field?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function tbStepCommit(el,id,tid,key){
  if(!el.isConnected||el.name==='newPoint')return;
  const title=el.value.trim();
  if(!title){el.value=el.defaultValue;return;}
  if(title===el.defaultValue)return;
  tbStepAction(el,id,tid,key,'rename',title);
  el.defaultValue=el.value=title;
}
function tbStepAssign(el,id,tid,key){
  const ctx=tbStepContext(el,id,tid,key);
  if(!ctx)return;
  tbMenu(el,['',...participantsOf(ctx.idea)].map(name=>[name||'Bez przypisania',()=>tbStepAction(el,id,tid,key,'assign',name)]),true);
}
function tbStepKey(e,el,id,tid,key){
  if(e.isComposing)return;
  const ctx=tbStepContext(el,id,tid,key);
  if(!ctx)return;
  const {index,rows}=ctx;
  if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    const delta=e.key==='ArrowUp'?-1:1;
    if((e.altKey||el.tagName==='BUTTON')&&index>=0){
      const to=index+delta;
      if(rows[to])tbStepAction(el,id,tid,key,'move',to);
    }else{
      const fields=[...el.closest('.tb-steps').querySelectorAll('.tb-line')];
      fields[fields.indexOf(el)+delta]?.focus();
    }
    return;
  }
  if(el.tagName!=='INPUT')return;
  if(e.key==='Escape'){
    e.stopPropagation();e.preventDefault();
    if(el.name==='newPoint'){el.value='';tbStepPending(el,id,tid,key);}
    else el.value=el.defaultValue;
    el.blur();return;
  }
  if(e.key==='Backspace'&&!el.value){
    e.preventDefault();e.stopPropagation();
    if(index>=0)tbStepAction(el,id,tid,key,'remove');
    else [...el.closest('.tb-steps').querySelectorAll('.tb-step .tb-line')].at(-1)?.focus();
    return;
  }
  if(e.key!=='Enter')return;
  e.preventDefault();e.stopPropagation();
  if(index<0){
    if(el.value.trim())tbStepAction(el,id,tid,key,'add',[el.value.trim()]);
  }else{
    tbStepCommit(el,id,tid,key);
    el.closest('.tb-steps').querySelector('[name=newPoint]').focus();
  }
}
function tbStepPaste(e,el,id,tid,key){
  const lines=e.clipboardData.getData('text/plain').split(/\r?\n/).map(s=>s.trim().replace(/^(?:[-*•]|\d+[.)])\s+/,'')).filter(Boolean);
  if(lines.length<2)return;
  e.preventDefault();e.stopPropagation();
  if(el.name!=='newPoint'){el.value=lines.shift().slice(0,160);tbStepCommit(el,id,tid,key);}
  tbStepAction(el,id,tid,key,'add',lines);
}
function tbStepDrag(e,el,id,tid,key){
  if(e.button!==0||!e.isPrimary||!tbStepContext(el,id,tid,key))return;
  e.stopPropagation();e.preventDefault();
  const row=el.closest('.tb-step'),siblings=[...row.parentElement.querySelectorAll('.tb-step')].filter(n=>n!==row);
  if(!siblings.length)return;
  el.setPointerCapture(e.pointerId);
  let position=null;
  const clear=()=>siblings.forEach(n=>n.classList.remove('before','after'));
  el.onpointermove=event=>{
    if(Math.abs(event.clientY-e.clientY)<4&&position===null)return;
    row.classList.add('sorting');clear();
    position=siblings.filter(n=>{const r=n.getBoundingClientRect();return event.clientY>r.top+r.height/2;}).length;
    (siblings[position]||siblings.at(-1)).classList.add(siblings[position]?'before':'after');
  };
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=event=>{
    clear();row.classList.remove('sorting');
    el.onpointerup=el.onpointermove=el.onpointercancel=el.onlostpointercapture=null;
    if(position===null||event.type!=='pointerup')return;
    const ctx=tbStepContext(el,id,tid,key);
    if(!ctx)return;
    const remaining=ctx.rows.filter((_,i)=>i!==ctx.index);
    const target=siblings[position]?.dataset.workPoint;
    const to=target?remaining.findIndex(r=>String(r.id)===target):remaining.length;
    if(to>=0&&to!==ctx.index)tbStepAction(el,id,tid,key,'move',to);
  };
}

function tbNeedField(idea,row,args){
  const block=row.type==='block',ref=row.resources?.[0];
  const booking=row.pendingBooking?catalogResources.find(r=>r.id===row.pendingBooking.catalogId)?.name:tbBooking(idea,row)?.resourceName;
  const need=row.pendingNeed||twWorkNeeds(idea).get(String(block?row.needId:ref?.id))||idea.sharedResources?.find(r=>String(r.id)===ref?.id);
  return `<button type="button" class="tw-link" data-tb="need">${tbIcon('connect')} ${escHtml(booking|| (need?twNeedLabel(need):block?'Powiąż potrzebę':'Wybierz potrzebę'))}</button>${row.pendingBooking?'<small>Po zapisie wyślemy prośbę o rezerwację.</small>':''}`;
}

function tbMenu(anchor,items,search=false,menu=document.createElement('dialog')){
  const scroll=menu.scrollTop;
  const focused=[...menu.children].indexOf(document.activeElement);
  menu.replaceChildren();
  menu.className=menu.dataset.reference?'tb-popup tb-reference-options':'tb-popup';
  const rect=anchor.getBoundingClientRect?.()||{left:anchor.clientX,bottom:anchor.clientY};
  if(search){
    const input=document.createElement('input');
    input.type='search';input.placeholder='Szukaj…';
    input.oninput=()=>menu.querySelectorAll('button').forEach(btn=>btn.hidden=!btn.textContent.toLowerCase().includes(input.value.toLowerCase()));
    menu.append(input);
  }
  for(const entry of items.filter(Boolean)){
    const [label,action,icon,selected,toggle]=entry,btn=document.createElement('button');
    if(toggle?.on!==undefined){
      btn.setAttribute('role','switch');
      btn.setAttribute('aria-checked',String(toggle.on));
      btn.disabled=!!toggle.reason;
      if(toggle.reason)btn.title=toggle.reason;
    }
    if(selected)btn.setAttribute('aria-current','true');
    btn.type='button';
    if(icon)btn.innerHTML=icon.startsWith('edge:')?tbEdgeSample(icon.slice(5)):tbIcon(icon);
    btn.append(document.createTextNode(label));
    btn.onclick=()=>{
      if(toggle?.keepOpen)return toggle.keepOpen(menu,btn,action);
      menu.close();action();
    };
    menu.append(btn);
  }
  if(menu.open){
    menu.children[focused]?.focus({preventScroll:true});
    menu.scrollTop=scroll;
    return;
  }
  menu.onkeydown=e=>e.stopPropagation();
  menu.onpointerdown=e=>{
    if(e.target!==menu)return;
    const r=menu.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();
  };
  menu.onclose=()=>menu.remove();document.body.append(menu);menu.showModal();
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-12,rect.left))+'px';
  menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-12,rect.bottom+5))+'px';
}
function tbChooseNeed(v,button,key){
  const {id,tid}=v,{idea}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  const row=twWorkRow(draft.data,key),block=row.type==='block';
  const choose=value=>{
    twWorkDraftField(id,tid,key,block?'needId':'resources',value);
    twRefresh(id);
  };
  tbMenu(button,[!block&&['Wybierz z katalogu i zarezerwuj',()=>tbCatalog(v,button,key),'resources'],['Zgłoś nową potrzebę',()=>twQuickNeed(id,tid,key),'plus'],block&&['Bez powiązania',()=>choose('')],
    ...[...twWorkNeeds(idea)].map(([k,r])=>[twNeedLabel(r)+' · '+(idea.materialResources?.includes(r)?resourceWorkspaceNeedStatus(idea,r).label:'Zgłoszona'),()=>choose(block?k:'material:'+k),'resources']),
    ...(!block?(idea.sharedResources||[]).map(r=>[twNeedLabel(r)+' · Zapewniony',()=>choose('resource:'+r.id),'resources']):[])],true);
}

// Only the chosen text becomes an input. Leave the card, its controls and the pointer target mounted.
function tbTaskCards(idea,task,layout,types,titles,items){
  for(const target of idea.tasks||[]){
    if(!layout.taskCards?.includes(target.id))continue;
    const key='shared:task:'+target.id,name=twTitle(target);
    types.set(key,'task');titles.set(key,name);
    const status=taskWorkspaceStatus(target);
    const label=target===task?'Bieżące zadanie':'Zadanie';
    const link=target===task?'':twTaskAnchor(idea,target,'Otwórz zadanie');
    items.set(key,`<section class="tw-work-tile" data-work-kind="task" data-tone="violet">
      <header class="tw-work-tile-head"><h5>${tbIcon('task')}${escHtml(name)}</h5></header>
      <small>${label} · ${escHtml(status.label)}</small>
      ${twDateMarkup(twTaskDeadline(target,status))}${link}${twWorkCreatedMarkup(target,target)}</section>`);
  }
}
function tbAddTask(v,anchor){
  const {idea,t}=twFindTask(v.id,v.tid);
  const choices=(idea.tasks||[]).filter(task=>!t.workLayout?.taskCards?.includes(task.id));
  if(!choices.length)return toast('Wszystkie zadania projektu są już na planszy.','ok');
  tbMenu(anchor,choices.map(task=>[(task===t?'Bieżące · ':'')+twTitle(task),()=>{
    tbChange(v,(owner,layout)=>{
      const ids=layout.taskCards||=[];
      const center=tbCenter(v);
      const occupied=[...v.placed.values()];
      while(occupied.some(b=>center.x-175<b.x+b.w&&center.x+475>b.x&&center.y<b.y+b.h+24&&center.y+175>b.y))center.y+=48;
      for(const item of [owner,task]){
        if(ids.includes(item.id))continue;
        ids.push(item.id);
        (layout.cardOwners||={})['shared:task:'+item.id]=v.actor;
        const k='shared:task:'+item.id;
        v.layout[k]={x:center.x+(item===owner?-175:175),y:center.y,w:300};
      }
      v.tool='connect';v.hidden=false;v.source=layout.cardOwners?.['shared:task:'+owner.id]===v.actor?'shared:task:'+owner.id:'';v.fitTasks=true;
    },'Dodano zadanie do planszy');
  },'task']),true);
}
function tbChooseSource(v,key){
  if(!tbOwn(v,key))return;
  if(v.source&&v.source!==key)return tbLink(v,v.source,key,null,true);
  v.source=v.source===key?'':key;
  for(const n of twWorkUnits(v.grid))n.classList.toggle('tb-source',n.dataset.workUnit===v.source);
  const hint=v.grid.closest('.tb-frame').querySelector('.tb-instruction');
  hint.textContent=v.source?'Wskaż cel strzałki · Esc anuluje':v.tool==='connect'?'Wskaż początek strzałki':'';
}
function tbDropTarget(nodes,source,e){
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-work-unit]');
  if(hit&&hit!==source&&nodes.includes(hit))return hit;
  let best=17,target;
  for(const n of nodes){
    if(n===source)continue;
    const r=n.getBoundingClientRect();
    const distance=Math.hypot(Math.max(0,r.left-e.clientX,e.clientX-r.right),Math.max(0,r.top-e.clientY,e.clientY-r.bottom));
    if(distance<best){best=distance;target=n;}
  }
  return target;
}

function tbLink(v,a,b,anchor,direct=false){
  if(!tbOwn(v,a)||!tbOwn(v,b)||a===b||!v.titles.has(a)||!v.titles.has(b))return;
  const edge=v.edges.find(([x,y])=>x===a&&y===b||x===b&&y===a);
  const connect=kind=>{
    if(tbFlowCycle(v.edges.filter(e=>e!==edge),a,b,kind))return toast('Ta zależność tworzy zamknięty cykl. Wybierz inny kierunek.','warn');
    tbChange(v,(t,layout)=>{
    const keep=([x,y])=>!(x===a&&y===b||x===b&&y===a);
    layout.pairs=(layout.pairs||[]).filter(keep);
    layout.connections=(layout.connections||[]).filter(keep);
    if(kind)layout.connections.push([a,b,kind]);
    },'Zmieniono powiązania');
  };
  if(direct){
    v.hidden=false;v.source='';v.tool='select';v.selected=[b];
    if(edge){twRefresh(v.id);return toast('Te elementy są już połączone. Kliknij linię, aby ją zmienić.','ok');}
    connect('next');return;
  }
  tbMenu(anchor,[...Object.entries(tbRelations).map(([k,title])=>[title,()=>connect(k),'edge:'+k,k===edge?.[2]]),edge&&edge[2]!=='related'&&['Odwróć kierunek',()=>{[a,b]=[b,a];connect(edge[2]);},'edge:reverse'],edge&&['Usuń połączenie',()=>connect(''),'close']]);
}
function tbComments(v,key){
  const {idea,t}=twFindTask(v.id,v.tid);
  const allowed=tbOwn(v,key);
  const comments=t.workLayout?.comments?.[key]||[];
  twDialog('Komentarze',comments.map(c=>`<div>${thProfile(c)}<p>${escHtml(c.text)}</p></div>`).join('')+
    (allowed?'<textarea name="text" maxlength="1200" placeholder="Napisz komentarz…" required></textarea>':''),allowed?'Dodaj komentarz':'Zamknij',({text})=>{
      if(!allowed||!tbOwn(v,key)||!text?.trim()||!taskWorkspaceCanEdit(idea)||t.ukonczone)return;
      const all=(t.workLayout||={}).comments||={};
      (all[key]||=[]).push({text:text.trim(),by:MY_NAME,actorId:twWorkActorId(MY_NAME),at:new Date().toISOString()});
      twWorkChanged(idea,t,null,'Dodano komentarz do elementu');
    });
}
function tbLayoutChange(v,fn){
  const entry=tbSnapshot(v);fn();tbRemember(v,entry);tbStore(v);twRefresh(v.id);
}
function tbCompletionOptions(v,key,keepOpen){
  const step=v.flow.get(key);
  if(!step||key.startsWith('shared:'))return [];
  const option=(field,label,on,reason='')=>[label,()=>{
    if(reason||!tbOwn(v,key))return;
    tbChange(v,(t,layout)=>{
      (layout[field]||={})[key]=!on;
      if(field==='trackCompletion'&&on&&layout.completed)delete layout.completed[key];
      const target=twWorkRow(t,key)||((t.workTileMetadata||={})[key]||={});
      target.edited=tbEditor();
    },(on?'Wyłączono':'Włączono')+' „'+label+'” dla „'+step.title+'”');
  },null,false,{on,reason,keepOpen}];
  return [
    step.optional&&option('trackCompletion','Wymaga ukończenia',step.tracked,
      step.required?'Najpierw wyłącz „Wymagany do zakończenia zadania”.':''),
    option('requiredForTask','Wymagany do zakończenia zadania',step.required,
      step.type==='block'?'Aktywna blokada zawsze uniemożliwia zakończenie zadania.':
      !step.tracked?'Najpierw włącz „Wymaga ukończenia”.':'')
  ];
}
function tbTileMenu(v,key,button,menu){
  const {id,tid}=v,{t}=twFindTask(id,tid),row=twWorkRow(t,key);
  const box=v.layout[key]||={w:tbWidth(row?.type)};
  if(!tbOwn(v,key))return menu?.close();
  // The board replaces its DOM on save. Keep the dialog and bind it to the new tile.
  const keepOpen=(dialog,control,change)=>{
    change();
    const tile=twWorkUnits(v.grid).find(node=>node.dataset.workUnit===key);
    const anchor=tile?.querySelector('[data-tb="more"]');
    if(!anchor?.isConnected)return dialog.close();
    tbTileMenu(v,key,anchor,dialog);
  };
  const setting=(label,action,icon)=>[label,action,icon,false,{keepOpen}];
  const colors=['Domyślny','Lawenda','Wanilia','Błękit','Róż','Szałwia','Turkus','Brzoskwinia'];
  const edit=!key.startsWith('shared:');
  const checks=key==='checklist'||row?.type==='checklist';
  tbMenu(button,[
    row?.boardImage&&tbPicture(row.pliki?.[0])&&['Powiększ zdjęcie',()=>tbImagePreview(row.pliki[0]),'expand'],
    row?.boardImage&&tbPicture(row.pliki?.[0])&&tbCaptionOption(v,key,row,row.pliki[0]),
    row?.boardImage&&tbPicture(row.pliki?.[0])&&['Pobierz zdjęcie',()=>twDownloadWorkFile(id,tid,'',row.pliki[0].id),'download'],
    row?.boardImage&&['Dodaj tekst',()=>tbEdit(v,key),'note'],
    edit&&row?.type==='poll'&&['Opcje sondażu',()=>tpMenu(button,id,tid,row.id),'poll'],
    edit&&row?.type!=='poll'&&['Edytuj',()=>tbEdit(v,key),'edit'],
    v.flow.get(key)?.done&&v.flow.get(key)?.manual&&['Otwórz ponownie',()=>tbFinishStep(v,key),'undo'],
    ...tbCompletionOptions(v,key,keepOpen),
    ['Komentarze',()=>tbComments(v,key),'chat'],
    edit&&v.titles.size>1&&['Połącz z…',()=>tbMenu(button,[...v.titles].filter(([k])=>k!==key&&tbOwn(v,k)).map(([k,title])=>[title,()=>tbLink(v,key,k,button)]),true),'connect'],
    checks&&setting(box.progress?'Ukryj postęp':'Pokaż postęp',()=>tbLayoutChange(v,()=>box.progress=!box.progress)),
    checks&&setting(box.doneLast?'Przywróć kolejność':'Ukończone na dole',()=>tbLayoutChange(v,()=>box.doneLast=!box.doneLast)),
    setting(box.locked?'Odblokuj pozycję':'Zablokuj pozycję',()=>tbLayoutChange(v,()=>box.locked=!box.locked),'pin'),
    setting('Dopasuj do treści',()=>tbLayoutChange(v,()=>delete box.h),'resize'),
    ['Kolor kafelka',null,null,false,{keepOpen:(dialog,control)=>tbMenu(control,colors.map((name,i)=>[
      name,()=>keepOpen(dialog,control,()=>tbLayoutChange(v,()=>box.color=i)),null,(box.color||0)===i
    ]))}],
    edit&&row&&!['checklist','poll'].includes(row.type)&&['Duplikuj',()=>tbChange(v,task=>{
      const copy=structuredClone(row);copy.id=crypto.randomUUID();copy.name=(row.name||twWorkModuleTypes[row.type][0])+' (kopia)';
      Object.assign(copy,{createdAt:new Date().toISOString(),createdBy:MY_NAME,createdSubject:currentUserSubject(),createdById:twWorkActorId(MY_NAME)});
      for(const field of ['edited','answers','review','resolved','resolution','votes','voteTimes','voteStarted','taskIds','closed','teamNeed','reservationId'])delete copy[field];
      for(const step of copy.rows||[]){step.id=crypto.randomUUID();step.done=false;}
      for(const f of copy.pliki||[])f.id=crypto.randomUUID();
      if(tbNumberedNote(copy))copy.noteNumber=tbNextNote(task);
      task.workElements.push(copy);
      v.layout['module:'+copy.id]={x:(box.x||0)+36,y:(box.y||0)+46,w:box.w};
    }),'plus'],
    v.editable&&key.startsWith('shared:task:')&&['Usuń z planszy',()=>tbDelete(v,[key]),'close'],
    edit&&['Usuń element',()=>tbDelete(v,[key]),'close']
  ],false,menu);
}
function tbRemoveTile(v,key){
  if(!key.startsWith('module:')||!tbOwn(v,key)||v.present||v.dragging)return;
  const draft=twActiveWorkDraft(v.id,v.tid);
  if(draft?.single===key){
    const task=twFindTask(v.id,v.tid).t;
    // Before the first save there is no persisted tile to remove.
    if(!twWorkRow(task,key))return tbFinish(v,true);
    if(twWorkRow(task,key).type==='poll'&&!tbFinish(v,true))return;
  }
  tbDelete(v,[key]);
}
function tbDelete(v,selection){
  const keys=new Set(selection.filter(key=>key!=='description'&&tbOwn(v,key)&&(
    v.layout[key]?.section||v.titles.has(key)&&(!key.startsWith('shared:')||key.startsWith('shared:task:'))
  )));
  if(!keys.size)return;
  const clear=()=>{
    for(const key of keys)delete v.layout[key];
    v.selected=[];v.source='';v.focus='';
  };
  if([...keys].every(key=>v.layout[key]?.section))return tbLayoutChange(v,clear);
  // One snapshot covers the tiles, their links and the original board positions.
  tbChange(v,(task,layout)=>{
    if(task.workElements)task.workElements=task.workElements.filter(row=>!keys.has('module:'+row.id));
    if(layout.taskCards)layout.taskCards=layout.taskCards.filter(id=>!keys.has('shared:task:'+id));
    if(layout.order)layout.order=layout.order.filter(key=>!keys.has(key));
    for(const field of ['pairs','connections']){
      if(layout[field])layout[field]=layout[field].filter(([a,b])=>!keys.has(a)&&!keys.has(b));
    }
    for(const key of keys){
      if(!key.startsWith('module:')&&!key.startsWith('shared:')&&!v.layout[key]?.section)
        (task.workHiddenTiles||=[]).push(key);
      for(const field of ['trackCompletion','requiredForTask','completed','imageSlots','typography','cardOwners','comments','sharedBoxes']){
        if(layout[field])delete layout[field][key];
      }
    }
    clear();
    toast('Usunięto z planszy: '+keys.size+'. Możesz cofnąć zmianę.','ok');
  },keys.size===1?'Usunięto kafelek z planszy':'Usunięto kafelki z planszy');
}
function tbOptions(v,button){
  const {id,tid}=v,{t}=twFindTask(id,tid),template=twLoad(id,'board-template',null);
  const units=twWorkUnits(v.grid);
  tbMenu(button,[
    !v.focus&&v.editable&&['Ułóż według kolejności',()=>tbArrangeFlow(v),'next'],
    ['Tryb prezentacji',()=>{v.present=true;twRefresh(id);},'show'],
    v.editable&&!v.focus&&['Dodaj sekcję',()=>twDialog('Sekcja','<input name="name" required maxlength="70" placeholder="Nazwa sekcji">','Dodaj',({name})=>tbLayoutChange(v,()=>{
      v.layout['section:'+crypto.randomUUID()]={...tbCenter(v),w:440,owner:v.actor,section:name.trim()||'Sekcja'};
    })),'plus'],
    v.selected.length>1&&['Grupuj zaznaczone',()=>tbLayoutChange(v,()=>{
      const group=crypto.randomUUID();for(const k of v.selected)v.layout[k].group=group;
    }),'arrange'],
    v.selected.some(k=>v.layout[k]?.group)&&['Rozgrupuj',()=>tbLayoutChange(v,()=>v.selected.forEach(k=>delete v.layout[k].group))],
    !v.focus&&['Zapisz szablon układu',()=>{
      const data=units.map(u=>({type:u.dataset.workType,box:v.layout[u.dataset.workUnit]}));
      if(twStore(id,'board-template',data))toast('Zapisano układ dla tego projektu.','ok');
    }],
    !v.focus&&template&&['Zastosuj szablon',()=>tbLayoutChange(v,()=>{
      const slots=structuredClone(template);
      for(const u of units){
        if(!tbOwn(v,u.dataset.workUnit))continue;
        const i=slots.findIndex(s=>s.type===u.dataset.workType);
        if(i>=0)v.layout[u.dataset.workUnit]=slots.splice(i,1)[0].box;
      }
    })],
    v.editable&&['Udostępnij układ zespołowi',()=>tbChange(v,(task,l)=>l.sharedBoxes={...l.sharedBoxes,...structuredClone(Object.fromEntries(Object.entries(v.layout).filter(([k])=>tbOwn(v,k))))},'Udostępniono układ planszy')],
    t.workLayout?.sharedBoxes&&['Wczytaj układ zespołu',()=>tbLayoutChange(v,()=>v.layout=tbOwnedLayout(v,t.workLayout.sharedBoxes))],
    ['Kopiuj link do zadania',()=>copyWorkspaceTaskLink(id,tid),'connect']
  ]);
}
function tbPendingReviews(idea,t){
  if(t.ukonczone||!taskWorkspaceCanEdit(idea)||!canAccessTw(idea))return [];
  return [...(t.workElements||[]).filter(r=>r.type==='result'),t.legacyResult]
    .filter(r=>r?.review?.state==='pending'&&r.review.subject!==currentUserSubject());
}
function tbToolbar(v,action,button,key){
  const {id,tid}=v,{idea,t}=twFindTask(id,tid);
  if(action==='docMenu')return tbDocMenu(v,key,button);
  if(action==='crop'&&tbOwn(v,key)&&tbFinish(v))return tbCropPhoto(v,key);
  if(action==='previewImage'||action==='imageMenu')return tbPhotoAction(v,key,button,action);
  if(key&&!tbOwn(v,key)&&!['comments','links','focus','requirements'].includes(action))return;
  if(action==='noteCaption'){
    tbEdit(v,key);
    const input=twWorkUnits(v.grid).find(u=>u.dataset.workUnit===key)?.querySelector('.tb-note-heading input');
    input?.focus({preventScroll:true});input?.select();return;
  }
  if(action==='removeTile')return tbRemoveTile(v,key);
  if(action==='sheetCaption'){
    tbEdit(v,key);
    const input=tbSheetHost(id,key)?.closest('.tw-work-tile').querySelector('.tb-sheet-heading input');
    input?.focus({preventScroll:true});input?.select();return;
  }
  if(action==='content'){
    if(!button.closest('[data-work-card]'))tbEdit(v,key);
    const add=v.grid.querySelector('[data-work-card] [data-tb=content]');
    if(add&&add.closest('[data-work-unit]').dataset.workUnit===key)tbContentMenu(v,key,add);
    return;
  }
  if(action==='undo')return tbUndo(v);
  if(action==='close')return twCanvas(id,tid,'close');
  if(action==='attach')return tbMenu(button,[['Plik lub zdjęcie',()=>button.nextElementSibling.click(),'clip'],
    ...(idea.docs||[]).map(doc=>[doc.title,()=>twWorkDraftMaterial(id,tid,key,'doc',String(doc.did)),'document'])],true);
  if(action==='need')return tbChooseNeed(v,button,key);
  if(['minus','zoom','fit','reset'].includes(action))return tbZoom(v,action);
  if(!tbFinish(v))return;
  if(action==='polls')return tbRespondPoll(v,button);
  if(action==='reviews')return tbMenu(button,tbPendingReviews(idea,t).map(row=>[row.name||'Rezultat',()=>tbMenu(button,[
    ['Akceptuj',()=>twRespond(id,tid,row.id??null,'accepted'),'check'],
    ['Zgłoś zastrzeżenia',()=>twRespond(id,tid,row.id??null,'changes'),'edit']
  ]),'result']));
  if(action==='requirements'||action==='flow')return tbFlowMenu(v,button,key);
  if(action==='finishStep')return tbFinishStep(v,key);
  if(action==='task')return tbAddTask(v,button);
  if(action==='focus')return twCanvas(id,tid,'focus',key);
  if(action==='more')return tbTileMenu(v,key,button);
  if(action==='options')return tbOptions(v,button);
  if(action==='comments')return tbComments(v,key);
  if(action==='lock')return tbLayoutChange(v,()=>v.layout[key].locked=false);
  if(action==='links')return tbMenu(button,v.edges.filter(([a,b])=>a===key||b===key).map(([a,b,kind])=>{
    const other=a===key?b:a;
    return [tbRelations[kind]+' · '+v.titles.get(other),()=>twCanvas(id,tid,'focus',other),'connect'];
  }));
  if(action==='chat')return twOpenChat(id,tid);
  if(action==='history'){
    delete taskWorkspaceState(id).canvas;taskWorkspaceState(id).historyTask='';return twToggleHistory(id,tid);
  }
  if(['note','table','clip','competency','resources'].includes(action)){
    twCreateModule(id,tid,action==='clip'?'note':action);
    if(action==='competency'||action==='resources'){
      const d=twActiveWorkDraft(id,tid);
      if(d&&action==='competency')tbPickSkill(v.grid.querySelector('[data-work-card] .tf-stage button'),id,tid,d.single);
      if(d&&action==='resources')tbChooseNeed(v,v.grid.querySelector('[data-work-card] [data-tb=need]'),d.single);
    }
    if(action==='clip')v.grid.querySelector('[data-work-card] input[type=file]')?.click();
    return;
  }
  if(action==='arrange')return tbLayoutChange(v,()=>{
    for(const [k,box] of Object.entries(v.layout))if(tbOwn(v,k)&&!box.locked&&!box.section){delete box.x;delete box.y;}
    v.x=88;v.y=44;v.z=1;
  });
  if(action==='show'){v.present=!v.present;v.tool='select';v.selected=[];}
  if(action==='eye')v.hidden=!v.hidden;
  if(action==='panel')v.panel=!v.panel;
  if(['select','connect','pan'].includes(action)){
    v.tool=v.tool===action?'select':action;v.source='';
    if(v.tool==='connect')v.hidden=false;
  }
  tbStore(v);twRefresh(id);
}
// Keep the stored note portable. Only supported text and formatting leave the editor.
function tbNoteMarkdown(root){
  function children(parent){
    let text='',block=false;
    for(const node of parent.childNodes){
      const tag=node.nodeName;
      const next=['DIV','P','UL','OL','LI','BLOCKQUOTE','HR','TABLE'].includes(tag)||node.classList?.contains('mdh');
      if(node.previousSibling&&(block||next))text+='\n';
      block=next;
      if(node.nodeType===Node.TEXT_NODE){text+=node.data.replace(/\u00a0/g,' ');continue;}
      if(tag==='BR'){if(node.nextSibling)text+='\n';continue;}
      if(tag==='HR'){text+='---';continue;}
      if(tag==='TABLE'){
        const rows=Array.from(node.rows,row=>'|'+Array.from(row.cells,cell=>children(cell).replaceAll('|','&#124;').replaceAll('\n',' ')).join('|')+'|');
        if(rows.length)rows.splice(1,0,'|'+'---|'.repeat(node.rows[0].cells.length));
        text+=rows.join('\n');continue;
      }
      let part=children(node);
      if(!part)continue;
      if(tag==='LI')part=(parent.tagName==='OL'?(Array.from(parent.children).indexOf(node)+1)+'. ':'- ')+part;
      else if(tag==='A'&&!node.getAttribute('href')?.startsWith('#tb-ref/'))part='['+part+']('+node.getAttribute('href')+')';
      else if(tag==='BLOCKQUOTE')part='> '+part;
      else if(node.classList?.contains('mdh'))part='# '+part;
      else{
        const marks={B:'**',STRONG:'**',I:'*',EM:'*',U:'__',S:'~~',STRIKE:'~~',CODE:'\x60'};
        const mark=marks[tag];
        if(mark)part=mark+part+mark;
        if(tag==='SPAN'){
          if(node.style.fontStyle==='italic')part='*'+part+'*';
          if(node.style.fontWeight==='bold'||Number(node.style.fontWeight)>=600)part='**'+part+'**';
          if(node.style.textDecorationLine.includes('underline'))part='__'+part+'__';
        }
      }
      text+=part;
    }
    return text;
  }
  return children(root);
}
function tbWriteNote(input,event,...args){
  if(event.isComposing)return;
  // Recognise a completed Markdown shortcut without rebuilding the rest of the selection.
  const selection=window.getSelection(),node=selection.anchorNode;
  if(event.inputType==='insertText'&&selection.isCollapsed&&node?.nodeType===Node.TEXT_NODE&&input.contains(node)){
    const end=selection.anchorOffset;
    const match=node.data.slice(0,end).match(/(?<!\*)(\*\*|__|\*|~~|\x60)([^\n*_~\x60]+)\1$/);
    if(match){
      const tag={'**':'b','*':'i','__':'u','~~':'s','\x60':'code'}[match[1]];
      const mark=document.createElement(tag);
      mark.textContent=match[2];
      const tail=node.splitText(end);
      node.deleteData(end-match[0].length,match[0].length);
      tail.before(mark);selection.collapse(tail,0);
    }
  }
  // Only persist the reference, never a copy of the project preview or its controls.
  const source=input.querySelector('[data-tb-ref]')?input.cloneNode(true):input;
  for(const ref of source.querySelectorAll('a[data-tb-ref]'))ref.textContent=ref.dataset.refLabel;
  const value=tbNoteMarkdown(source);
  const limit=input.hasAttribute('data-after')?1600:1710;
  if(value.length>limit){
    input.innerHTML=input.tbPrevious;
    selection.selectAllChildren(input);selection.collapseToEnd();
    return toast(`Notatka może mieć do ${limit} znaków razem z formatowaniem.`,'warn');
  }
  input.tbPrevious=input.innerHTML;
  if(!input.hasAttribute('data-after'))twWorkDraftField(...args,'text',value);
  const [id,tid,key]=args,draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||draft.single!==key)return;
  const row=key==='materials'?(draft.data.metadata.materials||={}):twWorkRow(draft.data,key);
  const html=sanitizeRichHtml(source.innerHTML.replaceAll('<span class="mdh">','<span style="font-size:20px;font-weight:700">')
    .replaceAll('<strike>','<s>').replaceAll('</strike>','</s>'));
  if(input.hasAttribute('data-after')){
    const work=tbNoteWork(draft.data,key),v=twCanvasState(id,tid);
    const parts=tbNoteParts(work,tbLooseRefs(v,key));
    const part=parts.find(p=>p.ref===input.dataset.after);
    if(!part)return;
    twRememberWorkEdit(id,draft,key+':after:'+part.ref);
    part.source=value;
    part.html=value.trim()||input.querySelector('hr,table,li[data-tb-step]')?html:'';
    tbStoreParts(work,parts);
    return;
  }
  if(row.richNote?.html!==html||row.richNote?.source!==value){
    if(row.richNote?.source===value)twRememberWorkEdit(id,draft,key+':format');
    if(key==='materials')delete draft.data.names.materials;
    else if(row.type==='note')row.name=twWorkModuleTypes.note[0];
    row.richNote={...row.richNote,source:value,html};
    tbSchedule(id,draft);
  }
}

function tbPaperWave(shape,phase){
  if(shape==='flat')return 0;
  if(shape==='zig')return 1-4*Math.abs(phase-Math.round(phase));
  if(shape==='scallop'||shape==='inset'){
    const arc=Math.sqrt(.04+Math.sin(Math.PI*phase)**2)-.2;
    return (shape==='scallop'?1:-1)*arc*1.2;
  }
  return Math.cos(2*Math.PI*phase);
}
function tbEdgeChoices(prop,label,choices){
  return `<div class="tb-edge-choices" role="group" aria-label="${label}">${choices.map(([value,name,dashes])=>{
    const d=prop==='line'?'M3 10H37':Array.from({length:41},(_,i)=>
      (i?'L':'M')+(2+i*.9)+' '+(10-5*tbPaperWave(value,i/20)).toFixed(2)).join('');
    return `<button type="button" data-paper="${prop}" value="${value}" title="${name}" aria-label="${name}">
      <svg viewBox="0 0 40 20" aria-hidden="true"><path d="${d}" stroke-dasharray="${dashes||'none'}"/></svg>
    </button>`;
  }).join('')}</div>`;
}
function tbEdgeRanges(ranges){
  return ranges.map(([prop,label,min,max])=>`<label>${label}<input type="range" min="${min}" max="${max}" data-paper="${prop}"><output></output></label>`).join('');
}
// One continuous phase along the rounded perimeter, including all four arcs.
function tbPaperPath(w,h,r,shape,wave,period){
  const x=w-2*r,y=h-2*r,arc=Math.PI*r/2,total=2*(x+y)+4*arc;
  if(!wave||shape==='flat'){
    const turn=r?`a${r} ${r} 0 0 1 `:'l';
    return `M${r} 0h${x}${turn}${r} ${r}v${y}${turn}${-r} ${r}h${-x}${turn}${-r} ${-r}v${-y}${turn}${r} ${-r}Z`;
  }
  const cycles=Math.max(2,2*Math.round(total/(2*period)));
  const corners=[[w-r,r],[w-r,h-r],[r,h-r],[r,r]];
  const points=[];
  let distance=0;
  for(let i=0;i<4;i++){
    const [cx,cy]=corners[i],length=i%2?y:x,angle=(i-1)*Math.PI/2;
    const steps=Math.ceil(length/2),turns=Math.max(8,Math.ceil(arc/2));
    for(let j=0;j<steps+turns;j++){
      const along=j<steps?length*j/steps:length;
      const t=j<steps?0:(j-steps)/turns;
      const a=angle+t*Math.PI/2;
      const phase=(distance+along+arc*t-x/2)*cycles/total;
      const radius=r+wave*tbPaperWave(shape,phase);
      const px=cx+Math.cos(a)*radius+Math.sin(angle)*(length-along);
      const py=cy+Math.sin(a)*radius-Math.cos(angle)*(length-along);
      points.push(px.toFixed(2)+' '+py.toFixed(2));
    }
    distance+=length+arc;
  }
  return 'M'+points.join('L')+'Z';
}
function tbPaperStroke(path,paper){
  const {line='solid',width=1,dash=10,gap=6}=paper;
  path.style.strokeWidth=String(width);
  path.style.strokeLinecap='round';
  if(!width||line==='solid'){
    path.style.strokeDasharray='none';
    return;
  }
  // Round caps add one stroke width to each mark. Fit full repeats to the loop.
  const space=gap+width;
  const pattern=line==='dot'?[0,space]:line==='mixed'?[dash,space,0,space]:[dash,space];
  const step=pattern.reduce((sum,n)=>sum+n,0);
  const length=Number(path.dataset.length||=path.getTotalLength());
  const scale=length/(step*Math.max(1,Math.round(length/step)));
  path.style.strokeDasharray=pattern.map(n=>n*scale).join(' ');
}
function tbPaintPaper(unit,paper){
  const tile=unit.querySelector('.tw-work-tile');
  if(!tile||unit.classList.contains('tb-photo-unit'))return;
  let svg=tile.querySelector(':scope > .tb-paper-shape');
  if(!paper){
    if(svg){svg.remove();tile.classList.remove('tb-styled');tile.style.removeProperty('border-radius');}
    return;
  }
  if(!svg){
    tile.insertAdjacentHTML('afterbegin','<svg class="tb-paper-shape" aria-hidden="true"><path/></svg>');
    svg=tile.firstElementChild;
    tile.classList.add('tb-styled');
  }
  const w=tile.offsetWidth,h=tile.offsetHeight;
  if(!w||!h)return;
  const shape=paper.shape||(paper.wave?'sine':'flat');
  const wave=shape==='flat'?0:paper.wave||0;
  const r=Math.min(w/2,h/2,Math.max(paper.radius??15,wave?wave+4:0));
  tile.style.borderRadius=r+'px';
  const path=svg.firstElementChild;
  const signature=[w,h,r,shape,wave,paper.period].join(',');
  if(svg.dataset.shape!==signature){
    svg.dataset.shape=signature;
    path.setAttribute('d',tbPaperPath(w,h,r,shape,wave,paper.period||44));
    delete path.dataset.length;
  }
  path.style.fill=/^#[0-9a-f]{6}$/i.test(paper.fill)?paper.fill:'';
  path.style.stroke=/^#[0-9a-f]{6}$/i.test(paper.stroke)?paper.stroke:'';
  tbPaperStroke(path,paper);
}
function tbPaperTools(bar,unit,v,key){
  const panel=bar.parentElement.querySelector('.tb-outline'),toggle=bar.querySelector('[data-outline]');
  if(unit.classList.contains('tb-photo-unit')){
    for(const node of bar.querySelectorAll('[data-paper-divider],.tb-paper,[data-outline]'))node.hidden=true;
    return;
  }
  if(panel.dataset.bound)return;
  panel.dataset.bound='1';
  const fields=bar.parentElement.querySelectorAll('[data-paper]');
  const defaults={line:'solid',dash:10,gap:6,period:44,width:1,wave:0,radius:15,fill:'#faf7f2',stroke:'#be820a'};
  function sync(paper){
    const settings={...defaults,...paper};
    settings.shape||=settings.wave?'sine':'flat';
    const visible={
      dash:['dash','mixed'].includes(settings.line),gap:settings.line!=='solid',
      wave:settings.shape!=='flat',period:settings.shape!=='flat'
    };
    for(const field of fields){
      const prop=field.dataset.paper;
      if(field.matches('button')){
        field.setAttribute('aria-pressed',String(field.value===settings[prop]));
        continue;
      }
      field.value=settings[prop];
      if(field.type==='range'){
        field.parentElement.hidden=visible[prop]===false;
        field.nextElementSibling.value=field.value+' px';
      }
    }
  }
  function update(field){
    const draft=twWorkDraftContext(v.id,v.tid)?.draft;
    if(!draft||draft.single!==key||!tbOwn(v,key))return;
    twRememberWorkEdit(v.id,draft,field&&!field.matches('button')?'paper:'+key+':'+field.dataset.paper:'');
    const styles=draft.data.layout.typography||={},style=styles[key]||={};
    if(field){
      const paper=style.paper||={};
      paper[field.dataset.paper]=field.type==='range'?field.valueAsNumber:field.value;
      if(field.dataset.paper==='shape'&&paper.shape!=='flat'&&!paper.wave)paper.wave=4;
      if(field.dataset.paper==='wave'&&!paper.shape)paper.shape='sine';
      if(['line','stroke'].includes(field.dataset.paper)&&paper.width===0)paper.width=1;
    }else delete style.paper;
    sync(style.paper);
    tbPaintPaper(unit,style.paper);
  }
  sync(twActiveWorkDraft(v.id,v.tid)?.data.layout.typography?.[key]?.paper);
  for(const field of fields){
    if(field.matches('button'))field.onclick=()=>update(field);
    else field.oninput=()=>update(field);
  }
  panel.querySelector('[data-paper-reset]').onclick=()=>update(null);
  function show(visible){
    panel.hidden=!visible;
    toggle.setAttribute('aria-expanded',String(visible));
  }
  toggle.onclick=()=>show(panel.hidden);
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){show(false);toggle.focus();}
  };
  unit.addEventListener('pointerdown',()=>show(false));
}
function tbBindFormats(input,v){
  const bar=input.closest('.tw-work-area').querySelector('.tb-formats');
  input.tbPrevious=input.innerHTML;
  if(!bar)return;
  const key=input.closest('[data-work-unit]').dataset.workUnit;
  tbPaperTools(bar,input.closest('[data-work-unit]'),v,key);
  const font=bar.querySelector('[data-font]'),size=bar.querySelector('[type=number]');
  const ink=bar.querySelector('.tb-ink input'),spacing=bar.querySelector('[data-spacing]');
  const marker=bar.querySelector('[data-highlight]'),erase=bar.querySelector('[data-unmark]');
  const align=['left','center','right'];
  const mark=bar.querySelector('[data-mark]');
  if(bar.tbActiveEditor===input)return;
  bar.tbActiveEditor=input;
  const selectionTools=[font,size,ink,marker,mark,erase,...bar.querySelectorAll('[data-command=larger],[data-command=smaller]')];
  function enableTextTools(active){
    for(const control of selectionTools)control.disabled=!active;
  }
  enableTextTools(false);
  let saved;
  function refresh(){
    if(!input.isConnected){document.removeEventListener('selectionchange',refresh);return;}
    const selection=getSelection();
    if(!selection.rangeCount||!input.contains(selection.anchorNode)||!input.contains(selection.focusNode)){
      if(!bar.contains(document.activeElement)){saved=null;enableTextTools(false);}
      return;
    }
    saved=selection.getRangeAt(0).cloneRange();
    enableTextTools(!saved.collapsed&&!!saved.toString());
    const node=saved.startContainer;
    const css=getComputedStyle(node.nodeType===3?node.parentElement:node);
    if(!bar.contains(document.activeElement)){
      font.value=css.fontFamily.split(',')[0].replace(/["']/g,'').trim();
      if(!font.value)font.selectedIndex=0;
      size.value=Math.round(parseFloat(css.fontSize));
      const rgb=css.color.match(/\d+/g);
      if(rgb)ink.value='#'+rgb.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
    }
    const alignment=getComputedStyle(input).textAlign;
    for(const btn of bar.querySelectorAll('[data-command]')){
      const cmd=btn.dataset.command;
      if(cmd==='stepList'){btn.setAttribute('aria-pressed',String(!!tbStepAt(node)));continue;}
      if(['larger','smaller'].includes(cmd))continue;
      btn.setAttribute('aria-pressed',String(align.includes(cmd)?cmd===(alignment==='start'?'left':alignment):document.queryCommandState(cmd)));
    }
  }
  function restore(){
    const range=saved?.cloneRange();
    input.focus({preventScroll:true});
    if(range&&input.contains(range.commonAncestorContainer)){
      const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    }
  }
  function apply(command,value){
    const draft=twWorkDraftContext(v.id,v.tid)?.draft;
    if(!draft||draft.single!==key||!tbOwn(v,key))return;
    const needsText=['fontFamily','color','fontSize','hiliteColor'].includes(command);
    if(needsText&&(!saved||saved.collapsed||!input.contains(saved.commonAncestorContainer)))return;
    restore();
    const selection=getSelection();
    if(needsText&&(selection.isCollapsed||!input.contains(selection.anchorNode)||!input.contains(selection.focusNode)))return;
    if(command==='stepList'){tbStepList(input,v);refresh();return;}
    if(['insertOrderedList','insertUnorderedList'].includes(command)){
      const step=tbStepAt(selection.anchorNode);
      if(step){
        for(const li of step.parentElement.children)delete li.dataset.tbStep;
        if(command==='insertUnorderedList'){input.dispatchEvent(new Event('input',{bubbles:true}));refresh();return;}
      }
    }
    if(align.includes(command)||command==='lineHeight'){
      twRememberWorkEdit(v.id,draft);
      const styles=draft.data.layout.typography||={};
      const prop=align.includes(command)?'textAlign':command;
      const style=styles[key]||={};
      style[prop]=align.includes(command)?command:value;
      input.closest('[data-work-unit]').querySelectorAll('.tb-copy').forEach(el=>el.style[prop]=style[prop]);
      refresh();return;
    }
    if(command==='fontSize'){
      document.execCommand('styleWithCSS',false,false);
      document.execCommand('fontSize',false,'7');
      const spans=[];
      for(const tag of input.querySelectorAll('font[size="7"]')){
        const span=document.createElement('span');span.style.fontSize=value;
        while(tag.firstChild)span.append(tag.firstChild);
        tag.replaceWith(span);spans.push(span);
      }
      if(spans.length){
        const range=document.createRange();range.setStartBefore(spans[0]);range.setEndAfter(spans.at(-1));
        selection.removeAllRanges();selection.addRange(range);
      }
    }else{
      document.execCommand('styleWithCSS',false,['fontFamily','color','hiliteColor'].includes(command));
      document.execCommand(({fontFamily:'fontName',color:'foreColor'})[command]||command,false,value||null);
      document.execCommand('styleWithCSS',false,false);
    }
    if(input.innerHTML!==input.tbPrevious)input.dispatchEvent(new Event('input',{bubbles:true}));
    refresh();
  }
  const resize=n=>apply('fontSize',Math.min(36,Math.max(10,Math.round(n)||16))+'px');
  bar.onpointerdown=()=>{
    if(document.activeElement===input)refresh();
  };
  bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault();};
  bar.onclick=e=>{
    e.stopPropagation();
    const cmd=e.target.closest('button')?.dataset.command;
    if(cmd==='larger'||cmd==='smaller')resize(Number(size.value)+(cmd==='larger'?1:-1));
    else if(cmd)apply(cmd);
  };
  bar.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();clearPreview();restore();}
    if(e.key==='Enter'&&e.target===size){e.preventDefault();size.blur();}
  };
  font.onchange=()=>apply('fontFamily',font.value);
  size.onchange=()=>resize(size.value);
  // Preview without focusing the editor, closing the system picker or recording
  // a separate undo step for every shade the pointer passes over.
  function clearPreview(){
    input.classList.remove('tb-preview-ink','tb-preview-mark');
    input.style.removeProperty('--tb-live-color');
    CSS.highlights?.delete('tb-live-text');
  }
  function bindColor(control,command,previewClass){
    control.oninput=()=>{
      if(!saved||saved.collapsed||!input.contains(saved.commonAncestorContainer))return;
      input.style.setProperty('--tb-live-color',control.value);
      input.classList.add(previewClass);
      if(CSS.highlights&&window.Highlight)CSS.highlights.set('tb-live-text',new Highlight(saved));
    };
    control.onchange=()=>{
      const value=control.value;
      clearPreview();
      apply(command,value);
    };
    control.onblur=clearPreview;
    control.onkeydown=e=>{if(e.key==='Escape')clearPreview();};
    control.oncancel=clearPreview;
  }
  bindColor(ink,'color','tb-preview-ink');
  marker.style.setProperty('--swatch',marker.value);
  marker.onclick=()=>{
    const host=bar.parentElement;
    if(host.querySelector('.tb-marker-panel'))return host.querySelector('.tb-marker-panel').closePicker(true);
    if(!saved||saved.collapsed)return;
    const panel=document.createElement('div');
    host.querySelector('.tb-outline')?.setAttribute('hidden','');
    host.querySelector('[data-outline]')?.setAttribute('aria-expanded','false');
    panel.className='tb-marker-panel';panel.role='group';panel.ariaLabel='Kolor zakreślacza';
    const colors=['#ffe78a','#ffbb86','#ff999e','#ffabe8','#c5adff','#9ccaff','#82e5e3','#adeda7','#eff988','#dedfe7'];
    panel.innerHTML=`<div>${colors.map(c=>`<button type="button" data-swatch="${c}" style="--swatch:${c}" aria-label="${c}"></button>`).join('')}</div>
      ${['R','G','B'].map(label=>`<label>${label}<input type="range" min="0" max="255"></label>`).join('')}
      <input aria-label="Kod koloru" maxlength="7" type="text">`;
    host.append(panel);
    marker.setAttribute('aria-expanded','true');
    const sliders=[...panel.querySelectorAll('[type=range]')],hex=panel.querySelector('[type=text]');
    const left=marker.getBoundingClientRect().left-host.getBoundingClientRect().left-95;
    panel.style.left=Math.max(0,Math.min(left,host.clientWidth-panel.offsetWidth))+'px';
    let value=marker.value;
    function set(color,preview=true){
      value=color;hex.value=value;
      sliders.forEach((slider,i)=>slider.value=parseInt(value.slice(1+i*2,3+i*2),16));
      marker.style.setProperty('--swatch',value);
      if(preview){
        input.style.setProperty('--tb-live-color',value);
        input.classList.add('tb-preview-mark');
        if(CSS.highlights&&window.Highlight)CSS.highlights.set('tb-live-text',new Highlight(saved));
      }
    }
    function outside(e){
      if(panel.contains(e.target)||marker.contains(e.target))return;
      panel.closePicker(true);
    }
    function escape(e){
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();panel.closePicker(false);restore();}
    }
    panel.closePicker=commit=>{
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('keydown',escape,true);
      panel.remove();clearPreview();marker.setAttribute('aria-expanded','false');
      if(commit&&input.isConnected&&marker.value!==value){
        marker.value=value;apply('hiliteColor',value);
      }
      marker.style.setProperty('--swatch',marker.value);
    };
    set(value,false);
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escape,true);
    panel.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();panel.closePicker(true);}};
    panel.onclick=e=>{
      if(!e.target.dataset.swatch)return;
      set(e.target.dataset.swatch);marker.value=value;
      clearPreview();apply('hiliteColor',value);
    };
    for(const slider of sliders)slider.oninput=()=>set('#'+sliders.map(el=>Number(el.value).toString(16).padStart(2,'0')).join(''));
    hex.oninput=()=>{if(/^#[a-f0-9]{6}$/i.test(hex.value))set(hex.value);};
  };
  mark.onclick=()=>apply('hiliteColor',marker.value);
  erase.onclick=()=>apply('hiliteColor','transparent');
  spacing.onchange=()=>apply('lineHeight',spacing.value);
  spacing.value=input.style.lineHeight||'1.5';
  input.onfocus=()=>{clearPreview();document.addEventListener('selectionchange',refresh);refresh();};
  input.onblur=()=>document.removeEventListener('selectionchange',refresh);
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&(e.ctrlKey||e.metaKey)&&tbStepAt(getSelection().anchorNode)){
      e.preventDefault();e.stopPropagation();
      return tbToggleInline(v,tbStepAt(getSelection().anchorNode));
    }
    if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&tbStepAt(getSelection().anchorNode)){
      return tbStepEnter(e,input);
    }
    if((e.key==='/'||e.key==='@')&&!e.ctrlKey&&!e.metaKey&&!e.isComposing){
      const selection=getSelection();
      if(selection.rangeCount&&input.contains(selection.anchorNode)){
        const range=selection.getRangeAt(0).cloneRange();
        const prefix=range.cloneRange();prefix.setStart(input,0);
        const word=prefix.toString().split(/\s/).at(-1);
        if(word&&(/^(https?:|www\.)/i.test(word)||word.includes('@')||
          (e.key==='@'&&/[\p{L}\d._-]$/u.test(word))||
          (e.key==='/'&&/[\d/.:]$/.test(word))))return;
        e.preventDefault();e.stopPropagation();
        return tbInsertMenu(v,input,range,e.key);
      }
    }
    if(['ArrowUp','ArrowDown'].includes(e.key)&&!e.shiftKey&&!e.isComposing){
      const selection=getSelection(),up=e.key==='ArrowUp';
      if(selection.isCollapsed&&selection.rangeCount){
        const edge=selection.getRangeAt(0).cloneRange();
        if(up)edge.setStart(input,0);else edge.setEnd(input,input.childNodes.length);
        const fields=[...input.closest('[data-work-unit]').querySelectorAll('.tb-note-text')];
        const next=fields[fields.indexOf(input)+(up?-1:1)];
        if(next&&!edge.toString()){
          e.preventDefault();next.focus();selection.selectAllChildren(next);
          if(up)selection.collapseToEnd();else selection.collapseToStart();
          return;
        }
      }
    }
    const command={b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()];
    if(command&&(e.ctrlKey||e.metaKey)&&!e.altKey){e.preventDefault();apply(command);}
  };
  input.onpaste=e=>{
    if(e.clipboardData.files.length)return;
    e.preventDefault();
    document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));
  };
  input.ondrop=e=>{if(!e.dataTransfer.files.length)e.preventDefault();};
  input.oncompositionend=()=>input.dispatchEvent(new Event('input',{bubbles:true}));
}
function tbGrow(input){
  if(input.closest('.tf-content')&&CSS.supports('field-sizing','content'))return;
  input.style.height='auto';input.style.height=input.scrollHeight+3+'px';
}
// Edit the displayed text node in place, keeping files, controls and tile geometry intact.
function tbDirectEdit(v,event,target=null){
  const el=target||event.target.closest('.tb-copy,.tb-title,[data-tb-text],.tw-check-title,.tb-image figcaption');
  if(!el||el.isContentEditable||v.directEdit||twActiveWorkDraft(v.id,v.tid))return;
  const unit=el.closest('[data-work-unit]'),key=unit.dataset.workUnit;
  if(!tbOwn(v,key)||key.startsWith('shared:'))return;
  const {id,tid}=v,{t}=twFindTask(id,tid),live=twWorkRow(t,key);
  if(live?.type==='poll')return;
  if(unit.querySelector('.tb-document,[data-tb-ref]')&&el.matches('.tb-copy,.tb-title')){
    // Open all continuation paragraphs together, preserving the clicked text position.
    const selection=getSelection();
    const prefix=document.createRange();
    prefix.selectNodeContents(el);
    if(el.contains(selection.focusNode))prefix.setEnd(selection.focusNode,selection.focusOffset);
    let offset=prefix.toString().length;
    if(el.matches('.tb-after'))tbGoAfter(v,key,el.dataset.after);
    else tbEdit(v,key,el.matches('.tb-title')?'name':'text');
    const input=document.activeElement;
    if(input?.matches('textarea.tb-title'))input.setSelectionRange(offset,offset);
    if(input?.matches('.tb-note-text')){
      const nodes=document.createTreeWalker(input,NodeFilter.SHOW_TEXT);
      while(nodes.nextNode()){
        const node=nodes.currentNode;
        if(offset<=node.length){selection.collapse(node,offset);break;}
        offset-=node.length;
      }
    }
    return;
  }
  const rich=el.matches('.tb-copy'),title=el.matches('.tb-title');
  const step=el.closest('[data-work-point]')?.dataset.workPoint;
  const image=el.closest('[data-image]')?.dataset.image;
  const field=title?'name':el.dataset.tbText||'text';
  const limit=title?100:step?160:image?240:1600;
  const singleLine=title||step||image;
  const original=el.cloneNode(true),before=tbSnapshot(v,true);
  twToggleWorkEdit(id,tid,true,false);
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft)return;
  draft.single=key;v.editStart=before.before;
  const stage=unit.closest('.tb-stage');
  const abort=new AbortController();
  const options={signal:abort.signal,capture:true};
  el.contentEditable='true';
  if(!rich)el.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));};
  el.classList.add('tb-direct');
  el.setAttribute('role','textbox');
  el.setAttribute('aria-label',title?'Tytuł':step?'Treść kroku':image?'Podpis':'Treść');
  if(rich){
    el.classList.add('tb-note-text');
    stage.insertAdjacentHTML('afterbegin',tbTextToolbar());
    tbBindFormats(el,v);
  }
  const bar=stage.querySelector('.tb-format-row');
  function write(e){
    if(rich)return tbWriteNote(el,e,id,tid,key);
    const value=el.innerText.replace(/\r/g,'').replace(singleLine?/\n/g:/\r/g,' ');
    if(value.length>limit){
      el.textContent=value.slice(0,limit);
      getSelection().selectAllChildren(el);getSelection().collapseToEnd();
    }
    const text=value.slice(0,limit);
    if(step){
      const rows=key==='checklist'?draft.data.checklist:twWorkRow(draft.data,key)?.rows;
      const item=rows?.find(r=>String(r.id)===step);
      if(!item)return;
      twRememberWorkEdit(id,draft,key+':point:'+step);item.title=text;
    }else if(image){
      const file=tbImageSlot(draft.data,key,draft.data.layout)?.pliki?.find(f=>String(f.id)===image);
      if(!file)return;
      twRememberWorkEdit(id,draft,key+':caption:'+image);file.caption=text;
    }else twWorkDraftField(id,tid,key,field,text);
  }
  function finish(cancel=false){
    clearTimeout(draft.timer);
    if(!el.isConnected||draft!==twActiveWorkDraft(id,tid)){
      abort.abort();delete v.directEdit;return true;
    }
    if(!cancel&&step&&!el.textContent.trim()){
      toast('Wpisz tekst lub cofnij zmianę.','warn');el.focus();return false;
    }
    const changed=draft.saved||draft.undo.length;
    if(!cancel&&changed&&twSaveWorkSection(id,tid,true)!==true){el.focus();return false;}
    abort.abort();delete v.directEdit;
    if(cancel&&draft.saved&&draft.savedSnapshot===JSON.stringify(twWorkDraftData(t)))tbRestore(v,before.before);
    if(!cancel&&changed)tbRemember(v,before);
    twToggleWorkEdit(id,tid,false,false);v.editStart=null;
    if(el===document.activeElement)el.blur();
    bar?.remove();
    const clean=original.cloneNode(false);
    if(cancel)el.replaceWith(original);
    else{
      if(rich)clean.innerHTML=el.innerHTML;
      else clean.textContent=el.innerText.trim();
      clean.style.cssText=el.style.cssText;
      el.replaceWith(clean);
      if(title){v.titles.set(key,clean.textContent||twWorkModuleTypes[unit.dataset.workType][0]);if(!clean.textContent)clean.remove();}
    }
    if(!cancel&&changed){
      const footer=unit.querySelector('.tw-work-created');
      if(footer)tbRefreshWorkTimes(footer,t,twWorkRow(t,key)||t.workTileMetadata?.[key]);
    }
    twCanvasPlace(v.grid);
    return true;
  }
  v.directEdit=finish;
  el.addEventListener('input',write,options);
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&(singleLine||e.metaKey||e.ctrlKey)){
      e.preventDefault();e.stopPropagation();
      if(finish())stage.closest('.tw-canvas-scroll').focus({preventScroll:true});
    }
  },options);
  function outside(e){
    if(el.contains(e.target)||bar?.contains(e.target)||e.target.closest?.('.tb-insert,.tb-paragraph-add,.tb-reference-options,.tb-emoji-picker'))return;
    if(!finish()){e.preventDefault();e.stopPropagation();}
  }
  document.addEventListener('pointerdown',outside,options);
  document.addEventListener('focusin',outside,options);
  el.focus({preventScroll:true});
  const pos=document.caretPositionFromPoint?.(event.clientX,event.clientY);
  const range=pos?null:document.caretRangeFromPoint?.(event.clientX,event.clientY);
  const node=pos?.offsetNode||range?.startContainer;
  if(node&&el.contains(node))getSelection().collapse(node,pos?.offset??range.startOffset);
  else{getSelection().selectAllChildren(el);getSelection().collapseToEnd();}
}
function tbBind(v,grid){
  v.crop=null;
  const root=grid.closest('.tw-canvas-scroll'),frame=grid.closest('.tb-frame');
  const unitOf=el=>el.closest('[data-work-unit]'),keyOf=el=>unitOf(el)?.dataset.workUnit;
  v.grid=grid;grid.tbBound=true;
  root.addEventListener('keydown',e=>tbEmojiShortcut(v,e),true);
  grid.onfocusin=()=>tbPositionActions(v);
  root.querySelectorAll('textarea').forEach(tbGrow);
  root.querySelectorAll('[data-work-card] label > textarea').forEach(field=>{
    const label=field.parentElement.firstChild;
    if(label?.nodeType!==Node.TEXT_NODE||!label.textContent.trim())return;
    field.setAttribute('aria-label',label.textContent.trim());
    field.placeholder=label.textContent.trim()+'…';
    label.remove();
  });
  const typography=(twActiveWorkDraft(v.id,v.tid)?.data.layout||twFindTask(v.id,v.tid).t.workLayout)?.typography;
  for(const unit of twWorkUnits(grid))tbPaintPaper(unit,typography?.[unit.dataset.workUnit]?.paper);
  tbApplyTypography(grid,typography);
  for(const note of grid.querySelectorAll('.tb-note-text')){
    note.addEventListener('focus',()=>{
      note.closest('[data-work-card]').tbActiveNote=note;
      const bar=note.closest('.tw-work-area').querySelector('.tb-formats');
      if(bar?.tbActiveEditor===note)return;
      tbBindFormats(note,v);
      note.onfocus?.();
    });
  }
  const added=twActiveWorkDraft(v.id,v.tid);
  if(added?.justAdded){
    // The automatic initial focus belongs to the new tile until the user interacts with it.
    const clear=()=>{delete added.justAdded;};
    for(const name of ['pointerdown','input','compositionstart','paste'])root.addEventListener(name,clear,{capture:true,once:true});
    root.addEventListener('keydown',e=>{
      const key=added.justAdded;
      if(!key||e.defaultPrevented||e.isComposing||e.repeat||e.key==='Shift')return;
      clear();
      if(!['Backspace','Delete'].includes(e.key)||e.metaKey||e.ctrlKey||e.altKey||v.present||
        v.selected.length!==1||v.selected[0]!==key||twActiveWorkDraft(v.id,v.tid)!==added)return;
      if(e.target.closest('.tb-sheet-bar,.tb-formats,.tb-insert,.tb-note-heading')||
        e.target.isContentEditable&&e.target.textContent.trim()||
        e.target.matches('input,textarea')&&e.target.value)return;
      e.preventDefault();e.stopPropagation();
      tbRemoveTile(v,key);
    },true);
  }
  tbBindReferences(v,grid);
  tbSheetEdges(v,grid);
  const sheet=grid.querySelector('[data-work-card] .tb-sheet');
  if(sheet)tbSelectCells(sheet,[0,0],[0,0]);
  root.oninput=e=>{if(e.target.matches('textarea'))tbGrow(e.target);};
  root.onclick=e=>{
    if(!root.isConnected||v.suppress)return;
    const el=e.target,button=el.closest('[data-tb]'),key=keyOf(el);
    if(button)return tbToolbar(v,button.dataset.tb,button,key);
    if(v.present)return;
    const edge=el.closest('[data-edge]');
    if(edge){const [a,b]=v.edges[edge.dataset.edge];return tbLink(v,a,b,e);}
    if(!key&&el===frame){
      if(v.source)tbChooseSource(v,v.source);
      else tbFinish(v);
    }
  };
  grid.addEventListener('click',e=>{
    const slot=e.target.closest('.tb-after:not([contenteditable])');
    if(slot&&!v.suppress&&!v.present&&v.tool==='select'&&!e.target.closest('a,button')&&!slot.textContent.trim()){
      tbGoAfter(v,keyOf(slot),slot.dataset.after);
    }
  });
  frame.ondblclick=e=>{
    if(v.crop||tbStepHit(e))return;
    const unit=unitOf(e.target);
    if(unit&&!v.present&&v.tool==='select'&&!v.source&&!v.suppress&&tbOwn(v,keyOf(unit))){
      if(e.target.closest('.tb-document'))return;
      if(e.target.matches('.tw-work-unit,.tw-work-unit-content,.tf-content,.tw-work-tile,.tb-doc-block')){
        const key=keyOf(unit);
        if(key==='description'){
          const field=unit.querySelector('textarea');
          field.focus({preventScroll:true});
          field.setSelectionRange(field.value.length,field.value.length);
          return;
        }
        const slots=[...unit.querySelectorAll('.tb-document+.tb-after')];
        const slot=slots.filter(node=>node.getBoundingClientRect().top<=e.clientY+5).pop()||slots.at(-1);
        if(slot)tbGoAfter(v,key,slot.dataset.after);
        else if(unit.dataset.workType==='note'&&!unit.classList.contains('tb-photo-unit')){
          const copy=unit.querySelector('.tb-note-text,.tb-copy');
          if(!copy)return;
          if(copy.isContentEditable)copy.focus({preventScroll:true});
          else tbDirectEdit(v,e,copy);
        }else return;
        // A click in whitespace resumes typing without inserting blank lines.
        const input=document.activeElement;
        if(input?.matches('.tb-note-text')&&keyOf(input)===key){
          const selection=getSelection();
          selection.selectAllChildren(input);
          selection.collapseToEnd();
        }
        return;
      }
    }
    if(v.present||v.tool!=='select'||v.source||v.suppress||e.target.closest('button,input,textarea,select,a,.tb-nav,.tb-rail,[data-edge],[data-section],[data-work-card]'))return;
    if(keyOf(e.target))return tbDirectEdit(v,e);
    if(v.editable&&!v.focus&&tbFinish(v)){
      const spot=tbPoint(v,e);
      tbMenu(e,Object.entries(twWorkModuleTypes).filter(([type])=>type!=='checklist').map(([type,[name]])=>[name,()=>{v.spawn=spot;twCreateModule(v.id,v.tid,type);},type]));
    }
  };
  frame.ondragstart=e=>{
    if(e.target.closest('.tp-grip'))return;
    if(e.target.closest('[data-work-unit]')&&!e.target.closest('[data-work-card] [data-work-point]')&&
      (v.tool!=='select'||!e.target.matches('[data-work-point]')||v.sortPoint!==e.target))e.preventDefault();
  };
  root.addEventListener('pointerdown',e=>{
    if(v.crop&&!v.crop.unit.contains(e.target))v.crop.finish(false);
  },true);
  frame.onpointerdown=e=>{if(!v.crop)tbPointer(v,e);};
  frame.onauxclick=e=>{if(!v.focus&&e.button===1)e.preventDefault();};
  frame.onwheel=e=>{
    if(v.cancelMarquee){e.preventDefault();return;}
    if(v.focus||e.target.closest('.tb-rail,.tb-nav,.tw-menu-content,.tb-ref-preview'))return;
    const preview=e.target.closest('.tb-doc-preview');
    if(preview&&!e.ctrlKey&&!e.metaKey&&preview.scrollHeight>preview.clientHeight)return;
    e.preventDefault();
    if(e.ctrlKey||e.metaKey)tbZoom(v,v.z*Math.exp(-e.deltaY*.008),e);
    else{v.x-=e.shiftKey?e.deltaY:e.deltaX;v.y-=e.shiftKey?0:e.deltaY;tbTransform(v);}
  };
  frame.onpointerover=e=>{
    const k=e.target.closest('.tp-heading>small')?null:keyOf(e.target);
    frame.querySelectorAll('[data-edge]').forEach(p=>p.classList.toggle('highlight',!!k&&v.edges[p.dataset.edge]?.slice(0,2).includes(k)));
  };
  frame.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();};
  frame.ondrop=e=>{if(e.dataTransfer.files.length){e.preventDefault();tbFiles(v,keyOf(e.target),e.dataTransfer.files,tbPoint(v,e));}};
  root.onpaste=e=>{
    if(!e.clipboardData.files.length||v.present)return;
    e.preventDefault();e.stopPropagation();
    const key=twActiveWorkDraft(v.id,v.tid)?.single||v.focus||'';
    const field=e.target.closest('.tb-note-text'),sel=getSelection();
    const [file]=e.clipboardData.files;
    if(field&&file.type==='image/gif'&&e.clipboardData.files.length===1&&sel.rangeCount&&field.contains(sel.getRangeAt(0).commonAncestorContainer)){
      const range=sel.getRangeAt(0).cloneRange();
      if(file.size>2000000)return toast('Maksymalny rozmiar pliku to 2 MB.','warn');
      fileAsData(file).then(src=>tbInsertAnimation(v,field,range,src,file.name));
      return;
    }
    tbFiles(v,key,e.clipboardData.files);
  };
  root.onkeydown=e=>tbKeys(v,e);
  root.addEventListener('click',e=>{
    if(v.suppress||v.present&&!e.target.closest('[data-tb=show]')){e.preventDefault();e.stopPropagation();return;}
    const key=keyOf(e.target);
    if(!key)return;
    const stop=()=>{e.stopPropagation();e.preventDefault();};
    if(!e.target.closest('.tw-work-created,.tb-card-actions')&&tbOwn(v,key)&&(v.tool==='connect'||v.source||e.target.closest('.tb-port'))){
      stop();tbChooseSource(v,key);return;
    }
    if(e.target.closest('.tw-check-title')&&!e.target.closest('[data-work-card]')){
      if(!e.target.isContentEditable)stop();
      return;
    }
    const d=twActiveWorkDraft(v.id,v.tid);
    if(d&&key!==d.single&&!e.target.closest('[data-tb]')){stop();tbFinish(v);}
  },true);
}
async function tbPastePhotos(v,files,point){
  const {id,tid}=v;
  if(!tbFinish(v))return;
  if(files.some(file=>file.size>2000000))return toast('Maksymalny rozmiar zdjęcia to 2 MB.','warn');
  const photos=await Promise.all(files.map(async file=>({id:crypto.randomUUID(),nazwa:file.name||'Zdjęcie.png',
    dane:await fileAsData(file),kto:MY_NAME,kiedy:TODAY})));
  if(!photos.every(tbPicture))return toast('Nie udało się odczytać zdjęcia.','warn');
  if(twCanvasState(id,tid)!==v||!v.grid.isConnected||twActiveWorkDraft(id,tid))return;
  const origin=point?{x:point.x-190,y:point.y-100}:tbCenter(v);
  tbChange(v,t=>{
    v.selected=[];
    const occupied=[...v.placed.values()];
    for(const photo of photos){
      const row={id:crypto.randomUUID(),type:'note',boardImage:true,name:'Notatka',text:'',materialDocs:[],pliki:[photo],
        createdAt:new Date().toISOString(),createdBy:MY_NAME,createdSubject:currentUserSubject(),createdById:twWorkActorId(MY_NAME)};
      const key='module:'+row.id,box={x:origin.x,y:origin.y,w:380};
      while(occupied.some(b=>Math.abs(box.x-b.x)<32&&Math.abs(box.y-b.y)<32)){box.x+=38;box.y+=38;}
      occupied.push(box);v.layout[key]=box;v.selected.push(key);
      (t.workElements||=[]).push(row);
    }
  },'Wklejono zdjęcie na planszę');
}
function tbCaptionOption(v,key,owner,file){
  const {id,tid}=v,{t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  return [file.caption?'Zmień podpis':'Dodaj podpis',()=>twDialog('Podpis zdjęcia',
      `<input name="caption" maxlength="240" aria-label="Podpis" value="${escAttr(file.caption||'')}">`,'Zapisz',({caption})=>{
        if(!tbOwn(v,key)||draft!==twActiveWorkDraft(id,tid))return;
        if(draft)twRememberWorkEdit(id,draft);
        const change=()=>{file.caption=caption.trim();if(owner!==t&&owner!==draft?.data)owner.edited=tbEditor();};
        if(draft){change();twRefresh(id);}else tbChange(v,change,'Zmieniono podpis zdjęcia');
      }),'edit'];
}
function tbPhotoAction(v,key,button,action){
  const {id,tid}=v,{t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  const data=draft?.data||t;
  const layout=draft?.data.layout||t.workLayout||{},owner=tbImageSlot(data,key,layout);
  const image=button.closest('[data-image]');
  const file=!image&&owner?.boardImage?owner.pliki?.[0]:owner?.pliki?.find(f=>String(f.id)===image?.dataset.image);
  if(!tbPicture(file))return;
  if(action==='previewImage')return tbImagePreview(file);
  const editable=tbOwn(v,key)&&(!draft||draft.single===key);
  tbMenu(button,[
    !image&&['Powiększ zdjęcie',()=>tbImagePreview(file),'expand'],
    ['Pobierz zdjęcie',()=>twDownloadWorkFile(id,tid,'',file.id),'download'],
    editable&&tbCaptionOption(v,key,owner,file),
    editable&&!owner.boardImage&&['Usuń zdjęcie',()=>{
      if(layout.imageSlots?.[key]===owner){
        const remove=()=>{owner.pliki=owner.pliki.filter(f=>f.id!==file.id);};
        if(draft){twRememberWorkEdit(id,draft);remove();twRefresh(id);}
        else tbChange(v,remove,'Usunięto zdjęcie');
        return;
      }
      if(!draft)tbEdit(v,key);
      if(twActiveWorkDraft(id,tid)?.single===key)twWorkDraftMaterial(id,tid,key,'file',String(file.id),true);
    },'close']
  ]);
}
function tbFiles(v,key,files,point){
  if(v.present)return;
  if(!key&&v.editable&&Array.from(files).every(file=>/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type)))
    return tbPastePhotos(v,Array.from(files),point);
  if(!v.editable||key&&!tbOwn(v,key))return;
  if(key&&!['materials','result'].includes(key)){
    const row=twWorkRow(twActiveWorkDraft(v.id,v.tid)?.data||twFindTask(v.id,v.tid).t,key);
    if(!['note','result','consultation','block','competency'].includes(row?.type))return toast('Wybierz notatkę, konsultację, blokadę lub rezultat.','warn');
  }
  const list=Array.from(files),{id,tid}=v;
  if(!key){if(!tbFinish(v))return;twCreateModule(id,tid,'note');key=twActiveWorkDraft(id,tid)?.single;}
  else if(twActiveWorkDraft(id,tid)?.single!==key)tbEdit(v,key);
  if(twActiveWorkDraft(id,tid)?.single!==key||!v.grid.querySelector('[data-work-card] .tb-attach'))return toast('Wybierz notatkę, konsultację, blokadę lub rezultat.','warn');
  for(const file of list)twWorkDraftFile({files:[file]},id,tid,key);
}
function tbKeys(v,e){
  if(e.defaultPrevented)return;
  if(v.crop){
    if(e.key==='Escape'||(e.key==='Enter'&&!e.target.closest('.tb-card-actions button'))){
      e.preventDefault();e.stopPropagation();
      v.crop.finish(e.key==='Enter');
    }
    return;
  }
  if(e.target.closest('.tb-sheet-bar,.tb-split-line'))return;
  if(e.target.closest('.tb-cell-ref'))return;
  const card=e.target.closest('.tb-document');
  if(card&&e.key==='Enter'&&e.target.matches('.tb-doc-preview')&&!e.ctrlKey&&!e.metaKey&&tbOwn(v,card.closest('[data-work-unit]').dataset.workUnit)){
    e.preventDefault();e.stopPropagation();
    return tbGoAfter(v,card.closest('[data-work-unit]').dataset.workUnit,card.dataset.ref);
  }
  const el=e.target,typing=el.matches('input:not([type=checkbox]),textarea,select')||el.isContentEditable;
  if(e.key==='Escape'){
    e.stopPropagation();e.preventDefault();
    const card=e.currentTarget.querySelector('.board-person-hover-open');
    if(card)return cancelBoardPersonHover(card);
    if(v.directEdit){if(v.directEdit())e.currentTarget.focus({preventScroll:true});return;}
    if(v.cancelMarquee)return v.cancelMarquee();
    if(v.present)return tbToolbar(v,'show');
    if(twActiveWorkDraft(v.id,v.tid))return tbFinish(v);
    if(v.tool!=='select'||v.source)return tbToolbar(v,'select');
    if(!v.focus&&v.selected.length)return tbSetSelection(v,twWorkUnits(v.grid),new Set());
    return twCanvas(v.id,v.tid,'close');
  }
  if(el.matches('.tb-title')&&e.key==='Enter'&&!e.isComposing){
    e.preventDefault();
    const next=el.closest('.tf-content').querySelector('.tb-note-text,textarea:not(.tb-title):enabled,input:enabled:not([type=file],[type=checkbox])');
    return next?next.focus():tbFinish(v);
  }
  if(typing||v.present)return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();e.stopPropagation();return tbUndo(v);}
  if((e.key==='Backspace'||e.key==='Delete')&&v.selected.length){
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||v.dragging||v.cancelMarquee||
      el.closest('.tb-formats,[role="textbox"]'))return;
    const active=twActiveWorkDraft(v.id,v.tid);
    if(active&&(v.selected.length!==1||active.single!==v.selected[0]||!active.single?.startsWith('module:')))return;
    if(v.focus&&(v.selected.length!==1||v.selected[0]!==v.focus))return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat){if(active)tbRemoveTile(v,active.single);else tbDelete(v,v.selected);}
    return;
  }
  if(e.key.startsWith('Arrow')&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&v.selected.length===1){
    const key=v.selected[0];
    const unit=twWorkUnits(v.grid).find(u=>u.dataset.workUnit===key);
    if(unit?.dataset.workType==='table'&&tbOwn(v,key)){
      e.preventDefault();e.stopPropagation();
      if(!tbSheetHost(v.id,key))tbEdit(v,key);
      const table=tbSheetHost(v.id,key);
      if(table){table.focus({preventScroll:true});tbSheetKey(e,table,v.id,v.tid,key);}
      return;
    }
  }
  if(!v.focus&&e.key.startsWith('Arrow')&&v.selected.length&&!typing){
    e.preventDefault();
    const step=e.shiftKey?24:4;
    tbLayoutChange(v,()=>{
      for(const key of v.selected){
        const b=v.layout[key];
        if(!b||b.locked||!tbOwn(v,key))continue;
        const dx=(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*step;
        const dy=(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*step;
        if(e.altKey){
          if(twWorkRow(twFindTask(v.id,v.tid).t,key)?.boardImage)b.w=Math.max(144,b.w+dx+dy);
          else{b.w=Math.max(320,b.w+dx);b.h=Math.max(174,(b.h||v.placed.get(key)?.h||174)+dy);}
        }
        else{b.x+=dx;b.y+=dy;}
      }
    });
  }
}

function tbPoint(v,e){
  const r=v.grid.closest('.tb-frame').getBoundingClientRect();
  return {x:(e.clientX-r.left-v.x)/v.z,y:(e.clientY-r.top-v.y)/v.z};
}
function tbTransform(v){
  if(v.focus||!v.grid?.isConnected)return;
  const frame=v.grid.closest('.tb-frame');
  v.grid.style.setProperty('--dot-scale',String(Math.min(3,1/v.z)));
  frame.querySelector('.tb-world').style.transform=`translate(${v.x}px,${v.y}px) scale(${v.z})`;
  frame.style.backgroundPosition=`${v.x}px ${v.y}px`;
  frame.style.backgroundSize=`${20*v.z}px ${20*v.z}px`;
  tbPositionActions(v);
  frame.querySelector('[data-tb=reset]').textContent=Math.round(v.z*100)+'%';
  clearTimeout(v.persist);v.persist=setTimeout(()=>{if(twCanvasState(v.id,v.tid)===v)tbStore(v);},200);
  const map=frame.querySelector('canvas'),boxes=[...v.placed.values()];
  map.hidden=boxes.length<6;
  if(map.hidden)return;
  const ctx=map.getContext('2d'),left=Math.min(...boxes.map(b=>b.x),-v.x/v.z),top=Math.min(...boxes.map(b=>b.y),-v.y/v.z);
  const scale=Math.min(300/(Math.max(...boxes.map(b=>b.x+b.w),(frame.clientWidth-v.x)/v.z)-left),160/(Math.max(...boxes.map(b=>b.y+b.h),(frame.clientHeight-v.y)/v.z)-top));
  ctx.clearRect(0,0,320,180);ctx.fillStyle='#9688c280';ctx.strokeStyle='#7955be';
  for(const b of boxes)ctx.fillRect(10+(b.x-left)*scale,10+(b.y-top)*scale,b.w*scale,b.h*scale);
  ctx.strokeRect(10+(-v.x/v.z-left)*scale,10+(-v.y/v.z-top)*scale,frame.clientWidth/v.z*scale,frame.clientHeight/v.z*scale);
  map.onclick=e=>{
    v.x=frame.clientWidth/2-(left+(e.offsetX*320/map.clientWidth-10)/scale)*v.z;
    v.y=frame.clientHeight/2-(top+(e.offsetY*180/map.clientHeight-10)/scale)*v.z;tbTransform(v);
  };
}
function tbZoom(v,action,event){
  const frame=v.grid.closest('.tb-frame'),r=frame.getBoundingClientRect();
  const x=event?event.clientX-r.left:r.width/2,y=event?event.clientY-r.top:r.height/2;
  const boxes=[...v.placed.values()];
  if(action==='fit'&&boxes.length){
    const l=Math.min(...boxes.map(b=>b.x)),t=Math.min(...boxes.map(b=>b.y));
    const w=Math.max(...boxes.map(b=>b.x+b.w))-l,h=Math.max(...boxes.map(b=>b.y+b.h))-t;
    v.z=Math.max(.08,Math.min(1.3,(r.width-160)/w,(r.height-120)/h));
    v.x=x-(l+w/2)*v.z;v.y=y-(t+h/2)*v.z;
  }else{
    const z=Math.min(2.5,Math.max(.08,typeof action==='number'?action:action==='zoom'?v.z*1.15:action==='minus'?v.z/1.15:1));
    v.x=x-(x-v.x)*z/v.z;v.y=y-(y-v.y)*z/v.z;v.z=z;
  }
  tbTransform(v);
}
function tbMinWidth(unit){
  const footer=unit?.querySelector('.tw-work-created');
  if(!footer)return 320;
  const tile=getComputedStyle(footer.parentElement),style=getComputedStyle(footer);
  const inset=[tile.paddingLeft,tile.paddingRight,tile.borderLeftWidth,tile.borderRightWidth,style.paddingRight,style.paddingLeft]
    .reduce((sum,length)=>sum+parseFloat(length),0);
  const content=[...footer.children].reduce((sum,node)=>sum+(node.matches('.tf-status')?88:node.offsetWidth),0);
  const gaps=(parseFloat(style.columnGap)||0)*Math.max(0,footer.childElementCount-1);
  const sheet=unit.querySelector('.tb-sheet');
  return Math.max(sheet?Number(sheet.dataset.cols)*78+2:0,unit.classList.contains('tb-photo-unit')?144:320,Math.ceil(inset+content+gaps+2));
}
function twCanvasPlace(grid){
  const id=twRootIdeaId(grid),tid=twWorkTaskId(id,grid.closest('[data-work-task]').dataset.workTask),v=twCanvasState(id,tid);
  if(!v||!grid.isConnected)return;
  if(!grid.tbBound)tbBind(v,grid);
  if(v.dragging||grid.querySelector('.tb-sizing'))return;
  const paperStyles=(twActiveWorkDraft(id,tid)?.data.layout||twFindTask(id,tid).t.workLayout)?.typography;
  if(v.focus){
    for(const unit of twWorkUnits(grid)){
      unit.style.minWidth=tbMinWidth(unit)+'px';
      tbPaintPaper(unit,paperStyles?.[unit.dataset.workUnit]?.paper);
    }
    return;
  }
  tbPlaceUnits(grid,v,Math.max(360,grid.closest('.tb-frame').clientWidth-140),paperStyles);
  tbDraw(v);
  if(v.fitTasks){v.fitTasks=false;tbZoom(v,'fit');}else tbTransform(v);
}
function tbPlaceUnits(grid,v,limit,paperStyles){
  const {id,tid}=v;
  const units=twWorkUnits(grid),placed=v.placed=new Map();
  const current=twActiveWorkDraft(id,tid)?.single;
  const rank=u=>Number(v.layout[u.dataset.workUnit]?.x==null);
  for(const u of units.sort((a,b)=>rank(a)-rank(b))){
    const key=u.dataset.workUnit,box=v.layout[key]||={w:tbWidth(u.dataset.workType)};
    box.w=Math.max(box.w,tbMinWidth(u));
    u.style.width=box.w+'px';
    if(key==='description'||key===current&&!CSS.supports('field-sizing','content'))u.querySelectorAll('textarea').forEach(tbGrow);
    // A manual resize sets a floor. Content and the footer always fit.
    if(box.h&&u.dataset.workType!=='table'&&!u.classList.contains('tb-photo-unit'))u.style.setProperty('--tb-min-height',box.h+'px');
    else u.style.removeProperty('--tb-min-height');
    u.classList.toggle('tb-source',v.source===key);
    u.dataset.color=box.color||0;u.classList.toggle('locked',!!box.locked);
    u.classList.toggle('selected',v.selected.includes(key));
    tbPaintPaper(u,paperStyles?.[key]?.paper);
    const h=u.offsetHeight,w=box.w;
    if(box.x==null){
      const neighbors=[...placed.values()];
      const options=[{x:0,y:0},...neighbors.flatMap(b=>[{x:b.x+b.w+38,y:b.y},{x:b.x,y:b.y+b.h+38}])];
      const free=options.filter(p=>p.x>=0&&p.x+w<=limit&&!neighbors.some(b=>p.x<b.x+b.w+26&&p.x+w+26>b.x&&p.y<b.y+b.h+26&&p.y+h+26>b.y));
      const pos=free.sort((a,b)=>a.y-b.y||a.x-b.x)[0]||{x:0,y:Math.max(0,...neighbors.map(b=>b.y+b.h+38))};
      Object.assign(box,pos);
    }
    u.style.left=box.x+'px';u.style.top=box.y+'px';
    placed.set(key,{...box,h});
  }
  const world=grid.parentElement;
  world.querySelectorAll('.tb-section').forEach(el=>el.remove());
  for(const [key,b] of Object.entries(v.layout))if(b.section){
    const section=document.createElement('div');section.className='tb-section';section.dataset.section=key;
    section.textContent=b.section;section.style.cssText=`left:${b.x}px;top:${b.y}px;width:${b.w}px`;
    const remove=document.createElement('button');remove.innerHTML=tbIcon('close');remove.ariaLabel='Usuń sekcję';
    remove.onclick=()=>tbLayoutChange(v,()=>delete v.layout[key]);if(!v.preview&&tbOwn(v,key))section.append(remove);world.append(section);
    placed.set(key,{...b,h:40});
  }
}
// Use the same four edge midpoints for the preview and the saved connection.
function tbRoute(a,b,boxes){
  const crosses=(x,y,u,v)=>boxes.some(q=>Math.min(x,u)<q.x+q.w&&Math.max(x,u)>q.x&&
    Math.min(y,v)<q.y+q.h&&Math.max(y,v)>q.y);
  const ports=q=>[
    [q.x,q.y+q.h/2,-1,0],[q.x+q.w,q.y+q.h/2,1,0],
    [q.x+q.w/2,q.y,0,-1],[q.x+q.w/2,q.y+q.h,0,1]
  ];
  const pairs=[];
  for(const start of ports(a))for(const end of ports(b)){
    const [x,y,dx,dy]=start,[u,v,ex,ey]=end;
    const distance=Math.abs(x-u)+Math.abs(y-v);
    if(dx===-ex&&dy===-ey&&(dx?y===v:x===u)&&(u-x)*dx+(v-y)*dy>0&&!crosses(x,y,u,v))
      return `M${x} ${y}L${u} ${v}`;
    pairs.push({start,end,distance});
  }
  let best=Infinity,route;
  const xs=[],ys=[];
  for(const q of boxes){xs.push(q.x-16,q.x+q.w+16);ys.push(q.y-16,q.y+q.h+16);}
  for(const {start:[x,y,dx,dy],end:[u,v,ex,ey],distance} of pairs.sort((a,b)=>a.distance-b.distance)){
    if(distance>=best)break;
    const facing=dx===-ex&&dy===-ey;
    const gap=(u-x)*dx+(v-y)*dy;
    const lead=facing&&gap>0?Math.min(14,gap/2):14;
    const p=x+dx*lead,r=y+dy*lead,s=u+ex*lead,t=v+ey*lead;
    function consider(mid){
      const line=[[x,y],[p,r],...mid,[s,t],[u,v]];
      let score=0,lastX=0,lastY=0;
      for(let i=1;i<line.length;i++){
        const [ax,ay]=line[i-1],[bx,by]=line[i];
        const vx=bx-ax,vy=by-ay;
        if(!vx&&!vy)continue;
        if(vx*lastX+vy*lastY<0)return;
        if(vx&&lastY||vy&&lastX)score+=48;
        score+=Math.abs(vx)+Math.abs(vy);
        if(score>=best)return;
        lastX=vx;lastY=vy;
      }
      for(let i=1;i<line.length;i++){
        if(crosses(...line[i-1],...line[i]))score+=10000;
        if(score>=best)return;
      }
      best=score;route=line;
    }
    consider([[p,t]]);consider([[s,r]]);
    if(distance+96>=best)continue;
    consider([[(p+s)/2,r],[(p+s)/2,t]]);
    consider([[p,(r+t)/2],[s,(r+t)/2]]);
    if(distance+96>=best)continue;
    for(const z of xs)consider([[z,r],[z,t]]);
    for(const z of ys)consider([[p,z],[s,z]]);
  }
  if(!route){
    const outside=Math.max(a.x+a.w,b.x+b.w)+16;
    route=[[a.x+a.w,a.y+a.h/2],[outside,a.y+a.h/2],[outside,b.y+b.h/2],[b.x+b.w,b.y+b.h/2]];
  }
  return 'M'+route.map(p=>p.join(' ')).join(' L');
}
const tbStroke={next:'',arrow:'',related:'2 4',depends:'7 4',blocks:'',from:'9 3 2 3',solves:'',reverse:''};
function tbTip(kind){
  switch(kind){
    case 'related':return '<circle cx="7" cy="6" r="3" fill="currentColor"/>';
    case 'blocks':return '<path d="M10 0v12M5 6h5" stroke="currentColor" stroke-width="2.8"/>';
    case 'solves':return '<circle cx="6" cy="6" r="6" fill="currentColor"/><path d="m2.8 6 2 2 4-4" stroke="white" fill="none" stroke-width="1.6"/>';
    case 'depends':return '<path d="M1 1l9 5-9 5" stroke="currentColor" fill="none" stroke-width="2"/>';
    case 'from':return '<path d="M0 6 6 1l6 5-6 5z" fill="currentColor"/>';
    default:return '<path d="M1 1 11 6 1 11Z" fill="currentColor"/>';
  }
}
function tbEdgeSample(kind){
  const color=tbColors[kind]||'currentColor';
  return `<svg class="tb-sample" viewBox="0 0 52 20" aria-hidden="true" style="color:${color}">
    <g transform="${kind==='reverse'?'translate(52 0) scale(-1 1)':''}"><path d="M3 10H43" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="${tbStroke[kind]||'none'}"/>
    <g transform="translate(39 4)">${tbTip(kind)}</g></g></svg>`;
}
function tbDraw(v){
  const svg=v.grid.parentElement.querySelector('.tb-wires');
  const boxes=[...v.placed.values()];
  const paths=v.hidden?'':v.edges.map(([a,b,kind],i)=>{
    const from=v.placed.get(a),to=v.placed.get(b);
    if(!from||!to)return '';
    const color=tbColors[kind]||tbColors.related;
    let path=tbRoute(from,to,boxes);
    // End the shaft inside the arrowhead, keeping its tip at the original port.
    let refX=11;
    if(kind==='arrow'||kind==='next'){
      const points=path.slice(1).split(/\s*L/);
      const [x,y]=points.at(-1).trim().split(/\s+/).map(Number);
      const [px,py]=points.at(-2).trim().split(/\s+/).map(Number);
      const length=Math.hypot(x-px,y-py);
      if(length>5){
        path=path.slice(0,path.lastIndexOf('L')+1)+(x+(px-x)*4/length)+' '+(y+(py-y)*4/length);
        refX=11-4*12/13;
      }
    }
    return `<marker id="${v.markerPrefix||'tw-arrow-'}${i}" viewBox="0 0 12 12" refX="${refX}" refY="6" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto-start-reverse" style="color:${color}">${tbTip(kind)}</marker>
      <g data-edge="${i}"><title>${escHtml(tbRelations[kind]||'Powiązanie')}</title><path d="${path}" stroke="transparent" stroke-width="14"/><path d="${path}" stroke="${color}" stroke-width="${kind==='blocks'?2.6:2}" stroke-linecap="round" stroke-dasharray="${tbStroke[kind]||'none'}" marker-end="url(#${v.markerPrefix||'tw-arrow-'}${i})" ${kind==='related'?`marker-start="url(#${v.markerPrefix||'tw-arrow-'}${i})"`:''}/></g>`;
  }).join('');
  if(svg.tbPaths!==paths){svg.innerHTML=paths;svg.tbPaths=paths;}
}
function tbPositionActions(v){
  if(!v.grid?.isConnected)return;
  v.grid.classList.toggle('tb-multiple',v.selected.length>1);
  if(v.focus)return;
  const frame=v.grid.closest('.tb-frame');
  const top=frame.closest('.tb-stage').querySelector('.tb-sheet-bar')?.offsetHeight|| (frame.closest('.tb-stage').querySelector('.tb-format-row')?72:5);
  for(const node of v.grid.querySelectorAll('.tw-work-unit:is(.selected,:focus-within,:has([data-work-card]))')){
    const box=v.placed?.get(node.dataset.workUnit);
    if(!box)continue;
    const bar=node.querySelector('.tb-card-actions');
    if(!bar)continue;
    const room=v.y+box.y*v.z-top-(node.querySelector('.tb-completed')?32*v.z:0)-(node.querySelector('.tb-note-heading')?30*v.z:0);
    node.classList.toggle('tb-actions-below',room<56&&v.y+(box.y+box.h)*v.z+58<frame.clientHeight);
    const center=v.x+(box.x+box.w/2)*v.z,margin=bar.offsetWidth/2+6;
    const shift=Math.max(margin,Math.min(frame.clientWidth-margin,center))-center;
    bar.style.setProperty('--tb-action-x',shift/v.z+'px');
    bar.style.setProperty('--tb-action-scale',String(1/v.z));
  }
}
function tbSetSelection(v,nodes,keys){
  v.selected=[...keys];
  for(const node of nodes)node.classList.toggle('selected',keys.has(node.dataset.workUnit));
  tbPositionActions(v);
}
function tbMarquee(v,frame,e){
  e.preventDefault();
  frame.closest('.tw-canvas-scroll').focus({preventScroll:true});
  if(!frame.isConnected)return;
  const nodes=twWorkUnits(v.grid),previous=new Set(v.selected);
  const base=e.shiftKey||e.ctrlKey||e.metaKey?previous:new Set();
  const candidates=nodes.map(n=>n.dataset.workUnit).filter(k=>v.placed.has(k)&&!v.layout[k]?.locked&&tbOwn(v,k));
  const start=tbPoint(v,e),box=document.createElement('div');
  box.className='tb-marquee';
  const events=new AbortController(),options={signal:events.signal};
  function move(ev){
    if(ev.pointerId!==e.pointerId)return;
    if(!box.isConnected){
      if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<5)return;
      frame.setPointerCapture(e.pointerId);
      frame.classList.add('selecting');
      frame.append(box);
    }
    const point=tbPoint(v,ev);
    const left=Math.min(start.x,point.x),right=Math.max(start.x,point.x);
    const top=Math.min(start.y,point.y),bottom=Math.max(start.y,point.y);
    Object.assign(box.style,{left:v.x+left*v.z+'px',top:v.y+top*v.z+'px',
      width:(right-left)*v.z+'px',height:(bottom-top)*v.z+'px'});
    const keys=new Set(base),groups=new Set();
    for(const k of candidates){
      const b=v.placed.get(k);
      if(!b||b.x>right||b.y>bottom||b.x+b.w<left||b.y+b.h<top)continue;
      keys.add(k);
      if(b.group)groups.add(b.group);
    }
    if(groups.size)for(const k of candidates)if(groups.has(v.layout[k]?.group))keys.add(k);
    tbSetSelection(v,nodes,keys);
  }
  function finish(cancel){
    events.abort();
    delete v.cancelMarquee;
    if(cancel||!box.isConnected)tbSetSelection(v,nodes,cancel?previous:base);
    if(box.isConnected||cancel){
      v.suppress=true;setTimeout(()=>v.suppress=false,0);
    }
    box.remove();frame.classList.remove('selecting');
    if(frame.hasPointerCapture(e.pointerId))frame.releasePointerCapture(e.pointerId);
  }
  v.cancelMarquee=()=>finish(true);
  window.addEventListener('pointermove',move,options);
  window.addEventListener('pointerup',ev=>{if(ev.pointerId===e.pointerId)finish(false);},options);
  window.addEventListener('pointercancel',ev=>{if(ev.pointerId===e.pointerId)finish(true);},options);
  frame.addEventListener('lostpointercapture',ev=>{if(ev.pointerId===e.pointerId)finish(true);},options);
  window.addEventListener('blur',v.cancelMarquee,options);
}
function tbImageSlot(data,key,layout,create=false){
  if(key==='materials')return data;
  if(key==='result')return create?(data.legacyResult||={}):data.legacyResult;
  const row=twWorkRow(data,key);
  if(['note','result','consultation','block','competency'].includes(row?.type))return row;
  if(create)return ((layout.imageSlots||={})[key]||={});
  return layout.imageSlots?.[key];
}
function tbPhotoDrop(v,key,unit){
  const {t}=twFindTask(v.id,v.tid),source=twWorkRow(t,key);
  if(!source?.boardImage||v.selected.length!==1||source.text||source.materialDocs?.length||
    !source.pliki?.every(tbPicture)||twActiveWorkDraft(v.id,v.tid)||v.edges.some(([a,b])=>a===key||b===key)||
    t.workLayout?.requiredForTask?.[key]||t.workLayout?.comments?.[key]?.length)return;
  return event=>{
    const target=document.elementsFromPoint(event.clientX,event.clientY)
      .map(node=>node.closest('[data-work-unit]')).find(node=>node&&node!==unit&&v.grid.contains(node));
    const k=target?.dataset.workUnit;
    if(!k||!tbOwn(v,k)||v.layout[k]?.locked)return;
    if(!k.startsWith('shared:')&&k!=='materials'&&k!=='description')return target;
  };
}
function tbEmbedPhoto(v,key,target,initial){
  const dest=target.dataset.workUnit;
  if(!tbOwn(v,key)||!tbOwn(v,dest))return;
  v.layout=initial.layout;
  tbChange(v,(task,layout)=>{
    const source=twWorkRow(task,key),row=tbImageSlot(task,dest,layout,true);
    (row.pliki||=[]).push(...source.pliki);
    const meta=twWorkRow(task,dest)||((task.workTileMetadata||={})[dest]||={});
    meta.edited=tbEditor();
    task.workElements=task.workElements.filter(item=>item!==source);
    for(const field of ['trackCompletion','completed','sharedBoxes'])if(layout[field])delete layout[field][key];
    delete v.layout[key];delete v.layout[dest].h;
    v.selected=[dest];
  },'Przeniesiono zdjęcie do kafelka');
}
function tbPointer(v,e){
  if(v.focus||!e.isPrimary||e.button>1||v.cancelMarquee)return;
  if(e.button===0&&e.target.closest('.tp-heading>small'))return;
  const el=e.target,frame=v.grid.closest('.tb-frame'),unit=el.closest('[data-work-unit]'),section=el.closest('[data-section]');
  const key=unit?.dataset.workUnit||section?.dataset.section;
  if(el.closest('.tb-rail,.tb-head,.tb-nav,.board-person-hover-card,.tb-card-actions,.tw-work-created a,.tw-work-created .tf-wait'))return;
  const middle=e.button===1;
  if(middle)e.preventDefault();
  else if(el.closest('[data-edge],.tb-steps button'))return;
  const pan=middle||v.tool==='pan'||v.present||(!key&&(v.tool!=='select'||v.source||!v.editable||e.pointerType==='touch'));
  if(!key&&!pan)return tbMarquee(v,frame,e);
  v.sortPoint=!pan&&v.tool==='select'&&el.closest('.tb-sort-step')?el.closest('[data-work-point]'):null;
  if(v.sortPoint)return;
  const handle=el.closest('[data-grab]')?.dataset.grab;
  const corner=el.closest('[data-corner]')?.dataset.corner||'se';
  const west=corner.includes('w'),north=corner.includes('n');
  const grab=pan?null:v.tool==='connect'&&unit&&v.editable?'link':handle;
  if(!pan&&(el.isContentEditable||el.closest('.tp-control,.tp-editor,.tp-option,.tp-voters,.tp-submit,.tp-add,.tp-propose,.tp-ballot button')))return;
  if(!grab&&!pan&&el.closest('.tb-split-line,.tb-sheet,[data-tb-ref],.tb-document,.tb-after:empty,input,textarea,select,summary,[contenteditable=true],[data-tb],.tw-action,.tb-formats,.re-date-picker,[data-work-card] [data-work-point]'))return;
  if(!pan&&!tbOwn(v,key)){
    if(unit&&!el.closest('a,button,input,textarea,select')){
      tbSetSelection(v,twWorkUnits(v.grid),new Set());
      unit.tabIndex=-1;unit.focus({preventScroll:true});
    }
    return;
  }
  if(!pan&&unit&&!grab&&!el.closest('a,button,.th-person,.tw-check input')){
    e.preventDefault();frame.closest('.tw-canvas-scroll').focus({preventScroll:true});
  }
  const nodes=twWorkUnits(v.grid).filter(node=>!node.hasAttribute('data-readonly'));
  if(!pan){
    const group=v.layout[key]?.group;
    if(e.shiftKey||e.ctrlKey||e.metaKey){
      v.selected=v.selected.includes(key)?v.selected.filter(k=>k!==key):[...v.selected,key];
    }else if(!v.selected.includes(key))v.selected=group?Object.keys(v.layout).filter(k=>v.layout[k].group===group&&tbOwn(v,k)):[key];
  }
  tbSetSelection(v,nodes,new Set(v.selected));
  if(!pan&&!grab&&(v.layout[key].locked||!v.selected.includes(key)))return;
  const initial=tbSnapshot(v),x=v.x,y=v.y,source=tbPoint(v,e);
  const photoDrop=!pan&&!grab&&unit?tbPhotoDrop(v,key,unit):null;
  const world=v.grid.parentElement;
  const guide=document.createElement('div');guide.className='tb-guide';
  let active=false;
  const move=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const mx=ev.clientX-e.clientX,my=ev.clientY-e.clientY;
    if(!active&&Math.hypot(mx,my)<5)return;
    if(!active){
      frame.setPointerCapture(e.pointerId);active=v.dragging=true;
      unit?.classList.add('moving');frame.classList.add('moving');world.append(guide);
    }
    if(pan){v.x=x+mx;v.y=y+my;tbTransform(v);return;}
    let dx=mx/v.z,dy=my/v.z;
    const box=initial.layout[key],current=v.placed.get(key);
    if(grab==='link'){
      const target=tbDropTarget(nodes,unit,ev);
      for(const node of nodes)node.classList.toggle('tb-target',node===target);
      if(!guide.firstChild){
        guide.innerHTML='<svg class="tb-wires" aria-hidden="true"><marker id="tb-preview-tip" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto"><path fill="var(--p600)" d="M1 1 11 6 1 11Z"/></marker><path stroke="var(--p600)" marker-end="url(#tb-preview-tip)"/></svg>';
      }
      const to=target&&v.placed.get(target.dataset.workUnit);
      const pointer={x:source.x+dx,y:source.y+dy,w:0,h:0};
      guide.firstChild.lastChild.setAttribute('d',tbRoute(current,to||pointer,[...v.placed.values()]));
      return;
    }
    if(grab==='resize'){
      if(!tbOwn(v,key))return;
      const b=v.layout[key];
      const photo=unit.classList.contains('tb-photo-unit');
      const dw=west?-dx:dx,dh=north?-dy:dy;
      const delta=photo&&Math.abs(dh)>Math.abs(dw)?dh*photoRatio:dw;
      b.w=Math.max(minWidth,box.w+Math.round(delta));
      if(photo)delete b.h;
      else b.h=Math.max(200,startHeight+Math.round(dh));
      unit.style.width=b.w+'px';
      if(!photo&&unit.dataset.workType!=='table')unit.style.setProperty('--tb-min-height',b.h+'px');
      const height=unit.offsetHeight;
      if(!photo)tbPaintPaper(unit,twFindTask(v.id,v.tid).t.workLayout?.typography?.[key]?.paper);
      b.x=box.x+(west?box.w-b.w:0);
      b.y=box.y+(north?startHeight-height:0);
      unit.style.left=b.x+'px';unit.style.top=b.y+'px';
      Object.assign(current,b,{h:height});
    }else{
      if(photoDrop){
        const hit=photoDrop(ev);
        unit.classList.toggle('tb-embedding',!!hit);
        for(const node of nodes)node.classList.toggle('tb-image-target',node===hit);
      }
      [dx,dy]=tbSnap(v,key,box,dx,dy,guide,ev.altKey);
      for(const n of [...nodes,...world.querySelectorAll('.tb-section')]){
        const k=n.dataset.workUnit||n.dataset.section,b=initial.layout[k];
        if(!v.selected.includes(k)||!b||b.locked||!tbOwn(v,k))continue;
        const pos={x:Math.round((b.x+dx)*2)/2,y:Math.round((b.y+dy)*2)/2};
        Object.assign(v.layout[k],pos);Object.assign(v.placed.get(k),pos);
        n.style.left=pos.x+'px';n.style.top=pos.y+'px';
      }
    }
    if(!v.drawFrame)v.drawFrame=requestAnimationFrame(()=>{
      v.drawFrame=null;
      if(v.grid.isConnected&&!v.focus)tbDraw(v);
    });
  };
  const photoSurface=grab==='resize'&&unit?.querySelector('.tb-cropped,.tb-image img');
  const photoRatio=photoSurface?.offsetHeight?photoSurface.offsetWidth/photoSurface.offsetHeight:1;
  const startHeight=unit?.offsetHeight||0,minWidth=grab==='resize'?tbMinWidth(unit):242;
  const end=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);
    if(!active)return;
    const photoTarget=photoDrop&&ev.type==='pointerup'&&photoDrop(ev);
    for(const node of nodes)node.classList.remove('tb-target','tb-image-target','tb-embedding');
    cancelAnimationFrame(v.drawFrame);v.drawFrame=null;
    guide.remove();unit?.classList.remove('moving');frame.classList.remove('moving');v.dragging=false;
    v.suppress=true;setTimeout(()=>v.suppress=false,0);
    if(ev.type==='pointercancel'){v.layout=initial.layout;v.x=x;v.y=y;}
    else if(photoTarget)return tbEmbedPhoto(v,key,photoTarget,initial);
    else if(grab==='link'&&!pan){
      const target=tbDropTarget(nodes,unit,ev);
      if(target)tbLink(v,key,target.dataset.workUnit,ev,true);
      else if(v.grid.isConnected)tbChooseSource(v,key);
    }else if(!pan)tbRemember(v,initial);
    twCanvasPlace(v.grid);tbStore(v);
  };
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
}

function twCheckDrag(event,el){
  const parent=el.parentElement;
  parent.twDragged=el;
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',el.dataset.workPoint);
  el.ondragend=()=>{parent.twDragged=null;};
}
function twCheckDrop(event,el,id,tid,key){
  event.preventDefault();
  const parent=el.parentElement,source=parent.twDragged;
  if(!source||source===el)return;
  const {idea,t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  if(!twCanLiveWork(idea,t))return;
  const data=draft?.data||t;
  if(!twOwnTile(t,key,data))return;
  const rows=key==='checklist'?data.checklist:twWorkRow(data,key)?.rows;
  if(!rows)return;
  const from=rows.findIndex(r=>String(r.id)===source.dataset.workPoint),to=rows.findIndex(r=>String(r.id)===el.dataset.workPoint);
  if(from<0||to<0)return;
  const v=twCanvasState(id,tid),entry=!draft&&v&&tbSnapshot(v,true);
  if(draft)twRememberWorkEdit(id,draft);
  rows.splice(to,0,rows.splice(from,1)[0]);
  if(entry)tbRemember(v,entry);
  if(draft)twRefresh(id);
  else twWorkChanged(idea,t,null,'Zmieniono kolejność kroków');
}
function twCheckAttrs(args,row){
  return `data-work-point="${escAttr(row.id)}" draggable="true" ondragstart="twCheckDrag(event,this)" ondragover="event.preventDefault()" ondrop="twCheckDrop(event,this,${args})"`;
}


// Directed sequencing is separate from informational links.
function tbPrerequisite([a,b,kind]){
  if(['next','blocks'].includes(kind))return [a,b];
  if(kind==='depends')return [b,a];
  return null;
}
function tbFlowCycle(edges,a,b,kind){
  const pair=tbPrerequisite([a,b,kind]);
  if(!pair)return false;
  const [start,end]=pair,queue=[end],seen=new Set();
  while(queue.length){
    const node=queue.pop();
    if(node===start)return true;
    if(seen.has(node))continue;
    seen.add(node);
    for(const edge of edges){
      const p=tbPrerequisite(edge);
      if(p?.[0]===node)queue.push(p[1]);
    }
  }
  return false;
}
function tbRole(idea,skill){
  return idea.roleRequirements?.find(r=>r.role===skill||r.skills?.some(s=>s.name===skill));
}
function tbRoleVote(idea,skill){
  return idea.votes?.find(r=>r.open&&r.kind==='role'&&r.roleData?.role===skill);
}
function tbBooking(idea,row){
  return idea.resourceReservations?.find(r=>r.id===row?.reservationId);
}
// Board progress and task closure must use the same domain states, even off the board.
function tbCompletion(idea,t,key,type,row,layout){
  const optional=type==='description'||type==='table'||type==='note'||type==='deadline'||(type==='competency'&&!row?.teamNeed);
  const required=type==='block'||!!layout.requiredForTask?.[key];
  const tracked=!optional||required||!!(layout.trackCompletion?.[key]??layout.completed?.[key]);
  let done=false;
  switch(type){
    case 'checklist':{
      const steps=key==='checklist'?t.checklist:row?.rows;
      done=!!steps?.length&&steps.every(step=>step.done);
      break;
    }
    case 'resources':{
      const refs=row?row.resources||[]:[t,...(t.fazy||[])].flatMap(work=>work.resources||[]);
      if(row?.reservationId)done=tbBooking(idea,row)?.status==='confirmed';
      else done=refs.length>0&&refs.every(ref=>{
        const matches=r=>String(r.id)===String(ref.id);
        if(ref.kind==='resource')return idea.sharedResources?.some(matches);
        const need=idea.materialResources?.find(matches);
        return need&&resourceWorkspaceNeedStatus(idea,need).key==='ready';
      });
      break;
    }
    case 'result':done=(row||t.legacyResult)?.review?.state==='accepted';break;
    case 'block':done=!!row?.resolved;break;
    case 'consultation':done=!!row?.closed;break;
    case 'poll':done=!!row&&tpClosed(row);break;
    case 'task':done=!!idea.tasks.find(other=>'shared:task:'+other.id===key)?.ukonczone;break;
    default:
      if(type==='competency'&&row?.teamNeed){
        const role=tbRole(idea,row.skillName);
        done=!!role&&!!roleStatus(role);
      }else done=tracked&&!!layout.completed?.[key];
  }
  return {tracked,required,optional,done,manual:optional&&tracked};
}
function twPendingRequirement(idea,t){
  const layout=t.workLayout||{};
  if(t.workElements?.some(row=>row.type==='block'&&!row.resolved))return 'Najpierw rozwiąż aktywne blokady.';
  const legacy={materials:'note',links:'note',resources:'resources',checklist:'checklist',result:'result'};
  for(const [key,required] of Object.entries(layout.requiredForTask||{})){
    if(!required||t.workHiddenTiles?.includes(key))continue;
    const row=twWorkRow(t,key),type=row?.type||legacy[key];
    if(!type||!Object.hasOwn(twWorkModuleTypes,type))continue;
    if(!tbCompletion(idea,t,key,type,row,layout).done){
      const title=row?.name||t.workTileTitles?.[key]||twWorkModuleTypes[type][0];
      return 'Nie można zakończyć zadania. Wymagany element „'+title+'” nie jest ukończony.';
    }
  }
  return '';
}
function tbFlowState(idea,t,types,titles,layout,edges,rows){
  const states=new Map();
  for(const [key,type] of types){
    const row=rows.find(r=>'module:'+r.id===key);
    const completion=tbCompletion(idea,t,key,type,row,layout);
    if(key.startsWith('shared:')&&type==='deadline'){
      for(const owner of idea.tasks){
        const source=owner.workElements?.find(r=>'shared:'+owner.id+':'+r.id===key);
        if(source){
          const origin=tbCompletion(idea,owner,'module:'+source.id,type,source,owner.workLayout||{});
          Object.assign(completion,{done:origin.done,tracked:origin.tracked,manual:false,optional:false});
          break;
        }
      }
    }
    states.set(key,{type,...completion,title:titles.get(key),needs:[],next:[]});
  }
  for(const edge of edges){
    const p=tbPrerequisite(edge);
    if(!p)continue;
    const [a,b]=p;
    states.get(a).next.push(b);
    states.get(b).needs.push(a);
  }
  // Propagate wait states through the whole chain, including legacy cycles.
  const ready=new Set();
  for(let size=-1;size!==ready.size;){
    size=ready.size;
    for(const [k,s] of states)if((!s.tracked||s.done)&&s.needs.every(n=>ready.has(n)))ready.add(k);
  }
  for(const [k,s] of states){
    s.wait=s.needs.filter(n=>!ready.has(n));
    s.label=s.wait.length?'Czeka':!s.tracked?'Informacja':s.done?'Gotowe':s.type==='block'?'Blokada':s.type==='resources'?'Brak zasobu':'Do zrobienia';
    s.state=s.wait.length?'waiting':!s.tracked?'info':s.done?'done':'open';
  }
  return states;
}
function tbFlowBadge(v,key,editable,editing,layout,row){
  const state=v.flow.get(key);
  if(!state)return {badge:'',action:''};
  const waiting=state.wait.map(n=>v.flow.get(n).title).join(', ');
  const info=waiting?`<button type="button" class="tf-wait" data-tb="requirements" ${twHint('Czeka na '+waiting)}>Czeka na ${escHtml(waiting)}</button>`:'';
  const label=state.done?'Otwórz ponownie':'Oznacz jako gotowe';
  const action=editable&&state.manual&&(!editing||state.done)?`<button type="button" class="tf-finish" data-tb="finishStep" aria-pressed="${!!state.done}" ${twHint(label)} ${state.wait.length&&!state.done?'disabled':''}>${tbIcon('check')}</button>`:'';
  const actor=state.manual?layout.completed?.[key]:row?.review?.state==='accepted'?row.review:row?.completion;
  const name=actor?.by?.trim().split(/\s+/)||[];
  const by=name.length>1?name[0]+' '+name.at(-1)[0]+'.':name[0];
  const date=actor?.at&&new Date(actor.at);
  const detail=[by,date&&Number.isFinite(+date)&&date.toLocaleDateString('pl-PL',{day:'numeric',month:'short'})].filter(Boolean).join(' · ');
  const stamp=state.done&&state.type!=='poll'?`<div class="tb-completed">${tbIcon('check')} Zakończone${detail?`<small>${escHtml(detail)}</small>`:''}</div>`:'';
  return {action,stamp,badge:info?`<div class="tf-status">${info}</div>`:''};
}
function tbFlowSummary(v){
  const states=[...v.flow.values()].filter(s=>s.tracked);
  if(!v.flow.size)return '';
  const done=states.filter(s=>s.done).length;
  if(!states.length)return `<button type="button" data-tb="flow" class="tf-summary" aria-label="Kolejność pracy">${tbIcon('next')}<span>Kolejność pracy</span></button>`;
  return `<button type="button" data-tb="flow" class="tf-summary" aria-label="Kolejność pracy · ${done} z ${states.length} gotowe">
    ${tbIcon('next')}<span>Kolejność pracy</span> <b>${done}/${states.length}</b></button>`;
}
function tbFlowMenu(v,button,key){
  const levels=tbSequence(v);
  const list=key?v.flow.get(key).needs:[...v.flow.keys()].sort((a,b)=>{
    const rank=k=>({open:0,waiting:1,done:2,info:3})[v.flow.get(k).state];
    return (levels.get(a)??Infinity)-(levels.get(b)??Infinity)||rank(a)-rank(b);
  });
  tbMenu(button,[...(!key&&!v.focus&&v.editable?[['Ułóż według kolejności',()=>tbArrangeFlow(v),'arrange']]:[]),...list.map(k=>{
    const s=v.flow.get(k);
    const status=s.wait.length?'Czeka na '+s.wait.map(n=>v.flow.get(n).title).join(', '):s.label;
    return [(levels.has(k)?(levels.get(k)+1)+'. ':'')+s.title+' · '+status+(s.required?' · Wymagany':''),()=>twCanvas(v.id,v.tid,'focus',k),s.done?'check':s.wait.length?'clock':'next'];
  })],list.length>6);
}
function tbFinishStep(v,key){
  if(!tbOwn(v,key))return;
  const state=v.flow.get(key);
  if(!state?.manual||state.wait.length&&!state.done)return;
  tbChange(v,(t,layout)=>{
    if(state.done)delete layout.completed[key];
    else (layout.completed||={})[key]=tbEditor();
  },state.done?'Ponownie otwarto krok':'Ukończono krok');
}
function tbEditor(){return {by:MY_NAME,actorId:twWorkActorId(MY_NAME),at:new Date().toISOString()};}
function tbStageEditor(idea,task,row,args){
  const role=tbRole(idea,row.skillName),vote=tbRoleVote(idea,row.skillName);
  const title=row.skillName||'Wybierz kompetencję';
  const products=availableTasksForWorkResult(idea).filter(t=>idea.outcomes?.some(o=>o.taskIds?.includes(t.id)));
  const selected=products.find(t=>t.id===row.productId);
  return `<div class="tf-stage">
    <button class="tw-link" type="button" onclick="tbPickSkill(this,${args})">${tbIcon('competency')} ${escHtml(title)}</button>
    ${twTextField(args,'text','Co trzeba zrobić?',row.text)}
    ${twTextField(args,'output','Oczekiwany produkt lub efekt',row.output)}
    ${products.length?`<button type="button" class="tw-link" onclick="tbPickProduct(this,${args})">${tbIcon('result')} ${escHtml(selected?twTitle(selected):'Powiąż produkt projektu')}</button>`:''}
    ${row.skillName?`<label class="tf-team"><input type="checkbox" ${row.teamNeed?'checked':''} onchange="tbTeamFlag(this,${args})">
    ${role?'Powiąż z potrzebą zespołu':vote?'Powiąż ze zgłoszoną potrzebą':isPrivateIdeaDraft(idea)?'Dodaj potrzebę do szkicu zespołu':'Zgłoś potrzebę zespołu do głosowania po zapisaniu'}</label>`:''}
    ${row.teamNeed&&!role&&!vote?`<label>Poziom kompetencji<select onchange="twWorkDraftField(${args},'level',Number(this.value))">${SKILL_TIERS.map(({n})=>`<option value="${n}" ${n===row.level?'selected':''}>P${n}</option>`).join('')}</select></label>`:''}
    ${twWorkMaterialsEditor(idea,task,row,args)}
  </div>`;
}
function tbStageSet(id,tid,key,values){
  const ctx=twWorkDraftContext(id,tid);
  if(!ctx||!twOwnTile(ctx.t,key,ctx.draft.data))return;
  const row=twWorkRow(ctx.draft.data,key);
  if(!row)return;
  twRememberWorkEdit(id,ctx.draft);Object.assign(row,values);twRefresh(id);
}
function tbTeamFlag(el,id,tid,key){tbStageSet(id,tid,key,{teamNeed:el.checked});}
function tbPickSkill(button,id,tid,key){
  const {idea}=twFindTask(id,tid);
  const names=new Set([...(idea.roleRequirements||[]).flatMap(r=>r.skills?.map(s=>s.name)||[r.role]),
    ...(idea.votes||[]).filter(r=>r.open&&r.kind==='role').map(r=>r.roleData?.role),
    ...projectCapabilityCatalog().map(c=>c.name)]);
  tbMenu(button,[...names].filter(Boolean).map(name=>{
    const role=tbRole(idea,name),pending=tbRoleVote(idea,name);
    return [name+(role?' · '+(roleStatus(role)?'Obsadzona':'Szukamy'):pending?' · Zgłoszona':''),()=>tbStageSet(id,tid,key,{skillName:name,level:1,teamNeed:!!role||!!pending}),'competency'];
  }),true);
}
function tbPickProduct(button,id,tid,key){
  const {idea}=twFindTask(id,tid);
  tbMenu(button,[['Bez produktu',()=>tbStageSet(id,tid,key,{productId:null})],...availableTasksForWorkResult(idea)
    .filter(t=>idea.outcomes?.some(o=>o.taskIds?.includes(t.id)))
    .map(t=>[twTitle(t),()=>tbStageSet(id,tid,key,{productId:t.id}),'result'])],true);
}
function tbStageView(idea,t,row,editable){
  const role=tbRole(idea,row.skillName),product=idea.tasks.find(task=>task.id===row.productId);
  const status=role?roleStatus(role)?'Obsadzona':'Szukamy osoby':tbRoleVote(idea,row.skillName)?'Głosowanie w toku':'Brak aktywnego zgłoszenia';
  return `<div class="tf-stage"><strong>${escHtml(row.skillName)}</strong>
    ${row.teamNeed?`<small>${status}${role?.filledBy?.length?' · '+escHtml(role.filledBy.join(', ')):''}</small>`:''}
    <p data-tb-text="text">${escHtml(row.text||'')}</p>
    ${row.output?`<div class="tf-output">${tbIcon('result')}<span data-tb-text="output">${escHtml(row.output)}</span></div>`:''}
    ${product?twTaskAnchor(idea,product,'Produkt projektu'):''}
    ${editable&&!product&&!isPrivateIdeaDraft(idea)&&!taskAlreadyHasWorkResult(idea,t.id)&&!overviewDraft(idea)?`<button type="button" class="tw-link" onclick="tbProductProposal(${twArgs(idea.id,t.id,row.id)})">Zaproponuj zadanie jako produkt projektu</button>`:''}
    ${twAttachments(idea,t,row)}
    ${editable&&row.output?`<button type="button" class="tw-link" onclick="tbStageResult(${twArgs(idea.id,t.id,row.id)})">Dodaj rezultat</button>`:''}</div>`;
}
function tbStageResult(id,tid,rid){
  const v=twCanvasState(id,tid),{idea,t}=twFindTask(id,tid),key='module:'+rid,row=twWorkRow(t,key);
  if(!row||!twOwnTile(t,key)||!twCanLiveWork(idea,t)||twActiveWorkDraft(id,tid))return;
  if(v){
    const box=v.placed?.get(key);
    if(box)v.spawn={x:box.x+box.w+64,y:box.y};
  }
  twCreateModule(id,tid,'result');
  const draft=twActiveWorkDraft(id,tid);
  if(!draft)return;
  const next=draft.data.workElements.at(-1);
  next.name=row.output.slice(0,100);next.text=row.output;
  (draft.data.layout.connections||=[]).push([key,'module:'+next.id,'next']);
  twRefresh(id);
  if(v)tbZoom(v,'fit');
}
function tbCatalog(v,button,key){
  const {idea,t}=twFindTask(v.id,v.tid);
  const rows=resourceWorkspaceCatalogRows({catalogQuery:''});
  if(!rows.length)return toast('Katalog jest pusty.','warn');
  tbMenu(button,rows.map(r=>[[r.name,r.location,catalogStatusMeta(r).label].filter(Boolean).join(' · '),()=>{
    twDialog('Rezerwacja z katalogu',`<b>${escHtml(r.name)}</b><small>${escHtml([r.location,r.description].filter(Boolean).join(' · ').slice(0,260))}</small>
      <label>Od<input type="datetime-local" name="from" required></label>
      <label>Do<input type="datetime-local" name="to" required></label>
      <label>Cel<textarea name="purpose" maxlength="800" required>${escHtml(twTitle(t))}</textarea></label>
      <small>Zapisanie kafelka wyśle prośbę o rezerwację. Termin potwierdza właściciel.</small>`,'Dodaj do zadania',fields=>{
      const draft=twActiveWorkDraft(v.id,v.tid),row=draft&&twWorkRow(draft.data,key);
      if(!row||!tbOwn(v,key))return;
      const need=row.resources?.[0];
      const data={catalogId:r.id,...fields,purpose:fields.purpose.trim(),needId:need?.kind==='material'&&idea.materialResources?.some(n=>String(n.id)===need.id)?need.id:null};
      tbBookingRecord(idea,t,data);
      tbStageSet(v.id,v.tid,key,{pendingNeed:null,pendingBooking:data,resources:data.needId?[need]:[],reservationId:null});
    });
  },'resources']),true);
}
function tbBookingRecord(idea,t,d){
  const resource=catalogResources.find(r=>r.id===d.catalogId);
  if(!resource||!isActiveProjectMember(idea))throw Error('Zasób jest niedostępny.');
  if(!d.purpose||!d.from||!d.to||d.from>=d.to)throw Error('Sprawdź termin i cel rezerwacji.');
  if(ideas.some(i=>i.resourceReservations?.some(r=>r.catalogId===d.catalogId&&r.status==='confirmed'&&resourceWorkspaceOverlap(r,d))))throw Error('Ten termin jest zajęty.');
  return {...d,id:'rr'+crypto.randomUUID(),taskId:t.id,resourceName:resource.name,by:MY_NAME,status:'pending',createdAt:new Date().toISOString()};
}
function tbBookLabel(record){
  if(!record)return '';
  const status={confirmed:'Potwierdzona',pending:'Oczekuje na potwierdzenie',cancelled:'Anulowana',rejected:'Odrzucona'};
  return `<div class="tf-book"><b>${escHtml(record.resourceName)}</b><span>${escHtml(status[record.status]||record.status)}</span>
    <small>${escHtml(record.from.replace('T',' '))} – ${escHtml(record.to.replace('T',' '))}</small></div>`;
}
function tbToggleDiscussion(id,tid,rid){
  const {idea,t}=twFindTask(id,tid),key='module:'+rid;
  if(!twCanLiveWork(idea,t)||!twOwnTile(t,key)||twActiveWorkDraft(id,tid))return;
  const row=twWorkRow(t,key);
  if(!['poll','consultation'].includes(row?.type)||row.incomplete)return;
  if(row.type==='poll'){
    if(row.archived)return;
    const closed=tpClosed(row);
    if(closed&&tpExpired(row))delete row.endsAt;
    row.closed=!closed;
  }else row.closed=!row.closed;
  row.edited=tbEditor();row.completion=row.closed?row.edited:null;
  const subject=row.type==='poll'?'sondaż':'konsultację';
  twWorkChanged(idea,t,null,(row.closed?'Zakończono ':'Wznowiono ')+subject);
}


// Use one nearest alignment per axis. Prefer connected midpoints on both axes.
function tbSnap(v,key,box,dx,dy,guide,bypass){
  guide.replaceChildren();
  if(bypass)return [dx,dy];
  const rect={...v.placed.get(key),x:box.x+dx,y:box.y+dy};
  const guides=[];
  const linked=new Set(v.edges.flatMap(([a,b])=>a===key?[b]:b===key?[a]:[]));
  for(const [axis,size,cross,extent] of [['x','w','y','h'],['y','h','x','w']]){
    let best;
    for(const [k,q] of v.placed){
      if(v.selected.includes(k)||q.section)continue;
      const gap=Math.max(0,rect[cross]-q[cross]-q[extent],q[cross]-rect[cross]-rect[extent])*v.z;
      if(gap>320&&!linked.has(k))continue;
      for(const ratio of [0,1,.5]){
        const value=q[axis]+q[size]*ratio,offset=value-rect[axis]-rect[size]*ratio;
        const distance=Math.abs(offset)*v.z;
        const mid=ratio===.5&&gap>0&&!rect.section;
        const connected=mid&&linked.has(k);
        if(distance>(connected?9:mid?7:5)||gap>320&&!connected)continue;
        const score=distance+Math.min(1,gap/500)-(connected?20:mid?9:0);
        if(!best||score<best.score)best={score,offset,q,value,ratio};
      }
    }
    if(!best)continue;
    rect[axis]+=best.offset;
    guides.push({axis,size,cross,extent,...best});
  }
  // Draw only after both axes have snapped. Keep a one-screen-pixel stroke outside the tile.
  const stroke=1/v.z;
  for(const {axis,size,cross,extent,q,value,ratio} of guides){
    const center=ratio===.5&&rect[size]!==q[size];
    const start=center?Math.min(q[cross]+q[extent],rect[cross]+rect[extent]):Math.min(q[cross],rect[cross]);
    const end=center?Math.max(q[cross],rect[cross]):Math.max(q[cross]+q[extent],rect[cross]+rect[extent]);
    if(end<=start)continue;
    // Equal-size tiles share both edges. Prefer the leading edge over a line through their text.
    const at=center?value-stroke/2:ratio===1?value:q[axis]-stroke;
    const line=document.createElement('i');
    line.style[axis==='x'?'left':'top']=at+'px';
    line.style[axis==='x'?'top':'left']=start+'px';
    line.style[axis==='x'?'width':'height']=stroke+'px';
    line.style[axis==='x'?'height':'width']=(end-start)+'px';
    guide.append(line);
  }
  return [rect.x-box.x,rect.y-box.y];
}
function tbSequence(v){
  const level=new Map();
  for(let size=-1;size!==level.size;){
    size=level.size;
    for(const [key,state] of v.flow){
      if(!level.has(key)&&state.needs.every(k=>level.has(k)))
        level.set(key,Math.max(0,...state.needs.map(k=>level.get(k)+1)));
    }
  }
  return level;
}
function tbArrangeFlow(v){
  if(v.focus||!v.placed)return;
  const levels=tbSequence(v);
  if(levels.size!==v.flow.size)return toast('Najpierw rozłącz cykliczne zależności.','warn');
  const fixed=[],columns=[];
  for(const [key,b] of v.placed){
    if(b.section||b.locked||!tbOwn(v,key))fixed.push(b);
    else (columns[levels.get(key)]||=[]).push(key);
  }
  // Reserve the tallest tile in each row so adjacent columns share a centerline.
  const heights=[];
  columns.forEach(keys=>keys.forEach((key,i)=>{heights[i]=Math.max(heights[i]||0,v.placed.get(key).h);}));
  tbLayoutChange(v,()=>{
    let x=0;
    for(const keys of columns){
      if(!keys?.length)continue;
      let rowTop=0;
      for(const [i,key] of keys.entries()){
        const b=v.placed.get(key),inset=(heights[i]-b.h)/2;
        let y=rowTop+inset;
        for(const parent of v.flow.get(key).needs){
          const p=v.layout[parent];
          if(p)x=Math.max(x,p.x+p.w+78);
        }
        let overlap;
        while((overlap=fixed.find(p=>x+b.w+32>p.x&&x<p.x+p.w+32&&y+b.h+32>p.y&&y<p.y+p.h+32)))y=overlap.y+overlap.h+38;
        Object.assign(v.layout[key],{x,y});
        rowTop=y-inset+heights[i]+40;
      }
      x+=Math.max(...keys.map(k=>v.placed.get(k).w))+90;
    }
    v.fitTasks=true;
  });
}
function tbRespondPoll(v,button){
  const {t}=twFindTask(v.id,v.tid);
  const polls=t.workElements.filter(r=>r.type==='poll'&&!r.incomplete&&!tpClosed(r));
  if(!polls.length)return twRefresh(v.id);
  tbMenu(button,polls.map(row=>[row.text,()=>tbGoToSheet(v,'module:'+row.id),'poll']));
}


function tbProductProposal(id,tid,rid){
  const {idea,t}=twFindTask(id,tid);
  if(!twCanLiveWork(idea,t)||!twOwnTile(t,'module:'+rid)||!requireProjectMemberPermission(idea,'dodawać produkty projektu'))return;
  twDialog('Produkt projektu',`<p>Zespół zagłosuje, czy oznaczyć zadanie „${escHtml(twTitle(t))}” jako produkt projektu.</p>`,'Rozpocznij głosowanie',()=>{
    if(!twCanLiveWork(idea,t)||!twOwnTile(t,'module:'+rid)||isPrivateIdeaDraft(idea)||overviewDraft(idea)||twActiveWorkDraft(id,tid))return;
    if(taskAlreadyHasWorkResult(idea,tid))throw Error('Zadanie jest już produktem lub trwa głosowanie.');
    publishTaskProduct(idea,t);
    twRefresh(id);toast('Zgłoszono produkt do głosowania.','ok');
  });
}

// Task gallery. Tabs and framing follow the same account and idea as the canvas layout.
const tgLimit=240;
function tgSummary(t){
  return (t.workspaceSummary??(t.opis||t.desc||'')).slice(0,tgLimit);
}
function tgCanDescribe(idea,t){
  return !!t&&!t.ukonczone&&twCanChange(idea,t)&&(!t.createdBy||twIsCreator(t));
}
function tgDescription(idea,t){
  const text=tgSummary(t);
  return `<section class="tw-work-tile tg-description" data-work-kind="description" data-tone="violet">
    <strong>${tbIcon('note')} Opis zadania <small>${text.length} / ${tgLimit}</small></strong>
    <textarea aria-label="Opis zadania" rows="2" maxlength="${tgLimit}" placeholder="Krótko opisz cel zadania…" ${tgCanDescribe(idea,t)?`oninput="tgUpdate(this,${twArgs(idea.id,t.id)})"`:'readonly'}>${escHtml(text)}</textarea>
    ${twWorkCreatedMarkup(t)}</section>`;
}
function tgUpdate(field,id,tid){
  const {idea,t}=twFindTask(id,tid);
  if(!tgCanDescribe(idea,t))return;
  const value=field.value.slice(0,tgLimit);
  // Retain long pre-existing descriptions and files in the detailed view.
  if((t.opis||t.desc||'').length>tgLimit)t.workspaceSummary=value;
  else {t.opis=t.desc=value;delete t.workspaceSummary;}
  field.previousElementSibling.querySelector('small').textContent=value.length+' / '+tgLimit;
  const panel=twRoot(id)?.querySelector('.tb-body aside p');
  if(panel)panel.textContent=t.opis||t.desc||'';
  queuePersistence();
}
function tgTabs(id){return twLoad(id,'galleryGroups',[]);}
function tgSaveTabs(id,tabs,active){
  if(!twStore(id,'galleryGroups',tabs))throw Error('Nie udało się zapisać zakładek.');
  twFilter(id,'galleryTab',active);
}
function tgEditTab(id,key='',tid=null){
  const tabs=tgTabs(id),tab=tabs.find(g=>g.id===key);
  twDialog(tab?'Edytuj zakładkę':'Nowa zakładka',`<label>Nazwa zakładki<input autofocus required maxlength="36" name="name" value="${escAttr(tab?.name||'')}"></label>
    <small>Zakładka jest widoczna tylko dla Ciebie. Zadania dodasz przez ich menu.</small>`,'Zapisz',({name})=>{
    name=name.trim();
    if(!name||['Wszystkie','Moje','W toku','Zakończone',...tabs.filter(g=>g!==tab).map(g=>g.name)].some(n=>n.toLowerCase()===name.toLowerCase()))throw Error('Wpisz inną nazwę zakładki.');
    const group=tab||{id:crypto.randomUUID(),ids:tid==null?[]:[String(tid)]};
    group.name=name;
    if(!tab)tabs.push(group);
    tgSaveTabs(id,tabs,group.id);
  });
}
function tgTabMenu(btn,id,key){
  tbMenu(btn,[['Zmień nazwę',()=>tgEditTab(id,key),'edit'],['Usuń zakładkę',()=>twDialog('Usuń zakładkę','<p>Wszystkie zadania pozostaną w galerii.</p>','Usuń',()=>tgSaveTabs(id,tgTabs(id).filter(g=>g.id!==key),'all')),'trash']]);
}
function tgAssign(id,tid){
  const tabs=tgTabs(id),key=String(tid);
  if(!tabs.length)return tgEditTab(id,'',tid);
  twDialog('Zakładki zadania',`<div class="tg-members">${tabs.map((g,i)=>`<label><input type="checkbox" name="g${i}" ${g.ids.includes(key)?'checked':''}>${escHtml(g.name)}</label>`).join('')}</div>`,'Zastosuj',values=>{
    tabs.forEach((g,i)=>{
      g.ids=g.ids.filter(item=>item!==key);
      if(values['g'+i])g.ids.push(key);
    });
    tgSaveTabs(id,tabs,taskWorkspaceState(id).galleryTab);
  });
}
function tgOpen(id,tid){
  const ui=taskWorkspaceState(id);
  ui.modalTask='';ui.selected=tid;
  delete ui.historyTask;delete ui.createTask;delete ui.editTask;
  twCanvas(id,tid,'open');
}
function tgActions(btn,id,tid){
  tbMenu(btn,[
    ['Otwórz przestrzeń pracy',()=>tgOpen(id,tid),'expand'],
    ['Zmień okładkę',()=>tgCoverEditor(id,tid),'picture'],
    ['Dodaj do zakładek',()=>tgAssign(id,tid),'plus'],
    ['Szczegóły zadania',()=>twOpenTask(id,tid,btn),'task']
  ]);
}

function tgGallery(idea,state,view,rows){
  const id=idea.id,tabs=[
    ['all','Wszystkie',rows],
    ['mine','Moje',rows.filter(t=>taskWorkspacePeople(t).includes(MY_NAME)||t.createdBy===MY_NAME)],
    ['progress','W toku',rows.filter(t=>taskWorkspaceStatus(t).key==='progress')],
    ['done','Zakończone',rows.filter(t=>taskWorkspaceStatus(t).key==='done')],
    ...tgTabs(id).map(g=>[g.id,g.name,rows.filter(t=>g.ids.includes(String(t.id)))])
  ];
  const current=tabs.find(([key])=>key===state.galleryTab)||tabs[0];
  const order=[['manual','Kolejność na tablicy'],['deadline','Najbliższy termin'],['name','Nazwa A–Z']];
  const sort=state.listSort||'manual';
  const sortMenu=twMenu('Sortuj zadania',`${order.find(([k])=>k===sort)?.[1]||order[0][1]} ${twIcon('chevron')}`,order.map(([k,label])=>twOption(label,`twFilter(${twArgs(id,'listSort',k)})`,sort===k)).join(''));
  return `<div class="tg-scroll"><div class="tg-inner">
    <header class="tg-head"><div><h2>Zadania</h2><p>Przestrzenie pracy i postępy zespołu</p></div>
      <div class="tw-list-tools">${twToolbar(idea,state,view,'search')}${taskWorkspaceCanEdit(idea)?ideaAddButton('Nowe zadanie',`openWorkspaceTaskCreate(${id})`):''}</div>
    </header>
    <div class="tg-nav"><nav aria-label="Zakładki zadań" class="tg-tabs">
      ${tabs.map(([key,name,set],i)=>`<span class="tg-tab" data-active="${current[0]===key}"><button type="button" aria-pressed="${current[0]===key}" onclick="twFilter(${twArgs(id,'galleryTab',key)})">${escHtml(name)} <small>${set.length}</small></button>${i>=4&&key===current[0]?`<button type="button" ${twHint('Opcje zakładki')} onclick="tgTabMenu(this,${twArgs(id,key)})">${tbIcon('more')}</button>`:''}</span>`).join('')}
      <button type="button" ${twHint('Dodaj zakładkę')} onclick="tgEditTab(${id})">${tbIcon('plus')}</button>
    </nav><nav class="tw-mode" aria-label="Widok zadań">${[['gallery','Galeria'],['list','Lista'],['board','Tablica']].map(([key,label])=>`<button type="button" ${twHint(label)} aria-pressed="${key==='gallery'}" onclick="twFilter(${twArgs(id,'view',key)})">${twIcon(key)}</button>`).join('')}</nav>${sortMenu}</div>
    ${twTeamTaskFilters(idea,state)}
    <div class="tg-grid">${current[2].map(t=>tgCard(idea,t)).join('')||`<div class="tg-empty">${tabs.indexOf(current)>=4?'Dodaj zadania do tej zakładki przez menu ••• w galerii.':'Brak zadań w tym widoku.'} <button type="button" class="tw-link" onclick="tgReset(${id})">Pokaż wszystkie</button></div>`}</div>
  </div></div>`;
}
function tgReset(id){
  Object.assign(taskWorkspaceState(id),{galleryTab:'all',search:'',participant:'',mine:false,free:false,status:'',skill:'',skillTermId:''});
  twRefresh(id);
}
function tgCard(idea,t){
  const id=idea.id,args=twArgs(id,t.id),status=taskWorkspaceStatus(t),date=twTaskDeadline(t,status);
  const people=taskWorkspacePeople(t),names=people.length?people:t.createdBy?[t.createdBy]:[];
  const messages=twMessages(idea,t).length,files=taskWorkspaceMaterialCount(idea,t)+(t.workElements||[]).reduce((n,r)=>n+(r.pliki?.length||0),0);
  const count=twChecklistCount(t),title=twTitle(t),summary=tgSummary(t);
  return `<article class="tg-card" data-tw-task="${escAttr(String(t.id))}">
    <div class="tg-cover"><tg-board-preview inert aria-hidden="true"></tg-board-preview><span class="tg-state ${status.key}">${escHtml(status.label)}</span></div>
    <div class="tg-title"><button type="button" class="tg-open" onclick="tgOpen(${args})" aria-label="${escAttr('Otwórz przestrzeń pracy – '+title)}"><span>${escHtml(title)}</span></button>
      <button type="button" class="tg-more" ${twHint('Opcje zadania')} onclick="tgActions(this,${args})">${tbIcon('more')}</button></div>
    <p>${escHtml(summary)}</p>
    <footer><span class="tg-faces" title="${escAttr(names.join(', '))}">${names.slice(0,3).map(n=>`<span>${memberAvatarContent(n,memberInitials(n))}</span>`).join('')}${names.length>3?`<span>+${names.length-3}</span>`:''}</span>
      <span class="tg-date ${date?.delta<0&&status.key!=='done'?'late':''}">${twIcon('calendar')} ${escHtml(date?.label||'Bez terminu')}</span>
      ${count?`<span title="Kroki">${tbIcon('checklist')} ${count}</span>`:''}
      ${files?`<span title="Załączniki">${tbIcon('clip')} ${files}</span>`:''}
      ${messages?`<span title="Wiadomości">${tbIcon('chat')} ${messages}</span>`:''}</footer></article>`;
}


function twBoardAssets(idea,task){
  const id=idea.id;
  const materials=twWorkResult(idea,task,'materials',twPhaseItem);
  const resources=[...new Map([task,...(task.fazy||[])].flatMap(work=>work.resources||[]).map(link=>[link.kind+':'+link.id,link])).values()];
  const links=twWorkLinks(idea,{resources},twPhaseItem);
  const linkedDocs=new Set([...(task.materialDocs||[]),...[task,...(task.fazy||[]),...(task.removedPhases||[])].flatMap(work=>[...(work.materialDocs||[]),...twResultItems(work).filter(row=>row.kind==='document').map(row=>row.id)])]);
  for(const row of [...(task.workElements||[]),task.legacyResult])for(const did of row?.materialDocs||[])linkedDocs.add(did);
  const looseDocs=(idea.docs||[]).filter(doc=>doc.taskId===task.id&&!linkedDocs.has(doc.did)&&!task.workHiddenDocs?.includes(String(doc.did))).map(doc=>doc.did);
  const looseMaterials=looseDocs.length?twWorkResult(idea,{materialDocs:looseDocs},'materials',twPhaseItem):'';
  const taskFiles=(task.pliki||[]).filter(file=>!file.descriptionAttachment).map(file=>twPhaseItem('Plik',file.nazwa||file.name||'Plik',`onclick="twDownloadWorkFile(${twArgs(id,task.id,'',file.id)})"`)).join('');
  return {materials:materials+looseMaterials+taskFiles,links,looseDocs};
}

function tbApplyTypography(grid,typography){
  for(const copy of grid.querySelectorAll('.tb-copy')){
    const style=typography?.[copy.closest('[data-work-unit]').dataset.workUnit];
    if(!style)continue;
    for(const prop of ['fontFamily','fontSize','color','textAlign','lineHeight'])if(style[prop])copy.style[prop]=style[prop];
  }
}

// A cover uses the board's real tiles and layout engine, without mounting an editing session.
function tgIntersects(nodes,frame){
  return nodes.some(b=>Math.abs(b.x+b.w/2-frame.x)<(frame.w+b.w)/2&&Math.abs(b.y+b.h/2-frame.y)<(frame.w/2.2+b.h)/2);
}
class TaskBoardPreview extends HTMLElement{
  connectedCallback(){
    this.visible=new IntersectionObserver(entries=>{
      if(!this.isConnected||!entries.some(e=>e.isIntersecting))return;
      this.visible.disconnect();
      const root=this.closest('[data-task-workspace]');
      if(root)this.mount(ideas.find(i=>String(i.id)===root.dataset.taskWorkspace)?.id,this.closest('.tg-card').dataset.twTask);
    },{rootMargin:'320px'});
    this.visible.observe(this);
  }
  disconnectedCallback(){
    this.visible.disconnect();this.sizes?.disconnect();cancelAnimationFrame(this.pending);
  }
  mount(id,tid){
    this.visible.disconnect();
    const {idea,t}=twFindTask(id,tid);
    if(!t)return;
    const prefs=twLoad(id,'studio:'+t.id,{});
    const v=this.view={id,tid:t.id,preview:true,selected:[],hidden:prefs.hidden,markerPrefix:'cover-'+crypto.randomUUID()+'-',
      layout:prefs.layout||structuredClone(t.workLayout?.sharedBoxes||{})};
    const tiles=twTaskWorkArea(idea,t,{...twBoardAssets(idea,t),preview:v});
    const template=document.createElement('template');
    template.innerHTML=`<div class="tb-world"><svg class="tb-wires"></svg><div class="tg-units">${tiles}</div></div>`;
    const content=template.content;
    content.querySelectorAll('.tb-card-actions,.tb-port,.tb-resize,script').forEach(n=>n.remove());
    for(const node of content.querySelectorAll('*')){
      for(const attr of node.getAttributeNames())if(attr.startsWith('on')||['id','autofocus','name','contenteditable'].includes(attr))node.removeAttribute(attr);
    }
    this.replaceChildren(content);
    v.grid=this.querySelector('.tg-units');
    this.panel=prefs.panel??twLoad(id,'panel:'+t.id,false);
    this.initial=structuredClone(v.layout);
    this.crop=twLoad(id,'cover:'+t.id,null);
    this.paper=t.workLayout?.typography;
    tbApplyTypography(v.grid,this.paper);
    this.sizes=new ResizeObserver(()=>{
      cancelAnimationFrame(this.pending);
      this.pending=requestAnimationFrame(()=>this.place());
    });
    this.sizes.observe(this);
    for(const unit of twWorkUnits(v.grid))this.sizes.observe(unit);
    this.place();
  }
  place(){
    if(!this.isConnected||!this.clientWidth)return;
    const v=this.view;
    v.layout=structuredClone(this.initial);
    const width=innerWidth-(document.querySelector('#discover-chats .dc-rail')?.offsetWidth||0)-(this.panel?280:0);
    tbPlaceUnits(v.grid,v,Math.max(360,width-140),this.paper);
    tbDraw(v);
    this.boxes=[...v.placed.values()];
    const left=Math.min(...this.boxes.map(b=>b.x)),top=Math.min(...this.boxes.map(b=>b.y));
    const w=Math.max(...this.boxes.map(b=>b.x+b.w))-left,h=Math.max(...this.boxes.map(b=>b.y+b.h))-top;
    this.full={x:left+w/2,y:top+h/2,w:Math.max(w,h*2.2)*1.15};
    if(this.crop&&!tgIntersects(this.boxes,this.crop)&&!this.manuallySet)this.crop=null;
    this.paint();
  }
  paint(){
    const frame=this.crop||this.full,scale=this.clientWidth/frame.w;
    this.firstElementChild.style.transform=`translate(${this.clientWidth/2-frame.x*scale}px,${this.clientHeight/2-frame.y*scale}px) scale(${scale})`;
    this.onPaint?.(frame,scale);
  }
}
customElements.define('tg-board-preview',TaskBoardPreview);

function tgCoverEditor(id,tid){
  const {t}=twFindTask(id,tid);
  if(!t)return;
  const dlg=document.createElement('dialog');
  dlg.className='tg-studio';
  dlg.setAttribute('aria-label','Zmień okładkę');
  dlg.innerHTML=`<div class="tw">
    <header class="tg-studio-head">
      ${tbIcon('crop')}<div><strong>Zmień okładkę</strong><small>${escHtml(twTitle(t))}</small></div>
      <button type="button" class="inv-secondary" data-cancel>Anuluj</button>
      <button type="button" class="inv-primary" data-apply>Zastosuj</button>
    </header>
    <div class="tg-stage" tabindex="0" autofocus aria-label="Przesuń planszę przeciągając lub używając strzałek. Zmień powiększenie klawiszami plus i minus.">
      <div class="tg-frame"><tg-board-preview inert aria-hidden="true"></tg-board-preview></div>
      <output role="alert"></output>
    </div>
    <div class="tg-controls">
      <span>Przeciągnij planszę, aby ustawić kadr</span>
      <div class="tg-zoom">
        <button type="button" data-out aria-label="Oddal">${tbIcon('minus')}</button>
        <input aria-label="Powiększenie" type="range" min="0" max="100" step="0.1">
        <button type="button" data-in aria-label="Przybliż">${tbIcon('plus')}</button>
        <b></b><button type="button" data-reset>${twIcon('expand')} Cała plansza</button>
      </div>
    </div></div>`;
  const find=q=>dlg.querySelector(q),stage=find('.tg-stage'),board=find('tg-board-preview'),slider=find('input'),error=find('output');
  dlg.onclose=()=>dlg.remove();
  dlg.onkeydown=e=>e.stopPropagation();
  document.body.append(dlg);dlg.showModal();
  board.onPaint=(f,scale)=>{
    slider.value=100*Math.log(board.full.w/f.w)/Math.log(board.full.w/120);
    find('.tg-zoom b').textContent=Math.round(100*board.full.w/f.w)+'%';
    stage.style.backgroundSize=`${Math.max(8,20*scale)}px ${Math.max(8,20*scale)}px`;
    stage.style.backgroundPosition=`${stage.clientWidth/2-f.x*scale}px ${stage.clientHeight/2-f.y*scale}px`;
    error.textContent='';
  };
  board.mount(id,tid);
  const frame=()=>board.crop||board.full;
  function move(x,y,w){
    const full=board.full;
    board.manuallySet=true;
    board.crop={x:Math.min(full.x+full.w/2,Math.max(full.x-full.w/2,x)),
      y:Math.min(full.y+full.w/4.4,Math.max(full.y-full.w/4.4,y)),w};
    board.paint();
  }
  function zoom(width,dx=0,dy=0){
    const f=frame(),w=Math.max(120,Math.min(board.full.w,width));
    move(f.x+dx*(f.w-w)/board.clientWidth,f.y+dy*(f.w-w)/board.clientWidth,w);
  }
  const reset=()=>{board.crop=null;board.manuallySet=false;board.paint();};
  slider.oninput=()=>zoom(board.full.w*Math.pow(120/board.full.w,+slider.value/100));
  find('[data-in]').onclick=()=>zoom(frame().w/1.2);
  find('[data-out]').onclick=()=>zoom(frame().w*1.2);
  find('[data-reset]').onclick=reset;
  let start;
  stage.onpointerdown=e=>{
    if(e.button>1)return;
    e.preventDefault();stage.focus();stage.setPointerCapture(e.pointerId);
    start={...frame(),u:e.clientX,v:e.clientY};
  };
  stage.onpointermove=e=>{
    if(!start||!stage.hasPointerCapture(e.pointerId))return;
    const k=start.w/board.clientWidth;
    move(start.x+(start.u-e.clientX)*k,start.y+(start.v-e.clientY)*k,start.w);
  };
  stage.onlostpointercapture=()=>{start=null;};
  stage.onwheel=e=>{
    e.preventDefault();
    const rect=board.getBoundingClientRect();
    zoom(frame().w*Math.exp(e.deltaY*(e.ctrlKey ? .009 : .002)),e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2);
  };
  stage.onkeydown=e=>{
    const f=frame(),step=f.w/(e.shiftKey?10:80);
    if(e.key==='+'||e.key==='=')return zoom(f.w/1.2);
    if(e.key==='-')return zoom(f.w*1.2);
    if(e.key==='0')return reset();
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!d)return;
    e.preventDefault();move(f.x+d[0]*step,f.y+d[1]*step,f.w);
  };
  find('[data-cancel]').onclick=()=>dlg.close();
  find('[data-apply]').onclick=()=>{
    if(!tgIntersects(board.boxes,frame())){
      error.textContent='Przesuń kadr tak, aby obejmował fragment zadania.';return;
    }
    if(!twStore(id,'cover:'+tid,board.crop)){error.textContent='Nie udało się zapisać kadru.';return;}
    dlg.close();twRefresh(id);
  };
}

// Task polls are advisory. A ballot is an array of option indexes; older ballots used a single index.
function tpHeading(row,label,editable,args){
  const title=row.pollCaption||'';
  const field=editable?`<input aria-label="Tytuł sondażu" maxlength="100" placeholder="Dodaj tytuł…" value="${escAttr(title)}"
    onchange="tpCaption(this,${args})" onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();this.blur()}">`:`<span>${escHtml(title)}</span>`;
  const stamp=row.closed?row.completion?.at:row.endsAt;
  const tip=['Głosowanie zakończone',stamp&&boardExactDateLabel(stamp)].filter(Boolean).join(' · ');
  const status=tpClosed(row)&&!row.incomplete?`<small tabindex="0" data-tip-above ${twHint(tip)}>${tbIcon('check')}${stamp?twWorkTime(stamp,'','',true):'Zakończone'}</small>`:'';
  return `<div class="tb-note-heading tp-heading"><strong>${escHtml(label)}</strong>${field}${status}</div>`;
}
function tpCaption(input,id,tid,key){
  const v=twCanvasState(id,tid),{idea,t}=twFindTask(id,tid),draft=twActiveWorkDraft(id,tid);
  if(!v||v.present||!twCanLiveWork(idea,t)||!twOwnTile(t,key,draft?.data)||draft&&draft.single!==key)return;
  const row=twWorkRow(draft?.data||t,key),title=input.value.trim();
  if(row?.type!=='poll'||title===(row.pollCaption||''))return;
  if(draft){
    twRememberWorkEdit(id,draft,key+':pollCaption');
    row.pollCaption=title;
    return;
  }
  const entry=tbSnapshot(v,true);
  row.pollCaption=title;
  tbRemember(v,entry);
  taskActivity(t,'Zmieniono tytuł sondażu');
  queuePersistence();
}
function tpExpired(row){return !!row.endsAt&&Date.parse(row.endsAt)<=Date.now();}
function tpClosed(row){return !!(row.archived||row.closed||tpExpired(row));}
function tpStatus(row){return row.archived?'Archiwum':row.incomplete?'Szkic':tpClosed(row)?'Zakończony':'Aktywny';}
function tpCount(row){
  const n=Object.keys(row.votes||{}).length;
  return n+' '+(n===1?'głos':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'głosy':'głosów');
}
function tpDate(stamp){
  return stamp?new Date(stamp).toLocaleString('pl-PL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
}
function tpOpen(id,tid,rid){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea)||!t.workElements?.some(r=>r.id===rid&&r.type==='poll'))return;
  if(!tbFinish(taskWorkspaceState(id).canvas))return;
  tgOpen(id,tid);
  const v=twCanvasState(id,tid);
  if(v?.grid)tbGoToSheet(v,'module:'+rid);
}
function tpOption(text,locked=false){
  return `<div class="tp-edit-row"><button type="button" class="tp-grip" draggable="${!locked}" title="Przeciągnij lub użyj strzałek w górę i w dół" aria-label="Przenieś odpowiedź">${twIcon('grip')}</button>
    <input type="text" maxlength="160" placeholder="Odpowiedź…" aria-label="Odpowiedź" value="${escAttr(text)}">
    <button type="button" class="tp-remove" aria-label="Usuń odpowiedź">${twIcon('close')}</button></div>`;
}
function tpEditor(row,args,live){
  const locked=twPollLocked(live);
  const options=row.optionText?.split('\n')||[...(row.options||[])];
  while(options.length<2)options.push('');
  const date=row.endsAt?new Date(row.endsAt):null;
  const local=date?new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  const toggle=(prop,label)=>`<label>${label}<input type="checkbox" role="switch" data-setting="${prop}" ${row[prop]||prop==='allowChange'&&row[prop]!==false?'checked':''}></label>`;
  return `<section class="tp-editor" oninput="tpRead(this,${args})" onclick="tpControls(event,this,${args})" onkeydown="tpKeys(event,this,${args})" ondragstart="tpDrag(event,this)" ondragover="event.preventDefault()" ondrop="tpDrop(event,this,${args})">
    <div class="tp-head"><small>${live&&!live.incomplete?'Edycja':'Tworzenie'}</small><button type="button" class="tp-cancel" aria-label="Anuluj">${twIcon('close')}</button></div>
    <fieldset ${locked?'disabled':''}>
      <input class="tp-question" aria-label="Pytanie" type="text" maxlength="300" value="${escAttr(row.text||'')}" placeholder="Zadaj pytanie…">
      <div class="tp-rows">${options.map(o=>tpOption(o,locked)).join('')}</div>
      <div class="tp-line"><button type="button" class="tp-add" ${options.length>=8?'disabled':''}>＋ Dodaj opcję</button>${toggle('allowOwn','Własne odpowiedzi')}</div>
    </fieldset>
    ${locked?'<small>Po pierwszym głosie możesz zmienić termin zakończenia.</small>':''}
    <details ${locked?'open':''}><summary>${twActionIcon('gear')} Ustawienia</summary>
      <fieldset ${locked?'disabled':''}>
        <label>Typ głosowania<select data-setting="multiple"><option value="one">Jedna odpowiedź</option><option value="many" ${row.multiple?'selected':''}>Wiele odpowiedzi</option></select></label>
        <label>Widoczność wyników<select data-setting="visibility">${[['always','Od razu'],['vote','Po oddaniu głosu'],['end','Po zakończeniu']].map(([k,l])=>`<option value="${k}" ${(row.visibility||'always')===k?'selected':''}>${l}</option>`).join('')}</select></label>
        ${toggle('anonymous','Głosowanie anonimowe')}<small>W trybie anonimowym sondaż ukrywa nazwiska i rozpoznaje głos na tym urządzeniu.</small>
        ${toggle('allowChange','Zmiana głosu')}
      </fieldset>
      <label>Termin zakończenia<input type="datetime-local" value="${local}" aria-label="Termin zakończenia"></label>
    </details>
    <output role="alert"></output>
    <div class="tp-end"><button type="button" class="tp-cancel">Anuluj</button><button type="button" class="tp-submit">${live&&!live.incomplete?'Zapisz zmiany':'Utwórz sondaż'}</button></div>
  </section>`;
}
function tpRead(el,id,tid,key){
  const draft=twWorkDraftContext(id,tid)?.draft;
  if(!draft||draft.single!==key||!twOwnTile(twFindTask(id,tid).t,key,draft.data))return;
  const row=twWorkRow(draft.data,key);
  const options=[...el.querySelectorAll('.tp-rows input')].map(n=>n.value);
  const date=el.querySelector('[type=datetime-local]').value;
  const patch={endsAt:date&&Number.isFinite(Date.parse(date))?new Date(date).toISOString():''};
  if(!twPollLocked(row)){
    patch.text=el.querySelector('.tp-question').value;
    patch.optionText=options.join('\n');
    for(const n of el.querySelectorAll('[data-setting]')){
      const k=n.dataset.setting;
      patch[k]=k==='multiple'?n.value==='many':k==='visibility'?n.value:n.checked;
    }
  }
  if(Object.keys(patch).some(k=>row[k]!==patch[k])){
    twRememberWorkEdit(id,draft,key+':poll');Object.assign(row,patch);
  }
  el.querySelector('.tp-add').disabled=options.length>=8;
  el.querySelector('output').textContent='';
  return row;
}
function tpControls(e,el,id,tid,key){
  const btn=e.target.closest('button'),v=twCanvasState(id,tid);
  if(!btn||!v)return;
  e.stopPropagation();
  if(btn.matches('.tp-cancel'))return tbFinish(v,true);
  const rows=el.querySelector('.tp-rows');
  if(btn.matches('.tp-add')&&rows.children.length<8){
    rows.insertAdjacentHTML('beforeend',tpOption(''));rows.lastElementChild.querySelector('input').focus();
  }else if(btn.matches('.tp-remove')){
    if(rows.children.length<=2){el.querySelector('output').textContent='Sondaż wymaga przynajmniej dwóch odpowiedzi.';return;}
    btn.closest('.tp-edit-row').remove();
  }
  const row=tpRead(el,id,tid,key);
  if(!btn.matches('.tp-submit')||!row)return;
  const error=el.querySelector('output');
  if(!row.text.trim())return error.textContent='Wpisz pytanie.';
  const choices=(row.optionText??row.options.join('\n')).split('\n').map(s=>s.trim().toLocaleLowerCase('pl'));
  if(!twPollLocked(row)&&(!twPollOptions(row.optionText)||choices.includes('')||new Set(choices).size!==choices.length))return error.textContent='Wpisz od 2 do 8 różnych, niepustych odpowiedzi.';
  if(tpExpired(row)&&!row.closed)return error.textContent='Wybierz przyszły termin albo wyczyść datę.';
  const entry=tbSnapshot(v,true);
  twSaveWorkSection(id,tid);
  if(!twActiveWorkDraft(id,tid)){tbRemember(v,entry);v.editStart=null;tbStore(v);}
}
function tpKeys(e,el,id,tid,key){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return tbFinish(twCanvasState(id,tid),true);}
  const row=e.target.closest('.tp-edit-row');
  if(row&&e.target.matches('.tp-grip')&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();const up=e.key==='ArrowUp',near=up?row.previousElementSibling:row.nextElementSibling;
    if(near){if(up)near.before(row);else near.after(row);e.target.focus();tpRead(el,id,tid,key);}
  }
  if(e.key==='Enter'&&e.target.matches('input[type=text]')&&!e.isComposing){
    e.preventDefault();
    const next=row?row.nextElementSibling?.querySelector('input'):el.querySelector('.tp-rows input');
    if(next)next.focus();else el.querySelector('.tp-add').click();
  }
  e.stopPropagation();
}
function tpDrag(e,el){
  if(!e.target.matches('.tp-grip')||e.target.disabled)return e.preventDefault();
  el.dragRow=e.target.closest('.tp-edit-row');
  e.dataTransfer.setData('text/plain','');e.dataTransfer.effectAllowed='move';
  el.ondragend=()=>{el.dragRow=null;};
}
function tpDrop(e,el,id,tid,key){
  e.preventDefault();e.stopPropagation();
  const from=el.dragRow,to=e.target.closest('.tp-edit-row');
  if(!from||!to||from===to)return;
  if([...to.parentElement.children].indexOf(from)<[...to.parentElement.children].indexOf(to))to.after(from);
  else to.before(from);
  el.dragRow=null;tpRead(el,id,tid,key);
}

function tpVoter(id,row,create=false){
  if(!row.anonymous)return currentUserSubject();
  const key='poll-token:'+row.id;
  let token=twLoad(id,key,null);
  if(!token&&create){
    token=crypto.randomUUID();
    if(!twStore(id,key,token))return null;
  }
  return token;
}
function tpNames(row,option){return tpPeople(row,option).map(p=>p.name);}
function tpPeople(row,option){
  if(row.anonymous)return [];
  const accounts=Object.values(demoAccounts);
  return Object.entries(row.votes||{}).filter(([,v])=>option==null||[v].flat().includes(option))
    .map(([subject])=>({
      name:accounts.find(a=>a.subject===subject)?.profile?.name||(subject===currentUserSubject()?MY_NAME:'Uczestnik'),
      at:row.voteTimes?.[subject]
    }));
}
function tpShowVotes(row,index){
  if(row.anonymous||!tpClosed(row)||row.incomplete||!row.options?.[index])return;
  const dialog=document.createElement('dialog');
  dialog.className='tw-popup tp-vote-list';
  dialog.setAttribute('aria-label','Głosujący');
  dialog.innerHTML=`<form class="ch-fields" method="dialog">
    <header><div><strong>Głosujący</strong><p>${escHtml(row.text)}</p></div>
      <button class="tp-dismiss" type="button" aria-label="Zamknij" onclick="this.closest('dialog').close()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </header>
    <label>Odpowiedź<select>${row.options.map((text,i)=>`<option value="${i}">${escHtml(text)} (${tpPeople(row,i).length})</option>`).join('')}</select></label>
    <div class="tp-search">${twIcon('search')}<input type="search" aria-label="Szukaj głosujących" placeholder="Szukaj osoby…" autofocus></div>
    <div class="tp-people" aria-live="polite"></div></form>`;
  const select=dialog.querySelector('select'),search=dialog.querySelector('input'),list=dialog.querySelector('.tp-people');
  select.value=String(index);
  const render=()=>{
    const query=search.value.trim().toLocaleLowerCase('pl');
    const people=tpPeople(row,+select.value).filter(p=>p.name.toLocaleLowerCase('pl').includes(query))
      .sort((a,b)=>(b.at||'').localeCompare(a.at||''));
    list.innerHTML=people.map(({name,at})=>`<div><span class="tp-faces"><span>${memberAvatarContent(name,memberInitials(name))}</span></span>
      <strong>${escHtml(name)}</strong><small>${escHtml(at?boardExactDateLabel(at):'Brak daty głosu')}</small></div>`).join('')||
      (query?'<p>Nie znaleziono osoby.</p>':'<p>Nikt nie wybrał tej odpowiedzi.</p>');
    list.scrollTop=0;
  };
  select.onchange=search.oninput=render;
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.querySelector('form').onsubmit=e=>e.preventDefault();
  dialog.onclose=()=>dialog.remove();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  render();
  document.body.append(dialog);
  dialog.showModal();
}
function tpView(idea,t,row,active,owner,changing=false){
  const args=twArgs(idea.id,t.id,row.id),closed=tpClosed(row);
  const ballots=Object.values(row.votes||{}).map(v=>[v].flat()),total=ballots.length;
  const voter=tpVoter(idea.id,row),mine=voter&&row.votes?.[voter]!=null?[row.votes[voter]].flat():[];
  const voted=mine.length>0,mayChange=row.allowChange!==false;
  const enabled=active&&!closed&&!row.incomplete;
  const voting=enabled&&(!voted||changing&&mayChange);
  const results=!row.incomplete&&(closed||!row.visibility||row.visibility==='always'||row.visibility==='vote'&&voted);
  const names=tpNames(row);
  const options=row.options||[];
  const choice=(text,i,asVote)=>{
    const selected=mine.includes(i);
    const count=ballots.filter(v=>v.includes(i)).length,pct=total?Math.round(count*100/total):0;
    const people=!closed&&!asVote&&results&&!row.anonymous?tpNames(row,i):[];
    const label=`<span class="tp-text">${escHtml(text)}</span>`;
    const mark=`<i aria-hidden="true">${selected?tbIcon('check'):''}</i>`;
    if(asVote)return `<button type="button" class="tp-option" data-choice="${i}" aria-pressed="${selected}">${mark}${label}</button>`;
    if(closed){
      const tag=row.anonymous?'div':'button';
      return `<${tag} class="tp-final-option ${selected?'mine':''}" ${row.anonymous?'':`type="button" aria-haspopup="dialog" data-voters="${i}"`}>
        <span class="tp-line">${selected?tbIcon('check'):''}${label}<span>${count} (${pct}%)</span></span>
        <span class="tp-track"><i style="width:${pct}%"></i></span></${tag}>`;
    }
    return `<div class="tp-result ${selected?'mine':''}"><div>${selected?mark:''}${label}${results?`<span>${count} (${pct}%)</span>`:''}</div>
      ${results?`<div class="tp-track"><i style="width:${pct}%"></i></div>`:''}
      ${people.length?`<details class="tp-voters"><summary>Głosujący (${count})</summary>${people.map(n=>`<span>${escHtml(n)}</span>`).join('')}</details>`:''}</div>`;
  };
  const time=closed?(row.closed?row.completion?.at:row.endsAt):row.endsAt;
  const details=[row.multiple?'Wiele odpowiedzi':'Jedna odpowiedź',row.anonymous?'Bez nazwisk':'Jawny',!closed&&row.allowChange===false?'Głos jest ostateczny':''].filter(Boolean).join(' · ');
  const setup=`<div class="tp-head"><small class="${closed?'closed':''}">${closed?'✓':'•'} ${tpStatus(row)}</small>
    ${active?`<button class="tp-control" type="button" aria-label="Opcje sondażu" onclick="tpMenu(this,${args})">${tbIcon('more')}</button>`:''}</div>`;
  const summary=`<div class="tp-foot">${names.length?`<span class="tp-faces">${names.slice(0,3).map(n=>`<span title="${escAttr(n)}">${memberAvatarContent(n,memberInitials(n))}</span>`).join('')}${total>3?`<span>+${total-3}</span>`:''}</span>`:''}${tpCount(row)}<small>Niewiążący</small></div>`;
  if(closed&&!row.incomplete&&!row.archived)return `<section class="tp-ballot tp-final" onclick="tpBallot(event,this,${args})">
    <div class="tp-line"><strong class="tp-title">${escHtml(row.text)}</strong>
      ${active?`<button class="tp-control" type="button" aria-label="Opcje sondażu" onclick="tpMenu(this,${args})">${tbIcon('more')}</button>`:''}</div>
    <small>${details}</small>
    <div class="tp-choices">${options.map((text,i)=>choice(text,i,false)).join('')}</div>
  </section>`;
  return `<section class="tp-ballot" onclick="tpBallot(event,this,${args})">
    ${setup}<strong class="tp-title">${escHtml(row.text||'Brak pytania')}</strong>
    ${row.incomplete?`<small>Sondaż nie został opublikowany.</small>`:row.archived?summary:`
      <small>${details}</small>
      ${voting?`<div class="tp-choices ${row.multiple?'many':''}">${options.map((text,i)=>choice(text,i,true)).join('')}</div>`:''}
      ${enabled&&row.allowOwn&&options.length<8&&(!voted||mayChange)?`<button type="button" class="tp-propose">＋ Zaproponuj własną odpowiedź</button>`:''}
      ${voting?`<div class="tp-line">${changing?'<button type="button" class="tp-back">Anuluj</button>':''}<button type="button" class="tp-submit" ${voted?'':'disabled'}>✓ ${changing?'Zapisz głos':'Zagłosuj'}</button></div>`:''}
      ${!voting||results&&!changing?`<div class="tp-results">${voting?'<strong>Aktualne wyniki</strong>':''}${options.map((text,i)=>choice(text,i,false)).join('')}</div>`:''}
      ${!results?`<small>Wyniki ${row.visibility==='end'?'po zakończeniu głosowania':'po oddaniu głosu'}</small>`:''}
      ${voted&&!changing?`<div class="tp-mine"><span>✓ Twój głos · ${escHtml(mine.map(i=>options[i]).join(', '))}</span>${enabled&&mayChange?'<button type="button" class="tp-change">Zmień głos</button>':''}</div>`:''}
      ${closed||time?`<div class="tp-time ${closed?'closed':''}">${twIcon('calendar')} ${closed?'Głosowanie zakończone':'Do'} ${tpDate(time)}</div>`:''}
      ${summary}`}
    ${!closed&&row.endsAt&&active?`<tp-expiry data-end="${escAttr(row.endsAt)}" hidden></tp-expiry>`:''}
  </section>`;
}
function tpCanVote(idea,t,row){
  return !!t&&!t.ukonczone&&canAccessTw(idea)&&taskWorkspaceCanEdit(idea)&&row?.type==='poll'&&!row.incomplete&&!tpClosed(row)&&!twActiveWorkDraft(idea.id,t.id);
}
function tpBallot(e,el,id,tid,rid){
  const button=e.target.closest('button');
  if(!button||button.matches('.tp-control'))return;
  e.stopPropagation();
  const {idea,t}=twFindTask(id,tid),row=twWorkRow(t,'module:'+rid);
  if(button.hasAttribute('data-voters')){
    if(row?.type==='poll'&&canAccessTw(idea))tpShowVotes(row,+button.dataset.voters);
    return;
  }
  if(!tpCanVote(idea,t,row))return;
  const v=twCanvasState(id,tid);
  if(v?.present||v?.suppress)return;
  const voter=tpVoter(id,row),voted=!!voter&&Object.hasOwn(row.votes||{},voter);
  if(voted&&row.allowChange===false)return;
  const selected=()=>[...el.querySelectorAll('[data-choice][aria-pressed=true]')].map(btn=>Number(btn.dataset.choice));
  if(button.hasAttribute('data-choice')){
    const next=button.ariaPressed!=='true';
    if(!row.multiple)for(const btn of el.querySelectorAll('[data-choice]'))btn.ariaPressed='false';
    button.ariaPressed=String(!row.multiple||next);
    for(const btn of el.querySelectorAll('[data-choice]'))btn.querySelector('i').innerHTML=btn.ariaPressed==='true'?tbIcon('check'):'';
    el.querySelector('.tp-submit').disabled=!selected().length;
    return;
  }
  const render=changing=>{el.outerHTML=tpView(idea,t,row,true,tbOwn(v,'module:'+rid),changing);};
  if(button.matches('.tp-change,.tp-back'))return render(button.matches('.tp-change'));
  if(button.matches('.tp-propose')&&row.allowOwn){
    const choices=selected();
    twDialog('Zaproponuj odpowiedź','<label>Odpowiedź widoczna dla wszystkich<input autofocus required maxlength="160" name="answer"></label>','Dodaj odpowiedź',({answer})=>{
      const current=twFindTask(id,tid),live=twWorkRow(current.t,'module:'+rid);
      if(!tpCanVote(current.idea,current.t,live)||!live.allowOwn||live.options.length>=8)throw Error('Nie można już dodać odpowiedzi.');
      answer=answer.trim();
      if(!answer||live.options.some(s=>s.toLowerCase()===answer.toLowerCase()))throw Error('Wpisz inną odpowiedź.');
      const token=tpVoter(id,live);
      if(token&&live.allowChange===false&&Object.hasOwn(live.votes||{},token))throw Error('Głos jest już zapisany.');
      live.options.push(answer);
      queuePersistence();
      const host=el.parentElement;
      el.outerHTML=tpView(current.idea,current.t,live,true,false,voted);
      const next=host.querySelector('.tp-ballot');
      if(live.multiple)for(const btn of next.querySelectorAll('[data-choice]')){
        if(choices.includes(+btn.dataset.choice)!==(btn.ariaPressed==='true'))btn.click();
      }
      next.querySelector('[data-choice]:last-child')?.click();
    });
    return;
  }
  if(!button.matches('.tp-submit'))return;
  const picks=selected();
  if(!picks.length||!row.multiple&&picks.length!==1||picks.some(i=>!Number.isInteger(i)||!row.options[i]))return;
  const token=tpVoter(id,row,true);
  if(!token)return toast('Nie można zapisać głosu w tej przeglądarce.','warn');
  if(row.allowChange===false&&Object.hasOwn(row.votes||{},token))return;
  (row.votes||={})[token]=picks;
  if(!row.anonymous)(row.voteTimes||={})[token]=new Date().toISOString();
  row.voteStarted=true;
  queuePersistence();render(false);
}
customElements.define('tp-expiry',class extends HTMLElement{
  connectedCallback(){
    if(this.closest('[inert]'))return;
    const tick=()=>{
      if(!this.isConnected)return;
      const left=Date.parse(this.dataset.end)-Date.now();
      if(left>0){this.timer=setTimeout(tick,Math.min(left+30,2147483647));return;}
      const grid=this.closest('.tw-work-grid');
      if(!grid)return;
      const id=twRootIdeaId(grid),v=taskWorkspaceState(id).canvas;
      if(!v)return;
      if(v.dragging||twActiveWorkDraft(id,v.tid)){this.timer=setTimeout(tick,1000);return;}
      twRefresh(id);
    };
    this.timer=setTimeout(tick,0);
  }
  disconnectedCallback(){clearTimeout(this.timer);}
});
function tpMenu(button,id,tid,rid){
  const {idea,t}=twFindTask(id,tid),key='module:'+rid,row=twWorkRow(t,key),v=twCanvasState(id,tid);
  if(!v||!row||v.present||twActiveWorkDraft(id,tid))return;
  const owner=tbOwn(v,key);
  tbMenu(button,[
    owner&&!row.archived&&['Edytuj',()=>tbEdit(v,key),'edit'],
    owner&&!row.archived&&!row.incomplete&&[tpClosed(row)?'Wznów głosowanie':'Zakończ głosowanie',()=>tbToggleDiscussion(id,tid,rid),'check'],
    owner&&['Duplikuj',()=>tbChange(v,task=>{
      const copy=structuredClone(row),box=v.layout[key]||{x:0,y:0,w:tbWidth('poll')};
      Object.assign(copy,{id:crypto.randomUUID(),pollNumber:tpNextNumber(task),votes:{},voteTimes:{},voteStarted:false,archived:false,closed:false,createdBy:MY_NAME,createdSubject:currentUserSubject(),createdById:twWorkActorId(MY_NAME),createdAt:new Date().toISOString()});
      delete copy.edited;delete copy.completion;delete copy.endsAt;
      task.workElements.push(copy);
      v.layout['module:'+copy.id]={x:(box.x||0)+box.w+38,y:box.y||0,w:box.w};
    },'Skopiowano sondaż bez głosów'),'plus'],
    ['Kopiuj link',async()=>{
      try{await navigator.clipboard.writeText(location.href.split('#')[0]+`#idea/${encodeURIComponent(id)}/zadania?task=${encodeURIComponent(tid)}&poll=${encodeURIComponent(rid)}`);toast('Skopiowano link do sondażu.','ok');}
      catch{toast('Nie udało się skopiować linku.','warn');}
    },'connect'],
    owner&&!row.incomplete&&[row.archived?'Przywróć z archiwum':'Archiwizuj',()=>tbChange(v,()=>{
      if(!tpClosed(row)){row.closed=true;row.completion=tbEditor();}
      row.archived=!row.archived;
    },row.archived?'Przywrócono sondaż':'Zarchiwizowano sondaż'),'clock']
  ]);
}

// Measure a native field without disturbing the live text, selection or undo stack.
function tbFieldCaret(field,offset){
  const mirror=document.createElement('div'),css=getComputedStyle(field);
  for(const name of ['font','letterSpacing','lineHeight','padding','border','boxSizing','textAlign','direction','wordSpacing','tabSize','textTransform'])
    mirror.style[name]=css[name];
  Object.assign(mirror.style,{position:'fixed',visibility:'hidden',left:'0',top:'0',width:field.offsetWidth+'px',
    whiteSpace:field.matches('textarea')?'pre-wrap':'pre',overflowWrap:'break-word'});
  const marker=document.createElement('span');
  marker.textContent='\u200b';
  mirror.append(field.value.slice(0,offset),marker,field.value.slice(offset));
  document.body.append(mirror);
  const x=marker.offsetLeft-field.scrollLeft,y=marker.offsetTop-field.scrollTop,h=marker.offsetHeight||parseFloat(css.fontSize);
  mirror.remove();
  return {x,y,h};
}
// Use a normal inline file for local animations. Built-in GIFs use their catalogue key.
function tbInsertAnimation(v,field,range,src,name,assetId){
  const key=field.closest('[data-work-unit]')?.dataset.workUnit;
  const draft=twActiveWorkDraft(v.id,v.tid);
  if(!field.isConnected||!field.contains(range.commonAncestorContainer)||!draft||draft.single!==key||!tbOwn(v,key))return;
  const work=tbNoteWork(draft.data,key);
  const local=tbPicture({dane:src});
  const builtin=assetId?.startsWith('gif:')&&src&&src===gifReactionMeta(assetId).src;
  if(!work||!local&&!builtin)return toast('Nie udało się odczytać animacji.','warn');
  if(local&&src.length>2666700)return toast('Maksymalny rozmiar pliku to 2 MB.','warn');
  const title=name||'GIF';
  const file=local&&{id:crypto.randomUUID(),nazwa:title,dane:src,inlineNote:true,kto:MY_NAME,kiedy:TODAY};
  const item=file?{kind:'file',id:file.id}:{kind:'gif',id:assetId};
  const link=document.createElement('a');
  link.href=tbRefHref(item,tbStepAt(range.startContainer)?'link':'preview');
  link.textContent=title;
  twRememberWorkEdit(v.id,draft);
  if(file)(work.pliki||=[]).push(file);
  range.deleteContents();range.insertNode(link);
  tbRenderRef(v,link,[]);
  const tail=document.createTextNode('\u00a0');
  link.after(tail);
  field.focus({preventScroll:true});
  getSelection().collapse(tail,1);
  field.dispatchEvent(new Event('input',{bubbles:true}));
  if(file&&!field.contains(link))work.pliki=work.pliki.filter(f=>f!==file);
}
function tbEmojiShortcut(v,e){
  if(e.isComposing||e.altKey||e.shiftKey||!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='e')return;
  const field=e.target.closest('textarea,input[type=text],input:not([type]),[contenteditable=true],[contenteditable=plaintext-only]');
  if(!field||field.readOnly||field.disabled||!field.closest('[data-work-unit]')||field.closest('[inert],.tb-present,[data-readonly]'))return;
  const plain=field.matches('textarea,input'),sel=getSelection();
  if(!plain&&(!field.isContentEditable||!sel.rangeCount||!field.contains(sel.anchorNode)||!field.contains(sel.focusNode)))return;
  e.preventDefault();e.stopPropagation();
  if(e.repeat)return;
  const start=field.selectionStart,end=field.selectionEnd;
  const range=plain?null:sel.getRangeAt(0).cloneRange();
  const point=range?.cloneRange();
  point?.collapse(false);
  const rect=field.getBoundingClientRect(),caret=point?.getBoundingClientRect();
  const sx=rect.width/(field.offsetWidth||1)||1,sy=rect.height/(field.offsetHeight||1)||1;
  const local=plain?tbFieldCaret(field,end):caret.height?
    {x:(caret.left-rect.left)/sx,y:(caret.top-rect.top)/sy,h:caret.height/sy}:
    {x:4,y:0,h:parseFloat(getComputedStyle(field).fontSize)};
  const anchor={
    get isConnected(){return field.isConnected;},
    getBoundingClientRect(){
      const r=field.getBoundingClientRect();
      return new DOMRect(r.left+Math.max(0,Math.min(r.width,local.x*sx)),r.top+Math.max(0,local.y*sy),1,local.h*sy);
    }
  };
  document.querySelectorAll('.emoji-panel.on').forEach(closeEmojiPanel);
  const key='task-emoji-'+crypto.randomUUID(),panel=document.createElement('div');
  panel.className='emoji-panel emoji-pop emoji-portal on tb-emoji-picker';
  panel.id='epanel-'+key;panel.role='dialog';panel.ariaLabel='Wstaw emoji';
  document.body.append(panel);
  const editable=field.getAttribute('contenteditable');
  function restore(emoji){
    if(!field.isConnected||field.readOnly||field.disabled)return;
    if(!plain&&editable)field.setAttribute('contenteditable',editable);
    field.focus({preventScroll:true});
    if(plain){
      field.setSelectionRange(start,end);
      if(emoji&&field.maxLength>=0&&field.value.length-(end-start)+emoji.length>field.maxLength){
        toast('Brak miejsca na emoji w tym polu.','warn');return;
      }
    }else{
      if(!field.contains(range.commonAncestorContainer))return;
      sel.removeAllRanges();sel.addRange(range);
    }
    if(!emoji)return;
    const media=typedChatMedia(emoji);
    if(media){
      const asset=chatMediaAsset(media);
      return tbInsertAnimation(v,field,range,asset.src,asset.name,media.assetId);
    }
    if(!document.execCommand('insertText',false,emoji)){
      if(plain)field.setRangeText(emoji,start,end,'end');
      else{
        const text=document.createTextNode(emoji);
        range.deleteContents();range.insertNode(text);sel.collapse(text,text.length);
      }
      field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:emoji}));
    }
  }
  messageReactionCallbacks.set(key,restore);
  renderEmojiPanel(key);
  if(!field.matches('.tb-note-text'))panel.querySelector('.rm-type-tabs')?.remove();
  const search=panel.querySelector('input');
  search.placeholder='Szukaj emoji…';
  panel.onkeydown=ev=>{
    ev.stopPropagation();
    if(ev.key==='Escape'||((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='e')){
      ev.preventDefault();closeEmojiPanel(panel);restore();
    }else if(ev.key==='Enter'&&ev.target.matches('input')&&!ev.isComposing){
      ev.preventDefault();panel.querySelector('[data-menu-search]:not([hidden]),.reaction-pop-item:not(.hidden)')?.click();
    }
  };
  positionSharedEmojiMenu(panel,anchor);
  search.focus({preventScroll:true});
}
