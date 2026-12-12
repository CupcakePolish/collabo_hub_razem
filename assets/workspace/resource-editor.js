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
  reSection='';reErrors=[];reSaveFailed=false;reEdit=null;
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
  reInput({name:button.dataset.name,value:button.dataset.value,type:'text'},true);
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
  if(!from||!to||from>to)return toast('Wybierz poprawny zakres niedostępności.','warn');
  row.schedule||={mode:'always'};
  row.schedule.exceptions=[...(row.schedule.exceptions||[]),{id:crypto.randomUUID(),from:from+'T00:00',to:rdDayAdd(to,1)+'T00:00'}];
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
  if(!rdPersist(original,snapshot))return;
  reEdit=null;reSection='';reErrors=[];reRender();toast('Zapisano zmiany zasobu.','ok');
}
