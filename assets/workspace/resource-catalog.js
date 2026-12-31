const rcFilters={types:[],query:'',sort:'recent',fields:{},parameters:{}};
const rcSources={organization:'Organizacja',community:'Społeczność'};
const rcTerms={free:'Bezpłatnie',cost:'Za zwrotem kosztów',paid:'Odpłatnie',negotiable:'Do uzgodnienia'};
const rcTypes={...DU_RESOURCE_TYPES,space:'Przestrzeń'};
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
    return {...row,term,resourceType:type,displayName:row.displayTitle||source?.doc.title||[term?.name||row.name,row.brand,row.model].filter(Boolean).join(' '),
      category:term?.resourceCategory||row.category||rcTypes[type],caretaker:row.caretaker||row.owner,
      source:row.source||'organization',sharing:row.sharing||'free',locationKey:row.locationTermId||row.location||''};
  });
}
function rcAvailable(row,from,to,requested=1){
  if(!from||!to||from>=to||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||row.status==='unavailable')return false;
  if(typeof rdCapacity==='function'&&rdBookable(row))return rdCapacity(row,from,to)>=requested;
  const schedule=row.schedule||{mode:'always'};
  const exceptions=schedule.exceptions||[];
  if(exceptions.some(period=>period.kind!=='available'&&from<period.to&&period.from<to))return false;
  const override=exceptions.some(period=>period.kind==='available'&&from>=period.from&&to<=period.to);
  if(!override&&schedule.mode==='negotiable')return false;
  if(!override&&schedule.mode==='period'&&(from<schedule.from||to>schedule.to))return false;
  if(!override&&schedule.mode==='weekly'){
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
  const {types,query,fields,parameters}=filters;
  if(!skipType&&types?.length&&!types.includes(row.resourceType))return false;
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
  renderResourceCatalog();
  if(key==='query'){const field=document.getElementById('rc-search');field.focus();field.setSelectionRange(value.length,value.length);}
}
function rcReset(clearLabels=false){if(clearLabels)rcMode='all';rcFilterMonth='';Object.assign(rcFilters,{types:[],query:'',fields:{},parameters:{},sort:rcMode.includes('needed')&&!rcMode.includes('shared')?'deadline':'recent'});renderResourceCatalog();}
function rcImage(row,term){
  if(row.space?.images?.length&&typeof meetingSpace!=='undefined')return meetingSpace.pic(row.space.images[0],row.displayTitle||row.name);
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
function rcFavoriteKey(){return 'collabohub.resourceFavorites.'+(activeDemoAccountId||MY_NAME)}
function rcFavoriteIds(){
  try{return new Set(JSON.parse(localStorage.getItem(rcFavoriteKey())||'[]'))}catch{return new Set()}
}
function rcToggleFavorite(button){
  const id=button.dataset.favorite,selected=button.getAttribute('aria-pressed')!=='true';
  const room=catalogResources.find(item=>item.id===id&&item.space?.items);
  if(room){
    const previous=room.spaceLikes||[];
    room.spaceLikes=selected?[...new Set([...previous,MY_NAME])]:previous.filter(n=>n!==MY_NAME);
    if(!rdPersist(room,{spaceLikes:previous}))return;
  }else{
    const ids=rcFavoriteIds();
    if(selected)ids.add(id);else ids.delete(id);
    try{localStorage.setItem(rcFavoriteKey(),JSON.stringify([...ids]))}
    catch{return toast('Nie udało się zapisać ulubionych.','warn')}
  }
  button.setAttribute('aria-pressed',String(selected));
  button.title=selected?'Usuń z ulubionych':'Dodaj do ulubionych';
}
function rcTilePhoto(row){
  if(!row.photo&&!row.space){
    if((row.id==='projector-014'||row.demoDistance)&&typeof meetingSpace!=='undefined')return meetingSpace.pic(3,row.name);
    if(row.id==='room-011')return '<img loading="lazy" src="assets/resources/conference-room.png" alt="">';
  }
  return rcImage(row,row.term);
}
function rcTileStatus(row){
  if(row.need)return ['needed',rcNeedDate(row.need)];
  if(row.paused)return ['idle','Udostępnianie wstrzymane'];
  const space=row.resourceType==='space';
  if(!rcRange()&&typeof rdSlots==='function'&&['space','item'].includes(row.resourceType)&&row.schedule?.mode!=='negotiable'&&row.term?.reusable!==false){
    if(rdSlots(row,rcDay()).length)return ['available',space?'Dostępna dzisiaj':'Dostępny dzisiaj'];
    return ['idle',space?'Brak wolnych godzin dzisiaj':'Niedostępny dzisiaj'];
  }
  const status=rcAvailabilityLabel(row);
  return [!status||status.startsWith('Dostępny')?'available':'limited',escHtml(status||'Dostęp cyfrowy')];
}
function rcTile(row,primary,favorites,draft=false){
  const need=row.need,room=row.space;
  const reviews=need?[]:(catalogResourceReviewsById[row.id]||[]).filter(review=>Number(review.rating)>0);
  const rating=reviews.length?catalogRatingLabel(reviews.reduce((sum,r)=>sum+Number(r.rating),0)/reviews.length):'';
  const favoriteId=need?rcNeedHash(row.idea.id,need.id):row.id;
  const liked=!draft&&(room?(row.spaceLikes||[]).includes(MY_NAME):favorites.has(favoriteId));
  const [tone,status]=draft?['idle','Prywatny szkic']:rcTileStatus(row);
  const location=[row.location,row.remote?'Zdalnie':''].filter(Boolean).join(' · ');
  const facts=room?`<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2H2M15 5a3 3 0 0 1 0 6m2 2a7 7 0 0 1 5 7h-3"/></svg>${Number(room.seats)||'—'} ${polishCountWord(Number(room.seats),'osoba','osoby','osób')}</span><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg>${Number(room.size)||'—'} m²</span>`:
    need?`<span>${row.remaining} ${escHtml(need.unit||row.term?.unit||'szt.')}</span>`:
    rcChips(row,row.term)||`<span>${escHtml(row.quantity||rcTypes[row.resourceType]||'')}</span>`;
  const provider=need||draft?null:rcProvider(row);
  return `<article class="rc-tile${draft?' rc-draft':''}">
    <div class="rc-cover">${rcTilePhoto(row)}</div>
    ${draft?'':`<button class="rc-heart" type="button" aria-label="Ulubione – ${escAttr(row.displayName)}" title="${liked?'Usuń z ulubionych':'Dodaj do ulubionych'}" aria-pressed="${liked}" data-favorite="${escAttr(favoriteId)}" onclick="rcToggleFavorite(this)"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21 3.5 12.5C-3 5.5 6-2 12 5.5 18-2 27 5.5 20.5 12.5Z"/></svg></button>`}
    <div class="rc-tile-body">
      <div class="rc-tile-heading"><h2>${primary}</h2>${rating?`<span class="rc-rating"><span aria-hidden="true">★</span> ${rating} <small>(${reviews.length})</small></span>`:need?'':'<small class="rc-unrated">Brak ocen</small>'}</div>
      ${location||draft?`<div class="rc-place">${catalogResourceIcon('pin')}${escHtml(location||'Dodaj lokalizację')}</div>`:''}
      <div class="rc-facts">${facts}<b class="${row.sharing==='free'?'rc-free':''}">${need?rcOfferCount(row.offers):escHtml(rcTerms[row.sharing]||'')}</b></div>
      ${need?`<div class="rc-need-meta"><a href="#idea/${encodeURIComponent(row.idea.id)}">${escHtml(row.idea.title)}</a>${need.requirements?' · '+escHtml(need.requirements):''}${rcPublished(need)}</div>`:''}
      <footer><span class="rc-dot ${tone}"></span>${status}
        ${draft?`<span class="rc-draft-actions">
          <button type="button" aria-label="Duplikuj szkic" title="Duplikuj szkic" data-id="${escAttr(row.id)}" onclick="reDuplicateDraft(this.dataset.id)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="3"/><path d="M15 9V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h3"/></svg>
          </button>
          <button type="button" aria-label="Usuń szkic" title="Usuń szkic" data-id="${escAttr(row.id)}" onclick="reAskDelete(this.dataset.id)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M5 6l1 13a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3l1-13M10 10v7m4-7v7"/></svg>
          </button>
        </span>`:''}
        ${provider?`<button type="button" class="rc-owner" aria-label="Udostępnia ${escAttr(provider.name)}" title="Udostępnia ${escAttr(provider.name)}" data-resource="${escAttr(row.id)}" onclick="rcProviderMenu(this,this.dataset.resource)">•••</button>`:''}
      </footer>
    </div>
  </article>`;
}

let rcDrawerOpen=false,rcRailObserver;
function rcCloseDrawer(){
  const toggle=document.querySelector('#resource-catalog-page .rc-drawer-toggle');
  if(!toggle||!rcDrawerOpen)return;
  rcToggleDrawer(toggle);
  toggle.focus({preventScroll:true});
}
function rcToggleDrawer(button){
  const layout=button.closest('.rc-layout'),sidebar=layout.querySelector('.rc-sidebar');
  rcDrawerOpen=!rcDrawerOpen;
  layout.classList.toggle('rc-expanded',rcDrawerOpen);
  sidebar.inert=!rcDrawerOpen;
  if(rcDrawerOpen&&matchMedia('(max-width:760px)').matches)sidebar.querySelector('.rc-close-filters')?.focus({preventScroll:true});
  button.setAttribute('aria-expanded',String(rcDrawerOpen));
  button.querySelector('span').textContent=rcDrawerOpen?'Ukryj filtry':'Pokaż filtry';
}
function rcSetupRail(host,scroll,restoreFocus){
  const layout=host.querySelector('.rc-market');
  layout.onkeydown=e=>{
    if(e.key==='Escape'&&rcDrawerOpen&&!e.defaultPrevented&& !e.target.closest('.rc-sort,[type=search]')){
      e.preventDefault();rcCloseDrawer();
    }
  };
  const rail=host.querySelector('.rc-rail'),prev=rail.previousElementSibling,next=rail.nextElementSibling;
  const active=Array.from(rail.children).find(button=>button.dataset.filter===restoreFocus);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function update(){
    prev.disabled=rail.scrollLeft<1;
    next.disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<1;
    rail.classList.toggle('rc-more-left',!prev.disabled);
    rail.classList.toggle('rc-more-right',!next.disabled);
    rail.parentElement.classList.toggle('rc-overflow',rail.scrollWidth>rail.clientWidth+1);
  }
  function reveal(){
    if(!active||!rail.clientWidth)return;
    const rect=rail.getBoundingClientRect(),item=active.getBoundingClientRect();
    if(item.left<rect.left)rail.scrollLeft+=item.left-rect.left-12;
    else if(item.right>rect.right)rail.scrollLeft+=item.right-rect.right+12;
  }
  for(const arrow of [prev,next])arrow.onclick=()=>rail.scrollBy({left:(arrow===prev?-1:1)*Math.max(100,rail.clientWidth*.7),behavior:reduced.matches?'instant':'smooth'});
  rail.onscroll=update;
  rail.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const target=e.key==='Home'?rail.firstElementChild:e.key==='End'?rail.lastElementChild:e.key==='ArrowRight'?e.target.nextElementSibling:e.target.previousElementSibling;
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  rail.scrollLeft=scroll;
  reveal();update();
  if(active)active.focus({preventScroll:true});
  rcRailObserver?.disconnect();
  rcRailObserver=new ResizeObserver(()=>{reveal();update()});
  rcRailObserver.observe(rail);
}

function rcCard(row,preview=false,favorites=rcFavoriteIds()){
  const need=!!row.need,library=String(row.id||'').startsWith('library:');
  const title=escHtml(row.displayName);
  const primary=preview?title:need?`<a class="rc-card-link" href="${rcNeedHash(row.idea.id,row.need.id)}">${title}</a>`:library?`<button class="rc-card-link" onclick="rcAction('${escAttr(row.id)}')">${title}</button>`:`<a class="rc-card-link" href="${resourceHash(row.id)}" onclick="rcRememberScroll()">${title}</a>`;
  if(!preview)return rcTile(row,primary,favorites);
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
    <summary class="idea-filter-select" aria-label="Sortuj według opcji ${escAttr(label)}"><b>${escHtml(label)}</b><span aria-hidden="true">⌄</span></summary>
    <div class="idea-filter-menu idea-sort-menu" aria-label="Opcje sortowania">${options.map(([key,name])=>`<button type="button" class="${key===rcFilters.sort?'selected':''}" aria-pressed="${key===rcFilters.sort}" onclick="rcSet('sort','${key}');document.querySelector('.rc-sort summary')?.focus()">${escHtml(name)}</button>`).join('')}</div>
  </details>`;
}
renderResourceCatalog=function(){
  duSyncReferences();
  rcMigrateCatalogTypes();
  const host=document.getElementById('resource-catalog-page');
  const modes=rcMode.split('+'),mine=modes.includes('mine');
  const offers=modes.includes('shared')||!modes.includes('needed');
  const needs=modes.includes('needed')||rcMode==='all';
  const wanted=needs&&!offers;
  const all=[
    ...(offers?rcRows().filter(row=>mine?rcOwn(row):!row.paused):[]),
    ...(needs?rcNeeds().filter(row=>!mine||canManageProjectMembers(row.idea)):[])
  ];
  const matchesType=row=>!rcFilters.types.length||rcFilters.types.includes(row.resourceType);
  rcFacetBase=all.filter(matchesType);
  const parameters=new Map(rcFacetBase.flatMap(row=>(row.term?.parameters||[]).map(parameter=>[parameter.id,parameter])));
  for(const key of Object.keys(rcFilters.parameters))if(!parameters.has(key))delete rcFilters.parameters[key];
  const base=all.filter(row=>rcBrowseMatch(row)),rows=base.filter(matchesType);
  const recent=row=>rcDate(row.need?.createdAt||row.need?.date||row.createdAt||row.updatedAt)?.getTime()||0;
  rows.sort((a,b)=>{
    if(rcFilters.sort==='name')return a.displayName.localeCompare(b.displayName,'pl');
    if(rcFilters.sort==='offers')return a.offers-b.offers||recent(b)-recent(a);
    if(rcFilters.sort==='match')return rcMatchScore(b)-rcMatchScore(a)||recent(b)-recent(a);
    if(rcFilters.sort==='deadline')return (rcDate(a.need?.neededFrom)?.getTime()??Infinity)-(rcDate(b.need?.neededFrom)?.getTime()??Infinity)||recent(b)-recent(a);
    return recent(b)-recent(a);
  });
  const sort=wanted?[['deadline','Najbliższy termin'],['recent','Data dodania'],['offers','Liczba ofert'],['match','Dopasowanie']]:[['recent','Ostatnia aktywność'],['name','Nazwa A–Z']];
  const rail=host.querySelector('.rc-rail'),scroll=rail?.scrollLeft||0;
  const restoreFocus=rail?.contains(document.activeElement)?document.activeElement.dataset.filter:null;
  const sideScroll=host.querySelector('.rc-sidebar')?.scrollTop||0;
  const favorites=rcFavoriteIds();
  const drafts=mine&&offers&&typeof reDraftCards==='function'?reDraftCards(rcFilters.types):'';
  const labels=[['all','Wszystkie'],...rcModeLabels,...Object.entries(rcTypes)];
  host.innerHTML=`<div class="rc-layout rc-market${rcDrawerOpen?' rc-expanded':''}"><aside id="rc-filters" aria-label="Filtry" class="rc-sidebar resource-filter-sidebar" ${rcDrawerOpen?'':'inert'}><div class="rc-side-title"><h1>Filtry</h1><button type="button" class="rc-close-filters" aria-label="Ukryj filtry" onclick="rcCloseDrawer()">${draftHeaderIcon('discard')}</button><button type="button" class="filter-reset-icon" aria-label="Wyczyść filtry" onclick="rcReset(true)"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M28 3 21.5 15M18 17l.6-1.6q.4-1.3 1.8-.9l4.8 1.7q1.3.5.8 1.9l-.5 1.4L18 17ZM18 17q-3.8 6.1-10.5 7.6Q13 30 23 29q3-2.7 2.5-9.5M18 22l-3 3m7-2-2 3M5 16h8M2 20h5"/></svg><span class="filter-reset-tooltip" role="tooltip">Wyczyść filtry</span></button></div>${rcSidebar(all,wanted,parameters)}</aside>
  <div class="rc-main">
    <div class="rc-actions">
      <button type="button" class="rc-drawer-toggle" aria-controls="rc-filters" aria-expanded="${rcDrawerOpen}" onclick="rcToggleDrawer(this)">${dictionaryNavIcon('properties')}<span>${rcDrawerOpen?'Ukryj filtry':'Pokaż filtry'}</span></button>
      <button type="button" class="catalog-add-button" aria-label="Dodaj zasób" aria-haspopup="dialog" title="Dodaj zasób"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>
      <div class="rc-search-field">${catalogResourceIcon('search')}<input id="rc-search" type="search" autocomplete="off" spellcheck="false" aria-label="Szukaj w katalogu" placeholder="Szukaj" value="${escAttr(rcFilters.query)}" oninput="rcSet('query',this.value)"></div>
      <div class="rc-scrollbox">
        <button type="button" class="rc-arrow" aria-label="Poprzednie filtry">${dictionaryNavIcon('arrow')}</button>
        <div class="rc-rail" role="group" aria-label="Filtry katalogu">${labels.map(([key,label])=>{
          const type=Object.hasOwn(rcTypes,key);
          const selected=key==='all'?rcMode==='all'&&!rcFilters.types.length:type?rcFilters.types.includes(key):modes.includes(key);
          const count=type?base.filter(row=>row.resourceType===key).length:null;
          return `<button type="button" data-filter="${key}" aria-pressed="${selected}" onclick="this.focus({preventScroll:true});rcToggleLabel(this.dataset.filter)">${label}${type?` <small>${count}</small>`:''}</button>`;
        }).join('')}</div>
        <button type="button" class="rc-arrow" aria-label="Następne filtry">${dictionaryNavIcon('arrow')}</button>
      </div>
      <span class="rc-total" role="status">${rows.length} ${polishCountWord(rows.length,'wynik','wyniki','wyników')}</span>
      ${rcSortControl(sort)}
    </div>
    ${drafts?'<h2 class="rc-draft-heading">Szkice</h2>':''}
    <div class="rc-cards rc-results">${drafts}${rows.map(row=>rcCard(row,false,favorites)).join('')||(drafts?'':'<p>Brak wyników pasujących do filtrów.</p>')}</div>
  </div></div>`;
  host.querySelector('.rc-actions .catalog-add-button').addEventListener('click',rcOpenTypePicker);
  host.querySelector('.rc-sidebar').scrollTop=sideScroll;
  rcSetupRail(host,scroll,restoreFocus);

  if(rcRestore){rcRestore=false;requestAnimationFrame(()=>{if(document.querySelector('#s-resources.on .rc-cards'))window.scrollTo(0,rcScroll);});}
};
function rcOpenTypePicker(){
  if(document.querySelector('dialog.re-type-picker[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.className='re-type-picker';
  dialog.setAttribute('aria-labelledby','rc-type-title');
  const room=dictionaryEntries().find(term=>term.id==='resource-room');
  dialog.innerHTML=`<form method="dialog" class="rc-type-heading">
      <h3 id="rc-type-title">Dodaj zasób</h3>
      <button type="submit" aria-label="Zamknij" title="Zamknij">×</button>
    </form>
    <label for="rc-type-search">Wybierz typ zasobu</label>
    <div class="rc-search-field">${catalogResourceIcon('search')}
      <input id="rc-type-search" type="search" autofocus autocomplete="off" placeholder="Szukaj typu zasobu…">
    </div>
    <div id="re-types">
      <button type="button" data-term="resource-room">${dictionaryNavIcon('room')}
        <span>${escHtml(room?.name||'Sala')}<small>${escHtml(room?.resourceCategory||'Przestrzeń')}</small>
          <small class="rc-type-definition">${escHtml(room?.definition||'')}</small>
        </span>
      </button>
      <div role="status" hidden>Brak pasujących typów zasobów.</div>
    </div>
    <p hidden role="alert"></p>`;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  const option=dialog.querySelector('[data-term="resource-room"]');
  const empty=dialog.querySelector('[role="status"]');
  const normalize=value=>value.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ł','l');
  const keywords=normalize([option.textContent,...(room?.synonyms||[])].join(' '));
  dialog.querySelector('#rc-type-search').addEventListener('input',event=>{
    option.hidden=!normalize(event.target.value).trim().split(/\s+/).every(word=>keywords.includes(word));
    empty.hidden=!option.hidden;
  });
  option.addEventListener('click',()=>{
    if(typeof reCreateDraft!=='function'||typeof meetingSpace==='undefined'||typeof meetingSpace.initDraft!=='function'){
      dialog.querySelector('p').hidden=false;
      dialog.querySelector('p').textContent='Edytor nie został wczytany. Odśwież stronę i spróbuj ponownie.';
      return;
    }
    dialog.close();
    reCreateDraft({termId:'resource-room'});
  });
  dialog.showModal();
}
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
function rcResourceTerms(){return dictionaryEntries().filter(term=>term.category==='resource'&&term.status==='active');}
function rcSourceDocs(){
  return ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&canManageProjectMembers(idea)).flatMap(idea=>(idea.docs||[]).map(doc=>({ideaId:idea.id,docId:doc.did,label:idea.title+' · '+doc.title})));
}
function rcDocKey(row){return row.ideaId+':'+row.docId;}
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
  if(schedule.mode==='negotiable'||schedule.exceptions?.some(period=>from<period.to&&period.from<to))return false;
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


const rcModeLabels=[['shared','Udostępniane'],['needed','Poszukiwane'],['mine','Moje']];
let rcMode='all',rcScroll=0,rcRestore=false;
function rcRememberScroll(){rcScroll=window.scrollY;rcRestore=true;}
function rcSetMode(mode){
  if(mode===rcMode)return;
  const wanted=mode.includes('needed')&&!mode.includes('shared');
  rcMode=mode;
  if(wanted&&!['offers','deadline','match','recent'].includes(rcFilters.sort))rcFilters.sort='deadline';
  if(!wanted&&!['name','recent'].includes(rcFilters.sort))rcFilters.sort='recent';
  const fields=rcFilters.fields;
  if(wanted)for(const key of ['sources','provider','remote','onlyAvailable','startTime','endTime','quantity'])delete fields[key];
  if(mode!=='all'&&!mode.includes('needed'))for(const key of ['projects','matches','noOffers','minOffers'])delete fields[key];
  renderResourceCatalog();
}
function rcToggleLabel(key){
  if(key==='all'){
    rcFilters.types=[];
    if(rcMode!=='all')return rcSetMode('all');
  }else if(Object.hasOwn(rcTypes,key)){
    const selected=rcFilters.types;
    rcFilters.types=selected.includes(key)?selected.filter(type=>type!==key):[...selected,key];
  }else{
    const selected=new Set(rcMode.split('+'));
    if(selected.has(key))selected.delete(key);else selected.add(key);
    return rcSetMode(rcModeLabels.map(([id])=>id).filter(id=>selected.has(id)).join('+')||'all');
  }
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
  const linked=dictionaryMatches(row.need?'needs':'resources',filters.query);
  if(linked){
    if(!linked.has(String(row.need?row.idea.id+':'+row.need.id:row.id)))return false;
    filters={...filters,query:''};
  }
  const f=filters.fields;
  if(f.categories?.length&&!f.categories.includes(row.category))return false;
  if(f.locations?.length&&!f.locations.some(id=>rcLocationMatches(row,id))&&!(f.remote&&row.remote))return false;
  if(f.remote&&!f.locations?.length&&!row.remote&&!row.need)return false;
  if(row.need){
    if(f.provider?.length||f.sources?.length||f.onlyAvailable)return false;
    if(filters.query&&!duNorm([row.displayName,row.idea.title,row.location,row.need.why,row.need.requirements].join(' ')).includes(duNorm(filters.query)))return false;
    if(f.projects?.length&&!f.projects.some(id=>id===String(row.idea.id)||id===String(row.idea.teamId||row.idea.teamOriginId)))return false;
    const start=row.need.neededFrom?.slice(0,10),end=row.need.neededTo?.slice(0,10)||start;
    if(f.fromDate&&(!start||end<f.fromDate||start>(f.toDate||f.fromDate)))return false;
    if(f.noOffers&&row.offers||f.minOffers&&row.offers<Number(f.minOffers)||f.matches&&!rcMatchScore(row))return false;
    return Object.entries(filters.parameters).every(([key,value])=>!value||duNorm(rcParameterText(row.parameterValues[key])).includes(duNorm(value)));
  }
  if(f.projects?.length||f.matches||f.noOffers||f.minOffers)return false;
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
  return rcFacetBase.filter(row=>!row.need).map(row=>{const provider=rcProvider(row);return [provider.key,provider.name];});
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
    const values=[...new Set(rcFacetBase.flatMap(row=>row.need?[rcParameterText(row.parameterValues?.[id])]:[row.parameterValues?.[id]].flat()).filter(value=>value!==undefined&&value!==''))];
    return `<label>${escHtml(p.name)}<select data-param="${escAttr(id)}" onchange="rcParam(this.dataset.param,this.value)">${duSelectOptions([['','Dowolne'],...values.map(value=>[value,`${rcParameterText(value)} (${rcFacetCount(id,String(value),true)})`])],rcFilters.parameters[id]||'')}</select></label>`;
  }).join('');
  const physical=!!f.fromDate||!!f.remote||!rcFilters.types.length||rcFilters.types.some(type=>!['documentation','digital'].includes(type));
  const mixed=rcMode==='all'||rcMode.includes('shared')&&rcMode.includes('needed');
  return [
    wanted||physical?rcSection('availability',wanted?'Termin':'Dostępność',f.fromDate?1+(wanted?0:['startTime','endTime','quantity'].filter(key=>f[key]).length):0,`<select aria-label="Szybki termin" onchange="rcQuickRange(this.value)">${duSelectOptions([['none','Dowolny termin'],['today','Dzisiaj'],['tomorrow','Jutro'],['weekend','Ten weekend'],...(f.quick==='custom'?[['custom','Własny termin']]:[])],f.quick||'none')}</select>${rcFilterCalendar()}${!wanted&&f.fromDate?input('startTime','Od godziny','time')+input('endTime','Do godziny','time')+input('quantity','Potrzebna ilość','number')+check('onlyAvailable','Tylko dostępne w wybranym terminie'):''}`):'',
    rcSection('locations','Lokalizacja',(f.locations?.length||0)+Number(!!f.remote),rcFacet('locations','Lokalizacja')+(!wanted&&physical?check('remote','Uwzględnij dostępne zdalnie'):'')),
    wanted?'':rcSection('sources','Własność',f.sources?.length||0,choices('sources',[['organization','Organizacja'],['community','Prywatna']])),
    rcSection(wanted?'projects':'provider',wanted?'Pomysł lub zespół':'Udostępniający',f[wanted?'projects':'provider']?.length||0,rcFacet(wanted?'projects':'provider',wanted?'Pomysł lub zespół':'Udostępniający')),
    mixed?rcSection('projects','Pomysł lub zespół',f.projects?.length||0,rcFacet('projects','Pomysł lub zespół')):'',
    rcSection('categories','Kategoria',f.categories?.length||0,choices('categories',category.map(name=>[name,name]))||'<small>Brak kategorii</small>'),
    rcSection('features','Cechy zasobu',Object.values(rcFilters.parameters).filter(Boolean).length,features||'<small>Brak parametrów w tej kategorii</small>'),
    wanted||mixed?rcSection('offers','Oferty i dopasowanie',['noOffers','minOffers','matches'].filter(key=>f[key]).length,check('noOffers','Bez ofert')+input('minOffers','Minimalna liczba ofert','number')+check('matches','Pasuje do moich zasobów')):''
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
  if(rcMode!=='all'&&!rcMode.includes('needed'))rcSetMode('needed');
  go('resources',null,'nl-resources',{fromRoute:true});
  const {need,idea}=row;
  const requirements=duValuesHTML(row.term,need.parameterRequirements||{},true);
  document.getElementById('resource-catalog-page').innerHTML=`<main class="rc-need-page"><a href="#resources" onclick="event.preventDefault();rcBack()">‹ Poszukiwane</a><section class="rc-need-head"><div class="rc-thumb">${rcImage(row,row.term)}</div><div><h1>${escHtml(row.displayName)}</h1><a href="#idea/${encodeURIComponent(idea.id)}">${escHtml(idea.title)}</a>${rcPublished(need)}</div><button class="rc-chat-circle" title="Rozmowa o potrzebie" aria-label="Rozmowa o potrzebie" onclick="rcNeedChat(${Number(idea.id)},'${escAttr(id)}')">${catalogResourceIcon('service')}</button></section>
  <div class="rc-need-facts"><span>${IC.cal} ${rcNeedDate(need)}</span><span>${escHtml(row.location||'Miejsce do uzgodnienia')}</span><span>${row.remaining} z ${row.required} ${escHtml(need.unit||'szt.')}</span></div>
  <section><h2>Cel</h2><p>${escHtml(need.why||need.description||'')}</p></section><section><h2>Wymagania i warunki</h2><p>${escHtml(need.requirements||'')}</p>${requirements}<p>${escHtml(need.conditions||'')}</p></section>
  <section><h2>Realizacja</h2><progress max="${row.required}" value="${row.required-row.remaining}"></progress><p>${rcOfferCount(row.offers)}</p></section>
  <button class="inv-primary" onclick="rcOffer(${Number(idea.id)},'${escAttr(id)}')">Zaoferuj zasób</button></main>`;
}
function rcBack(){rcRestore=true;go('resources');}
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


const rcWorkspaceCatalogBefore=resourceWorkspaceCatalogRows;
resourceWorkspaceCatalogRows=function(state){return rcWorkspaceCatalogBefore(state).filter(row=>!row.paused&&rcVisible(row)&&(!row.sourceDocument||rcDocument(row)));};
