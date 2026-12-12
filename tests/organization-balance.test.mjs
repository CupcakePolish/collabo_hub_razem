import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
const source=await readFile(new URL('../assets/workspace/organization-balance.js',import.meta.url),'utf8');
function context(){const ctx=vm.createContext({go(){},document:{getElementById(){return null;}},isPrivateIdeaDraft:i=>!!i.isDraft,projectIsArchived:i=>!!i.archived,parsePlDateTime:x=>new Date(x),resourceNeedRequirements:n=>n.requirementsRows||[],dictionaryEntries:()=>[],budgetRaised:c=>(c.declarations||[]).filter(d=>d.state==='accepted').reduce((n,d)=>n+d.amount,0)});vm.runInContext(source,ctx);return ctx;}
const fixture=()=>[
 {id:1,title:'Pierwszy',teamId:'a',tasks:[{id:'t1',fazy:[{kompetencja:'Grafika',estimatedHours:10,wlasciciele:['A'],estymata:'2026-12-10'},{kompetencja:'Grafika',estimatedHours:20,wlasciciele:[],estymata:'2026-12-11'}]}],materialResources:[{id:'r1',name:'Projektor',quantity:2,neededFrom:'2026-12-10',offers:[{state:'accepted',quantity:1},{state:'pending',quantity:20}]}],budgetItems:[{bid:'b1',name:'Transport',amount:300,neededFrom:'2026-12-10',declarations:[{state:'accepted',amount:120},{state:'pending',amount:1000}]}],log:[{text:'Nowy',date:'2026-12-10'}]},
 {id:2,title:'Drugi',teamId:'b',tasks:[{id:'t2',fazy:[{kompetencja:'Prawo',estymata:'2026-11-20',wlasciciele:[]}]}],materialResources:[{id:'r2',name:'Projektor',quantity:1,neededFrom:'2026-11-20',offers:[{state:'accepted',quantity:8}]}],budgetItems:[{bid:'b1',name:'Druk',amount:200,neededFrom:'2026-11-20',declarations:[]}],log:[{text:'Starszy',date:'2026-11-20'}]},
 {id:3,title:'Prywatny',isDraft:true,materialResources:[{id:'private',name:'Sekret',quantity:50}],budgetItems:[{amount:9999}],log:[{text:'Prywatny wpis'}]},
 {id:4,title:'Archiwum',archived:true,materialResources:[{id:'old',name:'Stara potrzeba',quantity:9}]}
];
test('aggregation counts accepted support, caps excess and excludes drafts and archived needs',()=>{
 const data=context().collectOrganizationBalance(fixture());
 assert.equal(data.totals.hoursRequired,30);assert.equal(data.totals.hoursCovered,10);
 assert.equal(data.totals.phasesRequired,1);assert.equal(data.totals.resourcesRequired,2);assert.equal(data.totals.resourcesCovered,1);
 assert.equal(data.totals.moneyRequired,500);assert.equal(data.totals.moneyCovered,120);
 assert.equal(data.groups.find(g=>g.kind==='resources').required,3);assert.equal(data.groups.find(g=>g.kind==='resources').covered,2);
 assert.equal(data.groups.filter(g=>g.kind==='finance').length,2);
 assert.ok(data.entries.every(row=>![3,4].includes(row.ideaId)));assert.ok(data.history.every(row=>row.ideaId!==3));
});
test('dates are not interpreted as hour estimates and missing hours stay separate',()=>{
 const ctx=context();assert.equal(ctx.balanceHours({estymata:'2026-12-10'}),0);assert.equal(ctx.balanceHours({estymata:'2,5 godz.'}),2.5);assert.equal(ctx.balanceHours({estimatedHours:4}),4);assert.equal(ctx.balanceHours({hours:-2}),0);
 const data=ctx.collectOrganizationBalance(fixture());assert.equal(data.groups.find(g=>g.name==='Prawo').unit,'etapów');
});
test('team, month and idea filters apply to the underlying entries',()=>{
 const ctx=context(),projects=fixture(),teams=[{id:'a'},{id:'b'}];
 const december=ctx.collectOrganizationBalance(projects,teams,{month:'2026-12'});assert.equal(december.totals.moneyRequired,300);assert.equal(december.totals.resourcesRequired,1);
 const team=ctx.collectOrganizationBalance(projects,teams,{team:'b'});assert.equal(team.totals.moneyRequired,200);assert.equal(team.projects.length,1);
 assert.equal(ctx.collectOrganizationBalance(projects,teams,{idea:'2'}).totals.phasesRequired,1);
});
test('confirmed reservations cover a need without double counting its accepted offer',()=>{
 const projects=fixture();projects[0].resourceReservations=[{needId:'r1',status:'confirmed',quantity:2}];
 const data=context().collectOrganizationBalance(projects);assert.equal(data.entries.find(e=>e.sourceId==='r1').covered,2);
});
test('investments require explicit classification and history is sorted by date',()=>{
 const projects=fixture();projects[0].budgetItems[0].category='inwestycja';
 const data=context().collectOrganizationBalance(projects);assert.equal(data.groups.filter(g=>g.kind==='investments').length,1);assert.equal(data.history[0].text,'Nowy');
});
test('source records and arrays are not modified by the projection',()=>{
 const projects=fixture(),before=JSON.stringify(projects);context().collectOrganizationBalance(projects);assert.equal(JSON.stringify(projects),before);
});
