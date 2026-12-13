import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
const deadline=await readFile(new URL('../assets/workspace/task-deadline.js',import.meta.url),'utf8');
const workspace=await readFile(new URL('../assets/workspace/idea-tasks.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const history=await readFile(new URL('../assets/workspace/task-history.js',import.meta.url),'utf8');
function context(){
  const data=new Map(),states=new Map();
  const env=vm.createContext({
    Date,Intl,crypto,MY_NAME:'Anna',members:[{id:'m-anna',name:'Anna'}],projectWorkLocked:idea=>!!idea.locked,currentUserSubject:()=> 'anna',canOpenPrivateIdeaDraft:()=>false,isPrivateIdeaDraft:idea=>idea.private,
    localStorage:{getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)},parsePlDateTime:value=>new Date(value),
    taskWorkspaceCanEdit:idea=>!!idea.member&&!idea.locked,authorOf:idea=>({name:idea.manager?'Anna':'Inna osoba'}),isActiveProjectMember:idea=>!!idea.member,
    taskWorkspaceStatus:task=>({key:task.done?'done':'open',label:task.done?'Gotowe':'Do podjęcia'}),
    taskWorkspaceProjects:idea=>idea.projects||[],participantsOf:()=>['Anna'],taskWorkspaceState:id=>states.get(id)||states.set(id,{view:'list',search:''}).get(id),
    openWorkspaceTaskCreate(){},openWorkspaceTaskMaterial(){},taskWorkspaceRefresh(){},openTaskThreadFromDiscussion(){},toggleTaskDiscussion(){},addTask(){},discoverChatContacts:()=>[],discoverChatMessages:()=>[],persistChatMessages(){},
    renderProjectSettingsTab:()=>'',taskWorkspaceSelect(){},followWorkspaceTaskLink(){},parseAppRoute:()=>({}),
    setInterval(){},document:{getElementById:()=>null,addEventListener(){}},ideas:[],queuePersistence(){},migrateTaskModel(){},processTaskCompletion(){},
    escHtml:String,escAttr:String,safeUserUrl:value=>String(value||''),profileGearIcon:()=>'<svg></svg>',draftHeaderIcon:()=>'<svg></svg>',IC:{cal:'<svg></svg>'},dictionaryEntries:()=>[],duRecord:()=>null,
    duCatalog:()=>({rows:[]}),duResolveId:id=>id,duFind:()=>null,duNorm:value=>String(value||'').trim().toLowerCase(),duUnlevel:value=>String(value||'').replace(/\s+[Pp]\d+$/, ''),
    ideaAddButton:(label,action)=>`<button onclick="${action}">${label}</button>`,ideaAddIcon:()=>'<svg></svg>',
    boardRelativeTimeHTML:label=>`<time>${label}</time>`,duEntryIcon:()=>'<svg></svg>',
    taskWorkspaceMaterialCount:()=>0,chatSetting:()=>null,memberAvatarContent:()=>'<img alt="">',
    renderTaskFileManager:()=>'',taskWorkspaceActivityHTML:()=>'',fmtDate:String
  });
  const people=html.match(/^function taskWorkspacePeople.*$/m)[0];
  const contributors=html.match(/^function taskContributors.*$/m)[0];
  const composer=html.slice(html.indexOf('function richDescriptionEditor('),html.indexOf('function projectCardRichEditor('));
  const safeId=html.match(/^function safeId.*$/m)[0];
  vm.runInContext([deadline,contributors,people,composer,safeId,history,workspace].join('\n'),env);
  return env;
}
test('relative task deadlines use Polish plurals and exclude completed tasks from overdue',()=>{
  const env=context(),today='2026-12-12';
  assert.equal(env.workspaceDeadline('2026-12-12',{today}).label,'Dzisiaj');
  assert.equal(env.workspaceDeadline('2026-12-15',{today}).label,'Za 3 dni');
  assert.equal(env.workspaceDeadline('2026-12-26',{today}).label,'Za 2 tygodnie');
  assert.equal(env.workspaceDeadline('2026-12-10',{today}).label,'2 dni po terminie');
  assert.equal(env.workspaceDeadline('2026-12-10',{today,done:true}).tone,'');
  assert.equal(env.twDeadGroup({done:true,deadline:'2026-12-10'},today),'pastDone');
});
test('date groups are exclusive and custom views share task objects but keep separate placement',()=>{
  const env=context(),today='2026-12-12',task={id:'a',deadline:'2026-12-13',assignees:['Anna','Marta']};
  const rows=[task,{id:'b',deadline:'2026-12-14'},{id:'c',deadline:'2026-12-25'},{id:'d'}];
  const idea={id:1,tasks:rows,member:true};
  const dates=env.twLanesFor(idea,rows,{positions:{},columns:[]},'deadline',today);
  assert.equal(dates.flatMap(lane=>lane.tasks).length,rows.length);
  assert.equal(dates.find(lane=>lane.id==='tomorrow').tasks[0],task);
  assert.equal(dates.find(lane=>lane.id==='next').tasks[0].id,'b');
  const people=env.twLanesFor(idea,rows,{positions:{},columns:[]},'person',today);
  assert.equal(people.find(lane=>lane.id==='Anna').tasks[0],task);
  assert.equal(people.find(lane=>lane.id==='Marta').tasks[0],task);
  const a={columns:[{id:'one',name:'Kolumna'}],positions:{a:'one'}};
  const b={columns:[{id:'one',name:'Kolumna'}],positions:{}};
  assert.equal(env.twLanesFor(idea,rows,a,'custom',today).find(lane=>lane.id==='one').tasks[0],task);
  assert.equal(env.twLanesFor(idea,rows,b,'custom',today)[0].tasks[0],task);
});
test('list selects the first visible task and the board only renders details inside a modal',()=>{
  const env=context(),task={id:'first',title:'Pierwsze zadanie',createdBy:'Anna',people:[],fazy:[]};
  const idea={id:1,tasks:[task],member:true,manager:true};env.ideas.push(idea);
  const list=env.twRender(idea,1);
  assert.match(list,/tw-list-layout/);
  assert.match(list,/tw-selected-detail[\s\S]*Pierwsze zadanie/);
  assert.doesNotMatch(list,/Oś czasu/);
  env.taskWorkspaceState(1).view='board';
  assert.doesNotMatch(env.twRender(idea,1),/tw-selected-detail|role="dialog"/);
  env.taskWorkspaceState(1).modalTask=task.id;
  const board=env.twRender(idea,1);
  assert.match(board,/tw-board[\s\S]*role="dialog"[\s\S]*tw-detail-content/);
});

test('private views are visible only for their author and shared placement cannot replace structure',()=>{
  const env=context(),idea={id:1,tasks:[],member:true,manager:false};
  const personal={id:'mine',name:'Moje etapy',owner:'anna',private:true,group:'custom',columns:[],positions:{}};
  assert.equal(env.twSaveView(idea,personal),true);
  assert.equal(env.twViews(idea).some(view=>view.id==='mine'),true);
  assert.equal(idea.taskBoardViews,undefined);
  env.currentUserSubject=()=> 'inny-uzytkownik';
  assert.equal(env.twViews(idea).some(view=>view.id==='mine'),false);
  assert.equal(env.twSaveView(idea,personal),false);
  assert.equal(env.twSaveView(idea,{id:'shared',group:'custom'}),false);
  env.twSharedPosition(idea,{id:'default',group:'custom',positions:{t:'a'},order:['t']});
  assert.equal(idea.taskBoardViews[0].group,'status');
  assert.equal(idea.taskBoardViews[0].positions.t,'a');
});

test('legacy discussion and replies are retained in the task chat',()=>{
  const env=context(),task={id:'t',title:'Zadanie',watki:[{id:'one',posty:[{id:'p',osoba:'Anna',tekst:'Wątek',kiedy:'2026-12-10',odpowiedzi:[{id:'reply',osoba:'Marta',tekst:'Odpowiedź',kiedy:'2026-12-11'}]}]}]};
  const idea={id:1,tasks:[task],member:true};env.ideas.push(idea);
  const c=env.twChatContact(idea,task),legacy=JSON.stringify(task.watki);
  assert.deepEqual(Array.from(env.discoverChatMessages(c),row=>row.text),['Wątek','Odpowiedź']);
  env.persistChatMessages(c,[...env.discoverChatMessages(c),{by:'Anna',text:'Nowa wiadomość',at:'2026-12-12T10:00:00Z'}]);
  assert.equal(task.workspaceMessages.length,1);
  assert.equal(JSON.stringify(task.watki),legacy);
  idea.member=false;
  assert.equal(env.discoverChatMessages(c).length,0);
});

test('phase participation grants phase editing and list visibility without task editing',()=>{
  const env=context(),phase={id:'review',tytul:'Weryfikacja',wlasciciele:['Anna'],stan:'w_toku'};
  const task={id:'task',createdBy:'Marta',assignedTo:'Marta',people:['Marta','Anna'],fazy:[phase]};
  const idea={id:1,member:true,tasks:[task]};
  env.ideas.push(idea);
  env.taskWorkspaceState(1).mine=true;
  assert.equal(env.twRows(idea,{order:[]})[0],task);
  assert.equal(env.twCanChange(idea,task),false);
  assert.equal(env.twPhaseContext(1,'task','review').work,true);
  assert.equal(env.twPhaseContext(1,'task','review').structure,false);
});

test('dependencies block unfinished work and indirect cycles are rejected',()=>{
  const env=context(),first={id:'first',tytul:'Szkic'},second={id:'second',dependencies:['first']},third={id:'third',dependencies:['second']};
  const task={fazy:[first,second,third]};
  assert.equal(env.twCanDepend(task,first,'third'),false);
  assert.equal(env.twCanDepend(task,third,'first'),true);
  assert.equal(env.twPhaseStatus(task,second)[0],'blocked');
  first.stan='zrobiona';
  assert.equal(env.twPhaseStatus(task,second)[0],'open');
  second.stan='w_toku';
  assert.equal(env.twProgress(task).done,1);
});

test('configured phase support is filled and reopens without assigning the whole task',()=>{
  const env=context(),phase={id:'review',wlasciciele:['Marta'],stan:'nieobsadzona',support:{enabled:true,count:2}};
  const task={fazy:[phase]};
  assert.equal(env.twSupportTarget(task).phase,phase);
  env.twAddWorker(task,phase,'Anna');
  assert.equal(env.twSupportSlots(phase,true),0);
  assert.equal(env.twTaskOwners(task).length,0);
  phase.wspolpracownicy=[];
  assert.equal(env.twSupportSlots(phase,true),1);
});

test('list and modal share a timeline with legacy phase labels and independent disclosures',()=>{
  const env=context(),task={id:'task',tytul:'Projekt',createdBy:'Marta',people:['Anna'],fazy:[
    {id:'one',tytul:'Szkic',stan:'zrobiona',wlasciciele:['Anna']},
    {id:'two',tytul:'Recenzja',stan:'w_toku',wlasciciele:['Anna']}
  ]};
  const idea={id:1,member:true,tasks:[task]};
  env.ideas.push(idea);
  env.twExpanded(idea,task).add('one');
  env.twExpanded(idea,task).add('two');
  for(const html of [env.twDetail(idea,task),env.twModal(idea,task)]){
    assert.match(html,/Przebieg pracy/);
    assert.match(html,/1 z 2 faz/);
    assert.equal((html.match(/<details open ontoggle="twRememberPhase/g)||[]).length,2);
    assert.doesNotMatch(html,/w_toku|Pełny widok faz|Pojedyncze zadanie/);
  }
  assert.equal(env.workspaceDeadline('2026-07-12',{today:'2026-12-12'}).label,'5 miesięcy po terminie');
});

test('task details keep the description, materials and resources available in separate sections',()=>{
  const env=context(),task={id:'task',title:'Projekt',createdBy:'Marta',opis:'Opis zadania',materialDocs:['doc'],resources:[{id:'room',kind:'resource'}],fazy:[]};
  const idea={id:1,member:true,tasks:[task],docs:[{did:'doc',title:'Notatki'}],sharedResources:[{id:'room',name:'Sala'}]};
  env.ideas.push(idea);
  const detail=env.twDetail(idea,task);
  assert.match(detail,/data-tw-section="goal"[\s\S]*Opis zadania/);
  assert.match(detail,/data-tw-section="materials"[\s\S]*Notatki/);
  assert.match(detail,/data-tw-section="resources"[\s\S]*>Sala</);
  assert.match(detail,/Dołącz do zadania/);
});

test('change history is rendered beside the selected task and filters real entries',()=>{
  const env=context(),task={id:'a',title:'Projekt',fazy:[],history:[
    {text:'Zmieniono termin',kind:'deadline',by:'Anna',at:'2026-12-13T10:00:00Z',before:'2026-12-15',after:'2026-12-18'},
    {text:'Zmieniono opis fazy',kind:'edit',by:'Marta',at:'2026-12-12T10:00:00Z',before:'Stary opis',after:'Nowy opis'},
    {text:'Dodano materiał',date:'2026-12-11'}
  ]};
  const idea={id:1,member:true,tasks:[task]};
  env.ideas.push(idea);
  const state=env.taskWorkspaceState(1);
  assert.doesNotMatch(env.twRender(idea,1),/<aside class="tw-history-panel"/);
  state.historyTask=task.id;
  const html=env.twRender(idea,1);
  assert.match(html,/tw-with-history/);
  assert.match(html,/15 grudnia 2026.*18 grudnia 2026/);
  assert.match(env.thDiff('Stary opis','Nowy opis'),/<del>Stary<\/del><ins>Nowy<\/ins> opis/);
  state.thFilters={kind:'material'};
  assert.match(env.twHistoryPanel(idea,task,state),/Dodano materiał/);
  assert.doesNotMatch(env.twHistoryPanel(idea,task,state),/Nowy opis/);
  const rows=env.twHistoryRows(task,'all',new Date('2026-12-13T10:12:00Z'));
  assert.equal(rows[0].group,'Dzisiaj');
  assert.equal(rows[0].label,'12 min temu');
  assert.equal(rows[1].group,'Wczoraj');
});

test('task history keeps word-level changes, prior dates and phase document references after serialization',()=>{
  const env=context(),phase={id:'p1',tytul:'Badanie',opis:'Opis fazy',pliki:[]};
  const task={id:'a',title:'Projekt',createdBy:'Anna',opis:'Porównaj trzy warianty',deadline:'2026-12-15',fazy:[phase]};
  const idea={id:1,member:true,tasks:[task],docs:[{did:'d1',title:'Analiza.docx'}]};
  env.ideas.push(idea);
  env.thCapture(idea,task,{baseline:true});
  task.opis='Porównaj dwa warianty';
  env.thCapture(idea,task);
  const edit=task.changeLog[0];
  assert.equal(env.thDiff(edit.before,edit.after),'Porównaj <del>trzy</del><ins>dwa</ins> warianty');
  task.deadline='2026-12-18';
  phase.materialDocs=['d1'];
  phase.pliki=[{id:'file-id',nazwa:'plik.pdf',dane:'data:application/pdf;base64,verylongdata'}];
  env.thCapture(idea,task);
  task.removedPhases=[phase];task.fazy=[];
  env.thCapture(idea,task);
  const persisted=JSON.parse(JSON.stringify(task));
  assert.doesNotMatch(JSON.stringify(persisted.changeLog),/verylongdata/);
  const date=persisted.changeLog.find(row=>row.field==='deadline');
  assert.equal(date.before,'2026-12-15');
  assert.equal(date.after,'2026-12-18');
  const removed=persisted.changeLog.find(row=>row.field==='phase');
  assert.equal(removed.before.opis,'Opis fazy');
  const link=persisted.changeLog.find(row=>row.field==='materialDocs'&&row.phaseId==='p1');
  assert.match(env.thValue(idea,persisted,link,link.after),/openDoc/);
  assert.match(env.thValue(idea,persisted,link,link.after),/Analiza.docx/);
  const state=env.thStateAt(env.thSnapshot(idea,persisted),persisted.changeLog,edit.id);
  assert.equal(state.task.deadline,'2026-12-15');
  assert.deepEqual([...state.phaseOrder],['p1']);
  assert.equal(env.thRows(idea,persisted,{person:'m-anna',query:'trzy'}).length,1);
  assert.equal(env.thRows(idea,persisted,{person:'inna'}).length,0);
  env.queuePersistence=()=>{};env.closeAppModal=()=>{};env.twRefresh=()=>{};
  env.thRestore(idea.id,task.id,edit.id,true);
  assert.equal(task.opis,'Porównaj trzy warianty');
  assert.equal(task.deadline,'2026-12-18');
  assert.equal(task.changeLog.at(-1).restoredFrom,edit.id);
  idea.locked=true;
  assert.equal(env.thCanRestore(idea,task,edit),false);
});

test('removed phases can be previewed and restored without restoring unrelated fields',()=>{
  const env=context(),phase={id:'p1',tytul:'Badanie',opis:'Opis fazy',pliki:[],stan:'nieobsadzona'};
  const task={id:'a',title:'Projekt',createdBy:'Anna',deadline:'2026-12-15',fazy:[phase]};
  const idea={id:1,member:true,tasks:[task]};
  env.ideas.push(idea);
  env.thCapture(idea,task,{baseline:true});
  task.removedPhases=[phase];task.fazy=[];
  env.thCapture(idea,task);
  const event=task.changeLog.find(row=>row.field==='phase');
  let dialog='';
  env.appModal=html=>{dialog=html;};env.closeAppModal=()=>{};env.twRefresh=()=>{};
  env.thRemoved(1,'a',event.id);
  assert.match(dialog,/Opis fazy/);
  task.deadline='2026-12-18';
  env.thRestore(1,'a',event.id,true);
  assert.equal(task.fazy[0].id,'p1');
  assert.equal(task.deadline,'2026-12-18');
  assert.equal(task.changeLog.at(-1).restoredFrom,event.id);
  const historical=env.thHistoricDetail(idea,task,event);
  assert.match(historical,/Wersja historyczna/);
  assert.doesNotMatch(historical,/tw-edit-field|twStartPhase|twWorkEditor/);
});

test('a task joins directly until phases exist and keeps assignments across both transitions',()=>{
  const env=context(),task={id:'new',createdBy:'Anna',fazy:[]},idea={id:1,tasks:[task],member:true};
  env.ideas.push(idea);
  env.twWorkChanged=()=>{};
  env.closeAppModal=()=>{};
  env.notifyDemoPerson=()=>{};
  assert.deepEqual(Array.from(env.twJoinTargets(task)),[null]);
  env.twJoinTask(1,'new');
  assert.deepEqual(Array.from(task.assignees),['Anna']);
  task.fazy=[{id:'p',stan:'nieobsadzona',wlasciciele:[],wspolpracownicy:[]}];
  env.twCarryTaskAssignments(task,[]);
  assert.deepEqual(Array.from(env.twPeopleAcrossPhases(task.fazy)),['Anna']);
  assert.deepEqual(Array.from(env.twJoinTargets(task)),[]);
  const previous=task.fazy;
  previous[0].wspolpracownicy=['Marta','Anna'];
  task.fazy=[];
  env.twCarryTaskAssignments(task,previous);
  assert.deepEqual(Array.from(task.assignees),['Anna','Marta']);
  assert.equal(task.assignedTo,'Anna');
});

test('existing phased tasks expose only phase workers and phase join targets',()=>{
  const env=context(),first={id:'a',stan:'w_toku',wlasciciele:['Marta'],wspolpracownicy:['Piotr']};
  const second={id:'b',stan:'nieobsadzona',wlasciciele:[]};
  const existing={assignedTo:'Anna',assignees:['Anna'],fazy:[first,second]};
  assert.deepEqual(Array.from(env.taskWorkspacePeople(existing)),['Marta','Piotr']);
  assert.deepEqual(Array.from(env.twJoinTargets(existing),phase=>phase.id),['b']);
  assert.deepEqual(Array.from(env.taskWorkspacePeople({...existing,fazy:[]})),['Anna']);
});

test('new task selection stores dictionary IDs and existing phases supply deduplicated competency references',()=>{
  const env=context();
  const law={id:'law',name:'Analiza prawna',category:'competency',status:'active'};
  const data={id:'data',name:'Analiza danych',category:'competency',status:'active'};
  env.dictionaryEntries=()=>[law,data];env.duCatalog=()=>({rows:env.dictionaryEntries()});
  env.duRecord=id=>env.dictionaryEntries().find(term=>term.id===id);
  env.duFind=(name,category,terms=env.dictionaryEntries())=>terms.find(term=>term.name===name&&term.category===category);
  const picker={querySelectorAll:()=>[{value:law.name}]};
  const task={...env.twCompetencyPatch({},picker),fazy:[{skillTermIds:['law','data']}]};
  assert.deepEqual(Array.from(task.skillTermIds),['law']);
  assert.deepEqual(Array.from(env.twTaskCompetencyIds(task)),['law','data']);
  assert.match(env.twSkillPicker(task,'',true),/type="checkbox" value="Analiza prawna" checked/);
  assert.doesNotMatch(env.twSkillNames([law.name]),/tw-chip/);
});

test('the existing law task keeps its phases and a stored project remains linked without project controls',()=>{
  const env=context();
  env.utf8ToBase64=()=> 'encoded';
  const seed=html.split('\n').find(line=>line.trimStart().startsWith("{id:'t-law',"));
  const task=vm.runInContext('('+seed.trim().replace(/,$/,'')+')',env);
  Object.assign(task,{taskProjectId:'old-project'});
  const idea={id:1,tasks:[task],taskProjects:[{id:'old-project',name:'Historyczny projekt'}],member:true};
  env.ideas.push(idea);
  env.localStorage.setItem('collabohub-task-workspace:anna:1:listGroup',JSON.stringify('project'));
  const detail=env.twRender(idea,1);
  assert.match(detail,/Napisać projekt przepisów/);
  assert.doesNotMatch(detail,/Dodaj projekt zadań|Historyczny projekt|Dołącz do zadania/);
  assert.equal(task.taskProjectId,'old-project');
  assert.equal(idea.taskProjects.length,1);
  assert.equal(task.fazy.length,2);
});

test('the new-task form opens from the header and commits a phase-free task',()=>{
  const env=context(),idea={id:1,tasks:[],member:true};
  env.ideas.push(idea);
  env.document.querySelector=()=>null;
  env.twRoot=()=>({querySelector:()=>null});
  env.twRefresh=()=>{};
  env.reTemporalField=()=>'<input name="deadline">';
  env.matchMedia=()=>({matches:false});
  env.taskActivity=()=>{};
  env.taskWorkspaceBuildTask=(title,projectId)=>({id:'new',title,taskProjectId:projectId});
  assert.match(env.twToolbar(idea,env.taskWorkspaceState(1),{sort:'manual'},'title'),/openWorkspaceTaskCreate/);
  env.openWorkspaceTaskCreate(1);
  const draft=env.taskWorkspaceState(1).createTask;
  assert.match(env.twCreateTaskView(idea,draft),/tw-skill-picker/);
  const field=value=>({value});
  env.twCommitTaskDraft(1,{elements:{title:field('Nowe zadanie'),deadline:field(''),description:field('Cel'),expected:field('')},querySelector:()=>null});
  assert.equal(idea.tasks[0].title,'Nowe zadanie');
  assert.equal(idea.tasks[0].fazy.length,0);
  assert.equal(idea.tasks[0].taskProjectId,null);
  assert.deepEqual(Array.from(env.twJoinTargets(idea.tasks[0])),[null]);
});

test('saving the first and removing the last phase carry assignments through the editor',()=>{
  const env=context(),task={id:'a',title:'Zadanie',createdBy:'Anna',assignedTo:'Marta',assignees:['Marta','Piotr'],fazy:[]};
  const idea={id:1,tasks:[task],member:true};
  env.ideas.push(idea);
  env.document.querySelector=()=>null;
  env.twRefresh=()=>{};
  env.taskActivity=()=>{};
  env.notifyDemoPerson=()=>{};
  env.TODAY='2026-12-13';
  env.twStartTaskEdit(1,'a');
  env.twStartPhase(1,'a');
  env.twSavePhase(1,'a','Pierwsza faza');
  env.twFinishTaskEdit(1,'a',true);
  assert.equal(task.fazy.length,1);
  assert.deepEqual(Array.from(env.twPeopleAcrossPhases(task.fazy)),['Marta','Piotr']);
  env.twStartTaskEdit(1,'a');
  env.twPhaseRemove(1,'a',task.fazy[0].id);
  env.twFinishTaskEdit(1,'a',true);
  assert.equal(task.fazy.length,0);
  assert.equal(task.removedPhases.length,1);
  assert.deepEqual(Array.from(task.assignees),['Marta','Piotr']);
});

test('migration leaves explicit phase-free tasks phase-free and retains their direct competencies',()=>{
  const env=context();
  const migration=html.slice(html.indexOf('function migrateTaskModel('),html.indexOf('function taskContributors('));
  vm.runInContext(migration,env);
  const task={id:'legacy',title:'Zadanie bez faz',status:'w toku',skill:'Analiza prawna',assignedTo:'Anna',fazy:[]};
  env.migrateTaskModel(task);
  assert.equal(task.fazy.length,0);
  assert.equal(task.skill,'Analiza prawna');
  assert.equal(task.assignedTo,'Anna');
  assert.equal(task.status,'w_toku');
});
