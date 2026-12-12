const rcFilters={type:'',query:'',sort:'recent',view:'grid',fields:{},parameters:{}};
const rcSources={organization:'Organizacja',community:'Społeczność'};
const rcTerms={free:'Bezpłatnie',cost:'Po kosztach',paid:'Odpłatnie'};
const rcSteps=['Wpis słownikowy','Szczegóły','Dostępność i warunki','Podsumowanie'];
const rcTypes={...DU_RESOURCE_TYPES};
const rcTypeIcons={item:'media',space:'space',service:'service',digital:'media',documentation:'box',consumable:'garden'};
function rcType(row,term){
  const key=term?.resourceType||row.resourceType||row.typeKey;
  return row.sourceDocument?'documentation':rcTypes[key]?key:({garden:'item',media:'item',documents:'documentation'})[key]||'item';
}
function rcDocument(row){
  const ref=row.sourceDocument;
  const idea=ref&&ideas.find(item=>String(item.id)===String(ref.ideaId));
  const doc=idea?.docs?.find(item=>item.did===ref.docId);
  return doc&&(!isPrivateIdeaDraft(idea)||canOpenPrivateIdeaDraft(idea))&&isActiveProjectMember(idea)?{idea,doc}:null;
}
function rcRows(){
  const terms=new Map(dictionaryEntries().map(term=>[term.id,term]));
  const uploaded=typeof resourceLibraryDocuments==='undefined'?[]:resourceLibraryDocuments.map(file=>({
    id:'library:'+file.id,name:file.name,resourceType:'documentation',owner:file.by,createdAt:file.createdAt,status:'available',statusLabel:'Dostępny'
  }));
  return [...catalogResources,...uploaded].filter(row=>!row.sourceDocument||rcDocument(row)).map(row=>{
    const term=terms.get(row.termId),source=rcDocument(row),type=rcType(row,term);
    return {...row,term,resourceType:type,displayName:source?.doc.title||[term?.name||row.name,row.brand,row.model].filter(Boolean).join(' '),
      category:term?.resourceCategory||row.category||rcTypes[type],caretaker:row.caretaker||row.owner,
      source:row.source||'organization',sharing:row.sharing||'free',locationKey:row.locationTermId||row.location||''};
  });
}
function rcAvailable(row,from,to,requested=1){
  if(!from||!to||from>=to||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||row.status==='unavailable')return false;
  const schedule=row.schedule||{mode:'always'};
  if(schedule.mode==='period'&&(from<schedule.from||to>schedule.to))return false;
  if(schedule.mode==='weekly'){
    const start=new Date(from),end=new Date(to);
    if(from.slice(0,10)!==to.slice(0,10)||!schedule.days?.includes(start.getDay())||from.slice(11,16)<schedule.start||to.slice(11,16)>schedule.end||!Number.isFinite(end.getTime()))return false;
  }
  const reservations=[...(catalogResourceBookingsByIdSafe(row.id)),...ideas.flatMap(idea=>(idea.resourceReservations||[]).filter(r=>r.catalogId===row.id&&r.status!=='cancelled'))];
  const overlaps=reservations.filter(r=>!['cancelled','inquiry'].includes(r.status)&&Date.parse(r.from)<Date.parse(to)&&Date.parse(from)<Date.parse(r.to));
  const used=overlaps.reduce((sum,r)=>sum+(Number(r.quantity)||1),0);
  return used+requested<=Math.max(1,Number(row.capacity)||1);
}
function catalogResourceBookingsByIdSafe(id){
  const row=catalogResources.find(item=>item.id===id);
  return row?.reservations||[];
}
function rcMatch(row,skipType=false){
  const {type,query,fields,parameters}=rcFilters;
  if(!skipType&&type&&row.resourceType!==type)return false;
  if(query&&!duNorm([row.displayName,row.description,row.location,row.caretaker,row.term?.definition,...(row.term?.synonyms||[])].join(' ')).includes(duNorm(query)))return false;
  const now=new Date(),local=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const nextMinute=new Date(Date.parse(local+'Z')+60000).toISOString().slice(0,16);
  if(fields.now&&(row.status!=='available'||!rcAvailable(row,local,nextMinute)))return false;
  if(fields.from&&fields.to&&!rcAvailable(row,fields.from,fields.to))return false;
  for(const key of ['locationKey','category','caretaker','source','sharing'])if(fields[key]&&row[key]!==fields[key]){
    if(key!=='locationKey'||duRecord(row.locationTermId)?.regionId!==fields[key])return false;
  }
  for(const [id,value] of Object.entries(parameters)){
    if(value==='')continue;
    const actual=row.parameterValues?.[id];
    if(Array.isArray(actual)?!actual.some(option=>String(option)===value):duNorm(actual)!==duNorm(value))return false;
  }
  return true;
}
function rcField(key,value){rcFilters.fields[key]=value;renderResourceCatalog();}
function rcParam(key,value){rcFilters.parameters[key]=value;renderResourceCatalog();}
function rcSet(key,value){
  rcFilters[key]=value;
  if(key==='type')rcFilters.parameters={};
  renderResourceCatalog();
  if(key==='query'){const field=document.getElementById('rc-search');field.focus();field.setSelectionRange(value.length,value.length);}
}
function rcReset(){Object.assign(rcFilters,{type:'',query:'',fields:{},parameters:{},sort:'recent'});renderResourceCatalog();}
function rcImage(row,term){
  if(row.photo&&safeUserUrl(row.photo,'image'))return competencyFormattedIcon(row.photo,row.photoFormat);
  return term?resourceReferencePicture(term,term.name):catalogResourceIcon(rcTypeIcons[rcType(row,term)]||'box');
}
function rcChips(row,term){
  const values=(term?.parameters||[]).flatMap(parameter=>{
    const value=row.parameterValues?.[parameter.id];
    if(value===undefined||value==='')return [];
    return [parameter.name+': '+(Array.isArray(value)?value.join(', '):typeof value==='boolean'?value?'Tak':'Nie':value)+(parameter.unit?' '+parameter.unit:'')];
  });
  return [...values,...(row.features||[])].slice(0,4).map(value=>`<span>${escHtml(value)}</span>`).join('');
}
function rcCard(row,preview=false){
  const status=catalogStatusMeta(row),type=row.resourceType||rcType(row,row.term);
  const action=['documentation','digital'].includes(type)?'Otwórz':type==='service'?'Zapytaj o ofertę':type==='consumable'?'Zapytaj o ilość':row.status==='available'?'Zarezerwuj':'Sprawdź termin';
  return `<article class="rc-card"><div class="rc-thumb">${rcImage(row,row.term)}</div><div class="rc-card-copy"><div class="rc-card-heading"><h2>${preview||row.id.startsWith('library:')?escHtml(row.displayName):`<a class="rc-card-link" href="${resourceHash(row.id)}">${escHtml(row.displayName)}</a>`}</h2>${preview?'':`<small class="resource-status ${status.tone}">${escHtml(row.sharing!=='free'?rcTerms[row.sharing]||status.label:status.label)}</small>`}</div><p>${escHtml([rcTypes[type],row.location].filter(Boolean).join(' · '))}</p><div class="rc-chips">${rcChips(row,row.term)}</div>${preview?'':`<button class="rc-card-action" onclick="rcAction('${escAttr(row.id)}')">${action} ›</button>`}</div></article>`;
}
function rcAction(id){
  if(id.startsWith('library:')){
    const file=resourceLibraryDocuments.find(file=>file.id===id.slice(8));
    if(file)downloadBoardCommentAttachment({dataset:{file:file.data,name:file.name}});
    return;
  }
  const row=rcRows().find(item=>item.id===id);
  if(!row)return;
  if(row.sourceDocument){const source=rcDocument(row);if(source)openDoc(source.idea.id,source.doc.did);return;}
  openCatalogResource(id);
  if(['item','space'].includes(row.resourceType)&&row.status!=='available')setCatalogResourceTab('availability');
  else if(['item','space','service','consumable'].includes(row.resourceType))openResourceReservation(id);
}
renderResourceCatalog=function(){
  duSyncReferences();
  rcMigrateCatalogTypes();
  const host=document.getElementById('resource-catalog-page');
  const all=rcRows(),base=all.filter(row=>rcMatch(row,true)),rows=base.filter(row=>rcMatch(row));
  rows.sort((a,b)=>rcFilters.sort==='name'?a.displayName.localeCompare(b.displayName,'pl'):(Date.parse(b.updatedAt||b.createdAt)||0)-(Date.parse(a.updatedAt||a.createdAt)||0));
  const options=(key,values)=>duSelectOptions([['','Wszystkie'],...values],rcFilters.fields[key]);
  const unique=(key,label=value=>value)=>[...new Set(all.map(row=>row[key]).filter(Boolean))].sort().map(value=>[value,label(value)]);
  const filter=(label,key,values)=>`<label>${label}<select onchange="rcField('${key}',this.value)">${options(key,values)}</select></label>`;
  const parameters=new Map(all.filter(row=>row.resourceType===rcFilters.type).flatMap(row=>(row.term?.parameters||[]).map(parameter=>[parameter.id,parameter])));
  host.innerHTML=`<div class="rc-layout"><aside class="rc-sidebar"><h1>Katalog zasobów</h1><button class="inv-secondary" onclick="rcReset()">Wyczyść filtry</button><details open><summary>Dostępność</summary><label class="rc-check"><input type="checkbox" ${rcFilters.fields.now?'checked':''} onchange="rcField('now',this.checked)"> Dostępne teraz</label><label>Od<input type="datetime-local" value="${escAttr(rcFilters.fields.from||'')}" onchange="rcField('from',this.value)"></label><label>Do<input type="datetime-local" value="${escAttr(rcFilters.fields.to||'')}" onchange="rcField('to',this.value)"></label></details>
    ${filter('Lokalizacja','locationKey',unique('locationKey',value=>duRecord(value)?.name||value).concat([...new Map(all.map(row=>duRecord(duRecord(row.locationTermId)?.regionId)).filter(Boolean).map(region=>[region.id,[region.id,region.name]])).values()].filter(([id])=>!all.some(row=>row.locationKey===id))))}
    ${filter('Kategoria','category',unique('category'))}${filter('Opiekun','caretaker',unique('caretaker'))}${filter('Udostępnia','source',Object.entries(rcSources))}${filter('Warunki','sharing',Object.entries(rcTerms))}
    ${parameters.size?`<details open><summary>Parametry</summary>${[...parameters].map(([id,p])=>`<label>${escHtml(p.name)}<select onchange="rcParam('${escAttr(id)}',this.value)">${duSelectOptions([['','Dowolne'],...Array.from(new Set(all.filter(row=>row.resourceType===rcFilters.type).flatMap(row=>[row.parameterValues?.[id]].flat().filter(value=>value!==undefined)))).map(value=>[value,typeof value==='boolean'?value?'Tak':'Nie':value])],rcFilters.parameters[id])}</select></label>`).join('')}</details>`:''}</aside>
    <main class="rc-main"><header class="rc-toolbar"><input id="rc-search" type="search" aria-label="Szukaj w katalogu" placeholder="Szukaj w katalogu…" value="${escAttr(rcFilters.query)}" oninput="rcSet('query',this.value)"><select aria-label="Sortowanie" onchange="rcSet('sort',this.value)">${duSelectOptions([['recent','Ostatnia aktywność'],['name','Nazwa A–Z']],rcFilters.sort)}</select><button class="inv-primary" onclick="openCatalogResourceForm()">＋ Dodaj zasób</button></header>
    <nav class="rc-tabs" aria-label="Rodzaj zasobu">${[['','Wszystkie'],...Object.entries(rcTypes)].map(([key,label])=>`<button aria-pressed="${rcFilters.type===key}" onclick="rcSet('type','${key}')">${catalogResourceIcon(rcTypeIcons[key]||'box')}${label} <small>${base.filter(row=>!key||row.resourceType===key).length}</small></button>`).join('')}</nav>
    <div class="rc-results"><span>${rows.length} ${polishCountWord(rows.length,'wynik','wyniki','wyników')}</span><div><button aria-label="Widok kafelkowy" aria-pressed="${rcFilters.view==='grid'}" onclick="rcSet('view','grid')">▦</button><button aria-label="Widok listowy" aria-pressed="${rcFilters.view==='list'}" onclick="rcSet('view','list')">☰</button></div></div>
    <div class="rc-cards ${rcFilters.view}">${rows.map(row=>rcCard(row)).join('')||'<p>Brak zasobów pasujących do filtrów.</p>'}</div></main></div>`;
};
function rcPolicy(){
  try{return JSON.parse(localStorage.getItem('collabohub-resource-sharing-policy')||'{}')||{};}catch{return {};}
}
function rcEnabledTerms(){const policy=rcPolicy();return Object.entries(rcTerms).filter(([key])=>key==='free'||policy[key]!==false);}
function rcSetPolicy(key,enabled){
  if(!['paid','cost'].includes(key)||!platformVotingMembers().includes(MY_NAME))return;
  localStorage.setItem('collabohub-resource-sharing-policy',JSON.stringify({...rcPolicy(),[key]:enabled}));
}
const rcRulesBefore=renderPlatformRulesSettings;
renderPlatformRulesSettings=function(){
  const policy=rcPolicy();
  return rcRulesBefore()+`<section class="competency-panel"><h2>Warunki udostępniania zasobów</h2>${['paid','cost'].map(key=>`<label class="rc-check"><input type="checkbox" ${policy[key]!==false?'checked':''} onchange="rcSetPolicy('${key}',this.checked)"> ${rcTerms[key]}</label>`).join('')}</section>`;
};
function rcDraft(){
  const draft=currentCatalogResourceDraft();
  if(!draft.step)draft.step=1;
  draft.source||='organization';
  draft.sharing||='free';
  draft.scheduleMode||='always';
  draft.photoFormat||={x:0,y:0,zoom:100,background:''};
  return draft;
}
function rcStore(){
  try{localStorage.setItem(catalogResourceDraftKey(),JSON.stringify(rcDraft()));return true;}
  catch{return false;}
}
function rcDraftUpdate(field){
  const draft=rcDraft();
  if(field.name)draft[field.name]=field.type==='checkbox'?field.checked:field.value;
  const parameters=document.querySelector('#rc-wizard [data-du-parameter-mode]');
  if(parameters)draft.parameterValues=duReadParameters(parameters);
  rcStore();
  rcPreview();
}
function rcResourceTerms(){return dictionaryEntries().filter(term=>term.category==='resource'&&term.status==='active');}
function rcSelectTerm(id){
  const term=rcResourceTerms().find(item=>item.id===id);
  if(!term)return;
  const d=rcDraft();
  if(d.termId!==id){d.parameterValues={};d.sourceDocumentKey='';}
  d.termId=id;d.step=2;rcStore();renderCatalogResourceForm();
}
function rcTermSearch(value){
  const query=duNorm(value);
  document.getElementById('rc-term-results').innerHTML=rcResourceTerms().filter(term=>duNorm([term.name,term.definition,...(term.synonyms||[])].join(' ')).includes(query)).map(term=>`<button type="button" class="rc-term" onclick="rcSelectTerm('${escAttr(term.id)}')"><span class="rc-thumb">${rcImage({},term)}</span><span><b>${escHtml(term.name)}</b><small>${escHtml([rcTypes[rcType({},term)],term.definition].join(' · '))}</small></span></button>`).join('')||'<p>Brak pasujących wpisów.</p>';
}
function rcSourceDocs(){
  return ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&canManageProjectMembers(idea)).flatMap(idea=>(idea.docs||[]).map(doc=>({ideaId:idea.id,docId:doc.did,label:idea.title+' · '+doc.title})));
}
function rcDocKey(row){return row.ideaId+':'+row.docId;}
function rcName(d,term){return [term?.name,d.brand,d.model].filter(Boolean).join(' ');}
function rcPreview(){
  const host=document.getElementById('rc-preview');
  if(!host)return;
  const d=rcDraft(),term=duRecord(d.termId);
  host.innerHTML=term?rcCard({...d,term,displayName:rcName(d,term),status:'available',features:[]},true):'<p>Wybierz wpis słownikowy, aby zobaczyć podgląd.</p>';
}
function rcStep(step){
  if(step>1&&!rcResourceTerms().some(term=>term.id===rcDraft().termId))return toast('Wybierz aktywny wpis słownikowy.','warn');
  rcDraft().step=step;rcStore();renderCatalogResourceForm();
}
function rcSaveDraft(){
  toast(rcStore()?'Szkic zasobu został zapisany.':'Nie udało się zapisać szkicu.','ok');
}
async function rcPhoto(input){
  const file=input.files?.[0],draft=rcDraft();
  if(!file)return;
  if(!file.type.startsWith('image/')||file.size>2e6)return toast('Wybierz zdjęcie do 2 MB.','warn');
  try{
    const photo=await compactCompetencyIcon(await fileAsData(file));
    if(rcDraft()!==draft)return;
    draft.photo=photo;draft.photoFormat={x:0,y:0,zoom:100,background:''};rcStore();renderCatalogResourceForm();
  }catch{toast('Nie udało się wczytać zdjęcia.','warn');}
}
function rcCrop(key,value){
  rcDraft().photoFormat[key]=key==='background'?value:Number(value);rcStore();rcPreview();
}
renderCatalogResourceForm=function(){
  const d=rcDraft(),term=duRecord(d.termId),type=rcType(d,term),step=d.step;
  const input=(key,label,type='text',extra='')=>`<label>${label}<input name="${key}" type="${type}" value="${escAttr(d[key]??'')}" ${extra}></label>`;
  const select=(key,label,options)=>`<label>${label}<select name="${key}">${duSelectOptions(options,d[key])}</select></label>`;
  const area=(key,label)=>`<label>${label}<textarea name="${key}">${escHtml(d[key]||'')}</textarea></label>`;
  const people=[...new Set([MY_NAME,...members.map(person=>person.name)])].map(name=>[name,name]);
  const locations=dictionaryEntries().filter(row=>['city','region'].includes(row.category)&&row.status==='active').map(row=>[row.id,row.name+' · '+DU_CATEGORIES[row.category].label]);
  const physical=['item','space','consumable'].includes(type), usesQuantity=physical||type==='service';
  const typeSummary=term?`<div class="rc-term rc-selected"><span class="rc-thumb">${rcImage({},term)}</span><span><b>${escHtml(term.name)}</b><small>${escHtml([rcTypes[type],term.resourceCategory,term.unit||'szt.',term.reusable===true?'Wielokrotnego użytku':term.reusable===false?'Zużywalny':''].filter(Boolean).join(' / '))}</small></span><button type="button" onclick="rcStep(1)">Zmień</button></div>`:'';
  const mode=d.scheduleMode||'always';
  const sections=[
    `<label>Szukaj wpisu<input type="search" oninput="rcTermSearch(this.value)" placeholder="Nazwa, definicja lub synonim"></label><div id="rc-term-results"></div><button type="button" class="inv-secondary" onclick="openDictionaryProposal();selectDictionaryDraftCategory('resource')">Zaproponuj brakujący wpis</button>`,
    typeSummary+`<div class="rc-form-grid">${type==='item'?input('brand','Marka')+input('model','Model')+input('code','Numer inwentarzowy'):''}${type==='digital'?input('digitalUrl','Adres zasobu cyfrowego','url'):''}${usesQuantity?input('quantity','Ilość ('+escHtml(term?.unit||'szt.')+')','number','min="0.01" step="any"'):''}</div>${type==='documentation'?select('sourceDocumentKey','Dokument źródłowy',[['','Wybierz dokument'],...rcSourceDocs().map(row=>[rcDocKey(row),row.label])]):''}${area('description','Opis zasobu')}${term?.parameters?.length?duParameterFields(term,d.parameterValues||{}):''}<label>Zdjęcie<input type="file" accept="image/*" onchange="rcPhoto(this)"></label>${d.photo?`<div class="rc-form-grid">${[['zoom','Przybliżenie',25,250],['x','Przesunięcie poziome',-100,100],['y','Przesunięcie pionowe',-100,100]].map(([key,label,min,max])=>`<label>${label}<input type="range" min="${min}" max="${max}" value="${d.photoFormat?.[key]??(key==='zoom'?100:0)}" oninput="rcCrop('${key}',this.value)"></label>`).join('')}<label>Tło kadru<input type="color" value="${escAttr(d.photoFormat?.background||'#ffffff')}" oninput="rcCrop('background',this.value)"></label></div>`:''}`,
    `<div class="rc-form-grid">${select('source','Źródło',Object.entries(rcSources))}${d.source==='community'?select('owner','Właściciel',people):'<p>Właściciel: organizacja</p>'}${select('caretaker','Opiekun',people)}${select('offerer','Osoba oferująca',people)}${select('locationTermId','Miasto lub region',[['','Wybierz lokalizację'],...locations])}${input('locationDetail','Szczegóły lokalizacji')}${type==='service'?'<label class="rc-check"><input type="checkbox" name="remote" '+(d.remote?'checked':'')+'> Można zrealizować zdalnie</label>':''}${select('scheduleMode','Dostępność',[['always','Stała'],['period','Okresowa'],['weekly','Cykliczna']])}${mode==='period'?input('availableFrom','Dostępny od','datetime-local')+input('availableTo','Dostępny do','datetime-local'):''}${mode==='weekly'?`<fieldset><legend>Dni tygodnia</legend>${['Niedz.','Pon.','Wt.','Śr.','Czw.','Pt.','Sob.'].map((day,i)=>`<label class="rc-check"><input type="checkbox" data-day="${i}" ${d.days?.includes(i)?'checked':''} onchange="rcDays()"> ${day}</label>`).join('')}</fieldset>${input('weeklyStart','Od godziny','time')}${input('weeklyEnd','Do godziny','time')}`:''}${usesQuantity?input('limit','Limit na zgłoszenie','number','min="0.01" step="any"'):''}${input('leadTime','Czas realizacji')}${select('sharing','Warunki finansowe',rcEnabledTerms())}</div>${area('conditions','Warunki udostępniania')}${area('requirements','Dodatkowe wymagania')}`,
    typeSummary+`<dl class="rc-summary">${[['Nazwa',rcName(d,term)],['Numer inwentarzowy',d.code],['Opis',d.description],['Dokument',rcSourceDocs().find(row=>rcDocKey(row)===d.sourceDocumentKey)?.label],['Adres',d.digitalUrl],['Źródło',rcSources[d.source||'organization']],['Właściciel',d.source==='community'?d.owner||MY_NAME:'Organizacja'],['Opiekun',d.caretaker||MY_NAME],['Osoba oferująca',d.offerer||MY_NAME],['Lokalizacja',duRecord(d.locationTermId)?.name],['Szczegóły lokalizacji',d.locationDetail],['Zdalnie',d.remote?'Tak':''],['Ilość',usesQuantity?d.quantity:''],['Limit',d.limit],['Czas realizacji',d.leadTime],['Dostępność',mode==='always'?'Stała':mode==='period'?[d.availableFrom,d.availableTo].join(' – '):[d.days?.map(day=>['Niedz.','Pon.','Wt.','Śr.','Czw.','Pt.','Sob.'][day]).join(', '),d.weeklyStart,d.weeklyEnd].filter(Boolean).join(' · ')],['Warunki finansowe',rcTerms[d.sharing||'free']],['Warunki udostępniania',d.conditions],['Dodatkowe wymagania',d.requirements]].filter(([,value])=>value).map(([label,value])=>`<dt>${label}</dt><dd>${escHtml(value)}</dd>`).join('')}</dl>${duValuesHTML(term,d.parameterValues||{})}<div class="rc-step-links">${rcSteps.slice(0,3).map((label,index)=>`<button type="button" class="inv-secondary" onclick="rcStep(${index+1})">Edytuj · ${label}</button>`).join('')}</div>`
  ];
  document.getElementById('resource-create-page').innerHTML=`<div class="rc-layout rc-wizard" id="rc-wizard"><aside class="rc-sidebar"><a href="#resources">‹ Katalog zasobów</a><h1>Dodaj zasób</h1><nav aria-label="Etapy dodawania zasobu">${rcSteps.map((label,index)=>`<button aria-current="${step===index+1?'step':'false'}" onclick="rcStep(${index+1})"><i>${index+1}</i> ${label}</button>`).join('')}</nav></aside><form class="rc-form" onsubmit="event.preventDefault()" oninput="rcDraftUpdate(event.target)" onchange="if(['scheduleMode','source'].includes(event.target.name))renderCatalogResourceForm()"><h1>${step===2?'Szczegóły zasobu':rcSteps[step-1]}</h1>${sections[step-1]}<footer>${step>1?`<button type="button" class="inv-secondary" onclick="rcStep(${step-1})">Wstecz</button>`:''}<button type="button" class="inv-secondary" onclick="rcSaveDraft()">Zapisz szkic</button>${step===4?'<button type="button" class="inv-primary" onclick="saveCatalogResource()">Opublikuj zasób</button>':step>1?`<button type="button" class="inv-primary" onclick="rcStep(${step+1})">Dalej · ${rcSteps[step]}</button>`:''}</footer></form><aside class="rc-preview"><h2>Podgląd karty</h2><div id="rc-preview"></div></aside></div>`;
  if(step===1)rcTermSearch('');
  rcPreview();
};
function rcDays(){rcDraft().days=[...document.querySelectorAll('[data-day]:checked')].map(field=>Number(field.dataset.day));rcStore();}
saveCatalogResource=function(){
  rcMigrateCatalogTypes();
  const d=rcDraft(),term=rcResourceTerms().find(row=>row.id===d.termId);
  if(!term)return toast('Wybierz aktywny wpis słownikowy.','warn');
  const type=rcType(d,term),location=duRecord(d.locationTermId),quantity=Number(d.quantity),limit=d.limit?Number(d.limit):null;
  const sourceDoc=type==='documentation'?rcSourceDocs().find(row=>rcDocKey(row)===d.sourceDocumentKey):null;
  const schedule={mode:d.scheduleMode||'always'};
  try{
    duValidateValues(term,d.parameterValues||{});
    if(['item','space','consumable','service'].includes(type)&&(!Number.isFinite(quantity)||quantity<=0))throw Error('Podaj ilość większą od zera.');
    if(limit!==null&&(!(limit>0)||limit>quantity))throw Error('Limit zgłoszenia musi mieścić się w dostępnej ilości.');
    if(!location&&['item','space','consumable','service'].includes(type)&&!(type==='service'&&d.remote))throw Error('Wybierz miasto lub region.');
    if(type==='documentation'&&!sourceDoc)throw Error('Wybierz dokument źródłowy, który możesz udostępnić.');
    if(sourceDoc&&catalogResources.some(row=>row.sourceDocument?.ideaId===sourceDoc.ideaId&&row.sourceDocument.docId===sourceDoc.docId))throw Error('Ten dokument jest już udostępniony w katalogu.');
    if(type==='digital'&&!/^https?:\/\//i.test(d.digitalUrl||''))throw Error('Podaj adres HTTP lub HTTPS zasobu.');
    if(!rcEnabledTerms().some(([key])=>key===(d.sharing||'free')))throw Error('Wybrany warunek finansowy jest wyłączony.');
    if(schedule.mode==='period'){
      if(!d.availableFrom||!d.availableTo||d.availableFrom>=d.availableTo)throw Error('Wybierz poprawny okres dostępności.');
      Object.assign(schedule,{from:d.availableFrom,to:d.availableTo});
    }
    if(schedule.mode==='weekly'){
      if(!d.days?.length||!d.weeklyStart||!d.weeklyEnd||d.weeklyStart>=d.weeklyEnd)throw Error('Wybierz dni i poprawne godziny dostępności.');
      Object.assign(schedule,{days:d.days,start:d.weeklyStart,end:d.weeklyEnd});
    }
  }catch(error){return toast(error.message,'warn');}
  const personId=name=>members.find(person=>person.name===name)?.id??(name===MY_NAME?myProfile.id:null);
  const capacity=quantity>0?quantity:1,unit=term.unit||'szt.',id='resource-'+crypto.randomUUID();
  const row={id,termId:term.id,name:term.name,resourceType:type,type:rcTypes[type],typeKey:type,category:term.resourceCategory||rcTypes[type],categoryKey:type,unit,
    brand:type==='item'?d.brand||'':'',model:type==='item'?d.model||'':'',code:type==='item'?d.code||'':'',
    location:location?.name||(d.remote?'Zdalnie':''),locationTermId:location?.id||'',locationDetail:d.locationDetail||'',remote:type==='service'&&!!d.remote,
    source:d.source||'organization',owner:d.source==='community'?d.owner||MY_NAME:'Organizacja',caretaker:d.caretaker||MY_NAME,offerer:d.offerer||MY_NAME,addedBy:MY_NAME,
    ownerId:d.source==='community'?personId(d.owner||MY_NAME):null,caretakerId:personId(d.caretaker||MY_NAME),offererId:personId(d.offerer||MY_NAME),
    status:'available',statusLabel:'Dostępny',capacity,quantity:capacity+' / '+capacity+' '+unit,limit,leadTime:d.leadTime||'',schedule,reservations:[],
    sharing:d.sharing||'free',conditions:d.conditions||'',requirements:d.requirements||'',description:d.description||'',parameterValues:duClone(d.parameterValues||{}),
    sourceDocument:sourceDoc?{ideaId:sourceDoc.ideaId,docId:sourceDoc.docId}:null,digitalUrl:type==='digital'?d.digitalUrl:'',
    photo:d.photo||'',photoFormat:d.photoFormat,features:[],tags:[],condition:d.condition||'',review:'—',power:'—',accessories:'—',updated:TODAY,createdAt:new Date().toISOString(),nextBooking:'Brak rezerwacji'};
  catalogResources.unshift(row);
  if(!persistNow()){catalogResources.splice(catalogResources.indexOf(row),1);return;}
  localStorage.removeItem(catalogResourceDraftKey());catalogResourceDraft=null;
  openCatalogResource(id);toast('Zasób opublikowany.','ok');
};
function rcMigrateCatalogTypes(){
  for(const file of resourceLibraryDocuments)if(!file.id)file.id=crypto.randomUUID();
  const terms=new Map(dictionaryEntries().map(term=>[term.id,term]));
  for(const row of catalogResources){
    row.resourceType=rcType(row,terms.get(row.termId));
  }
}
const rcOpenDetailsBefore=openCatalogResource;
openCatalogResource=function(id,...args){
  const row=catalogResources.find(item=>item.id===id);
  if(row?.sourceDocument&&!rcDocument(row)){toast('Dokument nie jest dostępny dla tego konta.','warn');return go('resources');}
  return rcOpenDetailsBefore(id,...args);
};
const rcDetailsBefore=renderCatalogResourceDetail;
renderCatalogResourceDetail=function(){
  const row=catalogResources.find(item=>item.id===catalogResourceDetailId);
  if(row?.sourceDocument&&!rcDocument(row))return go('resources');
  rcDetailsBefore();
  if(!row)return;
  const content=document.querySelector('#resource-page .resource-detail-content');
  if(row.sourceDocument)content?.insertAdjacentHTML('afterbegin',`<button class="inv-primary" onclick="rcAction('${escAttr(row.id)}')">Otwórz dokument źródłowy</button>`);
  if(row.digitalUrl&&/^https?:\/\//i.test(row.digitalUrl))content?.insertAdjacentHTML('afterbegin',`<a class="inv-primary" href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank">Otwórz zasób cyfrowy</a>`);
  if(row.schedule)content?.insertAdjacentHTML('beforeend',`<section class="competency-panel"><h2>Dostępność i warunki</h2><p>${escHtml(rcTerms[row.sharing]||'')} · ${escHtml(row.conditions||'')}</p><p>${escHtml(row.requirements||'')}</p><p>Opiekun: ${escHtml(row.caretaker||row.owner)} · Oferuje: ${escHtml(row.offerer||row.owner)}</p><p>${escHtml(row.leadTime||'')}</p></section>`);
};
openResourceReservation=function(id){
  const row=rcRows().find(item=>item.id===id);
  if(!row)return;
  const inquiry=['service','consumable'].includes(row.resourceType);
  if(['documentation','digital'].includes(row.resourceType))return rcAction(id);
  appModal(`<h3>${inquiry?'Zapytaj o zasób':'Zarezerwuj zasób'} · ${escHtml(row.displayName)}</h3><div class="rc-request"><label>Od<input type="datetime-local" id="resource-booking-from"></label><label>Do<input type="datetime-local" id="resource-booking-to"></label><label>Ilość<input type="number" step="any" min=".01" id="rc-booking-quantity" value="1"></label><label>Cel<textarea id="resource-booking-purpose"></textarea></label><button class="inv-primary" onclick="confirmResourceReservation('${escAttr(id)}')">${inquiry?'Zapisz zapytanie':'Zarezerwuj'}</button></div>`);
};
confirmResourceReservation=function(id){
  const row=catalogResources.find(item=>item.id===id);
  if(!row)return;
  const val=key=>document.getElementById(key)?.value||'';
  const from=val('resource-booking-from'),to=val('resource-booking-to'),purpose=val('resource-booking-purpose').trim(),quantity=Number(val('rc-booking-quantity'))||1;
  const inquiry=['service','consumable'].includes(rcType(row,duRecord(row.termId)));
  if(!rcEnabledTerms().some(([key])=>key===(row.sharing||'free')))return toast('Warunki tej oferty są obecnie wyłączone.','warn');
  if(!purpose||quantity<=0||row.limit&&quantity>row.limit||!rcAvailable(row,from,to,quantity))return toast('Sprawdź termin, dostępną ilość i cel zgłoszenia.','warn');
  const reservations=row.reservations||(row.reservations=[]);
  reservations.push({id:crypto.randomUUID(),from,to,quantity,purpose,by:MY_NAME,status:inquiry?'inquiry':'confirmed',createdAt:new Date().toISOString()});
  if(!persistNow()){reservations.pop();return;}
  closeAppModal();renderCatalogResourceDetail();toast(inquiry?'Zapisano zapytanie.':'Zapisano rezerwację.','ok');
};


const rcGalleryBefore=catalogResourceGallery;
catalogResourceGallery=function(row){
  return row.photoFormat&&row.photo?`<div class="rc-thumb rc-detail-photo">${rcImage(row,duRecord(row.termId))}</div>`:rcGalleryBefore(row);
};
const rcAvailabilityBefore=catalogAvailabilityView;
catalogAvailabilityView=function(row){
  if(!row.schedule&&!row.reservations?.length)return rcAvailabilityBefore(row);
  const schedule=row.schedule||{mode:'always'};
  const description=schedule.mode==='period'?[schedule.from,schedule.to].join(' – '):schedule.mode==='weekly'
    ?schedule.days.map(day=>['Niedz.','Pon.','Wt.','Śr.','Czw.','Pt.','Sob.'][day]).join(', ')+' · '+schedule.start+' – '+schedule.end:'Stała dostępność';
  return `<section class="resource-detail-card"><h2>Dostępność</h2><p>${escHtml(description)}</p><ul>${(row.reservations||[]).map(reservation=>`<li>${escHtml(reservation.from)} – ${escHtml(reservation.to)} · ${escHtml(reservation.quantity)} · ${['inquiry','pending'].includes(reservation.status)?'Zapytanie':'Rezerwacja'}</li>`).join('')}</ul><button class="inv-primary" onclick="openResourceReservation('${escAttr(row.id)}')">Sprawdź termin lub zgłoś potrzebę</button></section>`;
};
const rcProjectBookingBefore=saveResourceWorkspaceBooking;
saveResourceWorkspaceBooking=function(ideaId,catalogId){
  const row=catalogResources.find(item=>item.id===catalogId);
  const from=document.getElementById('irw-booking-from')?.value,to=document.getElementById('irw-booking-to')?.value;
  if(row?.schedule&&from&&to&&!rcAvailable(row,from+'T00:00',to+'T00:00'))return toast('Termin wykracza poza dostępność zasobu. Otwórz szczegóły w katalogu, aby wybrać godzinę.','warn');
  return rcProjectBookingBefore(ideaId,catalogId);
};
const rcHistoryBefore=catalogHistoryView;
catalogHistoryView=function(row){
  return rcHistoryBefore(row)+(row.reservations?.length?`<section class="resource-detail-card"><h2>Zgłoszenia i rezerwacje</h2><ul>${row.reservations.map(item=>`<li>${escHtml(item.from)} · ${['inquiry','pending'].includes(item.status)?'Zapytanie':'Rezerwacja'} · ${escHtml(item.quantity)}</li>`).join('')}</ul></section>`:'');
};
rcMigrateCatalogTypes();
if(document.getElementById('s-resources')?.classList.contains('on'))renderResourceCatalog();
if(document.getElementById('s-resource-new')?.classList.contains('on'))renderCatalogResourceForm();
