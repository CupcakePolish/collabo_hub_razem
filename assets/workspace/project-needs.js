// Project needs use the same material, budget and booking records as the catalogue.
function pnBookings(idea,need){
  const entries=(idea.resourceReservations||[]).filter(b=>b.needId===need.id);
  for(const item of catalogResources){
    for(const b of item.reservations||[]){
      if(b.scope==='idea'&&String(b.target)===String(idea.id)&&b.linked==='need:'+need.id)
        entries.push({...b,catalogId:item.id,resourceName:item.name});
    }
  }
  return entries;
}
function pnStage(idea,row){
  if(row.stage!=='needs')return row.stage;
  if(row.kind==='money')return budgetRaised(row.source)>0?'progress':'missing';
  const need=row.source;
  if(need.offers?.some(o=>!['rejected','withdrawn','cancelled'].includes(o.state))||
    pnBookings(idea,need).some(b=>['pending','confirmed','issued','inquiry'].includes(b.status)))return 'progress';
  return 'missing';
}
function pnRows(idea,state,rows){
  const query=duNorm(state.query||'');
  const filter=state.tab==='needs'?state.needGroup||'all':state.tab;
  const priorities=new Map(rows.map(r=>[r,({Wysoki:1,Niski:-1})[twLoad(idea.id,'needs:'+r.id,{})?.priority]||0]));
  return rows.filter(r=>(filter==='all'||filter===pnStage(idea,r))&&
    (!query||duNorm([r.name,r.source.location,r.source.why].filter(Boolean).join(' ')).includes(query))&&
    (!state.type||r.type===state.type)&&(!state.status||r.status===state.status)).sort((a,b)=>priorities.get(b)-priorities.get(a));
}
function pnPrepare(idea,state){
  if(!['needs','ready','used'].includes(state.tab)||state.catalogOpen||state.createNeedOpen||state.inlineNeedEdit)return;
  migrateBudget(idea);ensureMaterialResources(idea);normalizeSingleResourceNeeds(idea);
  const rows=pnRows(idea,state,resourceWorkspaceLifecycleRows(idea));
  const selected=rows.some(r=>r.kind==='material'?r.id===state.detailNeed:r.kind==='money'&&r.id===state.detailBudget);
  if(selected||state.listOnly)return;
  const first=rows.find(r=>r.kind!=='resource');
  Object.assign(state,{detailNeed:first?.kind==='material'?first.id:'',detailBudget:first?.kind==='money'?first.id:'',
    detailTab:'overview',detailBudgetTab:'overview'});
}
function pnGroup(id,group){
  Object.assign(resourceWorkspaceState(id),{tab:'needs',needGroup:group,listOnly:false,status:'',catalogOpen:false,detailNeed:'',detailBudget:''});
  openIdea(id,true);
}
function pnSections(btn,id){
  resourceSmallMenu(btn,[['Wykorzystane',()=>pnGroup(id,'used')],...[
    ['finance','Finanse'],['reservations','Rezerwacje'],['own','Zasoby pomysłu']
  ].map(([tab,label])=>[label,()=>resourceWorkspaceSet(id,'tab',tab)])]);
}
function pnStatus(idea,row){
  const group=pnStage(idea,row);
  const declined=group==='missing'&&row.kind==='material'&&(row.source.offers?.some(o=>o.state==='rejected')||
    pnBookings(idea,row.source).some(b=>b.status==='rejected'||b.status==='cancelled'&&b.updatedBy&&b.updatedBy!==b.by));
  const label=declined?'Odmowa':group==='progress'?'W trakcie':group==='missing'?'Szukamy':row.label;
  return `<span class="pn-status ${declined?'declined':group}">${group==='ready'?twIcon('check'):''}${escHtml(label)}</span>`;
}
function pnList(root,idea,state,all){
  const id=idea.id,main=root.querySelector('.irw-main');
  root.classList.add('pn');
  const head=main.querySelector('.irw-head');
  head.innerHTML=`<div><h2>Potrzeby projektu</h2><p>${escHtml(idea.title)}</p></div>
    <button class="pn-icon" aria-label="Więcej widoków zasobów" onclick="pnSections(this,${id})">${twIcon('dots')}</button>`;
  const group=state.tab==='needs'?state.needGroup||'all':state.tab;
  const groups=[['all','Wszystkie'],['missing','Niezaspokojone'],['progress','W trakcie'],['ready','Zapewnione']];
  if(group==='used')groups.splice(1,3,['used','Wykorzystane']);
  const stages=all.map(row=>pnStage(idea,row));
  main.querySelector('.irw-tabs').innerHTML=groups.map(([key,label])=>`<button type="button" aria-pressed="${group===key}" onclick="pnGroup(${id},'${key}')">${label}<small>${key==='all'?all.length:stages.filter(s=>s===key).length}</small></button>`).join('');
  const input=main.querySelector('.irw-search input');
  if(input)input.placeholder='Szukaj potrzeby…';
  const rows=pnRows(idea,state,all);
  main.querySelectorAll('.irw-reference-list .irw-need').forEach((el,i)=>{
    const row=rows[i];if(!row)return;
    const copy=el.querySelector('.irw-row-copy');
    const heading=copy?.querySelector('.irw-row-heading');
    if(!heading)return;
    heading.querySelector('.irw-chip')?.remove();
    heading.insertAdjacentHTML('beforeend',pnStatus(idea,row));
    if(row.source.quantity>1)heading.querySelector('strong').append(' ('+row.source.quantity+' '+(row.source.unit||'szt.')+')');
    if(row.source.location&&row.kind==='material')copy.querySelector('.irw-date')?.insertAdjacentHTML('beforeend',`<span>${resourceOverviewIcon('location')}${escHtml(row.source.location)}</span>`);
    el.insertAdjacentHTML('beforeend',`<span class="pn-arrow">${twIcon('chevron')}</span>`);
  });
  if(canManageProjectMembers(idea)&&!state.createNeedOpen)main.insertAdjacentHTML('beforeend',`<div class="pn-add"><button onclick="openResourceCreatePanel(${id})">${resourceWorkspaceIcon('add')} Dodaj potrzebę</button></div>`);
}
function pnDate(raw){
  if(!raw)return '';
  const d=raw instanceof Date?raw:ideaDateTime(raw)||new Date(raw);
  return Number.isFinite(+d)?d.toLocaleDateString('pl-PL',{day:'numeric',month:'short'}):'';
}
function pnTimeline(idea,row,records){
  const need=row.source,stage=pnStage(idea,row),last=records[0];
  const failed=last&&['rejected','cancelled','withdrawn'].includes(last.status)&&stage==='missing';
  const ready=['ready','used'].includes(stage);
  const steps=[['Utworzona',resourceSubmissionInfo(idea,need).date||need.createdAt||need.date,true],
    [last?.offer?'Oferta':'Zapytanie',last?.createdAt||last?.date,!!last],
    [failed?(last.status==='rejected'?'Odmowa':'Anulowano'):ready?'Potwierdzenie':'Odpowiedź',last?.updatedAt||last?.acceptedAt,ready||failed,failed],
    ...(failed?[['Szukamy alternatywy',null,false]]:[]),['Zapewniona',need.fulfilledAt,ready],
    ...(stage==='used'?[['Wykorzystana',need.usedAt,true]]:[])];
  return `<ol class="pn-flow">${steps.map(([label,date,done,fail])=>`<li class="${fail?'failed':done?'done':''}"><i>${done?tbIcon(fail?'close':'check'):''}</i><b>${label}</b><small>${escHtml(pnDate(date))}</small></li>`).join('')}</ol>`;
}
function pnPhoto(row,term){
  const src=row&&rdPhotos(row)[0];
  return src?`<img class="pn-photo" src="${escAttr(src)}" alt="">`:resourceReferencePicture(term,row?.name||'');
}
function pnOpen(id,rid,cid){
  const idea=ideas.find(i=>i.id===id),need=idea?.materialResources?.find(n=>n.id===rid);
  const row=catalogResources.find(r=>r.id===cid&&rcVisible(r)&&!r.paused);
  if(!need||!row)return;
  if(!canManageProjectMembers(idea))return openCatalogResource(cid);
  if(rdBookable(row)&&!isPrivateIdeaDraft(idea)&&row.termId===need.termId){
    const day=need.neededFrom>=rcDay()?need.neededFrom.slice(0,10):rcDay();
    if(rdStates.get(row.id)?.edit)return toast('Dokończ zmianę rezerwacji w katalogu.','warn');
    rdStates.delete(row.id);
    Object.assign(rdState(row),{scope:'idea',target:String(id),linked:'need:'+rid,quantity:Number(need.quantity)||1,
      day,endDay:day,week:rdWeek(day),note:need.why||''});
    return openResourceReservation(cid);
  }
  Object.assign(resourceWorkspaceState(id),{catalogNeed:rid,from:need.neededFrom||'',to:need.neededTo||need.neededFrom||''});
  openResourceWorkspaceBooking(id,cid);
}


function pnMatches(need,term,records,mode){
  const skip=new Set(records.map(b=>b.catalogId).filter(Boolean));
  const title=duNorm(term?.name||need.name);
  const place=duNorm(need.location);
  return rcRows().filter(r=>!r.paused&&!skip.has(r.id)&&r.status!=='unavailable'&&!String(r.id).startsWith('library:'))
    .map(r=>{
      const exact=term?.id?term.id===r.termId:duNorm(r.name)===title;
      const related=title&&duNorm([r.displayName,r.name,...(r.tags||[])].join(' ')).includes(title);
      const nearby=place&&duNorm(r.location)===place;
      const score=(exact?10:related?6:0)+(nearby?2:0)+(r.status==='available'?1:0);
      return {r,score,exact,nearby};
    }).filter(({score,exact,nearby})=>score>=6&&(mode!=='exact'||exact)&&(mode!=='local'||nearby))
    .sort((a,b)=>b.score-a.score).map(item=>item.r);
}
function pnPrefs(id,rid,key,value){
  const pref='needs:'+rid;
  twStore(id,pref,{...twLoad(id,pref,{}),[key]:value});
  openIdea(id,true);
}
function pnDetail(root,idea,state,all){
  const pane=root.querySelector('.irw-detail'),row=all.find(r=>r.kind==='material'&&r.id===state.detailNeed);
  if(!pane||!row||state.createNeedOpen||state.catalogOpen||state.inlineNeedEdit?.id===row.id)return;
  const need=row.source,id=idea.id,args=twArgs(id,need.id),term=resourceDictionaryTerm(need);
  const records=[...pnBookings(idea,need),...(need.offers||[]).map(o=>({...o,status:o.state,offer:true}))]
    .sort((a,b)=>(+ideaDateTime(b.createdAt||b.date)||0)-(+ideaDateTime(a.createdAt||a.date)||0));
  const editable=canManageProjectMembers(idea);
  const head=pane.querySelector('.irw-detail-head');
  if(!head)return;
  pane.classList.add('pn-pane');
  head.innerHTML=`<div class="pn-path"><button onclick="pnBack(${id})">←　Potrzeby projektu</button> / <strong>${escHtml(need.name)}</strong></div>
    <div class="pn-hero">${resourceReferencePicture(term,need.name)}
      <div><h3>${escHtml(need.name)}</h3><p>${escHtml([DU_RESOURCE_TYPES[term?.resourceType||row.type]||'Zasób',term?.resourceCategory].filter(Boolean).join(' · '))}</p></div>
      ${pnStatus(idea,row)}<button class="pn-icon" aria-label="Opcje potrzeby" onclick="openResourceWorkspaceDetailOptions(${args},this)">${twIcon('dots')}</button>
    </div>${pnTimeline(idea,row,records)}`;
  if((state.detailTab||'overview')!=='overview')return;
  const body=pane.querySelector('.irw-detail-body');
  if(!body)return;
  const pref=twLoad(id,'needs:'+need.id,{}),mode=pref.match==='local'&&!need.location?'all':pref.match||'all';
  const matches=pnMatches(need,term,records,mode);
  const current=records.find(b=>['accepted','confirmed','issued','consumed','returned'].includes(b.status))||records[0];
  const resource=current&&catalogResources.find(r=>r.id===current.catalogId&&rcVisible(r));
  const received=current?.offer;
  const status=received?({accepted:'Przyjęta',rejected:'Odrzucona',withdrawn:'Wycofana'}[current.status]||'Oferta'):rdLabels[current?.status]||'';
  const date=[need.neededFrom,need.neededTo!==need.neededFrom&&need.neededTo].filter(Boolean).map(fmtDate).join(' – ');
  const facts=[['Ilość',Number(need.quantity||1)+' '+(need.unit||'szt.')],['Termin',date||'Do ustalenia'],['Czas',need.hours?need.hours+' godz.':'—'],['Lokalizacja',need.location||'Do ustalenia']];
  const selected=current?`<h4>${received?'Otrzymana oferta':'Wybrany zasób'}</h4>
    <button class="pn-picked" onclick="${received?'openMaterialOfferDetails('+twArgs(id,need.id,current.id)+')':resource?'openCatalogResource('+twArgs(resource.id)+')':'resourcePanelHistory('+args+')'}">
    ${pnPhoto(resource,term)}<span><b>${escHtml(resource?.displayTitle||current.resourceName||need.name)}</b>
    <small>${escHtml([current.person||resource?.owner,pnDate(current.createdAt||current.date)].filter(Boolean).join(' · '))}</small></span>
    <small>${escHtml(status)}</small>${received&&current.note?`<em>${escHtml(current.note)}</em>`:''}</button>`:'';
  const purpose=body.querySelector('.irw-reference-purpose')?.outerHTML||'';
  const links=[...body.querySelectorAll('.irw-reference-links,.irw-linked-funding')].map(n=>n.outerHTML).join('');
  const priorities=['Niski','Normalny','Wysoki'];
  const choices=[['all','Podobne'],['exact','Ten sam typ'],...(need.location?[['local','Ta sama lokalizacja']]:[])];
  body.innerHTML=`<div class="pn-columns">
    <div class="pn-spec">${selected}
      <h4>Wymagania potrzeby ${editable?`<button class="pn-icon" aria-label="Zaproponuj zmianę wymagań" onclick="startResourceInlineEdit(${args})">${tbIcon('edit')}</button>`:''}</h4>
      <dl>${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${escHtml(v)}</dd></div>`).join('')}</dl>
      <label class="pn-priority ch-fields">Mój priorytet<select onchange="pnPrefs(${args},'priority',this.value)">${priorities.map(p=>`<option ${p===(pref.priority||'Normalny')?'selected':''}>${p}</option>`).join('')}</select></label>
      <fieldset><legend>Zakres dopasowania</legend>${choices.map(([key,label])=>`<label><input type="radio" name="pn-match" ${key===mode?'checked':''} onchange="pnPrefs(${args},'match','${key}')">${label}</label>`).join('')}</fieldset>
      ${purpose||`<section class="irw-reference-purpose"><h4>Cel</h4><p>${escHtml(need.why||need.description||'—')}</p><p>${escHtml(need.requirements||'')}</p></section>`}${links}
    </div>
    <div class="pn-suggestions">
      <h4>${current?'Propozycje alternatyw':'Propozycje z katalogu'} <small>${matches.length}</small></h4>
      ${matches.slice(0,5).map(r=>`<article>
        <button class="pn-item" onclick="openCatalogResource(${twArgs(r.id)})">${pnPhoto(r,r.term||term)}
          <span><b>${escHtml(r.displayName||r.name)}</b><small>${escHtml(rcProvider(r).name)}</small>
          <small>${escHtml([r.location,...(r.tags||[]).slice(0,3)].filter(Boolean).join(' · '))}</small></span></button>
        ${editable?`<button class="pn-request" onclick="pnOpen(${twArgs(id,need.id,r.id)})">${rdBookable(r)?'Sprawdź termin':'Wyślij zapytanie'}</button>`:''}
      </article>`).join('')||'<p class="pn-empty">Brak pasujących propozycji. Możesz wyszukać inny zasób w katalogu.</p>'}
      <button class="pn-catalog" onclick="resourceWorkspaceShowCatalog(${args})">${twIcon('search')} Szukaj więcej zasobów</button>
      ${editable&&row.stage==='needs'?`<button class="pn-offer" onclick="openMaterialOfferModal(${args})">${resourceWorkspaceIcon('add')} Zaoferuj własny zasób</button>`:''}
    </div>
  </div>`;
  pane.querySelector(':scope > footer')?.remove();
}
function pnBack(id){
  Object.assign(resourceWorkspaceState(id),{listOnly:true,detailNeed:'',detailBudget:''});
  openIdea(id,true);
}

