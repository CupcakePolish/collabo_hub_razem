import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
const deadline=await readFile(new URL('../assets/workspace/task-deadline.js',import.meta.url),'utf8');
const workspace=await readFile(new URL('../assets/workspace/idea-tasks.js',import.meta.url),'utf8');
function context(){
  const data=new Map(),states=new Map();
  const env=vm.createContext({
    Date,Intl,crypto,MY_NAME:'Anna',currentUserSubject:()=> 'anna',canOpenPrivateIdeaDraft:()=>false,isPrivateIdeaDraft:idea=>idea.private,
    localStorage:{getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)},parsePlDateTime:value=>new Date(value),
    taskWorkspaceCanEdit:idea=>!!idea.member&&!idea.locked,authorOf:idea=>({name:idea.manager?'Anna':'Inna osoba'}),isActiveProjectMember:idea=>!!idea.member,
    taskWorkspacePeople:task=>task.people||[],taskWorkspaceStatus:task=>({key:task.done?'done':'open',label:task.done?'Gotowe':'Do podjęcia'}),
    taskWorkspaceProjects:idea=>idea.projects||[],participantsOf:()=>['Anna'],taskWorkspaceState:id=>states.get(id)||states.set(id,{view:'list',search:''}).get(id),
    openWorkspaceTaskCreate(){},openWorkspaceTaskMaterial(){},taskWorkspaceRefresh(){},openTaskThreadFromDiscussion(){},toggleTaskDiscussion(){},addTask(){},discoverChatContacts:()=>[],discoverChatMessages:()=>[],persistChatMessages(){},
    renderProjectSettingsTab:()=>'',taskWorkspaceSelect(){},followWorkspaceTaskLink(){},parseAppRoute:()=>({}),
    document:{getElementById:()=>null},ideas:[],queuePersistence(){},migrateTaskModel(){},processTaskCompletion(){},
    escHtml:String,escAttr:String,IC:{cal:'<svg></svg>'},dictionaryEntries:()=>[],duRecord:()=>null,
    taskWorkspaceMaterialCount:()=>0,chatSetting:()=>null,memberAvatarContent:()=>'<img alt="">',
    renderTaskFileManager:()=>'',taskWorkspaceActivityHTML:()=>'',fmtDate:String
  });
  vm.runInContext(deadline+'\n'+workspace,env);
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
  const env=context(),today='2026-12-12',task={id:'a',deadline:'2026-12-13',people:['Anna','Marta']};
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
