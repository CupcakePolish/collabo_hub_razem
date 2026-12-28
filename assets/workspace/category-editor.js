function renderCategoryEditor(){
  const host=document.getElementById('s-category-editor');
  if(categorySession?.owner!==categoryDraftKey()){
    categorySession={owner:categoryDraftKey(),draft:categoryDrafts()[0]||{area:'resource',parent:'',name:'',description:'',icon:'layers',inherit:true}};
  }
  const d=categorySession.draft;
  const paths={
    layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
    back:'M20 12H4m7-7-7 7 7 7',save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8',
    eye:'M2 12Q12-4 22 12 12 28 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    send:'M2 10l20-8-7 20-4-9zM11 13 22 2',edit:'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6M12 7v.5',
    tree:'M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6zM12 8v4m-7 4v-4h14v4',
    link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
    palette:'M12 2a10 10 0 1 0 0 20c4 0-2-7 4-7h2c7 0 4-13-6-13M6 12h.5M9 7h.5M14 6h.5M18 10h.5',
    form:'M4 2h11l5 5v15H4z M14 2v6h6M8 12h8M8 16h4',
    card:'M2 5h20v14H2zM6 10h4v4H6zM14 10h4m-4 4h3',
    page:'M4 2h16v20H4zM8 7h8M8 12h8M8 17h5'
  };
  const icon=k=>Object.hasOwn(paths,k)?`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`:dictionaryNavIcon(k);
  const symbols={layers:'Warstwy',resource:'Folder',competency:'Kompetencje',location:'Lokalizacja',concept:'Książka',city:'Miasto',palette:'Paleta',link:'Powiązanie'};
  if(!Object.hasOwn(symbols,d.icon))d.icon='layers';
  const group=(key,title,items)=>`<section><h2>${icon(key)}${title}</h2>${items.map(([id,text])=>`<button type="button" data-tab="${id}" aria-pressed="${id==='info'}">${icon(id)}${text}</button>`).join('')}</section>`;
  const name=()=>d.name.trim()||'Nowa kategoria';
  const area=()=>dictionaryAreas[d.area][0];
  const parent=()=>d.parent?DU_CATEGORIES[d.parent].plural:area();
  const path=()=>[area(),d.parent?parent():'',name()].filter(Boolean).join(' › ');
  const card=()=>`<div class="ce-card"><div class="ce-symbol">${icon(d.icon)}</div><div><strong>${escHtml(name())}</strong><span>Kategoria słownika</span></div>${d.description.trim()?`<p>${escHtml(d.description)}</p>`:''}</div>`;
  host.innerHTML=`<div class="ce-shell">
    <header class="ce-head">
      <button class="ce-back" type="button">${icon('back')}Słownik</button>${icon('arrow')}<h1>Edytor kategorii</h1>
      <span class="ce-state" role="status">Szkic</span>
      <button type="button" class="ch-btn-secondary" data-save>${icon('save')}Zapisz szkic</button>
      <button type="button" class="ch-btn-secondary" data-preview>${icon('eye')}Podgląd</button>
      <button type="button" class="ch-btn-primary" disabled title="Proponowanie kategorii nie jest jeszcze dostępne">${icon('send')}Zaproponuj</button>
    </header>
    <div class="ce-layout">
      <aside class="ce-nav" aria-label="Edytor kategorii">
        ${group('layers','Konfiguracja',[['info','Informacje'],['tree','Struktura'],['link','Powiązania'],['palette','Prezentacja']])}
        ${group('eye','Podgląd',[['form','Formularz pojęcia'],['card','Karta pojęcia'],['page','Strona pojęcia']])}
      </aside>
      <section class="ce-panel ce-info">
        <h2>Informacje o kategorii</h2><p>Podstawowe dane, które określają kategorię i jej miejsce w słowniku.</p>
        <div class="ce-identity">
          <button type="button" class="ce-symbol" aria-label="Zmień ikonę kategorii" title="Zmień ikonę kategorii"></button>
          <label>Nazwa kategorii <em>*</em><input required id="ce-name" placeholder="Wpisz nazwę kategorii"></label>
        </div>
        <label>Opis kategorii<textarea id="ce-description" rows="4" placeholder="Opisz, jakie pojęcia należą do tej kategorii"></textarea></label>
        <label>Miejsce w hierarchii<span class="ce-placement">${icon('resource')}<span></span>${icon('arrow')}<select aria-label="Miejsce w hierarchii"></select></span></label>
        <label class="ce-inherit">${icon('changes')}<span>Dziedziczenie struktury<small></small></span><input type="checkbox" role="switch" aria-label="Dziedziczenie struktury"></label>
      </section>
      <aside class="ce-panel ce-preview"><h2>Podgląd kategorii</h2>
        <details open><summary>W widoku słownika${icon('arrow')}</summary><div class="ce-tree"></div></details>
        <details open><summary>Karta kategorii${icon('arrow')}</summary><div class="ce-live"></div></details>
      </aside>
    </div></div>`;
  const $=selector=>host.querySelector(selector);
  const title=$('#ce-name'),description=$('#ce-description'),placement=$('.ce-placement select'),inherit=$('.ce-inherit input');
  title.value=d.name;description.value=d.description;inherit.checked=d.inherit;
  for(const [key,[label]] of Object.entries(dictionaryAreas)){
    placement.add(new Option(label,key));
    if(key==='location')for(const child of dictionaryLocationCategories)placement.add(new Option(label+' › '+DU_CATEGORIES[child].plural,child));
  }
  placement.value=d.parent||d.area;
  const counts={};
  for(const row of dictionaryEntries())if(row.status!=='archived')counts[row.category]=(counts[row.category]||0)+1;
  const nested=document.createElement('details');
  nested.open=true;
  $('.ce-tree').append(nested);
  function refresh(){
    $('.ce-identity button').innerHTML=icon(d.icon)+'<span>'+icon('edit')+'</span>';
    $('.ce-placement span').textContent=path();
    $('.ce-inherit small').textContent='Przejmuj właściwości i ustawienia z kategorii nadrzędnej „'+parent()+'”.';
    $('.ce-live').innerHTML=card();
    const location=d.area==='location';
    const total=location?dictionaryLocationCategories.reduce((n,k)=>n+(counts[k]||0),0):counts[d.area]||0;
    const leaf=`<div class="ce-current${d.parent?' ce-nested':''}">${icon(d.icon)}<span>${escHtml(name())} (0)</span></div>`;
    nested.innerHTML=`<summary>${icon('arrow')}${icon('resource')}${area()} (${total})</summary>${d.parent?'':leaf}`+
      (location?dictionaryLocationCategories.map(k=>`<div>${icon(k)}${DU_CATEGORIES[k].plural} (${counts[k]||0})</div>${d.parent===k?leaf:''}`).join(''):'');
  }
  function change(){
    $('.ce-state').textContent='Szkic';
    d.name=title.value;d.description=description.value;d.inherit=inherit.checked;
    d.parent=dictionaryLocationCategories.includes(placement.value)?placement.value:'';
    d.area=d.parent?'location':placement.value;
    title.setCustomValidity('');
    refresh();
  }
  title.oninput=description.oninput=placement.onchange=inherit.onchange=change;
  $('.ce-identity button').onclick=()=>{
    appModal(`<h3>Ikona kategorii</h3><div class="ce-icons">${Object.entries(symbols).map(([k,label])=>`<button type="button" class="ch-btn-secondary" data-symbol="${k}" aria-pressed="${d.icon===k}" title="${label}" aria-label="${label}">${icon(k)}</button>`).join('')}</div>`);
    document.querySelectorAll('#app-modal [data-symbol]').forEach(button=>button.onclick=()=>{d.icon=button.dataset.symbol;change();closeAppModal()});
  };
  const tabs=host.querySelectorAll('[data-tab]');
  function selectTab(tab){
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b===tab)));
    $('.ce-info').hidden=$('.ce-preview').hidden=tab.dataset.tab!=='info';
  }
  tabs.forEach(tab=>tab.onclick=()=>selectTab(tab));
  $('.ce-back').onclick=()=>go('platform');
  $('[data-preview]').onclick=()=>appModal(`<h3>Podgląd kategorii</h3><p class="ce-path">Słownik › ${escHtml(path())}</p>${card()}`);
  $('[data-save]').onclick=()=>{
    if(!d.name.trim()){
      selectTab(tabs[0]);title.setCustomValidity('Wpisz nazwę kategorii.');title.reportValidity();return;
    }
    if(categorySession.owner!==categoryDraftKey())return;
    d.id||=Date.now().toString(36);
    try{
      localStorage.setItem(categorySession.owner,JSON.stringify([d,...categoryDrafts().filter(item=>item.id!==d.id)]));
      $('.ce-state').textContent='Zapisano szkic';
    }catch{toast('Nie udało się zapisać szkicu w tej przeglądarce.','warn')}
  };
  refresh();
}
