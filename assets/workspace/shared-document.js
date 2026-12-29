const sdViews=new Map(),sdAutosave=new Map();
const sdArgs=(...args)=>args.map(value=>escAttr(JSON.stringify(value))).join(',');
function sdView(id,did){
  const key=JSON.stringify([MY_NAME,id,did]);
  if(!sdViews.has(key))sdViews.set(key,{mode:'edit',panel:'notes',authors:true,section:'',left:Math.round(Math.min(300,innerWidth*.18)),right:Math.round(Math.min(460,innerWidth*.29)),zoom:100,outline:true,side:true,filter:'active',scroll:0});
  return sdViews.get(key);
}
function sdIcon(key){
  const paths={filter:'M3 4h18l-7 8v8l-4-2v-6Z',share:'M12 16V3m-5 5 5-5 5 5M3 13v8h18v-8',collapse:'m13 5-7 7 7 7m6-14-7 7 7 7',link:'M9 15l6-6M7 12l-2 2a4 4 0 0 0 6 6l3-3M10 7l3-3a4 4 0 0 1 6 6l-2 2',voteBars:'M4 20v-8h3v8zm7 0V4h3v16zm7 0V9h3v11z',check:'M5 12l5 5L20 6',circle:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',vote:'m13 3 8 8-3 3-8-8Zm-1 6-8 8m5-4 3 3M3 21h12',eye:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm10-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4',back:'M19 12H5m7-7-7 7 7 7',close:'m6 6 12 12M18 6 6 18',list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1m-1 7h1'};
  return paths[key]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`:documentEditorIcon(key);
}
function sdButton(label,action,classes='',icon=''){
  return `<button type="button" class="${classes}" onclick="${action}" ${icon?'aria-label="'+escAttr(label)+'"':''}>${icon?sdIcon(icon):''}${label}</button>`;
}
function sdMenu(label,summary,body){
  return `<details class="sd-menu" onkeydown="if(event.key==='Escape'){this.open=false;this.querySelector('summary').focus()}"><summary aria-label="${escAttr(label)}" title="${escAttr(label)}" onmousedown="event.preventDefault()">${summary}</summary><div class="sd-menu-items">${body}</div></details>`;
}
function sdStatus(section){
  if(section.overturned||section.state==='rejected')return ['rejected','Do poprawy','clock'];
  return {accepted:['accepted','Zatwierdzona','check'],pending:['pending','W głosowaniu','vote'],review:['review','Do recenzji','clock']}[section.state]||['draft','Robocza',section.penHolder?'pen':'circle'];
}
function sdParticipants(d){
  return [...new Set([d.by,...(d.collaborators||[])].filter(Boolean))];
}
function sdCanWork(idea,d,section){
  return !!section&&isActiveProjectMember(idea)&&!projectWorkLocked(idea)&&!d.frozen&&!d.adopted&&!['accepted','pending'].includes(section.state);
}
function sdCanStructure(idea,d){
  return !!d&&isActiveProjectMember(idea)&&!projectWorkLocked(idea)&&!d.frozen&&!d.adopted&&sdParticipants(d).includes(MY_NAME);
}
function sdRoot(){return document.querySelector('.sd-workspace');}
function sdReopen(id,did){
  const page=sdRoot()?.querySelector('.sd-page');
  const state=sdView(id,did);
  if(page)state.scroll=page.scrollTop;
  saveDocHtml(id);openIdea(id,true);
}
function sdChange(id,did,key,value){
  const {d}=docSectionOf(id,did,'');if(!d)return;
  const state=sdView(id,did);
  if(key==='authors'&&state.mode==='edit'){key='drawer';value=value?'':'plan';}
  if(key==='outline'&&state.mode==='edit'){key='drawer';value=state.drawer==='plan'?'':'plan';}
  if(key==='panel'||key==='mode')state.drawer='';
  state[key]=value;
  if(key==='mode'){state.side=true;if(value==='votes')state.panel='comments';if(value==='edit')state.panel='notes';}
  if(key==='panel'||(key==='side'&&value))state.focusWriting=false;
  if(key==='panel'){state.side=true;d._discussionOpen=value==='discussion'||value==='chat';}
  sdReopen(id,did);
}
function sdFocus(id,did,sid,doScroll=true){
  const {d,section}=docSectionOf(id,did,sid);if(!section)return;
  const state=sdView(id,did),root=sdRoot();
  const changed=state.section!==sid;
  if(changed){delete state.voteId;delete state.comment;}
  state.section=sid;
  if(state.mode!=='edit'){sdReopen(id,did);return;}
  if(doScroll&&!section.open){section.open=true;sdReopen(id,did);requestAnimationFrame(()=>sdScrollSection(sid));return;}
  root?.querySelectorAll('[data-sd-outline],[data-doc-section-id]').forEach(node=>{
    const current=(node.dataset.sdOutline||node.dataset.docSectionId)===sid;
    node.classList.toggle('sd-current',current);
    if(node.hasAttribute('data-sd-outline'))node.setAttribute('aria-current',String(current));
  });
  if(changed&&root?.querySelector('.sd-tools'))root.querySelector('.sd-tools').outerHTML=sdRibbon(ideas.find(i=>i.id===id),d,state);
  const panel=root?.querySelector('.sd-context');
  if(panel&&state.panel!=='notes'&&state.panel!=='chat'&&!panel.contains(document.activeElement))panel.innerHTML=sdContext(ideas.find(i=>i.id===id),d,state);
  const counter=root?.querySelector('.sd-foot span');
  if(counter)counter.textContent='Sekcja '+(ensureDocSections(d).indexOf(section)+1)+' z '+ensureDocSections(d).length+(root.querySelectorAll('.sd-page .doc-section-card').length<d.sections.length?' · Widoczne '+root.querySelectorAll('.sd-page .doc-section-card').length+' z '+d.sections.length:'');
  if(doScroll)sdScrollSection(sid);
}
function sdScrollSection(sid){
  const card=[...(sdRoot()?.querySelectorAll('.doc-section-card')||[])].find(el=>el.dataset.docSectionId===sid);
  card?.scrollIntoView({block:'start',behavior:'smooth'});
}
function sdTrackReading(page){
  const root=page.closest('.sd-workspace');
  if(root.dataset.mode!=='edit')return;
  sdSyncMargins(root);
  const top=page.getBoundingClientRect().top+62,cards=[...page.querySelectorAll('.doc-section-card')];
  const card=cards.find(el=>el.getBoundingClientRect().bottom>top);
  if(card&&!card.classList.contains('sd-current'))sdFocus(Number(root.dataset.ideaId),root.dataset.docId,card.dataset.docSectionId,false);
}
function sdResize(event,key){
  const root=event.currentTarget.closest('.sd-workspace'),id=Number(root.dataset.ideaId),state=sdView(id,root.dataset.docId);
  event.preventDefault();
  const start=event.clientX,width=root.querySelector(key==='left'?'.sd-outline':'.sd-context')?.offsetWidth||state[key];
  const move=e=>{
    state[key]=Math.max(155,Math.min(Math.min(520,root.clientWidth*.38),width+(e.clientX-start)*(key==='left'?1:-1)));
    root.style.setProperty('--sd-'+key,state[key]+'px');
  };
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',()=>window.removeEventListener('pointermove',move),{once:true});
}
function sdOutline(idea,d,state){
  const args=sdArgs(idea.id,d.did),ballot=state.mode==='votes',sections=ensureDocSections(d);
  if(state.authors&&state.mode==='edit')return sdAuthors(idea,d,sections);
  const approved=sections.filter(s=>s.state==='accepted').length;
  return `<aside class="sd-outline" aria-label="Plan dokumentu"><header><strong>Plan dokumentu</strong>${state.mode==='edit'?sdButton('Autorzy',`sdChange(${args},'authors',true)`,'sd-author-toggle'):''}${sdButton('Zwiń plan',`sdChange(${args},'outline',false)`,'sd-icon','collapse')}</header>
  ${sections.map((section,index)=>{
    const [status,label,icon]=sdStatus(section);
    return `<div class="sd-outline-row" style="--sd-depth:${section.parentId?1:0}">
      ${ballot?`<input type="checkbox" aria-label="Zaznacz ${escAttr(section.title)}" ${(d._selectedSections||[]).includes(section.id)?'checked':''} ${documentSectionEligible(idea,d,section)?'':'disabled'} onchange="selectDocumentSections(${args},${sdArgs(section.id)},this.checked)">`:''}
      <button type="button" class="${state.section===section.id?'sd-current':''}" data-sd-outline="${escAttr(section.id)}" aria-current="${state.section===section.id}" ${state.mode==='edit'&&!sdVisible(section,state.filters)?'disabled title="Ukryto w filtrach"':''} onclick="${state.mode==='edit'?'sdPlanFocus':'sdFocus'}(${args},${sdArgs(section.id)})"><span class="sd-grip" draggable="${sdCanStructure(idea,d)&&status!=='pending'}">⠿</span><span>${sdNumber(section,index)}</span><span class="sd-state ${status}" title="${label}">${status==='accepted'?sdIcon('lock'):status==='draft'?'':sdIcon(icon)}</span></button></div>`;
  }).join('')}
  ${sdCanStructure(idea,d)?sdButton('＋ Dodaj sekcję',`sdAdd(${args})`,'sd-add') :''}
  <section class="sd-progress"><strong>Postęp zatwierdzania</strong><div>${sections.map(s=>`<i class="${s.state==='accepted'?'done':''}"></i>`).join('')}</div>${approved} z ${sections.length} sekcji</section></aside>`;
}
function sdNumber(section,index){
  return (index+1)+'. '+escHtml(section.title.replace(/^\d+\.\s+/,''));
}
// Keep the paper's unscaled width independent of zoom, even when it overflows.
function sdCenterPaper(page){
  const sheet=page.querySelector('.sd-sheet');
  page.scrollLeft=Math.max(0,(sheet.getBoundingClientRect().width-page.clientWidth)/2+parseFloat(getComputedStyle(page).paddingLeft));
}
function sdFitPaper(page){
  const css=getComputedStyle(page);
  const width=page.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
  page.style.setProperty('--sd-sheet-width',width+'px');
  sdCenterPaper(page);
}
function sdZoom(el,value,clientY){
  const root=el.closest('.sd-workspace'),state=sdView(Number(root.dataset.ideaId),root.dataset.docId);
  const page=root.querySelector('.sd-page'),sheet=page.querySelector('.sd-sheet');
  const bounds=page.getBoundingClientRect();
  const anchor=clientY>=bounds.top&&clientY<=bounds.bottom?clientY:bounds.top+page.clientHeight/2;
  const offset=(anchor-sheet.getBoundingClientRect().top)/state.zoom;
  state.zoom=Math.max(60,Math.min(180,Math.round(Number(value))));
  sheet.style.setProperty('--sd-zoom',state.zoom/100);
  sdCenterPaper(page);
  page.scrollTop+=sheet.getBoundingClientRect().top+offset*state.zoom-anchor;
  root.querySelector('.sd-foot input').value=state.zoom;
  root.querySelector('.sd-foot output').textContent=state.zoom+'%';
  page.dispatchEvent(new Event('sd-zoom'));
}
function sdToggleMargins(button){
  const root=button.closest('.sd-workspace'),state=sdView(Number(root.dataset.ideaId),root.dataset.docId);
  const page=root.querySelector('.sd-page'),card=page.querySelector('.sd-current.doc-section-card');
  const before=card?.getBoundingClientRect().top;
  state.focusWriting=!state.focusWriting;
  root.classList.toggle('sd-writing-only',state.focusWriting);
  button.setAttribute('aria-pressed',String(state.focusWriting));
  button.lastChild.textContent=state.focusWriting?'Pokaż marginesy':'Ukryj marginesy';
  sdFitPaper(page);
  if(card)page.scrollTop+=card.getBoundingClientRect().top-before;
  page.dispatchEvent(new Event('sd-zoom'));
}
const sdPaperResize=new ResizeObserver(entries=>{
  for(const {target} of entries)if(target.isConnected)sdFitPaper(target);
});
function sdMountZoom(root,page,state){
  sdPaperResize.disconnect();
  sdFitPaper(page);
  sdPaperResize.observe(page);
  if(page.dataset.zoomReady)return;
  page.dataset.zoomReady='1';
  const layout=root.querySelector('.sd-layout');
  let pinch=null,requested=state.zoom,frame=0,lastWheel=0;
  function schedule(value,y){
    requested=Math.max(60,Math.min(180,value));
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      if(page.isConnected)sdZoom(page,requested,y);
    });
  }
  layout.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();
    if(pinch!==null)return;
    if(!frame&&(e.timeStamp-lastWheel>200||Math.round(requested)!==state.zoom))requested=state.zoom;
    lastWheel=e.timeStamp;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?page.clientHeight:1);
    const speed=Math.abs(delta)<12 ? .01 : .0015;
    schedule(requested*Math.exp(-Math.max(-.15,Math.min(.15,delta*speed))),e.clientY);
  },{passive:false});
  // Safari reports trackpad pinch as GestureEvents instead of Ctrl+wheel.
  layout.addEventListener('gesturestart',e=>{e.preventDefault();pinch=state.zoom;},{passive:false});
  layout.addEventListener('gesturechange',e=>{
    e.preventDefault();
    if(pinch!==null&&Number.isFinite(e.scale))schedule(pinch*e.scale,e.clientY);
  },{passive:false});
  layout.addEventListener('gestureend',e=>{e.preventDefault();pinch=null;},{passive:false});
}
function sdLink(){
  const ctx=wordEditorContext();
  if(!ctx)return toast('Zaznacz tekst w edytowanej sekcji.','warn');
  const url=prompt('Adres linku','https://');
  if(url&&safeUserUrl(url,'link'))wordRun('createLink',url);
}
function sdRibbon(idea,d,state){
  const args=sdArgs(idea.id,d.did);
  if(state.mode!=='edit')return `<nav class="sd-ribbon sd-modes">${sdButton('Wróć do edycji',`sdChange(${args},'mode','edit')`,'','back')}
    ${sdButton('Głosowania',`sdChange(${args},'mode','votes')`,state.mode==='votes'?'sd-current':'')}
    ${sdButton('Historia wersji',`sdChange(${args},'mode','history')`,state.mode==='history'?'sd-current':'')}
    ${state.mode==='preview'&&d.officialVersions?.length?`<button onclick="sdChange(${args},'official',${!state.official})">${state.official?'Wersja robocza':'Wersja oficjalna'}</button>`:''}</nav>`;
  const cmd=(label,title,command,value)=>`<button type="button" title="${title}" aria-label="${title}" onmousedown="event.preventDefault()" onclick="wordRun(${sdArgs(...(value===undefined?[command]:[command,value]))})">${label}</button>`;
  const select=(label,choices,command)=>sdMenu(label,escHtml(label)+' ⌄',choices.map(choice=>cmd(escHtml(choice),escAttr(choice),command,choice)).join(''));
  const alignment=[['left','Do lewej','justifyLeft'],['center','Wyśrodkuj','justifyCenter'],['right','Do prawej','justifyRight'],['justify','Wyjustuj','justifyFull']];
  const more=renderDocumentRibbon(idea,d).replace(/<nav[\s\S]*?<\/nav>/,'').replace(/<select aria-label="Czcionka"[\s\S]*?<\/select><select aria-label="Rozmiar czcionki"[\s\S]*?<\/select>/,'');
  const sid=sdArgs(state.section),section=ensureDocSections(d).find(s=>s.id===state.section);
  const suggest=`sdCompose(${args},${sid},'suggestion',true)`;
  const comment=`sdCompose(${args},${sid},'comment',true)`;
  const lock=section?.penHolder===MY_NAME;
  const toggle=key=>`sdChange(${args},'${key}',${!state[key]})`;
  const link=sdButton('Link','sdLink()','sd-icon','link');
  return `<div class="sd-tools"><nav class="sd-tabs">
    ${sdMenu('Plik','Plik',sdButton('Zmień nazwę',`openDocRename(${args})`)+sdButton('Pobierz dokument',`sdExport(${args})`)+sdButton('Duplikuj',`duplicateSharedDoc(${args})`)+sdButton('Historia wersji',`sdChange(${args},'mode','history')`))}
    <button class="sd-main-tab" onclick="this.parentElement.querySelectorAll('details').forEach(el=>el.open=false)">Narzędzia główne</button>
    ${sdMenu('Wstaw','Wstaw',sdButton('Link','sdLink()')+sdButton('Komentarz',comment)+sdButton('Sekcja',`sdAdd(${args})`))}
    ${sdMenu('Układ','Układ',sdButton((state.mode==='edit'?state.drawer==='plan':state.outline)?'Zwiń plan':'Pokaż plan',toggle('outline'))+sdButton(state.side?'Zwiń panel':'Pokaż panel',toggle('side'))+cmd('Zwiększ wcięcie','Zwiększ wcięcie','indent')+cmd('Zmniejsz wcięcie','Zmniejsz wcięcie','outdent'))}
    ${sdMenu('Recenzja','Recenzja',sdButton('Komentarze',`sdChange(${args},'panel','comments')`)+sdButton('Zaproponuj zmianę',suggest)+sdButton('Historia wersji',`sdChange(${args},'mode','history')`))}
    ${sdButton('Głosowania',`sdChange(${args},'mode','votes')`)}
    ${sdMenu('Widok','Widok',sdButton('Podgląd',`sdChange(${args},'mode','preview')`)+sdButton('Powiększenie 100%','sdZoom(this,100)')+sdButton('Komunikator',`sdChange(${args},'panel','chat')`))}
  </nav><div class="sd-ribbon">
    ${cmd(wordIcon('undo'),'Cofnij','undo')}${cmd(wordIcon('redo'),'Ponów','redo')}<i></i>
    ${sdMenu('Style akapitu','Normalny ⌄',wordStyles(d).map((style,index)=>`<button onmousedown="event.preventDefault()" onclick="wordApplyStyle(${index})">${escHtml(style.name)}</button>`).join(''))}
    ${select('Georgia',['Inter','Arial','Georgia','Verdana','Times New Roman','Courier New'],'fontName')}
    ${select('16',['10','11','12','14','16','18','20','24','28','32','36'],'fontSize')}<i></i>
    ${cmd('<b>B</b>','Pogrubienie','bold')}${cmd('<i>I</i>','Kursywa','italic')}${cmd('<u>U</u>','Podkreślenie','underline')}<i></i>
    ${alignment.map(([icon,label,key])=>cmd(wordIcon(icon),label,key)).join('')}<i></i>
    ${cmd(wordIcon('bullets'),'Lista punktowana','insertUnorderedList')}${cmd(wordIcon('numbers'),'Lista numerowana','insertOrderedList')}<i></i>
    ${link}${sdButton('Komentarz',comment,'sd-icon','comment')}
    ${sdMenu('Więcej narzędzi','⋯',more)}
    ${isActiveProjectMember(idea)?sdButton('Zaproponuj',suggest,'sd-edge','pen'):''}
    ${sdCanWork(idea,d,section)?sdButton(lock?'Odblokuj':section.penHolder?'Poproś o pióro':'Zablokuj',`${lock?'sdRelease':section.penHolder?'sdRequest':'sdReserve'}(${args},${sid})`,'sd-edge','lock'):''}
  </div></div>`;
}
function sdSection(idea,d,section,index,state){
  const template=document.createElement('template');template.innerHTML=renderDocumentPageSection(idea,d,section,index);
  const card=template.content.firstElementChild,args=sdArgs(idea.id,d.did,section.id),canWork=sdCanWork(idea,d,section);
  const [status,label,icon]=sdStatus(section);
  const paragraphs=[...card.querySelectorAll('.doc-section-read p')];
  for(const lease of (section.paragraphLeases||[]).filter(item=>item.end>Date.now())){
    const paragraph=paragraphs[lease.index];
    if(!paragraph)continue;
    paragraph.classList.add('sd-leased-paragraph');
    card.querySelector('.doc-section-summary')?.insertAdjacentHTML('afterend',`<div class="sd-paragraph-status">${sdIcon('pen')} Akapit ${lease.index+1} · <b>${escHtml(lease.owner)}</b> · <span data-sd-lease="${lease.end}">${sdTimeLeft(lease.end)}</span>
      ${lease.owner===MY_NAME?sdButton('Edytuj akapit',`sdParagraphEdit(${args},${lease.index})`)+sdButton('Oddaj',`sdParagraphRelease(${args},${lease.index})`):''}</div>`);
  }
  card.dataset.sdStatus=status;card.classList.toggle('sd-current',section.id===state.section);
  const title=card.querySelector('.doc-section-title');if(title)title.innerHTML=sdNumber(section,index);
  const statusElement=card.querySelector('.document-section-status');if(statusElement){statusElement.title=label;statusElement.innerHTML=status==='accepted'||status==='pending'||status==='review'?`<span class="sd-state ${status}">${sdIcon(status==='accepted'?'lock':icon)} ${status==='accepted'?'Zatwierdzono':label}</span>`:'';}
  if(state.panel==='ballot'&&section.id===state.section){
    const vote=sdCurrentVote(idea,d,section.id),body=card.querySelector('.doc-section-read');
    if(body&&vote?.previousSection&&typeof vote.documentProposal?.html==='string'){
      const before=sdPlain(vote.previousSection.html),after=sdPlain(vote.documentProposal.html);
      const {start,end}=sdDiffBounds(before,after);
      const oldText=before.slice(start,before.length-end),newText=after.slice(start,after.length-end);
      const offset=body.textContent.indexOf(oldText,Math.max(0,start-(before.length-body.textContent.length)));
      if(vote.open&&oldText&&offset>=0){
        const range=sdTextRange(body,offset,offset+oldText.length);
        if(range){
          const del=document.createElement('del'),ins=document.createElement('ins');
          del.textContent=oldText;ins.textContent=newText;
          range.deleteContents();range.insertNode(del);del.after(ins);
        }
      }
    }
  }
  const discussion=card.querySelector('.document-section-comments');
  if(discussion)discussion.setAttribute('onclick',`sdSectionPanel(${args},'discussion')`);
  if(!canWork){
    const editor=card.querySelector('.doc-section-editor');
    if(editor){editor.contentEditable='false';editor.classList.replace('doc-section-editor','doc-section-read');}
    card.querySelectorAll('.doc-section-actions,.doc-section-vote-form').forEach(el=>el.remove());
  }
  const summary=card.querySelector('.doc-section-summary');
  if(summary){
    const holder=section.penHolder,until=section.penLease?.end;
    summary.hidden=!canWork;
    summary.innerHTML=canWork?`${sdIcon(holder?'lock':'pen')}${holder?`<span>Pióro ma ${sdProfile(holder,{avatar:true,ideaId:idea.id})}${until?` · <span data-sd-lease="${until}">${sdTimeLeft(until)}</span>`:''}</span>`:'<span>Pióro dostępne</span>'}
      ${holder===MY_NAME?sdButton('Oddaj pióro',`sdRelease(${args})`):holder?sdButton((section.penRequests||[]).includes(MY_NAME)?'W kolejce':'Poproś o pióro',`sdRequest(${args})`):sdButton('Weź pióro',`sdReserve(${args})`) }`:'';
  }
  const menu=card.querySelector('.doc-section-menu');
  if(menu){
    menu.querySelectorAll('button').forEach(button=>{if(/openPassDocSectionPen|startDocSectionApproval/.test(button.getAttribute('onclick')||''))button.remove();});
    if(canWork){
      menu.insertAdjacentHTML('beforeend',sdButton('Zaplanuj rezerwację',`sdReserve(${args},'schedule')`)+(section.penHolder===MY_NAME?sdButton('Przedłuż rezerwację',`sdReserve(${args},'extend')`)+sdButton('Przekaż pióro',`sdTransfer(${args})`)+sdButton('Oznacz do recenzji',`sdReview(${args})`):''));
      if(sdCanStructure(idea,d))menu.insertAdjacentHTML('beforeend',sdButton('Przenieś wyżej',`sdMove(${args},-1)`)+sdButton('Przenieś niżej',`sdMove(${args},1)`)+sdButton('Dodaj podsekcję',`sdAdd(${sdArgs(idea.id,d.did)},${sdArgs(section.id)})`)+sdButton('Podziel zaznaczoną sekcję',`sdSplit(${args})`)+sdButton('Połącz z następną sekcją',`sdMerge(${args})`));
    }
  }
  if(isActiveProjectMember(idea)&&section.open)card.insertAdjacentHTML('beforeend',`<div class="sd-section-links">${sdButton('Zaproponuj zmianę',`sdCompose(${args},'suggestion',true)`,'','pen')}${sdButton('Utwórz prywatny wariant',`sdVariant(${args})`,'','lock')}</div>`);
  return card.outerHTML;
}
function sdDefaultFilters(){
  return {preset:'all',sections:[],authors:[],statuses:[],date:'',hideAuthors:false};
}
function sdPersonalView(id,did){
  const state=sdView(id,did);
  if(!state.filters){
    state.storageKey='sd-view:'+JSON.stringify([MY_NAME,id,did]);
    state.filters=sdDefaultFilters();
    try{Object.assign(state.filters,JSON.parse(localStorage.getItem(state.storageKey)));}catch{}
  }
  return state.filters;
}
function sdDay(section){
  if(!section.lastSaved)return '';
  const day=new Date(section.lastSaved);
  return isNaN(day)?'':day.toLocaleDateString('sv-SE');
}
function sdMatches(section,preset){
  if(preset==='review')return ['review','pending','rejected'].includes(sdStatus(section)[0]);
  if(preset==='today')return sdDay(section)===new Date().toLocaleDateString('sv-SE');
  if(preset==='mine')return section.comments?.some(c=>c.by===MY_NAME||c.replies?.some(r=>r.by===MY_NAME));
  return true;
}
function sdVisible(section,f){
  return !f.sections.includes(section.id)&&sdMatches(section,f.preset)&&
    (!f.statuses.length||f.statuses.includes(sdStatus(section)[0]))&&(!f.date||sdDay(section)===f.date);
}
function sdFilterChange(id,did,key,value){
  const state=sdView(id,did),f=sdPersonalView(id,did),panel=sdRoot().querySelector('.sd-filters');
  if(key==='save'){
    try{localStorage.setItem(state.storageKey,JSON.stringify(f));toast('Zapisano Twój widok dokumentu.','ok');}
    catch{toast('Nie udało się zapisać widoku.','warn');}
    return;
  }
  if(key==='clear'||key==='preset'){
    state.filters=sdDefaultFilters();
    if(key==='preset')Object.assign(state.filters,{preset:value,authors:f.authors,hideAuthors:f.hideAuthors});
  }else if(key==='hideAuthors'){
    f.hideAuthors=value;f.authors=[];
  }else if(Array.isArray(f[key])){
    if(key==='authors'&&f.hideAuthors){
      f.authors=Array.from(panel.querySelectorAll('[data-author-name]'),el=>el.dataset.authorName);
      f.hideAuthors=false;
    }
    f[key]=f[key].includes(value)?f[key].filter(x=>x!==value):[...f[key],value];
  }else f[key]=value;
  if(panel){
    state.groups=Array.from(panel.querySelectorAll('details[open]'),el=>el.dataset.group);
    state.filterScroll=panel.scrollTop;
  }
  sdReopen(id,did);
}
function sdPlanFocus(id,did,sid){
  const state=sdView(id,did);
  state.drawer='';state.section=sid;
  docSectionOf(id,did,sid).section.open=true;
  sdReopen(id,did);requestAnimationFrame(()=>sdScrollSection(sid));
}
function sdViewRail(idea,d,state,names,visible){
  const args=sdArgs(idea.id,d.did),f=state.filters,sections=d.sections;
  const change=(key,value)=>`sdFilterChange(${args},${sdArgs(key,value)})`;
  const drawer=key=>`sdChange(${args},'drawer','${state.drawer===key?'':key}')`;
  const rail=[['Plan','list',drawer('plan'),state.drawer==='plan'],['Filtry','filter',drawer('filters'),state.drawer==='filters'||visible.length!==sections.length||f.hideAuthors||f.authors.length],
    ['Uwagi','comment',`sdChange(${args},'panel','${state.panel==='comments'&&state.side?'notes':'comments'}')`,state.side&&state.panel==='comments'],
    ['Decyzje','vote',`sdChange(${args},'panel','${state.panel==='ballot'&&state.side?'notes':'ballot'}')`,state.side&&state.panel==='ballot'],
    ['Historia','clock',`sdChange(${args},'mode','history')`,false]];
  let html=`<nav class="sd-view-rail" aria-label="Widok dokumentu">${rail.map(([label,icon,action,on])=>sdButton(label,action,on?'sd-selected':'',icon)).join('')}</nav>`;
  if(state.drawer==='plan')return html+`<div class="sd-drawer">${sdOutline(idea,d,{...state,authors:false})}</div>`;
  if(state.drawer!=='filters')return html;
  const group=(key,label,contents)=>`<details data-group="${key}" ${(state.groups||['sections']).includes(key)?'open':''}><summary>${label}</summary>${contents}</details>`;
  const check=(key,value,label,checked)=>`<label><input type="checkbox" ${checked?'checked':''} ${key==='authors'?'data-author-name="'+escAttr(value)+'"':''} onchange="${change(key,value)}">${label}</label>`;
  const allHidden=f.hideAuthors||names.every(n=>f.authors.includes(n));
  return html+`<aside class="sd-drawer sd-filters" aria-label="Filtry dokumentu">
    <header>Widok dokumentu ${sdButton('Zwiń',drawer('filters'),'sd-icon','collapse')}</header>
    <small>${sdIcon('eye')} Tylko u mnie</small>
    ${[['all','Cały dokument'],['review','Do sprawdzenia'],['today','Zmienione dziś'],['mine','Z moimi uwagami']].map(([key,title])=>sdButton(title+'<span>'+sections.filter(s=>sdMatches(s,key)).length+'</span>',change('preset',key),f.preset===key?'sd-selected':'')).join('')}
    <header>Doprecyzuj ${sdButton('Wyczyść',change('clear',true))}</header>
    ${group('sections','Sekcje',sdButton('Pokaż wszystkie',change('preset','all'))+sections.map((s,i)=>check('sections',s.id,sdNumber(s,i),!f.sections.includes(s.id))).join(''))}
    ${group('statuses','Status',[['draft','Robocze'],['review','W recenzji'],['pending','Do decyzji'],['accepted','Zatwierdzone'],['rejected','Do poprawy']].map(([k,label])=>check('statuses',k,label,f.statuses.includes(k))).join(''))}
    ${group('authors','Autorzy',sdButton(allHidden?'Pokaż wszystkich':'Ukryj wszystkich',change('hideAuthors',!allHidden))+'<small>Widoczność podpisów na marginesie</small>'+names.map(n=>check('authors',n,escHtml(n),!f.hideAuthors&&!f.authors.includes(n))).join(''))}
    ${group('date','Data zmiany',`<input type="date" aria-label="Data zmiany" value="${escAttr(f.date)}" onchange="sdFilterChange(${args},'date',this.value)">`)}
    ${sdButton('Zapisz widok',change('save',true),'sd-save-view','check')}
  </aside>`;
}
function sdRender(idea,d){
  const state=sdView(idea.id,d.did),sections=ensureDocSections(d),args=sdArgs(idea.id,d.did);
  const previous=sdRoot(),same=previous?.dataset.docId===d.did&&Number(previous.dataset.ideaId)===idea.id;
  if(same)state.scroll=previous.querySelector('.sd-page')?.scrollTop||0;
  if(!sections.some(section=>section.id===state.section))state.section=(sections.find(s=>s.state==='pending')||sections[0])?.id||'';
  if(!state.initialized){
    sections.forEach(section=>{section.open=true;});
    if(d.adopted)state.mode='preview';
    state.initialized=true;
  }
  const edit=state.mode==='edit',f=sdPersonalView(idea.id,d.did);
  const names=[...new Set(sections.flatMap(s=>[s.penHolder||s.lastWriter||s.by||d.by,...Object.values(s.paragraphAuthors||{}).map(p=>p?.by),...(s.paragraphLeases||[]).filter(l=>l.end>Date.now()).map(l=>l.owner)]).filter(Boolean))];
  const authors=edit?!f.hideAuthors&&names.some(name=>!f.authors.includes(name)):state.outline;
  const visible=edit?sections.filter(s=>sdVisible(s,f)):sections;
  if(edit&&!visible.some(s=>s.id===state.section))state.section=visible[0]?.id||'';
  const current=sections.find(section=>section.id===state.section);
  const content=state.mode==='votes'?sdVoteBody(idea,d,current):state.mode==='history'?sdHistory(idea,d,current):state.mode==='preview'?
    `<article class="sd-preview"><h1>${escHtml(d.title)}</h1>${(sdOfficial(d,state)?.sections||sections).map(section=>sanitizeRichHtml(section.html)).join('')}</article>`:
    `<div class="doc-section-list">${visible.length?visible.map(section=>sdSection(idea,d,section,sections.indexOf(section),state)).join(''):sections.length?sdButton('Brak widocznych sekcji · Wyczyść filtry',`sdFilterChange(${args},'clear')`,'sd-add'):''}</div>${sdCanStructure(idea,d)?sdButton('＋ Dodaj sekcję',`sdAdd(${args})`,'sd-add'):''}`;
  requestAnimationFrame(()=>sdMount(idea.id,d.did));
  return `<div class="doc-workspace doc-fullscreen sd-workspace${edit&&state.focusWriting?' sd-writing-only':''}" data-mode="${state.mode}" data-doc-id="${escAttr(d.did)}" data-idea-id="${idea.id}" style="--sd-left:${authors&&state.mode!=='preview'?state.left:0}px;--sd-right:${state.side&&state.mode!=='preview'?state.right:0}px">
    <header class="sd-head">
      ${sdButton('CollaboHub',`closeDoc(${idea.id})`,'sd-brand','back')}
      ${sdIcon('file')}<h1>${escHtml(d.title)}</h1><span class="sd-saved" role="status">${sdIcon('check')} Zapisano</span>
      <button class="sd-team" aria-label="Zespół dokumentu" onclick="sdTeam(${args})">${sdParticipants(d).slice(0,4).map(name=>`<span class="sd-avatar" title="${escAttr(name)}">${memberAvatarContent(name)}</span>`).join('')||'Współtwórcy'}</button>
      ${sdMenu('Udostępnij',sdIcon('share')+' Udostępnij',sdButton('Kopiuj link do widoku','sdCopyLink()')+sdButton('Zespół dokumentu',`sdTeam(${args})`)+sdButton('Pobierz kopię',`sdExport(${args})`))}
      ${sdButton(state.mode==='preview'?'Edycja':'Podgląd',`sdChange(${args},'mode','${state.mode==='preview'?'edit':'preview'}')`,'','eye')}
      ${sdMenu('Opcje dokumentu',(d.adopted?'Przyjęty':d.voting?'W głosowaniu':d.adoptionRejected?'Do poprawy':'Do zatwierdzenia')+' ⌄',sdButton('Zmień nazwę',`openDocRename(${args})`)+sdButton('Pobierz dokument',`sdExport(${args})`)+sdButton('Duplikuj dokument',`duplicateSharedDoc(${args})`)+sdButton('Historia wersji',`sdChange(${args},'mode','history')`)+(d.officialVersions?.length?sdButton('Powiąż oficjalną wersję z zadaniem',`sdLinkOfficial(${args})`):'')+(d.adopted?sdButton('Rozpocznij kolejną wersję',`sdNextVersion(${args})`):sdButton('Zgłoś do przyjęcia',`sdAdopt(${args})`))+sdButton((state.mode==='edit'?state.drawer==='plan':state.outline)?'Zwiń spis treści':'Pokaż spis treści',`sdChange(${args},'outline',${!state.outline})`)+sdButton(state.side?'Zwiń prawy panel':'Pokaż prawy panel',`sdChange(${args},'side',${!state.side})`))}
    </header>${sdRibbon(idea,d,state)}
    <div class="sd-layout">${edit?sdViewRail(idea,d,state,names,visible):''}${authors&&state.mode!=='preview'?sdOutline(idea,d,state):''}
      <main class="doc-fullscreen-page sd-page" onscroll="sdTrackReading(this)"><div class="sd-sheet" style="--sd-zoom:${state.zoom/100}">
      ${state.mode==='edit'?`<header class="sd-paper-heading"><h1>${escHtml(d.title)}</h1><small>${escHtml(idea.title||d.by)} · Wersja ${escHtml(String(d.version||d.versions?.length||1))}</small></header>`:''}${content}</div></main>
      ${state.side&&state.mode!=='preview'?`<aside class="sd-context">${sdContext(idea,d,state)}</aside>`:''}
      ${authors&&state.mode!=='preview'?'<div class="sd-separator sd-separator-left" onpointerdown="sdResize(event,\'left\')" aria-hidden="true"></div>':''}${state.side&&state.mode!=='preview'?'<div class="sd-separator sd-separator-right" onpointerdown="sdResize(event,\'right\')" aria-hidden="true"></div>':''}
    </div><footer class="sd-foot"><span>${current?'Sekcja '+(sections.indexOf(current)+1)+' z '+sections.length:'Brak sekcji'}${visible.length!==sections.length?' · Widoczne '+visible.length+' z '+sections.length:''}</span>
    ${edit?`<button type="button" class="sd-margin-switch" aria-pressed="${!!state.focusWriting}" onmousedown="event.preventDefault()" onclick="sdToggleMargins(this)">${sdIcon('eye')}${state.focusWriting?'Pokaż marginesy':'Ukryj marginesy'}</button>`:''}
    <button aria-label="Pomniejsz" onclick="sdZoom(this,+this.nextElementSibling.value-10)">−</button>
    <input type="range" min="60" max="180" step="1" value="${state.zoom}" aria-label="Powiększenie dokumentu" oninput="sdZoom(this,this.value)">
    <button aria-label="Powiększ" onclick="sdZoom(this,+this.previousElementSibling.value+10)">+</button><output>${state.zoom}%</output></footer></div>`;
}
async function sdCopyLink(){
  try{await navigator.clipboard.writeText(location.href);toast('Skopiowano link do bieżącego widoku.','ok');}
  catch{prompt('Skopiuj link do widoku',location.href);}
}
function sdReview(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME)return;
  sdFlush(id,did,sid);
  section.state='review';section.editing=false;
  queuePersistence();sdReopen(id,did);
}
// The global chat stays outside the editor so its windows survive document updates.
const sdChatBounds=new ResizeObserver(entries=>{
  const layout=entries[0]?.target;
  if(!layout?.isConnected){if(layout)sdChatBounds.unobserve(layout);return;}
  const rect=layout.getBoundingClientRect();
  document.body.style.setProperty('--sd-chat-top',rect.top+'px');
  document.body.style.setProperty('--sd-chat-height',rect.height+'px');
});
function sdMount(id,did){
  const root=sdRoot();
  if(!root||root.dataset.docId!==did||Number(root.dataset.ideaId)!==id)return;
  const state=sdView(id,did),page=root.querySelector('.sd-page');
  if(!document.getElementById('discover-chats'))renderDiscoverChats();
  sdChatBounds.disconnect();
  sdChatBounds.observe(root.querySelector('.sd-layout'));
  const filters=root.querySelector('.sd-filters');
  if(filters)filters.scrollTop=state.filterScroll||0;
  if(state.drawer&&state.mode==='edit'&&!root.dataset.dragReady)root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.target.closest('.sd-menu,textarea,[contenteditable=true]')){
      const index=state.drawer==='plan'?0:1;
      sdChange(id,did,'drawer','');
      requestAnimationFrame(()=>sdRoot()?.querySelectorAll('.sd-view-rail button')[index]?.focus());
    }
  });
  sdMountZoom(root,page,state);
  page.scrollTop=state.scroll;
  sdMountMargins(root,id,did);
  if(root.dataset.dragReady)return;
  root.dataset.dragReady='1';
  root.addEventListener('click',e=>{
    root.querySelectorAll('.sd-menu[open]').forEach(menu=>{
      if(!menu.contains(e.target)||e.target.closest('button'))menu.open=false;
    });
    const card=e.target.closest('[data-doc-section-id]');
    if(card&&state.mode==='edit'&&state.section!==card.dataset.docSectionId&&!e.target.closest('button,a,input,textarea,select'))sdFocus(id,did,card.dataset.docSectionId,false);
  });
  let source='';
  root.addEventListener('dragstart',e=>{
    if(!e.target.matches('.sd-grip'))return;
    source=e.target.closest('[data-sd-outline]').dataset.sdOutline;
    e.dataTransfer.setData('text/plain',source);e.dataTransfer.effectAllowed='move';
  });
  const clean=()=>root.querySelectorAll('.sd-drop').forEach(el=>el.classList.remove('sd-drop'));
  const target=e=>e.target.closest('[data-sd-outline],[data-doc-section-id]');
  root.addEventListener('dragover',e=>{
    if(!source||!target(e))return;
    e.preventDefault();clean();
    const el=target(e),rect=el.getBoundingClientRect();
    el.classList.add('sd-drop');
    el.classList.toggle('sd-after',e.clientY>rect.top+rect.height/2);
  });
  root.addEventListener('dragend',()=>{source='';clean()});
  root.addEventListener('drop',e=>{
    if(!source||!target(e))return;
    e.preventDefault();clean();
    const el=target(e),dest=el.dataset.sdOutline||el.dataset.docSectionId;
    const {idea,d,section}=docSectionOf(id,did,source);source='';
    if(!section||!sdCanStructure(idea,d)||sdHasReaction(idea,d,section.id))return;
    saveDocHtml(id);
    const parts=ensureDocSections(d),from=parts.indexOf(section),to=parts.findIndex(x=>x.id===dest);
    const pos=to+Number(el.classList.contains('sd-after'));
    if(from<0||to<0||from===to||pos===from||pos===from+1)return;
    if(parts.some(x=>x.parentId===section.id))return toast('Sekcję z podsekcjami przenieś z menu sekcji.','warn');
    if(parts.slice(Math.min(from,to),Math.max(from,to)+1).some(x=>x.state==='pending'||x.parentId!==section.parentId))return toast('Sekcje muszą być na tym samym poziomie i poza głosowaniem.','warn');
    parts.splice(from,1);parts.splice(from<pos?pos-1:pos,0,section);
    state.section=section.id;syncDocHtmlFromSections(d);queuePersistence();sdReopen(id,did);
  });
}
function sdSnapshot(section){
  return {id:section.id,title:section.title,html:section.html,parentId:section.parentId||''};
}
function sdVersion(section,reason){
  const versions=section.versions||=[];
  if(versions.at(-1)?.html===section.html&&versions.at(-1)?.title===section.title)return;
  versions.push({...sdSnapshot(section),at:new Date().toISOString(),by:MY_NAME,reason});
}
function sdFlush(id,did,sid){
  const key=id+':'+did+':'+sid;clearTimeout(sdAutosave.get(key));sdAutosave.delete(key);
  const {idea,d,section}=docSectionOf(id,did,sid),root=sdRoot();
  if(!section||!sdCanWork(idea,d,section)||!(section.penHolders||[]).includes(MY_NAME))return;
  const card=[...(root?.querySelectorAll('[data-doc-section-id]')||[])].find(el=>el.dataset.docSectionId===sid);
  const editor=root?.dataset.docId===did&&card?.querySelector('.doc-section-editor');
  if(!editor)return;
  const html=sanitizeRichHtml(editor.innerHTML);
  const changed=html!==section.html;
  if(changed){
    if(!section.versions?.length)sdVersion(section,'Wersja przed edycją');
    section.html=html;section.title=(editor.querySelector('h1,h2,h3')?.textContent||section.title).trim();
    section.lastWriter=MY_NAME;section.lastSaved=new Date().toISOString();syncDocHtmlFromSections(d);
  }
  const saved=root.querySelector('.sd-saved');
  const persisted=changed?persistNow():true;
  if(saved)saved.textContent=persisted?'✓ Zapisano':'Nie udało się zapisać lokalnie';
}
function sdScheduleAutosave(id,did,sid){
  const key=id+':'+did+':'+sid;clearTimeout(sdAutosave.get(key));
  const saved=sdRoot()?.querySelector('.sd-saved');if(saved)saved.textContent='Zapisywanie…';
  sdAutosave.set(key,setTimeout(()=>sdFlush(id,did,sid),650));
}
const sdStepBefore=docEditorStep;
docEditorStep=function(id,did,sid,direction){
  const result=sdStepBefore(id,did,sid,direction);
  if(sdRoot()?.dataset.docId===did)sdScheduleAutosave(id,did,sid);
  return result;
};
const sdTrackBefore=trackDocSectionEdit;
trackDocSectionEdit=function(id,did,sid,editor){
  const modern=editor.closest('.sd-workspace');
  if(modern){
    const {section}=docSectionOf(id,did,sid);
    if(section){
      const history=section._editHistory;
      Object.defineProperty(section,'_editHistory',{value:history,writable:true,configurable:true,enumerable:false});
    }
  }
  sdTrackBefore(id,did,sid,editor);
  if(modern){
    const {section}=docSectionOf(id,did,sid);
    if(section&&section.penHolders?.includes(MY_NAME)){
      section.lastWriter=MY_NAME;section.lastSaved=new Date().toISOString();
    }
    sdScheduleAutosave(id,did,sid);
  }
};
const sdSaveDraftBefore=saveDocSectionDraft;
saveDocSectionDraft=function(id,did,sid){
  if(!sdRoot())return sdSaveDraftBefore(id,did,sid);
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||!(section.penHolders||[]).includes(MY_NAME))return;
  sdFlush(id,did,sid);sdVersion(section,'Zapisano szkic');
  sdSaveDraftBefore(id,did,sid);queuePersistence();
};
const sdOpenThreadBefore=openDocThread;
openDocThread=function(id,did,threadId){
  const root=sdRoot();
  if(root?.dataset.docId===did){
    const {d}=docSectionOf(id,did,'');
    if(d){const state=sdView(id,did);state.focusWriting=false;state.side=true;if(!['discussion','chat'].includes(state.panel))state.panel='discussion';}
  }
  sdOpenThreadBefore(id,did,threadId);
};
const sdOpenDocBefore=openDoc;
openDoc=function(id,did){
  const root=sdRoot();
  if(root&&Number(root.dataset.ideaId)===id&&root.dataset.docId!==did)saveDocHtml(id);
  return sdOpenDocBefore(id,did);
};
const sdSaveBefore=saveDocHtml;
saveDocHtml=function(id){
  const root=sdRoot();
  if(root&&Number(root.dataset.ideaId)===id){
    for(const editor of root.querySelectorAll('.doc-section-editor'))sdFlush(id,root.dataset.docId,editor.closest('[data-doc-section-id]').dataset.docSectionId);
  }
  else sdSaveBefore(id);
};
window.addEventListener('pagehide',()=>{const root=sdRoot();if(root){saveDocHtml(Number(root.dataset.ideaId));persistNow();}});
function sdTimeLeft(end,now=Date.now()){
  const min=Math.max(0,Math.ceil((end-now)/60000));
  return min>60?`jeszcze ${Math.floor(min/60)} godz. ${min%60} min`:`jeszcze ${min} min`;
}
function sdLeaseConflict(a,b){return a.start<b.end&&b.start<a.end;}
function sdReserve(id,did,sid,mode='now'){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section))return;
  if(mode==='now'&&section.penHolder&&section.penHolder!==MY_NAME)return sdRequest(id,did,sid);
  appModal(`<h3>${mode==='schedule'?'Zaplanuj rezerwację':mode==='extend'?'Przedłuż rezerwację':'Weź pióro'}</h3>
    <form class="sd-form" onsubmit="event.preventDefault();sdSaveLease(${sdArgs(id,did,sid,mode)},this)">
    ${mode==='schedule'?'<label>Początek<input type="datetime-local" name="start" required></label>':''}
    <fieldset><legend>Czas pracy</legend>${[15,30,60].map(minutes=>`<label><input type="radio" name="preset" value="${minutes}" ${minutes===30?'checked':''}>${minutes} min</label>`).join('')}<label><input type="radio" name="preset" value="custom">Własny czas <input name="minutes" type="number" min="1" max="480" aria-label="Własny czas w minutach"></label></fieldset>
    <button class="sd-primary">Zapisz rezerwację</button></form>`);
}
function sdSaveLease(id,did,sid,mode,form){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section))return;
  const now=Date.now(),choice=form.elements.preset.value;
  const minutes=Number(choice==='custom'?form.elements.minutes.value:choice);
  const start=mode==='schedule'?Date.parse(form.elements.start.value):mode==='extend'?section.penLease?.end||now:now;
  const lease={owner:MY_NAME,start,end:start+minutes*60000};
  if(!Number.isFinite(start)||start<now-1000||!Number.isInteger(minutes)||minutes<1||minutes>480)return toast('Wybierz prawidłowy termin i czas pracy.','warn');
  if(mode==='extend'&&(section.penHolder!==MY_NAME||section.penRequests?.length))return toast('Nie można przedłużyć rezerwacji, gdy ktoś czeka na pióro.','warn');
  if([...(section.penBookings||[]),...(section.paragraphLeases||[])].some(item=>sdLeaseConflict(item,lease))||mode!=='extend'&&section.penLease&&sdLeaseConflict(section.penLease,lease))return toast('Sekcja jest zarezerwowana w tym terminie.','warn');
  if(mode==='now'&&section.penHolder&&section.penHolder!==MY_NAME)return toast('Pióro ma inna osoba.','warn');
  if(mode==='schedule'){
    if(section.penHolder&&!section.penLease)return toast('Wcześniejsza rezerwacja pióra nie ma terminu zakończenia.','warn');
    (section.penBookings||=[]).push(lease);
  }else if(mode==='extend'){
    section.penLease={...lease,start:section.penLease?.start||now};
  }else{
    Object.assign(section,{penLease:lease,penHolder:MY_NAME,penHolders:[MY_NAME],editing:true,open:true});
    section._editHistory=[section.html];section._editHistoryIndex=0;
  }
  queuePersistence();closeAppModal();sdReopen(id,did);
}
function sdRequest(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||!section.penHolder||section.penHolder===MY_NAME||(section.penRequests||[]).includes(MY_NAME))return;
  (section.penRequests||=[]).push(MY_NAME);
  notifyDemoPerson(section.penHolder,'Prośba o pióro: '+section.title,id,'dokumenty','documents',{did,sectionId:sid});
  queuePersistence();sdReopen(id,did);
}
function sdEndLease(idea,d,section,next='',now=Date.now()){
  if(section.penHolder===MY_NAME)sdFlush(idea.id,d.did,section.id);
  sdVersion(section,'Zapis po oddaniu pióra');
  section.penRequests=(section.penRequests||[]).filter(name=>name!==next);
  Object.assign(section,{penHolder:next,penHolders:next?[next]:[],editing:false,penLease:next?{owner:next,start:now,end:Math.min(now+1800000,...(section.penBookings||[]).filter(item=>item.start>now).map(item=>item.start))}:null});
  if(next)notifyDemoPerson(next,'Pióro jest dostępne: '+section.title,idea.id,'dokumenty','documents',{did:d.did,sectionId:section.id});
}
function sdRelease(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME)return;
  sdEndLease(idea,d,section,section.penRequests?.find(name=>isActiveProjectMember(idea,name))||'');
  syncDocHtmlFromSections(d);queuePersistence();sdReopen(id,did);
}
function sdTransfer(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME)return;
  appModal(`<h3>Przekaż pióro</h3><div class="sd-form">${participantsOf(idea).filter(name=>name!==MY_NAME&&isActiveProjectMember(idea,name)).map(name=>sdButton(escHtml(name),`sdTransferTo(${sdArgs(id,did,sid,name)})`)).join('')}</div>`);
}
function sdTransferTo(id,did,sid,name){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME||!isActiveProjectMember(idea,name))return;
  sdEndLease(idea,d,section,name);syncDocHtmlFromSections(d);queuePersistence();closeAppModal();sdReopen(id,did);
}
const sdTakeBefore=takeDocSectionPen,sdRequestBefore=requestDocSectionPen;
takeDocSectionPen=function(id,did,sid){if(sdRoot())return sdReserve(id,did,sid);return sdTakeBefore(id,did,sid);};
requestDocSectionPen=function(id,did,sid){if(sdRoot())return sdRequest(id,did,sid);return sdRequestBefore(id,did,sid);};
function sdUpdateLeases(){
  const root=sdRoot();if(!root)return;
  const id=Number(root.dataset.ideaId),did=root.dataset.docId,{idea,d}=docSectionOf(id,did,'');if(!d)return;
  const now=Date.now();let changed=false;
  for(const section of ensureDocSections(d)){
    if(d.adopted||d.frozen||['accepted','pending'].includes(section.state))continue;
    const paragraphLeases=(section.paragraphLeases||[]).filter(item=>item.end>now);
    if((section.paragraphLeases||[]).length!==paragraphLeases.length){
      section.paragraphLeases=paragraphLeases;changed=true;
    }
    const lease=section.penLease,bookings=section.penBookings||[];
    const ready=bookings.find(item=>item.start<=now&&item.end>now&&isActiveProjectMember(idea,item.owner));
    if(lease&&lease.end<=now){
      const next=ready?.owner||section.penRequests?.find(name=>isActiveProjectMember(idea,name))||'';
      sdEndLease(idea,d,section,next,now);changed=true;
    }
    if(ready&&(!section.penHolder||section.penHolder===ready.owner)){
      Object.assign(section,{penHolder:ready.owner,penHolders:[ready.owner],penLease:ready,editing:false});
      section.penBookings=bookings.filter(item=>item!==ready&&item.end>now);changed=true;
    }
  }
  root.querySelectorAll('[data-sd-lease]').forEach(label=>{
    label.textContent=sdTimeLeft(Number(label.dataset.sdLease),now);
    label.classList.toggle('sd-expiring',Number(label.dataset.sdLease)-now<=120000);
  });
  if(changed){syncDocHtmlFromSections(d);queuePersistence();sdReopen(id,did);}
}
setInterval(sdUpdateLeases,15000);
function sdAdd(id,did,parent=''){
  const {idea,d,section}=docSectionOf(id,did,parent);
  if(!d||!sdCanStructure(idea,d)||parent&&!section)return;
  saveDocHtml(id);
  const title='Nowa sekcja',sid=crypto.randomUUID();
  const parts=ensureDocSections(d),index=parent?parts.indexOf(section)+1:parts.length;
  parts.splice(index,0,{id:sid,parentId:parent,title,lastWriter:MY_NAME,lastSaved:new Date().toISOString(),html:'<h2>Nowa sekcja</h2><p><br></p>',state:'draft',open:true,editing:true,penHolder:MY_NAME,penHolders:[MY_NAME],penLease:{owner:MY_NAME,start:Date.now(),end:Date.now()+1800000}});
  const state=sdView(id,did);state.mode='edit';state.section=sid;
  queuePersistence();sdReopen(id,did);requestAnimationFrame(()=>{sdScrollSection(sid);sdRoot()?.querySelector(`[data-doc-section-id="${sid}"] .doc-section-editor`)?.focus({preventScroll:true});});
}
function sdMove(id,did,sid,offset){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!section||!sdCanStructure(idea,d)||section.state==='pending'||sdHasReaction(idea,d,sid))return;
  saveDocHtml(id);
  const parts=ensureDocSections(d),index=parts.indexOf(section),other=parts[index+offset];
  if(!other||other.state==='pending')return;
  [parts[index],parts[index+offset]]=[other,section];
  syncDocHtmlFromSections(d);queuePersistence();sdReopen(id,did);
}
function sdSplit(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid),selection=window.getSelection();
  if(!section||!sdCanStructure(idea,d)||!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME||!selection?.rangeCount)return;
  const editor=sdRoot()?.querySelector(`[data-doc-section-id="${CSS.escape(sid)}"] .doc-section-editor`),node=selection.anchorNode;
  if(!editor?.contains(node)||node===editor)return toast('Ustaw kursor w akapicie, od którego ma zacząć się nowa sekcja.','warn');
  let block=node.nodeType===1?node:node.parentElement;
  while(block.parentElement!==editor)block=block.parentElement;
  if(block===editor.firstElementChild)return;
  sdFlush(id,did,sid);sdVersion(section,'Przed podziałem');
  const siblings=[...editor.children],index=siblings.indexOf(block),key=crypto.randomUUID();
  section.html=sanitizeRichHtml(siblings.slice(0,index).map(el=>el.outerHTML).join(''));
  const html=sanitizeRichHtml('<h2>'+escHtml(section.title+' — ciąg dalszy')+'</h2>'+siblings.slice(index).map(el=>el.outerHTML).join(''));
  const next={id:key,title:section.title+' — ciąg dalszy',html,state:'draft',open:true,parentId:section.parentId,sourceSectionId:sid,comments:[]};
  const moved=(section.comments||[]).filter(comment=>comment.anchor?.quote&&!section.html.includes(escHtml(comment.anchor.quote))&&html.includes(escHtml(comment.anchor.quote)));
  section.comments=(section.comments||[]).filter(comment=>!moved.includes(comment));next.comments=moved;
  d.sections.splice(d.sections.indexOf(section)+1,0,next);
  editor.innerHTML=section.html;
  syncDocHtmlFromSections(d);queuePersistence();openIdea(id,true);
}
function sdMerge(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!section||!sdCanStructure(idea,d)||!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME)return;
  const parts=ensureDocSections(d),next=parts[parts.indexOf(section)+1];
  if(!sdCanWork(idea,d,next)||next.penHolder&&next.penHolder!==MY_NAME||next.penBookings?.length||next.paragraphLeases?.length)return toast('Następna sekcja jest niedostępna do połączenia.','warn');
  saveDocHtml(id);sdVersion(section,'Przed połączeniem');
  (section.mergedSections||=[]).push(JSON.parse(JSON.stringify(next)));
  section.comments=[...(section.comments||[]),...(next.comments||[])];
  section.html=sanitizeRichHtml(section.html+next.html);
  ensureDocThreads(d).filter(thread=>thread.sectionId===next.id).forEach(thread=>{thread.sectionId=sid;thread.sectionHome=false;});
  parts.forEach(item=>{if(item.parentId===next.id)item.parentId=sid;});
  parts.splice(parts.indexOf(next),1);
  const root=sdRoot(),editor=root&&sdReaders(root,sid);
  if(editor?.isContentEditable)editor.innerHTML=section.html;
  syncDocHtmlFromSections(d);queuePersistence();openIdea(id,true);
}
function sdLocate(text,anchor){
  const quote=anchor?.quote;
  if(!quote)return null;
  let index=text.indexOf(quote),best=null,score=-Infinity,tied=false;
  while(index!==-1){
    const left=anchor.before&&text.slice(Math.max(0,index-anchor.before.length),index)===anchor.before;
    const end=index+quote.length;
    const right=anchor.after&&text.slice(end,end+anchor.after.length)===anchor.after;
    const test=Number(!!left)+Number(!!right);
    if(test>score){best={start:index,end};score=test;tied=false;}
    else if(test===score)tied=true;
    index=text.indexOf(quote,index+1);
  }
  return tied?null:best;
}
function sdReaders(root,sid){
  const card=[...root.querySelectorAll('.doc-section-card')].find(el=>el.dataset.docSectionId===sid);
  return card?.querySelector('.doc-section-editor,.doc-section-read');
}
function sdAnchor(body,range){
  if(!body?.contains(range.commonAncestorContainer))return null;
  const quote=range.toString();if(!quote.trim())return null;
  const before=range.cloneRange();before.selectNodeContents(body);before.setEnd(range.startContainer,range.startOffset);
  const after=range.cloneRange();after.selectNodeContents(body);after.setStart(range.endContainer,range.endOffset);
  return {quote,before:before.toString().slice(-28),after:after.toString().slice(0,28)};
}
function sdTextRange(body,start,end){
  const iter=document.createTreeWalker(body,NodeFilter.SHOW_TEXT),range=document.createRange();
  let node,position=0,set=false;
  while((node=iter.nextNode())){
    const next=position+node.length;
    if(!set&&start<next){range.setStart(node,start-position);set=true;}
    if(set&&end<=next){range.setEnd(node,end-position);return range;}
    position=next;
  }
  return null;
}
function sdAuthors(idea,d,sections){
  const args=sdArgs(idea.id,d.did);
  const items=sections.map(section=>{
    const author=(name,at,writing,label,index='')=>`<div class="sd-writer" data-writer="${escAttr(section.id)}" data-sd-author="${escAttr(name||'')}" data-paragraph="${index}" title="${escAttr(label)}">
      ${sdProfile(name,{avatar:true,ideaId:idea.id})}<small>${writing?'<i></i> Ma pióro':at?sdTime(at):label}</small></div>`;
    const records=section.paragraphAuthors||{},active=(section.paragraphLeases||[]).filter(x=>x.end>Date.now());
    const indexes=new Set([...Object.keys(records).map(Number),...active.map(x=>x.index)]);
    return author(section.penHolder||section.lastWriter||section.by||d.by,section.lastSaved,section.penHolder,section.lastWriter?'Ostatnia edycja':section.by?'Autor sekcji':'Autor dokumentu')+
      [...indexes].map(i=>{
        const lease=active.find(x=>x.index===i);
        return author(lease?.owner||records[i]?.by,records[i]?.at,lease,'Edycja akapitu',i);
      }).join('');
  }).join('');
  return `<aside class="sd-outline sd-margin sd-authors"><header>${sdButton('Plan dokumentu',`sdChange(${args},'authors',false)`,'','list')}${sdButton('Zwiń',`sdChange(${args},'outline',false)`,'sd-icon','collapse')}</header><div class="sd-lane">${items}</div></aside>`;
}
function sdShowNote(id,did,sid,key){
  const state=sdView(id,did);
  state.comment=key;state.section=sid;
  if(state.focusWriting||!state.side||state.panel!=='notes')return sdSectionPanel(id,did,sid,'notes');
  const root=sdRoot();
  root.querySelectorAll('[data-note-key]').forEach(node=>{
    node.classList.toggle('sd-picked',node.dataset.noteKey===key);
    if(node.dataset.noteKey===key){
      node.scrollIntoView({block:'nearest'});
      node.querySelector('input')?.focus({preventScroll:true});
    }
  });
}
function sdNotes(idea,d,state){
  const args=sdArgs(idea.id,d.did),can=isActiveProjectMember(idea);
  const cards=ensureDocSections(d).map(section=>{
    const sid=section.id,base=sdArgs(idea.id,d.did,sid),vote=sdCurrentVote(idea,d,sid);
    const note=(key,kind,html)=>`<article data-note-section="${escAttr(sid)}" data-note-key="${escAttr(key)}" class="sd-note sd-${kind} ${key===state.comment?'sd-picked':''}">${html}</article>`;
    let html='';
    if(section.state==='accepted'||section.state==='pending'||vote?.open){
      const pending=section.state==='pending'||vote?.open;
      const counts=vote&&ideaDecisionCounts(idea,vote);
      html+=note('state-'+sid,pending?'voting':'approved',sdButton(pending?'Głosowanie':'Zatwierdzono',`sdOpenMarginVote(${base})`,'sd-state-link',pending?'voteBars':'lock')+
        (pending&&counts?`<small>${counts.total} z ${counts.eligible} głosów</small><progress max="${counts.eligible||1}" value="${counts.total}"></progress>`:'')+
        (vote?.documentProposal?sdProposalText(vote):''));
    }
    for(const c of section.comments||[]){
      if(c.resolved)continue;
      const key=sdArgs(idea.id,d.did,sid,c.id),suggest=c.kind==='suggestion';
      const menu=sdButton('Pokaż fragment',`sdJumpComment(${key})`)+
        (can&&c.by===MY_NAME?sdButton('Edytuj',`sdCommentAction(${key},'edit')`):'')+
        (can&&(c.by===MY_NAME||sdCanStructure(idea,d))?sdButton('Rozwiąż',`sdCommentAction(${key},'resolve')`):'');
      html+=note(c.id,suggest?'proposal':'message',`<header>${sdProfile(c.by,{avatar:true,ideaId:idea.id})}${sdMenu('Opcje komentarza','⋯',menu)}
        ${can?sdButton('♡ '+(c.likes?.length||0),`sdCommentAction(${key},'like')`):''}</header>
        ${sdTime(c.at)}<small class="sd-orphan" hidden>Fragment zmieniono lub usunięto.</small>
        ${suggest?`<strong>Propozycja zmiany</strong><div class="sd-suggestion">${c.operation==='insert'?'Dodaj po zaznaczeniu':`<del>${escHtml(c.anchor?.quote||'')}</del>`} → <ins>${escHtml(c.replacement||'Usuń fragment')}</ins></div>${sdButton('Rozpatrz propozycję',`sdJumpComment(${key})`)}`:''}
        <p>${escHtml(c.text)}</p>
        ${c.replies?.length?`<details><summary>${sdIcon('comment')} ${c.replies.length} ${polishCountWord(c.replies.length,'odpowiedź','odpowiedzi','odpowiedzi')}</summary>
          ${c.replies.map(row=>`<div class="sd-note-reply">${sdProfile(row.by,{avatar:true,ideaId:idea.id})}<p>${escHtml(row.text)}</p></div>`).join('')}</details>`:''}
        ${can?`<form class="sd-reply-form" onsubmit="event.preventDefault();sdReply(${key},this.elements.reply.value)"><input name="reply" aria-label="Odpowiedź" placeholder="Odpowiedz…" required maxlength="2500"><button aria-label="Wyślij">${sdIcon('send')}</button></form>`:''}`);
    }
    if(can&&state.noteDraft&&state.composing?.sid===sid){
      html+=note('draft-'+sid,'draft',`<form onsubmit="event.preventDefault();sdSaveComment(${base},this)">
      ${sdProfile(MY_NAME,{avatar:true,ideaId:idea.id})}<textarea required maxlength="2500" name="message" aria-label="Komentarz" placeholder="Napisz komentarz…" oninput="sdView(${args}).composing.text=this.value">${escHtml(state.composing.text||'')}</textarea>
      ${sdButton('Anuluj',`sdChange(${args},'noteDraft',false)`)}<button class="sd-primary">Dodaj</button></form>`);
    }
    return html;
  }).join('');
  return `<div class="sd-margin sd-notes"><header>${sdButton('Dyskusja',`sdChange(${args},'panel','comments')`)}${sdButton('Głosowania',`sdChange(${args},'panel','ballot')`)}${sdButton('Zwiń panel',`sdChange(${args},'side',false)`,'sd-icon','close')}</header><div class="sd-lane">${cards}</div></div>`;
}
function sdOpenMarginVote(id,did,sid){
  const state=sdView(id,did);delete state.voteId;state.newBallot=false;
  sdSectionPanel(id,did,sid,'ballot');
}
function sdSyncMargins(root){
  const scroll=root.querySelector('.sd-page').scrollTop;
  for(const rail of root.querySelectorAll('.sd-margin')){
    if(!rail.contains(document.activeElement)&&innerWidth>730)rail.scrollTop=scroll;
  }
}
function sdMountMargins(root,id,did){
  root._sdObserver?.disconnect();
  if(root.dataset.mode!=='edit')return;
  const {idea,d}=docSectionOf(id,did,'');if(!d)return;
  let frame=0;
  const refresh=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(root.isConnected)sdDecorate(root,idea,d);
      else root._sdObserver?.disconnect();
    });
  };
  root.querySelector('.sd-page').addEventListener('sd-zoom',refresh);
  root._sdObserver=new ResizeObserver(refresh);
  root.querySelectorAll('.sd-sheet,.doc-section-card,.sd-note,.sd-page').forEach(node=>root._sdObserver.observe(node));
  root.addEventListener('input',refresh);
  root.addEventListener('toggle',refresh,true);
  root.addEventListener('click',refresh);
  sdDecorate(root,idea,d);
  if(state.focusWriting)return;
  const draft=root.querySelector('.sd-notes textarea');
  if(draft){draft.focus({preventScroll:true});draft.scrollIntoView({block:'nearest'});}
  else root.querySelector('.sd-note.sd-picked')?.scrollIntoView({block:'nearest'});
}
function sdDecorate(root,idea,d){
  const page=root.querySelector('.sd-page'),top=page.getBoundingClientRect().top-page.scrollTop;
  const state=sdView(idea.id,d.did),highlights=[],positions=new Map(),writers=new Map();
  const notes=[...root.querySelectorAll('[data-note-key]')];
  for(const node of root.querySelectorAll('[data-writer]')){
    if(state.filters.authors.includes(node.dataset.sdAuthor))continue;
    const sid=node.dataset.writer;
    if(!writers.has(sid))writers.set(sid,[]);
    writers.get(sid).push(node);
  }
  for(const section of d.sections){
    const sid=section.id,body=sdReaders(root,sid);
    if(!body)continue;
    const card=body.closest('.doc-section-card'),rect=card.getBoundingClientRect();
    const area=body.getBoundingClientRect(),scale=rect.width/card.offsetWidth||1;
    const y=(area.height?area.top:rect.top)-top;
    positions.set('state-'+sid,rect.top-top);
    const layer=document.createElement('div');layer.className='sd-marks';
    const bracket=(bounds,kind,side,key)=>{
      if(!bounds.height)return;
      const mark=document.createElement('span');
      mark.className='sd-bracket '+kind+' '+side;
      mark.style.top=(bounds.top-rect.top)/scale+'px';
      mark.style.height=bounds.height/scale+'px';
      layer.append(mark);
      if(!key)return;
      const btn=document.createElement('button');btn.type='button';
      btn.title=kind==='approved'?'Zatwierdzono':'Głosowanie';
      btn.setAttribute('aria-label',btn.title+' · '+section.title);
      btn.innerHTML=sdIcon(kind==='approved'?'lock':'voteBars');
      btn.onclick=()=>sdOpenMarginVote(idea.id,d.did,sid);
      mark.append(btn);
    };
    const people=writers.get(sid)||[];
    const paragraphs=body.querySelectorAll('p');
    for(const node of people){
      const index=node.dataset.paragraph;
      const para=index!==''&&paragraphs[index];
      const lease=section.paragraphLeases?.find(x=>x.index===+index&&x.end>Date.now());
      if(index!==''&&(!para||(!lease&&section.paragraphAuthors?.[index]?.text!==para.textContent)))continue;
      const bounds=para?para.getBoundingClientRect():area;
      positions.set(node,bounds.height?bounds.top-top:y);
      bracket(bounds,(para?lease:section.penHolder)?'writing':'author','left');
    }
    const vote=sdCurrentVote(idea,d,sid);
    if(section.state==='accepted'||section.state==='pending'||vote?.open)
      bracket(area.height?area:rect,section.state==='accepted'&&!vote?.open?'approved':'voting','right',sid);
    const anchors=(section.comments||[]).filter(c=>!c.resolved);
    if(vote?.open&&vote.previousSection?.id===sid&&typeof vote.documentProposal?.html==='string'&&!anchors.some(c=>c.id===vote.documentCommentId)){
      const before=sdPlain(vote.previousSection.html),after=sdPlain(vote.documentProposal.html);
      const {start,end}=sdDiffBounds(before,after),stop=before.length-end;
      if(stop>start)anchors.push({id:'state-'+sid,kind:'vote',anchor:{quote:before.slice(start,stop),before:before.slice(Math.max(start-28,0),start),after:before.slice(stop,stop+28)}});
    }
    if(state.noteDraft&&state.composing?.sid===sid)anchors.push({...state.composing,id:'draft-'+sid});
    let last=section.state==='accepted'||section.state==='pending'||vote?.open?(area.top-rect.top)/scale:-Infinity;
    for(const c of anchors){
      const location=sdLocate(body.textContent,c.anchor);
      const range=location&&sdTextRange(body,location.start,location.end);
      const lines=range?[...range.getClientRects()].filter(r=>r.height&&r.width):[];
      const note=notes.find(n=>n.dataset.noteKey===c.id);
      const warning=note?.querySelector('.sd-orphan');
      if(warning)warning.hidden=!c.anchor||!!lines.length;
      const at=lines[0]?.top??(area.height?area.top:rect.top);
      positions.set(c.id,at-top);
      if(!lines.length)continue;
      const suggestion=c.kind==='suggestion'||c.kind==='vote';
      if(!suggestion)highlights.push(range);
      else lines.forEach((line,i)=>{
        const stroke=document.createElement('span');
        stroke.className='sd-stroke'+(c.kind==='vote'?' vote':'')+(!i?' first':'')+(i===lines.length-1?' last':'');
        stroke.style.cssText=`top:${(line.top-rect.top)/scale}px;left:${(line.left-rect.left)/scale}px;width:${line.width/scale}px;height:${line.height/scale}px`;
        layer.append(stroke);
      });
      if(c.kind==='vote')continue;
      const pin=document.createElement('button');
      pin.type='button';pin.className='sd-pin'+(suggestion?' suggestion':'');
      pin.title=suggestion?'Propozycja zmiany':'Komentarz';
      pin.setAttribute('aria-label',pin.title+' · '+c.anchor.quote);
      pin.innerHTML=sdIcon(suggestion?'pen':'comment');
      last=Math.max(last+23,(at-rect.top)/scale);pin.style.top=last+'px';
      pin.onclick=()=>sdShowNote(idea.id,d.did,sid,c.id);
      layer.append(pin);
    }
    card.querySelector('.sd-marks')?.remove();card.append(layer);
  }
  if(globalThis.Highlight&&CSS.highlights)CSS.highlights.set('sd-annotation',new Highlight(...(state.focusWriting?[]:highlights)));
  for(const lane of root.querySelectorAll('.sd-lane')){
    const items=[...lane.children];
    lane.style.marginTop=innerWidth>730?(-lane.previousElementSibling.offsetHeight)+'px':'0';
    let cursor=0;
    for(const node of items){
      const pos=positions.get(node.dataset.noteKey||node);
      node.hidden=pos===undefined;
      node._target=pos??Infinity;
    }
    items.sort((a,b)=>a._target-b._target);
    for(const node of items){
      if(node.hidden)continue;
      const y=Math.max(cursor,node._target);
      node.style.top=y+'px';cursor=y+node.offsetHeight+12;
    }
    lane.style.height=Math.max(page.scrollHeight,cursor)+'px';
  }
  sdSyncMargins(root);
}
function sdClickAnnotation(event){
  const root=event.target.closest('.sd-workspace'),card=event.target.closest('.doc-section-card');
  if(!root||!card||event.target.closest('button,a,input')||window.getSelection()?.toString())return;
  const sid=card.dataset.docSectionId,id=Number(root.dataset.ideaId),did=root.dataset.docId,{section}=docSectionOf(id,did,sid);
  const body=event.target.closest('.doc-section-editor,.doc-section-read');
  if(!body)return;
  const comment=section?.comments?.find(item=>{
    if(item.resolved)return false;
    const location=sdLocate(body.textContent,item.anchor);
    const range=location&&sdTextRange(body,location.start,location.end);
    return range&&[...range.getClientRects()].some(rect=>event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom);
  });
  if(comment&&!comment.resolved)sdShowNote(id,did,sid,comment.id);
}
document.addEventListener('click',sdClickAnnotation);
let sdFloating;
document.addEventListener('selectionchange',()=>{
  const root=sdRoot(),selection=window.getSelection();
  if(!root||selection?.isCollapsed||!selection?.rangeCount){sdFloating?.remove();return;}
  const range=selection.getRangeAt(0),ancestor=range.commonAncestorContainer;
  const body=(ancestor.nodeType===1?ancestor:ancestor.parentElement)?.closest('.doc-section-editor,.doc-section-read');
  if(!body||!root.contains(body)){sdFloating?.remove();return;}
  const id=Number(root.dataset.ideaId),did=root.dataset.docId,sid=body.closest('[data-doc-section-id]').dataset.docSectionId,{idea}=docSectionOf(id,did,sid);
  if(!isActiveProjectMember(idea))return;
  const anchor=sdAnchor(body,range);if(!anchor)return;
  const state=sdView(id,did),start=range.startContainer;
  const paragraph=(start.nodeType===1?start:start.parentElement)?.closest('p');
  const paragraphs=[...body.querySelectorAll('p')];
  state.selection={sid,anchor,paragraph:paragraph&&body.contains(paragraph)&&paragraph.contains(range.endContainer)?paragraphs.indexOf(paragraph):-1};
  sdFloating?.remove();sdFloating=document.createElement('div');sdFloating.className='sd-floating';
  sdFloating.innerHTML=sdButton('Komentarz',`sdCompose(${sdArgs(id,did,sid,'comment')},true)`)+sdButton('Zaproponuj zmianę',`sdCompose(${sdArgs(id,did,sid,'suggestion')},true)`)+(state.selection.paragraph>=0?sdButton('Pióro do akapitu',`sdParagraphReserve(${sdArgs(id,did,sid)},${state.selection.paragraph})`):'');
  sdFloating.onmousedown=event=>event.preventDefault();
  const rect=range.getBoundingClientRect();
  root.appendChild(sdFloating);
  sdFloating.style.cssText=`top:${Math.max(4,rect.top-40)}px;left:${Math.max(4,Math.min(innerWidth-sdFloating.offsetWidth-12,rect.left))}px`;
});
function sdCompose(id,did,sid,kind,selected=false){
  const {idea,section}=docSectionOf(id,did,sid);
  if(!section||!isActiveProjectMember(idea))return;
  const state=sdView(id,did),anchor=selected&&state.selection?.sid===sid?state.selection.anchor:null;
  if(kind==='suggestion'&&!anchor)return toast('Zaznacz tekst w sekcji, aby zaproponować zmianę.', 'warn');
  state.noteDraft=false;state.composing={sid,kind,anchor};
  if(state.mode==='edit'&&kind==='comment'&&anchor){
    state.comment='';state.noteDraft=true;
    sdSectionPanel(id,did,sid,'notes');return;
  }
  appModal(`<h3>${kind==='suggestion'?'Sugestia zmiany':'Komentarz'}</h3>
    ${anchor?`<blockquote>${escHtml(anchor.quote)}</blockquote>`:''}
    <form class="sd-form" onsubmit="event.preventDefault();sdSaveComment(${sdArgs(id,did,sid)},this)">
    ${kind==='suggestion'?'<fieldset><legend>Sposób zmiany</legend><label><input type="radio" name="operation" value="replace" checked> Zastąp fragment</label><label><input type="radio" name="operation" value="insert"> Wstaw za fragmentem</label><label><input type="radio" name="operation" value="delete"> Usuń fragment</label></fieldset><label>Nowy tekst<textarea name="replacement" rows="3"></textarea></label>':''}
    <label>${kind==='suggestion'?'Uzasadnienie':'Komentarz'}<textarea name="message" rows="3" required maxlength="2500"></textarea></label><button class="sd-primary">Zapisz</button></form>`);
}
function sdSaveComment(id,did,sid,form){
  const {idea,section}=docSectionOf(id,did,sid),state=sdView(id,did),draft=state.composing,body=form.elements.message.value.trim();
  if(!section||!isActiveProjectMember(idea)||!body||draft?.sid!==sid)return;
  const operation=form.elements.operation?.value||'replace';
  const replacement=operation==='delete'?'':form.elements.replacement?.value||'';
  if(draft.kind==='suggestion'&&operation==='insert'&&!replacement.trim())return toast('Wpisz tekst do dodania.','warn');
  const comment={operation,id:crypto.randomUUID(),by:MY_NAME,at:new Date().toISOString(),text:body,anchor:draft.anchor,kind:draft.kind,replacement,replies:[]};
  (section.comments||=[]).push(comment);delete state.composing;
  sdMentions(idea,did,sid,body);
  const inline=state.noteDraft;
  state.noteDraft=false;state.comment=comment.id;
  if(!inline)closeAppModal();
  queuePersistence();sdSectionPanel(id,did,sid,state.mode==='edit'?'notes':'comments');
}
function sdMentions(idea,did,sid,text){
  participantsOf(idea).filter(name=>name!==MY_NAME&&text.includes('@'+name)).forEach(name=>
    notifyDemoPerson(name,'Oznaczono Cię w komentarzu do dokumentu',idea.id,'dokumenty','documents',{did,sectionId:sid}));
}
function sdSectionPanel(id,did,sid,panel){
  const state=sdView(id,did);state.section=sid;state.panel=panel;state.side=true;state.focusWriting=false;
  const {d}=docSectionOf(id,did,sid);if(!d)return;
  d._discussionOpen=panel==='discussion'||panel==='chat';d._discussionSectionFilter=panel==='discussion'?sid:'';
  d._discussionThread=panel==='discussion'?(ensureDocThreads(d).find(thread=>thread.sectionHome&&thread.sectionId===sid)?.id||''):'';
  sdReopen(id,did);
}
function sdComments(idea,d,state){
  const all=ensureDocSections(d).flatMap(section=>(section.comments||[]).map(comment=>({section,comment})));
  const visible=all.filter(({section,comment})=>(state.allComments||section.id===state.section)&&
    (state.filter==='resolved'?comment.resolved:state.filter==='mine'?comment.by===MY_NAME:state.filter==='mentions'?[comment,...comment.replies||[]].some(row=>row.text.includes('@'+MY_NAME)):!comment.resolved));
  const args=sdArgs(idea.id,d.did);
  return `<div class="sd-comment-tools">${sdMenu('Filtr komentarzy',{active:'Aktywne',resolved:'Rozwiązane',mine:'Moje',mentions:'Oznaczenia mnie'}[state.filter]+' ⌄',
    Object.entries({active:'Aktywne',resolved:'Rozwiązane',mine:'Moje',mentions:'Oznaczenia mnie'}).map(([key,label])=>sdButton(label,`sdChange(${args},'filter','${key}')`)).join(''))}
    ${sdButton(state.allComments?'Tylko sekcja':'Cały dokument',`sdChange(${args},'allComments',${!state.allComments})`)}</div>
  ${visible.map(({section,comment})=>{
    const item=sdArgs(idea.id,d.did,section.id,comment.id),can=isActiveProjectMember(idea),resolve=can&&(comment.by===MY_NAME||sdCanStructure(idea,d));
    const text=sdPlain(section.html),found=comment.anchor&&sdLocate(text,comment.anchor);
    return `<article class="sd-comment ${state.comment===comment.id?'sd-current':''}">
      ${comment.anchor?`<button class="sd-quote" onclick="sdJumpComment(${item})">„${escHtml(comment.anchor.quote)}”</button>${!found?'<small>Fragment zmieniono lub usunięto.</small>':''}`:''}
      <header>${sdProfile(comment.by,{avatar:true,ideaId:idea.id})}${sdTime(comment.at)}</header><p>${escHtml(comment.text)}</p>
      ${comment.kind==='suggestion'?`<div class="sd-suggestion">${comment.operation==='insert'?'<span>Dodaj po zaznaczeniu</span>':`<del>${escHtml(comment.anchor?.quote||'')}</del>`} → <ins>${escHtml(comment.replacement||'Usuń fragment')}</ins></div>`:''}
      ${comment.replies?.map(row=>`<div class="sd-reply"><div><header>${sdProfile(row.by,{avatar:true,ideaId:idea.id})}${sdTime(row.at)}</header><p>${escHtml(row.text)}</p></div></div>`).join('')||''}
      ${can?`<div class="sd-comment-actions">${sdButton('Lubię to '+(comment.likes?.length||''),`sdCommentAction(${item},'like')`)}${comment.by===MY_NAME?sdButton('Edytuj',`sdCommentAction(${item},'edit')`):''}
        ${resolve?sdButton(comment.resolved?'Otwórz ponownie':'Rozwiąż',`sdCommentAction(${item},'resolve')`):''}
        ${comment.kind==='suggestion'&&!comment.resolved&&sdCanStructure(idea,d)?`${sdButton('Przyjmij',`sdApplySuggestion(${item},false)`)}${sdButton('Odrzuć',`sdCommentAction(${item},'reject')`)}${sdButton('Do głosowania',`sdApplySuggestion(${item},true)`)}`:''}</div>
        <form class="sd-reply-form" onsubmit="event.preventDefault();sdReply(${item},this.elements.reply.value)"><input name="reply" aria-label="Odpowiedź" placeholder="Odpowiedz…" required maxlength="2500"><button title="Wyślij" aria-label="Wyślij">${sdIcon('send')}</button></form>`:''}
    </article>`;
  }).join('')||'<p class="sd-muted">Brak komentarzy w tym widoku.</p>'}
  ${isActiveProjectMember(idea)&&state.section?sdButton('＋ Dodaj komentarz',`sdCompose(${args},${sdArgs(state.section)},'comment')`):''}`;
}
function sdPlain(html){const template=document.createElement('template');template.innerHTML=String(html||'');return template.content.textContent||'';}
const sdRelativeFormat=new Intl.RelativeTimeFormat('pl',{numeric:'always'});
function sdParseDate(value){
  if(value==null||value==='')return null;
  const legacy=typeof value==='string'&&value.match(/^(\d{1,2})\s+(\S+)\s+(\d{4})(?:\s*[·,]?\s*(\d{1,2}):(\d{2}))?$/);
  const month=legacy&&PL_MON.indexOf(legacy[2]);
  const date=legacy&&month>=0
    ?new Date(Number(legacy[3]),month,Number(legacy[1]),Number(legacy[4]||0),Number(legacy[5]||0))
    :new Date(value);
  return Number.isFinite(date.getTime())?date:null;
}
function sdDate(value){
  const date=sdParseDate(value);
  return escHtml(date?date.toLocaleString('pl-PL',{dateStyle:'long',timeStyle:'short'}):value??'');
}
function sdTime(value,now=Date.now()){
  const date=sdParseDate(value);
  if(!date)return escHtml(value??'');
  const elapsed=now-date.getTime();
  const units=[['year',365*864e5],['month',30*864e5],['day',864e5],['hour',36e5],['minute',6e4]];
  const unit=units.find(([,duration])=>Math.abs(elapsed)>=duration);
  const label=unit?sdRelativeFormat.format(Math.trunc(-elapsed/unit[1]),unit[0]):elapsed>=0?'Przed chwilą':'Za chwilę';
  const dateOnly=typeof value==='string'&&/^\d{1,2}\s+\S+\s+\d{4}$/.test(value);
  const exact=date.toLocaleString('pl-PL',dateOnly?{dateStyle:'long'}:{dateStyle:'long',timeStyle:'short'});
  return `<time class="sd-time" datetime="${dateOnly?date.toLocaleDateString('sv-SE'):date.toISOString()}" title="${escAttr(exact)}">${escHtml(label)}</time>`;
}
function sdProfile(name,{avatar=false,ideaId,modal=false}={}){
  if(!name)return '';
  const person=members.find(member=>member.name===name);
  const content=(avatar?`<span class="sd-avatar">${memberAvatarContent(name)}</span>`:'')+`<span>${escHtml(name)}</span>`;
  if(!person)return `<span class="sd-profile">${content}</span>`;
  return `<a class="sd-profile" href="${escAttr(memberHash(person.id))}" onclick="event.stopPropagation();sdBeforeProfile(${sdArgs(ideaId??null,modal)})" onkeydown="event.stopPropagation()">${content}</a>`;
}
function sdBeforeProfile(ideaId,modal){
  const root=sdRoot();
  if(root&&Number(root.dataset.ideaId)===ideaId){
    root.querySelectorAll('[data-doc-section-id]').forEach(card=>sdFlush(ideaId,root.dataset.docId,card.dataset.docSectionId));
  }
  if(modal)closeAppModal();
}
function sdFindComment(id,did,sid,key){
  const ctx=docSectionOf(id,did,sid);return {...ctx,comment:ctx.section?.comments?.find(item=>item.id===key)};
}
function sdJumpComment(id,did,sid,key){
  const {comment,section}=sdFindComment(id,did,sid,key);
  const state=sdView(id,did);state.comment=key;state.mode='edit';
  if(section)section.open=true;
  sdSectionPanel(id,did,sid,'comments');
  requestAnimationFrame(()=>{
    const root=sdRoot(),body=root&&sdReaders(root,sid),location=body&&sdLocate(body.textContent,comment?.anchor);
    const range=location&&sdTextRange(body,location.start,location.end);
    if(range){
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      range.startContainer.parentElement?.scrollIntoView({block:'center'});
    }else sdScrollSection(sid);
  });
}
function sdReply(id,did,sid,key,value){
  const {idea,comment}=sdFindComment(id,did,sid,key),text=value.trim();
  if(!comment||!text||!isActiveProjectMember(idea))return;
  (comment.replies||=[]).push({by:MY_NAME,text,at:new Date().toISOString()});
  sdMentions(idea,did,sid,text);queuePersistence();sdReopen(id,did);
}
function sdCommentAction(id,did,sid,key,action,value){
  const {idea,d,comment}=sdFindComment(id,did,sid,key);
  if(!comment||!isActiveProjectMember(idea))return;
  if(action==='edit'&&comment.by===MY_NAME){
    if(value===undefined)return appModal(`<h3>Edytuj komentarz</h3><form class="sd-form" onsubmit="event.preventDefault();sdCommentAction(${sdArgs(id,did,sid,key,'edit')},this.elements.text.value)"><textarea name="text" required>${escHtml(comment.text)}</textarea><button>Zapisz</button></form>`);
    if(!value.trim())return;
    comment.text=value.trim();comment.editedAt=new Date().toISOString();closeAppModal();
  }else if(action==='like'){
    const likes=new Set(comment.likes||[]);if(likes.has(MY_NAME))likes.delete(MY_NAME);else likes.add(MY_NAME);comment.likes=[...likes];
  }else if(action==='resolve'&&(comment.by===MY_NAME||sdCanStructure(idea,d)))comment.resolved=!comment.resolved;
  else if(action==='reject'&&sdCanStructure(idea,d)){comment.resolved=true;comment.outcome='rejected';}
  else return;
  queuePersistence();sdReopen(id,did);
}
function sdApplySuggestion(id,did,sid,key,vote){
  const {idea,d,section,comment}=sdFindComment(id,did,sid,key);
  if(!comment||comment.resolved||comment.kind!=='suggestion'||!sdCanStructure(idea,d)||section.state==='pending')return;
  sdFlush(id,did,sid);
  const template=document.createElement('template');template.innerHTML=section.html;
  const location=sdLocate(template.content.textContent,comment.anchor);
  if(!location)return toast('Tekst bazowy się zmienił. Porównaj sugestię z aktualną treścią.','warn');
  const range=sdTextRange(template.content,location.start,location.end);
  if(!range)return;
  if(comment.operation==='insert')range.collapse(false);else range.deleteContents();
  if(comment.replacement)range.insertNode(document.createTextNode(comment.replacement));
  const html=sanitizeRichHtml(template.innerHTML);
  if(vote||section.state==='accepted')return sdProposalBallot(id,did,sid,html,'Sugestia: '+comment.text,section.html,key);
  if(section.penHolder&&section.penHolder!==MY_NAME||section.paragraphLeases?.some(item=>item.end>Date.now()))return toast('Sekcja lub jej akapit jest zarezerwowany.','warn');
  sdVersion(section,'Przed przyjęciem sugestii');section.html=html;section.lastWriter=comment.by;section.lastSaved=new Date().toISOString();section.editing=false;
  sdVersion(section,'Przyjęto sugestię: '+comment.by);comment.resolved=true;comment.outcome='accepted';
  syncDocHtmlFromSections(d);queuePersistence();openIdea(id,true);
}
function sdVariantKey(id,did,sid){return 'collabohub-doc-variant:'+JSON.stringify([currentUserSubject(),id,did,sid]);}
function sdReadVariant(id,did,sid){
  try{return JSON.parse(localStorage.getItem(sdVariantKey(id,did,sid)));}catch{return null;}
}
function sdVariant(id,did,sid){
  const {idea,section}=docSectionOf(id,did,sid);
  if(!section||!isActiveProjectMember(idea))return;
  sdFlush(id,did,sid);
  const draft=sdReadVariant(id,did,sid)||{base:section.html,html:section.html};
  const args=sdArgs(id,did,sid),stale=draft.base!==section.html;
  appModal(`<h3>Prywatny wariant</h3>${stale?`<p>Treść bazowa się zmieniła. Porównaj ją przed publikacją.</p><details><summary>Porównaj bazę</summary>${sdDiff(draft.base,section.html,true)}</details>`:''}
    <form class="sd-form" onsubmit="event.preventDefault();sdSaveVariant(${args},this,false)">
      <div contenteditable="true" class="sd-variant-editor" aria-label="Treść prywatnego wariantu">${sanitizeRichHtml(draft.html)}</div>
      <label>Tytuł wariantu<input name="title" value="${escAttr(draft.title||'')}" placeholder="Np. Alternatywny zapis"></label>
      <div><button>Zapisz prywatnie</button> ${sdButton('Opublikuj propozycję',`sdSaveVariant(${args},this.form,true)`,'sd-primary')}
      ${stale?sdButton('Zaktualizuj bazę',`sdSaveVariant(${args},this.form,false,true)`):''}
      ${sdButton('Usuń szkic',`sdDeleteVariant(${args})`)}</div></form>`);
}
function sdDeleteVariant(id,did,sid){
  localStorage.removeItem(sdVariantKey(id,did,sid));closeAppModal();
}
function sdSaveVariant(id,did,sid,form,publish,rebase=false){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!section||!isActiveProjectMember(idea))return;
  const previous=sdReadVariant(id,did,sid),html=sanitizeRichHtml(form.querySelector('.sd-variant-editor').innerHTML);
  const draft={html,base:rebase?section.html:previous?.base??section.html,title:form.elements.title.value.trim()};
  try{localStorage.setItem(sdVariantKey(id,did,sid),JSON.stringify(draft));}catch{return toast('Nie udało się zapisać wariantu.','warn');}
  if(publish){
    if(draft.base!==section.html)return toast('Najpierw porównaj i zaktualizuj wersję bazową.','warn');
    if(draft.html===section.html)return toast('Wariant ma tę samą treść co aktualna wersja.','warn');
    (section.variants||=[]).push({...draft,id:crypto.randomUUID(),title:draft.title||'Wariant alternatywny',by:MY_NAME,at:new Date().toISOString()});
    localStorage.removeItem(sdVariantKey(id,did,sid));queuePersistence();
  }
  closeAppModal();if(rebase)return sdVariant(id,did,sid);
  sdSectionPanel(id,did,sid,'comments');
}
function sdTeam(id,did){
  const {idea,d}=docSectionOf(id,did,'');if(!d)return;
  const people=sdParticipants(d),parts=ensureDocSections(d);
  appModal(`<h3>Zespół dokumentu</h3><div class="sd-team-list">${people.map(name=>{
    const editing=parts.filter(section=>section.penHolders?.includes(name)).map(section=>section.title);
    const revisions=parts.reduce((sum,section)=>sum+(section.versions||[]).filter(v=>v.by===name).length,0);
    return `<div>${sdProfile(name,{avatar:true,ideaId:id,modal:true})}<span>${escHtml(editing.join(', ')||'')} · ${revisions} zapisanych wersji</span></div>`;
  }).join('')}</div>
  ${isActiveProjectMember(idea)&&!people.includes(MY_NAME)?sdButton('Dołącz do współtworzenia',`sdJoin(${sdArgs(id,did)})`,'sd-primary'):''}`);
}
function sdJoin(id,did){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d||!isActiveProjectMember(idea)||!requireProjectWorkOpen(idea)||sdParticipants(d).includes(MY_NAME))return;
  (d.collaborators||=[]).push(MY_NAME);
  (d.versions||=[]).push({date:TODAY,by:MY_NAME,note:'Dołączenie do współtworzenia'});
  queuePersistence();closeAppModal();sdReopen(id,did);
}
function sdLeave(id,did){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d?.collaborators?.includes(MY_NAME)||d.by===MY_NAME||!isActiveProjectMember(idea))return;
  saveDocHtml(id);
  d.collaborators=d.collaborators.filter(name=>name!==MY_NAME);
  (d.versions||=[]).push({date:TODAY,by:MY_NAME,note:'Zakończono współtworzenie'});
  queuePersistence();closeAppModal();sdReopen(id,did);
}
function sdProposalText(vote){
  if(!vote.previousSection||typeof vote.documentProposal?.html!=='string')return '';
  const before=sdPlain(vote.previousSection.html),after=sdPlain(vote.documentProposal.html);
  const {start,end}=sdDiffBounds(before,after);
  if(before===after)return '';
  return `<p class="sd-suggestion"><del>${escHtml(before.slice(start,before.length-end))}</del> → <ins>${escHtml(after.slice(start,after.length-end))}</ins></p>`;
}
function sdVoteOverview(idea,vote,args){
  if(!vote)return '';
  const c=ideaDecisionCounts(idea,vote);
  return `<section class="sd-decision"><b>${sdIcon('voteBars')} ${vote.open?'Trwa głosowanie':'Historia decyzji'}</b>
    <h3>${escHtml(vote.prop)}</h3>${sdProposalText(vote)}<small>${c.total} z ${c.eligible} osób oddało głos</small>
    <progress max="${c.eligible||1}" value="${c.total}"></progress>
    ${sdButton(vote.open?'Przejdź do głosowania':'Zobacz wynik',`sdChange(${args},'panel','ballot')`,'sd-primary')}</section>`;
}
function sdResults(idea,vote,c){
  const quorum=c.total>=c.required,accepted=quorum&&c.yes>=voteThreshold(idea,vote)&&c.yes>c.no;
  const rows=[['Za',c.yes],['Przeciw',c.no],['Wstrzymano się',c.abstain]];
  return `<h3>Historia decyzji</h3><strong class="sd-result ${accepted?'ok':''}">${accepted?'✓ Przyjęto':quorum?'Odrzucono':'Brak kworum'}</strong>
    <h3>Wynik głosowania</h3><div class="sd-meter">${rows.map(([label,n])=>{
      const pct=100*n/(c.total||1);
      return `<span style="width:${pct}%" title="${label} · ${n}">${pct>=10?Math.round(pct)+'%':''}</span>`;
    }).join('')}</div><div class="sd-key">${rows.map(([label,n])=>`<span>${label} ${n}</span>`).join('')}</div>`;
}
function sdContext(idea,d,state){
  const args=sdArgs(idea.id,d.did);
  if(state.mode==='votes'&&state.panel!=='discussion'&&state.panel!=='chat')return sdBallot(idea,d,state);
  const section=ensureDocSections(d).find(item=>item.id===state.section);
  if(state.mode==='edit'&&state.panel==='notes')return sdNotes(idea,d,state);
  const related=state.panel==='discussion',chat=state.panel==='chat';
  if(related||chat){
    const threads=ensureDocThreads(d);
    const active=threads.find(item=>item.id===d._discussionThread);
    if(related&&section&&active?.sectionId!==section.id){
      d._discussionThread=threads.find(item=>item.sectionHome&&item.sectionId===section.id)?.id||'';
      d._discussionSectionFilter=section.id;
    }
  }
  const count=(section?.comments||[]).filter(item=>!item.resolved).length,discussion=section?docSectionThreadCount(d,section.id):0;
  const ballot=state.panel==='ballot',vote=sdCurrentVote(idea,d,state.section);
  const number=(idea.votes||[]).filter(v=>v.did===d.did&&(v.kind==='doc-adopt'||(v.sectionIds||[v.sectionId]).includes(state.section))).length;
  const tabs=`<header class="sd-context-tabs">
    ${state.mode==='edit'?sdButton('Na marginesie',`sdChange(${args},'panel','notes')`,'sd-icon','comment'):''}
    ${sdButton('Dyskusja <span>'+(count+discussion)+'</span>',`sdChange(${args},'panel','comments')`,!ballot&&!chat?'sd-current':'')}
    ${sdButton('Głosowania <span>'+number+'</span>',`sdChange(${args},'panel','ballot')`,ballot?'sd-current':'')}
    ${sdButton('Zwiń panel',`sdChange(${args},'side',false)`,'sd-icon','close')}</header>`;
  if(ballot)return tabs+(vote&&!state.newBallot?sdBallot(idea,d,state).replace(/<header[\s\S]*?<\/header>/,''):`<p>${vote?'Wybierz sekcje do głosowania.':'Brak głosowań dla tej sekcji.'}</p>${sdButton('Otwórz głosowania',`sdChange(${args},'mode','votes')`,'sd-primary')}`);
  return `${tabs}
    ${section&&!chat?sdButton(related?'Komentarze do tekstu':'Wątki sekcji ('+discussion+')',related?`sdChange(${args},'panel','comments')`:`sdSectionPanel(${args},${sdArgs(state.section)},'discussion')`,'sd-threads'):''}
    ${chat?'<h3>Komunikator dokumentu</h3>':section?`<h3>${escHtml(section.title)}</h3>`:''}
    ${related||chat?renderDocDiscussion(idea.id,d):sdComments(idea,d,state)+sdVoteOverview(idea,vote,args)}
    ${!related&&!chat&&section?.variants?.length?`<div class="sd-variants"><h4>Opublikowane warianty</h4>${section.variants.map(item=>`<details><summary>${escHtml(item.title)} · ${escHtml(item.by)}</summary><div>${sanitizeRichHtml(item.html)}</div>${sdButton('Dyskusja wariantu',`sdVariantThread(${sdArgs(idea.id,d.did,section.id,item.id)})`)}${sdCanStructure(idea,d)?sdButton('Poddaj pod głosowanie',`sdVoteVariant(${sdArgs(idea.id,d.did,section.id,item.id)})`):''}</details>`).join('')}</div>`:''}
    ${state.mode==='votes'?sdButton('Wróć do głosowania',`sdChange(${args},'panel','comments')`):''}`;
}
function sdVariantThread(id,did,sid,key){
  const {idea,d,section}=docSectionOf(id,did,sid),variant=section?.variants?.find(item=>item.id===key);
  if(!variant)return;
  const threads=ensureDocThreads(d),threadId='variant:'+key;
  if(!threads.some(thread=>thread.id===threadId)){
    if(!isActiveProjectMember(idea))return;
    threads.push({id:threadId,sectionId:sid,sectionTitle:section.title,tytul:variant.title,autor:variant.by,kiedy:variant.at,posty:[]});
    queuePersistence();
  }
  Object.assign(sdView(id,did),{section:sid,panel:'discussion',side:true});
  openDocThread(id,did,threadId);
}
function sdCompareVariants(idea,d,section,state){
  const options=[{id:'base',title:'Aktualna treść',html:section.html},...(section.variants||[])];
  if(options.length<2)return '';
  const pair=state.comparison?.section===section.id?state.comparison.ids:[];
  const papers=[options.find(item=>item.id===pair[0])||options[0],options.find(item=>item.id===pair[1])||options[1]];
  const args=sdArgs(idea.id,d.did,section.id);
  return `<details class="sd-variant-compare" ${pair.length?'open':''}><summary>Porównaj warianty</summary><div class="sd-section-links">${papers.map((paper,index)=>sdMenu('Wersja '+(index+1),escHtml(paper.title)+' ⌄',
    options.filter(item=>item.id!==papers[1-index].id).map(item=>sdButton(escHtml(item.title),`sdChooseVariant(${args},${sdArgs(index,item.id,papers[1-index].id)})`)).join(''))).join('')}</div>
    ${sdDiff(papers[0].html,papers[1].html,false,papers.map(paper=>paper.title))}</details>`;
}
function sdChooseVariant(id,did,sid,index,key,other){
  sdView(id,did).comparison={section:sid,ids:index===0?[key,other]:[other,key]};
  sdReopen(id,did);
}
function sdCurrentVote(idea,d,sid){
  const votes=(idea.votes||[]).filter(vote=>vote.did===d.did&&(vote.kind==='doc-adopt'||(vote.sectionIds||[vote.sectionId]).includes(sid)));
  return votes.find(vote=>vote.open)||votes.at(-1);
}
function sdDiffBounds(before,after){
  let start=0,end=0;
  const length=Math.min(before.length,after.length);
  while(start<length&&before[start]===after[start])start++;
  while(end<length-start&&before.at(-1-end)===after.at(-1-end))end++;
  return {start,end};
}
function sdMarkedHtml(html,start,stop){
  const template=document.createElement('template');template.innerHTML=sanitizeRichHtml(html);
  if(stop<=start)return template.innerHTML;
  const iterator=document.createTreeWalker(template.content,NodeFilter.SHOW_TEXT),nodes=[];
  while(iterator.nextNode())nodes.push(iterator.currentNode);
  let position=0;
  for(const node of nodes){
    const from=Math.max(start-position,0),to=Math.min(stop-position,node.length);
    position+=node.length;
    if(to<=from)continue;
    const mark=document.createElement('mark');
    mark.textContent=node.data.slice(from,to);
    node.replaceWith(document.createTextNode(node.data.slice(0,from)),mark,document.createTextNode(node.data.slice(to)));
  }
  return template.innerHTML;
}
function sdDiff(before,after,changes=false,labels=['Wariant A','Wariant B']){
  const html=[before,after],text=html.map(sdPlain);
  const {start,end}=sdDiffBounds(text[0],text[1]);
  if(changes&&text[0]===text[1])return '<p>Treść tekstowa jest taka sama.</p>';
  return `<div class="sd-comparison">${html.map((item,index)=>{
    const stop=text[index].length-end;
    return `<section onscroll="sdSyncComparison(event)"><h3>${escHtml(labels[index])}</h3>${changes?
      `<p><mark>${escHtml(text[index].slice(start,stop))}</mark></p>`:sdMarkedHtml(item,start,stop)}</section>`;
  }).join('')}</div>`;
}
function sdSyncComparison(event){
  const current=event.target;
  const other=[...current.parentElement.children].find(el=>el!==current);
  if(other&&other.scrollTop!==current.scrollTop)other.scrollTop=current.scrollTop;
}
function sdVoteBody(idea,d,section){
  const args=sdArgs(idea.id,d.did),state=sdView(idea.id,d.did);
  const vote=section&&sdCurrentVote(idea,d,section.id);
  if(!vote&&!section)return '<p>Brak sekcji.</p>';
  const active=state.voteId&&(idea.votes||[]).find(item=>item.id===state.voteId&&item.did===d.did)||vote;
  const snapshot=active?.sectionSnapshots||(section?[sdSnapshot(section)]:[]);
  const compare=active?.previousSection&&typeof active.documentProposal?.html==='string';
  return `<header class="sd-vote-title"><h2>${escHtml(snapshot.find(item=>item.id===section?.id)?.title||section?.title||snapshot[0]?.title||d.title)}</h2>
  ${active?.open?`<p>${sdIcon('lock')} Treść zablokowana na czas głosowania</p>`:''}</header>
  ${state.newBallot||!active?`<h3>Wybierz sekcje do głosowania</h3><p>Zaznacz zapisane sekcje w spisie treści.</p><article class="sd-vote-copy">${sanitizeRichHtml(section.html)}</article>`:compare?
    `<h3>Który wariant przyjąć?</h3><label><input type="checkbox" ${state.changes?'checked':''} onchange="sdChange(${args},'changes',this.checked)"> Pokaż wyłącznie zmiany</label>
    ${sdDiff(active.previousSection.html,active.documentProposal.html,!!state.changes)}`:
    snapshot.map(item=>`<article class="sd-vote-copy">${sanitizeRichHtml(item.html)}</article>`).join('')}
  <div class="sd-section-links">${sdButton('Dyskusja sekcji ('+docSectionThreadCount(d,section.id)+')',`sdSectionPanel(${args},${sdArgs(section.id)},'discussion')`,'','comment')}
  ${sdButton('Historia zmian',`sdChange(${args},'mode','history')`)}</div>
  ${section?sdCompareVariants(idea,d,section,state):''}`;
}
function sdBallot(idea,d,state){
  const args=sdArgs(idea.id,d.did),votes=(idea.votes||[]).filter(vote=>vote.did===d.did);
  const vote=votes.find(item=>item.id===state.voteId)||sdCurrentVote(idea,d,state.section);
  const canStart=!state.inDecisions&&sdCanStructure(idea,d);
  if((state.newBallot||!vote)&&canStart)return `<header><h3>${sdIcon('vote')} Zgłoś do głosowania</h3></header>${renderDocReviewPanel(idea,d)}${vote?sdButton('Wróć do głosowania',`sdChange(${args},'newBallot',false)`):''}`;
  if(!vote)return '<h3>Głosowania</h3><p class="sd-muted">Brak głosowań dla tej sekcji.</p>';
  const c=ideaDecisionCounts(idea,vote),can=canCurrentUserVote(idea,vote),required=c.required;
  const selected=state.ballotChoice?.vote===vote.id?state.ballotChoice.choice:'';
  const labels=vote.documentProposal&&state.panel!=='ballot'?[['no','Wariant A'],['yes','Wariant B'],['abstain','Wstrzymuję się']]:[['yes','Za'],['no','Przeciw'],['abstain','Wstrzymuję się']];
  const deadline=vote.open?renderIdeaDecisionDeadline(vote):'';
  const reaction=idea.proposals?.find(item=>item.pid===vote.editorialReactionId);
  const objection=reaction?.status==='pending'&&Date.now()<lazyDeadlineTs(reaction)?`<p>Sprzeciw do ${sdDate(lazyDeadlineTs(reaction))}</p>${isActiveProjectMember(idea)?sdButton('Zgłoś sprzeciw',`sdObjection(${args},${sdArgs(reaction.pid)})`):''}`:'';
  const destination=state.inDecisions?sdButton('Otwórz dokument',`sdOpenDecisionDocument(${sdArgs(idea.id,d.did,vote.id,vote.sectionId)})`):sdButton('Otwórz w Decyzjach',`openVote(${sdArgs(idea.id,vote.id)})`);
  return `<header class="sd-context-tabs"><h3>${sdIcon('vote')} Głosowanie</h3>${sdButton('Zwiń panel',`sdChange(${args},'side',false)`,'sd-icon','close')}</header>
  <div class="sd-ballot"><h3>${escHtml(vote.prop)}</h3>${sdProposalText(vote)}<small>${escHtml(vote.proposedBy||'')}</small><p><b>${vote.open?'Trwa':'Zakończone'}</b> ${deadline}</p>
  <p>${vote.editorialDocumentVote?'Zespół współtworzący · decyzja redakcyjna':'Uprawniony zespół pomysłu'} · ${c.eligible} osób</p>
  <div>Frekwencja <b>${c.total} z ${c.eligible}</b><progress max="${c.eligible||1}" value="${c.total}"></progress><p class="sd-state ${c.total>=required?'accepted':'draft'}">Kworum ${c.total>=required?'osiągnięte':': wymagane '+required}</p></div>
  ${vote.open?`<h3>Twój głos</h3>${can?`<div class="sd-ballot-options">${labels.map(([key,label])=>`<button type="button" aria-pressed="${selected===key}" onclick="sdChooseVote(${args},${sdArgs(vote.id,key,!!state.inDecisions)})">${label}</button>`).join('')}</div>
  <input class="sd-reason" aria-label="Uzasadnienie głosu" placeholder="Uzasadnienie (opcjonalne)" maxlength="2000" ${selected&&selected!=='abstain'?'':'hidden'}>
  <button class="sd-primary" ${selected?'':'disabled'} onclick="sdCast(${args},${sdArgs(vote.id,!!state.inDecisions)})">Oddaj głos</button>${c.ballots[MY_NAME]?'<p>Twój głos zapisano.</p>':''}`:'<p>Nie należysz do składu głosujących.</p>'}`:sdResults(idea,vote,c)}
  ${objection}${destination}
  ${canStart?sdButton('＋ Nowe głosowanie',`sdChange(${args},'newBallot',true)`):''}
  ${votes.length>1?sdMenu('Inne głosowania','Inne głosowania ⌄',votes.map(item=>sdButton(escHtml(item.prop),`sdChange(${args},'voteId',${sdArgs(item.id)})`)).join('')):''}</div>`;
}
function sdChooseVote(id,did,vote,choice,inDecisions=false){
  sdView(id,did).ballotChoice={vote,choice};if(inDecisions)openIdea(id,true);else sdReopen(id,did);
}
function sdCast(id,did,key,inDecisions=false){
  const {idea,v}=findVote(id,key),selected=sdView(id,did).ballotChoice;
  if(!canCurrentUserVote(idea,v)||v.did!==did||selected?.vote!==key||!isVoteStance(selected.choice))return;
  const reason=selected.choice!=='abstain'&&document.querySelector(inDecisions?'.sd-ballot .sd-reason':'.sd-workspace .sd-reason')?.value.trim()||'';
  if(!castStance(idea,v,selected.choice,{joined:false,text:reason,quick:!reason}))return;
  delete sdView(id,did).ballotChoice;queuePersistence();if(inDecisions)openIdea(id,true);else sdReopen(id,did);
}
function sdVoteVariant(id,did,sid,key){
  const {section}=docSectionOf(id,did,sid),item=section?.variants?.find(row=>row.id===key);
  if(item)sdProposalBallot(id,did,sid,item.html,item.title,item.base);
}
function sdProposalBallot(id,did,sid,html,title,base,commentId=''){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!section||!sdCanStructure(idea,d)||section.state==='pending')return;
  sdFlush(id,did,sid);
  if(section.html!==base)return toast('Treść bazowa uległa zmianie. Porównaj wersje ponownie.','warn');
  if(section.penHolder&&section.penHolder!==MY_NAME||section.paragraphLeases?.some(item=>item.end>Date.now()))return toast('Najpierw uzgodnij oddanie pióra.','warn');
  const before=sdSnapshot(section),proposal={...before,html:sanitizeRichHtml(html)};
  const vote=sdNewVote(idea,d,[proposal],title,true);
  vote.previousSection=before;vote.previousState=section.state;vote.rollbackSnapshots=[{...before,state:section.state}];vote.documentProposal=proposal;vote.documentCommentId=commentId;
  sdLockSection(section);
  sdOpenVoteMode(idea,d,vote);
}
function sdLockSection(section){
  sdVersion(section,'Wersja przed głosowaniem');
  Object.assign(section,{state:'pending',penHolder:'',penHolders:[],penLease:null,editing:false});
}
function sdNewVote(idea,d,snapshots,title,editorial,deadline=DEADLINE(),why='',kind='doc-section-approve'){
  const eligible=participantsOf(idea),electorate=editorial?eligible.filter(name=>sdParticipants(d).includes(name)):eligible;
  const vote={id:'v-doc-'+crypto.randomUUID(),did:d.did,kind,sectionId:snapshots[0].id,sectionIds:snapshots.map(s=>s.id),
    sectionSnapshots:snapshots,prop:title,proposedBy:MY_NAME,yes:0,no:0,abstain:0,open:true,date:TODAY,deadline,electorate:[...electorate],editorialDocumentVote:editorial,
    reasons:why?[{rid:crypto.randomUUID(),stance:'za',author:MY_NAME,text:why,date:TODAY,supporters:[],debunks:[]}]:[]};
  ensureVoteModeSnapshot(idea,vote);(idea.votes||=[]).push(vote);
  return vote;
}
function sdOpenVoteMode(idea,d,vote){
  const state=sdView(idea.id,d.did);
  Object.assign(state,{mode:'votes',voteId:vote.id,section:vote.sectionId,panel:'comments',side:true,newBallot:false});
  syncDocHtmlFromSections(d);notifyVote(idea);queuePersistence();openIdea(idea.id,true);
}
const sdSubmitBefore=submitDocumentBallot;
submitDocumentBallot=function(id,did){
  if(!sdRoot())return sdSubmitBefore(id,did);
  const {idea,d}=docSectionOf(id,did,'');if(!d||!sdCanStructure(idea,d))return;
  const chosen=documentSelectedSections(idea,d),draft=d._ballotDraft||{},deadline=new Date(draft.deadline||''),why=String(draft.why||'').trim();
  if(chosen.some(section=>sdHasReaction(idea,d,section.id)))return toast('Poczekaj na zakończenie okresu sprzeciwu.','warn');
  if(!chosen.length||!why||!(deadline.getTime()>Date.now()))return toast('Wybierz sekcje, przyszły termin i podaj uzasadnienie.','warn');
  saveDocHtml(id);
  const groups=draft.mode==='together'?[chosen]:chosen.map(section=>[section]);
  const votes=groups.map(group=>sdNewVote(idea,d,group.map(sdSnapshot),'Przyjąć: '+group.map(section=>section.title).join(', '),true,deadline.toISOString(),why));
  votes.forEach((vote,index)=>{vote.rollbackSnapshots=groups[index].map(section=>({...sdSnapshot(section),state:section.state}));});
  chosen.forEach(sdLockSection);d._selectedSections=[];d._ballotDraft={};
  sdOpenVoteMode(idea,d,votes[0]);
};
function sdAdopt(id,did){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d||!sdCanStructure(idea,d)||d.voting)return;
  const parts=ensureDocSections(d),unfinished=parts.filter(section=>section.state!=='accepted').length;
  const comments=parts.flatMap(section=>section.comments||[]).filter(item=>!item.resolved);
  appModal(`<h3>Zgłoś oficjalny rezultat</h3><p>Sekcje niezatwierdzone: ${unfinished}. Nierozwiązane komentarze: ${comments.filter(item=>item.kind==='comment').length}. Sugestie: ${comments.filter(item=>item.kind==='suggestion').length}.</p>
    <p>Głosuje cały uprawniony zespół pomysłu.</p><form class="sd-form" onsubmit="event.preventDefault();sdSubmitAdopt(${sdArgs(id,did)},this.elements.why.value)"><label>Uzasadnienie<textarea required name="why"></textarea></label><button class="sd-primary">Zgłoś do głosowania</button></form>`);
}
function sdSubmitAdopt(id,did,why){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d||!sdCanStructure(idea,d)||d.voting||!why.trim())return;
  if((idea.votes||[]).some(vote=>vote.did===did&&vote.open)||ensureDocSections(d).some(section=>section.paragraphLeases?.some(item=>item.end>Date.now())))return toast('Najpierw zakończ otwarte głosowania nad dokumentem.','warn');
  saveDocHtml(id);
  const snapshots=ensureDocSections(d).map(sdSnapshot);
  const vote=sdNewVote(idea,d,snapshots,'Przyjąć dokument: '+d.title,false,DEADLINE(),why.trim(),'doc-adopt');
  d.voting=true;d.frozen=true;
  d.sections.forEach(section=>{sdVersion(section,'Zapis przed głosowaniem');section.editing=false;section.penHolder='';section.penHolders=[];section.penLease=null;});
  closeAppModal();sdOpenVoteMode(idea,d,vote);
}
function sdHistory(idea,d,section){
  const versionList=(section?.versions||[]).slice().reverse();
  return `<h2>Historia wersji</h2>${section?`<h3>${escHtml(section.title)}</h3>`:''}
  ${versionList.map((version,index)=>`<details class="sd-history"><summary>${sdTime(version.at)} · ${sdProfile(version.by,{ideaId:idea.id})} · ${escHtml(version.reason)}</summary>
    <article>${sanitizeRichHtml(version.html)}</article><details><summary>Porównaj z aktualną treścią</summary>${sdDiff(version.html,section.html,true)}</details>
    ${sdCanWork(idea,d,section)&&section.penHolder===MY_NAME?sdButton('Przywróć jako nowy szkic',`sdRestore(${sdArgs(idea.id,d.did,section.id,versionList.length-1-index)})`):''}</details>`).join('')||'<p class="sd-muted">Brak zapisanych wersji sekcji.</p>'}
  <h3>Historia dokumentu</h3>${(d.versions||[]).slice().reverse().map(v=>`<p>${sdTime(v.at||v.date)} · ${sdProfile(v.by,{ideaId:idea.id})} · ${escHtml(v.note||'')}</p>`).join('')}`;
}
function sdRestore(id,did,sid,index){
  const {idea,d,section}=docSectionOf(id,did,sid),version=section?.versions?.[index];
  if(!version||!sdCanWork(idea,d,section)||section.penHolder!==MY_NAME)return;
  sdVersion(section,'Treść przed przywróceniem');section.html=version.html;section.title=version.title;section.state='draft';section.editing=false;
  sdVersion(section,'Przywrócono jako szkic');syncDocHtmlFromSections(d);queuePersistence();sdChange(id,did,'mode','edit');
}
function sdExport(id,did){
  const {d}=docSectionOf(id,did,'');if(!d)return;
  saveDocHtml(id);
  const state=sdView(id,did),parts=sdOfficial(d,state)?.sections||ensureDocSections(d);
  const html='<html lang="pl"><head><meta charset="utf-8"><title>'+escHtml(d.title)+'</title></head><body><h1>'+escHtml(d.title)+'</h1>'+parts.map(section=>'<section>'+sanitizeRichHtml(section.html)+'</section>').join('')+'</body></html>';
  const url=URL.createObjectURL(new Blob([html],{type:'application/msword;charset=utf-8'})),link=document.createElement('a');
  link.href=url;link.download=(d.title||'dokument').replace(/[\\/:*?"<>|]+/g,'-')+'.doc';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function sdOpenDecisionDocument(id,did,vid,sid){
  const state=sdView(id,did);
  Object.assign(state,{mode:'votes',voteId:vid,section:sid,panel:'comments',side:true,newBallot:false});
  openDoc(id,did);
}

function sdNextVersion(id,did){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d?.adopted||!isActiveProjectMember(idea)||!sdParticipants(d).includes(MY_NAME)||!requireProjectWorkOpen(idea))return;
  const source=ensureDocSections(d).map(sdSnapshot);
  if(!d.officialVersions?.length)d.officialVersions=[{at:new Date().toISOString(),sections:source}];
  d.sections=d.sections.map(section=>({...section,state:'draft',open:true,penHolder:'',penHolders:[],penLease:null,editing:false}));
  d.frozen=false;d.adopted=false;d.voting=false;
  (d.versions||=[]).push({date:TODAY,by:MY_NAME,note:'Rozpoczęto kolejną wersję roboczą'});
  syncDocHtmlFromSections(d);queuePersistence();sdChange(id,did,'mode','edit');
}

function sdParagraphReserve(id,did,sid,index){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder)return toast('Pióro blokuje całą sekcję.','warn');
  const template=document.createElement('template');template.innerHTML=section.html;
  if(!template.content.querySelectorAll('p')[index])return;
  appModal(`<h3>Zarezerwuj akapit</h3><div class="sd-form">${[15,30,60].map(minutes=>sdButton(minutes+' min',`sdParagraphTake(${sdArgs(id,did,sid,index,minutes)})`)).join('')}</div>`);
}
function sdParagraphTake(id,did,sid,index,minutes){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||section.penHolder||![15,30,60].includes(minutes))return;
  const start=Date.now(),lease={index,owner:MY_NAME,start,end:start+minutes*60000};
  if((section.penBookings||[]).some(item=>sdLeaseConflict(item,lease))||(section.paragraphLeases||[]).some(item=>item.index===index&&sdLeaseConflict(item,lease)))return toast('Akapit lub sekcja jest już zarezerwowana.','warn');
  (section.paragraphLeases||=[]).push(lease);
  queuePersistence();closeAppModal();sdReopen(id,did);
}
function sdParagraphEdit(id,did,sid,index){
  const {idea,d,section}=docSectionOf(id,did,sid),lease=section?.paragraphLeases?.find(item=>item.index===index&&item.owner===MY_NAME&&item.end>Date.now());
  if(!lease||!sdCanWork(idea,d,section)||section.penHolder)return;
  const template=document.createElement('template');template.innerHTML=section.html;
  const paragraph=template.content.querySelectorAll('p')[index];if(!paragraph)return;
  const args=sdArgs(id,did,sid,index);
  appModal(`<h3>Edytuj zarezerwowany akapit</h3><div class="sd-form"><div contenteditable="true" class="sd-variant-editor" aria-label="Treść akapitu" oninput="sdParagraphSave(${args},this)">${sanitizeRichHtml(paragraph.innerHTML)}</div>${sdButton('Zapisz i zamknij',`closeAppModal();sdReopen(${sdArgs(id,did)})`,'sd-primary')}</div>`);
}
const sdParagraphTimers=new Map();
function sdParagraphSave(id,did,sid,index,editor){
  const {idea,d,section}=docSectionOf(id,did,sid),lease=section?.paragraphLeases?.find(item=>item.index===index&&item.owner===MY_NAME&&item.end>Date.now());
  if(!lease||!sdCanWork(idea,d,section)||section.penHolder){editor.contentEditable='false';return;}
  const template=document.createElement('template');template.innerHTML=section.html;
  const paragraph=template.content.querySelectorAll('p')[index];
  if(!paragraph)return;
  if(!lease.edited){sdVersion(section,'Przed redakcją akapitu');lease.edited=true;}
  const input=document.createElement('template');input.innerHTML=sanitizeRichHtml(editor.innerHTML);
  for(const node of [...input.content.querySelectorAll('p,div,li,blockquote,h1,h2,h3,h4')])node.replaceWith(...node.childNodes,document.createElement('br'));
  paragraph.replaceChildren(input.content);
  section.html=sanitizeRichHtml(template.innerHTML);
  (section.paragraphAuthors||={})[index]={by:MY_NAME,at:new Date().toISOString(),text:paragraph.textContent};
  const key=id+':'+did+':'+sid;clearTimeout(sdParagraphTimers.get(key));
  queuePersistence();
  sdParagraphTimers.set(key,setTimeout(()=>{sdParagraphTimers.delete(key);syncDocHtmlFromSections(d);queuePersistence();},450));
}
function sdParagraphRelease(id,did,sid,index){
  const {idea,d,section}=docSectionOf(id,did,sid);if(!sdCanWork(idea,d,section))return;
  const current=section.paragraphLeases||[];
  if(!current.some(item=>item.index===index&&item.owner===MY_NAME))return;
  section.paragraphLeases=current.filter(item=>item.index!==index||item.owner!==MY_NAME);
  sdVersion(section,'Zapis po redakcji akapitu');syncDocHtmlFromSections(d);queuePersistence();sdReopen(id,did);
}
function sdHasReaction(idea,d,sid){
  return (idea.votes||[]).some(vote=>vote.did===d.did&&vote.sectionIds?.includes(sid)&&vote.editorialReactionId&&
    idea.proposals?.some(proposal=>proposal.pid===vote.editorialReactionId&&proposal.status==='pending'&&Date.now()<lazyDeadlineTs(proposal)));
}
function sdStartReaction(idea,d,vote){
  if(vote.editorialReactionId)return;
  const proposal={pid:'doc-reaction-'+vote.id,kind:'dokument',did:d.did,editorialVoteId:vote.id,
    title:'Rozstrzygnięcie redakcyjne: '+vote.prop,detail:'Okres sprzeciwu wobec decyzji zespołu dokumentu.',
    by:vote.proposedBy,date:TODAY,status:'pending',objections:[]};
  lazyDeadlineTs(proposal);vote.editorialReactionId=proposal.pid;(idea.proposals||=[]).push(proposal);
}
function sdObjection(id,did,pid){
  const idea=ideas.find(row=>row.id===id),proposal=idea?.proposals?.find(row=>row.pid===pid&&row.did===did);
  if(!proposal||proposal.status!=='pending'||Date.now()>=lazyDeadlineTs(proposal)||!isActiveProjectMember(idea))return;
  appModal(`<h3>Sprzeciw wobec decyzji redakcyjnej</h3><div class="sd-form"><label>Uzasadnienie<textarea id="obj-${escAttr(pid)}" required></textarea></label>
  ${sdButton('Zgłoś sprzeciw',`submitObjectProposal(${sdArgs(id,pid)});if(document.getElementById('obj-'+${sdArgs(pid)})?.value.trim())closeAppModal()`,'sd-primary')}</div>`);
}
function sdEscalate(idea,proposal,vote){
  const source=idea.votes.find(item=>item.id===proposal.editorialVoteId);
  const d=idea.docs?.find(item=>item.did===proposal.did);
  if(!source||!d||!vote)return;
  const sections=ensureDocSections(d).filter(section=>source.sectionIds?.includes(section.id));
  if(!sections.length)return;
  Object.assign(vote,{kind:'doc-section-approve',did:d.did,sectionId:sections[0].id,sectionIds:sections.map(section=>section.id),
    sectionSnapshots:source.sectionSnapshots,previousSection:source.previousSection,documentProposal:source.documentProposal,
    reactionRollback:source.rollbackSnapshots,previousState:source.previousState,electorate:[...participantsOf(idea)]});
  sections.forEach(sdLockSection);syncDocHtmlFromSections(d);
  queuePersistence();
}

function sdOfficial(d,state){
  if(!state.official)return null;
  return d.officialVersions?.find(item=>item.voteId===state.official)||d.officialVersions?.at(-1);
}
function sdOpenOfficial(id,did,voteId){
  Object.assign(sdView(id,did),{mode:'preview',official:voteId||true});
  openDoc(id,did);
}
function sdLinkOfficial(id,did){
  const {idea,d}=docSectionOf(id,did,'');
  if(!d?.officialVersions?.length||!isActiveProjectMember(idea)||!sdParticipants(d).includes(MY_NAME))return;
  const tasks=(idea.tasks||[]).filter(task=>twCanChange(idea,task));
  appModal(`<h3>Powiąż oficjalny rezultat</h3><div class="sd-form">${tasks.map(task=>sdButton(escHtml(twTitle(task)),`sdLinkOfficialTo(${sdArgs(id,did,task.id)})`)).join('')||'<p>Brak zadań, które możesz edytować.</p>'}</div>`);
}
function sdLinkOfficialTo(id,did,tid){
  const {idea,d}=docSectionOf(id,did,''),task=idea?.tasks?.find(row=>row.id===tid),version=d?.officialVersions?.at(-1);
  if(!version||!task||!twCanChange(idea,task)||!sdParticipants(d).includes(MY_NAME))return;
  task.resultDoc=did;task.resultOfficialVoteId=version.voteId;
  taskActivity(task,'Powiązano oficjalną wersję dokumentu: '+d.title);
  queuePersistence();closeAppModal();
}

const sdInitialDocument=document.querySelector('.doc-workspace[data-doc-id]:not(.sd-workspace)');
if(sdInitialDocument&&!sdRoot())openIdea(Number(sdInitialDocument.dataset.ideaId),true,{replaceRoute:true});
