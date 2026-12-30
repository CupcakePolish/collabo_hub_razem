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
function reCreateDraft({termId}={}){
  const legacy=termId?null:reLegacyDraft(),row=legacy||reBlankDraft();
  if(termId)row.termId=termId;
  if(termId==='resource-room')meetingSpace.initDraft(row);
  if(!reWriteDrafts([row,...reDrafts()]))return toast('Nie udało się utworzyć szkicu.','warn');
  if(legacy){try{localStorage.removeItem(catalogResourceDraftKey());}catch{}}
  reOpenDraft(row.id);
  requestAnimationFrame(()=>document.getElementById('re-resource-name')?.focus());
}
function reDraftCards(types=[]){
  const rows=reDrafts().filter(row=>!types.length||types.includes(rcType(row,duRecord(row.termId))));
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
  return row&&rdEditor(row)&&reEdit?.row.id===row.id&&!reEdit.preview?reEdit:null;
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
  }else if(key==='owner'){
    row.owner=field.value;
    row.ownerId=null;
    row.source=field.value==='Organizacja'||projectTeams.some(team=>team.name===field.value)?'organization':'community';
  }else if(key==='caretaker'||key==='offerer'){
    row[key]=field.value;row[key+'Id']=null;
  }else if(key==='capacity'){
    row.capacity=field.value;delete row.quantity;
  }else if(key==='locationTermId'){
    row.locationTermId=field.value;row.location=duRecord(field.value)?.name||'';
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
  reSaveField(ctx.row,ctx.draft,key==='days');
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
  if(row.approval==='team'&&!projectTeams.some(team=>team.id===row.approvalTeamId&&!team.draft&&teamAcceptedMembers(team).length))add('schedule','Wybierz zespół zatwierdzający rezerwacje.');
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
function reTemporalField(key,label,type,value,change=key.startsWith('schedule.')?'reInput(this,true)':'reInput(this)'){
  const placeholder={date:'RRRR-MM-DD',time:'GG:MM','datetime-local':'RRRR-MM-DDTGG:MM'}[type];
  const attrs=`name="${key}" aria-label="${escAttr(label)}" data-temporal="${type}" value="${escAttr(value||'')}" placeholder="${placeholder}" onchange="${change}"`;
  if(type==='time')return `<label class="re-field">${escHtml(label)}<input type="text" ${attrs}></label>`;
  return `<div class="re-field"><span>${escHtml(label)}</span><div class="re-date-picker"><input type="text" ${attrs}><details onfocusout="if(!this.contains(event.relatedTarget))this.open=false"><summary aria-label="Otwórz kalendarz · ${escAttr(label)}">${IC.cal}</summary><div class="re-cal">${reDateGrid(reValidTemporal(value||'',type)?value.slice(0,10):'')}</div></details></div></div>`;
}
function reField(row,key,label,type='text',extra=''){
  if(['date','time','datetime-local'].includes(type))return reTemporalField(key,label,type,row[key]);
  return `<label class="re-field">${escHtml(label)}<input name="${key}" type="${type}" value="${escAttr(row[key]??'')}" ${extra} oninput="reInput(this)" ${key.startsWith('schedule.')?'onchange="reInput(this,true)"':''}></label>`;
}
function reFocusSection(section){
  const ctx=reContext();if(!ctx)return;
  reSection=section;
  const tab=section==='settings'?'settings':section==='schedule'?'availability':'overview';
  if(ctx.draft)setAppHash(reDraftHash(ctx.row.id,tab),true);
  else catalogResourceDetailTab=tab;
  reRender();
  const target=document.getElementById('re-edit-'+section);
  target?.scrollIntoView?.({block:'nearest'});
  const field=target?.querySelector('textarea,input,summary,button');
  if(field?.closest('details'))field.closest('details').open=true;
  field?.focus({preventScroll:true});
}
function reError(section){
  const messages=reErrors.filter(([name])=>name===section);
  return messages.map(([,text])=>`<small class="re-inline-error" role="alert">${escHtml(text)}</small>`).join('');
}
function reText(text){return escHtml(text||'').replace(/\r?\n/g,'<br>');}
function reInline(key,value,placeholder,{multiline=false,param=false,number=false,display=''}={}){
  const escaped=escAttr(value??''),attrs=`class="re-inline-input" name="${escAttr(key)}" aria-label="${escAttr(placeholder)}" placeholder="${escAttr(placeholder)}" ${param?`data-param="${escAttr(key)}"`:''} hidden onblur="reEndInline(this)" onkeydown="reInlineKey(event,this)"`;
  return `<span class="re-inline"><button type="button" class="re-inline-value" onclick="reStartInline(this)">${display||(value!==undefined&&value!==''?reText(String(value)):`<span class="re-placeholder">${escHtml(placeholder)}</span>`)}</button>${multiline?`<textarea rows="1" ${attrs} oninput="reGrowInline(this)">${escHtml(value||'')}</textarea>`:`<input type="${number?'number':'text'}" step="any" value="${escaped}" ${attrs}>`}</span>`;
}
function reStartInline(button){
  const field=button.nextElementSibling;
  button.hidden=true;field.hidden=false;field.focus();
  if(field.tagName==='TEXTAREA')reGrowInline(field);
}
function reInlineKey(event,field){
  if(event.key==='Escape'){event.preventDefault();field.value=field.defaultValue;field.blur();}
  if(event.key==='Enter'&&(field.tagName==='INPUT'||event.ctrlKey||event.metaKey)){event.preventDefault();field.blur();}
}
function reEndInline(field){
  if(!field.isConnected||field.hidden)return;
  const button=field.previousElementSibling;
  if(field.value===field.defaultValue){field.hidden=true;button.hidden=false;return;}
  if(field.dataset.param)reParameters(field);
  else reInput(field);
  field.defaultValue=field.value;
  button.textContent=field.value||field.placeholder;
  field.hidden=true;button.hidden=false;
  if(field.name==='locationDetail'){
    const ctx=reContext(),row=ctx?.row;
    const label=field.closest('details')?.querySelector('.re-location b');
    if(label&&row)label.textContent=[duRecord(row.locationTermId)?.name||row.location,row.locationDetail].filter(Boolean).join(' · ')||'Dodaj lokalizację';
  }
}
function reMenu(label,button,content,opened=false,schedule=false){
  return `<details class="re-context-menu" ${opened?'open':''} ${schedule?'ontoggle="if(this.isConnected)reSection=this.open?&quot;schedule&quot;:&quot;&quot;"':''} onkeydown="if(event.key==='Escape'){event.preventDefault();this.open=false;this.querySelector('summary').focus()}" onfocusout="if(!this.contains(event.relatedTarget))this.open=false"><summary class="re-inline-value" aria-label="${escAttr(label)}">${button}</summary><div class="re-menu-content">${content}</div></details>`;
}
function reGrowInline(field){
  field.style.height='auto';
  field.style.height=field.scrollHeight+'px';
}
function reTitleInput(field){
  reGrowInline(field);reInput(field);
  const target=document.getElementById('re-title-suggestions');
  if(target)target.innerHTML=field.value.trim()?reTermOptions(field.value):'';
}
function reTitleKeys(event,field){
  if(event.key==='Escape'){
    event.preventDefault();field.value=field.dataset.before??field.defaultValue;reTitleInput(field);field.blur();
  }else if(event.key==='Enter'){
    event.preventDefault();field.blur();
  }else if(event.key==='ArrowDown'&&document.querySelector('#re-title-suggestions button')){
    event.preventDefault();document.querySelector('#re-title-suggestions button').focus();
  }
}
function reTermCaption(row,editing){
  const term=duRecord(row.termId);
  if(!editing&&!term)return '';
  const book='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14"/></svg>';
  return `<div class="re-term-caption" id="re-edit-term">${editing?reMenu('Powiązanie ze słownikiem',book+escHtml(term?.name||'Powiąż pojęcie ze słownika'),`<input type="search" aria-label="Szukaj pojęcia słownikowego" placeholder="Nazwa, definicja lub synonim…" oninput="this.nextElementSibling.innerHTML=reTermOptions(this.value)"><div class="re-term-options">${reTermOptions('')}</div>`,reSection==='term'):`<a href="#dictionary/${encodeURIComponent(term.id)}">${book}${escHtml(term.name)}</a>`}${editing?reError('term'):''}</div>`;
}
function reTerms(row,editing){
  const shown=rcTerms[row.sharing||'free']||'';
  const values=[['conditions','Dodaj szczegóły warunków…'],['requirements','Dodaj wymagania…'],['leadTime','Dodaj czas realizacji…']];
  return `<section class="re-section" id="re-edit-terms"><header><h2>Warunki udostępniania</h2>${editing?reMenu('Warunki finansowe',`<span class="re-term-badge">${escHtml(shown||'Wybierz warunki')}</span>`,rcEnabledTerms().map(([key,label])=>`<button type="button" data-name="sharing" data-value="${key}" onclick="reChoice(this)">${escHtml(label)}</button>`).join('')):`<span class="re-term-badge">${escHtml(shown)}</span>`}</header>
  ${row.sharing==='paid'&&(editing||row.price)?`<div class="re-price">${editing?reInline('price',row.price,'Kwota',{number:true})+reChoiceField('currency','Waluta',[['PLN','PLN'],['EUR','EUR'],['USD','USD']],row.currency)+reInline('billingUnit',row.billingUnit,'Jednostka rozliczeniowa'):`${escHtml(row.price)} ${escHtml(row.currency||'PLN')} / ${escHtml(row.billingUnit||'')}`}</div>`:''}
  ${values.filter(([key])=>editing||row[key]).map(([key,label])=>`<p>${editing?reInline(key,row[key],label,{multiline:key!=='leadTime'}):reText(row[key])}</p>`).join('')}${editing?reError('terms'):''}</section>`;
}
function rePeople(row,editing){
  const provider=rcProvider(row),roles=new Map();
  const entries=[['Właściciel',rdResourceOwner(row),row.ownerId,'owner'],['Udostępnia',provider.name,provider.kind==='person'?row.offererId:null,'provider'],['Opiekun',rdResourceCaretaker(row),row.caretakerId,'caretaker']];
  for(const [label,name,id,key] of entries){
    if(!name&&!editing)continue;
    const identity=name||key,entry=roles.get(identity)||{name,labels:[],keys:[],id:name==='Organizacja'?null:id};
    entry.labels.push(label);entry.keys.push(key);roles.set(identity,entry);
  }
  const names=[...new Set([MY_NAME,...members.map(person=>person.name),row.owner,row.offerer,row.caretaker].filter(name=>name&&name!=='Organizacja'))].map(name=>[name,name]);
  const providers=rcProviderChoices();
  if(row.providerKey&&!providers.some(([key])=>key===row.providerKey))providers.unshift([row.providerKey,provider.name]);
  const ownerChoices=[...names,...providers.filter(([key])=>key==='organization'||key.startsWith('team:')||key.startsWith('district:')).map(([key,label])=>key==='organization'?['Organizacja','Organizacja']:[label,label])];
  if(row.source==='organization'&&!ownerChoices.some(([key])=>key==='Organizacja'))ownerChoices.unshift(['Organizacja','Organizacja']);
  const controls={
    owner:()=>reChoiceField('owner','Właściciel',ownerChoices,row.owner),
    caretaker:()=>reChoiceField('caretaker','Opiekun',[['','Bez opiekuna'],...names],row.caretaker),
    provider:()=>reChoiceField('providerKey','Udostępnia w imieniu',providers,row.providerKey)+reChoiceField('offerer','Osoba oferująca',names,row.offerer)
  };
  return roles.size?`<section class="re-section re-people" id="re-edit-people"><div>${[...roles.values()].map(({name,labels,keys,id})=>{
    const identity=editing?escHtml(name||'Wybierz osobę'):rdPerson(name,id);
    return `<div><small>${labels.join(' · ')}</small><div class="re-role-value">${editing?reMenu(labels.join(', '),identity,keys.map(key=>controls[key]()).join('')):identity}</div></div>`;
  }).join('')}</div>${editing?reError('people'):''}</section>`:'';
}
function reFiles(row,editing,preview){
  const files=row.attachments||[];
  const source=row.sourceDocument||row.sourceDocumentKey;
  if(!editing&&!files.length&&!source&&!row.digitalUrl)return '';
  const docs=rcSourceDocs().map(doc=>[rcDocKey(doc),doc.label]);
  return `<section class="re-section" id="re-edit-files"><header><h2>Dokumenty i załączniki</h2></header>
    ${source?`<p><button class="rd-text" ${preview?'disabled':''} type="button" onclick="rcAction('${escAttr(row.id)}')">Otwórz dokument źródłowy</button></p>`:''}
    ${/^https?:\/\//i.test(safeUserUrl(row.digitalUrl)||'')?`<p>${preview?'Otwórz zasób cyfrowy':`<a href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank">Otwórz zasób cyfrowy</a>`}</p>`:''}
    ${files.map(file=>`<p><button class="rd-text" type="button" data-id="${escAttr(file.id)}" ${preview?'disabled':''} onclick="reDownload(this.dataset.id)">${escHtml(file.name)}</button>${editing?` <button type="button" class="rd-text" data-id="${escAttr(file.id)}" onclick="reRemoveAttachment(this.dataset.id)">Usuń</button>`:''}</p>`).join('')}
    ${editing?reMenu('Dodaj dokument lub załącznik','＋ Dodaj dokument',(rcType(row,duRecord(row.termId))==='documentation'?reChoiceField('sourceDocumentKey','Dokument źródłowy',[['','Wybierz dokument'],...docs],row.sourceDocumentKey):'')+(rcType(row,duRecord(row.termId))==='digital'?reField(row,'digitalUrl','Adres zasobu cyfrowego','url'):'')+'<label class="re-field">Dodaj załącznik<input type="file" onchange="reFile(this,false)"></label>',reSection==='files')+reError('files'):''}</section>`;
}
function rePhotoControls(row){
  const crop=[['zoom','Przybliżenie',25,250],['x','Przesunięcie poziome',-100,100],['y','Przesunięcie pionowe',-100,100]].map(([key,title,min,max])=>`<label class="re-field">${title}<input type="range" min="${min}" max="${max}" name="${key}" value="${row.photoFormat?.[key]??(key==='zoom'?100:0)}" oninput="reCrop(this)"></label>`).join('');
  return `<div class="re-photo-tools"><button class="re-photo-trigger" type="button" aria-label="Zmień zdjęcie" title="Zmień zdjęcie" onclick="this.nextElementSibling.click()">${catalogResourceIcon('media')}</button><input type="file" accept="image/*" hidden onchange="reFile(this,true)">${row.photo?reMenu('Ustawienia zdjęcia','⋯',crop+`<label class="re-field">Tło kadru<input type="color" name="background" value="${escAttr(row.photoFormat?.background||'#ffffff')}" oninput="reCrop(this)"></label><button type="button" class="rd-text" onclick="reRemovePhoto()">Usuń zdjęcie</button>`):''}</div>`;
}
function reRemovePhoto(){
  const ctx=reContext();if(!ctx)return;
  ctx.row.photo='';delete ctx.row.photoFormat;
  reSaveField(ctx.row,ctx.draft);
}
function rePlaceOptions(query){
  const filter=duNorm(query);
  return dictionaryEntries().filter(item=>['city','region'].includes(item.category)&&item.status==='active'&&duNorm([item.name,...(item.synonyms||[])].join(' ')).includes(filter)).slice(0,12)
    .map(item=>`<button type="button" data-name="locationTermId" data-value="${escAttr(item.id)}" onclick="reChoice(this)">${escHtml(item.name)}</button>`).join('');
}
function reOverview(row,editing,preview){
  const term=duRecord(row.termId);
  const [location,locationDetail]=[...new Set([duRecord(row.locationTermId)?.name||row.location,row.locationDetail].filter(Boolean))];
  const place=`<span class="re-location">${catalogResourceIcon('pin')}<span><b>${escHtml(location||'Dodaj lokalizację')}</b>${locationDetail?`<small>${escHtml(locationDetail)}</small>`:''}</span></span>`;
  const long=row.description?.length>330;
  const description=long?row.description.slice(0,330).replace(/\s+\S*$/,'')+'…':row.description;
  const locationMenu=editing?reMenu('Edytuj lokalizację',place,
    `<input type="search" aria-label="Szukaj miejsc w słowniku" placeholder="Szukaj miasta lub regionu…" oninput="this.nextElementSibling.innerHTML=rePlaceOptions(this.value)"><div class="re-term-options">${rePlaceOptions('')}</div>
    ${reInline('locationDetail',row.locationDetail,'Szczegóły odbioru')}
    ${rcType(row,term)==='service'?`<label class="rc-check"><input type="checkbox" name="remote" ${row.remote?'checked':''} onchange="reInput(this,true)"> Usługa zdalna</label>`:''}`):'';
  return `<div class="re-intro">
      ${rdGallery(row,{editing,preview})}
      <div class="re-intro-copy">
        ${editing?`<div>${reInline('description',row.description,'Dodaj opis zasobu…',{multiline:true,display:reText(description)})}</div>`:description?`<p>${reText(description)}</p>`:''}
        ${editing?locationMenu:location?place:''}
        ${rePeople(row,editing)}
      </div>
      ${long?`<details class="re-long-description re-disclosure"><summary>${reChevron()} Pokaż więcej</summary><p>${reText(row.description)}</p></details>`:''}
    </div>
    ${reTerms(row,editing)}
    ${reFactsSection(row,term,editing)}
    ${reFiles(row,editing,preview)}`;
}
const reExtraFacts=new Map();
function reEnableFact(id,key){
  const keys=reExtraFacts.get(id)||new Set();
  keys.add(key);reExtraFacts.set(id,keys);reRender();
  const field=[...document.querySelectorAll('.re-facts .re-inline-input')].find(field=>field.name===key);
  if(field)reStartInline(field.previousElementSibling);
  else document.getElementById('re-fact-'+key)?.querySelector('summary')?.focus();
}
function reAdditionalFacts(row,values){
  const term=duRecord(row.termId),keys=reExtraFacts.get(row.id)||new Set();
  const type=rcType(row,term);
  const extras=[...(type==='item'?[['Marka','brand'],['Model','model'],['Nr inwentarzowy','code']]:[]),['Stan techniczny','condition'],['Wyposażenie','accessories'],
    ...(['item','space','consumable','service'].includes(type)?[[{item:'Liczba egzemplarzy',space:'Liczba przestrzeni',consumable:'Ilość materiału',service:'Liczba realizacji'}[type],'capacity']]:[])];
  for(const [label,key] of extras)if((keys.has(key)||row[key]&&row[key]!=='—'||key==='capacity'&&reErrors.some(([section])=>section==='facts'))&&!values.some(item=>item[3]===key)){
    const value=key==='capacity'&&Number(row[key])>0?(row.quantity||row.capacity+' / '+row.capacity+' '+(term?.unit||'szt.')):row[key];
    if(!['brand','model'].includes(key)||keys.has(key))values.push([label,value,'tag',key]);
  }
  for(const parameter of term?.parameters||[])if(keys.has(parameter.id)&&!values.some(item=>item[3]?.id===parameter.id))values.push([parameter.name,'','tag',parameter]);
}
function reFactControl(row,label,field,display){
  if(typeof field==='string')return reInline(field,row[field]==='—'?'':row[field],label,{number:field==='capacity',display});
  const value=row.parameterValues?.[field.id];
  if(field.type==='text'||field.type==='number')return reInline(field.id,value,label,{number:field.type==='number',param:true,display});
  const options=field.type==='boolean'?[['true','Tak'],['false','Nie']]:(field.options||[]).map(option=>[option,option]);
  const content=field.type==='multiple'?`<fieldset aria-label="${escAttr(label)}">${options.map(([id,text])=>`<label class="rc-check"><input type="checkbox" data-param="${escAttr(field.id)}" value="${escAttr(id)}" ${value?.includes?.(id)?'checked':''} onchange="reParameters(this)">${escHtml(text)}</label>`).join('')}</fieldset>`:
    [['','Pomiń'],...options].map(([id,text])=>`<button type="button" data-param="${escAttr(field.id)}" data-value="${escAttr(id)}" onclick="this.value=this.dataset.value;reParameters(this);reRender()">${escHtml(text)}</button>`).join('');
  return `<span id="re-fact-${escAttr(field.id)}">${reMenu(label,display||'Wybierz',content)}</span>`;
}
function reFactsSection(row,term,editing){
  const facts=rdFacts(row,editing);
  if(!editing&&!facts)return '';
  const shown=rdFactValues(row),keys=reExtraFacts.get(row.id)||new Set();
  const choices=[...(term?.parameters||[]).filter(parameter=>!shown.some(item=>item[3]?.id===parameter.id)).map(parameter=>[parameter.id,parameter.name]),['condition','Stan techniczny'],...(rcType(row,term)==='item'?[['brand','Marka'],['model','Model'],['code','Nr inwentarzowy']]:[])].filter(([key])=>!keys.has(key)&&!shown.some(item=>item[3]===key));
  return `<section class="re-section re-facts" id="re-edit-facts"><header><h2>Parametry i wyposażenie</h2></header>${facts}
    ${editing?`<div class="re-fact-actions">${choices.length?reMenu('Dodaj parametr','＋ Dodaj parametr',choices.map(([key,label])=>`<button type="button" data-id="${escAttr(row.id)}" data-key="${escAttr(key)}" onclick="reEnableFact(this.dataset.id,this.dataset.key)">${escHtml(label)}</button>`).join('')):''}${!shown.some(item=>item[3]==='accessories')&&!keys.has('accessories')?`<button type="button" class="rd-text" data-id="${escAttr(row.id)}" onclick="reEnableFact(this.dataset.id,'accessories')">＋ Dodaj wyposażenie</button>`:''}</div>${reError('facts')}`:''}</section>`;
}
const reScheduleLabels={always:'Dostępność stała',period:'Wybrany okres',weekly:'Dostępność cykliczna',selected:'Tylko zaznaczone dni',negotiable:'Do uzgodnienia'};
function reSchedule(row){
  const schedule=row.schedule||{mode:'always',exceptions:[]};
  const dayNames=['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
  const availabilityFields=reChoiceField('schedule.mode','Tryb dostępności',Object.entries(reScheduleLabels),schedule.mode);
  const fields=schedule.mode==='weekly'?`<fieldset data-re-array="days"><legend>Dni tygodnia</legend>${[1,2,3,4,5,6,0].map(day=>`<label class="rc-check"><input type="checkbox" value="${day}" data-numeric="1" ${schedule.days?.includes(day)?'checked':''} onchange="reArray(this)">${dayNames[day]}</label>`).join('')}</fieldset>`+
    reField({'schedule.start':schedule.start},'schedule.start','Od godziny','time')+reField({'schedule.end':schedule.end},'schedule.end','Do godziny','time'):
    schedule.mode==='period'?reField({'schedule.from':schedule.from},'schedule.from','Początek okresu','datetime-local')+reField({'schedule.to':schedule.to},'schedule.to','Koniec okresu','datetime-local'):'';
  const teams=projectTeams.filter(team=>!team.draft&&teamAcceptedMembers(team).length).map(team=>[team.id,team.name]);
  return `<section class="re-schedule-settings" id="re-edit-schedule">
    ${reChoiceField('approval','Zatwierdzanie',[['automatic','Automatyczne'],['owner','Przez właściciela'],['caretaker','Przez opiekuna'],['team','Przez zespół']],row.approval||'caretaker')}
    ${row.approval==='team'?reChoiceField('approvalTeamId','Zespół zatwierdzający',[['','Wybierz'],...teams],row.approvalTeamId):''}
    ${availabilityFields}${fields}
    ${reField(row,'preparationMinutes','Przygotowanie lub transport (min)','number','min="0"')}
    ${reField(row,'turnaroundMinutes','Przygotowanie po zwrocie (min)','number','min="0"')}
    ${reField(row,'limit','Limit jednego zgłoszenia','number','min="0"')}
    <label class="rc-check"><input type="checkbox" name="allowIndividual" ${row.allowIndividual!==false?'checked':''} onchange="reInput(this,true)"> Zezwalaj na rezerwacje indywidualne</label>
    <h3>Wyjątki dostępności</h3>${(schedule.exceptions||[]).map(item=>`<p>${item.kind==='available'?'Dostępny':'Niedostępny'} · ${escHtml(item.from.replace('T',' '))} – ${escHtml(item.to.replace('T',' '))} <button type="button" class="rd-text" data-id="${escAttr(item.id)}" onclick="reRemoveException(this.dataset.id)">Usuń</button></p>`).join('')}<form class="re-field" onsubmit="event.preventDefault();reException(this)">${reTemporalField('from','Pierwszy dzień','date','','')}${reTemporalField('to','Ostatni dzień','date','','')}${reTemporalField('startTime','Od godziny','time','','')}${reTemporalField('endTime','Do godziny','time','','')}<label class="rc-check"><input name="available" type="checkbox"> Dostępny w tym terminie</label><button class="inv-secondary" type="submit">Dodaj wyjątek</button></form>${reError('schedule')}
  </section>`;
}
function reSettings(row,editing){
  if(!editing)return `<div class="rd-actions"><button class="inv-secondary" onclick="editCatalogResource('${escAttr(row.id)}')">Edytuj zasób</button>${rdBookable(row)?'<button class="inv-secondary" onclick="rdSettings()">Zaawansowane ustawienia rezerwacji</button>':''}<button class="inv-secondary" onclick="rcToggleSharing('${escAttr(row.id)}');renderCatalogResourceDetail()">${row.paused?'Wznów':'Wstrzymaj'} udostępnianie</button></div>`;
  return `<section class="re-section"><h2>Widoczność</h2><div class="re-edit-fields" id="re-edit-settings">${reChoiceField('visibility','Kto widzi zasób',[['organization','Cała organizacja'],['restricted','Wybrane zespoły lub okręgi']],row.visibility)}
  ${row.visibility==='restricted'?`<fieldset data-re-array="audience"><legend>Zespoły i okręgi</legend>${projectTeams.filter(team=>!team.draft).map(team=>`<label class="rc-check"><input type="checkbox" value="${escAttr(team.id)}" ${row.audience?.includes(team.id)?'checked':''} onchange="reArray(this)">${escHtml(team.name)}</label>`).join('')}</fieldset>`:''}${reError('settings')}</div></section>`;
}
function reRelatedIdeas(row){
  const ids=new Set(rdBookings(row).filter(item=>item.scope==='idea'&&rdMayRead(row,item)).map(item=>String(item.target)));
  return (ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&!projectIsArchived(idea)&&(ids.has(String(idea.id))||(idea.resourceReservations||[]).some(item=>item.catalogId===row.id&&rdMayRead(row,item)))).map(idea=>`<p><a href="#idea/${encodeURIComponent(idea.id)}">${escHtml(idea.title)}</a></p>`).join(''))||rdEmpty('idea','Brak powiązanych pomysłów','Powiąż zasób z pomysłem podczas rezerwacji.',rdBookable(row)?'Powiąż z pomysłem':'Porozmawiaj o zasobie',rdBookable(row)?'reLinkIdea()':'rdChat()');
}
function reLinkIdea(){
  if(rdRow()?.space?.items){rdState().scope='idea';return rdTab('reservations')}
  if(rdTargets('idea').length)rdChange('scope','idea');
  rdTab('overview');
}
function reChevron(){
  return '<svg class="re-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
}
function reMinutes(time){const [hours,minutes]=time.split(':').map(Number);return hours*60+minutes;}
function reHour(minute){return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');}
function reTimeChoice(button){
  const state=rdState(),{name,value}=button.dataset;
  const day=state.day;
  const valueAt=rdEnd(day,value);
  if(name==='from'&&state.to&&valueAt>=state.to)state.to='';
  rdChange(name,valueAt,true);
  document.querySelector(`.re-hours details[data-field="${name}"] summary`)?.focus();
}
function reTimeControls(state){
  return `<div class="re-hours">${[['from','Od'],['to','Do']].map(([key,label])=>{
    const value=key==='to'&&rdClock(state.to)==='00:00'&&state.to?.slice(0,10)!==state.day?'24:00':rdClock(state[key]);
    const sameDay=!state.endDay||state.endDay===state.day;
    const start=rdClock(state.from);
    const slots=Array.from({length:key==='to'?49:48},(_,index)=>reHour(index*30)).filter(time=>key==='from'||!sameDay||!start||time>start);
    const times=[...new Set([...slots,value].filter(Boolean))].sort();
    return reChoiceField(key,label,times.map(time=>[time,time]),value,'reTimeChoice(this)').replace('class="re-choice"','class="re-choice" data-field="'+key+'"');
  }).join('')}</div>`;
}
function reBookingDate(key,label,day,fallback=day){
  return `<div class="re-date-option"><span>${label}</span><details class="re-disclosure" data-booking-date="${key}" onkeydown="if(event.key==='Escape'){event.preventDefault();this.open=false;this.querySelector('summary').focus()}"><summary aria-label="${escAttr(label)}">${reChevron()} ${day?rdFormat(day,{day:'numeric',month:'long',year:'numeric'}):'Wybierz dzień'}</summary><div class="re-cal">${reDateGrid(day||fallback)}</div></details></div>`;
}
function reRangeDays(first,last){
  const count=Math.round((Date.parse(last)-Date.parse(first))/86400000)+1;
  return count>0&&count<=367?Array.from({length:count},(_,index)=>rdDayAdd(first,index)):[];
}
function reRangeLabel(state){
  const {rangeStart:first,rangeEnd:last}=state;
  if(!first)return 'Wybierz termin';
  if(first===last)return rdFormat(first,{weekday:'long',day:'numeric',month:'long'});
  const dates=new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',...(first.slice(0,4)!==last.slice(0,4)?{year:'numeric'}:{}),timeZone:'UTC'});
  return dates.formatRange(new Date(first+'T12:00Z'),new Date(last+'T12:00Z'))+' · '+reRangeDays(first,last).length+' dni';
}
function reMoveMonth(offset,paint=false){
  const state=rdState(),month=new Date(((paint?state.paint?.month:state.overviewMonth)||state.day.slice(0,7))+'-01T12:00Z');
  month.setUTCMonth(month.getUTCMonth()+offset);
  if(paint)state.paint.month=month.toISOString().slice(0,7);
  else state.overviewMonth=month.toISOString().slice(0,7);
  rdRefreshBooking();
  document.querySelector(`[data-re-calendar="${paint?'paint':'booking'}"] [data-re-month="${offset}"]`)?.focus({preventScroll:true});
}
function reRangeFocus(day,paint){
  document.querySelector(`[data-re-calendar="${paint?'paint':'booking'}"] [data-re-day="${day}"]`)?.focus({preventScroll:true});
}
function reRangePick(day,paint=false,dragStart=''){
  const row=rdBookingRow();
  if(!row)return;
  const state=rdState(row),selection=paint?state.paint:state;
  if(!selection)return;
  const anchor=dragStart||selection.rangeAnchor;
  const first=anchor&&anchor<day?anchor:day,last=anchor&&anchor>day?anchor:day;
  const days=reRangeDays(first,last);
  if(!days.length)return toast('Wybierz zakres do 367 dni.','warn');
  if(paint){
    if(!rePaintDays(row,days))return;
    Object.assign(selection,{rangeStart:first,rangeEnd:last,rangeAnchor:anchor?'':day});
  }else{
    if(!state.fullDay&&state.from)state.singleHours={from:state.from,to:state.to};
    const hours=state.singleHours||{};
    const slot=rdDaySelection(row,{...state,from:hours.from||'',to:hours.to||''},first);
    Object.assign(state,slot,{day:first,week:rdWeek(first),rangeStart:first,rangeEnd:last,rangeAnchor:anchor?'':day,fullDay:first!==last,scrollToSelection:true});
    if(state.fullDay)Object.assign(state,{from:rdEnd(first,'00:00'),to:rdEnd(last,'24:00'),endDay:last});
  }
  rdRefreshBooking();
  if(document.activeElement?.matches('[data-re-day]')||!dragStart)reRangeFocus(day,paint);
}
function reFullDay(enabled){
  const row=rdBookingRow(),state=rdState(row);
  if(enabled)state.singleHours={from:state.from,to:state.to};
  Object.assign(state,enabled?{from:rdEnd(state.day,'00:00'),to:rdEnd(state.day,'24:00'),endDay:state.day}:rdDaySelection(row,{...state,...state.singleHours},state.day),{fullDay:enabled});
  rdRefreshBooking();
}
function reClearBooking(){
  Object.assign(rdState(),{rangeStart:'',rangeEnd:'',rangeAnchor:'',from:'',to:'',fullDay:false,singleHours:null});
  rdRefreshBooking();
}
function reCalendarPreview(grid,day,anchor){
  for(const cell of grid.querySelectorAll('[data-cal-day]')){
    const value=cell.dataset.calDay;
    cell.dataset.preview=day&&anchor&&value>=(day<anchor?day:anchor)&&value<=(day>anchor?day:anchor)?'true':'false';
  }
}
let reCalendarPointer=null;
function reCalendarDown(event,grid){
  const day=event.target.closest('[data-cal-day]')?.dataset.calDay;
  if(event.button!==0||!day)return;
  reCalendarPointer={id:event.pointerId,start:day,last:day};
  grid.setPointerCapture(event.pointerId);
}
function reCalendarMove(event,grid){
  const paint=grid.closest('[data-re-calendar]').dataset.reCalendar==='paint';
  const state=rdState(),selection=paint?state.paint:state;
  const pointer=reCalendarPointer;
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-cal-day]');
  const day=cell&&grid.contains(cell)?cell.dataset.calDay:'';
  if(pointer?.id===event.pointerId&&day)pointer.last=day;
  reCalendarPreview(grid,day,pointer?.start||selection?.rangeAnchor);
}
function reCalendarUp(event,grid){
  const pointer=reCalendarPointer;
  reCalendarPointer=null;
  if(!pointer||event.pointerId!==pointer.id)return;
  if(event.type==='pointercancel')return reCalendarPreview(grid,'','');
  reRangePick(pointer.last,grid.closest('[data-re-calendar]').dataset.reCalendar==='paint',pointer.start===pointer.last?'':pointer.start);
}
function reSmallCalendar(row,paint=false,state=rdState(row),displayMonth=''){
  const selection=paint?state.paint:state;
  const selectedMode=paint?'paint':'booking';
  const start=(displayMonth||(paint?selection.month:state.overviewMonth)||state.day.slice(0,7))+'-01',month=new Date(start+'T12:00Z');
  const pad=(month.getUTCDay()+6)%7;
  month.setUTCMonth(month.getUTCMonth()+1);
  const days=(month-Date.parse(start+'T12:00Z'))/86400000;
  return `<div class="re-cal re-range-calendar" data-re-calendar="${selectedMode}" data-tool="${paint?selection.tool:''}"><header><button type="button" data-re-month="-1" aria-label="Poprzedni miesiąc" onclick="${displayMonth?'rdNavigate(-1)':`reMoveMonth(-1,${paint})`}">‹</button><b>${rdFormat(start,{month:'long',year:'numeric'})}</b><button type="button" data-re-month="1" aria-label="Następny miesiąc" onclick="${displayMonth?'rdNavigate(1)':`reMoveMonth(1,${paint})`}">›</button></header>
   <div class="re-cal-days" onpointerdown="reCalendarDown(event,this)" onpointermove="reCalendarMove(event,this)" onpointerup="reCalendarUp(event,this)" onpointercancel="reCalendarUp(event,this)" onpointerleave="reCalendarPreview(this,'','')">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(pad)}${Array.from({length:days},(_,index)=>{
    const day=rdDayAdd(start,index),slots=rdSlots(row,day);
    const status=!slots.length?'unavailable':slots.length!==1||slots[0].from!=='00:00'||slots[0].to!=='24:00'||slots[0].capacity<(Number(row.capacity)||1)?'partial':'available';
    const title={available:'Dostępny',partial:'Częściowo dostępny',unavailable:'Niedostępny'}[status];
    const {rangeStart:first,rangeEnd:last}=selection;
    const endpoint=day===first||day===last;
    const range=day===first&&day!==last?'start':day===last&&day!==first?'end':day>first&&day<last?'middle':'';
    const conflict=!paint&&state.fullDay&&first&&day>=first&&day<=last&&rdCapacity(row,rdEnd(day,'00:00'),rdEnd(day,'24:00'),state.edit)<state.quantity;
    const exception=paint?(row.schedule?.dayOverrides?.[day]||row.schedule?.exceptions?.find(period=>period.from<rdEnd(day,'24:00')&&period.to>rdEnd(day,'00:00'))):null;
    return `<div class="re-cal-cell" data-cal-day="${day}" data-range="${range}" data-exception="${exception?.kind||''}" data-conflict="${!!conflict}"><button type="button" class="${status}" aria-pressed="${endpoint||range==='middle'}" data-endpoint="${endpoint}" aria-current="${day===rcDay()?'date':'false'}" aria-label="${rdFormat(day,{day:'numeric',month:'long'})}, ${title}${conflict?', konflikt z wybranym terminem':''}${exception?', wyjątek harmonogramu':''}" title="${conflict?'Konflikt z wybranym terminem':title}" data-re-day="${day}" onclick="if(!event.detail)reRangePick(this.dataset.reDay,${paint})" onfocus="reCalendarPreview(this.closest('.re-cal-days'),this.dataset.reDay,rdState()${paint?'.paint':''}?.rangeAnchor)">${index+1}</button></div>`;
   }).join('')}</div>
   <div class="re-cal-legend"><span class="available">Dostępny</span><span class="partial">Częściowo dostępny</span><span class="unavailable">Niedostępny</span></div></div>`;
}
function rePaintState(row){
  const state=rdState(row);
  return state.paint||={tool:'available',start:'09:00',end:'17:00',changes:{},undo:[],redo:[]};
}
function rePaintSchedule(schedule,changes){
  const updated={mode:'always',...duClone(schedule||{})};
  updated.dayOverrides||={};
  updated.exceptions||=[];
  for(const [day,value] of Object.entries(changes)){
    if(value){
      updated.dayOverrides[day]=value;
      continue;
    }
    delete updated.dayOverrides[day];
    const start=rdEnd(day,'00:00'),end=rdEnd(day,'24:00');
    updated.exceptions=updated.exceptions.flatMap(period=>{
      if(period.to<=start||period.from>=end)return [period];
      return [
        ...(period.from<start?[{...period,to:start}]:[]),
        ...(period.to>end?[{...period,id:period.from<start?period.id+':'+day:period.id,from:end}]:[])
      ];
    });
  }
  return updated;
}
function rePaintDays(row,days){
  if(!reContext()&&(rdActiveSample()||!rdEditor(row)))return false;
  const state=rePaintState(row),kind=state.tool;
  if(kind==='limited'&&(!state.start||!state.end||state.start>=state.end)){
    toast('Wybierz prawidłowy przedział godzin.','warn');
    return false;
  }
  const value=kind==='erase'?null:kind==='limited'?{kind,start:state.start,end:state.end}:{kind};
  const next={...state.changes};
  for(const day of days){
    const previous=row.schedule?.dayOverrides?.[day]||null;
    const legacy=row.schedule?.exceptions?.some(period=>period.from<rdEnd(day,'24:00')&&period.to>rdEnd(day,'00:00'));
    if(JSON.stringify(previous)===JSON.stringify(value)&&!(legacy&&!value))delete next[day];
    else next[day]=value;
  }
  if(JSON.stringify(next)!==JSON.stringify(state.changes)){
    state.undo.push(state.changes);
    state.redo=[];
    state.changes=next;
  }
  return true;
}
function rePaintControl(key,value){
  const row=rdBookingRow();
  if(!row||(!reContext()&&(rdActiveSample()||!rdEditor(row))))return;
  const state=rePaintState(row);
  state[key]=value;
  if(key==='tool'){state.rangeAnchor='';rdRefreshBooking();}
}
function rePaintUndo(redo){
  const row=rdBookingRow();
  if(!row||(!reContext()&&(rdActiveSample()||!rdEditor(row))))return;
  const state=rePaintState(row),source=redo?state.redo:state.undo,destination=redo?state.undo:state.redo;
  if(!source.length)return;
  destination.push(state.changes);
  state.changes=source.pop();
  state.rangeAnchor=state.rangeStart=state.rangeEnd='';
  rdRefreshBooking();
}
function rePaintFinish(save){
  const row=rdBookingRow(),context=reContext();
  if(!row||(!context&&(rdActiveSample()||!rdEditor(row))))return;
  const state=rePaintState(row);
  if(save){
    const target=context?.row||row,previous=target.schedule;
    target.schedule=rePaintSchedule(previous,state.changes);
    if(context){
      reSaveField(target,context.draft,false);
      if(reSaveFailed){target.schedule=previous;return;}
    }else if(!persistNow()){
      target.schedule=previous;
      return;
    }
  }
  Object.assign(state,{changes:{},undo:[],redo:[],rangeAnchor:'',rangeStart:'',rangeEnd:''});
  rdRefreshBooking();
}
function rePaintCalendar(row){
  const state=rePaintState(row),changed=Object.keys(state.changes).sort();
  const schedule=rePaintSchedule(row.schedule,state.changes);
  const updated={...row,schedule};
  const conflicts=changed.filter(day=>rdOccurrences(row,day).some(record=>{
    const from=new Date(Math.max(record.start,Date.parse(rdEnd(day,'00:00'))));
    const to=new Date(Math.min(record.end,Date.parse(rdEnd(day,'24:00'))));
    const local=date=>day+'T'+date.toTimeString().slice(0,8);
    return !rdScheduled(updated,local(from),Number(to)===Date.parse(rdEnd(day,'24:00'))?rdEnd(day,'24:00'):local(to));
  }));
  return `<section class="re-section re-paint">
    <h2>Wyjątki w kalendarzu</h2>
    <div class="re-paint-tools" role="group" aria-label="Narzędzia dostępności">${[['available','Dostępny'],['unavailable','Niedostępny'],['limited','Ograniczone godziny'],['erase','Przywróć harmonogram']].map(([key,label])=>`<button type="button" class="inv-secondary" data-tool="${key}" aria-pressed="${state.tool===key}" onclick="rePaintControl('tool','${key}')">${key==='erase'?'⌫ ':''}${label}</button>`).join('')}
    <button type="button" class="inv-secondary" ${state.undo.length?'':'disabled'} onclick="rePaintUndo(false)">Cofnij</button><button type="button" class="inv-secondary" ${state.redo.length?'':'disabled'} onclick="rePaintUndo(true)">Ponów</button></div>
    ${state.tool==='limited'?`<div class="re-hours">${[['start','Od'],['end','Do']].map(([key,label])=>reChoiceField(key,label,Array.from({length:48},(_,index)=>[reHour(index*30),reHour(index*30)]),state[key],"rePaintControl(this.dataset.name,this.dataset.value);this.closest('details').open=false")).join('')}</div>`:''}
    ${reSmallCalendar(updated,true,rdState(row))}
    <p role="status">Zmienione dni: ${changed.length}</p>
    ${conflicts.length?`<p>Istniejące rezerwacje poza nową dostępnością: ${conflicts.map(day=>rdFormat(day)).join(', ')}.</p><button class="rd-text" type="button" onclick="reTab('reservations',false)">Przejdź do rezerwacji</button>`:''}
    <div class="re-paint-tools"><button type="button" class="inv-primary" ${changed.length?'':'disabled'} onclick="rePaintFinish(true)">Zapisz zmiany</button><button type="button" class="inv-secondary" onclick="rePaintFinish(false)">Anuluj</button></div>
  </section>`;
}
function reRight(row,editing,preview,tab){
  const type=rcType(row,duRecord(row.termId));
  const configurable=rdBookable(row)||['service','consumable'].includes(type);
  if((editing&&rdBookable(row))||((!preview||row.termId)&&rdBookable(row)&&(row.schedule?.mode!=='negotiable'||row.schedule.exceptions?.some(item=>item.kind==='available')||Object.values(row.schedule.dayOverrides||{}).some(item=>item.kind!=='unavailable'))&&!row.paused)){
    return `<section class="re-right-card"><header class="re-reservation-heading"><h2>${IC.cal} Rezerwacja</h2>${editing&&tab==='overview'?`<button type="button" class="rd-text" aria-label="Konfiguruj dostępność" onclick="reTab('availability',${reContext()?.draft===true})">${profileGearIcon()}</button>`:''}</header>${rdPanel(row,tab!=='availability'||editing,editing||preview)}</section>`;
  }
  if(editing&&configurable)return `<section class="re-right-card"><header class="re-reservation-heading"><h2>Dostępność</h2>${tab==='overview'?reMenu('Konfiguruj dostępność',profileGearIcon(),reSchedule(row),reSection==='schedule',true):''}</header></section>`;
  if(row.paused)return '<section class="re-right-card"><h2>Udostępnianie wstrzymane</h2></section>';
  const labels={service:'Zapytaj o usługę',consumable:'Zgłoś zapotrzebowanie',documentation:'Otwórz dokument źródłowy'};
  const action=row.schedule?.mode==='negotiable'?'Zapytaj o termin':labels[type];
  if(type==='digital'&&/^https?:\/\//i.test(safeUserUrl(row.digitalUrl)||''))return `<section class="re-right-card"><h2>Dostęp cyfrowy</h2><a class="inv-primary" ${preview?'aria-disabled="true"':`href="${escAttr(row.digitalUrl)}" rel="noopener noreferrer" target="_blank"`}>Otwórz zasób</a></section>`;
  if(!action||type==='documentation'&&!row.sourceDocument&&!row.sourceDocumentKey)return '';
  return `<section class="re-right-card"><h2>${type==='documentation'?'Dokumentacja':'Dostępność'}</h2><button class="inv-primary" type="button" ${preview?'disabled':''} onclick="${row.schedule?.mode==='negotiable'?'rdChat()':type==='documentation'?`rcAction('${escAttr(row.id)}')`:`openResourceReservation('${escAttr(row.id)}')`}">${action}</button></section>`;
}

function reSwitchPreview(id){
  if(reEdit?.row.id===id)reEdit.preview=!reEdit.preview;
  else reDraftModes.set(id,!reDraftModes.get(id));
  reSection='';reErrors=[];reRender();
  document.getElementById('re-preview-toggle')?.focus({preventScroll:true});
}
function reTab(tab,draft){
  if(draft){
    const row=reDraftRow();if(!row)return;
    setAppHash(reDraftHash(row.id,tab));reSection='';reRender();window.scrollTo(0,0);
  }else{
    reSection='';rdTab(tab);
  }
}
function reHeaderButton(label,icon,action,attrs=''){
  return `<button type="button" class="hero-btn" aria-label="${label}" title="${label}" ${attrs} onclick="${action}">${icon}</button>`;
}
function reSaveHeader(){
  const ctx=reContext();if(!ctx)return;
  if(!ctx.draft)return reCommit();
  reSaveField(ctx.row,true,false);
}
function reCloseEditor(){
  reSection='';reErrors=[];
  if(reDraftRow()){
    rcSetMode('mine');go('resources');return;
  }
  reEdit=null;reRender();
}
function reHeading(row,draft,editing,preview,sectionTitle){
  const eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/></svg>';
  const toolbar=draft||editing||preview?`<div class="re-header-actions">${draft||editing||preview?reHeaderButton(preview?'Wróć do edycji':'Podgląd',eye,'reSwitchPreview(this.dataset.id)',`id="re-preview-toggle" data-id="${escAttr(row.id)}"`):''}
    ${editing?reHeaderButton('Zapisz zmiany',draftHeaderIcon('save'),'reSaveHeader()'):''}
    ${reHeaderButton('Zamknij',draftHeaderIcon('discard'),'reCloseEditor()')}
    ${draft&&editing?reHeaderButton('Opublikuj zasób',draftHeaderIcon('publish'),'reCommit()'):''}
    ${draft?reMenu('Więcej opcji szkicu','⋯',`<button type="button" data-id="${escAttr(row.id)}" onclick="reAskDelete(this.dataset.id)">Usuń szkic</button>`):''}</div>`:
    `<div class="re-header-actions">${rdBadge(row)}${rdEditor(row)?reHeaderButton('Edytuj zasób',profileGearIcon(),`editCatalogResource('${escAttr(row.id)}')`):''}</div>`;
  if(sectionTitle)return `<header class="re-subpage-heading">
    <div class="re-resource-context"><span class="rc-thumb" aria-hidden="true">${rcImage(row,duRecord(row.termId))}</span><span>${escHtml(reTitle(row))}</span></div>
    <div class="rd-heading re-title"><h1>${escHtml(sectionTitle)}</h1>${toolbar}</div>
  </header>`;
  const title=editing?`<h1 id="re-edit-title"><textarea id="re-resource-name" name="displayTitle" rows="1" maxlength="120" placeholder="Nazwa zasobu" aria-label="Nazwa zasobu" onfocus="this.dataset.before=this.value" oninput="reTitleInput(this)" onkeydown="reTitleKeys(event,this)">${escHtml(row.displayTitle||'')}</textarea></h1>`:`<h1>${escHtml(row.displayTitle||(!preview?reTitle(row):duRecord(row.termId)?.name||''))}</h1>`;
  return `<header class="re-heading-block"><div class="rd-heading re-title"><div class="re-title-content" onfocusout="if(!this.contains(event.relatedTarget)){const list=this.querySelector('#re-title-suggestions');if(list)list.innerHTML=''}">${title}
  ${editing?`<div class="re-term-options re-title-suggestions" id="re-title-suggestions" aria-label="Sugestie słownikowe"></div>${reError('title')}`:''}</div>${toolbar}</div>
  <div class="re-heading-meta">${reTermCaption(row,editing)}${draft&&editing?`<small role="status" id="re-save-status">${reSaveFailed?'Nie zapisano zmiany':'✓ Zapisano'}</small>`:''}</div></header>`;
}
function reRenderLayout(host,row,{draft=false,editing=false,preview=false,tab='overview'}={}){
  const type=rcType(row,duRecord(row.termId)),manage=!preview&&(editing||!draft&&rdEditor(row));
  const configuring=editing&&tab==='availability'&&(rdBookable(row)||!row.termId||['service','consumable'].includes(type));
  const tabs=[['overview','Przegląd','box']];
  if(!draft){
    tabs.push(['ideas','Powiązane pomysły','idea'],['opinions','Opinie','opinion'],['history','Historia','clock']);
  }
  if(manage)tabs.push(['settings','Ustawienia','settings']);
  if(tab==='reservations')tab='history';
  const activeTab=configuring?['availability','Dostępność']:tabs.find(([key])=>key===tab)||tabs[0];
  tab=activeTab[0];
  const reviews=!draft?catalogReviewsFor(row):[];
  const average=reviews.length?catalogRatingLabel(reviews.reduce((sum,item)=>sum+Number(item.rating||0),0)/reviews.length):'';
  const content={
    overview:()=>reOverview(row,editing,preview),
    availability:()=>`${manage&&rdBookable(row)?rePaintCalendar(row):''}${editing?reSchedule(row):rdBookable(row)?rdAvailability(row):''}`,
    ideas:()=>reRelatedIdeas(row),
    opinions:()=>catalogResourceOpinionsViewV2(row,{showHeading:false}),
    history:()=>rdHistory(row),
    settings:()=>reSettings(row,editing)
  };
  rdSample=draft||editing||preview?row:null;
  const right=['overview','availability'].includes(tab)
    ? reRight(row,editing,preview,tab)
    : '';
  const reserveAside=!!right||(draft&&preview&&!row.termId&&tab==='overview');
  host.innerHTML=`<div class="rd-resource re-layout${reserveAside?'':' re-no-aside'}" ${rdSample?'data-booking-sample':''}><nav class="idea-section-nav" aria-label="Sekcje zasobu">${tabs.map(([key,label,icon])=>`<button class="idea-section-link ${key===(configuring?'overview':tab)?'on':''}" type="button" ${key===tab?'aria-current="page"':''} onclick="reTab('${key}',${draft})"><span aria-hidden="true">${icon==='calendar'?IC.cal:catalogResourceIcon(icon)}</span>${label}${key==='opinions'&&average?` <small>${average} ★</small>`:''}</button>`).join('')}</nav>
  <div class="re-main">${reHeading(row,draft,editing,preview,tab==='overview'?'':activeTab[1])}${content[tab]()}</div>
  ${right?`<aside class="re-right" data-resource-id="${escAttr(row.id)}" aria-label="${editing?'Zasady dostępności':'Dostępność i rezerwacje'}">${right}</aside>`:''}</div>`;
  const titleField=host.querySelector('#re-resource-name');
  if(titleField)reGrowInline(titleField);
  rdUpdateStatus();
  if(!rdSample)rdCheckWatches(rdRow());
  const week=host.querySelector('.rd-week-scroll');
  if(week){
    const state=rdState(row);
    const chosen=state.from&&state.from.slice(0,10)>=state.week&&state.from.slice(0,10)<=rdDayAdd(state.week,6)?reMinutes(rdClock(state.from)):state.day===rcDay()?rdNowMinutes():8*60;
    week.scrollTop=state.scrollToSelection||state.weekScroll==null?Math.max(0,(chosen/60-1)*36):state.weekScroll;
    state.scrollToSelection=false;
    week.addEventListener('scroll',()=>{state.weekScroll=week.scrollTop;},{passive:true});
  }
}

function reChooseType(query=''){
  const target=document.getElementById('re-types');if(!target)return;
  const terms=rcResourceTerms().filter(t=>t.id!=='resource-room');
  const choices=[{id:'resource-room',name:'Sala',resourceType:'space'},...terms];
  target.innerHTML=choices.filter(t=>duNorm(t.name+' '+rcTypes[rcType({},t)]).includes(duNorm(query))).map(t=>
    `<button type="button" data-id="${escAttr(t.id)}" onclick="closeAppModal();reCreateDraft({termId:this.dataset.id})">
      ${catalogResourceIcon('box')}<span>${escHtml(t.name)}<small>${escHtml(rcTypes[rcType({},t)]||'Zasób')}</small></span>›</button>`).join('')||'<p>Brak pasujących typów.</p>';
}
openCatalogResourceForm=function(config){
  if(config?.termId)return reCreateDraft(config);
  appModal(`<div class="re-type-picker"><h3>Dodaj zasób</h3><label>Wybierz typ zasobu
    <input type="search" class="finp" placeholder="Szukaj typu zasobu…" oninput="reChooseType(this.value)"></label>
    <div id="re-types"></div><div class="app-modal-actions"><button type="button" class="inv-secondary" onclick="closeAppModal()">Anuluj</button></div></div>`);
  reChooseType();document.querySelector('.re-type-picker input')?.focus();
};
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
  if(row.termId==='resource-room'){
    if(!row.space)meetingSpace.initDraft(row);
    return meetingSpace.renderDraft(host,row,route.tab||'overview');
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
  if(original.space?.items)return meetingSpace.render(host,original,catalogResourceDetailTab);
  const hasEdit=reEdit?.row.id===original.id&&rdEditor(original);
  const preview=!!(hasEdit&&reEdit.preview);
  reRenderLayout(host,hasEdit?reEdit.row:original,{editing:hasEdit&&!preview,preview,tab:catalogResourceDetailTab});
};

if(document.getElementById('s-resource')?.classList.contains('on'))renderCatalogResourceDetail();
if(document.getElementById('s-resource-new')?.classList.contains('on'))renderCatalogResourceForm();
