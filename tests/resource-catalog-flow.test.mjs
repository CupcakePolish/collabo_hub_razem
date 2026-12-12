import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=await readFile(new URL('../assets/workspace/resource-catalog.js',import.meta.url),'utf8');

function context(){
  const env={DU_RESOURCE_TYPES:{item:'Przedmioty',space:'Przestrzenie',documentation:'Dokumentacja'},ideas:[],catalogResources:[],resourceLibraryDocuments:[],
    isPrivateIdeaDraft:idea=>idea.isDraft,canOpenPrivateIdeaDraft:()=>false,isActiveProjectMember:idea=>idea.member,
    dictionaryEntries:()=>[],document:{getElementById:()=>null},duNorm:x=>String(x??'').toLowerCase(),crypto};
  for(const [,name] of source.matchAll(/const \w+Before=(\w+);/g))env[name]=()=>{};
  vm.createContext(env);vm.runInContext(source,env);
  return env;
}
test('legacy catalog types keep existing IDs and booking data',()=>{
  const env=context(),row={id:'legacy',typeKey:'media',reservations:[{id:'one'}]};
  env.catalogResources.push(row);env.rcMigrateCatalogTypes();
  assert.equal(row.resourceType,'item');
  assert.equal(row.typeKey,'media');
  assert.equal(row.reservations[0].id,'one');
  assert.equal(env.rcType({typeKey:'space'}),'space');
});
test('date filtering enforces schedule and remaining capacity across catalog and project reservations',()=>{
  const env=context();
  const row={id:'room',capacity:2,schedule:{mode:'period',from:'2026-07-07T08:00',to:'2026-07-08T19:00'},reservations:[{from:'2026-07-07T09:00',to:'2026-07-07T11:00'}]};
  env.catalogResources.push(row);
  assert.equal(env.rcAvailable(row,'2026-07-07T10:00','2026-07-07T10:30'),true);
  env.ideas.push({resourceReservations:[{catalogId:'room',from:'2026-07-07T09:00',to:'2026-07-07T11:00',quantity:1}]});
  assert.equal(env.rcAvailable(row,'2026-07-07T10:00','2026-07-07T10:30'),false);
  assert.equal(env.rcAvailable(row,'2026-07-07T11:00','2026-07-07T12:30'),true);
  assert.equal(env.rcAvailable(row,'2026-07-09T10:00','2026-07-09T10:30'),false);
});
test('published references follow document title and disappear when access is revoked',()=>{
  const env=context(),doc={did:'d1',title:'Pierwotna nazwa'},idea={id:1,docs:[doc],member:true};
  env.ideas.push(idea);
  env.catalogResources.push({id:'share',name:'Dokumentacja',sourceDocument:{ideaId:1,docId:'d1'}});
  assert.equal(env.rcRows()[0].displayName,'Pierwotna nazwa');
  doc.title='Nowa nazwa';assert.equal(env.rcRows()[0].displayName,'Nowa nazwa');
  idea.member=false;assert.equal(env.rcRows().length,0);
});
test('weekly reservations consume capacity only on occurrences inside the series',()=>{
 const env=context(),row={id:'space',reservations:[{from:'2026-07-07T10:00',to:'2026-07-07T11:00',repeatUntil:'2026-07-21'}]};
 env.catalogResources.push(row);
 assert.equal(env.rcAvailable(row,'2026-07-14T10:30','2026-07-14T11:00'),false);
 assert.equal(env.rcAvailable(row,'2026-07-28T10:30','2026-07-28T11:00'),true);
});
test('needs retain project identity, remain open for pending offers and show remaining quantity',()=>{
 const env=context();
 Object.assign(env,{projectIsArchived:idea=>idea.archived,duRecord:id=>id==='projector'?{id,name:'Projektor',resourceType:'item'}:null,duLocationRecord:()=>null});
 const need={id:'n',termId:'projector',quantity:3,offers:[{state:'accepted',quantity:1},{state:'pending',quantity:2}]};
 env.ideas.push({id:1,materialResources:[need,need]},{id:2,materialResources:[{...need}]},{id:3,isDraft:true,materialResources:[need]});
 assert.deepEqual(Array.from(env.rcNeeds(),row=>[row.id,row.remaining,row.offers]),[['1:n',2,2],['2:n',2,2]]);
 need.offers[1].state='accepted';
 assert.equal(env.rcNeeds().length,0);
});

test('catalog facets use OR within ownership and AND between ownership and category',()=>{
  const env=context();
  const rows=[
    {source:'organization',category:'Sprzęt'},
    {source:'community',category:'Sprzęt'},
    {source:'community',category:'Sala'}
  ];
  const filters={query:'',parameters:{},fields:{sources:['organization','community'],categories:['Sprzęt']}};
  assert.deepEqual(rows.filter(row=>env.rcBrowseMatch(row,filters)),rows.slice(0,2));
  filters.fields.sources=['community'];
  assert.deepEqual(rows.filter(row=>env.rcBrowseMatch(row,filters)),[rows[1]]);
  vm.runInContext('rcFacetBase=testRows;rcFilters.fields={sources:["organization"],categories:["Sprzęt"]}',Object.assign(env,{testRows:rows}));
  assert.equal(env.rcFacetCount('sources','community'),1);
});

test('filter calendar orders endpoints and clears the range without retaining hour constraints',()=>{
  const env=context();
  env.renderResourceCatalog=()=>{};
  env.document.querySelector=()=>null;
  env.rcPickDay('2026-12-20');
  assert.deepEqual(Array.from(env.rcRange()),['2026-12-20T00:00','2026-12-20T23:59']);
  env.rcPickDay('2026-12-18');
  assert.deepEqual(Array.from(env.rcRange()),['2026-12-18T00:00','2026-12-20T23:59']);
  env.rcField('startTime','10:00');
  env.rcQuickRange('none');
  assert.equal(env.rcRange(),null);
  env.rcPickDay('2026-12-22');
  assert.equal(env.rcRange()[0],'2026-12-22T00:00');
});
