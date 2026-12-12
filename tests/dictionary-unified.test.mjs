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
