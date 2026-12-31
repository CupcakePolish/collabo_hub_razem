/* Canonical dictionary records and typed links. Historical vote snapshots stay immutable. */
const DU_UNITS = ['szt.','zest.','opak.','godz.','min','dni','m','cm','mm','km','m²','m³','kg','g','l','ml','W','kW','V','A','lm','GB','MB','%'];
const DU_CATEGORIES={competency:{plural:'Kompetencje',name:'kompetencji',label:'Kompetencja',accusative:'kompetencję'},resource:{plural:'Zasoby',name:'zasobu',label:'Zasób',accusative:'zasób'},city:{plural:'Miasta',name:'miasta',label:'Miasto',accusative:'miasto'},region:{plural:'Województwa',name:'województwa',label:'Województwo',accusative:'województwo'},concept:{plural:'Pojęcia',name:'pojęcia',label:'Pojęcie',accusative:'pojęcie'}};

const DU_VALUE_TYPES={text:'Tekst',number:'Liczba',boolean:'Tak / nie',single:'Wybór pojedynczy',multiple:'Wybór wielokrotny'};
const duClone=value=>JSON.parse(JSON.stringify(value));
const duClean=value=>String(value||'').replace(/\s*\(Przykładowe hasło;[^)]*\)/g,'').trim();
const duNorm=value=>String(value||'').normalize('NFC').trim().toLocaleLowerCase('pl');
const duUnlevel=value=>String(value||'').replace(/(?:\s+[Pp]\d+|:\d+)\s*$/,'').trim();
function duUnique(values){return [...new Set(values.filter(Boolean))];}
function duSynonyms(value){const names=Array.isArray(value)?value:String(value||'').split(/[,;\n]/);const seen=new Set();return names.map(name=>String(name).trim()).filter(name=>name&&!seen.has(duNorm(name))&&seen.add(duNorm(name)));}
function duProjection(base,changes){
  const records=new Map(base.map(row=>[row.id,{...row,definition:duClean(row.definition),synonyms:duSynonyms(row.synonyms)}])),aliases=new Map();
  const resolve=id=>{const seen=new Set();while(aliases.has(id)&&!seen.has(id)){seen.add(id);id=aliases.get(id);}return id;};
  for(const vote of changes.slice().sort((a,b)=>Number(a.appliedAt||0)-Number(b.appliedAt||0))){
    if(!vote.accepted||!vote.appliedAt||!vote.after)continue;
    const before=vote.before||[],id=resolve(before[0]?.id||vote.after.id);if(!id)continue;
    const old=records.get(id)||before[0]||{},after={...old,...duClone(vote.after),id,status:'active'};
    const merged=before.map(row=>records.get(resolve(row.id))||row);
    after.synonyms=duSynonyms([...(after.synonyms||[]),...merged.slice(1).flatMap(row=>[row.name,...(row.synonyms||[])])]).filter(name=>duNorm(name)!==duNorm(after.name));after.legacyNames=duUnique([...(old.legacyNames||[]),...merged.flatMap(row=>[row.name,...(row.legacyNames||[])])]).filter(name=>duNorm(name)!==duNorm(after.name));
    after.definition=duClean(after.definition);after.legacyIds=duUnique([...(old.legacyIds||[]),...merged.flatMap(row=>[row.id,...(row.legacyIds||[])])]).filter(key=>key!==id);
    for(const entry of before.slice(1)){const from=resolve(entry.id);aliases.set(from,id);aliases.set(entry.id,id);records.delete(from);}
    records.set(id,after);
  }
  return {rows:[...records.values()],aliases};
}
let duReadingBase=false,duSynchronizing=false;
applyApprovedCompetencyCatalog=function(rows){if(duReadingBase)return rows;return duProjection(rows.map(row=>({...row,id:'cap-'+row.source+'-'+row.id,sourceId:row.id,category:'competency',definition:dictionaryDefinition(row)})),platformVoteRows()).rows.filter(row=>row.category==='competency').map(row=>({...row,id:row.sourceId||row.id,termId:row.id,source:row.source||'skill',kind:'Kompetencja'}));};
function duCatalog(changes=platformVoteRows()){
  let capabilities;duReadingBase=true;try{capabilities=platformCapabilities();}finally{duReadingBase=false;}
  const base=[...capabilities.map(row=>({...row,id:'cap-'+row.source+'-'+row.id,sourceId:row.id,category:'competency',definition:dictionaryDefinition(row),status:'active'})),...dictionaryBaseEntries.map(row=>({...row}))];
  const projection=duProjection(base,changes.filter(v=>v.after));for(const row of projection.rows){if(row.relatedIds)row.relatedIds=duUnique(row.relatedIds.map(id=>duResolveId(id,projection))).filter(id=>id!==row.id);}for(const row of projection.rows){if(row.category==='resource'){if(!row.resourceType)row.resourceType=row.id==='resource-room'?'space':'item';if(!row.unit)row.unit='szt.';}if(row.category==='city'){if(Object.hasOwn(row,'regionId')){if(row.regionId)row.regionId=duResolveId(row.regionId,projection);}else{const legacy={'city-wroclaw':'region-dolnoslaskie','city-warszawa':'region-mazowieckie'},region=projection.rows.find(term=>term.category==='region'&&(term.id===legacy[row.id]||row.region&&duNorm(term.name)===duNorm(row.region)));if(region)row.regionId=region.id;}}}return projection;
}
dictionaryEntries=function(){return duCatalog().rows;};
function duResolveId(id,catalog=duCatalog()){const seen=new Set();while(catalog.aliases.has(id)&&!seen.has(id)){seen.add(id);id=catalog.aliases.get(id);}return id;}
function duRecord(id){const catalog=duCatalog();return catalog.rows.find(row=>row.id===duResolveId(id,catalog));}
function duFind(value,category,rows=dictionaryEntries()){const name=duNorm(duUnlevel(typeof value==='object'?value?.name||value?.skill:value)),candidates=rows.filter(row=>row.category===category);return candidates.find(row=>duNorm(row.name)===name)||candidates.find(row=>(row.legacyNames||[]).some(alias=>duNorm(alias)===name))||candidates.find(row=>(row.synonyms||[]).some(alias=>duNorm(alias)===name));}
function duRoots(){return [members,myProfile,...Object.values(demoAccounts||{}).map(account=>account.profile),ideas,projectTeams,catalogResources,typeof ideaDrafts!=='undefined'?ideaDrafts:[],typeof skillRows!=='undefined'?skillRows:[]].filter(Boolean);}
function duWalk(roots,callback){const seen=new WeakSet();function visit(node){if(!node||typeof node!=='object'||seen.has(node))return;seen.add(node);callback(node);for(const [key,value] of Object.entries(node))if(!['before','after','log','history','comments','thread','posty','dyskusja','aktywność','legacyCompetencyLevels','legacySkillLevels','legacyPlatRoleLevels'].includes(key))visit(value);}roots.forEach(visit);}
function duLinkSlots(node){
  const slots=[];
  for(const [label,id,category] of [['city','cityId','city'],['region','regionId','region'],['location','locationTermId','location'],['skill','skillTermId','competency'],['kompetencja','competencyId','competency'],['umiejetnosc','competencyId','competency'],['role','roleTermId','competency']])if(node[label]||node[id])slots.push({label,id,category});
  if(node.termId)slots.push({label:'name',id:'termId',category:'existing'});
  return slots;
}
function duSyncReferences(roots=duRoots(),catalog=duCatalog()){
  if(duSynchronizing)return;duSynchronizing=true;
  try{const rows=catalog.rows,byId=new Map(rows.map(row=>[row.id,row]));
    duWalk(roots,node=>{
      for(const field of ['skillLevels','platRoleLevels'])if(node[field])for(const name of Object.keys(node[field])){const term=duFind(name,'competency',rows);if(term&&!Object.hasOwn(node[field],term.name))node[field][term.name]=1;}
      for(const need of node.materialResources||[]){if(!need.termId){const term=duFind(need.name,'resource',rows);if(term)need.termId=term.id;}if(!Array.isArray(need.requiredResources)){const text=duNorm(need.name),matched=rows.filter(term=>term.category==='resource'&&[term.name,...(term.legacyNames||[])].some(name=>text.includes(duNorm(name))||term.id==='resource-projection-screen'&&/\bekran\b/.test(text)));if(matched.length)need.requiredResources=matched.map(term=>({termId:term.id,quantity:matched.length===1?Number(need.quantity||1):1}));}}
      for(const slot of duLinkSlots(node)){
        const named=slot.category==='location'?duLocationRecord(node[slot.label],rows):duFind(node[slot.label],slot.category,rows),linked=node[slot.id]?byId.get(duResolveId(node[slot.id],catalog)):null,record=slot.id==='termId'||slot.category==='location'&&node.brand!==undefined?linked||named:named||linked;
        if(record){if(slot.id==='termId'&&node.brand!==undefined&&node.name&&node.name!==record.name&&!node.legacyName)node.legacyName=node.name;node[slot.id]=record.id;if(typeof node[slot.label]==='string'&&(slot.category!=='location'||[record.name,...(record.legacyNames||[])].some(name=>duNorm(name)===duNorm(node[slot.label]))))node[slot.label]=record.name;}
      }
      for(const [field,idField,category] of [['skills','skillTermIds','competency'],['competencies','competencyIds','competency'],['tags','tagTermIds','competency'],['cities','cityIds','city'],['regions','regionIds','region'],['requestedSkills','requestedSkillIds','competency']]){
        if(!Array.isArray(node[field]))continue;
        node[idField]=(node[field]||[]).map((value,index)=>{const prior=node[idField]?.[index],record=(typeof value==='object'&&value?.termId?byId.get(duResolveId(value.termId,catalog)):null)||duFind(value,category,rows);if(record){if(typeof value==='string')node[field][index]=record.name;else if(value&&typeof value==='object'){value.termId=record.id;if('name'in value)value.name=record.name;if('skill'in value)value.skill=record.name;}}return record?.id||null;});
      }
      for(const field of ['relatedIds','relatedResourceIds','relatedCompetencyIds'])if(Array.isArray(node[field]))node[field]=duUnique(node[field].map(id=>duResolveId(id,catalog)));
      if(Array.isArray(node.parameters))return;
      if(node.resourceType||node.brand!==undefined||node.requiredResources){if(node.termId){const term=byId.get(node.termId);if(term?.category==='resource'){if('name'in node)node.name=term.name;for(const field of ['parameterValues','parameterRequirements'])if(node[field])for(const [from,value] of Object.entries(node[field])){let to=from;const seen=new Set();while(term.parameterAliases?.[to]&&!seen.has(to)){seen.add(to);to=term.parameterAliases[to];}if(to!==from&&node[field][to]===undefined)node[field][to]=duClone(value);}node.unit=term.unit||node.unit||'szt.';}}}
      if(!node.termId&&node.brand!==undefined&&node.name){const exact=duFind(node.name,'resource',rows),prefixes=rows.filter(term=>term.category==='resource'&&duNorm(node.name).startsWith(duNorm(term.name)+' ')),term=exact||(prefixes.length===1?prefixes[0]:null);if(term)node.termId=term.id;}
    });
  }finally{duSynchronizing=false;}
}
function duCategoryConflicts(id,nextCategory,roots=duRoots(),catalog=duCatalog()){
  const item=catalog.rows.find(row=>row.id===duResolveId(id,catalog));if(!item||item.category===nextCategory)return [];
  const conflicts=[];duWalk(roots,node=>{
    const pairs=[['termId',item.category],['competencyId','competency'],['skillTermId','competency'],['roleTermId','competency'],['regionId','region'],['cityId','city'],['locationTermId','location']];
    for(const [field,expected] of pairs)if(node[field]===id&&!(expected===nextCategory||expected==='location'&&['city','region'].includes(nextCategory)))conflicts.push(field);
    for(const [field,expected] of [['skillTermIds','competency'],['competencyIds','competency'],['requestedSkillIds','competency'],['cityIds','city'],['regionIds','region']])if(node[field]?.includes?.(id)&&expected!==nextCategory)conflicts.push(field);
  });
  for(const row of catalog.rows){if(row.id!==id&&row.regionId===id&&nextCategory!=='region')conflicts.push('regionId');if(row.relatedIds?.includes(id)&&(row.category==='concept'?nextCategory!=='concept':!['resource','competency'].includes(nextCategory)))conflicts.push('relatedIds');}
  return duUnique(conflicts);
}
function duUnit(value){
  const unit=String(value||'').trim();
  const aliases={'szt':'szt.','sztuka':'szt.','sztuki':'szt.','godzina':'godz.','godz':'godz.','h':'godz.','m2':'m²','m3':'m³','litr':'l','kilogram':'kg'};
  return aliases[duNorm(unit)]||DU_UNITS.find(option=>duNorm(option)===duNorm(unit))||unit;
}
function duValidateParameters(parameters){
  const ids=new Set(),names=new Set();return (parameters||[]).map(parameter=>{
    const row={...parameter,name:String(parameter.name||'').trim(),unit:duUnit(parameter.unit),required:!!parameter.required,options:duSynonyms(parameter.options)};
    if(!row.id||ids.has(row.id)||!row.name||names.has(duNorm(row.name))||!DU_VALUE_TYPES[row.type])throw Error('Każdy parametr musi mieć unikalną nazwę i poprawny typ.');
    if(['single','multiple'].includes(row.type)&&!row.options.length)throw Error('Dodaj dostępne opcje parametru wyboru.');
    ids.add(row.id);names.add(duNorm(row.name));return row;
  });
}
function duValidateDraft(d,rows=dictionaryEntries()){
  if(!d.name?.trim()||!d.definition?.trim()||!DU_CATEGORIES[d.category])throw Error('Uzupełnij nazwę, opis i kategorię wpisu.');
  if(rows.some(row=>row.id!==d.id&&row.id!==d.mergeId&&row.category===d.category&&duNorm(row.name)===duNorm(d.name)))throw Error('W tej kategorii istnieje wpis o tej nazwie. Możesz połączyć duplikaty.');
  const original=rows.find(row=>row.id===d.id),merge=rows.find(row=>row.id===d.mergeId);
  if(d.mergeId&&(!merge||merge.status==='archived'||merge.category!==d.category||original?.category!==d.category||merge.id===d.id))throw Error('Łączyć można wyłącznie różne wpisy z tej samej kategorii.');
  if(d.category==='resource'){
    if(!DU_RESOURCE_TYPES[d.resourceType]||!d.unit?.trim())throw Error('Wybierz typ zasobu i podaj jednostkę miary.');
    duValidateParameters(d.parameters);
    if((d.relatedIds||[]).some(id=>!rows.some(row=>row.id===id&&['resource','competency'].includes(row.category)&&id!==d.id)))throw Error('Powiązania zasobu muszą prowadzić do zasobów lub kompetencji.');
  }
  if(d.category==='concept'&&(d.relatedIds||[]).some(id=>!rows.some(r=>r.id===id&&r.category==='concept'&&id!==d.id)))throw Error('Wybierz inne pojęcie ze słownika.');
  if(d.category==='city'&&d.regionId&&!rows.some(row=>row.id===d.regionId&&row.category==='region'))throw Error('Wybierz region ze słownika.');
  return true;
}
function duDraftSnapshot(d){return {id:d.id,name:d.name.trim(),definition:duClean(d.definition),category:d.category,competencyType:d.category==='competency'?competencyKind(d):undefined,synonyms:duSynonyms(d.synonyms),icon:d.icon||'',iconKind:d.removeIcon?'none':'chart',iconFormat:{...(d.iconFormat||{})},resourceType:d.resourceType||'item',unit:duUnit(d.unit)||'szt.',reusable:d.reusable??null,parameters:d.category==='resource'?duValidateParameters(d.parameters||[]):duClone(d.parameters||[]),relatedIds:duUnique(d.relatedIds||[]),regionId:d.regionId||''};}
const duSaveVotesBefore=savePlatformVoteRows;
let duAppliedVoteIds=new Set(platformVoteRows().filter(v=>v.appliedAt).map(v=>v.id));
savePlatformVoteRows=function(rows){
  for(const vote of rows.filter(v=>v.accepted&&v.appliedAt&&!duAppliedVoteIds.has(v.id)&&v.after&&v.before?.length)){
    const prior=duCatalog(rows.filter(row=>row.id!==vote.id)),first=vote.before[0];
    const incompatible=first.category!==vote.after.category&&duCategoryConflicts(first.id,vote.after.category,duRoots(),prior).length;
    const crossCategory=vote.kind==='competency-merge'&&vote.before.some(before=>prior.rows.find(row=>row.id===duResolveId(before.id,prior))?.category!==vote.after.category);
    if(incompatible||crossCategory){vote.accepted=false;vote.appliedAt=null;vote.status='active';throw Error(incompatible?'Zmiana kategorii nie jest zgodna z istniejącymi powiązaniami.':'Nie można łączyć kategorii.');}
  }
  const result=duSaveVotesBefore(rows);duAppliedVoteIds=new Set(rows.filter(v=>v.appliedAt).map(v=>v.id));duSyncReferences();queuePersistence();return result;
};

let duEntryId='',duUsageKind='';
function duDraftSet(key,value){if(!competencyChangeDraft)return;competencyChangeDraft[key]=value;}
function duEditCategory(category){const d=competencyChangeDraft;if(!d||!DU_CATEGORIES[category])return;if(d.id!=='new-dictionary-entry'&&duCategoryConflicts(d.id,category).length)return toast('Ten wpis ma powiązania wymagające obecnej kategorii. Najpierw zmień powiązania.','warn');if((category==='concept')!==(d.category==='concept'))d.relatedIds=[];d.category=category;d.mergeId='';duRefreshDraft();}
selectDictionaryDraftCategory=duEditCategory;
function duRefreshDraft(){if(competencyChangeDraft?.id==='new-dictionary-entry')renderNewDictionaryEntry();else if(competencyChangeDraft)duRenderEntry(duRecord(competencyChangeDraft.id));}
refreshDictionaryIconDraft=duRefreshDraft;
function duDraftDefaults(item){return {...duClone(item),synonyms:duSynonyms(item.synonyms),icon:item.icon||item.photo||'',removeIcon:item.iconKind==='none',iconFormat:{x:0,y:0,zoom:100,background:'',...(item.iconFormat||{})},mergeId:'',parameters:duClone(item.parameters||[]),relatedIds:[...(item.relatedIds||[])],resourceType:item.resourceType||'item',unit:item.unit||'szt.',reusable:item.reusable??null};}
startCompetencyChange=function(id){const item=duRecord(id);if(!item)return;competencyChangeDraft=duDraftDefaults(item);duEntryId=item.id;setAppHash('#dictionary/'+encodeURIComponent(item.id)+'/edit');duRenderEntry(item);document.querySelector('.competency-change-form input')?.focus({preventScroll:true});};
cancelCompetencyChange=function(id){const item=duRecord(id);competencyChangeDraft=null;if(item){setAppHash('#dictionary/'+encodeURIComponent(item.id));duRenderEntry(item);}else renderPlatform();};
restoreCompetencyDraftIcon=function(){const item=duRecord(competencyChangeDraft?.id);if(!item)return;Object.assign(competencyChangeDraft,{icon:item.icon||item.photo||'',removeIcon:item.iconKind==='none',iconFormat:{x:0,y:0,zoom:100,background:'',...(item.iconFormat||{})}});duRefreshDraft();};
function duParameterSet(id,key,value,refresh=false){const row=competencyChangeDraft?.parameters?.find(row=>row.id===id);if(!row)return;row[key]=value;if(refresh)duRefreshDraft();}
function duAddParameter(){const d=competencyChangeDraft;if(!d)return;(d.parameters||(d.parameters=[])).push({id:'param-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),name:'',unit:'',type:'text',required:false,options:[]});duRefreshDraft();}
function duRemoveParameter(id){competencyChangeDraft.parameters=competencyChangeDraft.parameters.filter(row=>row.id!==id);duRefreshDraft();}
function duSelectOptions(rows,value){return rows.map(([key,label])=>`<option value="${escAttr(key)}"${String(key)===String(value)?' selected':''}>${escHtml(label)}</option>`).join('');}
function duExtrasEditor(d){
  const rows=dictionaryEntries();return `<section class="du-editor-extra">${duUnitList()}<label>Synonimy <small>Oddziel przecinkiem lub nową linią</small><textarea oninput="duDraftSet('synonyms',this.value)">${escHtml(Array.isArray(d.synonyms)?d.synonyms.join(', '):d.synonyms||'')}</textarea></label>
    ${d.category==='competency'?`<label>Rodzaj kompetencji<select onchange="duDraftSet('competencyType',this.value)">${duSelectOptions(Object.entries(competencyKinds).map(([key,[label]])=>[key,label]),competencyKind(d))}</select></label>`:''}
    ${d.category==='concept'?duRelatedPicker(d,rows):''}
    ${d.category==='city'?`<label>Województwo<select onchange="duDraftSet('regionId',this.value)">${duSelectOptions([['','Nie przypisano województwa'],...rows.filter(row=>row.category==='region').map(row=>[row.id,row.name])],d.regionId)}</select></label>`:''}
    ${d.category==='resource'?`<div class="du-editor-grid"><label>Typ zasobu<select onchange="duDraftSet('resourceType',this.value)">${duSelectOptions(Object.entries(DU_RESOURCE_TYPES),d.resourceType||'item')}</select></label><label>Jednostka miary<input list="du-units" value="${escAttr(d.unit||'szt.')}" placeholder="np. szt., godz., m², kg" oninput="duDraftSet('unit',this.value)"></label><label>Sposób użycia<select onchange="duDraftSet('reusable',this.value===''?null:this.value==='true')">${duSelectOptions([['','Nie dotyczy'],['true','Wielokrotnego użytku'],['false','Zużywalny']],d.reusable===null||d.reusable===undefined?'':String(d.reusable))}</select></label></div>
    ${duRelatedPicker(d,rows)}
    <section class="du-parameters"><h3>Parametry</h3><p>Tutaj definiujesz pola. Konkretne wartości wpisuje się w katalogu, a wymagania w potrzebie pomysłu.</p>${(d.parameters||[]).map(row=>`<fieldset class="du-parameter" data-parameter-id="${escAttr(row.id)}" ondragover="event.preventDefault()" ondrop="duDropParameter(event,this.dataset.parameterId)"><legend><span draggable="true" class="du-drag" title="Przeciągnij parametr" ondragstart="duDragParameter(event,this)">⠿</span> <button type="button" aria-label="Przenieś parametr wyżej" onclick="duShiftParameter(this,-1)">↑</button><button type="button" aria-label="Przenieś parametr niżej" onclick="duShiftParameter(this,1)">↓</button> ${escHtml(row.name||'Nowy parametr')}</legend><div class="du-editor-grid"><label>Nazwa<input value="${escAttr(row.name)}" oninput="duParameterSet('${escAttr(row.id)}','name',this.value)"></label><label>Jednostka<input list="du-units" value="${escAttr(row.unit||'')}" oninput="duParameterSet('${escAttr(row.id)}','unit',this.value)"></label><label>Typ wartości<select onchange="duParameterSet('${escAttr(row.id)}','type',this.value,true)">${duSelectOptions(Object.entries(DU_VALUE_TYPES),row.type)}</select></label></div>${['single','multiple'].includes(row.type)?`${duOrderedOptions(row)}`:''}<label class="du-check"><input type="checkbox"${row.required?' checked':''} onchange="duParameterSet('${escAttr(row.id)}','required',this.checked)">Pole obowiązkowe</label><button type="button" class="inv-secondary" onclick="duRemoveParameter('${escAttr(row.id)}')">Usuń parametr</button></fieldset>`).join('')}<button type="button" class="inv-secondary" onclick="duAddParameter()">＋ Dodaj parametr</button></section>`:''}</section>`;
}
renderCompetencyMergePicker=function(d){const category=d.category,rows=dictionaryEntries().filter(row=>row.category===category&&row.id!==d.id&&(row.status!=='archived'||row.id===d.mergeId));return `<details class="competency-merge-picker"${d.mergeExpanded?' open':''}><summary><i>${competencyGlyph('link')}</i><div><h3>Połącz duplikaty</h3><p>Do wyboru są wyłącznie wpisy z kategorii ${escHtml(DU_CATEGORIES[category].plural.toLocaleLowerCase('pl'))}.</p></div></summary><select aria-label="Wpis do połączenia" onchange="duDraftSet('mergeId',this.value)">${duSelectOptions([['','Bez łączenia'],...rows.map(row=>[row.id,row.name])],d.mergeId)}</select></details>`;};
selectCompetencyMerge=function(id){const d=competencyChangeDraft,item=duRecord(id);if(d&&item?.category===d.category&&id!==d.id){d.mergeId=id;duRefreshDraft();}};
const duHeroBefore=renderCompetencyEditableHero;
renderCompetencyEditableHero=function(item){
  const d=competencyChangeDraft?.id===item.id?competencyChangeDraft:null,meta=DU_CATEGORIES[d?.category||item.category];
  if(!d)return `<header class="competency-hero du-hero"><i>${duEntryIcon(item)}</i><div><h1>${escHtml(item.name)} <span>${meta.label}</span></h1><p>${escHtml(duClean(item.definition))}</p></div><button class="competency-gear" aria-label="Edytuj ${meta.accusative}" onclick="startCompetencyChange('${escAttr(item.id)}')">${profileGearIcon()}</button></header>`;
  const template=document.createElement('template');template.innerHTML=duHeroBefore(item).replaceAll('Nazwa kompetencji','Nazwa '+meta.name).replaceAll('Opis kompetencji','Opis '+meta.name).replaceAll('Ikona kompetencji','Zdjęcie / ikona '+meta.name);
  template.content.querySelector('.competency-editor-fields')?.insertAdjacentHTML('beforeend',duExtrasEditor(d));
  const right=template.content.querySelector('.competency-editor-right');
  if(right&&!right.querySelector('.competency-merge-picker:not(.dictionary-category-editor)'))right.insertAdjacentHTML('beforeend',renderCompetencyMergePicker(d));
  if(right&&!right.querySelector('.dictionary-category-editor'))right.insertAdjacentHTML('beforeend',renderDictionaryCategoryEditor(d));
  return template.innerHTML;
};
const duPurposePaths={
  'concept-workshops':'M3 6l3-3 15 15-3 3z M9 6 7.5 7.5M13 10l-1.5 1.5M17 14l-1.5 1.5M9 12l-6 6v3h3l6-6M12 9l6-6 3 3-6 6M16 5l3 3',
  'concept-consultations':'M15 8a7 6 0 1 0-11 5l-2 4 5-2 2 .3M22 15a6 5 0 1 0-3 4.3L22 21l-1-3a5 5 0 0 0 1-3Z',
  'concept-meetings':'M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 20a7 6 0 0 1 14 0M6 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0M22 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0M1 19q0-4 4-4M23 19q0-4-4-4',
  'concept-training-sessions':'M2 3h20v13H2zM12 16v6m-5 0 5-6 5 6M7 12V9m5 3V6m5 6V8',
  'concept-presentations':'M2 3h20v14H2zM12 17v4M7 21h10M10 7l5 3-5 3z'
};
function duEntryIcon(item){
  if(item.branch==='purposes'&&!item.icon&&!item.photo&&Object.hasOwn(duPurposePaths,item.id)){
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${duPurposePaths[item.id]}"/></svg>`;
  }
  if(item.category==='resource'){
    const photo=resourceReferencePhoto(item);
    return photo?competencyFormattedIcon(photo,item.iconFormat):resourceReferenceArt(item.name);
  }
  return item.icon?competencyFormattedIcon(item.icon,item.iconFormat):item.photo?competencyFormattedIcon(item.photo,item.iconFormat):item.category==='competency'?dictionarySkillIcon(item.name):dictionaryIcon(item.category);
}
async function duSubmitDraft(event,isNew=false){
  event.preventDefault();const d=competencyChangeDraft;if(!d)return;
  try{
    const item=isNew?null:duRecord(d.id);duValidateDraft(d);
    if(item&&duCategoryConflicts(item.id,d.category).length)throw Error('Zmiana kategorii jest niezgodna z istniejącymi powiązaniami.');
    const merge=d.mergeId?duRecord(d.mergeId):null,after=duDraftSnapshot(d);
    if(merge){after.parameterAliases={...(item.parameterAliases||{}),...(merge.parameterAliases||{})};for(const parameter of merge.parameters||[]){const existing=after.parameters.find(row=>duNorm(row.name)===duNorm(parameter.name)&&row.type===parameter.type&&row.unit===parameter.unit);if(existing){after.parameterAliases[parameter.id]=existing.id;existing.options=duSynonyms([...(existing.options||[]),...(parameter.options||[])]);existing.required=existing.required||parameter.required;}else after.parameters.push({...duClone(parameter),name:after.parameters.some(row=>duNorm(row.name)===duNorm(parameter.name))?parameter.name+' ('+merge.name+')':parameter.name});}duValidateParameters(after.parameters);after.relatedIds=duUnique([...after.relatedIds,...(merge.relatedIds||[])]).filter(id=>id!==item.id&&id!==merge.id);after.synonyms=duSynonyms([...after.synonyms,merge.name,...(merge.synonyms||[])]);}
    if(after.icon)after.icon=await compactCompetencyIcon(after.icon);
    if(competencyChangeDraft!==d)return;
    if(isNew)after.id='entry-'+Date.now();
    const before=item?[item,...(merge?[merge]:[])].map(duClone):[];
    const vote={id:'pv-'+Date.now(),kind:isNew?'dictionary-new':merge?'competency-merge':'competency-edit',title:(isNew?'Nowy wpis':merge?'Połączenie wpisów':'Zmiana '+DU_CATEGORIES[item.category].name)+': '+after.name,category:after.name,current:item?.definition||'Nowy wpis w słowniku.',proposed:after.definition,before,after,author:MY_NAME,createdAt:new Date().toISOString(),date:new Date().toLocaleDateString('pl-PL'),status:'active',ballots:{},comments:[]};
    savePlatformVoteRows([vote,...platformVoteRows()]);competencyChangeDraft=null;platformVoteView={...platformVoteView,status:'active',query:'',category:'',selected:vote.id,tab:'description',editing:false};go('voting');toast('Propozycja trafiła pod głosowanie.','ok');
  }catch(error){toast(error.message||'Nie udało się zapisać propozycji.','warn');}
}
submitCompetencyChange=event=>duSubmitDraft(event,false);
submitNewDictionaryEntry=event=>duSubmitDraft(event,true);
const duNewBefore=renderNewDictionaryEntry;
renderNewDictionaryEntry=function(){duNewBefore();const d=competencyChangeDraft;if(!d)return;d.resourceType=d.resourceType||'item';d.unit=d.unit||'szt.';const host=document.getElementById('dictionary-new-content');host?.querySelector('.dictionary-new-columns>.dictionary-new-card')?.insertAdjacentHTML('beforeend',duExtrasEditor(d));if(host){const meta=DU_CATEGORIES[d.category],title={competency:'Nowa kompetencja',resource:'Nowy zasób',city:'Nowe miasto',region:'Nowy region'}[d.category];host.querySelector('h1').textContent=title;host.querySelector('.competency-breadcrumb b').textContent=title;host.querySelectorAll('.dictionary-new-columns>.dictionary-new-card>label').forEach(label=>{if(label.firstChild?.nodeType===3){const text=label.firstChild.textContent.trim();if(text==='Nazwa pojęcia')label.firstChild.textContent='Nazwa '+meta.name;if(text==='Definicja')label.firstChild.textContent='Opis '+meta.name;}});}};
const duSnapshotBefore=competencyVoteSnapshot;
competencyVoteSnapshot=function(snapshot){return duSnapshotBefore(snapshot)+`<div class="du-vote-metadata"><p>Synonimy: ${escHtml(duSynonyms(snapshot.synonyms).join(', ')||'Brak')}</p>${snapshot.category==='resource'?`<p>Typ: ${escHtml(DU_RESOURCE_TYPES[snapshot.resourceType]||'Przedmioty')} · Jednostka: ${escHtml(snapshot.unit||'szt.')} · ${snapshot.reusable===null||snapshot.reusable===undefined?'Nie określono sposobu użycia':snapshot.reusable?'Wielokrotnego użytku':'Zużywalny'}</p>${duParametersTable(snapshot.parameters||[])}<p>Powiązania: ${(snapshot.relatedIds||[]).map(id=>escHtml(duRecord(id)?.name||id)).join(', ')||'Brak'}</p>`:''}${snapshot.category==='city'?`<p>Województwo: ${escHtml(duRecord(snapshot.regionId)?.name||'Nie przypisano')}</p>`:''}</div>`;};
function duParametersTable(parameters){return parameters.length?`<div class="du-table-wrap"><table><thead><tr><th>Parametr</th><th>Typ</th><th>Jednostka</th><th>Opcje</th><th>Obowiązkowy</th></tr></thead><tbody>${parameters.map(row=>`<tr><td>${escHtml(row.name)}</td><td>${DU_VALUE_TYPES[row.type]||'Tekst'}</td><td>${escHtml(row.unit||'—')}</td><td>${escHtml((row.options||[]).join(', ')||'—')}</td><td>${row.required?'Tak':'Nie'}</td></tr>`).join('')}</tbody></table></div>`:'<p>Nie zdefiniowano parametrów.</p>';}
function duHistory(item){const ids=new Set([item.id,...(item.legacyIds||[])]);return platformVoteRows().filter(v=>(v.before||[]).some(row=>ids.has(row.id))||ids.has(v.after?.id)).slice().sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));}
function duHistoryHTML(item){const history=duHistory(item);return `<section class="competency-panel du-history"><h2>${competencyGlyph('clock')} Historia zmian wpisu</h2>${history.map(v=>`<button onclick="duOpenVote('${escAttr(v.id)}')"><span><b>${escHtml(v.title)}</b><small>${escHtml(v.author||'')} · ${escHtml(v.date||'')}</small></span><span>${v.appliedAt&&v.accepted?'Wdrożono':v.status==='active'?'W głosowaniu':v.accepted?'Przyjęto':'Odrzucono'}</span></button>`).join('')||'<p>Nie zapisano jeszcze zmian tego wpisu.</p>'}</section>`;}
function duOpenVote(id){platformVoteView.selected=id;const vote=platformVoteRows().find(v=>v.id===id);platformVoteView.status=vote?.status||'';go('voting');}
function duRelatedHTML(item){const rows=dictionaryEntries(),related=item.category==='city'?rows.filter(row=>row.id===item.regionId):item.category==='region'?rows.filter(row=>row.category==='city'&&row.regionId===item.id):rows.filter(row=>item.relatedIds?.includes(row.id));return `<section class="competency-panel"><h2>${competencyGlyph('link')} ${item.category==='region'?'Miasta w regionie':item.category==='city'?'Powiązany region':'Powiązane wpisy'}</h2><div class="competency-tags">${related.map(row=>`<button onclick="openDictionaryEntry('${escAttr(row.id)}')">${escHtml(row.name)}</button>`).join('')||'<p>Brak powiązanych wpisów.</p>'}</div></section>`;}
function duUsageData(item){
  const rows=dictionaryEntries(),cityIds=item.category==='region'?rows.filter(row=>row.category==='city'&&row.regionId===item.id).map(row=>row.id):[],ids=new Set([item.id,...cityIds]);
  const located=row=>[row.cityId,row.regionId,row.locationTermId||duLocationRecord(row.location,rows)?.id,...(row.cityIds||[]),...(row.regionIds||[])].some(id=>ids.has(id));
  const allPeople=[...new Map([...members,myProfile].filter(Boolean).map(person=>[person.name,person])).values()];
  const projects=ideas.filter(idea=>!isPrivateIdeaDraft(idea)),catalog=catalogResources.filter(resource=>resource.termId===item.id&&(!resource.sourceDocument||typeof rcDocument==='function'&&rcDocument(resource)));
  if(item.category==='resource'){
    const needs=projects.flatMap(idea=>(idea.materialResources||[]).filter(need=>!projectIsArchived(idea)&&resourceWorkspaceNeedStatus(idea,need).key!=='ready'&&!(need.offers||[]).some(offer=>offer.lifecycle?.used||offer.lifecycle?.returned)&&(need.termId===item.id||resourceNeedRequirements(need).some(row=>row.termId===item.id))).map(need=>({id:need.id,title:idea.title+' · '+need.name,ideaId:idea.id,kind:'need'})));
    const linked=projects.filter(idea=>(idea.materialResources||[]).some(need=>need.termId===item.id||resourceNeedRequirements(need).some(row=>row.termId===item.id))||(idea.resourceReservations||[]).some(reservation=>catalog.some(resource=>resource.id===reservation.catalogId)));
    const usages=catalog.flatMap(resource=>(typeof catalogUsagesFor==='function'?catalogUsagesFor(resource):[]).filter(usage=>usage.completed&&usage.ownerConfirmed).map(usage=>({...usage,resourceId:resource.id,title:resource.name+' · '+(usage.user||'Udostępnienie')})));
    return {catalog,needs,projects:linked,usages};
  }
  return {people:allPeople.filter(located),teams:projectTeams.filter(row=>!row.draft&&located(row)),projects:projects.filter(located),resources:catalogResources.filter(located)};
}
function duUsageButton(row,kind){
  const label=row.title||row.name||row.description||'Powiązana pozycja';let action='';
  if(kind==='people')action=`openMember(${Number(row.id)})`;
  if(kind==='teams')action=`location.hash=teamHash('${escAttr(row.id)}')`;
  if(kind==='projects')action=`openIdea(${Number(row.id)})`;
  if(['catalog','resources'].includes(kind))action=`openCatalogResource('${escAttr(row.id)}')`;
  if(kind==='usages')action=`openCatalogResource('${escAttr(row.resourceId)}');setCatalogResourceTab('history')`;
  if(kind==='needs')action=`duOpenNeed(${Number(row.ideaId)},'${escAttr(row.id)}')`;
  return `<button type="button" class="du-related-row"${action?` onclick="${action}"`:''}>${escHtml(label)}<span aria-hidden="true">›</span></button>`;
}
function duOpenNeed(id,rid){go('idea',null,'nl-ideas');const idea=ideas.find(idea=>idea.id===id);if(!idea)return;idea.viewTab='budzet';const state=resourceWorkspaceState(id);Object.assign(state,{tab:'needs',detailNeed:rid,detailBudget:'',detailTab:'overview'});openIdea(id,true);}
function duShowUsage(id,kind){duUsageKind=kind;duRenderEntry(duRecord(id));document.getElementById('du-usage-results')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
const duCompetencyRenderBefore=renderDictionaryCompetency;
function duConceptLinks(item,index){
  const related=(item.relatedIds||[]).map(id=>index.get(id)).filter(r=>r&&r.status!=='archived'&&r.category==='concept');
  if(!related.length)return '';
  return `<div class="concept-links"><strong>Powiązane pojęcia</strong>${related.map(row=>`<span aria-hidden="true">·</span><a href="#dictionary/${encodeURIComponent(row.id)}">${escHtml(row.name)}</a>`).join('')}</div>`;
}
function duTermPath(item){
  const path=dictionaryPath(dictionaryLeaf(item.category,item));
  // Sala is both the parent term and the filter for all room types.
  if(item.id==='resource-room'&&path.at(-1)==='rooms')path.pop();
  return path;
}
function duRenderEntry(item){
  if(!item)return;duEntryId=item.id;const host=document.getElementById('platform-body');if(!host)return;
  document.getElementById('s-platform')?.classList.add('competency-open','du-entry-open');
  const d=competencyChangeDraft?.id===item.id?competencyChangeDraft:null,meta=DU_CATEGORIES[d?.category||item.category];
  const path=duTermPath(item);
  const crumbs=path.map(key=>key==='rooms'
    ?`<button onclick="openDictionaryEntry('resource-room')">Sala</button><span>›</span>`
    :`<button onclick="duBackToDictionary('${key}')">${dictionaryAreas[key]?.[0]||dictionaryChildLabel(key)}</button><span>›</span>`).join('');
  const breadcrumb=`<nav class="competency-breadcrumb"><button onclick="duBackToDictionary()">Słownik</button><span>›</span>${crumbs}${d?`<button onclick="cancelCompetencyChange('${escAttr(item.id)}')">${escHtml(item.name)}</button><span>›</span><b>Edycja ${meta.name}</b>`:`<b>${escHtml(item.name)}</b>`}</nav>`;
  if(item.id==='concept-air-conditioning'&&item.category==='concept'&&!d){
    renderClimateTerm(host,item,breadcrumb);
    return;
  }
  if(item.id==='resource-room'&&item.category==='resource'&&item.resourceType==='space'&&!d){
    renderRoomTerm(host,item,breadcrumb);
    return;
  }
  if(item.category==='competency'){
    duCompetencyRenderBefore(item);host.querySelector('.competency-breadcrumb').outerHTML=breadcrumb;
    host.querySelector('.competency-columns>div')?.insertAdjacentHTML('beforeend',`<section class="competency-panel"><h2>Synonimy</h2><p>${escHtml((item.synonyms||[]).join(', ')||'Nie dodano synonimów.')}</p></section>${duHistoryHTML(item)}`);
    return;
  }
  if(item.category==='concept'){
    const links=duConceptLinks(item,new Map(dictionaryEntries().map(row=>[row.id,row])));
    host.innerHTML=breadcrumb+`<div class="competency-columns"><div>${renderCompetencyEditableHero(item)}${d?'':duHistoryHTML(item)}</div><aside>${links?`<section class="competency-panel">${links}</section>`:''}${item.synonyms?.length?`<section class="competency-panel"><h2>Synonimy</h2><p>${escHtml(item.synonyms.join(', '))}</p></section>`:''}</aside></div>`;
    return;
  }
  const data=duUsageData(item),labels=item.category==='resource'?{catalog:'Pozycje w katalogu',needs:'Aktywne potrzeby',projects:'Powiązane pomysły',usages:'Zrealizowane udostępnienia'}:{people:'Powiązane osoby',teams:'Powiązane zespoły',projects:'Powiązane pomysły',resources:'Powiązane zasoby'};
  host.innerHTML=breadcrumb+`<div class="competency-columns"><div>${renderCompetencyEditableHero(item)}${d?'':`<div class="competency-stats">${Object.entries(labels).map(([kind,label])=>`<button class="competency-stat" onclick="duShowUsage('${escAttr(item.id)}','${kind}')"><div><i>${competencyGlyph(kind==='people'||kind==='teams'?'people':'folder')}</i><b>${data[kind].length}</b></div><p>${label}</p></button>`).join('')}</div>${item.category==='resource'?`<section class="competency-panel"><h2>Informacje o zasobie</h2><p>${escHtml(DU_RESOURCE_TYPES[item.resourceType||'item'])} · Jednostka: ${escHtml(item.unit||'szt.')} · ${item.reusable===true?'Wielokrotnego użytku':item.reusable===false?'Zużywalny':'Sposób użycia: nie dotyczy'}</p><h2>Parametry</h2>${duParametersTable(item.parameters||[])}</section>`:''}<section class="competency-panel"><h2>Synonimy</h2><p>${escHtml((item.synonyms||[]).join(', ')||'Nie dodano synonimów.')}</p></section>${duUsageKind?`<section class="competency-panel" id="du-usage-results"><h2>${labels[duUsageKind]||'Powiązane pozycje'}</h2>${(data[duUsageKind]||[]).map(row=>duUsageButton(row,duUsageKind)).join('')||'<p>Brak powiązanych pozycji.</p>'}</section>`:''}${duHistoryHTML(item)}`}</div><aside>${duRelatedHTML(item)}<section class="competency-panel"><h2>Informacje o wpisie</h2><p>${item.status==='active'?'Aktywny':item.status==='voting'?'W głosowaniu':'Archiwalny'}</p><p>${escHtml(item.added||'')} ${escHtml(item.by||'')}</p><button class="inv-secondary" onclick="startCompetencyChange('${escAttr(item.id)}')">Zaproponuj zmianę ${DU_CATEGORIES[item.category].name}</button></section></aside></div>`;
}
function duBackToDictionary(category='all'){competencyChangeDraft=null;duEntryId='';duUsageKind='';resetDictionaryCategories(category);for(const key of dictionaryPath(category))if(dictionaryChildren[key])dictionaryExpanded.add(key);setAppHash('#platform');renderPlatform();}
openDictionaryEntry=function(id,options={}){
  const item=duRecord(id);if(!item)return;const editing=!!options.fromRoute&&location.hash.endsWith('/edit');
  if(!document.getElementById('s-platform')?.classList.contains('on'))go('platform',null,'nl-platform',{fromRoute:true});
  if(duEntryId!==item.id)duUsageKind='';duEntryId=item.id;
  if(editing){if(competencyChangeDraft?.id!==item.id)competencyChangeDraft=duDraftDefaults(item);}else competencyChangeDraft=null;
  setAppHash('#dictionary/'+encodeURIComponent(item.id)+(editing?'/edit':''));duRenderEntry(item);
};
renderDictionaryCity=duRenderEntry;
renderDictionaryCompetency=duRenderEntry;
showDictionaryCityUsage=duShowUsage;
function duListing(rows=dictionaryEntries(),votes=platformVoteRows()){
  const byId=new Map(rows.map(row=>[row.id,{...row,proposalTypes:row.proposalType?[row.proposalType]:[]}]));
  for(const vote of votes){
    if(vote.status!=='active'||!vote.after||!['dictionary-new','competency-edit','competency-merge'].includes(vote.kind))continue;
    const before=vote.before?.[0];
    const types=vote.kind==='dictionary-new'?['new']:vote.kind==='competency-merge'?['merge']:[
      ...(before?.name!==vote.after.name?['rename']:[]),
      ...(before?.definition!==vote.after.definition?['definition']:[])
    ];
    const row=byId.get(before?.id);
    if(row){if(row.status!=='archived')row.status='voting';row.proposalTypes=duUnique([...row.proposalTypes,...types]);}
    else if(vote.kind==='dictionary-new')byId.set(vote.after.id,{...vote.after,status:'voting',proposalTypes:types,pendingVoteId:vote.id});
  }
  return [...byId.values()];
}
dictionaryFilteredEntries=function(all=duListing()){
  const query=duNorm(dictionarySearch);
  const items=all.filter(row=>dictionaryMatchesFilters(row));
  const points=dictionarySort==='points'?new Map(items.filter(row=>row.category==='competency'&&!row.pendingVoteId).map(row=>[row.id,dictionaryCompetencyData(row).total])):null;
  const exact=row=>query&&(duNorm(row.name)===query||(row.synonyms||[]).some(name=>duNorm(name)===query));
  return items.sort((a,b)=>Number(exact(b))-Number(exact(a))||
    (points?(points.get(b.id)||0)-(points.get(a.id)||0):0)||
    (dictionarySort==='za'?-1:1)*a.name.localeCompare(b.name,'pl'));

};
renderNewDictionaryMatches=function(query){const host=document.getElementById('dictionary-new-matches'),d=competencyChangeDraft;if(!host||!d)return;host.innerHTML=dictionaryEntries().filter(row=>row.category===d.category&&duNorm([row.name,...(row.synonyms||[])].join(' ')).includes(duNorm(query))).map(row=>`<article>${duEntryIcon(row)}<b>${escHtml(row.name)}</b></article>`).join('')||'<p>Nie znaleziono podobnych wpisów.</p>';};
openDictionaryRowMenu=function(event,id){event.stopPropagation();openDictionaryEntry(id);};
const duComparisonBefore=renderCompetencyVoteComparison;
renderCompetencyVoteComparison=function(v){return duComparisonBefore(v).replaceAll('Połączenie w nową kompetencję','Połączenie wpisów słownika').replaceAll('kompetencje mają zostać połączone w jedną','wpisy mają zostać połączone').replace('nazwę, opis i ikonę widoczne powyżej','wszystkie pola, parametry i powiązania widoczne powyżej');};
function duParameterFields(term,values={},mode='catalog'){
  const required=mode==='catalog';return `<section class="du-value-fields" data-du-parameter-mode="${mode}"><h3>${required?'Parametry zasobu':'Wymagania dotyczące parametrów'}</h3>${(term?.parameters||[]).map(parameter=>{
    const id=parameter.id,value=values[id],label=escHtml(parameter.name)+(parameter.unit?' ('+escHtml(parameter.unit)+')':'')+(parameter.required?' *':''),attrs=`data-du-param="${escAttr(id)}" data-du-type="${parameter.type}"`,needed=parameter.required&&required?' required':'';
    if(parameter.type==='number'&&!required)return `<fieldset><legend>${label}</legend><div class="du-editor-grid"><label>Wartość minimalna<input type="number" step="any" ${attrs} data-bound="min" value="${escAttr(value?.min??'')}"></label><label>Wartość maksymalna<input type="number" step="any" ${attrs} data-bound="max" value="${escAttr(value?.max??'')}"></label></div></fieldset>`;
    if(parameter.type==='text'||parameter.type==='number')return `<label>${label}<input type="${parameter.type==='number'?'number':'text'}"${parameter.type==='number'?' step="any"':''} ${attrs}${needed} value="${escAttr(value??'')}"></label>`;
    const options=parameter.type==='boolean'?[['','Wybierz'],['true','Tak'],['false','Nie']]:(parameter.options||[]).map(option=>[option,option]);
    return `<label>${label}<select ${attrs}${needed}${parameter.type==='multiple'?' multiple size="4"':''}>${parameter.type==='single'?'<option value="">Wybierz</option>':''}${options.map(([key,text])=>`<option value="${escAttr(key)}"${(Array.isArray(value)?value.includes(key):String(value??'')===key)?' selected':''}>${escHtml(text)}</option>`).join('')}</select></label>`;
  }).join('')||'<p>Ten wpis nie ma dodatkowych parametrów.</p>'}</section>`;
}
function duReadParameters(host){const result={};host?.querySelectorAll('[data-du-param]').forEach(field=>{const key=field.dataset.duParam,type=field.dataset.duType;if(field.dataset.bound){if(field.value!=='')(result[key]||(result[key]={}))[field.dataset.bound]=Number(field.value);return;}if(type==='multiple'){result[key]=[...field.selectedOptions].map(option=>option.value);return;}if(field.value!=='')result[key]=type==='number'?Number(field.value):type==='boolean'?field.value==='true':field.value;});return result;}
function duValidateValues(term,values,mode='catalog'){
  for(const parameter of term.parameters||[]){
    const value=values[parameter.id],empty=value===undefined||value===null||value===''||Array.isArray(value)&&!value.length;
    if(parameter.required&&empty)throw Error('Uzupełnij parametr: '+parameter.name);if(empty)continue;
    if(parameter.type==='number'){
      if(mode==='need'){if(typeof value!=='object'||Array.isArray(value)||!Object.keys(value).length||Object.keys(value).some(key=>!['min','max'].includes(key))||Object.values(value).some(n=>typeof n!=='number'||!Number.isFinite(n))||value.min!==undefined&&value.max!==undefined&&value.min>value.max)throw Error('Sprawdź zakres parametru: '+parameter.name);}
      else if(typeof value!=='number'||!Number.isFinite(value))throw Error('Podaj liczbę: '+parameter.name);
    }
    if(parameter.type==='text'&&typeof value!=='string')throw Error('Podaj tekst: '+parameter.name);
    if(parameter.type==='boolean'&&typeof value!=='boolean')throw Error('Wybierz tak lub nie: '+parameter.name);
    if(parameter.type==='single'&&!(parameter.options||[]).includes(value)||parameter.type==='multiple'&&(!Array.isArray(value)||value.some(option=>!parameter.options.includes(option))))throw Error('Wybierz dostępną opcję: '+parameter.name);
  }
  return true;
}
Object.assign(CATALOG_RESOURCE_CATEGORIES,Object.fromEntries(Object.entries(DU_RESOURCE_TYPES).map(([key,label])=>[key,{label,tone:'purple'}])));
const duCatalogFormBefore=renderCatalogResourceForm;
renderCatalogResourceForm=function(){
  duCatalogFormBefore();const form=document.getElementById('catalog-resource-form');if(!form)return;const d=currentCatalogResourceDraft(),terms=dictionaryEntries().filter(row=>row.category==='resource'&&(row.status!=='archived'||row.id===d.termId)),term=duRecord(d.termId),section=form.querySelector('.catalog-resource-fields');
  section?.insertAdjacentHTML('afterbegin',`<label class="catalog-resource-field catalog-resource-full">Wpis słownikowy zasobu<select id="du-catalog-term" name="termId" required onchange="duChooseCatalogTerm(this.value)">${duSelectOptions([['','Wybierz zasób ze słownika'],...terms.map(row=>[row.id,row.name])],d.termId)}</select></label>`);
  section?.insertAdjacentHTML('beforeend',duCatalogLocationField(d.locationTermId,'locationTermId'));
  if(term){section.insertAdjacentHTML('beforeend',duParameterFields(term,d.parameterValues||{},'catalog'));const name=form.querySelector('[name=name]');if(name){name.value=term.name;name.readOnly=true;}const type=form.querySelector('[name=typeKey]');if(type){type.value=term.resourceType||'item';type.disabled=true;}}
};
function duChooseCatalogTerm(id){const d=captureCatalogResourceDraft(),term=duRecord(id);d.termId=id;if(term){d.name=term.name;d.typeKey=term.resourceType||'item';}renderCatalogResourceForm();}
const duCaptureCatalogBefore=captureCatalogResourceDraft;
captureCatalogResourceDraft=function(){const draft=duCaptureCatalogBefore(),host=document.querySelector('[data-du-parameter-mode="catalog"]');if(host){draft.parameterValues=duReadParameters(host);try{localStorage.setItem(catalogResourceDraftKey(),JSON.stringify(draft));}catch{}}return draft;};
const duSaveCatalogBefore=saveCatalogResource;
saveCatalogResource=function(){
  const draft=captureCatalogResourceDraft(),term=duRecord(draft.termId);if(!term||term.category!=='resource')return toast('Wybierz zasób ze słownika.','warn');
  try{duValidateValues(term,draft.parameterValues||{});}catch(error){return toast(error.message,'warn');}
  const known=new Set(catalogResources.map(row=>row.id));duSaveCatalogBefore();const created=catalogResources.find(row=>!known.has(row.id));
  if(created){created.termId=term.id;const location=duRecord(draft.locationTermId)||duLocationRecord(created.location);if(location)created.locationTermId=location.id;created.unit=term.unit||'szt.';created.quantity=Number(draft.quantity)+' / '+Number(draft.quantity)+' '+created.unit;created.parameterValues=duClone(draft.parameterValues||{});queuePersistence();renderCatalogResourceDetail();}
};
function duValuesHTML(term,values={},need=false){return `<dl class="du-values">${(term?.parameters||[]).filter(parameter=>values[parameter.id]!==undefined).map(parameter=>{const value=values[parameter.id],label=typeof value==='boolean'?value?'Tak':'Nie':Array.isArray(value)?value.join(', '):value&&typeof value==='object'?['min','max'].filter(key=>value[key]!==undefined).map(key=>(key==='min'?'Od ':'Do ')+value[key]).join(' · '):value;return `<dt>${escHtml(parameter.name)}</dt><dd>${escHtml(label)}${parameter.unit?' '+escHtml(parameter.unit):''}</dd>`;}).join('')}</dl>`;}
const duCatalogDetailBefore=renderCatalogResourceDetail;
renderCatalogResourceDetail=function(){duSyncReferences();const result=duCatalogDetailBefore(),resource=catalogResources.find(row=>row.id===catalogResourceDetailId),term=duRecord(resource?.termId),host=document.getElementById('resource-page');if(term&&host){host.querySelector('.resource-detail-content')?.insertAdjacentHTML('beforeend',`<section class="competency-panel"><h2>Parametry</h2>${duValuesHTML(term,resource.parameterValues||{})}<button class="inv-secondary" onclick="duEditCatalogParameters('${escAttr(resource.id)}')">Edytuj wartości parametrów</button></section>`);const placeholder=host.querySelector('.resource-gallery-placeholder');if(placeholder&&term.icon)placeholder.innerHTML=duEntryIcon(term);}return result;};
function duEditCatalogParameters(id){const resource=catalogResources.find(row=>row.id===id),term=duRecord(resource?.termId);if(!term||resource.owner!==MY_NAME)return toast('Parametry może zmienić właściciel zasobu.','warn');appModal(`<h3>Parametry zasobu</h3>${duParameterFields(term,resource.parameterValues||{})}<button class="inv-primary" onclick="duSaveCatalogParameters('${escAttr(id)}')">Zapisz wartości</button>`);}
function duSaveCatalogParameters(id){const resource=catalogResources.find(row=>row.id===id),term=duRecord(resource?.termId);if(!term||resource.owner!==MY_NAME)return;const values=duReadParameters(document.querySelector('[data-du-parameter-mode="catalog"]'));try{duValidateValues(term,values);resource.parameterValues={...Object.fromEntries(Object.entries(resource.parameterValues||{}).filter(([id])=>!term.parameters.some(parameter=>parameter.id===id))),...values};queuePersistence();closeAppModal();renderCatalogResourceDetail();}catch(error){toast(error.message,'warn');}}
const duOverviewBefore=resourceOverviewPolished;
resourceOverviewPolished=function(idea,need){return duOverviewBefore(idea,need)+(need.parameterRequirements?`<section class="competency-panel"><h4>Wymagane parametry</h4>${duValuesHTML(duRecord(need.termId),need.parameterRequirements,true)}</section>`:'');};
const duInlineBefore=renderResourceInlineEdit;
renderResourceInlineEdit=function(idea,need,draft){const html=duInlineBefore(idea,need,draft),term=duRecord(need.termId);draft.parameterRequirements=draft.parameterRequirements||duClone(need.parameterRequirements||{});if(!term)return html;const template=document.createElement('template');template.innerHTML=html;template.content.querySelector('.irw-detail-body')?.insertAdjacentHTML('beforeend',duParameterFields(term,draft.parameterRequirements,'need'));return template.innerHTML;};
const duInlinePayloadBefore=resourceInlineEditPayload;
resourceInlineEditPayload=function(draft){const payload=duInlinePayloadBefore(draft),term=duRecord(draft.termId),host=document.querySelector('.is-inline-editing [data-du-parameter-mode="need"]');if(host)draft.parameterRequirements=duReadParameters(host);if(term)duValidateValues(term,draft.parameterRequirements||{},'need');return {...payload,parameterRequirements:duClone(draft.parameterRequirements||{})};};
const duResourcePictureBefore=resourceDictionaryPicture;
resourceDictionaryPicture=function(term){const record=duRecord(term?.id)||term;return record?`<span class="irw-dictionary-icon">${duEntryIcon(record)}</span>`:duResourcePictureBefore(term);};
// Legacy level data is retained as history; matching and current forms use competency identity only.
parseLeveledValue=function(value){const raw=duUnlevel(typeof value==='object'?value?.name||value?.skill:value),record=duFind(raw,'competency');return {name:record?.name||raw,lvl:1};};
formatLeveledValue=value=>parseLeveledValue(value).name;
renderLeveledPickerChip=function(inputId,value){const name=parseLeveledValue(value).name;return name?`<span class="picker-chip">${escHtml(name)}<button type="button" aria-label="Usuń kompetencję" onclick="clearPlatformPick('${inputId}')">×</button></span>`:'';};
renderSkillPickerChips=function(inputId,value){
  const catalog=dictionaryEntries();
  return String(value||'').split(',').map(raw=>{
    const name=duFind(raw,'competency',catalog)?.name||duUnlevel(raw);
    if(!name)return '';
    const args=[inputId,name].map(item=>escAttr(JSON.stringify(item))).join(',');
    return `<span class="picker-chip">${escHtml(name)}<button type="button" aria-label="Usuń kompetencję: ${escAttr(name)}" onclick="removePlatformSkill(${args})">×</button></span>`;
  }).join('');
};
const duPickerBefore=dictionaryPicker;
dictionaryPicker=function(inputId,items,options={}){
  const normalized={...options,leveled:false,value:options.multi?String(options.value||'').split(',').map(duUnlevel).join(','):duUnlevel(options.value||'')};
  const template=document.createElement('template');
  const category=DU_CATEGORIES[options.kind]?options.kind:'competency',catalog=dictionaryEntries();
  const choices=(items||[]).map(item=>{
    const record=duFind(typeof item==='string'?item:item.name,category,catalog);
    return record?typeof item==='string'?record.name:{...item,name:record.name,termId:record.id}:item;
  });
  template.innerHTML=duPickerBefore(inputId,choices,normalized);
  template.content.querySelectorAll('.platform-options button').forEach(button=>{
    const name=button.dataset.label||button.textContent;
    const record=duFind(name,category,catalog)||catalog.find(row=>row.category===category&&name.startsWith(row.name));
    if(record)button.dataset.label+=' '+(record.synonyms||[]).join(' ');
  });
  return template.innerHTML;
};
platformPickLeveled=function(inputId,value){platformPick(inputId,duUnlevel(value));};
setPlatformPickLevel=function(inputId){const field=document.getElementById(inputId);if(field)field.value=duUnlevel(field.value);refreshLeveledPicker(inputId);};
setPlatformSkillLevel=function(inputId){refreshSkillPicker(inputId);};
addPlatformSkill=function(inputId,name){const field=document.getElementById(inputId);if(!field)return;field.value=duUnique([...String(field.value||'').split(',').map(duUnlevel),duUnlevel(name)]).join(',');refreshSkillPicker(inputId);field.dispatchEvent(new Event('input',{bubbles:true}));};
needLevelPickerHtml=id=>`<input type="hidden" id="role-skill-level-${id}" value="1">`;
levelLadder=()=>'';
openEditLevels=function(scope,id){const item=dictionaryEntries().find(row=>row.id==='cap-'+scope+'-'+id);if(item)startCompetencyChange(item.id);};
openPlatformSkill=function(){openDictionaryProposal();};
openPlatformRole=function(){openDictionaryProposal();};
myMatchLevel=function(name){return (myProfile.skills||[]).some(value=>duNorm(parseLeveledValue(value).name)===duNorm(parseLeveledValue(name).name))?1:undefined;};
roleSkillTags=function(role){return `<div class="role-skill-tags">${(role.skills||[]).map(skill=>`<span class="rsk">${escHtml(parseLeveledValue(skill.name).name)}</span>`).join('')}</div>`;};
memberSkillFit=function(person,role){const have=new Set((person.skills||[]).map(value=>duNorm(parseLeveledValue(value).name))),wanted=(role.skills||[]).map(skill=>parseLeveledValue(skill.name).name);return wanted.map(name=>(have.has(duNorm(name))?'Pasuje: ':'Brakuje: ')+name).join(' · ');};
function duMigrateLevels(roots=duRoots()){
  duWalk(roots,node=>{
    for(const field of ['skillLevels','platRoleLevels'])if(node[field]&&typeof node[field]==='object'){if(!node['legacy'+field[0].toUpperCase()+field.slice(1)])node['legacy'+field[0].toUpperCase()+field.slice(1)]=duClone(node[field]);for(const name of Object.keys(node[field]))node[field][name]=1;}
    for(const key of ['lvl','minLvl'])if(key in node&&Number(node[key])!==1){(node.legacyCompetencyLevels||(node.legacyCompetencyLevels={}))[key]=node[key];node[key]=1;}
    for(const key of ['kompetencja','skill','umiejetnosc'])if(typeof node[key]==='string')node[key]=duUnlevel(node[key]);for(const key of ['skills','competencies','requestedSkills','platRoles'])if(Array.isArray(node[key]))node[key]=node[key].map(value=>typeof value==='string'?duUnlevel(value):value);
  });
}
const duGoBefore=go;
go=function(name,...args){if(name==='platform'&&!(args[2]?.fromRoute&&parseAppRoute().kind==='dictionary')){competencyChangeDraft=null;duEntryId='';duUsageKind='';document.getElementById('s-platform')?.classList.remove('du-entry-open');}duSyncReferences();duMigrateLevels();return duGoBefore(name,...args);};
const duQueueBefore=queuePersistence;
queuePersistence=function(...args){duSyncReferences();duMigrateLevels();return duQueueBefore(...args);};
platformCompetencyName=function(name){return duFind(name,'competency')?.name||duUnlevel(name);};
platformCompetencyAppearance=function(name){const row=duFind(name,'competency');return row&&(row.icon||row.iconKind)?row:null;};
approvedCompetencyIcon=function(name){const row=platformCompetencyAppearance(name);return row?row.icon?competencyFormattedIcon(row.icon,row.iconFormat):row.iconKind==='none'?'<span class="competency-no-icon" aria-label="Bez ikony"></span>':null:null;};
const duDictionaryRowBefore=dictionaryRow;
dictionaryRow=function(item){
  if(item.pendingVoteId)return `<button type="button" class="du-related-row" onclick="duOpenVote('${escAttr(item.pendingVoteId)}')">${duEntryIcon(item)} <strong>${escHtml(item.name)}</strong><span>W głosowaniu ›</span></button>`;
  if(item.category==='competency')return duDictionaryRowBefore(item);
  const data=duUsageData(item),pairs=item.category==='resource'?[['catalog','w katalogu'],['needs','aktywnych potrzeb'],['projects','pomysłów'],['usages','udostępnień']]:[['people','osób'],['teams','zespołów'],['projects','pomysłów'],['resources','zasobów']];
  return `<article class="dictionary-row" role="button" tabindex="0" onclick="openDictionaryEntry('${escAttr(item.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openDictionaryEntry('${escAttr(item.id)}')}"><div class="dictionary-name"><span class="dictionary-row-icon ${item.category}">${duEntryIcon(item)}</span><div><strong>${escHtml(item.name)}</strong><span class="dictionary-category ${item.category}">${DU_CATEGORIES[item.category].label}</span></div></div><div class="dictionary-definition">${escHtml(item.definition)}</div><div class="dictionary-card-metrics"><b>${data[pairs[0][0]].length}</b><small>${pairs[0][1]}</small></div><div class="dictionary-card-usage">${pairs.slice(1).map(([key,label])=>`<span>${data[key].length} ${label}</span>`).join('')}</div><div class="dictionary-card-status">${item.status==='active'?'Aktywne':item.status==='voting'?'W głosowaniu':'Archiwalne'}</div></article>`;
};
teamLocationDictionaryMatches=function(query){const q=duNorm(query);return dictionaryEntries().filter(row=>['city','region'].includes(row.category)&&row.status==='active'&&(!q||duNorm([row.name,...(row.synonyms||[])].join(' ')).includes(q)));};
const duCreatePickerRowsBefore=resourceCreatePickerRows;
resourceCreatePickerRows=function(id,kind,query=''){if(kind==='task')return duCreatePickerRowsBefore(id,kind,query);const q=duNorm(query);return dictionaryEntries().filter(row=>row.status!=='archived'&&(kind==='term'?row.category==='resource':['city','region'].includes(row.category))&&(!q||duNorm([row.name,...(row.synonyms||[])].join(' ')).includes(q))).sort((a,b)=>a.name.localeCompare(b.name,'pl')).slice(0,12).map(row=>({...row,label:DU_CATEGORIES[row.category].label}));};
const duBoardTextBefore=renderTeamBoardText;
renderTeamBoardText=function(...args){const html=duBoardTextBefore(...args),template=document.createElement('template');template.innerHTML=html;template.content.querySelectorAll('a[href^="#dictionary/"]').forEach(link=>{const record=duRecord(safeRoutePart(link.getAttribute('href').split('/')[1]));if(record)link.innerHTML='<span class="du-inline-icon">'+duEntryIcon(record)+'</span>'+escHtml(record.name);});return template.innerHTML;};

const duCatalogListBefore=renderResourceCatalog;
renderResourceCatalog=function(...args){duSyncReferences();const result=duCatalogListBefore(...args);document.querySelectorAll('.resource-catalog-card').forEach(card=>{const id=card.getAttribute('onclick')?.match(/openCatalogResource\('([^']+)'/)?.[1];const resource=catalogResources.find(row=>row.id===id),term=duRecord(resource?.termId),placeholder=card.querySelector('.resource-card-placeholder');if(term&&placeholder)placeholder.innerHTML=duEntryIcon(term);});return result;};

const duDetailBefore=renderResourceWorkspaceDetail;
renderResourceWorkspaceDetail=function(idea,need){const html=duDetailBefore(idea,need),term=duRecord(need.termId),template=document.createElement('template');template.innerHTML=html;const label=template.content.querySelector('.irw-detail-identity p');if(label&&term)label.textContent={item:'Przedmiot',space:'Przestrzeń',service:'Usługa',digital:'Zasób cyfrowy',documentation:'Dokumentacja',consumable:'Materiał zużywalny'}[term.resourceType||need.resourceType]||'Zasób';return template.innerHTML;};
const duResourcesBefore=renderResources;
renderResources=function(...args){const html=duResourcesBefore(...args),template=document.createElement('template');template.innerHTML=html;const select=template.content.querySelector('select[aria-label="Typ zasobu"]');if(select){const current=resourceWorkspaceState(args[1]).type;for(const [key,label] of Object.entries(DU_RESOURCE_TYPES))if(!select.querySelector('option[value="'+key+'"]'))select.insertAdjacentHTML('beforeend','<option value="'+key+'"'+(current===key?' selected':'')+'>'+label+'</option>');}return template.innerHTML;};

duSyncReferences();duMigrateLevels();
if(document.getElementById('s-platform')?.classList.contains('competency-open')){const route=parseAppRoute();if(route.kind==='dictionary')openDictionaryEntry(route.dictionaryId,{fromRoute:true});}


function duUnitList(){return '<datalist id="du-units">'+DU_UNITS.map(unit=>`<option value="${unit}"></option>`).join('')+'</datalist>';}
function duRelatedPicker(d,rows){
  const chips=(d.relatedIds||[]).map(id=>{
    const row=rows.find(item=>item.id===id);
    const label=row?.name||id;
    return `<button type="button" class="du-link-chip" aria-label="Usuń powiązanie: ${escAttr(label)}" data-id="${escAttr(id)}" onclick="duToggleRelation(this.dataset.id,false)">${row?duEntryIcon(row):''}${escHtml(label)} <span aria-hidden="true">×</span></button>`;
  }).join('');
  return `<section class="du-related-picker"><label>${d.category==='concept'?'Powiązane pojęcia':'Powiązane zasoby i kompetencje'}<input type="search" placeholder="Szukaj w słowniku" aria-controls="du-related-matches" onfocus="duRelatedSuggestions(this)" oninput="duRelatedSuggestions(this)"></label><div id="du-related-matches"></div><div class="du-link-chips">${chips}</div></section>`;
}
function duRelatedSuggestions(input){
  const d=competencyChangeDraft;
  const query=duNorm(input.value);
  const rows=dictionaryEntries().filter(row=>row.status==='active'&&row.id!==d.id&&(d.category==='concept'?row.category==='concept':['resource','competency'].includes(row.category))&&!d.relatedIds?.includes(row.id)&&duNorm([row.name,...(row.synonyms||[])].join(' ')).includes(query)).slice(0,8);
  input.closest('.du-related-picker').querySelector('#du-related-matches').innerHTML=rows.map(row=>`<button type="button" data-id="${escAttr(row.id)}" onclick="duToggleRelation(this.dataset.id,true)">${duEntryIcon(row)}${escHtml(row.name)} <small>${DU_CATEGORIES[row.category].label}</small></button>`).join('')||'<p>Brak pasujących wpisów.</p>';
}
function duToggleRelation(id,add){
  const d=competencyChangeDraft;
  if(add&&duRecord(id)?.status!=='active')return;
  d.relatedIds=add?duUnique([...(d.relatedIds||[]),id]):(d.relatedIds||[]).filter(key=>key!==id);
  duRefreshDraft();
  document.querySelector('.du-related-picker input')?.focus();
}
function duMoveItem(items,from,to){
  if(from<0||to<0||from>=items.length||to>=items.length||from===to)return;
  items.splice(to,0,items.splice(from,1)[0]);
}
function duDragParameter(event,handle){
  event.dataTransfer.setData('application/x-collabohub-parameter',handle.closest('[data-parameter-id]').dataset.parameterId);
  event.dataTransfer.effectAllowed='move';
}
function duDropParameter(event,target){
  const id=event.dataTransfer.getData('application/x-collabohub-parameter');
  const rows=competencyChangeDraft?.parameters;
  if(!id||!rows)return;
  event.preventDefault();
  duMoveItem(rows,rows.findIndex(row=>row.id===id),rows.findIndex(row=>row.id===target));
  duRefreshDraft();
}
function duOrderedOptions(row){
  const id=escAttr(row.id);
  return `<div class="du-ordered-options"><b>Dostępne wartości · w podanej kolejności</b><ol>${(row.options||[]).map((value,index)=>`<li><input aria-label="Wartość ${index+1}" value="${escAttr(value)}" oninput="duChangeOption('${id}',${index},'edit',this.value)"><button type="button" aria-label="Przenieś wyżej" ${index===0?'disabled':''} onclick="duChangeOption('${id}',${index},'up')">↑</button><button type="button" aria-label="Przenieś niżej" ${index===row.options.length-1?'disabled':''} onclick="duChangeOption('${id}',${index},'down')">↓</button><button type="button" aria-label="Usuń wartość" onclick="duChangeOption('${id}',${index},'remove')">×</button></li>`).join('')}</ol><button type="button" class="inv-secondary" onclick="duChangeOption('${id}',0,'add')">Dodaj wartość</button></div>`;
}
function duChangeOption(id,index,action,value){
  const row=competencyChangeDraft.parameters.find(parameter=>parameter.id===id);
  if(!row)return;
  if(action==='edit'){row.options[index]=value;return;}
  if(action==='add')row.options.push('');
  if(action==='remove')row.options.splice(index,1);
  if(action==='up'||action==='down')duMoveItem(row.options,index,index+(action==='up'?-1:1));
  duRefreshDraft();
}

function duLocationRecord(value,rows=dictionaryEntries()){
  const text=duNorm(value);
  if(!text)return;
  const place=text.split(/\s+[–—-]\s+|,/)[0].trim();
  return rows.find(row=>['city','region'].includes(row.category)&&duNorm(row.name)===place)
    ||rows.find(row=>['city','region'].includes(row.category)&&[...(row.synonyms||[]),...(row.legacyNames||[])].some(name=>duNorm(name)===place));
}

function duCatalogLocationField(selected,field){
  const options=dictionaryEntries().filter(row=>['city','region'].includes(row.category)&&(row.status==='active'||row.id===selected))
    .sort((a,b)=>a.name.localeCompare(b.name,'pl')).map(row=>[row.id,row.name+' · '+DU_CATEGORIES[row.category].label]);
  return `<label class="catalog-resource-field catalog-resource-full">Miasto lub region ze słownika<select name="${field}" id="du-${field}">${duSelectOptions([['','Dopasuj na podstawie lokalizacji'],...options],selected)}</select></label>`;
}
const duEditCatalogLocationBefore=editCatalogResource;
editCatalogResource=function(id){
  duEditCatalogLocationBefore(id);
  const resource=catalogResources.find(row=>row.id===id);
  if(resource)document.getElementById('catalog-edit-location')?.closest('label')?.insertAdjacentHTML('afterend',duCatalogLocationField(resource.locationTermId,'editLocationTermId'));
};
const duSaveCatalogLocationBefore=saveCatalogResourceEdit;
saveCatalogResourceEdit=function(id){
  const resource=catalogResources.find(row=>row.id===id);
  const location=document.getElementById('catalog-edit-location')?.value.trim();
  const description=document.getElementById('catalog-edit-description')?.value.trim();
  if(resource&&location&&description){
    const term=duRecord(document.getElementById('du-editLocationTermId')?.value)||duLocationRecord(location);
    resource.locationTermId=term?.id||'';
    resource.location=location;
    queuePersistence();
  }
  return duSaveCatalogLocationBefore(id);
};

function duShiftParameter(button,offset){
  const id=button.closest('[data-parameter-id]').dataset.parameterId;
  const rows=competencyChangeDraft.parameters;
  const index=rows.findIndex(row=>row.id===id);
  duMoveItem(rows,index,index+offset);
  duRefreshDraft();
  const fieldset=[...document.querySelectorAll('[data-parameter-id]')].find(row=>row.dataset.parameterId===id);
  fieldset?.querySelectorAll('legend button')[offset<0?0:1]?.focus();
}

const duCompetencyUsageBefore=showDictionaryCompetencyUsage;
showDictionaryCompetencyUsage=function(id,kind){
  const item=duRecord(id);
  if(!item||!['people','projects','tasks'].includes(kind))return duCompetencyUsageBefore(id,kind);
  const data=dictionaryCompetencyData(item);
  const rows=kind==='people'?data.ranking.map(row=>row.person):data[kind];
  const buttons=rows.map(row=>{
    if(kind!=='tasks')return duUsageButton(row,kind).replace('onclick="','onclick="closeAppModal();');
    const idea=data.projects.find(project=>project.tasks?.includes(row));
    if(!idea)return '';
    return `<button class="du-related-row" onclick="closeAppModal();switchIdeaTab(${Number(idea.id)},'zadania');taskWorkspaceSelect(${Number(idea.id)},'${escAttr(row.id)}')">${escHtml(row.tytul||row.title||'Zadanie')} <span>›</span></button>`;
  }).join('');
  const label={people:'Powiązane osoby',projects:'Powiązane pomysły',tasks:'Powiązane zadania'}[kind];
  appModal(`<h3>${label} · ${escHtml(item.name)}</h3>${buttons||'<p>Brak powiązanych pozycji.</p>'}`);
};

function renderRoomTerm(host,item,breadcrumb){
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>{
      if(duEntryId===item.id&&!competencyChangeDraft)renderRoomTerm(host,item,breadcrumb);
    },{once:true});
    return;
  }
  const h=escHtml,icon=dictionaryNavIcon;
  const rooms=rcRows().filter(r=>r.resourceType==='space'&&(!r.paused||rcOwn(r))&&
    (r.termId===item.id||r.term?.branch==='rooms'||r.id==='room-011'));
  const {amenities,amenityPaths}=meetingSpace;
  const terms=rcResourceTerms();
  const svg=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const projector=svg('M3 9h18v11H3zM6 20v2m12-2v2M5 5l2 2m5-5v4m7-1-2 2M6 13h2m10 1.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
  const equipmentIcons={
    projector,chairs:svg('M5 13V6q0-3 3-3h8q3 0 3 3v7M3 13h18v4H3zM6 17l-2 5m14-5 2 5'),
    whiteboard:svg('M2 4h20v13H2zM7 17l-3 5m13-5 3 5'),
    microphone:svg('M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4'),
    speakers:svg('M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8m3-11q6 7 0 14'),
    mixer:icon('properties'),screen:svg('M2 3h20v13H2zM12 16v5m-4 0h8'),
    camera:svg('M2 5h13v14H2zM15 10l7-4v12l-7-4z'),tv:icon('digital'),
    presenter:svg('M3 16 16 3q5-2 5 5L8 21q-6 1-5-5M8 16h.1M15 9h.1'),
    tables:svg('M2 10l3-5h14l3 5zM5 10v10m14 0V10'),
    armchairs:svg('M5 10V7q0-4 4-4h6q4 0 4 4v3M6 15v-3a2 2 0 1 0-4 0v7h20v-7a2 2 0 1 0-4 0v3zM5 19v2m14-2v2'),
    lectern:svg('M3 6h18v4H3zM6 10l2 11h8l2-11M11 6 8 2'),
    cabinets:svg('M3 3h18v17H3zM12 3v17M9 10v3m6-3v3M6 20v2m12-2v2'),
    shelves:svg('M3 2v20M21 2v20M3 4h18M3 12h18M3 20h18'),
    markers:svg('M3 16 16 3l5 5L8 21H3zM6 13l5 5'),smartboard:icon('skill'),
    paper:icon('documentation'),flipchart:svg('M5 3h14l2 12H3zM8 15l-2 7m10-7 2 7M8 8h8'),
    corkboard:svg('M2 3h20v18H2zM14 7l3 3-5 4-2-2zM11 13l-4 4'),
    magnets:svg('M3 4h5v9a4 4 0 0 0 8 0V4h5v9a9 9 0 0 1-18 0zM3 8h5m8 0h5'),
    notes:svg('M3 3h18v12l-6 6H3zM15 21v-6h6'),
    extension:svg('M6 20h10a4 4 0 0 0 0-8H8a4 4 0 0 1 0-8h5M13 2h6v5h-6zM19 3h3m-3 3h3'),
    hdmi:svg('M5 7h14v10H5zM2 10h3v4H2zm17 0h3v4h-3zM9 11h6'),
    charger:svg('M4 3h16v16H4zM13 6l-4 6h6l-4 5M8 19v3m8-3v3'),
    strip:svg('M2 6h20v12H2zM6 11v2m6-2v2m6-2v2'),
    adapter:svg('M3 14l8-8 7 7-8 8H3zM14 9l5-5 3 3-5 5'),
    remote:svg('M6 2h12v20H6zM10 6h4m-4 5h.1m4 0h.1m-4 5h.1m4 0h.1')
  };
  const types=['Sala konferencyjna','Sala szkoleniowa','Sala wykładowa','Sala warsztatowa'];
  const equipmentTerms=terms.filter(t=>Object.hasOwn(roomEquipmentGroups,t.resourceCategory));
  const equipmentName=name=>duFind(name,'resource',equipmentTerms)?.name||name;
  const equipment=[...new Set([...equipmentTerms.map(t=>t.name),...rooms.flatMap(r=>(r.space?.items||[]).map(x=>equipmentName(x.name)))])];
  const make=(name,art,match)=>({
    name,art,term:duFind(name,'resource',terms),rows:rooms.filter(match)
  });
  const generalTerms=dictionaryEntries().filter(t=>t.category==="concept"&&t.status==="active");
  const amenity=i=>{
    const [name]=amenities[i];
    const entry=make(name,svg(amenityPaths[i]),r=>duOffersAmenity(r,name));
    entry.term=duFind(name,'concept',generalTerms)||entry.term;
    return entry;
  };
  const groups=[
    ['Rodzaje sal',types.map((name,i)=>make(name,icon(['competency','skill','qualification','room'][i]),r=>(r.space?.type||r.term?.name||r.name)===name))],
    ['Udogodnienia',meetingSpace.amenityGroups[0].map(amenity)],
    ['Wyposażenie',equipment.map(name=>{
      const entry=make(name,icon('item'),r=>(r.space?.items||[]).some(x=>equipmentName(x.name)===name));
      entry.art=equipmentIcons[entry.term?.id.replace('resource-','')]||entry.art;
      return entry;
    })],
    ['Dostępność architektoniczna',meetingSpace.amenityGroups[1].map(amenity)]
  ];
  const relations=groups.map(([label,rows],i)=>[['space','properties','skill','permission'][i],label,rows.map(r=>r.name)]);
  const tabs=['Przegląd','Pola formularza','Powiązania'];
  host.innerHTML=breadcrumb+`<div class="du-room">
    <header><span>${icon('room')}</span><div><h1>${h(item.name)} <small>Typ zasobu</small></h1><p>${h(item.definition)}</p></div>
    <button class="ch-btn-secondary" aria-label="Edytuj pojęcie" title="Edytuj pojęcie" onclick="startCompetencyChange('resource-room')">⚙</button>
    <button class="ch-btn-primary" onclick="reCreateDraft({termId:'resource-room'})">＋ Dodaj salę</button></header>
    <nav>${tabs.map((name,i)=>`<button data-tab="${i}">${name}</button>`).join('')}</nav>
    <div class="du-room-grid"><section></section><aside><section aria-live="polite"></section>
    <section class="du-room-help">${icon('concept')}<div><b>Jak dodać salę?</b><button data-tab="1">Sprawdź wymagane pola →</button></div></section></aside></div>
  </div>`;
  const root=host.querySelector('.du-room'),main=root.querySelector('.du-room-grid>section'),panel=root.querySelector('aside section');
  let selected=null,all=false,query='';
  const expanded=new Set();
  function showRooms(){
    const rows=selected?.rows||rooms;
    const cities=new Set(rows.map(r=>r.location?.split(' — ')[0]).filter(Boolean)).size;
    const count=rows.length,limit=selected?2:3;
    root.querySelector('.du-room-help').hidden=!!selected;
    const percent=rooms.length?Math.round(count*100/rooms.length):0;
    let heading=`<h2>Sale w katalogu</h2><p>${count} ${polishCountWord(count,'sala','sale','sal')}${cities?' · '+cities+' '+polishCountWord(cities,'miasto','miasta','miast'):''}</p>`;
    if(selected){
      const {name,art,term,group}=selected;
      const isProjector=name==='Projektor';
      const fields=isProjector?['Liczba sztuk','Model','Rozdzielczość','Jasność','Złącza','Instrukcja obsługi']:['Liczba sztuk','Model','Opis','Zdjęcia','Parametry','Instrukcja obsługi'];
      heading=`<div class="du-preview">
        <div class="du-preview-head"><span>${art}</span><div><h2>${h(name)}</h2>
          <p>${group===2&&term?.resourceCategory?'Przedmiot · '+h(term.resourceCategory):groups[group][0]}</p>
          ${term?`<button data-term="${escAttr(term.id)}">Pełna strona pojęcia ↗</button>`:''}</div>
          <button data-clear aria-label="Zamknij podgląd">×</button></div>
        ${term?.definition?`<p>${h(term.definition)}</p>`:''}
        <h3>${group===2?h(name)+' jako wyposażenie sali':'Występowanie w salach'}</h3>
        <p>${group===2?'Opcjonalnie · ':''}W ${count} z ${rooms.length} ${rooms.length===1?'sali':'sal'}</p>
        <div class="du-share"><progress max="100" value="${percent}" aria-label="Udział sal"></progress>${percent}%</div>
        ${group===2?`<h3>Co można podać przy dodawaniu?</h3><div class="du-params">${fields.map((field,i)=>`<span>${icon(['consumable','item','skill','properties','resource','documentation'][i])}${field}</span>`).join('')}</div>`:''}
        <h3>${isProjector?'Sale z projektorem':'Pasujące sale'}</h3>
      </div>`;
    }
    panel.innerHTML=heading+rows.slice(0,all?count:limit).map(r=>{
      const info=[r.location?.split(' — ')[0],!selected&&r.space?.size&&r.space.size+' m²',r.space?.seats?r.space.seats+' '+polishCountWord(r.space.seats,'osoba','osoby','osób'):r.features?.find(x=>/osób/.test(x))];
      return `<button class="du-room-tile" data-room="${escAttr(r.id)}"><span>${rcTilePhoto(r)}</span><div><b>${h(r.displayTitle||r.name)}</b><p>${h(info.filter(Boolean).join(' · '))}</p></div>${icon('arrow')}</button>`;
    }).join('')+(count>limit?`<button data-more>${all?'Pokaż mniej':'Zobacz wszystkie sale ('+count+') →'}</button>`:count?'':'<p>Brak pasujących sal.</p>');
  }
  let localQuery='';
  const equipmentGroup=2;
  const compactIds=['resource-projector','resource-whiteboard','resource-chairs','resource-microphone'];
  function buttons(entries,group,columns=false){
    return `<div class="du-room-features${columns?' compact':''}" style="--row-count:${Math.ceil(entries.length/2)}">${entries.map(x=>`<button data-group="${group}" data-feature="${groups[group][1].indexOf(x)}" aria-pressed="${selected?.entry===x}">
      ${x.art}<span>${h(x.name)}</span><small>${x.rows.length}</small></button>`).join('')}</div>`;
  }
  function filterEquipment(){
    const sections=new Map();
    for(const entry of groups[equipmentGroup][1]){
      const category=entry.term?.resourceCategory||'Pozostałe wyposażenie';
      const text=[entry.name,category,...(entry.term?.synonyms||[])].join(' ');
      if(!duNorm(text).includes(duNorm(localQuery)))continue;
      if(!sections.has(category))sections.set(category,[]);
      sections.get(category).push(entry);
    }
    main.querySelector('.du-equipment-results').innerHTML=Array.from(sections,([label,entries])=>
      `<div><h3>${h(label)}</h3>${buttons(entries,equipmentGroup,true)}</div>`
    ).join('')||'<p role="status">Nie znaleziono wyposażenia.</p>';
  }
  function features(){
    main.querySelector('.du-groups').innerHTML=groups.map(([label,entries],group)=>{
      const matches=entries.filter(x=>duNorm(label+' '+x.name+' '+(x.term?.resourceCategory||'')).includes(duNorm(query)));
      if(!matches.length)return '';
      if(group===equipmentGroup&&expanded.has(group)&&!query){
        return `<div class="du-group du-expanded"><div><h2>${label} (${entries.length})</h2>
          <button data-expand="${group}" aria-expanded="true">Zwiń ↑</button></div>
          <label class="du-room-search">${svg('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')}
            <input type="search" aria-label="Szukaj wyposażenia" placeholder="Szukaj wyposażenia…" value="${escAttr(localQuery)}"></label>
          <div class="du-equipment-results"></div></div>`;
      }
      const full=expanded.has(group)||!!query;
      const compact=group===equipmentGroup?[...new Set([...compactIds.map(id=>entries.find(x=>x.term?.id===id)).filter(Boolean),...entries])]:entries;
      return `<div class="du-group"><div><h2>${label}</h2>
        ${!query&&matches.length>4?`<button data-expand="${group}" aria-expanded="${full}">${full?'Zwiń ↑':'Pokaż wszystkie ('+matches.length+') →'}</button>`:''}</div>
        ${buttons(full?matches:compact.slice(0,4),group,!full)}</div>`;
    }).join('')||'<p>Nie znaleziono powiązań.</p>';
    const search=main.querySelector('.du-expanded input');
    if(search){
      search.oninput=()=>{localQuery=search.value;filterEquipment();};
      filterEquipment();
    }
  }
  function tab(i){
    root.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===i));
    main.innerHTML=i===1?`<h2>Pola formularza</h2><p>Wymagane przy dodawaniu sali</p>
      <ul>${['Nazwa zasobu','Pojęcie słownikowe – Sala','Właściciel','Udostępniający','Warunki finansowe','Dostępna ilość'].map(x=>`<li>${x}</li>`).join('')}</ul>
      <p>Przy odpłatnym udostępnianiu podaj też kwotę, walutę i jednostkę rozliczenia.</p>`:
      i===0?`<label class="du-room-search">${svg('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')}<input type="search" aria-label="Szukaj we wszystkich powiązaniach" placeholder="Szukaj we wszystkich powiązaniach" value="${escAttr(query)}"></label><div class="du-groups"></div>`:
      '<h2>Powiązania</h2>'+relations.map(([key,label,values])=>`<details><summary>${icon(key)}<div><b>${label}</b><p>${h(values.slice(0,3).join(', '))}</p></div></summary><ul>${values.map(v=>`<li>${h(v)}</li>`).join('')||'<li>Brak wpisów</li>'}</ul></details>`).join('')+(i===2?duRelatedHTML(item):'');
    if(i===0){
      main.querySelector('input').oninput=e=>{query=e.target.value;features();};
      features();
    }else if(selected){selected=null;all=false;showRooms();}
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if('tab' in d)return tab(+d.tab);
    if('room' in d)return openCatalogResource(d.room);
    if('term' in d)return openDictionaryEntry(d.term);
    if('expand' in d){
      const k=+d.expand;
      if(expanded.has(k))expanded.delete(k);else expanded.add(k);
      if(k===equipmentGroup)localQuery='';
      features();
      if(k===equipmentGroup&&expanded.has(k)){
        const area=main.querySelector('.du-expanded');
        area.scrollIntoView({block:'start'});
        area.querySelector('input').focus({preventScroll:true});
        return;
      }
      main.querySelector(`[data-expand="${k}"]`)?.focus({preventScroll:true});
      return;
    }
    if('more' in d){all=!all;return showRooms();}
    if('feature' in d||'clear' in d){
      const previous=main.querySelector('[data-feature][aria-pressed=true]');
      const entry=groups[d.group]?.[1][d.feature];
      selected=entry&&selected?.entry!==entry?{...entry,entry,group:+d.group}:null;
      previous?.setAttribute('aria-pressed','false');
      if(selected)button.setAttribute('aria-pressed','true');
      all=false;
      showRooms();
      if('clear' in d)previous?.focus({preventScroll:true});
      panel.parentElement.scrollTop=0;
      if(selected&&window.matchMedia('(max-width:900px)').matches)panel.scrollIntoView({block:'start'});
    }
  });
  tab(0);showRooms();
}


function duOffersAmenity(row,name){
  const values=row.space?.amenities??row.amenities??(row.id==='meeting-space-001'?meetingSpace.defaultAmenities:row.features||[]);
  return Array.isArray(values)&&values.some(v=>duNorm(v?.name||v)===duNorm(name));
}
function renderClimateTerm(host,item,breadcrumb){
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>{
      if(duEntryId===item.id&&!competencyChangeDraft)renderClimateTerm(host,item,breadcrumb);
    },{once:true});
    return;
  }
  const h=escHtml,a=escAttr;
  const paths={
    snow:'M12 2v20M8 4l4 3 4-3M8 20l4-3 4 3M3 7l18 10M3 17 21 7M3 11l4-2-1-5M18 20l-1-5 4-2M3 13l4 2-1 5M18 4l-1 5 4 2',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0M12 1v2',
    settings:'M9 4l1-2h4l1 2 3 1 2 3-1 3 2 2-2 4-3 1-2 4h-4l-1-3-4-1-2-4 2-3-1-3 2-3zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    office:'M5 13V6q0-3 3-3h8q3 0 3 3v7M3 13h18v4H3zM6 17l-2 5m14-5 2 5',
    lab:'M8 2h8m-6 0v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14h10',
    car:'M3 11l3-7h12l3 7v8H3zM3 11h18M6 15h2m8 0h2M5 19v2m14-2v2',
    camper:'M2 18V5h14v5h4l2 4v4h-2M8 18h8M2 18h2M5 8h7v4H5zM8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    wall:'M2 4h20v10H2zM5 11h14M7 17l-1 4m6-4v4m5-4 1 4',
    portable:'M7 2h10q2 0 2 2v16H5V4q0-2 2-2M8 5h8M8 8h8M7 20v2m10-2v2',
    cassette:'M2 11l10-6 10 6v3l-10 5-10-5zM2 11l10 5 10-5M8 11l4-2 4 2-4 2z',
    central:'M2 5h14v14H2zM16 9h6v9h-6M13 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M9 8v8m-4-4h8',
    temp:'M10 14V4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0M12 9v9',
    sound:'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
    wrench:'M14 4a5 5 0 0 0-4 7l-7 7 3 3 7-7a5 5 0 0 0 7-6l-4 3-3-3 3-4z'
  };
  const icon=k=>paths[k]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`:dictionaryNavIcon(k);
  const catalog=duCatalog();
  const term=id=>catalog.rows.find(x=>x.id===duResolveId(id,catalog)&&x.status==='active');
  const offers=rcRows().filter(r=>!r.paused);
  const devices=offers.filter(r=>r.term?.branch==='airConditioners');
  const cooled=offers.filter(r=>!devices.includes(r)&&duOffersAmenity(r,'Klimatyzacja'));
  const needs=rcNeeds().filter(r=>r.term.branch==='airConditioners'||/^resource-ac-/.test(r.term.id)||
    /klimatyzac|klimatyzator|chłodzeni/i.test([r.need.name,r.need.why,r.need.requirements].join(' ')));
  const entries=[];
  function link(group,key,id,extra={}){
    const t=term(id);
    if(t)entries.push({group,key,t,name:t.name,id:entries.length,...extra});
  }
  for(const [key,slug] of [['room','room'],['office','office'],['lab','laboratory'],['car','car'],['camper','camper']]){
    const id='resource-'+slug;
    link(0,key,id,{rows:cooled.filter(r=>r.termId===id||(key==='room'&&r.term?.branch==='rooms')||duNorm(r.space?.type)===duNorm(term(id)?.name))});
  }
  for(const key of ['wall','portable','cassette','central']){
    const id='resource-ac-'+key;
    link(1,key,id,{rows:devices.filter(r=>r.termId===id)});
  }
  for(const [key,name,type,description,links] of [
    ['properties','Indywidualna regulacja','Tak / Nie','Czy użytkownik może samodzielnie zmienić ustawienia klimatyzacji?',[]],
    ['temp','Zakres temperatur','Od – do · °C','Minimalna i maksymalna temperatura dostępna na sterowniku.',['temperature','celsius']],
    ['skill','Sposób sterowania','Pojęcie słownikowe','Dostępne sposoby sterowania klimatyzacją.',['manual-control','remote-control','automatic-control']],
    ['documentation','Instrukcja obsługi','Dokument','Dokument opisujący obsługę urządzenia udostępniony przez opiekuna zasobu.',[]]
  ])entries.push({group:2,key,name,type,description,links,id:entries.length});
  link(3,'wrench','cap-skill-ac-installation');
  link(3,'settings','cap-skill-ac-servicing');
  link(4,'properties','cap-skill-ac-operation');
  link(4,'wrench','resource-ac-installation');
  link(4,'settings','resource-ac-maintenance');
  const labels=['Gdzie może występować?','Co może zapewniać klimatyzację?','Właściwości udogodnienia','Powiązane kompetencje','Obsługa i usługi'];
  const tabs=['Przegląd','Właściwości','Powiązania',`Zasoby (${cooled.length+devices.length})`,`Potrzeby (${needs.length})`];
  host.innerHTML=breadcrumb+`<div class="du-room du-climate">
    <header><span>${icon('snow')}</span><div><h1>${h(item.name)} <small>Udogodnienie</small></h1><p>${h(item.definition)}</p></div>
    <button class="ch-btn-secondary" data-edit aria-label="Edytuj pojęcie" title="Edytuj pojęcie">${icon('settings')}</button>
    <button class="ch-btn-secondary" data-follow></button></header>
    <nav>${tabs.map((name,i)=>`<button data-tab="${i}">${name}</button>`).join('')}</nav>
    <div class="du-room-grid"><section></section><aside aria-live="polite"></aside></div></div>`;
  const root=host.querySelector('.du-climate'),main=root.querySelector('.du-room-grid>section'),side=root.querySelector('aside');
  const follow=root.querySelector('[data-follow]'),storage='collabohub.follow.'+(activeDemoAccountId||MY_NAME)+'.'+item.id;
  let following=false,tab=0,selected=null,query='',subset=null;
  try{following=localStorage.getItem(storage)==='1';}catch{}
  function updateFollow(){
    follow.setAttribute('aria-pressed',String(following));
    follow.innerHTML=icon('bell')+(following?'Obserwujesz':'Obserwuj');
  }
  follow.onclick=()=>{
    try{localStorage.setItem(storage,following?'0':'1');following=!following;updateFollow();}
    catch{toast('Nie udało się zapisać ustawienia obserwacji.','warn');}
  };
  updateFollow();
  function tiles(rows,limit=rows.length){
    return rows.slice(0,limit).map(r=>{
      const info=[r.location?.split(' — ')[0],r.space?.seats?r.space.seats+' '+polishCountWord(r.space.seats,'osoba','osoby','osób'):r.power||r.features?.[0]];
      if(r.need)return `<a class="ac-need" href="${a(rcNeedHash(r.idea.id,r.need.id))}">${icon('location')}<div><b>${h(r.need.name||r.displayName)}</b><p>${h(r.location)} · ${rcNeedDate(r.need)}</p></div>${icon('arrow')}</a>`;
      return `<button class="du-room-tile" data-room="${a(r.id)}"><span>${rcTilePhoto(r)}</span><div><b>${h(r.displayTitle||r.name)}</b><p>${h(info.filter(Boolean).join(' · '))}</p></div>${icon('arrow')}</button>`;
    }).join('')||'<p class="ac-empty">Brak pasujących wpisów w katalogu.</p>';
  }
  const sets=[cooled,devices,needs],titles=['Zasoby z klimatyzacją','Urządzenia do udostępnienia','Otwarte potrzeby'];
  function list(i,short=false){
    const rows=sets[i],count=rows.length;
    return `<section><h2>${titles[i]} (${count})</h2>${tiles(rows,short?(i?1:3):count)}
      ${short&&count?`<button class="ac-all" data-list="${i}">${['Zobacz wszystkie zasoby','Zobacz urządzenia','Zobacz potrzeby'][i]} (${count}) →</button>`:''}</section>`;
  }
  function preview(){
    side.scrollTop=0;
    if(!selected){
      side.innerHTML=[0,1,2].map(i=>list(i,true)).join('');
      return;
    }
    const {name,key,t,group,rows,description,links}=selected;
    const path=t?duTermPath(t).map(k=>dictionaryAreas[k]?.[0]||dictionaryChildLabel(k)).join(' · '):selected.type;
    const checks=['Moc chłodnicza i powierzchnia sali',key==='portable'?'Możliwość odprowadzenia ciepłego powietrza':'Warunki montażu i dostępne miejsce','Poziom hałasu'];
    side.innerHTML=`<section class="du-preview">
      <div class="du-preview-head"><span>${icon(key)}</span><div><h2>${h(name)}</h2><p>${h(path)}</p>
      ${t?`<button data-term="${a(t.id)}">Pełna strona pojęcia ↗</button>`:''}</div>
      <button data-clear aria-label="Zamknij podgląd">×</button></div>
      ${group===1?`<h3>Co zapewnia?</h3><button class="ac-link" data-clear>${icon('snow')} Klimatyzacja</button>
        <p>${key==='portable'?'Może zapewnić chłodzenie w sali bez stałej instalacji.':h(t.definition)}</p>
        <h3>Co sprawdzić przed wyborem?</h3>${checks.map((v,i)=>`<div class="ac-check">${icon(['snow','properties','sound'][i])}${v}</div>`).join('')}`:
        `<p>${h(description||t?.definition||'')}</p>${(links||[]).map(id=>term('concept-'+id)).filter(Boolean).map(x=>`<button class="ac-link" data-term="${a(x.id)}">${h(x.name)}</button>`).join('')}`}
      ${rows?`<h3>${group===1?'Urządzenia w katalogu':'Zasoby z klimatyzacją'} (${rows.length})</h3>${tiles(rows,2)}
        ${rows.length>2?`<button data-more>Zobacz wszystkie (${rows.length}) →</button>`:''}`:''}
      </section>`;
  }
  function relations(){
    const groups=tab===1?[2]:tab===2?[0,1,3,4]:[0,1,2,3];
    main.querySelector('.du-groups').innerHTML=groups.map(i=>{
      const matches=entries.filter(x=>x.group===i&&duNorm([x.name,x.type,labels[i],...(x.t?.synonyms||[])].join(' ')).includes(duNorm(query)));
      if(!matches.length)return '';
      return `<div class="du-group"><h2>${labels[i]}</h2><div class="du-room-features${i===2?' ac-props':''}">
      ${matches.map(x=>`<button data-entry="${x.id}" aria-pressed="${selected===x}">${icon(x.key)}<span>${h(x.name)}</span>${i===0?`<small>${x.rows.length}</small>`:x.type?`<em>${x.type}</em>`:''}</button>`).join('')}</div></div>`;
    }).join('')||'<p>Nie znaleziono powiązań.</p>';
  }
  function render(){
    root.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tab===tab)));
    side.hidden=tab>=3;
    if(tab>=3){
      main.innerHTML=subset?`<button data-tab="3">‹ Wszystkie zasoby</button><h2>${h(subset.name)}</h2>${tiles(subset.rows)}`:tab===3?list(0)+list(1):list(2);
      return;
    }
    main.innerHTML=`<label class="du-room-search">${icon('search')}<input type="search" aria-label="Szukaj w powiązaniach" placeholder="Szukaj w powiązaniach"></label><div class="du-groups"></div>`;
    main.querySelector('input').oninput=e=>{query=e.target.value;relations();};
    relations();preview();
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if('edit' in d)return startCompetencyChange(item.id);
    if(d.term)return openDictionaryEntry(d.term);
    if(d.room)return openCatalogResource(d.room);
    if('entry' in d||'clear' in d){
      const previous=main.querySelector('[data-entry][aria-pressed=true]');
      previous?.setAttribute('aria-pressed','false');
      selected=entries[d.entry]||null;
      if(selected)button.setAttribute('aria-pressed','true');
      else previous?.focus({preventScroll:true});
      preview();
      if(selected&&window.matchMedia('(max-width:900px)').matches)side.scrollIntoView({block:'start'});
    }else if('tab' in d||'list' in d||'more' in d){
      subset='more' in d?selected:null;
      tab='tab' in d?+d.tab:d.list==='2'?4:3;
      selected=null;query='';render();
      const target=d.list==='1'?main.querySelector('section:nth-child(2)'):root.querySelector('nav');
      target?.scrollIntoView({block:'nearest'});
    }
  });
  render();
}
