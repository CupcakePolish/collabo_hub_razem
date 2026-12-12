import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=await readFile(new URL('../assets/workspace/resource-details.js',import.meta.url),'utf8');
const read=source.slice(0,source.indexOf('function rdSelect'));
function context(rows=[]){
 const env={catalogResources:rows,ideas:[],duRecord:()=>null,rcType:row=>row.resourceType};
 vm.createContext(env);vm.runInContext(read,env);return env;
}
test('only reusable equipment and spaces use the booking calendar',()=>{
 const env=context();
 for(const type of ['item','space','service','consumable','digital','documentation'])
   assert.equal(env.rdBookable({resourceType:type}),['item','space'].includes(type));
 env.duRecord=()=>({reusable:false});assert.equal(env.rdBookable({resourceType:'item'}),false);
});
test('calendar starts on Monday and capacity uses simultaneous overlaps, not a sum across the entire day',()=>{
 const row={id:'r',capacity:2,reservations:[
   {id:'a',from:'2026-12-14T09:00',to:'2026-12-14T10:00',status:'confirmed',quantity:1},
   {id:'b',from:'2026-12-14T10:00',to:'2026-12-14T11:00',status:'pending',quantity:1}
 ]};
 const env=context([row]);assert.equal(env.rdWeek('2026-12-20'),'2026-12-14');
 assert.equal(env.rdCapacity(row,'2026-12-14T09:00','2026-12-14T11:00'),1);
 row.preparationMinutes=15;assert.equal(env.rdCapacity(row,'2026-12-14T09:00','2026-12-14T11:00'),0);
 assert.equal(env.rdCapacity(row,'2026-12-14T09:00','2026-12-14T11:00','b'),1);
 row.status='maintenance';assert.equal(env.rdCapacity(row,'2026-12-14T09:00','2026-12-14T11:00'),0);
});
test('confirmed linked reservations cover a need, pending and cancelled reservations do not',()=>{
 const env=context([{reservations:['pending','confirmed','cancelled'].map(status=>({status,scope:'idea',target:'1',linked:'need:x',quantity:2}))}]);
 assert.equal(env.rdLinkedQuantity(1,'x'),2);assert.equal(env.rdLinkedQuantity(2,'x'),0);
});

test('an availability exception can open a date and a blackout blocks it',()=>{
 const env=context(),row={id:'space',schedule:{mode:'negotiable',exceptions:[
   {kind:'available',from:'2026-12-19T10:00',to:'2026-12-19T15:00'},
   {kind:'unavailable',from:'2026-12-19T12:00',to:'2026-12-19T13:00'}
 ]}};
 assert.equal(env.rdCapacity(row,'2026-12-19T10:00','2026-12-19T11:00'),1);
 assert.equal(env.rdCapacity(row,'2026-12-19T12:00','2026-12-19T13:00'),0);
 assert.equal(env.rdCapacity(row,'2026-12-20T10:00','2026-12-20T11:00'),0);
});
