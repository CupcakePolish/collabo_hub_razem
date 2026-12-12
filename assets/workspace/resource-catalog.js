const rcFilters={type:'',query:'',sort:'recent',fields:{},parameters:{}};
const rcSources={organization:'Organizacja',community:'Społeczność'};
const rcTerms={free:'Bezpłatnie',cost:'Po kosztach',paid:'Odpłatnie'};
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
  return [...catalogResources,...uploaded].filter(row=>rcVisible(row)&&(!row.sourceDocument||rcDocument(row))).map(row=>{
    const term=terms.get(row.termId),source=rcDocument(row),type=rcType(row,term);
    return {...row,term,resourceType:type,displayName:source?.doc.title||[term?.name||row.name,row.brand,row.model].filter(Boolean).join(' '),
      category:term?.resourceCategory||row.category||rcTypes[type],caretaker:row.caretaker||row.owner,
      source:row.source||'organization',sharing:row.sharing||'free',locationKey:row.locationTermId||row.location||''};
  });
}
function rcAvailable(row,from,to,requested=1){
  if(!from||!to||from>=to||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||row.status==='unavailable')return false;
  if(typeof rdCapacity==='function'&&rdBookable(row))return rdCapacity(row,from,to)>=requested;
  const schedule=row.schedule||{mode:'always'};
  if(schedule.mode==='period'&&(from<schedule.from||to>schedule.to))return false;
  if(schedule.mode==='weekly'){
    const start=new Date(from),end=new Date(to);
    if(from.slice(0,10)!==to.slice(0,10)||!schedule.days?.includes(start.getDay())||from.slice(11,16)<schedule.start||to.slice(11,16)>schedule.end||!Number.isFinite(end.getTime()))return false;
  }
  const reservations=[...(catalogResourceBookingsByIdSafe(row.id)),...ideas.flatMap(idea=>(idea.resourceReservations||[]).filter(r=>r.catalogId===row.id&&r.status!=='cancelled'))];
  const overlaps=reservations.filter(r=>!['cancelled','inquiry'].includes(r.status)&&rcOverlaps(r,from,to));
  const used=overlaps.reduce((sum,r)=>sum+(Number(r.quantity)||1),0);
  return used+requested<=Math.max(1,Number(row.capacity)||1);
}
function rcOverlaps(reservation,from,to){
  const start=Date.parse(reservation.from),end=Date.parse(reservation.to),left=Date.parse(from),right=Date.parse(to);
  if(![start,end,left,right].every(Number.isFinite))return false;
  if(!reservation.repeatUntil)return start<right&&left<end;
  const week=7*86400000;
  const occurrence=Math.max(0,Math.floor((left-end)/week)+1);
  const day=new Date(start+occurrence*week).toISOString().slice(0,10);
  return day<=reservation.repeatUntil&&start+occurrence*week<right&&left<end+occurrence*week;
}
function catalogResourceBookingsByIdSafe(id){
  const row=catalogResources.find(item=>item.id===id);
  return row?.reservations||[];
}
function rcMatch(row,skipType=false,filters=rcFilters){
  const {type,query,fields,parameters}=filters;
  if(!skipType&&type&&row.resourceType!==type)return false;
  if(query&&!duNorm([row.displayName,row.description,row.location,row.caretaker,row.term?.definition,...(row.term?.synonyms||[])].join(' ')).includes(duNorm(query)))return false;
  const now=new Date(),local=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const nextMinute=new Date(Date.parse(local+'Z')+60000).toISOString().slice(0,16);
  if(fields.now&&(row.status!=='available'||!rcAvailable(row,local,nextMinute)))return false;
  if(fields.from&&fields.to&&!rcAvailable(row,fields.from,fields.to))return false;
  if(fields.sources?.length&&!fields.sources.includes(row.source))return false;
  if(fields.categories?.length&&!fields.categories.includes(row.category))return false;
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
function rcReset(){rcFilterMonth='';Object.assign(rcFilters,{type:'',query:'',fields:{},parameters:{},sort:rcMode==='needed'?'deadline':'recent'});renderResourceCatalog();}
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
  const need=!!row.need,library=String(row.id||'').startsWith('library:');
  const title=escHtml(row.displayName);
  const primary=preview?title:need?`<a class="rc-card-link" href="${rcNeedHash(row.idea.id,row.need.id)}">${title}</a>`:library?`<button class="rc-card-link" onclick="rcAction('${escAttr(row.id)}')">${title}</button>`:`<a class="rc-card-link" href="${resourceHash(row.id)}" onclick="rcRememberScroll()">${title}</a>`;
  const person=rcProvider(row);
  return `<article class="rc-card"><div class="rc-thumb">${rcImage(row,row.term)}</div><div class="rc-card-copy"><div class="rc-card-heading"><h2>${primary}</h2>${need?`<small>${rcOfferCount(row.offers)}</small>`:''}</div>
    ${need?`<p>${IC.cal} ${rcNeedDate(row.need)}${row.location?' · '+escHtml(row.location):''}</p><p>${row.remaining} ${escHtml(row.need.unit||row.term?.unit||'szt.')}${row.need.requirements?' · '+escHtml(row.need.requirements):''}</p>${rcPublished(row.need)}`:
    `<p>${escHtml([row.location,row.remote?'Zdalnie':'',rcTypes[row.resourceType||rcType(row,row.term)]].filter(Boolean).join(' · '))}</p><div class="rc-chips">${rcChips(row,row.term)}</div><p class="rc-availability">${escHtml(rcAvailabilityLabel(row))}</p>`}
    <footer class="rc-provider">${need?`<a href="#idea/${encodeURIComponent(row.idea.id)}">${ideaCatalogPhoto(row.idea)?`<img alt="" src="${escAttr(safeUserUrl(ideaCatalogPhoto(row.idea),'image'))}">`:catalogResourceIcon('box')}<b>${escHtml(row.idea.title)}</b></a>`:
    preview?`<b>${escHtml(person.name)}</b><span> · ${row.source==='community'?'Prywatna':'Organizacja'}</span>`:`<button onclick="rcProviderMenu(this,'${escAttr(row.id)}')">${person.kind==='person'?memberAvatarContent(person.name):catalogResourceIcon('box')}<b>${escHtml(person.name)}</b></button><span> · ${row.source==='community'?'Prywatna':'Organizacja'}</span>`}</footer></div></article>`;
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
function rcSortControl(options){
  const label=options.find(([key])=>key===rcFilters.sort)?.[1]||options[0][1];
  return `<details class="idea-filter-dropdown idea-sort-dropdown rc-sort" onfocusout="if(!this.contains(event.relatedTarget))this.open=false" onkeydown="if(event.key==='Escape'&&this.open){event.preventDefault();this.open=false;this.querySelector('summary').focus()}">
    <summary class="idea-filter-select">Sortuj: <b>${escHtml(label)}</b><span aria-hidden="true">⌄</span></summary>
    <div class="idea-filter-menu idea-sort-menu" aria-label="Opcje sortowania">${options.map(([key,name])=>`<button type="button" class="${key===rcFilters.sort?'selected':''}" aria-pressed="${key===rcFilters.sort}" onclick="rcSet('sort','${key}');document.querySelector('.rc-sort summary')?.focus()">${escHtml(name)}</button>`).join('')}</div>
  </details>`;
}
renderResourceCatalog=function(){
  duSyncReferences();
  rcMigrateCatalogTypes();
  const host=document.getElementById('resource-catalog-page');
  const wanted=rcMode==='needed',all=wanted?rcNeeds():rcRows().filter(row=>rcMode==='mine'?rcOwn(row):!row.paused);
  const base=all.filter(row=>rcBrowseMatch(row)),rows=base.filter(row=>!rcFilters.type||row.resourceType===rcFilters.type);
  const recent=row=>rcDate(row.need?.createdAt||row.need?.date||row.createdAt||row.updatedAt)?.getTime()||0;
  rows.sort((a,b)=>{
    if(rcFilters.sort==='name')return a.displayName.localeCompare(b.displayName,'pl');
    if(rcFilters.sort==='offers')return a.offers-b.offers||recent(b)-recent(a);
    if(rcFilters.sort==='match')return rcMatchScore(b)-rcMatchScore(a)||recent(b)-recent(a);
    if(rcFilters.sort==='deadline')return (rcDate(a.need?.neededFrom)?.getTime()??Infinity)-(rcDate(b.need?.neededFrom)?.getTime()??Infinity)||recent(b)-recent(a);
    return recent(b)-recent(a);
  });
  const parameters=new Map(all.filter(row=>!rcFilters.type||row.resourceType===rcFilters.type).flatMap(row=>(row.term?.parameters||[]).map(parameter=>[parameter.id,parameter])));
  rcFacetBase=all.filter(row=>!rcFilters.type||row.resourceType===rcFilters.type);
  const sort=wanted?[['deadline','Najbliższy termin'],['recent','Data dodania'],['offers','Liczba ofert'],['match','Dopasowanie']]:[['recent','Ostatnia aktywność ↓'],['name','Nazwa A–Z']];
  host.innerHTML=`<div class="rc-layout"><aside class="rc-sidebar resource-filter-sidebar"><div class="rc-side-title"><h1>Katalog zasobów</h1><button type="button" class="filter-reset-icon" aria-label="Wyczyść filtry" onclick="rcReset()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6.5 7.3V18l-3 1.6v-7.3L4 5Z"/></svg><span class="filter-reset-tooltip" role="tooltip">Wyczyść filtry</span></button></div>${rcSidebar(all,wanted,parameters)}</aside>
  <main class="rc-main"><header class="rc-toolbar"><div class="rc-mode" role="group" aria-label="Widok katalogu"><button aria-pressed="${rcMode==='shared'}" onclick="rcSetMode('shared')">${catalogResourceIcon('box')} Udostępniane</button><button aria-pressed="${wanted}" onclick="rcSetMode('needed')">${catalogResourceIcon('search')} Poszukiwane</button><button aria-pressed="${rcMode==='mine'}" onclick="rcSetMode('mine')">Moje zasoby</button></div><input id="rc-search" type="search" aria-label="Szukaj" placeholder="${wanted?'Szukaj potrzeb…':'Szukaj w katalogu…'}" value="${escAttr(rcFilters.query)}" oninput="rcSet('query',this.value)">${wanted?'':'<button type="button" class="catalog-add-button" aria-label="Dodaj zasób" onclick="openCatalogResourceForm()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>'}${rcSortControl(sort)}</header>
  <nav class="rc-tabs" aria-label="Rodzaj zasobu">${[['','Wszystkie'],...Object.entries(rcTypes)].map(([key,label])=>`<button aria-pressed="${rcFilters.type===key}" onclick="rcSet('type','${key}')">${catalogResourceIcon(rcTypeIcons[key]||'box')}${label} <small>${base.filter(row=>!key||row.resourceType===key).length}</small></button>`).join('')}</nav>
  <div class="rc-cards">${rows.map(row=>rcCard(row)).join('')||'<p>Brak wyników pasujących do filtrów.</p>'}</div></main></div>`;
  if(rcRestore){rcRestore=false;requestAnimationFrame(()=>{if(document.querySelector('#s-resources.on .rc-cards'))window.scrollTo(0,rcScroll);});}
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
  d.termId=id;rcStore();renderCatalogResourceForm();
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
  const row={...d,term,displayName:rcName(d,term),status:'available',features:[],location:duRecord(d.locationTermId)?.name};
  host.innerHTML=term?(rcPreviewMode==='details'?rcDetailsBlock(row):rcCard(row,true)):'<p>Wybierz wpis słownikowy, aby zobaczyć podgląd.</p>';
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
  const d=rcDraft(),term=duRecord(d.termId),type=rcType(d,term);
  const input=(key,label,type='text',extra='')=>`<label>${label}<input name="${key}" type="${type}" value="${escAttr(d[key]??'')}" ${extra}></label>`;
  const select=(key,label,options)=>`<label>${label}<select name="${key}">${duSelectOptions(options,d[key])}</select></label>`;
  const area=(key,label)=>`<label>${label}<textarea name="${key}">${escHtml(d[key]||'')}</textarea></label>`;
  const people=[...new Set([MY_NAME,...members.map(person=>person.name)])].map(name=>[name,name]);
  const locations=dictionaryEntries().filter(row=>['city','region'].includes(row.category)&&row.status==='active').map(row=>[row.id,row.name+' · '+DU_CATEGORIES[row.category].label]);
  const physical=['item','space','consumable'].includes(type), usesQuantity=physical||type==='service';
  const typeSummary=term?`<div class="rc-term rc-selected"><span class="rc-thumb">${rcImage({},term)}</span><span><b>${escHtml(term.name)}</b><small>${escHtml([rcTypes[type],term.resourceCategory,term.unit||'szt.',term.reusable===true?'Wielokrotnego użytku':term.reusable===false?'Zużywalny':''].filter(Boolean).join(' / '))}</small></span><button type="button" onclick="document.getElementById('rc-term-search').focus()">Zmień</button></div>`:'';
  const mode=d.scheduleMode||'always';
  const sections=[
    `<label>Szukaj wpisu<input id="rc-term-search" type="search" oninput="rcTermSearch(this.value)" placeholder="Nazwa, definicja lub synonim"></label><div id="rc-term-results"></div><button type="button" class="inv-secondary" onclick="openDictionaryProposal();selectDictionaryDraftCategory('resource')">Zaproponuj brakujący wpis</button>`,
    typeSummary+`<div class="rc-form-grid">${type==='item'?input('brand','Marka')+input('model','Model')+input('code','Numer inwentarzowy'):''}${type==='digital'?input('digitalUrl','Adres zasobu cyfrowego','url'):''}${usesQuantity?input('quantity','Ilość ('+escHtml(term?.unit||'szt.')+')','number','min="0.01" step="any"'):''}</div>${type==='documentation'?select('sourceDocumentKey','Dokument źródłowy',[['','Wybierz dokument'],...rcSourceDocs().map(row=>[rcDocKey(row),row.label])]):''}${area('description','Opis zasobu')}${term?.parameters?.length?duParameterFields(term,d.parameterValues||{}):''}<label>Zdjęcie<input type="file" accept="image/*" onchange="rcPhoto(this)"></label>${d.photo?`<div class="rc-form-grid">${[['zoom','Przybliżenie',25,250],['x','Przesunięcie poziome',-100,100],['y','Przesunięcie pionowe',-100,100]].map(([key,label,min,max])=>`<label>${label}<input type="range" min="${min}" max="${max}" value="${d.photoFormat?.[key]??(key==='zoom'?100:0)}" oninput="rcCrop('${key}',this.value)"></label>`).join('')}<label>Tło kadru<input type="color" value="${escAttr(d.photoFormat?.background||'#ffffff')}" oninput="rcCrop('background',this.value)"></label></div>`:''}`,
    `<div class="rc-form-grid">${select('source','Źródło',Object.entries(rcSources))}${d.source==='community'?select('owner','Właściciel',people):'<p>Właściciel: organizacja</p>'}${select('caretaker','Opiekun',people)}${select('offerer','Osoba oferująca',people)}${select('locationTermId','Miasto lub region',[['','Wybierz lokalizację'],...locations])}${input('locationDetail','Szczegóły lokalizacji')}${type==='service'?'<label class="rc-check"><input type="checkbox" name="remote" '+(d.remote?'checked':'')+'> Można zrealizować zdalnie</label>':''}${select('scheduleMode','Dostępność',[['always','Stała'],['period','Okresowa'],['weekly','Cykliczna']])}${mode==='period'?input('availableFrom','Dostępny od','datetime-local')+input('availableTo','Dostępny do','datetime-local'):''}${mode==='weekly'?`<fieldset><legend>Dni tygodnia</legend>${['Niedz.','Pon.','Wt.','Śr.','Czw.','Pt.','Sob.'].map((day,i)=>`<label class="rc-check"><input type="checkbox" data-day="${i}" ${d.days?.includes(i)?'checked':''} onchange="rcDays()"> ${day}</label>`).join('')}</fieldset>${input('weeklyStart','Od godziny','time')}${input('weeklyEnd','Do godziny','time')}`:''}${usesQuantity?input('limit','Limit na zgłoszenie','number','min="0.01" step="any"'):''}${input('leadTime','Czas realizacji')}${select('sharing','Warunki finansowe',rcEnabledTerms())}</div>${area('conditions','Warunki udostępniania')}${area('requirements','Dodatkowe wymagania')}`,

  ];
  document.getElementById('resource-create-page').innerHTML=`<div class="rc-layout rc-single-form" id="rc-wizard"><form class="rc-form" onsubmit="event.preventDefault();saveCatalogResource()" oninput="rcDraftUpdate(event.target)" onchange="if(['scheduleMode','source','providerKey','visibility'].includes(event.target.name))renderCatalogResourceForm()"><a href="#resources">‹ Katalog zasobów</a><h1>Dodaj zasób</h1>${rcSharingFields(d)}${sections[0]}${term?`<h2>Szczegóły</h2>${sections[1]}<h2>Dostępność i warunki</h2>${sections[2]}`:''}<footer><button type="button" class="inv-secondary" onclick="rcSaveDraft()">Zapisz szkic</button><button type="submit" class="inv-primary">Opublikuj zasób</button></footer></form><aside class="rc-preview"><h2>Podgląd</h2><div class="rc-mode"><button onclick="rcPreviewMode='card';rcPreview()">Kafelek</button><button onclick="rcPreviewMode='details';rcPreview()">Szczegóły</button></div><div id="rc-preview"></div></aside></div>`;
  rcTermSearch('');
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
  Object.assign(row,{providerKey:d.providerKey||'person:'+MY_NAME,visibility:d.visibility||'organization',audience:rcAudience(d),source:d.source||'organization'});
  if(!rcProviderChoices().some(([key])=>key===row.providerKey))return toast('Nie masz uprawnień do udostępnienia w tym imieniu.','warn');
  if(row.visibility!=='organization'&&!row.audience.length)return toast('Wybierz zespoły lub okręgi, które zobaczą zasób.','warn');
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
  if(row&&(!rcVisible(row)||row.paused&&!rcOwn(row)||row.sourceDocument&&!rcDocument(row))){toast('Dokument nie jest dostępny dla tego konta.','warn');return go('resources');}
  return rcOpenDetailsBefore(id,...args);
};
const rcDetailsBefore=renderCatalogResourceDetail;
renderCatalogResourceDetail=function(){
  const row=catalogResources.find(item=>item.id===catalogResourceDetailId);
  if(row&&(!rcVisible(row)||row.paused&&!rcOwn(row)||row.sourceDocument&&!rcDocument(row)))return go('resources');
  rcDetailsBefore();
  if(!row)return;
  const content=document.querySelector('#resource-page .resource-detail-content');
  const view=rcRows().find(item=>item.id===row.id);
  if(view&&catalogResourceDetailTab==='overview')content?.insertAdjacentHTML('afterbegin',rcDetailsBlock(view));
  if(rcOwn(row))content?.insertAdjacentHTML('afterbegin',`<button class="inv-secondary" onclick="rcToggleSharing('${escAttr(row.id)}');renderCatalogResourceDetail()">${row.paused?'Wznów':'Wstrzymaj'} udostępnianie</button>`);
  if(row.sourceDocument)content?.insertAdjacentHTML('afterbegin',`<button class="inv-primary" onclick="rcAction('${escAttr(row.id)}')">Otwórz dokument źródłowy</button>`);
  if(row.digitalUrl&&/^https?:\/\//i.test(row.digitalUrl))content?.insertAdjacentHTML('afterbegin',`<a class="inv-primary" href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank">Otwórz zasób cyfrowy</a>`);
  if(row.schedule)content?.insertAdjacentHTML('beforeend',`<section class="competency-panel"><h2>Dostępność i warunki</h2><p>${escHtml(rcTerms[row.sharing]||'')} · ${escHtml(row.conditions||'')}</p><p>${escHtml(row.requirements||'')}</p><p>Opiekun: ${escHtml(row.caretaker||row.owner)} · Oferuje: ${escHtml(row.offerer||row.owner)}</p><p>${escHtml(row.leadTime||'')}</p></section>`);
};
openResourceReservation=function(id){
  const row=rcRows().find(item=>item.id===id);
  if(!row)return;
  const inquiry=['service','consumable'].includes(row.resourceType);
  if(['documentation','digital'].includes(row.resourceType))return rcAction(id);
  appModal(`<h3>${inquiry?'Zapytaj o zasób':'Zarezerwuj zasób'} · ${escHtml(row.displayName)}</h3><div class="rc-request"><label>Od<input type="datetime-local" id="resource-booking-from"></label><label>Do<input type="datetime-local" id="resource-booking-to"></label><label>Ilość<input type="number" step="any" min=".01" id="rc-booking-quantity" value="1"></label><label>Cel<textarea id="resource-booking-purpose"></textarea></label>${inquiry?'':'<label>Powtarzaj co tydzień do (opcjonalnie)<input type="date" id="rc-booking-repeat"></label>'}<button class="inv-primary" onclick="confirmResourceReservation('${escAttr(id)}')">${inquiry?'Zapisz zapytanie':'Zarezerwuj'}</button></div>`);
};
confirmResourceReservation=function(id){
  const row=catalogResources.find(item=>item.id===id);
  if(!row||row.paused||!rcVisible(row))return;
  const val=key=>document.getElementById(key)?.value||'';
  const from=val('resource-booking-from'),to=val('resource-booking-to'),purpose=val('resource-booking-purpose').trim(),quantity=Number(val('rc-booking-quantity'))||1;
  const inquiry=['service','consumable'].includes(rcType(row,duRecord(row.termId)));
  if(!rcEnabledTerms().some(([key])=>key===(row.sharing||'free')))return toast('Warunki tej oferty są obecnie wyłączone.','warn');
  if(!purpose||quantity<=0||row.limit&&quantity>row.limit||!rcAvailable(row,from,to,quantity))return toast('Sprawdź termin, dostępną ilość i cel zgłoszenia.','warn');
  const repeatUntil=inquiry?'':val('rc-booking-repeat');
  if(repeatUntil){
    const first=Date.parse(from),end=Date.parse(to),week=7*86400000,last=Date.parse(repeatUntil+'T23:59');
    if(last<first||last-first>366*86400000||end-first>=week)return toast('Wybierz prawidłowy okres powtarzania, maksymalnie rok.','warn');
    for(let offset=week;first+offset<=last;offset+=week){
      const local=value=>{const date=new Date(value);return new Date(value-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
      if(!rcAvailable(row,local(first+offset),local(end+offset),quantity))return toast('Co najmniej jeden termin cyklu jest niedostępny.','warn');
    }
  }
  const reservations=row.reservations||(row.reservations=[]);
  reservations.push({id:crypto.randomUUID(),from,to,repeatUntil,quantity,purpose,by:MY_NAME,status:inquiry?'inquiry':'confirmed',createdAt:new Date().toISOString()});
  if(!persistNow()){reservations.pop();return;}
  closeAppModal();renderCatalogResourceDetail();toast(inquiry?'Zapisano zapytanie.':'Zapisano rezerwację.','ok');
};


const rcGalleryBefore=catalogResourceGallery;
catalogResourceGallery=function(row){
  return row.photoFormat&&row.photo?`<div class="rc-thumb rc-detail-photo">${rcImage(row,duRecord(row.termId))}</div>`:rcGalleryBefore(row);
};
catalogAvailabilityView=function(row){
  if(['documentation','digital'].includes(rcType(row,duRecord(row.termId))))return '<p>Ten zasób nie wymaga rezerwacji.</p>';
  const schedule=row.schedule||{mode:'always'};
  const description=schedule.mode==='period'?[schedule.from,schedule.to].join(' – '):schedule.mode==='weekly'
    ?schedule.days.map(day=>['Niedz.','Pon.','Wt.','Śr.','Czw.','Pt.','Sob.'][day]).join(', ')+' · '+schedule.start+' – '+schedule.end:'Stała dostępność';
  return `<section class="resource-detail-card"><h2>Dostępność</h2><p>${escHtml(description)}</p>${rcCalendar(row)}<ul>${(row.reservations||[]).map(reservation=>`<li>${escHtml(reservation.from)} – ${escHtml(reservation.to)} · ${escHtml(reservation.quantity)} · ${['inquiry','pending'].includes(reservation.status)?'Zapytanie':'Rezerwacja'}</li>`).join('')}</ul><button class="inv-primary" onclick="openResourceReservation('${escAttr(row.id)}')">Sprawdź termin lub zgłoś potrzebę</button></section>`;
};
const rcProjectBookingBefore=saveResourceWorkspaceBooking;
saveResourceWorkspaceBooking=function(ideaId,catalogId){
  const row=catalogResources.find(item=>item.id===catalogId);
  const from=document.getElementById('irw-booking-from')?.value,to=document.getElementById('irw-booking-to')?.value;
  if(row?.paused)return toast('Udostępnianie tego zasobu jest wstrzymane.','warn');
  if(row?.schedule&&from&&to&&!rcAvailable(row,from+'T00:00',to+'T00:00'))return toast('Termin wykracza poza dostępność zasobu. Otwórz szczegóły w katalogu, aby wybrać godzinę.','warn');
  return rcProjectBookingBefore(ideaId,catalogId);
};
const rcHistoryBefore=catalogHistoryView;
catalogHistoryView=function(row){
  return rcHistoryBefore(row)+(row.reservations?.length?`<section class="resource-detail-card"><h2>Zgłoszenia i rezerwacje</h2><ul>${row.reservations.map(item=>`<li>${escHtml(item.from)} · ${['inquiry','pending'].includes(item.status)?'Zapytanie':'Rezerwacja'} · ${escHtml(item.quantity)}</li>`).join('')}</ul></section>`:'');
};
rcMigrateCatalogTypes();


let rcMode='shared',rcPreviewMode='card',rcScroll=0,rcRestore=false;
const rcSavedFilters={};
function rcRememberScroll(){rcScroll=window.scrollY;rcRestore=true;}
function rcSetMode(mode){
  if(mode===rcMode)return;
  rcSavedFilters[rcMode]={...rcFilters};
  rcMode=mode;rcFilterMonth='';
  Object.assign(rcFilters,rcSavedFilters[mode]||{type:'',query:'',sort:mode==='needed'?'deadline':'recent',fields:{},parameters:{}});
  renderResourceCatalog();
}
function rcDate(value){
  if(!value)return null;
  const date=new Date(value);
  return Number.isNaN(date.getTime())?(typeof parsePlDateTime==='function'?parsePlDateTime(value):null):date;
}
function rcDay(date=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function rcNeedDate(need){
  const from=rcDate(need.neededFrom),to=rcDate(need.neededTo);
  if(!from)return 'Termin do uzgodnienia';
  if(to&&rcDay(from)!==rcDay(to))return escHtml(fmtDate(need.neededFrom)+' – '+fmtDate(need.neededTo));
  const days=(Date.parse(rcDay(from))-Date.parse(rcDay()))/86400000;
  return days===0?'Potrzebne dzisiaj':days===1?'Potrzebne jutro':days>1&&days<14?`Za ${days} dni`:days>=14&&days<=28&&days%7===0?`Za ${days/7} tygodnie`:escHtml(fmtDate(need.neededFrom));
}
function rcPublished(need){
  const date=rcDate(need.createdAt||need.date);if(!date)return '';
  const days=(Date.parse(rcDay())-Date.parse(rcDay(date)))/86400000;
  const minutes=Math.floor((Date.now()-date.getTime())/60000),hours=Math.floor(minutes/60);
  const label=days===1?'wczoraj':days>1?`${days} dni temu`:minutes<1?'przed chwilą':hours?`${hours} ${polishCountWord(hours,'godzinę','godziny','godzin')} temu`:`${minutes} ${polishCountWord(minutes,'minutę','minuty','minut')} temu`;
  return `<small class="rc-published" title="${escAttr(date.toLocaleString('pl-PL',{timeZone:'Europe/Warsaw'}))}">Dodano ${label}</small>`;
}
function rcOfferCount(count){return count?count+' '+polishCountWord(count,'oferta','oferty','ofert'):'Bez ofert';}
function rcNeeds(){
  const rows=[],seen=new Set();
  for(const idea of ideas){
    if(isPrivateIdeaDraft(idea)||projectIsArchived(idea))continue;
    for(const need of idea.materialResources||[]){
      const key=idea.id+':'+need.id;
      if(seen.has(key)||['closed','cancelled','canceled','fulfilled','completed','used','ready','archived','anulowana','zamknięta','zrealizowana'].includes(need.status)||need.cancelledAt||need.closedAt||need.fulfilledAt)continue;
      const term=duRecord(need.termId)||resourceDictionaryTerm(need);
      if(!term)continue;
      const offers=(need.offers||[]).filter(offer=>!['rejected','withdrawn','cancelled'].includes(offer.state));
      const required=Number(need.quantity)||1;
      const covered=(typeof rdLinkedQuantity==='function'?rdLinkedQuantity(idea.id,need.id):0)+offers.filter(offer=>offer.state==='accepted').reduce((sum,offer)=>sum+(Number(offer.quantity)||0),0);
      if(covered>=required||(idea.resourceReservations||[]).some(row=>row.needId===need.id&&row.status==='confirmed'))continue;
      seen.add(key);
      const location=duRecord(need.locationTermId)||duLocationRecord(need.location);
      rows.push({id:key,idea,need,term,displayName:term.name,resourceType:rcType(need,term),location:location?.name||need.location||'',locationKey:location?.id||'',remaining:required-covered,required,offers:offers.length,category:term.resourceCategory||rcTypes[rcType(need,term)],parameterValues:need.parameterRequirements||{}});
    }
  }
  return rows;
}
function rcLocationMatches(row,id){return row.locationKey===id||duRecord(row.locationKey)?.regionId===id;}
function rcOwn(row){return row.owner===MY_NAME||row.caretaker===MY_NAME||row.offerer===MY_NAME||row.addedBy===MY_NAME||row.providerKey==='person:'+MY_NAME;}
function rcTeamIds(){return projectTeams.filter(team=>teamAcceptedMembers(team).includes(MY_NAME)).map(team=>team.id);}
function rcVisible(row){
  if(row.visibility!=='restricted'||rcOwn(row))return true;
  return (row.audience||[]).some(key=>rcTeamIds().includes(key));
}
function rcProvider(row){
  const key=row.providerKey||(row.source==='community'?'person:'+(row.offerer||row.owner||MY_NAME):'organization');
  const split=key.indexOf(':'),kind=split<0?key:key.slice(0,split),id=split<0?'':key.slice(split+1);
  const team=(kind==='team'||kind==='district')?projectTeams.find(item=>item.id===id):null;
  return {key,kind,id,name:team?.name||(kind==='person'?id||MY_NAME:'Organizacja')};
}
function rcProviderChoices(){
  return [['person:'+MY_NAME,'Własnym'],...projectTeams.filter(team=>!team.draft&&teamAcceptedMembers(team).includes(MY_NAME)&&(team.owner===MY_NAME||team.createdBy===MY_NAME||team.lead===MY_NAME)).map(team=>[(team.kind==='district'?'district:':'team:')+team.id,team.name]),...(platformVotingMembers().includes(MY_NAME)?[['organization','Organizacji']]:[])];
}
function rcAudience(d){return d.visibility==='restricted'?(d.audience||[]).filter(id=>projectTeams.some(team=>team.id===id&&!team.draft)):[];}
function rcSharingFields(d){
  return `<div class="rc-form-grid"><label>Udostępniam w imieniu<select name="providerKey">${duSelectOptions(rcProviderChoices(),d.providerKey||'person:'+MY_NAME)}</select></label><label>Widoczność<select name="visibility">${duSelectOptions([['organization','Cała organizacja'],['restricted','Wybrane zespoły lub okręgi']],d.visibility||'organization')}</select></label></div>${d.visibility==='restricted'?`<fieldset><legend>Zespoły i okręgi</legend>${projectTeams.filter(team=>!team.draft).map(team=>`<label class="rc-check"><input type="checkbox" data-rc-audience="${escAttr(team.id)}" ${d.audience?.includes(team.id)?'checked':''} onchange="rcUpdateAudience()">${escHtml(team.name)}</label>`).join('')}</fieldset>`:''}`;
}
function rcUpdateAudience(){rcDraft().audience=[...document.querySelectorAll('[data-rc-audience]:checked')].map(field=>field.dataset.rcAudience);rcStore();}
function rcProviderMenu(button,id){
  const row=rcRows().find(item=>item.id===id);if(!row)return;
  const {key,kind,name,id:ref}=rcProvider(row);
  const member=kind==='person'?members.find(person=>person.name===name):null;
  const href=member?'#member/'+encodeURIComponent(member.id):kind==='team'||kind==='district'?teamHash(ref):'#about';
  appModal(`<h3>${escHtml(name)}</h3><div class="rc-detail-actions"><a class="inv-secondary" href="${escAttr(href)}" onclick="closeAppModal()">Przejdź do profilu</a><button class="inv-primary" data-key="${escAttr(key)}" onclick="closeAppModal();rcPickFacet('provider',this.dataset.key)">Pokaż udostępniane zasoby</button>${rcOwn(row)?`<button onclick="rcToggleSharing('${escAttr(id)}')">${row.paused?'Wznów':'Wstrzymaj'} udostępnianie</button>`:''}</div>`);
}
function rcToggleSharing(id){
  const row=catalogResources.find(item=>item.id===id);
  if(!row||!rcOwn(row))return;
  const previous=row.paused;row.paused=!previous;
  if(!persistNow()){row.paused=previous;return;}
  closeAppModal();renderResourceCatalog();
}
function rcRange(f=rcFilters.fields){
  if(!f.fromDate&&!f.toDate)return null;
  const from=f.fromDate||f.toDate,to=f.toDate||from;
  return [from+'T'+(f.startTime||'00:00'),to+'T'+(f.endTime||'23:59')];
}
function rcAvailabilityLabel(row){
  if(row.paused)return 'Udostępnianie wstrzymane';
  if(['documentation','digital'].includes(row.resourceType))return '';
  const range=rcRange(),quantity=Number(rcFilters.fields.quantity)||1;
  if(range){
    if(rcAvailable(row,...range,quantity))return 'Dostępny w wybranym terminie';
    for(let n=Math.min(Math.ceil(quantity)-1,Number(row.capacity)||1);n>0;n--)if(rcAvailable(row,...range,n))return 'Częściowo dostępny · '+n+' '+(row.unit||'szt.');
    return 'Termin do uzgodnienia';
  }
  const schedule=row.schedule;
  if(schedule?.mode==='period')return 'Dostępny od '+fmtDate(schedule.from.slice(0,10));
  if(schedule?.mode==='weekly')return schedule.days.every(day=>[0,6].includes(day))?'Tylko w weekendy':'Dostępność cykliczna';
  return row.status==='available'?'Dostępny':'Termin do uzgodnienia';
}
function rcQuickRange(key){
  const f=rcFilters.fields,today=rcDay();
  const day=offset=>new Date(Date.parse(today)+offset*86400000).toISOString().slice(0,10);
  const weekday=new Date(today).getUTCDay(),saturday=weekday===0?-1:(6-weekday);
  const ranges={today:[today,today],tomorrow:[day(1),day(1)],weekend:[day(saturday),day(saturday+1)],none:['','']};
  [f.fromDate,f.toDate]=ranges[key];
  f.onlyAvailable=!!f.fromDate;
  if(!f.fromDate)for(const field of ['startTime','endTime','quantity'])delete f[field];
  f.quick=key;rcFilterMonth=f.fromDate?.slice(0,7)||'';renderResourceCatalog();
}
function rcMatchScore(wanted){
  return rcRows().filter(row=>rcOwn(row)&&!row.paused&&row.termId===wanted.term.id).reduce((best,row)=>{
    const matches=Object.entries(wanted.need.parameterRequirements||{}).every(([key,expected])=>{
      const actual=row.parameterValues?.[key];
      if(Array.isArray(expected))return expected.every(value=>Array.isArray(actual)?actual.includes(value):actual===value);
      if(expected&&typeof expected==='object')return typeof actual==='number'&&(expected.min==null||actual>=expected.min)&&(expected.max==null||actual<=expected.max);
      return actual===expected;
    });
    if(!matches||(!row.remote&&wanted.locationKey&&!rcLocationMatches(row,wanted.locationKey))||(Number(row.capacity)||1)<wanted.remaining)return best;
    const from=wanted.need.neededFrom,to=wanted.need.neededTo||from;
    if(from&&!rcAvailable(row,from.slice(0,10)+'T00:00',to.slice(0,10)+'T23:59',wanted.remaining))return best;
    return Math.max(best,1+Number(!!from)+Number(!!wanted.locationKey)+Object.keys(wanted.need.parameterRequirements||{}).length);
  },0);
}
function rcBrowseMatch(row,filters=rcFilters){
  const f=filters.fields;
  if(f.categories?.length&&!f.categories.includes(row.category))return false;
  if(f.locations?.length&&!f.locations.some(id=>rcLocationMatches(row,id))&&!(f.remote&&row.remote))return false;
  if(f.remote&&!f.locations?.length&&!row.remote&&!row.need)return false;
  if(row.need){
    if(filters.query&&!duNorm([row.displayName,row.idea.title,row.location,row.need.why,row.need.requirements].join(' ')).includes(duNorm(filters.query)))return false;
    if(f.projects?.length&&!f.projects.some(id=>id===String(row.idea.id)||id===String(row.idea.teamId||row.idea.teamOriginId)))return false;
    const start=row.need.neededFrom?.slice(0,10),end=row.need.neededTo?.slice(0,10)||start;
    if(f.fromDate&&(!start||end<f.fromDate||start>(f.toDate||f.fromDate)))return false;
    if(f.noOffers&&row.offers||f.minOffers&&row.offers<Number(f.minOffers)||f.matches&&!rcMatchScore(row))return false;
    return Object.entries(filters.parameters).every(([key,value])=>!value||duNorm(rcParameterText(row.parameterValues[key])).includes(duNorm(value)));
  }
  if(f.provider?.length&&!f.provider.includes(rcProvider(row).key))return false;
  if(f.onlyAvailable&&rcRange(f)&&!rcAvailable(row,...rcRange(f),Number(f.quantity)||1))return false;
  return rcMatch(row,true,filters);
}
function rcParameterText(value){
  if(value==null)return '';
  if(Array.isArray(value))return value.join(', ');
  if(typeof value==='object')return [value.min,value.max].filter(v=>v!=null).join(' – ');
  return typeof value==='boolean'?value?'Tak':'Nie':String(value);
}
const rcFacetKinds=['sources','categories','provider','locations','projects'];
let rcFacetBase=[],rcFilterMonth='';
function rcFacetRows(kind){
  if(kind==='locations')return [
    ...rcFacetBase.filter(row=>row.locationKey&&row.location).map(row=>[row.locationKey,row.location]),
    ...dictionaryEntries().filter(term=>['city','region'].includes(term.category)&&term.status==='active').map(term=>[term.id,term.name,term.synonyms])
  ];
  if(kind==='projects')return rcFacetBase.filter(row=>row.idea).flatMap(row=>{
    const team=projectTeams.find(team=>team.id===(row.idea.teamId||row.idea.teamOriginId));
    return [[String(row.idea.id),row.idea.title],...(team?[[String(team.id),team.name]]:[])];
  });
  return rcFacetBase.map(row=>{const provider=rcProvider(row);return [provider.key,provider.name];});
}
function rcPickFacet(kind,id,remove=false){
  const values=rcFilters.fields[kind]||[],selector=`[data-rc-facet-search="${kind}"]`;
  const query=document.querySelector(selector)?.value||'';
  rcFilters.fields[kind]=remove?values.filter(value=>value!==id):[...new Set([...values,id])];
  renderResourceCatalog();
  const field=document.querySelector(selector);
  if(field){field.value=query;rcSuggest(field,kind);field.focus();}
}
function rcFacetCount(key,value,parameter=false){
  const filters=parameter
    ? {...rcFilters,parameters:{...rcFilters.parameters,[key]:value}}
    : {...rcFilters,fields:{...rcFilters.fields,[key]:rcFacetKinds.includes(key)?[value]:value}};
  return rcFacetBase.filter(row=>rcBrowseMatch(row,filters)).length;
}
function rcOption(label,count,selected,action,attrs=''){
  return `<button type="button" class="idea-side-option check ${selected?'on':''}" role="checkbox" aria-checked="${selected}" ${attrs} onclick="${action}"><span aria-hidden="true">✓</span>${escHtml(label)}<small class="idea-filter-count">${count}</small></button>`;
}
function rcSection(key,label,count,content){
  return `<section class="resource-sidebar-group" data-filter-section="catalog:${rcMode}:${key}" data-filter-count="${count}"><h3><button type="button" class="resource-sidebar-group-toggle">${label}</button></h3>${content}</section>`;
}
function rcFacetOptions(kind,query=''){
  const selected=rcFilters.fields[kind]||[];
  const items=[...new Map(rcFacetRows(kind).map(row=>[row[0],row])).values()]
    .map(([id,label,aliases])=>({id,label,selected:selected.includes(id),count:rcFacetCount(kind,id),matches:duNorm([label,...(aliases||[])].join(' ')).includes(query)}))
    .filter(option=>option.selected||option.matches&&(query||option.count))
    .sort((a,b)=>Number(b.selected)-Number(a.selected)||b.count-a.count||a.label.localeCompare(b.label,'pl'))
    .slice(0,Math.max(8,selected.length));
  return items.map(({id,label,count,selected})=>rcOption(label,count,selected,`rcPickFacet('${kind}',this.dataset.id,${selected})`,`data-id="${escAttr(id)}"`)).join('')||'<small>Brak podpowiedzi</small>';
}
function rcSuggest(field,kind){
  field.parentElement.nextElementSibling.innerHTML=rcFacetOptions(kind,duNorm(field.value));
}
function rcFacet(kind,label){
  return `<label class="idea-skill-search">${catalogResourceIcon('search')}<input type="search" autocomplete="off" data-rc-facet-search="${kind}" aria-label="${label}" placeholder="${label}…" oninput="rcSuggest(this,'${kind}')"></label><div class="idea-skill-options">${rcFacetOptions(kind)}</div>`;
}
function rcCalendarMove(offset){
  const month=rcFilterMonth||rcFilters.fields.fromDate?.slice(0,7)||rcDay().slice(0,7);
  const date=new Date(month+'-01T12:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);
  rcFilterMonth=date.toISOString().slice(0,7);
  renderResourceCatalog();
  document.querySelector(`[data-rc-month="${offset}"]`)?.focus();
}
function rcPickDay(day){
  const f=rcFilters.fields;
  if(!f.fromDate||f.toDate){if(!f.fromDate)f.onlyAvailable=true;f.fromDate=day;f.toDate='';}
  else [f.fromDate,f.toDate]=[f.fromDate,day].sort();
  f.quick='custom';
  rcFilterMonth=day.slice(0,7);
  renderResourceCatalog();
  document.querySelector(`[data-rc-day="${day}"]`)?.focus();
}
function rcFilterCalendar(){
  const f=rcFilters.fields,month=rcFilterMonth||f.fromDate?.slice(0,7)||rcDay().slice(0,7),first=new Date(month+'-01T12:00Z');
  const label=first.toLocaleDateString('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'});
  const offset=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const dates=Array.from({length:days},(_,index)=>{
    const day=month+'-'+String(index+1).padStart(2,'0'),selected=!!f.fromDate&&day>=f.fromDate&&day<=(f.toDate||f.fromDate);
    const name=new Date(day+'T12:00Z').toLocaleDateString('pl-PL',{dateStyle:'long',timeZone:'UTC'});
    return `<button type="button" data-rc-day="${day}" aria-pressed="${selected}" aria-label="${name}" onclick="rcPickDay(this.dataset.rcDay)">${index+1}</button>`;
  }).join('');
  return `<div class="rc-range-calendar" aria-label="Zakres dat"><div class="rc-month"><button type="button" data-rc-month="-1" aria-label="Poprzedni miesiąc" onclick="rcCalendarMove(-1)">‹</button><b aria-live="polite">${label}</b><button type="button" data-rc-month="1" aria-label="Następny miesiąc" onclick="rcCalendarMove(1)">›</button></div><div class="rc-month-days">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<span></span>'.repeat(offset)}${dates}</div><small aria-live="polite">${f.fromDate?(f.toDate&&f.toDate!==f.fromDate?`${fmtDate(f.fromDate)} – ${fmtDate(f.toDate)}`:fmtDate(f.fromDate)):'Wybierz dzień lub zakres dat'}</small>${f.fromDate?` <button type="button" class="rc-clear-range" onclick="rcQuickRange('none')">Wyczyść</button>`:''}</div>`;
}
function rcSidebar(all,wanted,parameters){
  const f=rcFilters.fields;
  const check=(key,label)=>rcOption(label,rcFacetCount(key,true),!!f[key],`rcField('${key}',${!f[key]})`);
  const choices=(key,values)=>values.map(([id,label])=>{
    const checked=!!f[key]?.includes(id);
    return rcOption(label,rcFacetCount(key,id),checked,`rcPickFacet('${key}',this.dataset.id,${checked})`,`data-id="${escAttr(id)}"`);
  }).join('');
  const input=(key,label,type)=>`<label>${label}<input type="${type}" value="${escAttr(f[key]||'')}" onchange="rcField('${key}',this.value)" ${type==='number'?'min="0"':''}></label>`;
  const category=[...new Set(all.map(row=>row.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pl'));
  const features=[...parameters].map(([id,p])=>{
    const values=[...new Set(rcFacetBase.flatMap(row=>wanted?[rcParameterText(row.parameterValues?.[id])]:[row.parameterValues?.[id]].flat()).filter(value=>value!==undefined&&value!==''))];
    return `<label>${escHtml(p.name)}<select data-param="${escAttr(id)}" onchange="rcParam(this.dataset.param,this.value)">${duSelectOptions([['','Dowolne'],...values.map(value=>[value,`${rcParameterText(value)} (${rcFacetCount(id,String(value),true)})`])],rcFilters.parameters[id]||'')}</select></label>`;
  }).join('');
  const physical=!['documentation','digital'].includes(rcFilters.type);
  return [
    wanted||physical?rcSection('availability',wanted?'Termin':'Dostępność',f.fromDate?1+(wanted?0:['startTime','endTime','quantity'].filter(key=>f[key]).length):0,`<select aria-label="Szybki termin" onchange="rcQuickRange(this.value)">${duSelectOptions([['none','Dowolny termin'],['today','Dzisiaj'],['tomorrow','Jutro'],['weekend','Ten weekend'],...(f.quick==='custom'?[['custom','Własny termin']]:[])],f.quick||'none')}</select>${rcFilterCalendar()}${!wanted&&f.fromDate?input('startTime','Od godziny','time')+input('endTime','Do godziny','time')+input('quantity','Potrzebna ilość','number')+check('onlyAvailable','Tylko dostępne w wybranym terminie'):''}`):'',
    rcSection('locations','Lokalizacja',(f.locations?.length||0)+Number(!!f.remote),rcFacet('locations','Lokalizacja')+(!wanted&&physical?check('remote','Uwzględnij dostępne zdalnie'):'')),
    wanted?'':rcSection('sources','Własność',f.sources?.length||0,choices('sources',[['organization','Organizacja'],['community','Prywatna']])),
    rcSection(wanted?'projects':'provider',wanted?'Pomysł lub zespół':'Udostępniający',f[wanted?'projects':'provider']?.length||0,rcFacet(wanted?'projects':'provider',wanted?'Pomysł lub zespół':'Udostępniający')),
    rcSection('categories','Kategoria',f.categories?.length||0,choices('categories',category.map(name=>[name,name]))||'<small>Brak kategorii</small>'),
    rcSection('features','Cechy zasobu',Object.values(rcFilters.parameters).filter(Boolean).length,features||'<small>Brak parametrów w tej kategorii</small>'),
    wanted?rcSection('offers','Oferty i dopasowanie',['noOffers','minOffers','matches'].filter(key=>f[key]).length,check('noOffers','Bez ofert')+input('minOffers','Minimalna liczba ofert','number')+check('matches','Pasuje do moich zasobów')):''
  ].join('');
}
function rcDetailsBlock(row){
  return `<section class="rc-shared-details"><div class="rc-thumb">${rcImage(row,row.term)}</div><h2>${escHtml(row.displayName)}</h2><p>${escHtml(row.location||'')}</p><p>${escHtml(row.description||'')}</p><div class="rc-chips">${rcChips(row,row.term)}</div><p>${escHtml(rcAvailabilityLabel(row))}</p><p>${escHtml(row.conditions||'')}</p></section>`;
}
function rcNeedHash(ideaId,id){return '#resources/need/'+encodeURIComponent(ideaId)+'/'+encodeURIComponent(id);}
function rcOpenNeed(ideaId,id){
  const row=rcNeeds().find(item=>String(item.idea.id)===String(ideaId)&&item.need.id===id);
  if(!row){rcBack();return;}
  if(document.querySelector('#resource-catalog-page .rc-cards')&&document.getElementById('s-resources')?.classList.contains('on'))rcRememberScroll();
  rcRestore=false;
  if(rcMode!=='needed')rcSetMode('needed');
  go('resources',null,'nl-resources',{fromRoute:true});
  const {need,idea}=row;
  const requirements=duValuesHTML(row.term,need.parameterRequirements||{},true);
  document.getElementById('resource-catalog-page').innerHTML=`<main class="rc-need-page"><a href="#resources" onclick="event.preventDefault();rcBack()">‹ Poszukiwane</a><section class="rc-need-head"><div class="rc-thumb">${rcImage(row,row.term)}</div><div><h1>${escHtml(row.displayName)}</h1><a href="#idea/${encodeURIComponent(idea.id)}">${escHtml(idea.title)}</a>${rcPublished(need)}</div><button class="rc-chat-circle" title="Rozmowa o potrzebie" aria-label="Rozmowa o potrzebie" onclick="rcNeedChat(${Number(idea.id)},'${escAttr(id)}')">${catalogResourceIcon('service')}</button></section>
  <div class="rc-need-facts"><span>${IC.cal} ${rcNeedDate(need)}</span><span>${escHtml(row.location||'Miejsce do uzgodnienia')}</span><span>${row.remaining} z ${row.required} ${escHtml(need.unit||'szt.')}</span></div>
  <section><h2>Cel</h2><p>${escHtml(need.why||need.description||'')}</p></section><section><h2>Wymagania i warunki</h2><p>${escHtml(need.requirements||'')}</p>${requirements}<p>${escHtml(need.conditions||'')}</p></section>
  <section><h2>Realizacja</h2><progress max="${row.required}" value="${row.required-row.remaining}"></progress><p>${rcOfferCount(row.offers)}</p></section>
  <button class="inv-primary" onclick="rcOffer(${Number(idea.id)},'${escAttr(id)}')">Zaoferuj zasób</button></main>`;
}
function rcBack(){rcMode='needed';rcRestore=true;go('resources');}
function rcNeedChat(id,rid){
  const idea=ideas.find(row=>row.id===id);
  if(!idea||!isActiveProjectMember(idea))return toast('Rozmowa jest dostępna dla zespołu pomysłu.','warn');
  openDiscoverChat(resourceChatContact(idea,'material-'+rid).key);
}
function rcOffer(id,rid){
  const row=rcNeeds().find(item=>item.idea.id===id&&item.need.id===rid);if(!row)return;
  openMaterialOfferModal(id,rid);
  const control=document.getElementById('material-offer-qty');
  const offers=rcRows().filter(item=>rcOwn(item)&&!item.paused&&item.termId===row.term.id&&!String(item.id).startsWith('library:'));
  control?.closest('label')?.insertAdjacentHTML('beforebegin',`<label>Źródło oferty<select id="rc-offer-source">${duSelectOptions([['','Udostępnię jednorazowo'],...offers.map(item=>[item.id,item.displayName])],'')}</select></label><input type="hidden" id="rc-catalog-offer" value="1">`);
}

let rcCalendarMonth='';
function rcShiftCalendar(offset){
  const month=rcCalendarMonth||rcDay().slice(0,7),date=new Date(month+'-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+offset);rcCalendarMonth=date.toISOString().slice(0,7);renderCatalogResourceDetail();
}
function rcCalendar(row){
  const month=rcCalendarMonth||rcDay().slice(0,7),start=new Date(month+'-01T12:00:00Z'),next=new Date(start);next.setUTCMonth(next.getUTCMonth()+1);
  const count=Math.round((next-start)/86400000),pad=(start.getUTCDay()+6)%7;
  const cells=Array.from({length:count},(_,i)=>{
    const day=i+1,key=month+'-'+String(day).padStart(2,'0');
    const from=key+'T'+(row.schedule?.start||'00:00'),to=key+'T'+(row.schedule?.end||'23:59');
    const available=rcAvailable(row,from,to);
    return `<span class="${available?'available':''}" title="${key} · ${available?'Dostępny':'Termin do sprawdzenia'}">${day}</span>`;
  }).join('');
  return `<div class="rc-calendar"><header><button aria-label="Poprzedni miesiąc" onclick="rcShiftCalendar(-1)">‹</button><b>${start.toLocaleDateString('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'})}</b><button aria-label="Następny miesiąc" onclick="rcShiftCalendar(1)">›</button></header><div>${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>'<b>'+day+'</b>').join('')}${'<i></i>'.repeat(pad)}${cells}</div></div>`;
}
const rcChatContactsBefore=discoverChatContacts;
discoverChatContacts=function(){
  const contacts=rcChatContactsBefore();
  const active=discoverChatUI.active;
  const match=String(active||'').match(/^resource-chat:(\d+):material-(.+)$/);
  if(!match||contacts.some(contact=>contact.key===active))return contacts;
  const idea=ideas.find(row=>String(row.id)===match[1]);
  if(idea&&isActiveProjectMember(idea)&&idea.materialResources?.some(need=>need.id===match[2]))contacts.push(resourceChatContact(idea,'material-'+match[2]));
  return contacts;
};
if(document.getElementById('s-resources')?.classList.contains('on')){
  const route=parseAppRoute();
  if(route.kind==='catalog-need')rcOpenNeed(route.ideaId,route.needId);else renderResourceCatalog();
}
if(document.getElementById('s-resource-new')?.classList.contains('on'))renderCatalogResourceForm();

const rcWorkspaceCatalogBefore=resourceWorkspaceCatalogRows;
resourceWorkspaceCatalogRows=function(state){return rcWorkspaceCatalogBefore(state).filter(row=>!row.paused&&rcVisible(row)&&(!row.sourceDocument||rcDocument(row)));};
