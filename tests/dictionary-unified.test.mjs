import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
const source=await readFile(new URL('../assets/workspace/dictionary-unified.js',import.meta.url),'utf8');
function context(){
 const state={votes:[]};const ctx=vm.createContext({applyApprovedCompetencyCatalog:rows=>rows,platformVoteRows:()=>state.votes,platformCapabilities:()=>[{source:'skill',id:'law',name:'Prawo',definition:'Opis prawa'}],dictionaryDefinition:row=>row.definition,dictionaryBaseEntries:[{id:'projector',name:'Projektor',category:'resource',definition:'Projektor',unit:'szt.',parameters:[]},{id:'city',name:'Miasto',category:'city'},{id:'region',name:'Region',category:'region'}],members:[],myProfile:{},demoAccounts:{},ideas:[],projectTeams:[],catalogResources:[]});
 vm.runInContext(source.slice(0,source.indexOf('const duSaveVotesBefore')),ctx);return {ctx,state};
}
const parameter={id:'brightness',name:'Jasność',type:'number',unit:'lm',required:true,options:[]};
test('all external dictionary scripts parse',()=>{new vm.Script(source);});
test('accepted changes preserve stable ids and carry schemas, synonyms and crop data',()=>{
 const {ctx,state}=context();state.votes.push({id:'v1',accepted:true,appliedAt:1,before:[{id:'projector',name:'Projektor'}],after:{name:'Rzutnik',category:'resource',definition:'Nowy opis',parameters:[parameter],synonyms:['projektor'],icon:'photo',iconFormat:{zoom:130,background:'#ffffff'}}});
 const row=ctx.duRecord('projector');assert.equal(row.id,'projector');assert.equal(row.name,'Rzutnik');assert.equal(row.parameters[0].id,'brightness');assert.equal(row.iconFormat.zoom,130);assert.equal(ctx.duFind('projektor','resource').id,'projector');
});
test('pending and rejected votes do not change definitions',()=>{
 const {ctx,state}=context();state.votes.push({accepted:false,appliedAt:1,before:[{id:'projector'}],after:{name:'Błędny'}});assert.equal(ctx.duRecord('projector').name,'Projektor');
});
test('merge chains resolve references and keep historical aliases',()=>{
 const {ctx}=context(),base=[{id:'a',category:'resource',name:'A'},{id:'b',category:'resource',name:'B'},{id:'c',category:'resource',name:'C'}];
 const result=ctx.duProjection(base,[{accepted:true,appliedAt:2,before:[{id:'c'},{id:'a'}],after:{name:'ABC'}},{accepted:true,appliedAt:1,before:[{id:'a'},{id:'b'}],after:{name:'AB'}}]);
 assert.equal(result.rows.length,1);assert.equal(ctx.duResolveId('b',result),'c');assert.ok(result.rows[0].legacyIds.includes('a'));
 const node={requiredResources:[{termId:'b',quantity:1}]};ctx.duSyncReferences([node],result);assert.equal(node.requiredResources[0].termId,'c');
});
test('synonyms can be removed without losing legacy name resolution',()=>{
 const {ctx}=context();const result=ctx.duProjection([{id:'a',name:'A',synonyms:['Usuń'],category:'resource'}],[{accepted:true,appliedAt:1,before:[{id:'a',name:'A'}],after:{name:'B',synonyms:[]}}]);assert.equal(result.rows[0].synonyms.length,0);assert.ok(result.rows[0].legacyNames.includes('A'));
});
test('schema validation rejects duplicate names and empty select options',()=>{
 const {ctx}=context();assert.throws(()=>ctx.duValidateParameters([parameter,{...parameter,id:'other'}]));assert.throws(()=>ctx.duValidateParameters([{id:'select',name:'Format',type:'single',options:[]}]));assert.equal(ctx.duValidateParameters([parameter])[0].unit,'lm');
});
test('cross-category merges are rejected',()=>{
 const {ctx}=context();assert.throws(()=>ctx.duValidateDraft({id:'projector',name:'Nowy',definition:'Opis',category:'resource',resourceType:'item',unit:'szt.',parameters:[],mergeId:'city'}));
});
test('renames migrate typed ids and labels without changing historical text or points',()=>{
 const {ctx,state}=context();state.votes.push({accepted:true,appliedAt:1,before:[{id:'cap-skill-law',name:'Prawo',category:'competency'}],after:{name:'Analiza prawna',category:'competency',definition:'Opis'}});
 const node={skills:['Prawo P3'],portfolio:[{title:'Praca',points:25,tags:['Prawo']}],tasks:[{fazy:[{kompetencja:'Prawo P2'}]}],history:[{text:'Dawne Prawo P3'}]};ctx.duSyncReferences([node]);assert.equal(node.skills[0],'Analiza prawna');assert.equal(node.skillTermIds[0],'cap-skill-law');assert.equal(node.tasks[0].fazy[0].competencyId,'cap-skill-law');assert.equal(node.portfolio[0].points,25);assert.equal(node.history[0].text,'Dawne Prawo P3');
});
test('category changes are blocked for incompatible typed links',()=>{
 const {ctx}=context();assert.equal(ctx.duCategoryConflicts('projector','city',[{termId:'projector'}]).length,1);assert.equal(ctx.duCategoryConflicts('projector','resource',[{termId:'projector'}]).length,0);
});
function fullContext(){
 const {ctx:base,state}=context();const ctx=vm.createContext({...base});
 for(const match of source.matchAll(/const du\w*Before=(\w+);/g))if(!ctx[match[1]])ctx[match[1]]=()=>'';
 Object.assign(ctx,{CATALOG_RESOURCE_CATEGORIES:{},document:{addEventListener(){},getElementById(){return null;},querySelector(){return null;}},queuePersistence(){},go(){},platformCompetencyName:x=>x});
 vm.runInContext(source,ctx);return {ctx,state};
}
test('the entire integration module initializes without a dictionary page open',()=>{assert.doesNotThrow(()=>fullContext());});
test('typed catalog values and requirement ranges are validated independently',()=>{
 const {ctx}=fullContext(),term={parameters:[parameter,{id:'hdmi',name:'HDMI',type:'boolean',required:true},{id:'mode',name:'Tryb',type:'multiple',options:['A','B']}]};
 assert.equal(ctx.duValidateValues(term,{brightness:3000,hdmi:false,mode:['A']}),true);
 assert.equal(ctx.duValidateValues(term,{brightness:{min:2500,max:4000},hdmi:true},'need'),true);
 assert.throws(()=>ctx.duValidateValues(term,{brightness:{min:4000,max:2500},hdmi:true},'need'));
 assert.throws(()=>ctx.duValidateValues(term,{brightness:3000,hdmi:false,mode:['C']}));
 assert.throws(()=>ctx.duValidateValues(term,{brightness:3000}));
});
test('level migration is idempotent and keeps points and legacy level data',()=>{
 const {ctx}=fullContext(),person={skills:['Prawo P3'],skillLevels:{Prawo:3},portfolio:[{points:40}],requirements:[{skill:'Prawo P2',lvl:2}]};
 ctx.duMigrateLevels([person]);ctx.duMigrateLevels([person]);assert.equal(person.skillLevels.Prawo,1);assert.equal(person.legacySkillLevels.Prawo,3);assert.equal(person.portfolio[0].points,40);assert.equal(person.requirements[0].skill,'Prawo');assert.equal(person.requirements[0].legacyCompetencyLevels.lvl,2);
});
test('editing and cancelling every category keeps the source record intact',()=>{
 const {ctx}=fullContext();ctx.location={hash:'#platform'};ctx.setAppHash=hash=>{ctx.location.hash=hash;};ctx.duRenderEntry=()=>{};
 for(const id of ['projector','city','region','cap-skill-law']){
  const before=JSON.stringify(ctx.duRecord(id));ctx.startCompetencyChange(id);assert.ok(ctx.location.hash.endsWith('/edit'));
  vm.runInContext("competencyChangeDraft.name='Niezapisana nazwa';competencyChangeDraft.iconFormat.zoom=180;",ctx);
  ctx.cancelCompetencyChange(id);assert.equal(JSON.stringify(ctx.duRecord(id)),before);assert.equal(vm.runInContext('competencyChangeDraft',ctx),null);assert.ok(!ctx.location.hash.endsWith('/edit'));
 }
});
test('resource parameter changes remain proposals until the existing vote approves them',async()=>{
 const {ctx,state}=fullContext();ctx.MY_NAME='A';ctx.platformVoteView={};ctx.toast=()=>{};ctx.savePlatformVoteRows=rows=>{state.votes=rows;};
 ctx.competencyChangeDraft=ctx.duDraftDefaults(ctx.duRecord('projector'));ctx.competencyChangeDraft.parameters=[parameter];ctx.competencyChangeDraft.synonyms=['rzutnik'];
 await ctx.duSubmitDraft({preventDefault(){}},false);
 assert.equal(state.votes.length,1);assert.equal(state.votes[0].status,'active');assert.equal(state.votes[0].after.parameters[0].id,'brightness');assert.equal(ctx.duRecord('projector').parameters.length,0);
 state.votes[0].accepted=true;state.votes[0].appliedAt=1;assert.equal(ctx.duRecord('projector').parameters[0].id,'brightness');
});
test('storage failure keeps the proposed edit available',async()=>{
 const {ctx}=fullContext();ctx.MY_NAME='A';ctx.toast=()=>{};ctx.savePlatformVoteRows=()=>{throw Error('Storage full');};ctx.competencyChangeDraft=ctx.duDraftDefaults(ctx.duRecord('projector'));ctx.competencyChangeDraft.name='Nowa nazwa';
 await ctx.duSubmitDraft({preventDefault(){}},false);assert.equal(ctx.competencyChangeDraft.name,'Nowa nazwa');assert.equal(ctx.duRecord('projector').name,'Projektor');
});
test('removing and reordering labels does not resurrect old array links',()=>{
 const {ctx}=context(),catalog={rows:[{id:'a',category:'competency',name:'A'},{id:'b',category:'competency',name:'B'}],aliases:new Map()},person={skills:['B'],skillTermIds:['a','b']};
 ctx.duSyncReferences([person],catalog);assert.equal(person.skills[0],'B');assert.equal(person.skillTermIds[0],'b');assert.equal(person.skillTermIds.length,1);
});
test('legacy city forms can change the city without being reset by a stale companion id',()=>{
 const {ctx}=context(),catalog={rows:[{id:'a',category:'city',name:'A'},{id:'b',category:'city',name:'B'}],aliases:new Map()},person={city:'B',cityId:'a'};
 ctx.duSyncReferences([person],catalog);assert.equal(person.city,'B');assert.equal(person.cityId,'b');
});
test('returning to a read route cancels editing; explicit edit routes restore an editor',()=>{
 const {ctx}=fullContext();ctx.location={hash:'#dictionary/projector/edit'};ctx.setAppHash=hash=>{ctx.location.hash=hash;};ctx.document.getElementById=()=>({classList:{contains:()=>true}});ctx.duRenderEntry=()=>{};
 ctx.competencyChangeDraft=ctx.duDraftDefaults(ctx.duRecord('projector'));ctx.competencyChangeDraft.name='Nie zapisuj';ctx.location.hash='#dictionary/projector';
 ctx.openDictionaryEntry('projector',{fromRoute:true});assert.equal(ctx.competencyChangeDraft,null);assert.equal(ctx.location.hash,'#dictionary/projector');
 ctx.location.hash='#dictionary/projector/edit';ctx.openDictionaryEntry('projector',{fromRoute:true});assert.equal(ctx.competencyChangeDraft.name,'Projektor');
 ctx.openDictionaryEntry('city');assert.equal(ctx.competencyChangeDraft,null);assert.equal(ctx.location.hash,'#dictionary/city');
});
test('canonical names take priority over another entry synonym',()=>{
 const {ctx}=context(),rows=[{id:'a',category:'competency',name:'A',synonyms:['B']},{id:'b',category:'competency',name:'B'}];assert.equal(ctx.duFind('B','competency',rows).id,'b');
});
test('category compatibility is rechecked when a vote is applied, including links added during voting',()=>{
 const {ctx,state}=fullContext();ctx.catalogResources.push({termId:'projector',name:'Projektor'});
 const vote={id:'late',kind:'competency-edit',accepted:true,appliedAt:10,status:'closed',before:[{id:'projector',category:'resource'}],after:{id:'projector',name:'Nowe miasto',definition:'Opis',category:'city'}};state.votes=[vote];
 assert.throws(()=>ctx.savePlatformVoteRows(state.votes));assert.equal(vote.status,'active');assert.equal(vote.appliedAt,null);assert.equal(ctx.duRecord('projector').category,'resource');
});
test('parameter aliases transfer values across multiple resource merges without discarding originals',()=>{
 const {ctx}=context(),catalog={rows:[{id:'r',category:'resource',name:'Zasób',parameterAliases:{old:'middle',middle:'new'}}],aliases:new Map()},need={termId:'r',resourceType:'item',parameterRequirements:{old:{min:0,max:10}}};
 ctx.duSyncReferences([need],catalog);assert.equal(need.parameterRequirements.new.min,0);assert.equal(need.parameterRequirements.old.max,10);
});
test('category, status and proposal facets combine while approved records stay canonical',()=>{
 const {ctx}=fullContext();
 const rows=[{id:'p',category:'resource',status:'active',name:'Projektor'},{id:'r',category:'resource',status:'archived',name:'Rzutnik'},{id:'c',category:'city',status:'active',name:'Miasto'}];
 const votes=[{status:'active',kind:'competency-edit',before:[rows[0]],after:{name:'Projektor LED'}},{status:'active',kind:'dictionary-new',after:{id:'s',name:'Statyw',category:'resource'}}];
 Object.assign(ctx,{dictionaryCategory:'resource',dictionaryStatus:'voting',dictionaryProposalTypes:new Set(['rename']),dictionarySearch:'',dictionarySort:'az'});
 const listing=ctx.duListing(rows,votes);
 assert.equal(rows[0].status,'active');
 assert.deepEqual(Array.from(ctx.dictionaryFilteredEntries(listing),row=>row.id),['p']);
 ctx.dictionaryProposalTypes=new Set(['new']);
 assert.deepEqual(Array.from(ctx.dictionaryFilteredEntries(listing),row=>row.id),['s']);
 ctx.dictionaryProposalTypes.clear();ctx.dictionaryStatus='archived';
 assert.deepEqual(Array.from(ctx.dictionaryFilteredEntries(listing),row=>row.id),['r']);
});
test('catalog venue labels resolve typed dictionary locations and preserve ordered values',()=>{
 const {ctx}=fullContext();
 const rows=[{id:'wro',name:'Wrocław',category:'city'},{id:'dol',name:'Dolnośląskie',category:'region'}];
 assert.equal(ctx.duLocationRecord('Wrocław — biuro',rows).id,'wro');
 assert.equal(ctx.duLocationRecord('Dolnośląskie, magazyn',rows).id,'dol');
 assert.equal(ctx.duLocationRecord('Nowy Wrocław',rows),undefined);
 assert.equal(ctx.duUnit('m2'),'m²');
 const values=['A','B','C'];ctx.duMoveItem(values,2,0);assert.deepEqual(values,['C','A','B']);
});
