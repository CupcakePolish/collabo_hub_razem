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

test('painted calendar days override the base schedule while preserving bookings',async()=>{
 const editor=await readFile(new URL('../assets/workspace/resource-editor.js',import.meta.url),'utf8');
 const env=context();
 env.duClone=value=>JSON.parse(JSON.stringify(value));
 vm.runInContext(editor.slice(editor.indexOf('function rePaintSchedule'),editor.indexOf('function rePaintDays')),env);
 const row={capacity:2,schedule:{mode:'selected',exceptions:[
  {id:'old',kind:'available',from:'2028-12-30T00:00',to:'2029-01-03T00:00'}
 ]},reservations:[{id:'one',status:'confirmed',from:'2029-01-01T10:00',to:'2029-01-01T12:00',quantity:1}]};
 const schedule=env.rePaintSchedule(row.schedule,{
  '2028-12-31':null,
  '2029-01-01':{kind:'limited',start:'09:00',end:'13:00'},
  '2029-01-03':{kind:'available'}
 });
 const updated={...row,schedule};
 assert.equal(env.rdCapacity(updated,'2028-12-30T09:00','2028-12-30T10:00'),2);
 assert.equal(env.rdCapacity(updated,'2028-12-31T09:00','2028-12-31T10:00'),0);
 assert.equal(env.rdCapacity(updated,'2029-01-01T10:00','2029-01-01T12:00'),1);
 assert.equal(env.rdCapacity(updated,'2029-01-01T12:00','2029-01-01T14:00'),0);
 assert.equal(env.rdCapacity(updated,'2029-01-02T09:00','2029-01-03T15:00'),2);
 assert.equal(row.schedule.exceptions.length,1);
 assert.equal(updated.reservations,row.reservations);
});

test('calendar selection normalizes reverse endpoints across years and restores single-day hours',async()=>{
 const editor=await readFile(new URL('../assets/workspace/resource-editor.js',import.meta.url),'utf8');
 const env=context(),row={capacity:1},state={day:'2028-12-30',quantity:1};
 Object.assign(env,{rdBookingRow:()=>row,rdState:()=>state,rdRefreshBooking:()=>{},document:{querySelector:()=>null}});
 vm.runInContext(editor.slice(editor.indexOf('function reRangeDays'),editor.indexOf('function reCalendarPreview')),env);
 env.reRangePick('2029-01-02');
 assert.equal(state.from,'');
 Object.assign(state,{from:'2029-01-02T10:00',to:'2029-01-02T12:00'});
 env.reRangePick('2028-12-30');
 assert.equal(state.from,'2028-12-30T00:00');
 assert.equal(state.to,'2029-01-03T00:00');
 assert.match(env.reRangeLabel(state),/4 dni$/);
 env.reRangePick('2029-01-06');
 assert.equal(state.from,'2029-01-06T10:00');
 assert.equal(state.to,'2029-01-06T12:00');
 env.reClearBooking();
 assert.equal(state.rangeStart,'');
 assert.equal(state.from,'');
});
