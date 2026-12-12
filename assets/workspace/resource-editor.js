const reDraftModes=new Map();
let reEdit=null;
let reSection='';
let reErrors=[];
let reSaveFailed=false;

function reDraftKey(){return catalogResourceDraftKey()+'-entries';}
function reDrafts(){
  try{
    const rows=JSON.parse(localStorage.getItem(reDraftKey())||'[]');
    return Array.isArray(rows)?rows.filter(row=>row?.id&&!catalogResources.some(resource=>resource.id===row.id)): [];
  }catch{return [];}
}
function reWriteDrafts(rows){
  try{localStorage.setItem(reDraftKey(),JSON.stringify(rows));return true;}catch{return false;}
}
function reBlankDraft(){
  return {
    id:'resource-'+crypto.randomUUID(),termId:'',displayTitle:'',source:'community',owner:MY_NAME,
    offerer:MY_NAME,caretaker:MY_NAME,providerKey:'person:'+MY_NAME,sharing:'free',visibility:'organization',
    capacity:1,parameterValues:{},schedule:{mode:'always',exceptions:[]},approval:'owner',
    createdAt:new Date().toISOString(),addedBy:MY_NAME
  };
}
function reLegacyDraft(){
  try{
    const raw=localStorage.getItem(catalogResourceDraftKey());
    if(!raw)return null;
    const old=JSON.parse(raw);
    if(!old||!Object.values(old).some(value=>value!==''&&value!=null))return null;
    const term=duRecord(old.termId);
    return {...reBlankDraft(),...old,displayTitle:[term?.name||old.name,old.brand,old.model].filter(Boolean).join(' '),
      capacity:old.quantity||1,schedule:{mode:old.scheduleMode||'always',from:old.availableFrom,to:old.availableTo,
        days:old.days,start:old.weeklyStart,end:old.weeklyEnd,exceptions:[]}};
  }catch{return null;}
}
function reDraftHash(id,tab='overview'){return '#resources/new/'+encodeURIComponent(id)+(tab==='overview'?'':'/'+tab);}
function reOpenDraft(id){
  if(!reDrafts().some(row=>row.id===id))return;
  if(document.getElementById('s-resources')?.classList.contains('on'))rcRememberScroll();
  reDraftModes.delete(id);reSection='';reErrors=[];reSaveFailed=false;reEdit=null;
  setAppHash(reDraftHash(id));
  go('resource-new',null,null,{fromRoute:true});
}
function reCreateDraft(){
  const legacy=reLegacyDraft(),row=legacy||reBlankDraft();
  if(!reWriteDrafts([row,...reDrafts()]))return toast('Nie udało się utworzyć szkicu.','warn');
  if(legacy){try{localStorage.removeItem(catalogResourceDraftKey());}catch{}}
  reOpenDraft(row.id);
}
function reDraftCards(){
  const rows=reDrafts();
  if(!rows.length)return '';
  return `<section class="re-draft-list"><h2>Szkice</h2><div class="rc-cards">${rows.map(row=>`<article class="rc-card"><div class="rc-thumb">${rcImage(row,duRecord(row.termId))}</div><div><h2><button class="rc-card-link" type="button" data-id="${escAttr(row.id)}" onclick="reOpenDraft(this.dataset.id)">${escHtml(reTitle(row))}</button></h2><p>Prywatny szkic</p><button class="rd-text rc-card-action" type="button" data-id="${escAttr(row.id)}" onclick="reAskDelete(this.dataset.id)">Usuń szkic</button></div></article>`).join('')}</div></section>`;
}
function reAskDelete(id){
  const row=reDrafts().find(item=>item.id===id);if(!row)return;
  appModal(`<h3>Usunąć szkic?</h3><p>„${escHtml(reTitle(row))}” zostanie usunięty.</p><div class="app-modal-actions"><button class="inv-secondary" onclick="closeAppModal()">Anuluj</button><button class="inv-primary" data-id="${escAttr(id)}" onclick="reDeleteDraft(this.dataset.id)">Usuń szkic</button></div>`);
}
function reDeleteDraft(id){
  if(!reWriteDrafts(reDrafts().filter(row=>row.id!==id)))return toast('Nie udało się usunąć szkicu.','warn');
  reDraftModes.delete(id);closeAppModal();
  if(document.getElementById('s-resource-new')?.classList.contains('on')){rcSetMode('mine');go('resources',null,null,{replaceRoute:true});}
  else renderResourceCatalog();
}
function reTitle(row){
  return row.displayTitle||[duRecord(row.termId)?.name||row.name,row.brand,row.model].filter(Boolean).join(' ')||'Zasób bez nazwy';
}
function reDraftRow(){
  const route=parseAppRoute();
  return route.kind==='resource-draft'?reDrafts().find(row=>row.id===route.draftId):null;
}
function reContext(){
  if(document.getElementById('s-resource-new')?.classList.contains('on')){
    const draft=reDraftRow();return draft&&!reDraftModes.get(draft.id)?{row:draft,draft:true}:null;
  }
  const row=rdRow();
  return row&&rdEditor(row)&&reEdit?.row.id===row.id?reEdit:null;
}
function reSaveField(row,draft,render=true){
  if(draft){
    const rows=reDrafts();
    if(!rows.some(item=>item.id===row.id))return;
    if(!reWriteDrafts(rows.map(item=>item.id===row.id?row:item))){
      reSaveFailed=true;
      const status=document.getElementById('re-save-status');if(status)status.textContent='Nie zapisano zmiany';
      toast('Nie udało się zapisać zmiany szkicu.','warn');return;
    }
  }
  reSaveFailed=false;
  if(render)reRender();
  else{
    const status=document.getElementById('re-save-status');if(status)status.textContent=draft?'✓ Zapisano':'Zmiany do zapisania';
  }
}
function reRender(){
  if(document.getElementById('s-resource-new')?.classList.contains('on'))renderCatalogResourceForm();
  else renderCatalogResourceDetail();
}
function reInput(field,render=false){
  const ctx=reContext();if(!ctx)return;
  const {row,draft}=ctx,key=field.name;
  if(field.dataset?.temporal&&field.value&&!reValidTemporal(field.value,field.dataset.temporal)){
    field.setCustomValidity('Wpisz poprawną datę lub godzinę.');
    field.reportValidity();return;
  }
  if(field.dataset?.temporal)field.setCustomValidity('');
  if(key.startsWith('schedule.')){
    row.schedule||={mode:'always',exceptions:[]};
    row.schedule[key.slice(9)]=field.value;
  }else if(key==='source'){
    row.source=field.value;
    row.owner=row.source==='organization'?'Organizacja':row.owner&&row.owner!=='Organizacja'?row.owner:MY_NAME;
    row.approval=row.source==='community'?'owner':'automatic';
  }else if(key==='ownerApproval')row.approval=field.checked?'owner':'automatic';
  else row[key]=field.type==='checkbox'?field.checked:field.value;
  reSaveField(row,draft,render);
}
function reChoice(button){
  const choice=button.dataset.name;
  reInput({name:choice,value:button.dataset.value,type:'text'},true);
  [...document.querySelectorAll('.re-choice')].find(field=>field.querySelector('button')?.dataset.name===choice)?.querySelector('summary')?.focus();
}
function reArray(field){
  const ctx=reContext();if(!ctx)return;
  const form=field.closest('[data-re-array]'),values=[...form.querySelectorAll('input:checked')].map(input=>input.dataset.numeric?Number(input.value):input.value);
  const key=form.dataset.reArray;
  if(key==='days')ctx.row.schedule={...ctx.row.schedule,days:values};
  else ctx.row[key]=values;
  reSaveField(ctx.row,ctx.draft,false);
}
function reParameters(field){
  const ctx=reContext();if(!ctx)return;
  const term=duRecord(ctx.row.termId);if(!term)return;
  const parameter=term.parameters.find(item=>item.id===field.dataset.param);if(!parameter)return;
  const values=ctx.row.parameterValues||={};
  if(parameter.type==='multiple')values[parameter.id]=[...field.closest('fieldset').querySelectorAll('input:checked')].map(input=>input.value);
  else if(field.value==='')delete values[parameter.id];
  else values[parameter.id]=parameter.type==='number'?Number(field.value):parameter.type==='boolean'?field.value==='true':field.value;
  reSaveField(ctx.row,ctx.draft,false);
}
function reTermOptions(query){
  const normalized=duNorm(query);
  return rcResourceTerms().filter(term=>duNorm([term.name,term.definition,...(term.synonyms||[])].join(' ')).includes(normalized)).slice(0,12)
    .map(term=>`<button type="button" class="rc-term" data-id="${escAttr(term.id)}" onclick="rePickTerm(this.dataset.id)"><span class="rc-thumb">${rcImage({},term)}</span><span><b>${escHtml(term.name)}</b><small>${escHtml([rcTypes[rcType({},term)],term.definition].filter(Boolean).join(' · '))}</small></span></button>`).join('')||'<p>Brak pasujących pojęć.</p>';
}
function rePickTerm(id){
  const ctx=reContext(),term=rcResourceTerms().find(item=>item.id===id);if(!ctx||!term)return;
  const {row,draft}=ctx;
  if(row.termId!==id){
    const before=duRecord(row.termId);
    if(!row.displayTitle||row.displayTitle===before?.name)row.displayTitle=term.name;
    row.termId=id;
    row.parameterValues=Object.fromEntries(Object.entries(row.parameterValues||{}).filter(([key])=>term.parameters?.some(parameter=>parameter.id===key)));
  }
  reSection='';reSaveField(row,draft);
}
async function reFile(input,photo){
  const ctx=reContext(),file=input.files?.[0];if(!ctx||!file)return;
  if(file.size>2e6||photo&&!file.type.startsWith('image/'))return toast('Wybierz '+(photo?'zdjęcie':'plik')+' do 2 MB.','warn');
  try{
    const data=await fileAsData(file);
    if(!data)throw Error();
    const result=photo?await compactCompetencyIcon(data):data;
    const latest=reContext();
    if(!latest||latest.row.id!==ctx.row.id)return;
    const row=latest.row;
    if(photo){row.photo=result;row.photoFormat={x:0,y:0,zoom:100,background:''};}
    else row.attachments=[...(row.attachments||[]),{id:crypto.randomUUID(),name:file.name,data:result}];
    reSaveField(row,latest.draft);
  }catch{toast('Nie udało się wczytać pliku.','warn');}
}
function reCrop(field){
  const ctx=reContext();if(!ctx)return;
  const {row,draft}=ctx;
  row.photoFormat||={x:0,y:0,zoom:100,background:''};
  row.photoFormat[field.name]=field.name==='background'?field.value:Number(field.value);
  reSaveField(row,draft,false);
  const preview=document.getElementById('re-crop-preview');if(preview)preview.innerHTML=rcImage(row,duRecord(row.termId));
}
function reRemoveAttachment(id){
  const ctx=reContext();if(!ctx)return;
  ctx.row.attachments=(ctx.row.attachments||[]).filter(file=>file.id!==id);
  reSaveField(ctx.row,ctx.draft);
}
function reDownload(id){
  const row=rdRow();
  if(!row||!rcVisible(row)||row.paused&&!rcOwn(row)||row.sourceDocument&&!rcDocument(row))return;
  const file=row.attachments?.find(item=>item.id===id);
  if(file)downloadBoardCommentAttachment({dataset:{file:file.data,name:file.name}});
}
function reException(form){
  const ctx=reContext();if(!ctx)return;
  const {row,draft}=ctx,from=form.elements.from.value,to=form.elements.to.value;
  if(!reValidTemporal(from,'date')||!reValidTemporal(to,'date')||from>to)return toast('Wybierz poprawny zakres niedostępności.','warn');
  row.schedule||={mode:'always'};
  const kind=form.elements.available.checked?'available':'unavailable';
  const start=from+'T'+(form.elements.startTime.value||'00:00');
  const end=form.elements.endTime.value?to+'T'+form.elements.endTime.value:rdDayAdd(to,1)+'T00:00';
  if(!reValidTemporal(start,'datetime-local')||!reValidTemporal(end,'datetime-local')||start>=end)return toast('Godzina końcowa musi być późniejsza.','warn');
  row.schedule.exceptions=[...(row.schedule.exceptions||[]),{id:crypto.randomUUID(),kind,from:start,to:end}];
  reSaveField(row,draft);
}
function reRemoveException(id){
  const ctx=reContext();if(!ctx)return;
  ctx.row.schedule.exceptions=ctx.row.schedule.exceptions.filter(item=>item.id!==id);
  reSaveField(ctx.row,ctx.draft);
}
function reValidate(row,original){
  const term=rcResourceTerms().find(item=>item.id===row.termId);
  const type=rcType(row,term);
  const errors=[];
  const add=(section,text)=>errors.push([section,text]);
  if(!String(row.displayTitle||'').trim())add('title','Wpisz nazwę zasobu.');
  if(!term)add('term','Wybierz aktywne pojęcie słownikowe.');
  if(!row.owner)add('people','Wybierz właściciela.');
  if(!row.offerer||!row.providerKey)add('people','Wskaż, kto udostępnia zasób.');
  if(!rcProviderChoices().some(([key])=>key===row.providerKey)&&row.providerKey!==original?.providerKey)add('people','Wybierz udostępniającego, w którego imieniu możesz działać.');
  if(!rcEnabledTerms().some(([key])=>key===row.sharing))add('terms','Wybierz dostępny wariant warunków finansowych.');
  if(row.sharing==='paid'&&(!(Number(row.price)>0)||!Number.isFinite(Number(row.price))||!row.currency||!row.billingUnit?.trim()))add('terms','Podaj dodatnią kwotę, walutę i jednostkę rozliczeniową.');
  if(row.visibility==='restricted'&&!rcAudience(row).length)add('settings','Wybierz zespoły, które mogą zobaczyć zasób.');
  if(term){
    const source=rcSourceDocs().find(doc=>rcDocKey(doc)===row.sourceDocumentKey);
    if(type==='documentation'&&!source&&!(row.sourceDocument&&rcDocument(row))&&!row.attachments?.length)add('files','Wskaż dokument źródłowy lub dodaj załącznik.');
    if(source&&catalogResources.some(item=>item.id!==row.id&&item.sourceDocument?.ideaId===source.ideaId&&item.sourceDocument?.docId===source.docId))add('files','Ten dokument jest już udostępniony.');
    if(type==='digital'&&!/^https?:\/\//i.test(safeUserUrl(row.digitalUrl)||''))add('files','Podaj poprawny adres HTTP lub HTTPS.');
    if(['item','space','consumable','service'].includes(type)&&(!(Number(row.capacity)>0)||!Number.isFinite(Number(row.capacity))))add('facts','Podaj dostępną ilość większą od zera.');
    try{duValidateValues({...term,parameters:(term.parameters||[]).map(parameter=>({...parameter,required:false}))},row.parameterValues||{});}
    catch(error){add('facts',error.message);}
  }
  const schedule=row.schedule||{mode:'always'};
  if(schedule.mode==='weekly'&&(!schedule.days?.length||!schedule.start||!schedule.end||schedule.start>=schedule.end))add('schedule','Wybierz dni i prawidłowe godziny dostępności.');
  if(schedule.mode==='period'&&(!schedule.from||!schedule.to||schedule.from>=schedule.to))add('schedule','Podaj prawidłowy okres dostępności.');
  return errors;
}
function rePublishRow(row,original){
  const term=duRecord(row.termId),type=rcType(row,term),location=duRecord(row.locationTermId);
  const source=rcSourceDocs().find(doc=>rcDocKey(doc)===row.sourceDocumentKey);
  const capacity=Number(row.capacity)||1,unit=term.unit||'szt.';
  const personId=name=>members.find(person=>person.name===name)?.id??(name===MY_NAME?myProfile.id:null);
  const data={...row,displayTitle:row.displayTitle.trim(),name:term.name,type:rcTypes[type],resourceType:type,typeKey:type,
    category:term.resourceCategory||rcTypes[type],categoryKey:type,unit,capacity,
    quantity:original&&Number(original.capacity||1)===capacity&&original.unit===unit?original.quantity:capacity+' / '+capacity+' '+unit,
    location:location?.name||(row.remote?'Zdalnie':row.locationTermId?'':row.location||''),ownerId:personId(row.owner),caretakerId:personId(row.caretaker),offererId:personId(row.offerer),
    sourceDocument:type==='documentation'?(source?{ideaId:source.ideaId,docId:source.docId}:row.sourceDocument||null):null,
    audience:rcAudience(row),updated:TODAY};
  delete data.sourceDocumentKey;
  return data;
}
function reCommit(){
  const ctx=reContext();if(!ctx)return;
  const {row,draft}=ctx,original=draft?null:rdRow();
  reErrors=reValidate(row,original);
  if(reErrors.length){reFocusSection(reErrors[0][0]);return;}
  const values=rePublishRow(row,original);
  if(draft){
    const published={status:'available',statusLabel:'Dostępny',reservations:[],features:[],tags:[],review:'—',power:'—',accessories:'—',...values};
    rdLog(published,'parameters','Opublikowano zasób');
    catalogResources.unshift(published);
    if(!persistNow()){catalogResources.splice(catalogResources.indexOf(published),1);return;}
    reWriteDrafts(reDrafts());reDraftModes.delete(row.id);reSection='';reErrors=[];
    setAppHash(resourceHash(row.id),true);openCatalogResource(row.id,{fromRoute:true});
    toast('Zasób opublikowany.','ok');return;
  }
  const snapshot=duClone(original);
  Object.assign(original,values,{reservations:snapshot.reservations,resourceHistory:snapshot.resourceHistory||[],paused:snapshot.paused,status:snapshot.status,statusLabel:snapshot.statusLabel});
  rdLog(original,'parameters','Zmieniono informacje o zasobie');
  if(!rdPersist(original,snapshot)){
    Object.keys(original).filter(key=>!Object.hasOwn(snapshot,key)).forEach(key=>delete original[key]);
    return;
  }
  reEdit=null;reSection='';reErrors=[];reRender();toast('Zapisano zmiany zasobu.','ok');
}

function reChoiceField(key,label,options,value,action='reChoice(this)'){
  const selected=options.find(([id])=>String(id)===String(value))?.[1]||'Wybierz';
  return `<div class="re-choice-field"><span>${escHtml(label)}</span><details class="re-choice" onfocusout="if(!this.contains(event.relatedTarget))this.open=false" onkeydown="if(event.key==='Escape'){this.open=false;this.querySelector('summary').focus()}"><summary aria-label="${escAttr(label+': '+selected)}"><span class="re-choice-value">${escHtml(selected)}</span>${reChevron()}</summary><div>${options.map(([id,text])=>`<button type="button" aria-pressed="${String(id)===String(value)}" data-name="${escAttr(key)}" data-value="${escAttr(id)}" onclick="${action}">${escHtml(text)}</button>`).join('')}</div></details></div>`;
}
function reValidTemporal(value,type){
  if(type==='time')return /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
  const [day,time]=value.split('T');
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day&&
    (type==='date'?time===undefined:!!time&&reValidTemporal(time,'time'));
}
function reDateGrid(day){
  const first=(day||rcDay()).slice(0,7)+'-01',date=new Date(first+'T12:00Z');
  const pad=(date.getUTCDay()+6)%7;
  date.setUTCMonth(date.getUTCMonth()+1);
  const days=(date-Date.parse(first+'T12:00Z'))/86400000;
  return `<header><button type="button" aria-label="Poprzedni miesiąc" data-month="${first}" onclick="reDateMove(this,-1)">‹</button><b>${rdFormat(first,{month:'long',year:'numeric'})}</b><button type="button" aria-label="Następny miesiąc" data-month="${first}" onclick="reDateMove(this,1)">›</button></header>
  <div class="re-cal-days">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(label=>`<small>${label}</small>`).join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,index)=>{
    const value=rdDayAdd(first,index);return `<button type="button" class="unavailable" aria-pressed="${day===value}" data-day="${value}" onclick="reDatePick(this)">${index+1}</button>`;
  }).join('')}</div>`;
}
function reDateMove(button,offset){
  const date=new Date(button.dataset.month+'T12:00Z');date.setUTCMonth(date.getUTCMonth()+offset);
  const panel=button.closest('.re-cal');
  panel.innerHTML=reDateGrid(date.toISOString().slice(0,10));
  panel.querySelectorAll('header button')[offset<0?0:1]?.focus();
}
function reDatePick(button){
  const booking=button.closest('[data-booking-date]');
  if(booking){
    const state=rdState(),day=button.dataset.day,field=booking.dataset.bookingDate;
    if(field==='endDay'){
      if(day<state.day)return toast('Zakończenie nie może przypadać przed początkiem.','warn');
      state.to=state.to?rdEnd(day,rdClock(state.to)):'';
    }
    rdChange(field,day,true);
    document.querySelector(`[data-booking-date="${field}"] summary`)?.focus();
    return;
  }
  const panel=button.closest('.re-date-picker'),details=panel.querySelector('details'),input=panel.querySelector('input');
  input.value=button.dataset.day+(input.dataset.temporal==='datetime-local'?'T'+(input.value.split('T')[1]||'09:00'):'');
  input.dispatchEvent(new Event('change',{bubbles:true}));details.open=false;input.focus();
}
function reTemporalField(key,label,type,value,change='reInput(this)'){
  const placeholder={date:'RRRR-MM-DD',time:'GG:MM','datetime-local':'RRRR-MM-DDTGG:MM'}[type];
  const attrs=`name="${key}" aria-label="${escAttr(label)}" data-temporal="${type}" value="${escAttr(value||'')}" placeholder="${placeholder}" onchange="${change}"`;
  if(type==='time')return `<label class="re-field">${escHtml(label)}<input type="text" ${attrs}></label>`;
  return `<div class="re-field"><span>${escHtml(label)}</span><div class="re-date-picker"><input type="text" ${attrs}><details onfocusout="if(!this.contains(event.relatedTarget))this.open=false"><summary aria-label="Otwórz kalendarz · ${escAttr(label)}">${IC.cal}</summary><div class="re-cal">${reDateGrid(reValidTemporal(value||'',type)?value.slice(0,10):'')}</div></details></div></div>`;
}
function reField(row,key,label,type='text',extra=''){
  if(['date','time','datetime-local'].includes(type))return reTemporalField(key,label,type,row[key]);
  return `<label class="re-field">${escHtml(label)}<input name="${key}" type="${type}" value="${escAttr(row[key]??'')}" ${extra} oninput="reInput(this)"></label>`;
}
function reArea(row,key,label){
  return `<label class="re-field">${label}<textarea name="${key}" rows="4" oninput="reInput(this)">${escHtml(row[key]||'')}</textarea></label>`;
}
function rePencil(key,label='Edytuj'){
  return `<button type="button" class="re-pencil" aria-label="${label}" onclick="reFocusSection('${key}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6 3 3m-12 9 1-4L17 4a2 2 0 0 1 3 3L10 17l-4 1Z"/></svg></button>`;
}
function reFocusSection(section){
  if(!reContext())return;
  reSection=reSection===section&&!reErrors.length?'':section;
  const tab=section==='settings'?'settings':section==='schedule'?'availability':'overview';
  const ctx=reContext();
  if(ctx.draft){
    setAppHash(reDraftHash(ctx.row.id,tab),true);
  }else catalogResourceDetailTab=tab;
  reRender();
  const target=document.getElementById('re-edit-'+section);
  target?.scrollIntoView?.({block:'nearest'});
  target?.querySelector('input,textarea,summary,button')?.focus({preventScroll:true});
}
function reEditFields(key,body){
  return reSection===key?`<div class="re-edit-fields" id="re-edit-${key}">${body}<button class="rd-text" type="button" onclick="reSection='';reRender()">Gotowe</button></div>`:'';
}
function reText(text){return escHtml(text||'').replace(/\r?\n/g,'<br>');}
function reParameterFields(row,term){
  return (term?.parameters||[]).map(parameter=>{
    const value=row.parameterValues?.[parameter.id];
    const label=[parameter.name,parameter.unit].filter(Boolean).join(' · ');
    const data=`data-param="${escAttr(parameter.id)}"`;
    const action='reParameters(this);this.closest("details").open=false;this.closest("details").querySelector(".re-choice-value").textContent=this.textContent';
    if(parameter.type==='multiple')return `<fieldset><legend>${escHtml(label)}</legend>${(parameter.options||[]).map(option=>`<label class="rc-check"><input type="checkbox" ${data} value="${escAttr(option)}" ${value?.includes?.(option)?'checked':''} onchange="reParameters(this)">${escHtml(option)}</label>`).join('')}</fieldset>`;
    if(parameter.type==='boolean'||parameter.type==='single')return reChoiceField(parameter.id,label,parameter.type==='boolean'?[['','Pomiń'],['true','Tak'],['false','Nie']]:[['','Pomiń'],...(parameter.options||[]).map(option=>[option,option])],value,`this.dataset.param=this.dataset.name;${action.replaceAll('"','&quot;')}`);
    return `<label class="re-field">${escHtml(label)}<input ${data} type="${parameter.type==='number'?'number':'text'}" step="any" value="${escAttr(value??'')}" oninput="reParameters(this)"></label>`;
  }).join('');
}
function reTerms(row,editing){
  const shown=rcTerms[row.sharing||'free']||'';
  const price=row.sharing==='paid'&&row.price?`${row.price} ${row.currency||'PLN'} / ${row.billingUnit||''}`:'';
  return `<section class="re-section"><header><h2>Warunki udostępniania</h2>${shown?`<span class="re-term-badge">${escHtml(shown)}</span>`:''}${editing?rePencil('terms','Edytuj warunki udostępniania'):''}</header>
  ${price?`<p><b>${escHtml(price)}</b></p>`:''}${[row.conditions,row.requirements,row.leadTime].filter(Boolean).map(text=>`<p>${reText(text)}</p>`).join('')}
  ${editing?reEditFields('terms',reChoiceField('sharing','Warunki finansowe',rcEnabledTerms(),row.sharing)+(row.sharing==='paid'?reField(row,'price','Kwota','number','min="0" step="0.01"')+reChoiceField('currency','Waluta',[['PLN','PLN'],['EUR','EUR'],['USD','USD']],row.currency)+reField(row,'billingUnit','Jednostka rozliczeniowa'):'')+reArea(row,'conditions','Szczegóły warunków')+reArea(row,'requirements','Dodatkowe wymagania')+reField(row,'leadTime','Czas realizacji')):''}</section>`;
}
function rePeople(row,editing){
  const provider=rcProvider(row),roles=new Map();
  const entries=[['Właściciel',rdResourceOwner(row),row.ownerId],['Udostępnia',provider.name,provider.kind==='person'?row.offererId:null],['Opiekun',rdResourceCaretaker(row),row.caretakerId]];
  for(const [label,name,id] of entries){
    if(!name)continue;
    const entry=roles.get(name)||{labels:[],id:name==='Organizacja'?null:id};
    entry.labels.push(label);roles.set(name,entry);
  }
  const people=[...roles];
  const names=[...new Set([MY_NAME,...members.map(person=>person.name),row.owner,row.offerer,row.caretaker].filter(Boolean))].map(name=>[name,name]);
  const providers=rcProviderChoices();
  if(row.providerKey&&!providers.some(([key])=>key===row.providerKey))providers.unshift([row.providerKey,provider.name]);
  return people.length||editing?`<section class="re-section re-people"><div>${people.map(([name,entry])=>`<div><small>${entry.labels.join(' · ')}</small><b>${rdPerson(name,entry.id)}</b></div>`).join('')}${editing?rePencil('people','Edytuj osoby i własność'):''}</div>${editing?reEditFields('people',reChoiceField('source','Własność',Object.entries(rcSources),row.source)+reChoiceField('owner','Właściciel',names,row.owner)+reChoiceField('providerKey','Udostępnia w imieniu',providers,row.providerKey)+reChoiceField('offerer','Osoba oferująca',names,row.offerer)+reChoiceField('caretaker','Opiekun',names,row.caretaker)):''}</section>`:'';
}
function reFiles(row,editing,preview){
  const files=row.attachments||[];
  const source=row.sourceDocument||row.sourceDocumentKey;
  if(!editing&&!files.length&&!source&&!row.digitalUrl)return '';
  const docs=rcSourceDocs().map(doc=>[rcDocKey(doc),doc.label]);
  return `<section class="re-section"><header><h2>Dokumenty i załączniki</h2>${editing?rePencil('files','Edytuj dokumenty i załączniki'):''}</header>
    ${source?`<p><button class="rd-text" ${preview?'disabled':''} type="button" onclick="rcAction('${escAttr(row.id)}')">Otwórz dokument źródłowy</button></p>`:''}
    ${/^https?:\/\//i.test(safeUserUrl(row.digitalUrl)||'')?`<p>${preview?'Otwórz zasób cyfrowy':`<a href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank">Otwórz zasób cyfrowy</a>`}</p>`:''}
    ${files.map(file=>`<p><button class="rd-text" type="button" data-id="${escAttr(file.id)}" ${preview?'disabled':''} onclick="reDownload(this.dataset.id)">${escHtml(file.name)}</button>${editing?` <button type="button" class="rd-text" data-id="${escAttr(file.id)}" onclick="reRemoveAttachment(this.dataset.id)">Usuń</button>`:''}</p>`).join('')}
    ${editing?reEditFields('files',(rcType(row,duRecord(row.termId))==='documentation'?reChoiceField('sourceDocumentKey','Dokument źródłowy',[['','Wybierz dokument'],...docs],row.sourceDocumentKey):'')+(rcType(row,duRecord(row.termId))==='digital'?reField(row,'digitalUrl','Adres zasobu cyfrowego','url'):'')+'<label class="re-field">Dodaj załącznik<input type="file" onchange="reFile(this,false)"></label>'):''}</section>`;
}
function reOverview(row,editing,preview){
  const term=duRecord(row.termId);
  const location=[...new Set([(duRecord(row.locationTermId)?.name||row.location),row.locationDetail].filter(Boolean))].join(' · ');
  const places=dictionaryEntries().filter(item=>['city','region'].includes(item.category)&&item.status==='active').map(item=>[item.id,item.name]);
  const photo=editing?`<div class="re-photo"><button type="button" class="rd-main-photo" aria-label="Edytuj zdjęcie" onclick="reFocusSection('photo')"><span class="rc-thumb">${rcImage(row,term)}</span><span class="re-camera"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 6l1-2h6l1 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/></svg></span></button></div>`:preview?`<div class="rc-thumb re-photo">${rcImage(row,term)}</div>`:rdGallery(row);
  return `${editing?`<section class="re-dictionary"><button type="button" class="inv-secondary" onclick="reFocusSection('term')">${term?escHtml(term.name):'Wybierz pojęcie ze słownika'}</button>${reEditFields('term',`<label class="idea-skill-search re-field">${catalogResourceIcon('search')}<input type="search" aria-label="Szukaj pojęcia słownikowego" placeholder="Nazwa, definicja lub synonim…" oninput="this.parentElement.nextElementSibling.innerHTML=reTermOptions(this.value)"></label><div class="re-term-options">${reTermOptions('')}</div>`)}</section>`:''}
    <div class="re-intro">
      ${photo}
      <div class="re-intro-copy">${editing?rePencil('description','Edytuj opis i lokalizację'):''}
      ${row.description?`<p>${reText(row.description.length>330?row.description.slice(0,330).replace(/\s+\S*$/,'')+'…':row.description)}</p>`:editing?'<p>Dodaj opis zasobu</p>':''}
      ${location?`<p class="re-location">${catalogResourceIcon('pin')} <b>${escHtml(location)}</b></p>`:''}
      </div>
      ${row.description?.length>330?`<details class="re-long-description re-disclosure"><summary>${reChevron()} Pokaż więcej</summary><p>${reText(row.description)}</p></details>`:''}
    </div>
    ${editing?reEditFields('photo',`<label class="re-field">Zdjęcie<input type="file" accept="image/*" onchange="reFile(this,true)"></label>${row.photo?`<div class="rc-thumb re-crop-preview" id="re-crop-preview">${rcImage(row,term)}</div>${[['zoom','Przybliżenie',25,250],['x','Przesunięcie poziome',-100,100],['y','Przesunięcie pionowe',-100,100]].map(([key,title,min,max])=>`<label class="re-field">${title}<input type="range" min="${min}" max="${max}" name="${key}" value="${row.photoFormat?.[key]??(key==='zoom'?100:0)}" oninput="reCrop(this)"></label>`).join('')}<label class="re-field">Tło kadru<input type="color" name="background" value="${escAttr(row.photoFormat?.background||'#ffffff')}" oninput="reCrop(this)"></label>`:''}`)+reEditFields('description',reArea(row,'description','Opis')+reChoiceField('locationTermId','Miasto lub region',[['','Bez lokalizacji'],...places],row.locationTermId)+reField(row,'locationDetail','Szczegóły lokalizacji')+(rcType(row,term)==='service'?`<label class="rc-check"><input type="checkbox" name="remote" ${row.remote?'checked':''} onchange="reInput(this)"> Usługa zdalna</label>`:'')):''}
    ${rePeople(row,editing)}
    ${reTerms(row,editing)}
    ${reFactsSection(row,term,editing)}
    ${reFiles(row,editing,preview)}`;
}
function reFactsSection(row,term,editing){
  const facts=rdFacts(row);
  if(!editing&&!facts&&(!row.condition||row.condition==='—'))return '';
  const form=reParameterFields(row,term)+reField(row,'accessories','Wyposażenie')+reField(row,'condition','Stan techniczny')+
    (rcType(row,term)==='item'?reField(row,'brand','Marka')+reField(row,'model','Model')+reField(row,'code','Numer inwentarzowy'):'')+
    (['item','space','consumable','service'].includes(rcType(row,term))?reField(row,'capacity','Dostępna ilość','number','min="0.01" step="any"'):'');
  return `<section class="re-section re-facts"><header><h2>Parametry i wyposażenie</h2>${editing?rePencil('facts','Edytuj parametry i wyposażenie'):''}</header>${facts}${editing?reEditFields('facts',form):''}</section>`;
}

const reScheduleLabels={always:'Dostępność stała',period:'Wybrany okres',weekly:'Dostępność cykliczna',negotiable:'Do uzgodnienia'};
function reSchedule(row){
  const schedule=row.schedule||{mode:'always',exceptions:[]};
  const dayNames=['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
  const availabilityFields=reChoiceField('schedule.mode','Tryb dostępności',Object.entries(reScheduleLabels),schedule.mode);
  const fields=schedule.mode==='weekly'?`<fieldset data-re-array="days"><legend>Dni tygodnia</legend>${[1,2,3,4,5,6,0].map(day=>`<label class="rc-check"><input type="checkbox" value="${day}" data-numeric="1" ${schedule.days?.includes(day)?'checked':''} onchange="reArray(this)">${dayNames[day]}</label>`).join('')}</fieldset>`+
    reField({'schedule.start':schedule.start},'schedule.start','Od godziny','time')+reField({'schedule.end':schedule.end},'schedule.end','Do godziny','time'):
    schedule.mode==='period'?reField({'schedule.from':schedule.from},'schedule.from','Początek okresu','datetime-local')+reField({'schedule.to':schedule.to},'schedule.to','Koniec okresu','datetime-local'):'';
  return `<section class="re-right-card"><h2>${IC.cal} Zasady rezerwacji</h2>
    <label class="re-switch"><span>Wymagaj zgody właściciela</span><input type="checkbox" role="switch" name="ownerApproval" ${row.approval==='owner'?'checked':''} onchange="reInput(this,true)"></label>
    ${row.approval==='caretaker'||row.approval==='team'?`<p>Obecnie zatwierdza ${row.approval==='team'?'wskazany zespół':'opiekun'}.</p>`:''}
    <section class="re-section"><header><h2>Dostępność</h2>${rePencil('schedule','Edytuj dostępność')}</header><p><b>${escHtml(reScheduleLabels[schedule.mode]||reScheduleLabels.always)}</b></p>
    ${schedule.mode==='weekly'?`<p>${escHtml((schedule.days||[]).map(day=>dayNames[day]).join(', '))} · ${escHtml(schedule.start||'')}–${escHtml(schedule.end||'')}</p>`:''}
    ${schedule.mode==='period'?`<p>${escHtml(schedule.from||'')} – ${escHtml(schedule.to||'')}</p>`:''}
    ${reEditFields('schedule',availabilityFields+fields+`<h3>Wyjątki dostępności</h3>${(schedule.exceptions||[]).map(item=>`<p>${item.kind==='available'?'Dostępny':'Niedostępny'} · ${escHtml(item.from.replace('T',' '))} – ${escHtml(item.to.replace('T',' '))} <button type="button" class="rd-text" data-id="${escAttr(item.id)}" onclick="reRemoveException(this.dataset.id)">Usuń</button></p>`).join('')}<form class="re-field" onsubmit="event.preventDefault();reException(this)">${reTemporalField('from','Pierwszy dzień','date','','')}${reTemporalField('to','Ostatni dzień','date','','')}${reTemporalField('startTime','Od godziny','time','','')}${reTemporalField('endTime','Do godziny','time','','')}<label class="rc-check"><input name="available" type="checkbox"> Dostępny w tym terminie</label><button class="inv-secondary" type="submit">Dodaj wyjątek</button></form>`)}</section>
  </section>`;
}
function reSettings(row,editing){
  if(!editing)return `<div class="rd-actions"><button class="inv-secondary" onclick="editCatalogResource('${escAttr(row.id)}')">Edytuj zasób</button>${rdBookable(row)?'<button class="inv-secondary" onclick="rdSettings()">Zaawansowane ustawienia rezerwacji</button>':''}<button class="inv-secondary" onclick="rcToggleSharing('${escAttr(row.id)}');renderCatalogResourceDetail()">${row.paused?'Wznów':'Wstrzymaj'} udostępnianie</button></div>`;
  return `<section class="re-section"><h2>Widoczność</h2><div class="re-edit-fields" id="re-edit-settings">${reChoiceField('visibility','Kto widzi zasób',[['organization','Cała organizacja'],['restricted','Wybrane zespoły lub okręgi']],row.visibility)}
  ${row.visibility==='restricted'?`<fieldset data-re-array="audience"><legend>Zespoły i okręgi</legend>${projectTeams.filter(team=>!team.draft).map(team=>`<label class="rc-check"><input type="checkbox" value="${escAttr(team.id)}" ${row.audience?.includes(team.id)?'checked':''} onchange="reArray(this)">${escHtml(team.name)}</label>`).join('')}</fieldset>`:''}</div></section>`;
}
function reRelatedIdeas(row){
  const ids=new Set(rdBookings(row).filter(item=>item.scope==='idea'&&rdMayRead(row,item)).map(item=>String(item.target)));
  return (ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&!projectIsArchived(idea)&&(ids.has(String(idea.id))||(idea.resourceReservations||[]).some(item=>item.catalogId===row.id&&rdMayRead(row,item)))).map(idea=>`<p><a href="#idea/${encodeURIComponent(idea.id)}">${escHtml(idea.title)}</a></p>`).join(''))||rdEmpty('idea','Brak powiązanych pomysłów','Powiąż zasób z pomysłem podczas rezerwacji.',rdBookable(row)?'Powiąż z pomysłem':'Porozmawiaj o zasobie',rdBookable(row)?'reLinkIdea()':'rdChat()');
}
function reLinkIdea(){
  const state=rdState();state.detailsOpen=true;
  if(rdTargets('idea').length)rdChange('scope','idea');
  rdTab('availability');
}
function reChevron(){
  return '<svg class="re-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
}
function reMoveMonth(offset){
  const state=rdState(),month=new Date((state.overviewMonth||state.day.slice(0,7))+'-01T12:00Z');
  month.setUTCMonth(month.getUTCMonth()+offset);
  state.overviewMonth=month.toISOString().slice(0,7);
  renderCatalogResourceDetail();
  document.querySelector(`[data-re-month="${offset}"]`)?.focus();
}
function rePickBookingDay(day){
  if(!rdRow())return;
  rdSelect(day);
  document.querySelector(`[data-re-day="${day}"]`)?.focus();
}
function reMinutes(time){const [hours,minutes]=time.split(':').map(Number);return hours*60+minutes;}
function reHour(minute){return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');}
function reTimeChoice(button){
  const state=rdState(),{name,value}=button.dataset;
  const day=name==='to'?state.endDay||state.day:state.day;
  const valueAt=rdEnd(day,value);
  if(name==='from'&&state.to&&valueAt>=state.to)state.to='';
  rdChange(name,valueAt,true);
  document.querySelector(`.re-hours details[data-field="${name}"] summary`)?.focus();
}
function reTimeControls(state){
  return `<div class="re-hours">${[['from','Od'],['to','Do']].map(([key,label])=>{
    const value=rdClock(state[key]);
    const sameDay=!state.endDay||state.endDay===state.day;
    const start=rdClock(state.from);
    const slots=Array.from({length:48},(_,index)=>reHour(index*30)).filter(time=>key==='from'||!sameDay||!start||time>start);
    const times=[...new Set([...slots,value].filter(Boolean))].sort();
    return reChoiceField(key,label,times.map(time=>[time,time]),value,'reTimeChoice(this)').replace('class="re-choice"','class="re-choice" data-field="'+key+'"');
  }).join('')}</div>`;
}
function reBookingDate(key,label,day,fallback=day){
  return `<div class="re-date-option"><span>${label}</span><details class="re-disclosure" data-booking-date="${key}" onkeydown="if(event.key==='Escape'){event.preventDefault();this.open=false;this.querySelector('summary').focus()}"><summary aria-label="${escAttr(label)}">${reChevron()} ${day?rdFormat(day,{day:'numeric',month:'long',year:'numeric'}):'Wybierz dzień'}</summary><div class="re-cal">${reDateGrid(day||fallback)}</div></details></div>`;
}
function reSmallCalendar(row){
  const state=rdState(row),start=(state.overviewMonth||state.day.slice(0,7))+'-01',month=new Date(start+'T12:00Z');
  const pad=(month.getUTCDay()+6)%7;
  month.setUTCMonth(month.getUTCMonth()+1);
  const days=(month-Date.parse(start+'T12:00Z'))/86400000;
  return `<div class="re-cal"><header><button type="button" data-re-month="-1" aria-label="Poprzedni miesiąc" onclick="reMoveMonth(-1)">‹</button><b>${rdFormat(start,{month:'long',year:'numeric'})}</b><button type="button" data-re-month="1" aria-label="Następny miesiąc" onclick="reMoveMonth(1)">›</button></header>
   <div class="re-cal-days">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,index)=>{
    const day=rdDayAdd(start,index),slots=rdSlots(row,day);
    const hasGap=rdOccurrences(row,day).length||slots.some(slot=>slot.capacity<(Number(row.capacity)||1))||slots.length>1;
    const status=!slots.length?'unavailable':hasGap?'partial':'available';
    const title={available:'Dostępny',partial:'Częściowo dostępny',unavailable:'Niedostępny'}[status];
    return `<button type="button" class="${status}" aria-pressed="${day===state.day}" aria-current="${day===rcDay()?'date':'false'}" aria-label="${rdFormat(day,{day:'numeric',month:'long'})}, ${title}" data-re-day="${day}" onclick="rePickBookingDay(this.dataset.reDay)">${index+1}</button>`;
   }).join('')}</div>
   <div class="re-cal-legend"><span class="available">Dostępny</span><span class="partial">Częściowo dostępny</span><span class="unavailable">Niedostępny</span></div></div>`;
}
function reRight(row,editing,preview,tab){
  const type=rcType(row,duRecord(row.termId));
  if(editing)return (!row.termId||rdBookable(row)||['service','consumable'].includes(type))?reSchedule(row):'';
  if((!preview||row.termId)&&rdBookable(row)&&(row.schedule?.mode!=='negotiable'||row.schedule.exceptions?.some(item=>item.kind==='available'))&&!row.paused){
    return `<section class="re-right-card" ${preview?'inert':''}><h2>${IC.cal} Rezerwacja</h2>${tab==='availability'?'':reSmallCalendar(row)}${rdPanel(row,tab!=='availability')}</section>`;
  }
  if(row.paused)return '<section class="re-right-card"><h2>Udostępnianie wstrzymane</h2></section>';
  const labels={service:'Zapytaj o usługę',consumable:'Zgłoś zapotrzebowanie',documentation:'Otwórz dokument źródłowy'};
  const action=row.schedule?.mode==='negotiable'?'Zapytaj o termin':labels[type];
  if(type==='digital'&&/^https?:\/\//i.test(safeUserUrl(row.digitalUrl)||''))return `<section class="re-right-card"><h2>Dostęp cyfrowy</h2><a class="inv-primary" ${preview?'aria-disabled="true"':`href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank"`}>Otwórz zasób</a></section>`;
  if(!action||type==='documentation'&&!row.sourceDocument&&!row.sourceDocumentKey)return '';
  return `<section class="re-right-card"><h2>${type==='documentation'?'Dokumentacja':'Dostępność'}</h2><button class="inv-primary" type="button" ${preview?'disabled':''} onclick="${row.schedule?.mode==='negotiable'?'rdChat()':type==='documentation'?`rcAction('${escAttr(row.id)}')`:`openResourceReservation('${escAttr(row.id)}')`}">${action}</button></section>`;
}

function reSwitchPreview(id){
  reDraftModes.set(id,!reDraftModes.get(id));
  reSection='';reErrors=[];reRender();
  document.getElementById('re-preview-toggle')?.focus();
}
function reTab(tab,draft){
  if(draft){
    const row=reDraftRow();if(!row)return;
    setAppHash(reDraftHash(row.id,tab));reSection='';reRender();window.scrollTo(0,0);
  }else{
    reSection='';rdTab(tab);
  }
}
function reHeading(row,draft,editing,preview,sectionTitle){
  const toolbar=draft?`<div class="re-draft-bar"><span class="re-draft-badge">Szkic</span><small role="status" id="re-save-status">${reSaveFailed?'Nie zapisano zmiany':'✓ Zapisano'}</small><div class="re-toolbar-actions">
    <button class="inv-secondary" type="button" id="re-preview-toggle" data-id="${escAttr(row.id)}" onclick="reSwitchPreview(this.dataset.id)">${preview?'Wróć do edycji':'Podgląd'}</button>
    ${editing?'<button type="button" class="inv-primary" onclick="reCommit()">Opublikuj zasób</button>':''}
    <button class="rd-text" type="button" data-id="${escAttr(row.id)}" onclick="reAskDelete(this.dataset.id)">Usuń szkic</button></div></div>`:
    editing?`<div class="re-draft-bar"><small role="status" id="re-save-status">Edycja zasobu</small><div class="re-toolbar-actions"><button type="button" class="inv-secondary" onclick="reEdit=null;reErrors=[];reSection='';reRender()">Anuluj</button><button type="button" class="inv-primary" onclick="reCommit()">Zapisz zmiany</button></div></div>`:'';
  const actions=!draft&&!editing?`${rdBadge(row)}${rdEditor(row)?`<button class="re-pencil" type="button" aria-label="Edytuj zasób" onclick="editCatalogResource('${escAttr(row.id)}')">✎</button>`:''}`:'';
  if(sectionTitle)return toolbar+`<header class="re-subpage-heading">
    <div class="re-resource-context"><span class="rc-thumb" aria-hidden="true">${rcImage(row,duRecord(row.termId))}</span><span>${escHtml(reTitle(row))}</span></div>
    <div class="rd-heading re-title"><h1>${escHtml(sectionTitle)}</h1>${actions}</div>
  </header>`;
  return toolbar+`<header class="rd-heading re-title"><h1>${escHtml(reTitle(row))}</h1>${editing?rePencil('title','Edytuj nazwę zasobu'):actions}</header>${editing?reEditFields('title',reField(row,'displayTitle','Nazwa zasobu')):''}`;
}
let reBookingObserver=null;
function reRenderLayout(host,row,{draft=false,editing=false,preview=false,tab='overview'}={}){
  const type=rcType(row,duRecord(row.termId)),manage=!preview&&(editing||!draft&&rdEditor(row));
  const bookable=(!draft||row.termId)&&rdBookable(row)||editing&&!row.termId;
  const tabs=[['overview','Przegląd','box']];
  if(bookable||editing&&['service','consumable'].includes(type))tabs.push(['availability','Dostępność','calendar']);
  if(!draft){
    if(bookable||['service','consumable'].includes(type))tabs.push(['reservations','Rezerwacje','calendar']);
    tabs.push(['ideas','Powiązane pomysły','idea'],['opinions','Opinie','opinion'],['history','Historia','clock']);
  }
  if(manage)tabs.push(['settings','Ustawienia','settings']);
  const activeTab=tabs.find(([key])=>key===tab)||tabs[0];
  tab=activeTab[0];
  const reviews=!draft?catalogReviewsFor(row):[];
  const average=reviews.length?catalogRatingLabel(reviews.reduce((sum,item)=>sum+Number(item.rating||0),0)/reviews.length):'';
  const content={
    overview:()=>reOverview(row,editing,preview),
    availability:()=>editing?'<p>Godziny i wyjątki ustawisz w panelu zasad rezerwacji.</p>':rdAvailability(row),
    reservations:()=>rdHistory(row,true),
    ideas:()=>reRelatedIdeas(row),
    opinions:()=>catalogResourceOpinionsViewV2(row,{showHeading:false}),
    history:()=>rdHistory(row),
    settings:()=>reSettings(row,editing)
  };
  const right=['overview','availability'].includes(tab)
    ? reRight(row,editing,preview,tab)
    : '';
  const errors=editing&&reErrors.length?`<section class="re-errors" role="alert"><b>Uzupełnij informacje przed zapisem</b><ul>${reErrors.map(([key,message])=>`<li><button type="button" class="rd-text" onclick="reFocusSection('${key}')">${escHtml(message)}</button></li>`).join('')}</ul></section>`:'';
  const previousRail=host.querySelector('.re-right');
  const railScroll=previousRail?.dataset.resourceId===row.id?previousRail.scrollTop:0;
  host.innerHTML=`<div class="rd-resource re-layout${right?'':' re-no-aside'}"><nav class="idea-section-nav" aria-label="Sekcje zasobu">${tabs.map(([key,label,icon])=>`<button class="idea-section-link ${key===tab?'on':''}" type="button" ${key===tab?'aria-current="page"':''} onclick="reTab('${key}',${draft})"><span aria-hidden="true">${icon==='calendar'?IC.cal:catalogResourceIcon(icon)}</span>${label}${key==='opinions'&&average?` <small>${average} ★</small>`:''}</button>`).join('')}</nav>
  <div class="re-main">${reHeading(row,draft,editing,preview,tab==='overview'?'':activeTab[1])}${errors}${content[tab]()}</div>
  ${right?`<aside class="re-right" data-resource-id="${escAttr(row.id)}" aria-label="${editing?'Zasady dostępności':'Dostępność i rezerwacje'}">${right}</aside>`:''}${!draft&&!editing&&right.includes('id="rd-booking-submit"')?`<button type="button" class="re-booking-jump inv-primary" onclick="document.getElementById('rd-booking-submit')?.scrollIntoView({block:'center'});document.getElementById('rd-booking-submit')?.focus({preventScroll:true})">Przejdź do rezerwacji</button>`:''}</div>`;
  const rail=host.querySelector('.re-right');
  if(rail&&railScroll)rail.scrollTop=railScroll;
  reBookingObserver?.disconnect();
  const submit=host.querySelector('#rd-booking-submit'),jump=host.querySelector('.re-booking-jump');
  if(submit&&jump){
    reBookingObserver=new IntersectionObserver(([entry])=>{jump.hidden=entry.isIntersecting;},{threshold:0.65});
    reBookingObserver.observe(submit);
  }
  if(!draft){
    rdUpdateStatus();rdCheckWatches(rdRow());
    const week=host.querySelector('.rd-week-scroll'),state=rdState(row);
    if(week){
      const chosen=state.from&&state.from.slice(0,10)>=state.week&&state.from.slice(0,10)<=rdDayAdd(state.week,6)?reMinutes(rdClock(state.from)):state.day===rcDay()?rdNowMinutes():8*60;
      week.scrollTop=state.scrollToSelection||state.weekScroll==null?Math.max(0,(chosen/60-1)*36):state.weekScroll;
      state.scrollToSelection=false;
    }
    week?.addEventListener('scroll',()=>{state.weekScroll=week.scrollTop;},{passive:true});
  }
}

openCatalogResourceForm=reCreateDraft;
saveCatalogResource=reCommit;
renderCatalogResourceForm=function(){
  const host=document.getElementById('resource-create-page');if(!host)return;
  const route=parseAppRoute(),row=reDraftRow();
  if(!row){
    if(route.kind==='resource-draft'&&catalogResources.some(item=>item.id===route.draftId)){
      setAppHash(resourceHash(route.draftId),true);return openCatalogResource(route.draftId,{fromRoute:true});
    }
    host.innerHTML=route.kind==='resource-draft'?'<p class="re-unavailable">Ten szkic jest niedostępny.</p>':'<button type="button" class="inv-primary re-unavailable" onclick="reCreateDraft()">Utwórz prywatny szkic</button>';
    return;
  }
  const preview=!!reDraftModes.get(row.id);
  reRenderLayout(host,row,{draft:true,editing:!preview,preview,tab:route.tab||'overview'});
};
editCatalogResource=function(id){
  const row=rdRow();
  if(!row||row.id!==id||!rdEditor(row))return;
  const data=duClone(row);
  data.displayTitle=reTitle(data);
  data.sharing||='free';
  data.offerer||=data.caretaker||data.owner;
  data.providerKey||=rcProvider(row).key;
  data.source||='organization';
  data.visibility||='organization';
  data.schedule||={mode:'always',exceptions:[]};
  if(data.sourceDocument)data.sourceDocumentKey=rcDocKey(data.sourceDocument);
  reEdit={row:data,draft:false};reErrors=[];reSection='';
  rdTab('overview');
};
renderCatalogResourceDetail=function(){
  const original=rdRow(),host=document.getElementById('resource-page');
  if(!original||!host)return;
  if(!rcVisible(original)||original.paused&&!rcOwn(original)||original.sourceDocument&&!rcDocument(original))return go('resources');
  const editing=reEdit?.row.id===original.id&&rdEditor(original);
  reRenderLayout(host,editing?reEdit.row:original,{editing,tab:catalogResourceDetailTab});
};

if(document.getElementById('s-resource')?.classList.contains('on'))renderCatalogResourceDetail();
if(document.getElementById('s-resource-new')?.classList.contains('on'))renderCatalogResourceForm();
