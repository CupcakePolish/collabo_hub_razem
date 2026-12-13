const thBaselines=new WeakMap(),thKnownIdeas=new WeakSet();
const thFields={
  title:['nazwę','edit'],opis:['cel lub opis','edit'],desc:['opis','edit'],deliverable:['oczekiwany rezultat','edit'],
  deadline:['termin','deadline'],estymata:['szacowany czas','deadline'],status:['status','organization'],people:['wykonawców','organization'],
  skills:['kompetencje','organization'],support:['warunki dołączenia','organization'],joinRequests:['zgłoszenia i przydziały','organization'],
  taskProjectId:['projekt zadania','organization'],columns:['kolumnę tablicy','organization'],
  phaseOrder:['kolejność faz','phase'],phase:['fazę','phase'],blockReason:['przeszkodę','phase'],dependencies:['zależności','phase'],
  checklist:['listę kontrolną','phase'],expected:['oczekiwany rezultat','edit'],result:['rezultat pracy','edit'],
  results:['dostarczone rezultaty','material'],resultDoc:['dokument rezultatu','material'],resultOfficialVoteId:['wersję rezultatu','material'],
  materialDocs:['dokumenty','material'],files:['pliki','material'],resultFile:['plik rezultatu','material'],
  links:['linki','material'],resources:['zasoby','material']
};
const thTextFields=new Set(['title','opis','desc','deliverable','expected','result','blockReason']);
const thRestorable=new Set(['title','opis','desc','deliverable','deadline','estymata','expected']);

function thFileRef(file){return file?{id:file.id||'',name:file.nazwa||file.name||'Plik',ref:file.ref||''}:null;}
function thSnapshot(idea,task){
  const read=(work,phase=false)=>({
    title:phase?work.tytul:twTitle(work),opis:work.opis||(!phase?work.desc:'')||'',
    ...(!phase&&work.desc&&work.opis&&work.desc!==work.opis?{desc:work.desc}:{}),
    ...(phase?{expected:twExpected(work)}:{deliverable:twExpected(work)}),
    deadline:work.deadline||work.termin||'',estymata:work.estymata||'',
    status:phase?twPhaseStatus(task,work)[1]:taskWorkspaceStatus(task).label,
    people:phase?twPhasePeople(work):twTaskOwners(work),skills:twWorkSkills(work),support:work.support||null,
    joinRequests:(work.joinRequests||[]).map(row=>({id:row.id,person:row.person,status:row.status,note:row.note})),
    ...(phase?{blockReason:work.blockReason||'',dependencies:work.dependencies||[]}:{}),
    checklist:(work.checklist||[]).map(({id,title,done})=>({id,title,done:!!done})),
    result:typeof work.result==='string'?work.result:'',results:twResultItems(work).filter(row=>!['text','link'].includes(row.kind)||typeof work.result!=='string'||(row.title!==work.result&&row.url!==work.result)),resultDoc:work.resultDoc||'',resultOfficialVoteId:work.resultOfficialVoteId||'',
    materialDocs:work.materialDocs||[],files:(work.pliki||[]).map(thFileRef),resultFile:thFileRef(work.resultFile),
    links:(work.links||[]).map(({title,url})=>({title,url})),resources:(work.resources||[]).map(({id,kind})=>({id,kind}))
  });
  const taskFields=read(task);
  taskFields.taskProjectId=task.taskProjectId||'';
  taskFields.columns=(idea.taskBoardViews||[]).flatMap(view=>{
    const col=view.columns?.find(item=>item.id===view.positions?.[task.id]);
    return col?[{id:col.id,name:(view.name?view.name+' · ':'')+col.name}]:[];
  });
  const linked=new Set([task,...(task.fazy||[]),...(task.removedPhases||[])].flatMap(work=>[...(work.materialDocs||[]),...twResultItems(work).filter(row=>row.kind==='document').map(row=>row.id)]));
  taskFields.materialDocs=[...taskFields.materialDocs,...(idea.docs||[]).filter(doc=>doc.taskId===task.id&&!linked.has(doc.did)).map(doc=>doc.did)];
  return JSON.parse(JSON.stringify({task:taskFields,phaseOrder:(task.fazy||[]).map(phase=>phase.id),phases:Object.fromEntries((task.fazy||[]).map(phase=>[phase.id,read(phase,true)]))},(_key,value)=>typeof value==='string'&&/^data:/i.test(value)?'':value));
}
function thEqual(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function thChanges(before,after){
  if(!before)return [{field:'created',after:after.task.title}];
  const changes=[];
  const fields=(old,next,phaseId)=>Object.keys({...old,...next}).forEach(field=>{
    if(!thEqual(old[field],next[field]))changes.push({field,phaseId,before:old[field]??null,after:next[field]??null});
  });
  fields(before.task,after.task);
  if(!thEqual(before.phaseOrder,after.phaseOrder))changes.push({field:'phaseOrder',before:before.phaseOrder,after:after.phaseOrder});
  for(const phaseId of new Set([...before.phaseOrder,...after.phaseOrder])){
    const old=before.phases[phaseId],next=after.phases[phaseId];
    if(!old||!next)changes.push({field:'phase',phaseId,before:old||null,after:next||null});
    else fields(old,next,phaseId);
  }
  return changes;
}
function thCapture(idea,task,{baseline=false,restoredFrom=''}={}){
  const after=thSnapshot(idea,task),previous=thBaselines.get(task),legacy=(task.aktywnosc||task.history||[]);
  thBaselines.set(task,{snapshot:after,legacyCount:legacy.length});
  const fresh=!previous&&!task.changeLog?.length&&(thKnownIdeas.has(idea)||legacy.some(row=>row.text==='Utworzono zadanie'&&row.at&&Date.now()-Date.parse(row.at)<10000));
  if(baseline||!previous&&!fresh)return;
  const changes=thChanges(previous?.snapshot,after);
  if(!changes.length)return;
  const at=new Date().toISOString(),batchId=crypto.randomUUID();
  const recent=legacy.slice(previous?.legacyCount||0);
  const knownActor=recent.at(-1)?.by||MY_NAME;
  const matches=(typeof members==='undefined'?[]:members).filter(member=>member.name===knownActor);
  const person=matches.length===1?matches[0]:null;
  const rows=(task.changeLog||=[]);
  for(const change of changes){
    const {field,phaseId}=change;
    rows.push({id:crypto.randomUUID(),batchId,actorId:person?.id??null,by:knownActor,at,
      type:thFields[field]?.[1]||'other',elementType:phaseId?'phase':'task',elementId:phaseId||task.id,
      taskId:task.id,...(field==='blockReason'&&change.after?{reason:change.after}:{}),phaseTitle:phaseId?(after.phases[phaseId]||previous?.snapshot.phases[phaseId])?.title:undefined,
      ...change,...(restoredFrom?{restoredFrom}:{})});
  }
  recent.forEach(row=>{if(/^(Utworzono|Zmieniono|Dodano|Powielono fazę|Usunięto fazę|Ukończono|Rozpoczęto|Wstrzymano)/.test(row.text||'')){
    row.changeBatch=batchId;
    if(changes.some(change=>thEqual(change.before,row.before)&&thEqual(change.after,row.after))){
      delete row.before;delete row.after;
    }
  }});
}
function thCaptureVisible(){
  const root=document.querySelector('#s-idea.on [data-task-workspace]');
  if(!root)return;
  const idea=ideas.find(item=>item.id===Number(root.dataset.taskWorkspace));
  if(idea)for(const task of idea.tasks||[])thCapture(idea,task);
}
function thCaptureAll(baseline=false){
  for(const idea of ideas){
    for(const task of idea.tasks||[]){
      if(baseline&&!thBaselines.has(task))migrateTaskModel(task);
      thCapture(idea,task,{baseline});
    }
    thKnownIdeas.add(idea);
  }
}
function thStateAt(current,rows,eventId){
  const index=rows.findIndex(row=>row.id===eventId);
  if(index<0)return null;
  const snapshot=JSON.parse(JSON.stringify(current)),batch=rows[index].batchId;
  for(let i=rows.length-1;i>index;i--){
    const row=rows[i];
    if(row.batchId===batch)continue;
    if(row.field==='phaseOrder')snapshot.phaseOrder=row.before;
    else if(row.field==='phase'){
      if(row.before)snapshot.phases[row.phaseId]=row.before;
      else delete snapshot.phases[row.phaseId];
    }else if(row.phaseId&&snapshot.phases[row.phaseId])snapshot.phases[row.phaseId][row.field]=row.before;
    else if(!row.phaseId&&row.field!=='created')snapshot.task[row.field]=row.before;
  }
  return snapshot;
}
function thDiff(before,after,full=false){
  const tokenize=value=>String(value??'').match(/[\p{L}\p{M}\p{N}]+|[^\s]|\s+/gu)||[];
  const left=tokenize(before),right=tokenize(after),parts=[];
  const push=(kind,value)=>{
    if(!value)return;
    const previous=parts.at(-1);
    if(previous?.kind===kind)previous.value+=value;
    else parts.push({kind,value});
  };
  let start=0,end=0;
  while(start<left.length&&start<right.length&&left[start]===right[start])start++;
  while(end<left.length-start&&end<right.length-start&&left[left.length-end-1]===right[right.length-end-1])end++;
  push('same',left.slice(0,start).join(''));
  const a=left.slice(start,left.length-end),b=right.slice(start,right.length-end);
  if(a.length*b.length>1000000||!a.length||!b.length){
    push('del',a.join(''));push('ins',b.join(''));
  }else{
    const width=b.length+1,grid=new Uint32Array((a.length+1)*width);
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
      grid[i*width+j]=a[i]===b[j]?1+grid[(i+1)*width+j+1]:Math.max(grid[(i+1)*width+j],grid[i*width+j+1]);
    let i=0,j=0;
    while(i<a.length||j<b.length){
      if(i<a.length&&j<b.length&&a[i]===b[j]){push('same',a[i++]);j++;}
      else if(i<a.length&&(j===b.length||grid[(i+1)*width+j]>=grid[i*width+j+1]))push('del',a[i++]);
      else push('ins',b[j++]);
    }
  }
  push('same',end?left.slice(-end).join(''):'');
  return parts.map(({kind,value},i)=>{
    if(kind!=='same')return `<${kind}>${escHtml(value)}</${kind}>`;
    if(full||value.length<165)return escHtml(value);
    return escHtml((i?value.slice(0,75):'')+' … '+(i<parts.length-1?value.slice(-75):''));
  }).join('');
}
const thKinds=[['','Wszystkie zmiany'],['edit','Treść'],['organization','Organizacja'],['deadline','Terminy i czas'],['phase','Przebieg pracy'],['material','Materiały i rezultaty'],['other','Pozostałe']];
function thDate(row){
  if(row.at)return new Date(row.at);
  const day=workspaceDateKey(row.date);
  return day?new Date(day+'T'+(/^\d{2}:\d{2}/.test(row.time||'')?row.time.slice(0,5):'12:00')):null;
}
function thTime(row,now=Date.now(),clockOnly=false){
  const date=thDate(row);
  if(!date||!Number.isFinite(+date))return escHtml(row.time||'');
  const elapsed=Math.floor((now-date)/60000),day=workspaceDateKey(date);
  const exact=workspaceDeadline(day)?.exact||day;
  const clock=row.at?date.toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'}):row.time||'';
  const relative=new Intl.RelativeTimeFormat('pl',{numeric:'always'});
  const label=clockOnly&&clock?clock:typeof boardRelativeDateLabel==='function'&&(row.at||row.time)
    ?boardRelativeDateLabel(row.at?date:row.date,row.at?'':row.time,now)
    :elapsed>=0&&elapsed<60?(elapsed?relative.format(-elapsed,'minute'):'Przed chwilą'):elapsed>=60&&elapsed<1440?relative.format(-Math.floor(elapsed/60),'hour'):clock||exact;
  const full=[exact,clock].filter(Boolean).join(' · ');
  if(typeof boardRelativeTimeHTML==='function'){
    return boardRelativeTimeHTML(label,full,'board-relative-time th-time').replace('<time ',`<time datetime="${row.at||row.time?date.toISOString():day}" ontouchend="showBoardDateTooltip(this)" `);
  }
  return `<time datetime="${row.at||row.time?date.toISOString():day}" title="${escAttr(full)}">${escHtml(label)}</time>`;
}
function thLabel(row){
  if(row.restoredFrom)return 'Przywrócono wartość · '+thFields[row.field]?.[0];
  if(row.field==='created')return 'Utworzono zadanie';
  if(row.field==='phase')return row.after?'Dodano fazę':'Usunięto fazę';
  if(row.field==='status'&&row.phaseId){
    const labels={'Ukończona':'Ukończono fazę','W toku':'Rozpoczęto fazę','Wstrzymana':'Wstrzymano fazę','Zablokowana':'Zablokowano fazę'};
    return labels[row.after]||'Zmieniono status fazy';
  }
  if(row.field==='blockReason'&&row.after)return 'Zgłoszono przeszkodę';
  if(row.field==='checklist'){
    const old=row.before||[],next=row.after||[];
    if(next.length>old.length)return 'Dodano pozycję listy kontrolnej';
    if(next.length<old.length)return 'Usunięto pozycję listy kontrolnej';
    const changed=next.find(item=>old.some(previous=>previous.id===item.id&&previous.done!==item.done));
    if(changed)return changed.done?'Wykonano pozycję listy kontrolnej':'Ponownie otwarto pozycję listy kontrolnej';
  }
  if(row.field==='people'){
    const old=row.before||[],next=row.after||[];
    if(next.length>old.length)return next.includes(row.by)&&!old.includes(row.by)?'Dołączono do pracy':'Przypisano wykonawcę';
    if(next.length<old.length)return old.includes(row.by)&&!next.includes(row.by)?'Zrezygnowano z pracy':'Odpięto wykonawcę';
  }
  if(['result','resultDoc','resultFile'].includes(row.field)){
    if(!row.before&&row.after)return 'Dodano rezultat pracy';
    if(row.before&&!row.after)return 'Usunięto rezultat pracy';
  }
  return row.field?'Zmieniono '+(thFields[row.field]?.[0]||row.field):row.text||'Zdarzenie';
}
function thValue(idea,task,row,value){
  if(value===null||value===undefined||value===''||Array.isArray(value)&&!value.length)return '—';
  if(row.field==='deadline'||row.legacy&&row.type==='deadline')return escHtml(workspaceDeadline(value)?.exact||value);
  if(row.field==='status')return `<span class="tw-chip">${escHtml(value)}</span>`;
  if(row.field==='phase')return escHtml(value.title);
  if(row.field==='phaseOrder'||row.field==='dependencies')return escHtml(value.map(id=>[...(task.fazy||[]),...(task.removedPhases||[])].find(phase=>phase.id===id)?.tytul||id).join(' → '));
  if(row.field==='taskProjectId')return escHtml(taskWorkspaceProjects(idea).find(project=>project.id===value)?.name||value);
  if(row.field==='results')return twWorkResult(idea,{results:value},'result');
  if(row.field==='resultDoc'||row.field==='materialDocs')return (Array.isArray(value)?value:[value]).map(id=>{
    const doc=(idea.docs||[]).find(item=>item.did===id);
    return doc?twWorkResult(idea,{resultDoc:id},'result'):'<span>Dokument niedostępny</span>';
  }).join('');
  if(row.field==='resultOfficialVoteId'){
    const doc=(idea.docs||[]).find(item=>item.officialVersions?.some(version=>version.voteId===value));
    return doc?twWorkResult(idea,{resultDoc:doc.did,resultOfficialVoteId:value},'result'):'Wersja '+escHtml(value);
  }
  if(row.field==='resources')return twWorkLinks(idea,{resources:value})||'Zasób niedostępny';
  if(row.field==='links')return value.map(link=>{
    const url=safeUserUrl(link.url);
    return url?`<a class="tw-link" href="${escAttr(url)}" target="_blank" rel="noopener noreferrer">${escHtml(link.title||url)}</a>`:escHtml(link.title||'Link');
  }).join(' · ');
  if(['files','resultFile'].includes(row.field))return (Array.isArray(value)?value:[value]).map(file=>{
    const owner=row.phaseId?[...(task.fazy||[]),...(task.removedPhases||[])].find(phase=>phase.id===row.phaseId):task;
    const available=owner?.resultFile?.id===file.id||owner?.pliki?.some(item=>item.id===file.id);
    return available?`<button class="tw-link" onclick="twDownloadWorkFile(${twArgs(idea.id,task.id,row.phaseId||'',file.id)})">${twIcon('file')} ${escHtml(file.name)}</button>`:escHtml(file.name);
  }).join(' · ');
  if(row.field==='checklist')return value.map(item=>`<div>${item.done?twIcon('check'):''}${escHtml(item.title)}</div>`).join('');
  if(row.field==='support')return escHtml([value.enabled?'Otwarte':'Zamknięte',value.count&&'Miejsca: '+value.count,value.estimate,value.deadline&&workspaceDeadline(value.deadline)?.exact,value.note,value.mode==='approval'?'Z akceptacją':'Bezpośrednio'].filter(Boolean).join(' · '));
  return escHtml(Array.isArray(value)?value.map(item=>item.title||item.name||(item.person?[item.person,item.status,item.note].filter(Boolean).join(' · '):item)).join(', '):value);
}
function thRows(idea,task,filters={}){
  const legacy=twHistoryRows(task).filter(({row})=>!row.changeBatch).map(({row,kind},i)=>({...row,id:'legacy-'+i,type:kind,legacy:true}));
  const query=(filters.query||'').trim().toLocaleLowerCase('pl');
  return [...(task.changeLog||[]),...legacy].reverse().sort((a,b)=>(+thDate(b)||0)-(+thDate(a)||0)).filter(row=>{
    const date=thDate(row),day=date&&Number.isFinite(+date)?workspaceDateKey(date):'';
    const search=()=>[thLabel(row),row.by,row.phaseTitle,row.note,row.reason,row.attachment?.title,JSON.stringify(row.before),JSON.stringify(row.after),
      ...[row.before,row.after].flat().map(value=>(idea.docs||[]).find(doc=>doc.did===value)?.title)].join(' ').toLocaleLowerCase('pl');
    return (!filters.kind||row.type===filters.kind)&&(!filters.person||(String(row.actorId??row.by)===filters.person))
      &&(!filters.phase||row.phaseId===filters.phase)&&(!filters.from||day&&day>=filters.from)
      &&(!filters.to||day&&day<=filters.to)&&(!query||search().includes(query));
  });
}
function thGroup(rows){
  const groups=[];
  for(const row of rows){
    const last=groups.at(-1),first=last?.[0],prev=last?.at(-1);
    if(!row.legacy&&first&&!row.restoredFrom&&!first.restoredFrom&&thTextFields.has(row.field)&&row.field===first.field&&row.phaseId===first.phaseId
      &&row.by&&row.by===first.by&&String(row.actorId)===String(first.actorId)&&workspaceDateKey(thDate(row))===workspaceDateKey(thDate(first))
      &&thDate(prev)-thDate(row)<=15*60000)last.push(row);
    else groups.push([row]);
  }
  return groups;
}
function thSetFilter(id,key,value){
  const state=taskWorkspaceState(id);
  if(key==='reset')state.thFilters={};
  else (state.thFilters||={})[key]=value;
  state.thLimit=40;twRefresh(id);
  const panel=twRoot(id)?.querySelector('.tw-history-panel');
  if(panel)panel.scrollTop=0;
}
function thMore(id){const state=taskWorkspaceState(id);state.thLimit=(state.thLimit||40)+40;twRefresh(id);}
function thProfile(row){
  if(!row.by)return '';
  const people=(typeof members==='undefined'?[]:members),matches=people.filter(member=>row.actorId!=null?String(member.id)===String(row.actorId):member.name===row.by);
  if(matches.length!==1)return `<strong>${escHtml(row.by)}</strong>`;
  const person=matches[0],link=`<a class="board-comment-author-name" href="#member/${encodeURIComponent(person.id)}">${escHtml(row.by)}</a>`;
  const card=typeof boardPersonHoverCardHTML==='function'&&people.filter(member=>member.name===person.name).length===1?boardPersonHoverCardHTML(person.name):'';
  return card?`<span class="board-person-hover-target board-comment-person-hover th-person">${link}<button class="tw-icon th-person-touch" type="button" aria-label="Pokaż kartę profilu" onclick="scheduleBoardPersonHover(this.parentElement,this.previousElementSibling)">${twIcon('person')}</button>${card}</span>`:link;
}
function thRenderPanel(idea,task,state){
  const filters=state.thFilters||{},rows=thRows(idea,task,filters),groups=new Map(),args=twArgs(idea.id,task.id);
  const dates=rows.slice(0,state.thLimit||40);
  for(const session of thGroup(dates)){
    const date=thDate(session[0]),day=date&&Number.isFinite(+date)?workspaceDateKey(date):'';
    const bucket=groups.get(day)||[];bucket.push(session);groups.set(day,bucket);
  }
  const options=thRows(idea,task);
  const people=[...new Map(options.filter(row=>row.by).map(row=>[String(row.actorId??row.by),row.by]))];
  const phases=[...new Map([...(task.fazy||[]).map(phase=>[phase.id,phase.tytul]),...options.filter(row=>row.phaseId).map(row=>[row.phaseId,row.phaseTitle])])];
  const dropdown=(key,label,choices)=>twDropdown(label,filters[key]||'',choices,value=>`thSetFilter(${twArgs(idea.id,key,value)})`);
  const dateInput=(key,label)=>`<button class="tw-link th-date-filter" type="button" onclick="thOpenDate(${twArgs(idea.id,key)})">${twIcon('calendar')} ${label}: ${escHtml(workspaceDeadline(filters[key])?.exact||'dowolnie')}</button>`;
  const filterCount=Object.values(filters).filter(Boolean).length;
  return `<aside class="tw-history-panel" aria-label="Historia zmian" onkeydown="if(event.key==='Escape'){event.stopPropagation();twToggleHistory(${args})}">
    <header><h2>Historia zmian</h2><button class="tw-icon tw-action tw-history-close" type="button" ${twHint('Zamknij historię zmian')} onclick="twToggleHistory(${args})">${twActionIcon('close')}</button></header>
    <div class="tw-history-tools">${dropdown('kind','Rodzaj',thKinds)}${(task.changeLog||[]).some(row=>row.batchId!==task.changeLog[0].batchId)?twMenu('Wersje','Wersje',twOption('Porównaj dwie wersje',`thCompare(${args})`)):''}</div>
    <details class="th-filters ${filterCount?'tw-action-active':''}" ${filterCount?'open':''}><summary class="tw-icon tw-action" ${twHint(filterCount?`Filtry historii · aktywne: ${filterCount}`:'Filtry historii')}>${twIcon('filter')}${filterCount?`<small class="tw-filter-count">${filterCount}</small>`:''}</summary>
      <form class="th-search" onsubmit="event.preventDefault();thSetFilter(${twArgs(idea.id,'query')},this.elements.query.value)"><input name="query" aria-label="Szukaj w historii" placeholder="Szukaj w historii" value="${escAttr(filters.query||'')}"><button class="tw-icon" aria-label="Szukaj">${twIcon('search')}</button></form>
      <div class="th-filter-grid">${dropdown('person','Osoba',[['','Wszystkie osoby'],...people])}${dropdown('phase','Faza',[['','Wszystkie fazy'],...phases])}
      ${dateInput('from','Od')}${dateInput('to','Do')}</div>
      ${filterCount?`<button class="tw-link" onclick="thSetFilter(${twArgs(idea.id,'reset')})">Wyczyść filtry</button>`:''}
    </details>
    ${[...groups].map(([day,sessions])=>{
      const today=workspaceDateKey(new Date()),heading=day===today?'Dzisiaj':day===workspaceDateOffset(today,-1)?'Wczoraj':day?workspaceDeadline(day)?.exact:'Bez daty';
      return `<section><h3>${escHtml(heading)}</h3><ol>${sessions.map(session=>thEntry(idea,task,session)).join('')}</ol></section>`;
    }).join('')||'<p class="tw-empty">Brak zmian w tym widoku.</p>'}
    ${rows.length>dates.length?`<button class="tw-link" onclick="thMore(${idea.id})">Pokaż starsze zmiany</button>`:''}
  </aside>`;
}
function thEntry(idea,task,session){
  const row=session[0],args=twArgs(idea.id,task.id,row.id),text=thTextFields.has(row.field)||row.legacy&&row.type==='edit'&&row.before!==undefined;
  const icon={deadline:'calendar',edit:'pen',phase:'check',material:'file',organization:'person'}[row.type]||'history';
  const target=thTarget(task,row),eventDetails=row.field==='phase'&&!row.after;
  const menu=(target?twOption('Przejdź do elementu',`thJump(${args})`):'')+
    (eventDetails?twOption('Podejrzyj usuniętą fazę',`thRemoved(${args})`):'')+
    (!row.legacy?twOption('Zobacz zadanie w tym momencie',`thPreview(${args})`)+twOption('Kopiuj link do zmiany',`thCopy(${args})`):'')+
    (thCanRestore(idea,task,row)?twOption(eventDetails?'Przywróć fazę':'Przywróć poprzednią wartość',`thRestore(${args})`):'');
  return `<li data-th-event="${escAttr(row.id)}"><span class="tw-history-mark ${escAttr(row.type)}">${twIcon(icon)}</span><div class="tw-history-entry">
    <div class="th-entry-head">${thProfile(row)}${thTime(row)}${menu?twMenu('Opcje zdarzenia',twActionIcon('more'),menu,'tw-action-menu'):''}</div>
    <p>${escHtml(thLabel(row))}</p>
    ${row.phaseTitle?target?`<button class="tw-link" onclick="thJump(${args})">${escHtml(row.phaseTitle)}</button>`:eventDetails?`<button class="tw-link" onclick="thRemoved(${args})">${escHtml(row.phaseTitle)}</button>`:`<small>${escHtml(row.phaseTitle)}</small>`:''}
    ${text?`<details class="th-change" ontoggle="thExpand(this,${args})"><summary>${session.length>1?`${thTime(session.at(-1),Date.now(),true)}–${thTime(row,Date.now(),true)} · ${session.length} ${session.length%10>=2&&session.length%10<=4&&!(session.length%100>=12&&session.length%100<=14)?'zmiany':'zmian'}`:'Rozwiń zmianę'} ${twIcon('chevron')}</summary><div data-th-diff data-th-ids="${escAttr(session.map(item=>item.id).join(','))}"></div></details>`:
      row.before!==undefined&&!['created','phase'].includes(row.field)?`<div class="th-values"><span>${thValue(idea,task,row,row.before)}</span><span aria-hidden="true">→</span><span>${thValue(idea,task,row,row.after)}</span></div>`:''}
    ${row.legacy&&row.attachment?.documentId?thValue(idea,task,{field:'resultDoc'},row.attachment.documentId):''}
  </div></li>`;
}
function thGet(id,tid,eventId){
  const {idea,t}=twFindTask(id,tid);
  if(!t||!canAccessTw(idea))return {};
  return {idea,task:t,row:t.changeLog?.find(item=>item.id===eventId)||thRows(idea,t).find(item=>item.id===eventId)};
}
function thExpand(details,id,tid,eventId,full=false){
  if(!details.open)return;
  const host=details.querySelector('[data-th-diff]');
  if(!host||host.dataset.ready&&!full)return;
  host.dataset.ready='true';
  const {idea,task,row}=thGet(id,tid,eventId);
  if(!row)return;
  const ids=new Set(host.dataset.thIds.split(','));
  const session=row.legacy?[row]:(task.changeLog||[]).filter(item=>ids.has(item.id));
  const parts=session.length>1?[{before:session[0].before,after:session.at(-1).after},...session]:session;
  host.innerHTML=parts.map((item,index)=>`<div class="tw-history-diff">${session.length>1?`<small>${index?thTime(item):'Podsumowanie sesji'}</small>`:''}<div>${thDiff(item.before,item.after,full)}</div></div>`).join('')+
    (full?'':`<button class="tw-link" onclick="thExpand(this.closest('details'),${twArgs(idea.id,task.id,eventId)},true)">Pokaż pełne porównanie</button>`);
}
function thTarget(task,row){
  if(row.phaseId)return (task.fazy||[]).some(phase=>phase.id===row.phaseId)?'phase':'';
  if(row.field==='phaseOrder'||row.field==='checklist')return 'timeline';
  if(['result','results','resultDoc','resultFile','deliverable','resultOfficialVoteId'].includes(row.field))return 'result';
  if(['files','materialDocs'].includes(row.field))return 'materials';
  if(row.field==='resources')return 'resources';
  if(row.field==='opis'||row.field==='desc')return 'goal';
  return row.field?'meta':'';
}
function thJump(id,tid,eventId){
  const {idea,task,row}=thGet(id,tid,eventId),target=row&&thTarget(task,row);
  if(!target)return;
  const state=taskWorkspaceState(id),wasPreview=!!state.thPreview;
  delete state.thPreview;
  if(wasPreview)twRefresh(id);
  if(row.phaseId)twExpanded(idea,task).add(row.phaseId);
  twSetDetailTab(id,tid,['materials','resources'].includes(target)?target:'overview');
  const root=twRoot(id),detail=(root?.querySelector('.tw-modal')||root)?.querySelector('.tw-detail-content');
  const element=target==='phase'?[...(detail?.querySelectorAll('[data-tw-phase]')||[])].find(el=>el.dataset.twPhase===row.phaseId):detail?.querySelector('[data-tw-section="'+target+'"]');
  if(!element)return;
  if(target==='phase')element.querySelector('details').open=true;
  const panel=root.querySelector('.tw-history-panel');
  if(panel&&matchMedia('(max-width:940px)').matches)twToggleHistory(id,tid);
  const updated=twRoot(id),active=(updated?.querySelector('.tw-modal')||updated)?.querySelector('.tw-detail-content');
  const node=target==='phase'?[...(active?.querySelectorAll('[data-tw-phase]')||[])].find(el=>el.dataset.twPhase===row.phaseId):active?.querySelector('[data-tw-section="'+target+'"]');
  node?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  node?.classList.add('th-highlight');setTimeout(()=>node?.classList.remove('th-highlight'),1800);
}
function thRemoved(id,tid,eventId){
  const {idea,task,row}=thGet(id,tid,eventId);
  if(row?.field!=='phase'||!row.before||row.after)return;
  const old=row.before;
  appModal(`<h3>${escHtml(old.title)}</h3><p>Usunięta faza · ${thTime(row)}</p>
    <div class="th-snapshot">${Object.entries(old).filter(([field,value])=>field!=='title'&&value&&(!Array.isArray(value)||value.length)).map(([field,value])=>
    `<div><b>${escHtml(thFields[field]?.[0]||field)}</b><div>${thValue(idea,task,{field,phaseId:row.phaseId},value)}</div></div>`).join('')}</div>
    <button class="inv-secondary" onclick="closeAppModal()">Zamknij</button>`);
}
function thCanRestore(idea,task,row){
  if(!row||row.legacy||row.before===undefined||!twCanChange(idea,task)||task.ukonczone||projectWorkLocked(idea))return false;
  const current=row.phaseId?task.fazy?.find(phase=>phase.id===row.phaseId):task;
  if(row.field==='phase')return !current&&!!row.before&&!row.after&&task.removedPhases?.some(phase=>
    phase.id===row.phaseId&&phase.stan!=='zrobiona'&&!phase.resources?.length&&!phase.dependencies?.length&&!phase.joinRequests?.length&&!twPhasePeople(phase).length);
  if(!current||current.stan==='zrobiona'||!thRestorable.has(row.field)||row.field==='title'&&!row.before
    ||row.field==='deadline'&&row.before&&!workspaceDateKey(row.before))return false;
  const live=row.field==='title'?twTitle(current):row.field==='deadline'?current.deadline||current.termin:
    row.field==='opis'&&!row.phaseId?current.opis||current.desc:row.field==='deliverable'?current.deliverable||current.rezultat:current[row.field];
  return !thEqual(live||'',row.before||'');
}
function thOpenDate(id,key){
  const day=taskWorkspaceState(id).thFilters?.[key]||workspaceDateKey(new Date());
  twDatePicker={id,month:day.slice(0,7),choose:day=>`thApplyDate(${twArgs(id,key,day)})`,clearLabel:'Wyczyść datę'};
  appModal(`<h3>${key==='from'?'Od kiedy':'Do kiedy'}</h3><div id="tw-date-picker">${twDateGrid()}</div>`);
}
function thApplyDate(id,key,day){closeAppModal();thSetFilter(id,key,day);}
function thRestore(id,tid,eventId,confirmed=false){
  const {idea,task,row}=thGet(id,tid,eventId);
  if(!thCanRestore(idea,task,row))return;
  if(!confirmed)return appModal(`<h3>Przywrócić poprzednią wartość?</h3><p>${escHtml(thLabel(row))}. Pozostałe wartości zostaną zachowane.</p>
    <div class="app-modal-actions">${twAction('Anuluj przywracanie','close','closeAppModal()')}${twAction('Potwierdź przywrócenie','check',`thRestore(${twArgs(id,tid,eventId)},true)`,{primary:true})}</div>`);
  thCapture(idea,task);
  if(row.field==='phase'){
    const old=task.removedPhases.find(item=>item.id===row.phaseId);
    const order=task.changeLog.find(item=>item.batchId===row.batchId&&item.field==='phaseOrder')?.before||[];
    const index=order.indexOf(old.id);
    const previousPhases=task.fazy.slice();
    task.fazy.splice(index<0?task.fazy.length:index,0,old);
    twCarryTaskAssignments(task,previousPhases);
    task.removedPhases=task.removedPhases.filter(item=>item!==old);
    twRenumber(task);
  }else{
    const work=row.phaseId?task.fazy.find(item=>item.id===row.phaseId):task,value=row.before??'';
    const key=row.field==='title'&&row.phaseId?'tytul':row.field;
    work[key]=value;
    if(!row.phaseId){
      if(key==='title')work.tytul=value;
      if(key==='opis'&&work.desc===row.after)work.desc=value;
      if(key==='deadline')work.termin=value;
      if(key==='deliverable'&&work.rezultat===row.after)work.rezultat=value;
    }
  }
  thCapture(idea,task,{restoredFrom:eventId});queuePersistence();closeAppModal();twRefresh(id);
}
function thPreview(id,tid,eventId){
  const {idea,task,row}=thGet(id,tid,eventId);
  if(!row||row.legacy)return;
  const state=thStateAt(thSnapshot(idea,task),task.changeLog,eventId);
  if(!state)return;
  const view=taskWorkspaceState(id);
  view.thPreview={taskId:task.id,eventId};
  twRefresh(id);
}
function thEndPreview(id){delete taskWorkspaceState(id).thPreview;twRefresh(id);}
function thHistoricDetail(idea,task,row){
  const snapshot=thStateAt(thSnapshot(idea,task),task.changeLog,row.id);
  if(!snapshot)return '';
  const work=(data,phaseId)=>({...data,id:phaseId||task.id,tytul:data.title,
    stan:({Ukończona:'zrobiona','W toku':'w_toku'})[data.status]||'nieobsadzona',
    paused:data.status==='Wstrzymana',wlasciciele:data.people||[],wspolpracownicy:[],
    ...(data.status==='Zablokowana'?{blockReason:data.blockReason||'Zablokowana'}:{})});
  const details={...work(snapshot.task),createdBy:task.createdBy,createdAt:task.createdAt,date:task.date,
    assignees:snapshot.task.people,ukonczone:['Gotowe','Ukończone'].includes(snapshot.task.status),
    workStatus:snapshot.task.status==='W toku'?'progress':'open',
    fazy:snapshot.phaseOrder.map(id=>snapshot.phases[id]&&work(snapshot.phases[id],id)).filter(Boolean)};
  return `<div class="th-historic"><div class="th-preview-banner"><span>Wersja historyczna · ${thTime(row)}</span><button class="tw-link" onclick="thEndPreview(${idea.id})">Wróć do aktualnej</button></div>
    ${twDetail(idea,details,false,{historical:true,skills:snapshot.task.skills||[]})}</div>`;
}
function thCompare(id,tid,first='',second=''){
  const {idea,t:task}=twFindTask(id,tid);
  if(!task||!canAccessTw(idea))return;
  const versions=[...new Map((task.changeLog||[]).map(row=>[row.batchId,row])).values()];
  const rows=versions.slice().reverse();
  if(rows.length<2)return;
  const valid=value=>rows.some(row=>row.id===value);
  if(!valid(first))first=rows[1].id;
  if(!valid(second))second=rows[0].id;
  const snapshot=thSnapshot(idea,task),a=thStateAt(snapshot,task.changeLog,first),b=thStateAt(snapshot,task.changeLog,second);
  const choices=rows.map(row=>[row.id,`${thDate(row).toLocaleString('pl',{dateStyle:'short',timeStyle:'short'})} · ${thLabel(row)}`]);
  const changes=thChanges(a,b);
  appModal(`<div class="tw th-compare"><h3>Porównanie wersji zadania</h3><div class="th-filter-grid">
    ${twDropdown('Wcześniejsza',first,choices,key=>`thCompare(${twArgs(id,tid,key,second)})`)}
    ${twDropdown('Późniejsza',second,choices,key=>`thCompare(${twArgs(id,tid,first,key)})`)}
    </div><div class="th-snapshot">${changes.map(change=>`<section><h4>${escHtml(thLabel(change))}${change.phaseId?' · '+escHtml((b.phases[change.phaseId]||a.phases[change.phaseId])?.title||''):''}</h4>
    ${thTextFields.has(change.field)?`<div class="tw-history-diff">${thDiff(change.before,change.after,true)}</div>`:
      `<div class="th-values"><span>${thValue(idea,task,change,change.before)}</span> → <span>${thValue(idea,task,change,change.after)}</span></div>`}</section>`).join('')||'<p>Wybrane wersje są identyczne.</p>'}</div>
    <button class="inv-secondary" onclick="closeAppModal()">Zamknij</button></div>`);
}
async function thCopy(id,tid,eventId){
  const link=location.href.split('#')[0]+`#idea/${id}/zadania?task=${encodeURIComponent(tid)}&change=${encodeURIComponent(eventId)}`;
  try{await navigator.clipboard.writeText(link);toast('Skopiowano link do zmiany.','ok');}
  catch{appModal(`<h3>Link do zmiany</h3><input readonly value="${escAttr(link)}" onclick="this.select()">`);}
}
function thRoute(id,tid,eventId){
  const {task,row}=thGet(id,tid,eventId);
  if(!task||!row)return;
  const state=taskWorkspaceState(id);
  state.selected=task.id;state.modalTask=task.id;state.historyTask=task.id;state.thFilters={};
  state.thLimit=Math.max(40,thRows(twFindTask(id,tid).idea,task).findIndex(item=>item.id===eventId)+1);
  twRefresh(id);
  const target=[...(twRoot(id)?.querySelectorAll('[data-th-event]')||[])].find(el=>el.dataset.thEvent===eventId);
  target?.scrollIntoView({block:'center'});target?.classList.add('th-highlight');
}
