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
