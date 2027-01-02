const sdViews=new Map(),sdAutosave=new Map();
const sdArgs=(...args)=>args.map(value=>escAttr(JSON.stringify(value))).join(',');
function sdView(id,did){
  const key=JSON.stringify([MY_NAME,id,did]);
  if(!sdViews.has(key))sdViews.set(key,{mode:'edit',panel:'notes',authors:true,section:'',left:Math.round(Math.min(300,innerWidth*.18)),right:Math.round(Math.min(460,innerWidth*.29)),zoom:100,outline:true,side:true,filter:'active',scroll:0});
  return sdViews.get(key);
}
function sdIcon(key){
  const paths={people:'M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7m1 3q5 1 5 7',filter:'M3 4h18l-7 8v8l-4-2v-6Z',share:'M12 16V3m-5 5 5-5 5 5M3 13v8h18v-8',collapse:'m13 5-7 7 7 7m6-14-7 7 7 7',link:'M9 15l6-6M7 12l-2 2a4 4 0 0 0 6 6l3-3M10 7l3-3a4 4 0 0 1 6 6l-2 2',voteBars:'M4 20v-8h3v8zm7 0V4h3v16zm7 0V9h3v11z',check:'M5 12l5 5L20 6',circle:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',vote:'m13 3 8 8-3 3-8-8Zm-1 6-8 8m5-4 3 3M3 21h12',eye:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm10-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4',back:'M19 12H5m7-7-7 7 7 7',close:'m6 6 12 12M18 6 6 18',list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1m-1 7h1'};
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
function sdCanWrite(idea,d){
  return !!d&&isActiveProjectMember(idea)&&!projectWorkLocked(idea)&&!d.frozen&&!d.adopted;
}
function sdOwner(d,s){
  return s.author||s.by||s.lastWriter||s.penHolder||d?.by;
}
function sdCanWork(idea,d,section){
  return !!section&&!section.protected&&!['accepted','pending'].includes(section.state)&&sdCanWrite(idea,d)&&sdOwner(d,section)===MY_NAME;
}
function sdPrepareSections(d,sections){
  for(const s of sections){
    if(!s.author)s.author=sdOwner(d,s);
    if(s.penHolder||s.penHolders?.length||s.penLease||s.penBookings?.length||s.paragraphLeases?.length||s.penRequests?.length)
      Object.assign(s,{penHolder:'',penHolders:[],penLease:null,penBookings:[],paragraphLeases:[],penRequests:[],editing:false});
  }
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
  if(state.mode==='edit'&&key==='side'&&!value&&state.panel!=='notes'){
    key='panel';value='notes';
  }
  if(key==='authors'&&state.mode==='edit'){key='drawer';value=value?'':'plan';}
  if(key==='outline'&&state.mode==='edit'){key='drawer';value=state.drawer==='plan'?'':'plan';}
  if(key==='mode'&&value!=='history')state.titleHistory=false;
  if(key==='panel'||key==='mode')state.drawer='';
  if(key==='drawer'&&value==='decisions'){
    state.panel='notes';state.foldDecision=false;state.decisionFocus=true;delete state.selection;
  }
  state[key]=value;
  if(key==='mode'){state.side=true;if(value==='votes')state.panel='comments';if(value==='edit')state.panel='notes';}
  if(key==='panel'||(key==='side'&&value))state.focusWriting=false;
  if(key==='panel'){state.side=true;d._discussionOpen=value==='discussion'||value==='chat';}
  sdReopen(id,did);
}
function sdFocus(id,did,sid,doScroll=true){
  const {d,section}=docSectionOf(id,did,sid);if(!section)return;
  const state=sdView(id,did),root=sdRoot();
  if(state.drawer==='decisions'&&state.section!==sid&&state.mode==='edit')return;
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
  if(changed)sdSyncRibbon();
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
  sdPageNumber(page);
  if(root.dataset.mode!=='edit')return;
  sdSyncMargins(root);
  if(root.querySelector('.sd-decisions'))return;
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
  const args=sdArgs(idea.id,d.did),ballot=state.mode==='votes';
  const sections=ensureDocSections(d).filter(s=>state.mode!=='edit'||/<h[12](?:\s|>)/i.test(s.html));
  if(state.authors&&state.mode==='edit')return sdAuthors(idea,d);
  const approved=sections.filter(s=>s.state==='accepted').length;
  return `<aside class="sd-outline" aria-label="Plan dokumentu"><header><strong>Plan dokumentu</strong>${state.mode==='edit'?sdButton('Autorzy',`sdChange(${args},'authors',true)`,'sd-author-toggle'):''}${sdButton('Zwiń plan',`sdChange(${args},'outline',false)`,'sd-icon','collapse')}</header>
  ${state.mode==='edit'?sdPlanTabs(args,false):''}
  ${sections.map((section,index)=>{
    const [status,label,icon]=sdStatus(section);
    return `<div class="sd-outline-row" style="--sd-depth:${section.parentId?1:0}">
      ${ballot?`<input type="checkbox" aria-label="Zaznacz ${escAttr(section.title)}" ${(d._selectedSections||[]).includes(section.id)?'checked':''} ${documentSectionEligible(idea,d,section)?'':'disabled'} onchange="selectDocumentSections(${args},${sdArgs(section.id)},this.checked)">`:''}
      <button type="button" class="${state.section===section.id?'sd-current':''}" data-sd-outline="${escAttr(section.id)}" aria-current="${state.section===section.id}" ${state.mode==='edit'&&!sdVisible(section,state.filters)?'disabled title="Ukryto w filtrach"':''} onclick="${state.mode==='edit'?'sdPlanFocus':'sdFocus'}(${args},${sdArgs(section.id)})"><span class="sd-grip" draggable="${sdCanStructure(idea,d)&&sdCanWork(idea,d,section)&&status!=='pending'}">⠿</span><span>${sdNumber(section,index)}</span><span class="sd-state ${status}" title="${label}">${status==='accepted'?sdIcon('lock'):status==='draft'?'':sdIcon(icon)}</span></button></div>`;
  }).join('')}
  ${!sections.length?'<p>Zaznacz tekst i wybierz „Nagłówek 1”, aby dodać go do planu.</p>':''}
  <section class="sd-progress"><strong>Postęp zatwierdzania</strong><div>${sections.map(s=>`<i class="${s.state==='accepted'?'done':''}"></i>`).join('')}</div>${approved} z ${sections.length} sekcji</section></aside>`;
}
function sdNumber(section,index){
  return (index+1)+'. '+escHtml(section.title.replace(/^\d+\.\s+/,''));
}
const sdA4={width:210*96/25.4,height:297*96/25.4,gap:22,inset:64};
function sdPaginate(page){
  const sheet=page.querySelector('.sd-sheet'),stage=page.querySelector('.sd-stage');
  if(!stage)return;
  const {height,gap,inset}=sdA4,stride=height+gap;
  const style=stage.querySelector('style');
  // Keep page breaks outside the saved editable HTML.
  style.textContent='';
  const scale=+stage.dataset.scale||1,base=sheet.getBoundingClientRect().top;
  const blocks=[...sheet.querySelectorAll('.sd-paper-heading,.sd-preview>*,.sd-flow:not(.sd-gap)>:is(.doc-section-editor,.doc-section-read)>*')];
  const metrics=blocks.map(el=>{
    const rect=el.getBoundingClientRect();
    return {el,top:(rect.top-base)/scale,h:rect.height/scale};
  });
  const rules=[];
  sheet._breaks=new WeakMap();
  let shift=0,bottom=0;
  for(const [i,{el,top,h}] of metrics.entries()){
    if(!h)continue;
    const y=top+shift,local=y%stride;
    const reserve=el.matches('h1,h2,h3,h4')&&metrics[i+1]?Math.min(50,metrics[i+1].h):0;
    if(local+h+reserve>height-inset){
      let node=el,path='';
      while(node!==sheet){
        path=' > :nth-child('+([...node.parentElement.children].indexOf(node)+1)+')'+path;
        node=node.parentElement;
      }
      const selector='.sd-stage .sd-sheet'+path;
      const room=height-inset-local;
      if(h<=height-2*inset||room<36){
        const extra=stride+inset-local;
        sheet._breaks.set(el,extra);
        rules.push(selector+'{padding-top:'+(parseFloat(getComputedStyle(el).paddingTop)+extra)+'px!important}');
        shift+=extra;
      }
      if(h>height-2*inset){
        // Exclude the gutters from line layout even in a multi-page paragraph.
        const points=['0 0'];
        let cut=height-inset-((top+shift)%stride),length=h;
        while(cut<length){
          const start=Math.max(0,cut-28),stop=cut+gap+2*inset;
          points.push('0 '+start+'px','100% '+start+'px','100% '+stop+'px','0 '+stop+'px');
          length+=stop-start;shift+=stop-start;cut+=stride;
        }
        rules.push(selector+'::before{content:"";float:left;width:100%;height:'+length+'px;shape-outside:polygon('+points.join(',')+')}');
      }
    }
    bottom=Math.max(bottom,top+shift+h);
  }
  style.textContent=rules.join('\n');
  const pages=Math.max(1,Math.ceil((bottom+inset+gap-.1)/stride));
  stage.dataset.pages=pages;
  sheet.style.minHeight=(pages*stride-gap)+'px';
  stage.style.setProperty('--paper-height',(pages*stride-gap)+'px');
  sdPageNumber(page);
}
function sdPageNumber(page){
  const stage=page.querySelector('.sd-stage');
  if(!stage)return;
  const count=Number(stage.dataset.pages)||1;
  const current=Math.min(count,1+Math.floor((page.scrollTop+page.clientHeight*.35)/((sdA4.height+sdA4.gap)*Number(stage.dataset.scale||1))));
  page.closest('.sd-workspace').querySelector('.sd-page-number').textContent='Strona '+current+' z '+count;
}
function sdPreparePaper(root,page,state){
  const edit=root.dataset.mode==='edit';
  if(!edit&&root.dataset.mode!=='preview'||page.querySelector('.sd-stage'))return;
  const stage=document.createElement('div'),sheet=page.querySelector('.sd-sheet');
  stage.className='sd-stage';
  stage.innerHTML='<style></style><div class="sd-paper-frame"></div><div class="sd-collab"></div>';
  page.append(stage);
  stage.querySelector('.sd-paper-frame').append(sheet);
  const rail=stage.querySelector('.sd-collab');
  for(const item of root.querySelectorAll('.sd-layout>.sd-authors,.sd-layout>.sd-context'))rail.append(item);
  if(edit&&state.side&&state.noteDraft){
    state.margin='full';state.pinMargin=true;
  }
  if(edit&&!state.side)state.margin='line';
  let frame=0;
  const update=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;if(!page.isConnected)return;
      sdPaginate(page);page.dispatchEvent(new Event('sd-zoom'));
    });
  };
  sheet.addEventListener('load',update,true);
  const observer=new MutationObserver(records=>{if(records.some(r=>r.target!==sheet||r.type!=='attributes'))update();});
  observer.observe(sheet,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:['style']});
  document.fonts.ready.then(update);
  sdPaginate(page);
}
function sdFitPaper(page){
  const root=page.closest('.sd-workspace'),state=sdView(Number(root.dataset.ideaId),root.dataset.docId);
  sdZoom(page,state.fit||state.zoom);
}
function sdZoom(el,value,clientY,clientX){
  const root=el.closest('.sd-workspace'),state=sdView(Number(root.dataset.ideaId),root.dataset.docId);
  const page=root.querySelector('.sd-page'),sheet=page.querySelector('.sd-sheet'),stage=page.querySelector('.sd-stage');
  const bounds=page.getBoundingClientRect(),old=sheet.getBoundingClientRect();
  const sel=getSelection(),caret=sel.rangeCount&&sheet.contains(sel.focusNode)?sel.getRangeAt(0).getBoundingClientRect():null;
  const x=clientX??(caret?.height?caret.left:bounds.left+page.clientWidth/2);
  const y=clientY??(caret?.height?caret.top:bounds.top+page.clientHeight/2);
  const previous=Number(stage?.dataset.scale||1);
  const width=page.clientWidth-32,height=page.clientHeight-42;
  const fit=['page','width'].includes(value);
  if(el!==page||clientY!=null)state.pinMargin=false;
  state.fit=fit?value:null;
  const panelOpen=root.dataset.mode==='edit'&&state.side&&state.panel!=='notes';
  let mode=panelOpen?'full':state.margin||'compact';
  const sizes={line:8,compact:92,full:320};
  if(stage){
    if(stage._width>width+1)state.pinMargin=false;
    stage._width=width;
  }
  const hide=root.dataset.mode!=='edit'||state.focusWriting;
  if(!fit&&!panelOpen&&!state.pinMargin&&!state.noteDraft){
    const spare=width-sdA4.width*Number(value)/100;
    if(mode==='full'&&spare<320)mode='compact';
    if(spare<sizes.compact)mode='line';
  }
  const margin=hide?0:sizes[mode];
  const size=fit?Math.floor(100*Math.min((width-margin)/sdA4.width,value==='page'?height/sdA4.height:Infinity)):Number(value);
  state.zoom=Math.max(10,Math.min(400,Math.round(size)));
  const scale=state.zoom/100;
  if(stage){
    stage.dataset.scale=scale;stage.dataset.margin=mode;
    stage.style.setProperty('--scale',scale);
    stage.style.setProperty('--margin-width',margin+'px');
    const select=root.querySelector('.sd-margin-mode');if(select)select.value=mode;
    const fresh=sheet.getBoundingClientRect();
    if(fit)page.scrollLeft=0;
    else if(!stage._ready)page.scrollLeft=Math.max(0,(fresh.width-page.clientWidth)/2+14);
    else page.scrollLeft+=fresh.left+(x-old.left)*scale/previous-x;
    if(stage._ready){
      if(value==='page'){
        const stride=sdA4.height+sdA4.gap;
        const index=Math.max(0,Math.floor((y-old.top)/previous/stride));
        page.scrollTop=index*stride*scale;
      }else page.scrollTop+=fresh.top+(y-old.top)*scale/previous-y;
    }
    stage._ready=true;
    sdPageNumber(page);
  }else sheet.style.setProperty('--sd-zoom',scale);
  root.querySelector('.sd-foot input').value=state.zoom;
  root.querySelector('.sd-foot output').textContent=state.zoom+'%';
  page.dispatchEvent(new Event('sd-zoom'));
}
function sdSetMargin(el,mode){
  const root=el.closest('.sd-workspace'),id=Number(root.dataset.ideaId),did=root.dataset.docId,state=sdView(id,did);
  state.margin=mode;state.pinMargin=true;
  if(!state.side||state.panel!=='notes'){
    state.side=true;state.panel='notes';sdReopen(id,did);return;
  }
  const page=root.querySelector('.sd-page');
  sdFitPaper(page);
  if(mode==='full')page.scrollLeft=page.scrollWidth-page.clientWidth;
}
function sdToggleMargins(button){
  const root=button.closest('.sd-workspace'),state=sdView(Number(root.dataset.ideaId),root.dataset.docId);
  state.focusWriting=!state.focusWriting;
  root.classList.toggle('sd-writing-only',state.focusWriting);
  button.setAttribute('aria-pressed',String(state.focusWriting));
  button.lastChild.textContent=state.focusWriting?'Wyjdź ze skupienia':'Tryb skupienia';
  sdFitPaper(root.querySelector('.sd-page'));
}
const sdPaperResize=new ResizeObserver(entries=>{
  for(const {target} of entries)if(target.isConnected)sdFitPaper(target);
});
function sdMountZoom(root,page,state){
  sdPaperResize.disconnect();
  sdPreparePaper(root,page,state);
  sdFitPaper(page);
  sdPaperResize.observe(page);
  if(page.dataset.zoomReady)return;
  page.dataset.zoomReady='1';
  CSS.highlights?.delete('sd-mine');
  if(root.dataset.mode==='edit'){
    const shortcut=e=>{
      if(!root.isConnected){document.removeEventListener('keydown',shortcut,true);return;}
      if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.code==='KeyF'&&!e.altKey){
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)sdToggleMargins(root.querySelector('.sd-margin-switch'));
      }
    };
    document.addEventListener('keydown',shortcut,true);
  }
  const layout=root.querySelector('.sd-layout');
  let pinch=null,requested=state.zoom,frame=0,lastWheel=0;
  function schedule(value,y,x){
    requested=Math.max(10,Math.min(400,value));
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      if(page.isConnected)sdZoom(page,requested,y,x);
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
    schedule(requested*Math.exp(-Math.max(-.15,Math.min(.15,delta*speed))),e.clientY,e.clientX);
  },{passive:false});
  // Safari reports trackpad pinch as GestureEvents instead of Ctrl+wheel.
  layout.addEventListener('gesturestart',e=>{e.preventDefault();pinch=state.zoom;},{passive:false});
  layout.addEventListener('gesturechange',e=>{
    e.preventDefault();
    if(pinch!==null&&Number.isFinite(e.scale))schedule(pinch*e.scale,e.clientY,e.clientX);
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
  const sid=state.section,section=d.sections.find(s=>s.id===sid),base=sdArgs(idea.id,d.did,sid);
  const tabs=['Plik','Narzędzia główne','Wstaw','Rysuj','Projektowanie','Układ','Odwołania','Recenzja','Współpraca','Głosowania','Widok'];
  const tab=state.ribbonTab??1;
  const btn=(title,label,action,cls='',attrs='')=>`<button type="button" class="${cls}" title="${escAttr(title)}" aria-label="${escAttr(title)}" onmousedown="event.preventDefault()" onclick="${action}" ${attrs}>${label}</button>`;
  const cmd=(title,label,command,value)=>btn(title,label,`wordRun(${sdArgs(command,...(value===undefined?[]:[value]))})`,'',`data-word-command="${command}"`);
  const drop=(title,label,kind)=>btn(title,label+'<span class="sr-caret">⌄</span>',`wordMenu(this,'${kind}')`,'',`data-word-menu="${kind}" aria-expanded="false"`);
  const paths={image:'M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',invite:'M15 20v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 8v8m-4-4h8',
    key:'M14 13a6 6 0 1 0-3-3L2 19v3h4v-3h3v-3h2zM17 7h.1',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',person:'M4 21a8 7 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    previous:'M12 21V3m-7 7 7-7 7 7',next:'M12 3v18m-7-7 7 7 7-7',replace:'M21 11a9 9 0 0 0-16-5L2 9m0-5v5h5m-4 4a9 9 0 0 0 16 5l3-3m0 5v-5h-5',
    bubble:'M3 3h18v14H10l-5 5v-5H3zM12 6v8M8 10h8',border:'M3 3h18v18H3zM12 3v18M3 12h18',
    fill:'M5 3l12 12M9 5l10 10-7 7L2 12zM3 13h14M21 17v3',clear:'M2 17 8 3l5 12M4 12h8m0 5 7-7 4 4-7 7zM14 21h7'};
  const icon=k=>paths[k]?`<svg viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`:
    ['copy','paste','cut','paint','panel','search','bullets','numbers','spacing','indent','outdent','left','right','center','justify'].includes(k)?wordIcon(k):sdIcon(k);
  const group=(title,body)=>`<section class="sr-group"><div>${body}</div><small>${title}</small></section>`;
  const rows=(top,bottom)=>`<div class="sr-rows"><div>${top}</div><div>${bottom}</div></div>`;
  const tool=(label,k,call,small=false,attrs='')=>btn(label,icon(k)+'<span>'+label+'</span>',call,small?'sr-inline':'sr-big',attrs);
  const pair=(a,b)=>rows(tool(...a,true),tool(...b,true));
  const mode=k=>`sdChange(${args},'mode','${k}')`;
  const act=k=>`sdRibbonAction('${k}')`;
  const comment=`sdCompose(${base},'comment',true)`,suggest=`sdCompose(${base},'suggestion',true)`;
  const discuss=tool('Komentarz','comment',comment)+tool('Zaproponuj','pen',suggest);
  const fonts=`<select aria-label="Czcionka" onchange="wordRun('fontName',this.value)">${['Georgia','Inter','Arial','Verdana','Times New Roman','Courier New'].map(n=>`<option>${n}</option>`).join('')}</select><select aria-label="Rozmiar czcionki" onchange="wordRun('fontSize',this.value)">${[10,11,12,14,16,18,20,24,28,32,36].map(n=>`<option ${n===16?'selected':''}>${n}</option>`).join('')}</select>`;
  const color=drop('Wyróżnienie','<span class="sr-marker">'+icon('pen')+'</span>','hiliteColor')+drop('Kolor czcionki','<span class="sr-color">A</span>','foreColor');
  const lists=drop('Lista punktowana',icon('bullets'),'bullets')+drop('Numerowanie',icon('numbers'),'numbering')+btn('Lista wielopoziomowa','<small>1. a.</small>',act('nested'));
  const indents=cmd('Zmniejsz wcięcie',icon('outdent'),'outdent')+cmd('Zwiększ wcięcie',icon('indent'),'indent');
  const align=[['left','Do lewej','justifyLeft'],['center','Wyśrodkuj','justifyCenter'],['right','Do prawej','justifyRight'],['justify','Wyjustuj','justifyFull']].map(([k,t,c])=>cmd(t,icon(k),c)).join('');
  const para=group('Akapit',rows(lists+indents+drop('Sortuj','A↧','sort')+btn('Znaki akapitu','¶','wordParagraphMarks(this)','','data-sr-marks'),align+drop('Interlinia',icon('spacing'),'spacing')+drop('Cieniowanie',icon('fill'),'backgroundColor')+drop('Obramowanie',icon('border'),'borders')));
  const styles=group('Style',wordStyles(d).slice(0,3).map((s,i)=>btn(s.name,`<strong>AaBbCcDdEe</strong><span>${escHtml(s.name)}</span>`,`wordApplyStyle(${i})`,'sr-style',`data-style="${i}"`)).join('')+drop('Wszystkie style','','styles'));
  const editing=group('Edycja',pair(['Znajdź','search','wordFindDialog()'],['Zamień','replace',act('replace')]));
  const home=()=>group('Schowek',tool('Wklej','paste',"wordClipboard('paste')")+drop('Opcje wklejania','','paste')+`<div class="sr-stack">${btn('Wytnij',icon('cut'),"wordClipboard('cut')")}${btn('Kopiuj',icon('copy'),"wordClipboard('copy')")}${drop('Malarz formatów',icon('paint'),'paint')}</div>`)+
    group('Czcionka',rows(fonts+cmd('Powiększ czcionkę','A⁺','grow')+cmd('Pomniejsz czcionkę','A⁻','shrink')+drop('Wielkość liter','Aa','case')+cmd('Usuń formatowanie',icon('clear'),'removeFormat'),
    cmd('Pogrubienie','<b>B</b>','bold')+cmd('Kursywa','<i>I</i>','italic')+cmd('Podkreślenie','<u>U</u>','underline')+drop('Styl podkreślenia','','underline')+cmd('Przekreślenie','<s>ab</s>','strikeThrough')+cmd('Indeks dolny','x<sub>2</sub>','subscript')+cmd('Indeks górny','x<sup>2</sup>','superscript')+color))+
    para+styles+editing+group('Współpraca',discuss);
  const collab=()=>group('Komentarze',tool('Dodaj komentarz','bubble',comment)+pair(['Poprzedni','previous',act('prev')],['Następny','next',act('next')]))+
    group('Propozycje',tool('Zaproponuj','pen',suggest)+pair(['Moje zmiany','bullets',act('mine')],['Wszystkie zmiany','list',act('all')]))+
    group('Autorstwo',tool('Pokaż autorów','people',`sdFilterChange(${args},'hideAuthors',${!state.filters.hideAuthors})`,false,`aria-pressed="${!state.filters.hideAuthors}"`)+pair(['Mój wkład','person',act('credit')],['Filtruj osoby','filter',act('filter')]))+
    group('Fragment',tool(section?.protected?'Odblokuj fragment':'Chroń fragment','lock',act('protect'))+pair(['Historia tekstu','clock',`sdAuthorHistory(${base})`],['Kopiuj link','link',act('link')]))+
    group('Wersje',tool('Porównaj','copy',act('compare'))+pair(['Od ostatniej wizyty','replace',act('recent')],['Historia wersji','clock',mode('history')]))+
    group('Zespół',tool('Zaproś','invite',act('invite'))+tool('Uprawnienia','key',act('rights')));
  return sdRibbonMarkup({idea,d,state,tabs,tab,home,collab,group,tool,mode,act,args,base,discuss,styles,para,editing,color,btn,section});
}
function sdRibbonMarkup({idea,d,state,tabs,tab,home,collab,group,tool,mode,act,args,base,discuss,styles,para,editing,color,btn,section}){
  const sections=[
    ()=>group('Dokument',tool('Zmień nazwę','file',`openDocRename(${args})`)+tool('Pobierz','next',`sdExport(${args})`)+tool('Duplikuj','copy',`duplicateSharedDoc(${args})`)+tool('Podgląd','eye',mode('preview'))),
    home,
    ()=>group('Wstawianie',tool('Obraz','image',act('image'))+tool('Tabela','border',act('table'))+tool('Link','link','sdLink()')+tool('Rysunek','pen',act('draw')))+group('Współpraca',discuss),
    ()=>group('Rysowanie',tool('Nowy rysunek','pen',act('draw'))+color),
    ()=>styles+group('Style tekstu',tool('Utwórz styl','paint','wordCreateStyle()')+color),
    ()=>para+group('Widok strony',tool('Cała strona','file',"sdZoom(this,'page')")+tool('Do szerokości','panel',"sdZoom(this,'width')")),
    ()=>group('Odwołania',tool('Plan dokumentu','list',`sdChange(${args},'outline',true)`)+tool('Wstaw link','link','sdLink()')+tool('Kopiuj link do fragmentu','copy',act('link'))+tool('Cytat','file','wordApplyStyle(3)')),
    ()=>editing+group('Recenzja',discuss+tool('Porównaj','copy',act('compare'))+(section?sdFragmentActions(idea,d,section):'')),
    collab,
    ()=>group('Decyzje',tool('Głosowania','voteBars',mode('votes'))+tool('Decyzje fragmentu','vote',`sdChange(${args},'drawer','decisions')`)+tool('Historia wersji','clock',mode('history'))),
    ()=>group('Powiększenie',tool('Cała strona','file',"sdZoom(this,'page')")+tool('Do szerokości','panel',"sdZoom(this,'width')")+tool('100%','search','sdZoom(this,100)'))+group('Widok',tool('Podgląd','eye',mode('preview'))+tool('Tryb skupienia','eye',"sdToggleMargins(sdRoot().querySelector('.sd-margin-switch'))")+tool('Komunikator','comment',`sdChange(${args},'panel','chat')`))
  ];
  const folded=state.folded;
  return `<div class="sd-tools sr-tools" data-tab="${tab}">
    <nav class="sd-tabs" aria-label="Wstążka">${tabs.map((name,i)=>btn(name,name,`sdSelectTab(${i})`,'',`aria-pressed="${i===tab}"`)).join('')}</nav>
    <div class="sr-band${folded?' sr-folded':''}">
      <div class="sr-strip" onmousedown="if(event.target.closest('button'))event.preventDefault()">${sections[tab]()}</div>
      ${btn(folded?'Rozwiń wstążkę':'Zwiń wstążkę',folded?'⌄':'⌃','sdSelectTab(-1)','sr-fold')}
    </div>
    <div class="sr-focus">${['bold','italic','underline'].map((cmd,i)=>btn(['Pogrubienie','Kursywa','Podkreślenie'][i],['<b>B</b>','<i>I</i>','<u>U</u>'][i],`wordRun('${cmd}')`)).join('')}${btn('Znajdź',wordIcon('search'),'wordFindDialog()')}</div>
  </div>`;
}
function sdSelectTab(tab){
  const root=sdRoot(),id=Number(root.dataset.ideaId),did=root.dataset.docId;
  const state=sdView(id,did),{idea,d}=docSectionOf(id,did,'');
  closeWordMenu();
  if(tab<0)state.folded=!state.folded;
  else{state.ribbonTab=tab;state.folded=false;}
  root.querySelector('.sd-tools').outerHTML=sdRibbon(idea,d,state);
  sdSyncRibbon();
}
function sdSyncRibbon(){
  const root=sdRoot(),tools=root?.querySelector('.sr-tools');
  if(!tools)return;
  tools.querySelector('[data-sr-marks]')?.setAttribute('aria-pressed',String(root.classList.contains('word-show-marks')));
  const ctx=wordEditorContext(),node=ctx?.range.startContainer;
  const el=node?.nodeType===1?node:node?.parentElement;
  const style=el?.closest('h2')?1:el?.closest('h3')?2:0;
  tools.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.style===style)));
  tools.querySelectorAll('[data-word-command]').forEach(b=>b.setAttribute('aria-pressed',String(!!ctx&&document.queryCommandState(b.dataset.wordCommand))));
  if(el){
    const css=getComputedStyle(el);
    tools.querySelectorAll('select').forEach((select,i)=>{
      const value=i?String(parseInt(css.fontSize)):css.fontFamily.split(',')[0].replace(/["']/g,'').trim();
      if([...select.options].some(o=>o.value===value))select.value=value;
    });
  }
}
document.addEventListener('selectionchange',()=>{if(sdRoot()?.querySelector('.sr-tools'))sdSyncRibbon();});

function sdRibbonAction(action){
  const root=sdRoot(),id=Number(root.dataset.ideaId),did=root.dataset.docId,state=sdView(id,did);
  const sid=state.section,{idea,d,section}=docSectionOf(id,did,sid);
  const args=sdArgs(id,did);
  if(action==='filter'){
    state.groups=[...new Set([...(state.groups||['sections']),'authors'])];
    sdChange(id,did,'drawer','filters');return;
  }
  if(action==='invite'){
    appModal(`<h3>Zaproś do współtworzenia</h3><p>Udostępnij link uczestnikom projektu. Mogą dołączyć przez menu zespołu dokumentu.</p>${sdButton('Kopiuj link do dokumentu','sdCopyLink()','sd-primary','link')}${sdButton('Zespół dokumentu',`sdTeam(${args})`)}`);return;
  }
  if(action==='rights'){
    return appModal(`<h3>Uprawnienia dokumentu</h3><p>Autorzy edytują swoje fragmenty. Do pozostałych mogą zgłaszać propozycje.</p>
      <div class="sd-team-list">${sdParticipants(d).map(name=>`<div>${sdProfile(name,{avatar:true,ideaId:id,modal:true})}<span>${name===d.by?'Autor dokumentu':'Współautor'} · ${participantsOf(idea).includes(name)?'Głosowanie':'Poza elektoratem'}</span></div>`).join('')}</div>
      ${sdButton('Zespół dokumentu',`sdTeam(${args})`)}`);
  }
  if(action==='credit'){
    const registry=CSS.highlights;
    if(registry?.has('sd-mine')){registry.delete('sd-mine');return;}
    const ranges=[];
    for(const s of d.sections){
      const body=sdReaders(root,s.id);if(!body)continue;
      for(const r of body._liveCredits?.runs||sdRuns(s,d))if(r.by===MY_NAME)ranges.push(sdTextRange(body,r.start,r.end));
    }
    const title=root.querySelector('.sd-paper-heading h1');
    if(title&&sdTitleOwner(d)===MY_NAME)ranges.unshift(sdTextRange(title,0,title.textContent.length));
    const valid=ranges.filter(Boolean);
    if(!valid.length)return toast('Brak Twojego tekstu w widocznych fragmentach.','warn');
    if(registry)registry.set('sd-mine',new Highlight(...valid));
    else getSelection().selectAllChildren(valid[0].startContainer);
    valid[0].startContainer.parentElement.scrollIntoView({block:'nearest'});return;
  }
  if(['mine','all','prev','next'].includes(action)){
    const comments=['prev','next'].includes(action);
    const list=d.sections.flatMap(s=>(s.comments||[]).filter(c=>!c.resolved&&(comments?c.kind!=='suggestion':c.kind==='suggestion')&&(action!=='mine'||c.by===MY_NAME)).map(c=>({s,c})));
    if(!list.length)return toast(comments?'Brak otwartych komentarzy.':'Brak otwartych propozycji.','warn');
    if(!comments)return appModal(`<h3>${action==='mine'?'Moje zmiany':'Wszystkie zmiany'}</h3>${list.map(({s,c})=>`<button class="sr-change" onclick="closeAppModal();sdJumpComment(${sdArgs(id,did,s.id,c.id)})">${escHtml(c.by)} · ${sdTime(c.at)}${sdProposalExcerpt(s,c)}</button>`).join('')}`);
    const current=list.findIndex(({c})=>c.id===state.comment);
    const item=list[(Math.max(current,action==='prev'?0:-1)+(action==='prev'?-1:1)+list.length)%list.length];
    return sdJumpComment(id,did,item.s.id,item.c.id);
  }
  if(action==='recent'){
    saveDocHtml(id);
    const rows=d.sections.filter(s=>sdParseDate(s.lastSaved||s.createdAt)?.getTime()>state.lastVisit);
    return appModal(`<h3>Od ostatniej wizyty</h3>${!state.lastVisit?'To pierwsza zarejestrowana wizyta.':rows.map(s=>sdButton(escHtml(s.title),`closeAppModal();sdFocus(${sdArgs(id,did,s.id)})`,'sr-change')).join('')||'Brak nowych zmian.'}`);
  }
  if(!section)return toast('Kliknij fragment dokumentu.','warn');
  if(action==='compare'){
    saveDocHtml(id);
    const versions=(section.versions||[]).filter(v=>v.html!==section.html).reverse();
    return appModal(`<h3>Porównaj z aktualnym tekstem</h3>${versions.map((v,i)=>`<details ${i?'':'open'}><summary>${sdTime(v.at)} · ${escHtml(v.by)}</summary>${sdDiff(v.html,section.html,true,['Poprzednia wersja','Teraz'])}</details>`).join('')||'Brak wcześniejszych wersji tego fragmentu.'}`);
  }
  if(action==='protect'){
    if(sdOwner(d,section)!==MY_NAME||!sdCanWrite(idea,d)||['pending','accepted'].includes(section.state))return toast('Możesz chronić własny tekst roboczy.','warn');
    sdFlush(id,did,sid);section.protected=!section.protected;
    queuePersistence();sdReopen(id,did);return;
  }
  if(action==='link'){
    const url=new URL(location.href);url.searchParams.set('fragment',sid);
    return sdCopyLink(url.href);
  }
  const ctx=wordEditorContext();
  if(!ctx)return toast('Kliknij własny tekst, aby go edytować.','warn');
  if(action==='replace')return wordFindDialog(true);
  if(action==='nested'){
    if(!ctx.range.startContainer.parentElement.closest('li'))wordRun('insertOrderedList');
    else wordRun('indent');
    return;
  }
  if(action==='table'){
    const rows=Number(prompt('Liczba wierszy','3')),cols=Number(prompt('Liczba kolumn','3'));
    if(![rows,cols].every(n=>Number.isInteger(n)&&n>=1&&n<=30))return;
    return wordRun('insertHTML','<table><tbody>'+('<tr>'+'<td><br></td>'.repeat(cols)+'</tr>').repeat(rows)+'</tbody></table><p><br></p>');
  }
  sdInsertArtwork(ctx,action);
}
function wordReplace(all){
  const state=window.wordFindState,ctx=state?.ctx;
  if(!ctx?.editor.isConnected||!ctx.editor.matches('.doc-section-editor')||!sdCanWork(docSectionOf(ctx.ideaId,ctx.did,ctx.sid).idea,ctx.d,ctx.section))return toast('Zamiana jest dostępna we własnym tekście.','warn');
  const matches=state.matches||[],value=document.getElementById('word-replace').value;
  const before=ctx.editor.innerHTML;
  for(const hit of (all?matches.slice().reverse():[matches[Math.max(0,state.index)]])){
    if(hit?.root!==ctx.editor)continue;
    hit.range.deleteContents();hit.range.insertNode(document.createTextNode(value));
  }
  if(before!==ctx.editor.innerHTML){
    sdRememberStep(ctx.ideaId,ctx.did,{sid:ctx.sid,before:{html:sanitizeRichHtml(before),credits:sdRuns(ctx.section,ctx.d)},after:{html:sanitizeRichHtml(ctx.editor.innerHTML)}});
    wordChanged(ctx);wordFindUpdate();
  }
}
function sdInsertArtwork(ctx,action){
  const insert=url=>{
    if(!ctx.editor.isConnected||!safeUserUrl(url,'image'))return;
    wordRestore(ctx);rememberDocumentEditor(ctx.editor);
    wordRun('insertHTML',`<img src="${escAttr(url)}" alt="Ilustracja">`);
  };
  if(action==='image'){
    const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/gif,image/webp';
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      if(file.size>2*1024*1024)return toast('Wybierz obraz do 2 MB.','warn');
      insert(await fileAsData(file));
    };
    input.click();return;
  }
  appModal(`<h3>Rysunek</h3><canvas width="840" height="420" id="sr-canvas" style="width:100%;touch-action:none;background:white;border:1px solid #ccc"></canvas><div><input type="color" aria-label="Kolor pisaka" value="#5723aa"><button>Wyczyść</button><button>Wstaw rysunek</button></div>`);
  const canvas=document.getElementById('sr-canvas'),pen=canvas.getContext('2d');
  const [reset,save]=canvas.nextElementSibling.querySelectorAll('button');
  function point(e){
    const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);pen.lineWidth=4;pen.lineCap='round';
    pen.strokeStyle=canvas.nextElementSibling.querySelector('input').value;
    pen.beginPath();pen.moveTo(...point(e));
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){pen.lineTo(...point(e));pen.stroke();}};
  reset.onclick=()=>pen.clearRect(0,0,canvas.width,canvas.height);
  save.onclick=()=>{const src=canvas.toDataURL();closeAppModal();insert(src);};
}
function sdSection(idea,d,section,index,state){
  const reviewing=state.drawer==='decisions',canWork=!reviewing&&sdCanWork(idea,d,section);
  const card=document.createElement('section');
  card.className='doc-section-card sd-flow';
  card.dataset.docSectionId=section.id;
  card.dataset.sdStatus=sdStatus(section)[0];
  card.classList.toggle('sd-current',section.id===state.section);
  const body=document.createElement('div');
  body.className=canWork?'doc-section-editor':'doc-section-read';
  const suggest=!reviewing&&!canWork&&sdCanWrite(idea,d);
  body.contentEditable=String(canWork||suggest);
  if(suggest)body.classList.add('sd-suggest-editor');
  body.setAttribute('aria-label',canWork?'Twój tekst':(sdOwner(d,section)||'Autor')+(suggest?' · Edycja tworzy propozycję':' · Tylko do odczytu'));
  body.innerHTML=sanitizeRichHtml(section.html)||'<p><br></p>';
  if(reviewing)sdDecisionPreview(idea,d,section,state,body);
  card.append(body);
  return card.outerHTML;
}
function sdFragmentActions(idea,d,section){
  const args=sdArgs(idea.id,d.did,section.id);
  const actions=sdButton('Dyskusja',`sdSectionPanel(${args},'discussion')`,'','comment')+
    (isActiveProjectMember(idea)?sdButton('Utwórz prywatny wariant',`sdVariant(${args})`):'')+
    (sdCanWork(idea,d,section)?sdButton('Oznacz do recenzji',`sdReview(${args})`):'');
  return sdMenu('Opcje fragmentu','Fragment ⌄',actions);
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
// Word-level edits keep unchanged runs and paragraph formatting intact.
function sdTextEdits(oldText,newText,offset=0){
  if(oldText===newText)return [];
  const tokens=text=>text.match(/[\p{L}\p{M}\p{N}]+|\s+|./gu)||[];
  const a=tokens(oldText),b=tokens(newText),changes=[];
  let i=0,j=0,m=a.length,n=b.length;
  while(i<m&&j<n&&a[i]===b[j]){offset+=a[i++].length;j++;}
  while(i<m&&j<n&&a[m-1]===b[n-1]){m--;n--;}
  // Bound memory for long sections by aligning small windows at a time.
  while(i<m||j<n){
    if(i<m&&a[i]===b[j]&&j<n){offset+=a[i++].length;j++;continue;}
    const start=offset,from=j;
    let x=m,y=n,best=Infinity;
    for(let p=i;p<Math.min(m,i+64)&&p-i<best;p++){
      for(let q=j;q<Math.min(n,j+64)&&p-i+q-j<best;q++){
        if(a[p]===b[q]&&(a[p].trim()||a[p+1]===b[q+1])){
          best=p-i+q-j;x=p;y=q;break;
        }
      }
    }
    while(i<x)offset+=a[i++].length;
    j=y;
    const added=b.slice(from,j).join('');
    changes.push({start,end:offset,text:added});
  }
  return changes;
}
function sdAmendments(section){
  const groups=[],base=sdPlain(section.html);
  for(const c of section.comments||[]){
    if(c.kind!=='suggestion'||c.resolved)continue;
    const hit=sdLocate(base,c.anchor);
    const start=c.operation==='insert'?hit?.end:hit?.start;
    const edits=hit?sdTextEdits(base.slice(start,hit.end),c.replacement||'',start):[];
    if(hit&&!edits.length)continue;
    const conflict=(a,b)=>a.start===b.start||a.start<b.end&&b.start<a.end;
    let g=hit&&groups.find(g=>g.by===c.by&&!g.stale&&!edits.some(a=>g.edits.some(b=>conflict(a,b))));
    if(!g){g={by:c.by,items:[],edits:[],stale:!hit,id:c.id};groups.push(g);}
    g.items.push(c);g.edits.push(...edits);
  }
  return groups;
}
function sdPatchedHtml(section,group,diff=false){
  const t=document.createElement('template');t.innerHTML=sanitizeRichHtml(section.html);
  const nodes=[],walker=document.createTreeWalker(t.content,NodeFilter.SHOW_TEXT);
  let length=0;
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(node.length)nodes.push({node,start:length,end:length+=node.length});
  }
  for(const edit of [...group.edits].sort((a,b)=>b.start-a.start)){
    const append=edit.start===edit.end&&edit.start>0;
    const pos=nodes.find(n=>append?n.end>=edit.start:n.end>edit.start);
    if(!pos)continue;
    for(const entry of nodes){
      const {node,start,end}=entry;
      if(entry!==pos&&(start>=edit.end||end<=edit.start))continue;
      const left=Math.max(0,edit.start-start),right=Math.min(end,edit.end)-start;
      const old=node.data.slice(left,right),tail=node.splitText(right);
      node.deleteData(left,right-left);
      if(diff&&old){const del=document.createElement('del');del.textContent=old;tail.before(del);}
      if(entry===pos&&edit.text){
        if(diff){const ins=document.createElement('ins');ins.textContent=edit.text;tail.before(ins);}
        else tail.before(document.createTextNode(edit.text));
      }
    }
  }
  if(!diff)for(const p of t.content.querySelectorAll('p,li,h1,h2,h3')){
    if(!p.textContent&&!p.querySelector('br,img,video'))p.remove();
  }
  return diff?t.innerHTML:sanitizeRichHtml(t.innerHTML);
}
function sdDecisionData(idea,d,s,state){
  const active=sdCurrentVote(idea,d,s.id);
  const vote=active?.open&&active.kind!=='doc-adopt'?active:null;
  const groups=sdAmendments(s);
  const variants=[{id:'',by:'Obecna treść'}];
  if(vote?.documentProposal)variants.push({id:vote.id,by:vote.proposedBy,html:vote.documentProposal.html,
    edits:sdTextEdits(sdPlain(s.html),sdPlain(vote.documentProposal.html))});
  else if(!vote)variants.push(...groups);
  const index=Math.max(0,variants.findIndex(g=>g.id===state.previews?.get(s.id)));
  return {vote,variants,index,chosen:variants[index],pending:!!vote||groups.length>0,groups};
}
function sdChoiceLetter(i){return i<26?String.fromCharCode(65+i):String(i+1);}
function sdPlanTabs(args,decisions){
  return `<nav class="sd-plan-tabs">${['Struktura','Decyzje'].map((label,i)=>`<button aria-pressed="${!!i===decisions}" onclick="sdChange(${args},'drawer','${i?'decisions':'plan'}')">${label}</button>`).join('')}</nav>`;
}
function sdDecisionPreview(idea,d,s,state,body){
  const {chosen,index}=sdDecisionData(idea,d,s,state);
  if(!index||chosen.stale)return;
  body.innerHTML=state.showDiff?sdPatchedHtml(s,chosen,true):chosen.html?sanitizeRichHtml(chosen.html):sdPatchedHtml(s,chosen);
  body.dataset.variant='Podgląd '+sdChoiceLetter(index);
  if(!body.textContent&&!body.querySelector('img'))body.dataset.variant+=' · Usunięcie';
}
function sdDecisionPanel(idea,d,state){
  const args=sdArgs(idea.id,d.did),s=d.sections.find(s=>s.id===state.section);
  const action=(key,value='')=>`sdDecision(${args},${sdArgs(key,value,s?.id||'')})`;
  let footer='',detail='';
  if(s){
    const {vote,variants,index,chosen,groups}=sdDecisionData(idea,d,s,state);
    const counts=vote&&ideaDecisionCounts(idea,vote);
    const electorate=sdProposalCount(idea,d,{});
    const can=vote?canCurrentUserVote(idea,vote):sdCanStructure(idea,d)&&electorate.eligible.includes(MY_NAME)&&s.state!=='pending';
    const supporters=g=>electorate.eligible.filter(name=>g.id?g.items.every(c=>c.supporters?.includes(name)):s.keepVotes?.includes(name));
    const mine=vote?counts.ballots[MY_NAME]:variants.find(g=>!g.stale&&supporters(g).includes(MY_NAME));
    const visible=!state.blind||!!mine;
    if(variants.length>1){
      detail=variants.map((g,i)=>{
        const tally=vote?(i?counts.yes:counts.no):supporters(g).length;
        return `<button class="sd-option" aria-pressed="${i===index}" onclick="${action('preview',g.id)}">
          <b>${sdChoiceLetter(i)}</b><span>${escHtml(g.by||'Propozycja')}${g.stale?' · Nieaktualna':''}</span>
          ${visible?`<small>${tally}</small>`:''}${i===index?sdIcon('eye'):''}</button>`;
      }).join('')+`<label><input type="checkbox" ${state.showDiff?'checked':''} onchange="${action('diff')}">Pokaż różnice</label>`;
      if(!vote&&visible&&can&&!chosen.stale){
        const left=electorate.needed-supporters(chosen).length;
        if(left>0)detail+=`<small>Do większości brakuje ${left} ${left===1?'głosu':'głosów'}.</small>`;
      }
      if(chosen.stale)detail+='<p>Tekst źródłowy uległ zmianie. Sprawdź propozycję w uwagach.</p>';
      const voted=vote?mine===(index?'yes':'no'):mine===chosen;
      footer=`<button class="sd-primary" ${!can||chosen.stale||voted?'disabled':''} onclick="${action('vote',chosen.id)}">${voted?'Twój głos · wariant ':'Głosuj na wariant '}${sdChoiceLetter(index)}</button>`;
      if(!vote&&index&&can&&sdOwner(d,s)===MY_NAME&&!chosen.stale)detail+=sdButton('Zaakceptuj jako autor',action('accept',chosen.id),'','check');
    }else if(vote){
      detail=`<p>${vote.sectionIds?.length>1?escHtml(vote.prop):'Czy zatwierdzasz tę sekcję?'}</p><div class="sd-sides">
        ${['yes','no'].map((key,i)=>`<button aria-pressed="${mine===key}" ${!can?'disabled':''} onclick="${action('stance',key)}">${sdIcon(i?'close':'check')}${i?'Przeciw':'Za'}${visible?' ('+counts[key]+')':''}</button>`).join('')}</div>`;
      if(visible)detail+=`<small>Frekwencja ${counts.total} z ${counts.eligible} · Kworum ${counts.required}</small>`;
    }else{
      detail=`<p>${sdStatus(s)[1]}</p>`;
      if(documentSectionEligible(idea,d,s)&&sdCanStructure(idea,d))detail+=sdButton('Zgłoś do głosowania',action('start'),'','voteBars');
    }
    const waiting=vote?groups.filter(g=>!g.items.some(c=>c.id===vote.documentCommentId)):[];
    if(waiting.length)detail+=`<small>Propozycje po głosowaniu · ${waiting.length}</small>`;
    if(sdCanWrite(idea,d))detail+=sdButton('Zaproponuj zmianę',action('suggest'),'sd-offer','pen');
  }
  return `<aside class="sd-drawer sd-decisions" aria-label="Decyzje w dokumencie">
    <header>Plan dokumentu ${sdButton('Zwiń plan',`sdChange(${args},'drawer','')`,'sd-icon','collapse')}</header>
    ${sdPlanTabs(args,true)}
    <div class="sd-decision-list">${d.sections.map((row,i)=>{
      const open=row===s&&!state.foldDecision,info=sdDecisionData(idea,d,row,state);
      return `<section><button class="sd-decision-row" aria-expanded="${open}" onclick="${action('section',row.id)}"><strong>${sdNumber(row,i)}</strong>
        ${!open&&info.variants.length>1?`<small>${info.variants.length} ${polishCountWord(info.variants.length,'wariant','warianty','wariantów')}</small>`:''}
        ${!info.pending&&row.state==='accepted'?sdIcon('check'):open?'⌃':'⌄'}</button>${open?`<div class="sd-choices">${detail}</div>`:''}</section>`;
    }).join('')||'<p>Brak sekcji.</p>'}</div>
    <footer><label><input type="checkbox" ${state.blind?'checked':''} onchange="${action('blind')}">Ukryj wyniki do oddania głosu</label>
    ${state.foldDecision?'':footer}<div class="sd-sides">${sdButton('← Poprzednia',action('move',-1))}${sdButton('Następna →',action('move',1))}</div></footer></aside>`;
}
function sdDecision(id,did,action,value,expectedSid){
  const state=sdView(id,did),{idea,d,section:s}=docSectionOf(id,did,state.section);
  if(!s||s.id!==expectedSid||state.drawer!=='decisions')return;
  const {vote,index,variants,chosen}=sdDecisionData(idea,d,s,state);
  let focus=false;
  if(action==='move'){
    const list=d.sections,from=list.indexOf(s);
    const next=list.map((_,i)=>list[(from+value*(i+1)+list.length)%list.length]).find(row=>row!==s&&sdDecisionData(idea,d,row,state).pending);
    if(!next)return toast('Nie ma innych nierozstrzygniętych decyzji.','ok');
    value=next.id;action='section';
  }
  if(action==='section'){
    state.foldDecision=value===s.id&&!state.foldDecision;
    state.section=value;focus=!state.foldDecision;
    delete state.selection;
  }else if(action==='preview'){
    if(!variants.some(g=>g.id===value))return;
    (state.previews??=new Map()).set(s.id,value);focus=true;
    delete state.selection;
  }else if(action==='diff'){state.showDiff=!state.showDiff;focus=true;}
  else if(action==='blind')state.blind=!state.blind;
  else if(action==='suggest'){
    const text=sdPlain(s.html);
    if(!text)return;
    if(index||state.selection?.sid!==s.id)state.selection={sid:s.id,anchor:{quote:text,before:'',after:''}};
    sdCompose(id,did,s.id,'suggestion',true);
    const field=document.querySelector('textarea[name="replacement"]');
    if(field)field.value=state.selection.anchor.quote;
    return;
  }else if(action==='start'){
    d._selectedSections=[s.id];state.newBallot=true;
    return sdChange(id,did,'mode','votes');
  }else if(action==='stance'||action==='vote'||action==='accept'){
    if((action!=='stance'&&value!==chosen.id)||chosen.stale)return;
    if(action==='stance'&&(!vote||vote.documentProposal||!['yes','no'].includes(value)))return;
    if(action==='vote'&&variants.length<2)return;
    if(vote){
      state.ballotChoice={vote:vote.id,choice:action==='stance'?value:index?'yes':'no'};
      return sdCast(id,did,vote.id);
    }
    if(action==='stance'||variants.length<2)return;
    return sdVariantVote(idea,d,s,chosen,action==='accept');
  }else return;
  state.decisionFocus=focus;
  state.decisionScroll=sdRoot()?.querySelector('.sd-decision-list')?.scrollTop||0;
  sdReopen(id,did);
}
function sdMountDecisions(root,id,did,state){
  const panel=root.querySelector('.sd-decisions');
  if(!panel)return;
  const list=panel.querySelector('.sd-decision-list');
  list.scrollTop=state.decisionScroll||0;
  const current=list.querySelector('[aria-expanded=true]');
  if(current){
    const row=current.parentElement;
    if(row.offsetTop<list.scrollTop||row.offsetTop+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=row.offsetTop;
  }
  if(state.decisionFocus){
    state.decisionFocus=false;
    const card=sdReaders(root,state.section)?.parentElement;
    card?.scrollIntoView({block:'nearest'});
  }
  root.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!e.target.closest('.sd-decisions,.sd-page')||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    const options=[...panel.querySelectorAll('.sd-option')];if(!options.length)return;
    e.preventDefault();
    const i=options.findIndex(b=>b.getAttribute('aria-pressed')==='true');
    options[(i+(e.key==='ArrowRight'?1:-1)+options.length)%options.length].click();
  });
  (panel.querySelector('.sd-option[aria-pressed=true]')||current||panel.querySelector('button'))?.focus({preventScroll:true});
}
function sdViewRail(idea,d,state,names,visible){
  const args=sdArgs(idea.id,d.did),f=state.filters,sections=d.sections;
  const change=(key,value)=>`sdFilterChange(${args},${sdArgs(key,value)})`;
  const drawer=key=>`sdChange(${args},'drawer','${state.drawer===key?'':key}')`;
  const rail=[['Plan','list',drawer('plan'),['plan','decisions'].includes(state.drawer)],['Filtry','filter',drawer('filters'),state.drawer==='filters'||visible.length!==sections.length||f.hideAuthors||f.authors.length],
    ['Autorzy','people',`sdFilterChange(${args},'hideAuthors',${!f.hideAuthors})`,!f.hideAuthors],
    ['Uwagi','comment',`sdChange(${args},'panel','${state.panel==='comments'&&state.side?'notes':'comments'}')`,state.side&&state.panel==='comments'],
    ['Decyzje','vote',drawer('decisions'),state.drawer==='decisions'],
    ['Historia','clock',`sdChange(${args},'mode','history')`,false]];
  let html=`<nav class="sd-view-rail" aria-label="Widok dokumentu">${rail.map(([label,icon,action,on])=>sdButton(label,action,on?'sd-selected':'',icon)).join('')}</nav>`;
  if(state.drawer==='decisions')return html+sdDecisionPanel(idea,d,state);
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
function sdWritingArea(idea,d,sections,visible,state,args){
  if(!visible.length&&sections.length)return sdButton('Brak widocznych sekcji · Wyczyść filtry',`sdFilterChange(${args},'clear')`,'sd-add');
  const writable=state.drawer!=='decisions'&&sdCanWrite(idea,d)&&visible.length===sections.length;
  return visible.map((s,i)=>{
    const card=sdSection(idea,d,s,sections.indexOf(s),state);
    if(!writable||sdCanWork(idea,d,s)||sdCanWork(idea,d,visible[i+1]))return card;
    return card+`<section class="sd-flow ${visible[i+1]?'sd-gap':''}"><div class="sd-tail doc-section-editor" contenteditable="true" aria-label="Zacznij pisać własny tekst"><p><br></p></div></section>`;
  }).join('');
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
  sdPrepareSections(d,sections);
  const names=[...new Set([sdTitleOwner(d),...sections.flatMap(s=>[sdOwner(d,s),...sdRuns(s,d).map(r=>r.by)])].filter(Boolean))];
  const authors=edit?!f.hideAuthors&&names.some(name=>!f.authors.includes(name)):state.outline;
  const visible=edit&&state.drawer!=='decisions'?sections.filter(s=>sdVisible(s,f)):sections;
  if(edit&&!visible.some(s=>s.id===state.section))state.section=visible[0]?.id||'';
  const current=sections.find(section=>section.id===state.section);
  const content=state.mode==='votes'?sdVoteBody(idea,d,current):state.mode==='history'?sdHistory(idea,d,current):state.mode==='preview'?
    `<article class="sd-preview"><h1>${escHtml(d.title)}</h1>${(sdOfficial(d,state)?.sections||sections).map(section=>sanitizeRichHtml(section.html)).join('')}</article>`:
    `<div class="doc-section-list">${sdWritingArea(idea,d,sections,visible,state,args)}</div>`;
  requestAnimationFrame(()=>sdMount(idea.id,d.did));
  return `<div class="doc-workspace doc-fullscreen sd-workspace${edit&&state.focusWriting?' sd-writing-only':''}" data-mode="${state.mode}" data-doc-id="${escAttr(d.did)}" data-idea-id="${idea.id}" style="--sd-left:${authors&&state.mode!=='preview'?state.left:0}px;--sd-right:${state.side&&state.mode!=='preview'?state.right:0}px">
    <header class="sd-head">
      <button class="sr-back" title="Wróć" aria-label="Wróć" onclick="closeDoc(${idea.id})">${sdIcon('back')}</button>
      ${edit?[-1,1].map(step=>`<button class="sr-undo" title="${step<0?'Cofnij':'Ponów'}" aria-label="${step<0?'Cofnij':'Ponów'}" onmousedown="event.preventDefault()" onclick="sdUndoStep(${args},${step})">${wordIcon(step<0?'undo':'redo')}</button>`).join(''):''}
      ${sdIcon('file')}<h1>${escHtml(d.title)}</h1><span class="sd-saved" role="status">${sdIcon('check')} Zapisano</span>
      <button class="sd-team" aria-label="Zespół dokumentu" onclick="sdTeam(${args})">${sdParticipants(d).slice(0,4).map(name=>`<span class="sd-avatar" title="${escAttr(name)}">${memberAvatarContent(name)}</span>`).join('')||'Współtwórcy'}</button>
      ${sdMenu('Opcje dokumentu',(d.adopted?'Przyjęty':d.voting?'W głosowaniu':d.adoptionRejected?'Do poprawy':'Robocza')+' ⌄',sdButton(state.mode==='preview'?'Edycja':'Podgląd',`sdChange(${args},'mode','${state.mode==='preview'?'edit':'preview'}')`)+sdButton('Zmień nazwę',`openDocRename(${args})`)+sdButton('Pobierz dokument',`sdExport(${args})`)+sdButton('Duplikuj dokument',`duplicateSharedDoc(${args})`)+sdButton('Historia wersji',`sdChange(${args},'mode','history')`)+(d.officialVersions?.length?sdButton('Powiąż oficjalną wersję z zadaniem',`sdLinkOfficial(${args})`):'')+(d.adopted?sdButton('Rozpocznij kolejną wersję',`sdNextVersion(${args})`):sdButton('Zgłoś do przyjęcia',`sdAdopt(${args})`))+sdButton((state.mode==='edit'?state.drawer==='plan':state.outline)?'Zwiń spis treści':'Pokaż spis treści',`sdChange(${args},'outline',${!state.outline})`)+sdButton(state.side?'Zwiń prawy panel':'Pokaż prawy panel',`sdChange(${args},'side',${!state.side})`))}
      ${sdMenu('Udostępnij',sdIcon('share')+' Udostępnij',sdButton('Kopiuj link do widoku','sdCopyLink()')+sdButton('Zespół dokumentu',`sdTeam(${args})`)+sdButton('Pobierz kopię',`sdExport(${args})`))}
    </header>${sdRibbon(idea,d,state)}
    <div class="sd-layout">${edit?sdViewRail(idea,d,state,names,visible):''}${authors&&state.mode!=='preview'?sdOutline(idea,d,state):''}
      <main class="doc-fullscreen-page sd-page" onscroll="sdTrackReading(this)"><div class="sd-sheet" style="--sd-zoom:${state.zoom/100}">
      ${state.mode==='edit'?`<header class="sd-paper-heading"><h1>${escHtml(d.title)}</h1><small>${escHtml(idea.title||d.by)} · Wersja ${escHtml(String(d.version||d.versions?.length||1))}</small></header>`:''}${content}</div></main>
      ${state.side&&state.mode!=='preview'?`<aside class="sd-context">${sdContext(idea,d,state)}</aside>`:''}
      ${authors&&state.mode!=='preview'?'<div class="sd-separator sd-separator-left" onpointerdown="sdResize(event,\'left\')" aria-hidden="true"></div>':''}${state.side&&state.mode!=='preview'?'<div class="sd-separator sd-separator-right" onpointerdown="sdResize(event,\'right\')" aria-hidden="true"></div>':''}
    </div><footer class="sd-foot"><span>${current?'Sekcja '+(sections.indexOf(current)+1)+' z '+sections.length:'Brak sekcji'}${visible.length!==sections.length?' · Widoczne '+visible.length+' z '+sections.length:''}</span>
    ${edit||state.mode==='preview'?`<b class="sd-page-number"></b>`:''}
    ${edit?`<select class="sd-margin-mode" aria-label="Margines współpracy" onchange="sdSetMargin(this,this.value)"><option value="line">Zwinięty</option><option value="compact" selected>Kompaktowy</option><option value="full">Rozwinięty</option></select>
    <button type="button" class="sd-margin-switch" title="Ctrl / ⌘ + Shift + F" aria-keyshortcuts="Control+Shift+F Meta+Shift+F" aria-pressed="${!!state.focusWriting}" onmousedown="event.preventDefault()" onclick="sdToggleMargins(this)">${sdIcon('eye')}${state.focusWriting?'Wyjdź ze skupienia':'Tryb skupienia'}</button>`:''}
    ${edit||state.mode==='preview'?`<select aria-label="Dopasowanie kartki" onchange="if(this.value)sdZoom(this,this.value);this.value=''"><option value="">Powiększenie</option><option value="page">Cała strona</option><option value="width">Dopasuj do szerokości</option><option value="100">100%</option></select>`:''}
    <button aria-label="Pomniejsz" onclick="sdZoom(this,+this.nextElementSibling.value-10)">−</button>
    <input type="range" min="10" max="400" step="1" value="${state.zoom}" aria-label="Powiększenie dokumentu" oninput="sdZoom(this,this.value)">
    <button aria-label="Powiększ" onclick="sdZoom(this,+this.previousElementSibling.value+10)">+</button><output>${state.zoom}%</output></footer></div>`;
}
async function sdCopyLink(url=location.href){
  try{await navigator.clipboard.writeText(url);toast('Skopiowano link.','ok');}
  catch{prompt('Skopiuj link',url);}
}
function sdReview(id,did,sid){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section))return;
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
      const index=state.drawer==='filters'?1:0;
      sdChange(id,did,'drawer','');
      requestAnimationFrame(()=>sdRoot()?.querySelectorAll('.sd-view-rail button')[index]?.focus());
    }
  });
  if(state.mode==='edit'){
    const visitKey='sd-visit:'+JSON.stringify([MY_NAME,id,did]);
    try{
      state.lastVisit??=Number(localStorage.getItem(visitKey));
      localStorage.setItem(visitKey,String(Date.now()));
    }catch{state.lastVisit=0;}
    const fragment=new URL(location.href).searchParams.get('fragment');
    if(fragment&&fragment!==state.linkTarget&&sdReaders(root,fragment)){
      state.linkTarget=fragment;requestAnimationFrame(()=>sdFocus(id,did,fragment));
    }
    sdSyncRibbon();
  }
  sdMountZoom(root,page,state);
  page.scrollTop=state.scroll;
  if(state.mode==='edit'&&state.side&&state.panel!=='notes')page.scrollLeft=page.scrollWidth-page.clientWidth;
  sdMountMargins(root,id,did);
  if(root.dataset.dragReady)return;
  root.dataset.dragReady='1';
  if(state.mode==='edit')sdMountWriting(root,id,did);
  sdMountDecisions(root,id,did,state);
  root.addEventListener('click',e=>{
    root.querySelectorAll('.sd-menu[open]').forEach(menu=>{
      if(!menu.contains(e.target)||e.target.closest('button'))menu.open=false;
    });
    const card=e.target.closest('[data-doc-section-id]');
    if(card&&state.drawer!=='decisions'&&state.mode==='edit'&&state.section!==card.dataset.docSectionId&&!e.target.closest('button,a,input,textarea,select'))sdFocus(id,did,card.dataset.docSectionId,false);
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
    if(!section||!sdCanWork(idea,d,section)||!sdCanStructure(idea,d)||sdHasReaction(idea,d,section.id))return;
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
function sdNewText(){
  return {id:crypto.randomUUID(),author:MY_NAME,by:MY_NAME,createdAt:new Date().toISOString(),lastSaved:new Date().toISOString(),open:true,state:'draft',title:'Tekst bez nagłówka',html:'<p><br></p>',penHolders:[],comments:[]};
}
function sdRememberStep(id,did,step){
  const state=sdView(id,did);
  (state.undoSteps??=[]).push(step);
  if(state.undoSteps.length>120)state.undoSteps.shift();
  state.redoSteps=[];
}
function sdCaretOffset(body){
  const sel=getSelection();
  if(!sel.rangeCount||!body.contains(sel.focusNode))return body.textContent.length;
  const range=document.createRange();range.selectNodeContents(body);range.setEnd(sel.focusNode,sel.focusOffset);
  return range.toString().length;
}
function sdPlaceCaret(body,offset){
  if(!body)return;
  body.focus({preventScroll:true});
  const pos=Math.min(offset??body.textContent.length,body.textContent.length);
  const range=sdTextRange(body,Math.max(0,pos-1),Math.max(1,pos));
  if(range){
    range.collapse(!pos);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
  }else placeDocCaretAtEnd(body);
  if(body.matches('.doc-section-editor'))rememberDocumentEditor(body);
}
function sdLayoutChange(id,did,d,at,count,before){
  const after=d.sections.slice(at,at+count);
  sdRememberStep(id,did,{at,before:structuredClone(before),after:structuredClone(after),
    left:d.sections[at-1]?.id,right:d.sections[at+count]?.id});
}
function sdRedrawAt(id,did,sid,offset){
  const state=sdView(id,did);
  state.section=sid;state.scroll=sdRoot()?.querySelector('.sd-page')?.scrollTop||0;
  documentActiveEditor=null;documentEditorRange=null;
  queuePersistence();openIdea(id,true);
  requestAnimationFrame(()=>{
    const root=sdRoot();if(root?.dataset.docId===did)sdPlaceCaret(sdReaders(root,sid),offset);
  });
}
function sdRemoveEmpty(id,did,editor){
  if(!editor||editor.textContent.trim()||editor.querySelector('img,table,figure,video,hr')||editor.children.length>1)return false;
  const sid=editor.parentElement.dataset.docSectionId;
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||d.sections.length<2||section.comments?.length)return false;
  saveDocHtml(id);
  const i=d.sections.indexOf(section),left=d.sections[i-1],right=d.sections[i+1];
  const join=left&&right?.continuedFrom===left.id&&left.author===right.author&&left.state===right.state;
  const at=join?i-1:i,before=structuredClone(d.sections.slice(at,at+(join?3:1)));
  const offset=left?sdReaders(sdRoot(),left.id)?.textContent.length:0;
  d.sections.splice(i,1);
  if(join){
    left.credits=[...sdRuns(left,d),...sdSlice(sdRuns(right,d),0,Infinity,sdPlain(left.html).length)];
    left.html+=right.html;
    (left.comments??=[]).push(...(right.comments||[]));
    d.sections.splice(i,1);
  }
  sdLayoutChange(id,did,d,at,join?1:0,before);
  syncDocHtmlFromSections(d);sdRedrawAt(id,did,(left||right).id,offset);
  return true;
}
function sdUndoStep(id,did,direction){
  const state=sdView(id,did),root=sdRoot(),back=direction<0;
  if(state.drawer==='decisions')return;
  const stack=back?state.undoSteps:state.redoSteps,step=stack?.at(-1);
  const {idea,d}=docSectionOf(id,did,'');
  if(!root||root.dataset.docId!==did||!sdCanWrite(idea,d))return;
  if(!step)return;
  const from=back?step.after:step.before,to=back?step.before:step.after;
  const advance=()=>{stack.pop();(state[back?'redoSteps':'undoSteps']??=[]).push(step);};
  if(step.at!==undefined){
    saveDocHtml(id);
    const at=step.at;
    if(d.sections[at-1]?.id!==step.left||d.sections[at+from.length]?.id!==step.right||
      from.some((s,i)=>{const actual=d.sections[at+i];return actual?.id!==s.id||actual.state!==s.state||
        actual.html!==s.html||JSON.stringify(actual.comments||[])!==JSON.stringify(s.comments||[]);})){
      return toast('Fragment się zmienił. Nie można bezpiecznie cofnąć tej operacji.','warn');
    }
    advance();d.sections.splice(at,from.length,...structuredClone(to));syncDocHtmlFromSections(d);
    const focus=to.find(s=>s.author===MY_NAME)||to[0]||d.sections[at-1]||d.sections[at];
    return sdRedrawAt(id,did,focus.id);
  }
  const body=sdReaders(root,step.sid),section=d.sections.find(s=>s.id===step.sid);
  if(!body||!section)return;
  if(!step.suggestion&&sanitizeRichHtml(body.innerHTML)!==from.html&&
    (body.textContent||sdPlain(from.html)))return toast('Treść fragmentu zmieniła się od ostatniej edycji.','warn');
  if(step.suggestion){
    if(section.html!==step.base)return;
    const comments=section.comments??=[];
    if(to.proposal){
      const base=sdPlain(section.html),result=sdComparableText(sdPlain(to.html));
      if(sdDuplicate(comments,base,result,from.proposal?.id))return toast('Taka poprawka już czeka na rozpatrzenie.','warn');
    }
    delete body._duplicate;
    if(from.proposal){
      const index=comments.findIndex(c=>c.id===from.proposal.id);
      if(index<0||comments[index].resolved||comments[index].replies?.length)return;
      comments.splice(index,1);
    }
    body._proposal=structuredClone(to.proposal);
    if(body._proposal)comments.push(body._proposal);
    state.comment=body._proposal?.id;
    queuePersistence();
  }else if(!sdCanWork(idea,d,section))return;
  advance();
  body.innerHTML=sanitizeRichHtml(to.html);
  sdPlaceCaret(body,to.offset);
  if(step.suggestion)root._refreshNotes?.();
  else{
    delete section._editHistory;delete section._editHistoryIndex;
    if(to.credits)body._restoreCredits=to.credits;
    sdFlush(id,did,step.sid);
    delete body._restoreCredits;delete body._liveCredits;
  }
  sdDecorate(root,idea,d);
}
function sdInsertBetween(id,did,body,section,range){
  const {idea,d}=docSectionOf(id,did,section.id);
  if(!sdCanWrite(idea,d)||!range.collapsed||!body.contains(range.startContainer))return false;
  let block=range.startContainer;
  while(block!==body&&block.parentNode!==body)block=block.parentNode;
  let index=range.startOffset;
  if(block!==body){
    const part=range.cloneRange();part.selectNodeContents(block);part.setEnd(range.startContainer,range.startOffset);
    if(part.toString()&&part.toString()!==block.textContent)return false;
    index=[...body.childNodes].indexOf(block)+(part.toString()?1:0);
  }
  const left=body.cloneNode(false),right=body.cloneNode(false);
  [...body.childNodes].forEach((node,i)=>(i<index?left:right).append(node.cloneNode(true)));
  const mine=sdNewText(),at=d.sections.indexOf(section);
  if(at<0)return false;
  const inside=left.textContent.trim()&&right.textContent.trim();
  if(inside&&(section.state==='pending'||sdCurrentVote(idea,d,section.id)?.open)){
    toast('Poczekaj na zakończenie głosowania lub dopisz akapit za sekcją.','warn');return true;
  }
  saveDocHtml(id);
  const old=inside?[structuredClone(section)]:[];
  if(inside){
    sdVersion(section,'Przed wstawieniem akapitu');
    const rest={...sdNewText(),createdAt:sdFragmentDate(section,d),author:sdOwner(d,section),by:section.by,state:section.state,lastSaved:section.lastSaved,
      title:right.textContent.trim().slice(0,55),html:sanitizeRichHtml(right.innerHTML),origins:section.origins,continuedFrom:section.id};
    section.comments=(section.comments||[]).filter(comment=>{
      const hit=sdLocate(body.textContent,comment.anchor);
      if(!hit||hit.start<left.textContent.length)return true;
      rest.comments.push(comment);return false;
    });
    rest.credits=sdSlice(sdRuns(section,d),left.textContent.length,Infinity);
    section.credits=sdSlice(sdRuns(section,d),0,left.textContent.length);
    section.html=sanitizeRichHtml(left.innerHTML);
    d.sections.splice(at+1,0,mine,rest);
  }else d.sections.splice(at+(left.textContent.trim()?1:0),0,mine);
  mine.lastSaved=new Date().toISOString();
  sdLayoutChange(id,did,d,inside?at:d.sections.indexOf(mine),inside?3:1,old);
  syncDocHtmlFromSections(d);queuePersistence();
  sdView(id,did).section=mine.id;sdReopen(id,did);
  requestAnimationFrame(()=>{
    const next=sdReaders(sdRoot(),mine.id);
    if(next){next.focus();placeDocCaretAtEnd(next);}
  });
  return true;
}
function sdLiveCursors(root,sheet,id,did){
  if(!window.BroadcastChannel)return;
  const channel=new BroadcastChannel('collabohub-writing:'+JSON.stringify([id,did]));
  const peers=new Map(),session=crypto.randomUUID();
  function draw(peer){
    const body=sdReaders(root,peer.sid),mark=peer.mark;
    mark.hidden=true;
    if(!body||!body.textContent.length)return;
    const pos=Math.min(peer.offset,body.textContent.length);
    const range=sdTextRange(body,Math.max(0,pos-1),Math.max(1,pos));
    const rect=range?.getBoundingClientRect(),page=sheet.parentElement.getBoundingClientRect();
    if(!rect?.height||rect.top<page.top||rect.bottom>page.bottom)return;
    const x=pos?rect.right:rect.left;
    if(x<page.left||x>page.right)return;
    mark.style.left=x+'px';mark.style.top=rect.top+'px';mark.style.height=rect.height+'px';mark.hidden=false;
  }
  channel.onmessage=({data})=>{
    if(!root.isConnected||!data||typeof data.name!=='string'||!Number.isInteger(data.offset)||data.offset<0)return;
    let peer=peers.get(data.session);
    if(!peer){
      const mark=document.createElement('span');mark.className='sd-live-caret';
      root.append(mark);peer={mark};peers.set(data.session,peer);
    }
    Object.assign(peer,{sid:data.sid,offset:data.offset,until:Date.now()+4500});
    peer.mark.dataset.label=data.name+' · Teraz pisze';draw(peer);
  };
  sheet.addEventListener('input',e=>{
    const body=e.target.closest('.doc-section-editor,.sd-suggest-editor'),sel=getSelection();
    if(!body||!sel.rangeCount||!body.contains(sel.focusNode))return;
    const range=document.createRange();range.selectNodeContents(body);range.setEnd(sel.focusNode,sel.focusOffset);
    channel.postMessage({session,sid:body.parentElement.dataset.docSectionId,name:MY_NAME,offset:range.toString().length});
  });
  for(const type of ['scroll','sd-zoom'])sheet.closest('.sd-page').addEventListener(type,()=>peers.forEach(draw));
  const timer=setInterval(()=>{
    if(!root.isConnected){clearInterval(timer);channel.close();return;}
    peers.forEach((peer,key)=>{
      if(peer.until<Date.now()){peer.mark.remove();peers.delete(key);}
      else draw(peer);
    });
  },500);
}
// Compare the resulting text, not the editor's choice of anchor for an insertion.
function sdComparableText(text){
  return text.replace(/\u00a0/g,' ').normalize('NFC');
}
function sdSuggestionResult(base,c){
  const hit=sdLocate(base,c.anchor);
  if(!hit)return null;
  const start=c.operation==='insert'?hit.end:hit.start;
  return sdComparableText(base.slice(0,start)+(c.replacement||'')+base.slice(hit.end));
}
function sdDuplicate(comments,base,result,except){
  return comments.find(c=>c.kind==='suggestion'&&!c.resolved&&c.id!==except&&
    sdSuggestionResult(base,c)===result);
}
function sdCanSuggest(section,c){
  const base=sdPlain(section.html),result=sdSuggestionResult(base,c);
  if(result===null)return true;
  if(result===sdComparableText(base)){
    toast('Tekst jest już taki sam.','warn');return false;
  }
  if(sdDuplicate(section.comments||[],base,result,c.id)){
    toast('Taka poprawka już czeka na rozpatrzenie.','warn');return false;
  }
  return true;
}
function sdCollaboration(root,sheet,id,did){
  const {idea,d}=docSectionOf(id,did,''),state=sdView(id,did);
  const sectionFor=node=>d.sections.find(s=>s.id===node.closest('[data-doc-section-id]')?.dataset.docSectionId);
  const refreshNotes=()=>{
    const lane=root.querySelector('.sd-notes .sd-lane');
    if(!lane)return;
    for(const node of lane.children)root._sdObserver?.unobserve(node);
    const template=document.createElement('template');template.innerHTML=sdNotes(idea,d,state);
    lane.replaceChildren(...template.content.querySelector('.sd-lane').childNodes);
    for(const node of lane.children)root._sdObserver?.observe(node);
    sdDecorate(root,idea,d);
  };
  root._refreshNotes=refreshNotes;
  // Continue an unvoted inline draft across focus changes, without editing the source.
  sheet.addEventListener('focusin',e=>{
    const body=e.target.closest('.sd-suggest-editor');
    if(!body||body._proposal)return;
    const s=sectionFor(body);if(!s)return;
    const group=sdAmendments(s).find(g=>!g.stale&&g.by===MY_NAME&&g.items.length===1&&
      g.items[0].inlineDraft&&!g.items[0].supporters?.length&&!g.items[0].replies?.length);
    if(!group)return;
    const html=sdPatchedHtml(s,group);
    if(sdPlain(html)!==sdSuggestionResult(sdPlain(s.html),group.items[0]))return;
    body._proposal=group.items[0];body.innerHTML=html||'<p><br></p>';
  });
  sheet.addEventListener('beforeinput',e=>{
    const body=e.target.closest('.sd-suggest-editor');if(!body)return;
    const section=sectionFor(body),sel=getSelection();
    if(!section||!sdCanWrite(idea,d)||/^(format|history)/.test(e.inputType)){e.preventDefault();return;}
    if(e.inputType==='insertParagraph'&&!body._proposal&&sel.rangeCount&&sdInsertBetween(id,did,body,section,sel.getRangeAt(0))){
      e.preventDefault();return;
    }
  });
  sheet.addEventListener('input',e=>{
    const body=e.target.closest('.sd-suggest-editor');if(!body)return;
    const section=sectionFor(body);if(!section||!sdCanWrite(idea,d))return;
    const original=document.createElement('template');original.innerHTML=sanitizeRichHtml(section.html);
    const before=original.content.textContent,after=body.textContent;
    if(!before)return;
    const comments=section.comments||=[];
    const result=sdComparableText(after),unchanged=result===sdComparableText(before);
    const duplicate=!unchanged&&sdDuplicate(comments,before,result,body._proposal?.id);
    if(unchanged||duplicate){
      const current=body._proposal;
      if(current){
        section.comments=comments.filter(c=>c.id!==current.id);
        delete body._proposal;
        queuePersistence();
      }
      state.comment=duplicate?.id;
      body._duplicate=duplicate?.id;
      if(unchanged)delete body._origin;
      refreshNotes();
      return;
    }
    delete body._duplicate;
    let {start,end}=sdDiffBounds(before,after);
    // Anchor insertions to adjacent original text so repeated phrases can be located.
    if(start+end===before.length){if(start)start--;else if(end)end--;}
    const stop=before.length-end,quote=before.slice(start,stop),replacement=after.slice(start,after.length-end);
    if(!body._proposal){
      delete section.keepVotes;
      body._proposal={inlineDraft:true,id:crypto.randomUUID(),kind:'suggestion',by:MY_NAME,at:new Date().toISOString(),replies:[]};
      comments.push(body._proposal);

    }
    if(body._proposal.replacement!==replacement||body._proposal.anchor?.quote!==quote)delete body._proposal.supporters;
    Object.assign(body._proposal,{operation:replacement?'replace':'delete',replacement,
      text:section.state==='accepted'?'Propozycja nowej wersji':replacement?'Propozycja zmiany':'Propozycja usunięcia',
      anchor:{quote,before:before.slice(Math.max(0,start-28),start),after:before.slice(stop,stop+28)}});
    if(body._origin)body._proposal.origin=body._origin;
    state.comment=body._proposal.id;queuePersistence();refreshNotes();
  });
  sheet.addEventListener('focusout',e=>{
    const body=e.target.closest('.sd-suggest-editor');if(!body)return;
    const section=sectionFor(body);if(!section)return;
    if(body._duplicate)toast('Taka poprawka już czeka na rozpatrzenie.','warn');
    delete body._duplicate;
    body.innerHTML=sanitizeRichHtml(section.html);delete body._proposal;
    requestAnimationFrame(()=>{if(root.isConnected)sdDecorate(root,idea,d);});
  });
  sheet.addEventListener('copy',e=>{
    const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed||!e.clipboardData)return;
    const range=sel.getRangeAt(0),source=sectionFor(range.startContainer.parentElement);
    if(!source||!sdReaders(root,source.id)?.contains(range.endContainer))return;
    const box=document.createElement('div');box.append(range.cloneContents());
    e.preventDefault();e.clipboardData.setData('text/plain',sel.toString());
    e.clipboardData.setData('text/html',sanitizeRichHtml(box.innerHTML));
    e.clipboardData.setData('application/x-collabohub-source',JSON.stringify({id,did,sid:source.id,author:sdOwner(d,source),title:d.title}));
  });
  sheet.addEventListener('paste',e=>{
    const editor=e.target.closest('.doc-section-editor,.sd-suggest-editor');if(!editor)return;
    const data=e.clipboardData?.getData('application/x-collabohub-source');if(!data)return;
    let origin;try{origin=JSON.parse(data);}catch{return;}
    if(typeof origin?.author!=='string'||typeof origin.title!=='string')return;
    const section=sectionFor(editor);
    if(section&&!sdCanWork(idea,d,section)&&!editor.matches('.sd-suggest-editor'))return;
    editor._origin=origin;
    setTimeout(()=>{delete editor._origin;},0);
  });
  const reveal=e=>{
    const avatar=e.target.closest('.sd-credit');if(!avatar)return;
    const rect=avatar.getBoundingClientRect(),info=avatar.nextElementSibling;
    if(!info.matches(':popover-open'))info.showPopover();
    info.style.left=Math.max(6,Math.min(innerWidth-info.offsetWidth-6,rect.left+(rect.width-info.offsetWidth)/2))+'px';
    info.style.top=(rect.bottom+info.offsetHeight>innerHeight-30?rect.top-info.offsetHeight:rect.bottom)+'px';
  };
  const conceal=e=>{
    const avatar=e.target.closest('.sd-credit');
    if(avatar&&!avatar.contains(e.relatedTarget))avatar.nextElementSibling.hidePopover();
  };
  root.addEventListener('mouseout',conceal);
  root.addEventListener('focusout',conceal);
  root.addEventListener('mouseover',reveal);
  root.addEventListener('focusin',reveal);
  sdBindAuthorActions(root,id,did);
}
function sdBindAuthorActions(root,id,did){
  const selector='.sd-credit',sheet=root.querySelector('.sd-sheet');
  let active,menu,frame,filtering=false,approved;
  function clearApproval(){
    CSS.highlights?.delete('sd-accepted');
    approved?.classList.remove('sd-accepted-text');
    approved=null;
    root.querySelector('.sd-approved button[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
  }
  clearApproval();
  sheet.addEventListener('beforeinput',clearApproval);
  root._updateCredits=()=>{
    const selection=getSelection(),now=!selection.isCollapsed&&sheet.contains(selection.anchorNode);
    if(!now&&!filtering)return;
    filtering=now;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if(root.isConnected){
        const {idea,d}=docSectionOf(id,did,'');
        sdDecorate(root,idea,d);
      }
    });
  };
  root._paintCredit=()=>{
    CSS.highlights?.delete('sd-contribution');
    if(!active?.isConnected){active=null;return;}
    const node=active.closest('.sd-writer'),name=active.dataset.author;
    const ranges=node._parts.flatMap(({body,contributions})=>contributions.filter(r=>r.by===name).map(r=>{
      const text=body.textContent.slice(r.start,r.end);
      if(!text.trim())return null;
      return sdTextRange(body,r.start+text.length-text.trimStart().length,r.start+text.trimEnd().length);
    }).filter(Boolean));
    sheet.style.setProperty('--author-hue',sdHue(name));
    if(CSS.highlights&&window.Highlight)CSS.highlights.set('sd-contribution',new Highlight(...ranges));
    else if(ranges.length&&getSelection().isCollapsed)getSelection().addRange(ranges[0]);
  };
  root._paintCredit();
  root.addEventListener('mousedown',e=>{
    if(e.target.closest('.sd-credit,.sd-more'))e.preventDefault();
  });
  root.addEventListener('click',event=>{
    const more=event.target.closest('.sd-more');
    if(more){
      const popup=more.nextElementSibling,rect=more.getBoundingClientRect();
      popup.togglePopover();
      popup.style.left=Math.min(rect.right+5,innerWidth-popup.offsetWidth-6)+'px';
      popup.style.top=Math.max(6,Math.min(rect.top,innerHeight-popup.offsetHeight-6))+'px';
      return;
    }
    const check=event.target.closest('.sd-approved .sd-state-link');
    if(check){
      const sid=check.closest('[data-note-section]').dataset.noteSection;
      const body=sdReaders(root,sid),wasActive=approved===body;
      clearApproval();
      if(!body||wasActive)return;
      active?.setAttribute('aria-pressed','false');
      active=null;
      root._paintCredit();
      approved=body;
      check.setAttribute('aria-pressed','true');
      if(CSS.highlights&&window.Highlight){
        const range=document.createRange();
        range.selectNodeContents(body);
        CSS.highlights.set('sd-accepted',new Highlight(range));
      }else body.classList.add('sd-accepted-text');
      return;
    }
    const avatar=event.target.closest(selector);
    if(!avatar)return;
    clearApproval();
    active?.setAttribute('aria-pressed','false');
    active=active===avatar?null:avatar;
    active?.setAttribute('aria-pressed','true');
    root._paintCredit();
    avatar.closest('.sd-contributors')?.hidePopover();
  });
  root.addEventListener('contextmenu',event=>{
    const avatar=event.target.closest(selector);
    if(!avatar)return;
    event.preventDefault();
    event.stopPropagation();
    menu?.remove();
    const sections=[...new Set(avatar.closest('.sd-writer')._parts.map(part=>part.sid))],name=avatar.dataset.author;
    const person=members.find(m=>m.name===name);
    const popup=document.createElement('div');
    menu=popup;
    popup.className='sd-author-menu';
    popup.popover='auto';
    const action=(label,run)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.onclick=()=>{popup.remove();run();};
      popup.append(button);
    };
    const fragments=sections.filter(sid=>sid!=='@title');
    for(const sid of sections){
      const label=sid==='@title'?'Historia tytułu':fragments.length===1?'Historia fragmentu':
        'Historia · '+(docSectionOf(id,did,sid).section?.title||'Fragment').slice(0,42);
      action(label,()=>sdAuthorHistory(id,did,sid));
    }
    if(person){
      action('Profil autora',()=>{sdBeforeProfile(id,false);openMember(person.id);});
      if(name!==MY_NAME&&!chatPersonBlocked(name))action('Napisz wiadomość',()=>openDiscoverChat('person:'+person.id));
    }
    root.append(popup);
    popup.addEventListener('toggle',e=>{if(e.newState==='closed')popup.remove();});
    popup.showPopover();
    const rect=avatar.getBoundingClientRect();
    popup.style.left=Math.max(6,Math.min(event.clientX||rect.right,innerWidth-popup.offsetWidth-6))+'px';
    popup.style.top=Math.max(6,Math.min(event.clientY||rect.bottom,innerHeight-popup.offsetHeight-6))+'px';
    popup.firstElementChild.focus({preventScroll:true});
  });
}
function sdMountWriting(root,id,did){
  const sheet=root.querySelector('.sd-sheet');
  sdCollaboration(root,sheet,id,did);
  const snapshot=body=>({html:sanitizeRichHtml(body.innerHTML),offset:sdCaretOffset(body),proposal:structuredClone(body._proposal)});
  root.addEventListener('keydown',e=>{
    if(e.isComposing||e.target.closest('input,textarea,[contenteditable=true]:not(.doc-section-editor,.sd-suggest-editor)'))return;
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&(key==='z'||key==='y')){
      e.preventDefault();e.stopPropagation();sdUndoStep(id,did,key==='y'||e.shiftKey?1:-1);
    }else if(key==='backspace'&&getSelection().isCollapsed&&sdRemoveEmpty(id,did,e.target.closest('.doc-section-editor:not(.sd-tail)'))){
      e.preventDefault();e.stopPropagation();
    }
  },true);
  sheet.addEventListener('beforeinput',e=>{
    const body=e.target.closest('.doc-section-editor,.sd-suggest-editor');if(!body)return;
    if(['historyUndo','historyRedo'].includes(e.inputType)){
      e.preventDefault();e.stopImmediatePropagation();sdUndoStep(id,did,e.inputType==='historyUndo'?-1:1);return;
    }
    if(e.inputType==='deleteContentBackward'&&getSelection().isCollapsed&&body.matches('.doc-section-editor:not(.sd-tail)')&&sdRemoveEmpty(id,did,body)){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    body._beforeStep=snapshot(body);
    body._newTail=body.classList.contains('sd-tail');
  },true);
  function activate(editor){
    if(editor.classList.contains('sd-tail')){
      const {idea,d}=docSectionOf(id,did,'');
      if(!sdCanWrite(idea,d))return;
      const s=sdNewText();
      const shell=editor.parentElement;
      const previous=shell.previousElementSibling?.dataset.docSectionId;
      const index=d.sections.findIndex(item=>item.id===previous);
      d.sections.splice(index<0?d.sections.length:index+1,0,s);
      shell.classList.remove('sd-gap');
      shell.classList.add('doc-section-card');
      shell.dataset.docSectionId=s.id;
      editor.classList.remove('sd-tail');
      root._sdObserver?.observe(shell);
      editor.focus({preventScroll:true});
    }
    const sid=editor.closest('[data-doc-section-id]')?.dataset.docSectionId;
    if(!sid)return;
    if(sdView(id,did).section!==sid)sdFocus(id,did,sid,false);
    rememberDocumentEditor(editor);
    return sid;
  }
  sheet.addEventListener('focusin',e=>{
    if(e.target.matches('.doc-section-editor:not(.sd-tail)'))activate(e.target);
  });
  sheet.addEventListener('beforeinput',e=>{
    const editor=e.target.closest('.doc-section-editor');
    if(!editor||editor.classList.contains('sd-tail'))return;
    const sid=editor.closest('[data-doc-section-id]').dataset.docSectionId;
    const {idea,d,section}=docSectionOf(id,did,sid);
    if(!sdCanWork(idea,d,section))e.preventDefault();
  });
  sheet.addEventListener('input',e=>{
    const editor=e.target.closest('.doc-section-editor');if(!editor)return;
    const sid=activate(editor);
    if(sid&&editor._origin){
      const {section}=docSectionOf(id,did,sid),origin=editor._origin;
      const origins=section.origins||=[];
      if(origin.sid!==sid&&!origins.some(o=>o.sid===origin.sid&&o.did===origin.did))origins.push(origin);
      delete editor._origin;
    }
    if(sid)trackDocSectionEdit(id,did,sid,editor);
  });
  sheet.addEventListener('input',e=>{
    const body=e.target.closest('.doc-section-editor,.sd-suggest-editor');
    if(!body?._beforeStep)return;
    const before=body._beforeStep,after=snapshot(body);
    delete body._beforeStep;
    const sid=body.parentElement.dataset.docSectionId,{d,section}=docSectionOf(id,did,sid);
    if(!section||before.html===after.html)return;
    if(body.matches('.sd-suggest-editor')&&!before.proposal&&!after.proposal&&sdComparableText(sdPlain(before.html))===sdComparableText(sdPlain(after.html)))return;
    if(!body.matches('.sd-suggest-editor')){
      const prior=sdView(id,did).undoSteps?.at(-1);
      before.credits=section.html===before.html?sdRuns(section,d):
        (prior?.sid===sid&&prior.after.html===before.html&&prior.after.credits)||sdCreditChange(section,before.html,MY_NAME);
      after.credits=before.credits.every(r=>r.by===MY_NAME)?
        [{start:0,end:body.textContent.length,by:MY_NAME,at:sdFragmentDate(section,d)}]:
        sdCreditChange({...section,html:before.html,credits:before.credits},after.html,MY_NAME);
      body._liveCredits={html:after.html,runs:after.credits};
    }
    if(body._newTail){
      sdFlush(id,did,sid);
      sdLayoutChange(id,did,d,d.sections.indexOf(section),1,[]);
    }else sdRememberStep(id,did,{sid,before,after,suggestion:body.matches('.sd-suggest-editor'),base:section.html});
  });
  sheet.addEventListener('keydown',e=>{
    const editor=e.target.closest('.doc-section-editor');
    if(!editor||editor.classList.contains('sd-tail'))return;
    const sid=editor.closest('[data-doc-section-id]').dataset.docSectionId;
    handleDocEditorKeys(e,id,did,sid);
    if((e.ctrlKey||e.metaKey)&&e.altKey&&e.code==='Digit1'){
      e.preventDefault();rememberDocumentEditor(editor);wordApplyStyle(1);
    }
  });
  for(const type of ['mouseup','keyup'])sheet.addEventListener(type,e=>{
    const editor=e.target.closest('.doc-section-editor:not(.sd-tail)');
    if(editor)rememberDocumentEditor(editor);
  });
  sheet.addEventListener('mousedown',e=>{
    if(e.target.closest('.doc-section-read')){documentActiveEditor=null;documentEditorRange=null;}
    if(e.target!==sheet&&e.target!==sheet.querySelector('.doc-section-list'))return;
    const last=sheet.querySelector('.sd-flow:last-child .doc-section-editor');
    if(last&&e.clientY>=last.getBoundingClientRect().bottom){e.preventDefault();placeDocCaretAtEnd(last);}
  });
  sdLiveCursors(root,sheet,id,did);
}
function sdHeading(ctx){
  const {ideaId:id,did,sid,editor,range}=ctx;
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section)||!editor.contains(range.commonAncestorContainer))return;
  if(range.startContainer.parentNode===editor&&range.startContainer.nodeType===3){
    const text=range.startContainer,from=range.startOffset,to=range.endOffset;
    if(text!==range.endContainer)return toast('Wybierz tekst w jednym akapicie.','warn');
    const p=document.createElement('p');text.replaceWith(p);p.append(text);
    range.setStart(text,from);range.setEnd(text,to);
  }
  const start=range.startContainer;
  const block=(start.nodeType===1?start:start.parentElement).closest('h1,h2,h3,h4,p,div,blockquote');
  if(!block||block===editor||block.parentNode!==editor||!block.contains(range.endContainer)){
    return toast('Wybierz tekst w jednym akapicie.','warn');
  }
  const heading=document.createElement('h2');
  const lead=range.cloneRange(),tail=range.cloneRange();
  lead.selectNodeContents(block);lead.setEnd(range.startContainer,range.startOffset);
  tail.selectNodeContents(block);tail.setStart(range.endContainer,range.endOffset);
  const items=[];
  if(range.collapsed||block.matches('h1,h2'))heading.innerHTML=block.innerHTML;
  else{
    if(lead.toString().trim()||lead.cloneContents().querySelector('img')){
      const p=block.cloneNode(false);p.append(lead.cloneContents());items.push(p);
    }
    heading.append(range.cloneContents());
  }
  items.push(heading);
  if(!range.collapsed&&!block.matches('h1,h2')&&(tail.toString().trim()||tail.cloneContents().querySelector('img'))){
    const p=document.createElement('p');p.append(tail.cloneContents());items.push(p);
  }
  if(!heading.textContent.trim())return toast('Wpisz tekst nagłówka.','warn');
  saveDocHtml(id);
  const beforeHeading=structuredClone(section);
  sdVersion(section,'Przed oznaczeniem nagłówka');
  block.replaceWith(...items);
  const before=document.createRange();before.selectNodeContents(editor);before.setEndBefore(heading);
  const split=before.toString().trim()||before.cloneContents().querySelector('img,table,figure');
  let target=section;
  if(split){
    target=sdNewText();
    if(section.origins)target.origins=structuredClone(section.origins);
    const moved=document.createRange();moved.selectNodeContents(editor);moved.setStartBefore(heading);
    const fragment=document.createElement('div');fragment.append(moved.extractContents());
    target.html=sanitizeRichHtml(fragment.innerHTML);
    const oldText=sdPlain(section.html),cut=editor.textContent.length;
    target.credits=sdSlice(sdRuns(section,d),cut,Infinity);
    section.credits=sdSlice(sdRuns(section,d),0,cut);
    section.comments=(section.comments||[]).filter(c=>{
      const location=sdLocate(oldText,c.anchor);
      if(!location||location.start<cut)return true;
      target.comments.push(c);return false;
    });
    d.sections.splice(d.sections.indexOf(section)+1,0,target);
    section.html=sanitizeRichHtml(editor.innerHTML);
  }else target.html=sanitizeRichHtml(editor.innerHTML);
  target.title=heading.textContent.trim();
  for(const s of new Set([section,target])){
    delete s._editHistory;delete s._editHistoryIndex;
    s.lastWriter=MY_NAME;s.lastSaved=new Date().toISOString();s.state='draft';s.overturned=false;
  }
  const state=sdView(id,did);state.section=target.id;
  syncDocHtmlFromSections(d);
  sdLayoutChange(id,did,d,d.sections.indexOf(section),split?2:1,[beforeHeading]);
  queuePersistence();
  openIdea(id,true);
  requestAnimationFrame(()=>{
    const next=sdRoot()?.querySelector(`[data-doc-section-id="${target.id}"] .doc-section-editor`);
    const title=next?.querySelector('h2');if(!title)return;
    next.focus({preventScroll:true});
    const caret=document.createRange();caret.selectNodeContents(title);caret.collapse(false);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(caret);
    rememberDocumentEditor(next);title.scrollIntoView({block:'nearest'});
  });
}
// Ranges use DOM text offsets, independent of rich-text markup.
function sdRuns(s,d){
  if(s.credits)return s.credits;
  const end=sdPlain(s.html).length;
  return end?[{start:0,end,by:sdOwner(d,s),at:sdFragmentDate(s,d)}]:[];
}
function sdSlice(runs,start,end,offset=0){
  return runs.filter(r=>r.end>start&&r.start<end).map(r=>({...r,
    start:Math.max(start,r.start)-start+offset,end:Math.min(end,r.end)-start+offset}));
}
function sdWords(html){
  const box=document.createElement('div');box.innerHTML=sanitizeRichHtml(html);
  const words=[],blocks=[];
  let offset=0;
  for(const node of box.childNodes){
    const text=node.textContent||'',group=[];
    for(const m of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)){
      const token={word:m[0],start:offset+m.index,end:offset+m.index+m[0].length};
      words.push(token);group.push(token);
    }
    if(group.length)blocks.push({key:JSON.stringify(group.map(t=>t.word)),group});
    offset+=text.length;
  }
  return {words,blocks,length:offset};
}
function sdCreditChange(s,html,by,at=new Date().toISOString()){
  const old=sdWords(s.html),next=sdWords(html),runs=sdRuns(s);
  let index=0;
  for(const token of old.words){
    while(runs[index]?.end<=token.start)index++;
    token.credit=runs[index]||{by:sdOwner(null,s)};
  }
  // Match whole paragraphs first so reordering keeps the original contributors.
  const groups=new Map();
  for(const b of old.blocks){
    if(!groups.has(b.key))groups.set(b.key,[]);
    groups.get(b.key).push(b.group);
  }
  for(const b of next.blocks){
    const original=groups.get(b.key)?.shift();
    if(original)b.group.forEach((t,i)=>{t.credit=original[i].credit;original[i].used=true;});
  }
  const a=old.words.filter(t=>!t.used),b=next.words.filter(t=>!t.credit);
  let i=0,j=0,m=a.length,n=b.length;
  while(i<m&&j<n&&a[i].word===b[j].word)b[j++].credit=a[i++].credit;
  while(i<m&&j<n&&a[m-1].word===b[n-1].word)b[--n].credit=a[--m].credit;
  // Bound memory for large pasted variants.
  if((m-i)*(n-j)<=500000&&m>i&&n>j){
    const rows=[],base=j;
    rows[m]=new Uint32Array(n-base+1);
    for(let x=m-1;x>=i;x--){
      const row=rows[x]=new Uint32Array(n-base+1);
      for(let y=n-1;y>=base;y--){
        const k=y-base;
        row[k]=a[x].word===b[y].word?1+rows[x+1][k+1]:Math.max(rows[x+1][k],row[k+1]);
      }
    }
    while(i<m&&j<n){
      if(a[i].word===b[j].word)b[j++].credit=a[i++].credit;
      else if(rows[i+1][j-base]>=rows[i][j-base+1])i++;
      else j++;
    }
  }else if(m>i&&n>j){
    const remaining=new Map();
    for(const t of a.slice(i,m)){
      if(!remaining.has(t.word))remaining.set(t.word,[]);
      remaining.get(t.word).push(t.credit);
    }
    for(const t of b.slice(j,n))t.credit=remaining.get(t.word)?.shift();
  }
  const result=[];
  for(const t of next.words){
    const credit=t.credit||{by,at},prev=result.at(-1);
    if(prev?.by===credit.by)continue;
    if(prev)prev.end=t.start;
    result.push({start:prev?t.start:0,end:next.length,by:credit.by,at:credit.at});
  }
  if(!result.length&&next.length)result.push({start:0,end:next.length,by:sdOwner(null,s),at:s.createdAt});
  return result;
}
function sdProposalCredits(s,html,comment){
  const before=sdPlain(s.html),after=sdPlain(html);
  const hit=comment&&sdLocate(before,comment.anchor);
  if(!hit)return sdCreditChange(s,html,comment?.by||MY_NAME,comment?.at);
  const start=comment.operation==='insert'?hit.end:hit.start;
  const replacement=comment.replacement||'',end=start+replacement.length;
  if(before.slice(0,start)+replacement+before.slice(hit.end)!==after)return sdCreditChange(s,html,comment.by,comment.at);
  const old=before.slice(start,hit.end),words=value=>value.match(/[\p{L}\p{N}\p{M}]+/gu)||[];
  const previous=words(old),next=words(replacement);
  // An explicit sentence rewrite owns the new sentence. Minor edits keep matching words.
  const rewrite=previous.length>1&&next.length&&/[.!?]\s*$/.test(old)&&
    previous.filter(w=>next.includes(w)).length<previous.length*.6;
  if(!rewrite&&replacement&&(!next.length||previous.length||old.trim()))return sdCreditChange(s,html,comment.by,comment.at);
  const runs=sdRuns(s);
  return [...sdSlice(runs,0,start),...(replacement?[{start,end,by:comment.by,at:comment.at}]:[]),
    ...sdSlice(runs,hit.end,Infinity,end)];
}
function sdEditKind(before,after){
  const a=sdPlain(before),b=sdPlain(after);
  if(a===b)return 'Formatowanie';
  const words=text=>text.match(/[\p{L}\p{N}\p{M}]+/gu)?.join(' ');
  return words(a)===words(b)?'Korekta interpunkcji lub odstępów':'';
}
function sdSnapshot(section){
  return {id:section.id,author:section.author,credits:sdRuns(section),title:section.title,html:section.html,parentId:section.parentId||''};
}
function sdVersion(section,reason){
  const versions=section.versions||=[];
  if(versions.at(-1)?.html===section.html&&versions.at(-1)?.title===section.title)return;
  versions.push({...sdSnapshot(section),at:new Date().toISOString(),by:MY_NAME,reason});
}
function sdFlush(id,did,sid){
  const key=id+':'+did+':'+sid;clearTimeout(sdAutosave.get(key));sdAutosave.delete(key);
  const {idea,d,section}=docSectionOf(id,did,sid),root=sdRoot();
  if(!sdCanWork(idea,d,section))return;
  const card=[...(root?.querySelectorAll('[data-doc-section-id]')||[])].find(el=>el.dataset.docSectionId===sid);
  const editor=root?.dataset.docId===did&&card?.querySelector('.doc-section-editor');
  if(!editor)return;
  const html=sanitizeRichHtml(editor.innerHTML)||'<p><br></p>';
  const changed=html!==section.html&&!(html==='<p><br></p>'&&!section.html);
  if(changed){
    if(!section.versions?.length||section.state==='accepted'||section.state==='pending')sdVersion(section,'Wersja przed edycją');
    const kind=sdEditKind(section.html,html);
    section.credits=editor._restoreCredits||(editor._liveCredits?.html===html?editor._liveCredits.runs:sdCreditChange(section,html,MY_NAME));
    delete editor._liveCredits;
    delete editor._restoreCredits;
    section.html=html;
    if(kind)sdVersion(section,kind);
    const heading=editor.querySelector(':scope > h1,:scope > h2');
    section.title=heading?.textContent.trim()||editor.textContent.trim().slice(0,55)||'Tekst bez nagłówka';
    if(['accepted','pending','review','rejected'].includes(section.state)){
      section.state='draft';card.dataset.sdStatus='draft';
      root.querySelectorAll('.sd-note.sd-approved').forEach(note=>{
        if(note.dataset.noteSection===sid)note.remove();
      });
    }
    section.overturned=false;
    const outline=[...root.querySelectorAll('[data-sd-outline]')].find(el=>el.dataset.sdOutline===sid);
    if(outline)outline.children[1].innerHTML=sdNumber(section,[...root.querySelectorAll('[data-sd-outline]')].indexOf(outline));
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
    const {idea,d,section}=docSectionOf(id,did,sid);
    if(!sdCanWork(idea,d,section))return;
    if(section){
      const history=section._editHistory||[section.html];
      Object.defineProperty(section,'_editHistory',{value:history,writable:true,configurable:true,enumerable:false});
    }
  }
  sdTrackBefore(id,did,sid,editor);
  if(modern){
    const {section}=docSectionOf(id,did,sid);
    if(section&&sdOwner(null,section)===MY_NAME){
      section.lastWriter=MY_NAME;section.lastSaved=new Date().toISOString();
    }
    sdScheduleAutosave(id,did,sid);
  }
};
const sdSaveDraftBefore=saveDocSectionDraft;
saveDocSectionDraft=function(id,did,sid){
  if(!sdRoot())return sdSaveDraftBefore(id,did,sid);
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!sdCanWork(idea,d,section))return;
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
    for(const editor of root.querySelectorAll('[data-doc-section-id] .doc-section-editor'))sdFlush(id,root.dataset.docId,editor.closest('[data-doc-section-id]').dataset.docSectionId);
  }
  else sdSaveBefore(id);
};
window.addEventListener('pagehide',()=>{const root=sdRoot();if(root){saveDocHtml(Number(root.dataset.ideaId));persistNow();}});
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
function sdOrigins(section){
  return (section?.origins||[]).map(o=>`<div>Źródło · ${escHtml(o.author)} · ${escHtml(o.title)}</div>`).join('');
}
function sdAuthorHistory(id,did,sid){
  if(sid==='@title')sdView(id,did).titleHistory=true;
  else sdView(id,did).section=sid;
  sdChange(id,did,'mode','history');
}
function sdTitleOwner(d){
  return d.titleAuthor||[...(d.versions||[])].reverse().find(v=>String(v.note||'').startsWith('Zmiana nazwy:'))?.by||d.by||d.sections?.[0]?.author;
}
function sdFragmentDate(section,d){
  return section.createdAt||section.versions?.[0]?.at||d.createdAt||section.lastSaved;
}
function sdAuthors(idea,d){
  const args=sdArgs(idea.id,d.did);
  return `<aside class="sd-outline sd-margin sd-authors"><header>${sdButton('Plan dokumentu',`sdChange(${args},'authors',false)`,'','list')}${sdButton('Zwiń',`sdChange(${args},'outline',false)`,'sd-icon','collapse')}</header><div class="sd-lane"></div></aside>`;
}
function sdHue(name){
  let hash=0;
  for(const c of name)hash=(Math.imul(hash,31)+c.codePointAt(0))|0;
  return Math.abs(hash)%360;
}
function sdWriterButton(name,date,title,listed=false){
  const role=(name.split(' ')[0].endsWith('a')?'Autorka':'Autor')+(title?' tytułu':' fragmentu');
  return `<button type="button" class="sd-credit${listed?' sd-listed':''}" data-author="${escAttr(name)}" style="--author-hue:${sdHue(name)}" aria-pressed="false" aria-label="Podświetl wkład – ${escAttr(name)}"><span class="sd-avatar">${memberAvatarContent(name)}</span>${listed?escHtml(name):''}</button>
    <div class="sd-author-info" popover="manual" role="tooltip">${escHtml(name)}</div><span class="sd-author-detail"><strong>${escHtml(name)}</strong><div>${role}${date?' · '+sdTime(date):''}</div></span>`;
}
function sdDrawAuthors(root,d,state,positions,top){
  const lane=root.querySelector('.sd-authors .sd-lane');
  if(!lane)return;
  const previous=new Map([...lane.children].map(node=>[node.dataset.group,node]));
  const selection=getSelection();
  const selected=selection.rangeCount&&!selection.isCollapsed&&root.querySelector('.sd-sheet').contains(selection.anchorNode)?selection.getRangeAt(0):null;
  let group=null;
  const draw=(body,sid,owner,runs,date)=>{
    if(!body)return;
    const blocks=[...body.children].filter(el=>el.matches('p,h1,h2,h3,h4,h5,h6,div,ul,ol,blockquote,pre,table'));
    if(!blocks.length||blocks.map(b=>b.textContent).join('').trim()!==body.textContent.trim())blocks.splice(0,blocks.length,body);
    let cursor=0;
    const text=body.textContent;
    for(const [index,block] of blocks.entries()){
      const start=text.indexOf(block.textContent,cursor),end=start+block.textContent.length;
      cursor=end;
      if(selected&&!selected.intersectsNode(block)){group=null;continue;}
      let from=start,to=end;
      const offset=(node,pos)=>{
        const range=document.createRange();range.selectNodeContents(block);range.setEnd(node,pos);
        return start+range.toString().length;
      };
      if(selected&&block.contains(selected.startContainer))from=offset(selected.startContainer,selected.startOffset);
      if(selected&&block.contains(selected.endContainer))to=offset(selected.endContainer,selected.endOffset);
      const contributions=sdSlice(runs,start,end,start);
      if(!contributions.length&&!selected)contributions.push({start,end,by:owner,at:date});
      const authors=new Map();
      for(const r of contributions){
        if(!r.by||state.filters.authors.includes(r.by))continue;
        if(selected&&(r.end<=from||r.start>=to||!text.slice(Math.max(from,r.start),Math.min(to,r.end)).trim()))continue;
        if(!authors.has(r.by))authors.set(r.by,r.at||date);
      }
      if(!authors.size){group=null;continue;}
      const names=[...authors.keys()].sort((a,b)=>Number(b===owner)-Number(a===owner));
      const rect=block.getBoundingClientRect();
      const stage=body.closest('.sd-stage');
      const skip=(body.closest('.sd-sheet')._breaks?.get(block)||0)*Number(stage.dataset.scale);
      const part={sid,body,contributions,top:rect.top-top+skip};
      const identity=JSON.stringify(names);
      if(group&&group.identity===identity){
        group.node._parts.push(part);
        group.node.style.setProperty('--sd-span',Math.max(1,rect.bottom-top-positions.get(group.node))+'px');
        continue;
      }
      const key=JSON.stringify([sid,index]),node=previous.get(key)||document.createElement('div');
      previous.delete(key);
      node.dataset.group=key;node.dataset.writer=sid;
      node._parts=[part];group={identity,node};
      const signature=JSON.stringify([...authors]);
      if(node._signature!==signature){
        node._signature=signature;
        const avatar=(name,listed)=>sdWriterButton(name,authors.get(name),sid==='@title',listed);
        node.innerHTML=names.slice(0,3).map(n=>avatar(n,false)).join('')+(names.length>3?
          `<button type="button" class="sd-more" aria-label="Pozostali współautorzy (${names.length-3})">+${names.length-3}</button>
          <div class="sd-contributors" popover="auto">${names.slice(3).map(n=>avatar(n,true)).join('')}</div>`:'');
      }
      if(!node.parentElement)lane.append(node);
      node.className='sd-writer';
      node.style.setProperty('--sd-span',Math.max(1,rect.height-skip)+'px');
      node.style.setProperty('--author-hue',sdHue(names[0]));
      positions.set(node,rect.top-top+skip);
    }
  };
  const title=root.querySelector('.sd-paper-heading h1'),author=sdTitleOwner(d);
  if(title&&author)draw(title,'@title',author,[{start:0,end:title.textContent.length,by:author}],d.titleChangedAt||d.createdAt);
  for(const s of d.sections){
    const body=sdReaders(root,s.id);if(!body)continue;
    const owner=sdOwner(d,s);
    if(body._savedHtml!==s.html){body._savedHtml=s.html;body._savedText=sdPlain(s.html);}
    const runs=body._liveCredits?.html===body.innerHTML?body._liveCredits.runs:body.textContent===body._savedText?(s.credits||[{start:0,end:body._savedText.length,by:owner}]):sdCreditChange(s,body.innerHTML,owner);
    draw(body,s.id,owner,runs,sdFragmentDate(s,d));
  }
  for(const node of previous.values())node.remove();
  root._paintCredit?.();
}
function sdToggleThreads(id,did,sid,key){
  const root=sdRoot(),state=sdView(id,did);
  const expanded=state.openThread===key&&root.querySelector('.sd-stage').dataset.margin==='full';
  state.openThread=expanded?null:key;
  state.comment=state.openThread;
  if(!expanded)sdSetMargin(root,'full');
  root._refreshNotes?.();
  const note=[...root.querySelectorAll('.sd-note')].find(el=>el.dataset.noteKey===key);
  if(note)note.scrollIntoView({block:'nearest',inline:'nearest'});
}
function sdProposalCount(idea,d,c){
  const participants=new Set(participantsOf(idea));
  const eligible=sdParticipants(d).filter(name=>participants.has(name));
  const yes=eligible.filter(name=>c.supporters?.includes(name));
  return {eligible,yes,needed:Math.floor(eligible.length/2)+1};
}
function sdProposalExcerpt(section,c){
  const source=sdPlain(section.html),hit=sdLocate(source,c.anchor);
  const old=c.operation==='insert'?'':c.anchor?.quote||'',next=c.replacement||'';
  const {start,end}=sdDiffBounds(old,next);
  const removed=old.slice(start,old.length-end),added=next.slice(start,next.length-end);
  const offset=hit?(c.operation==='insert'?hit.end:hit.start):0;
  let left=hit?source.slice(0,offset+start):c.anchor?.before||'';
  let right=hit?source.slice(offset+old.length-end):c.anchor?.after||'';
  if(left.length>31)left='…'+left.slice(-31).replace(/^\S*\s/,'');
  if(right.length>32)right=right.slice(0,32).replace(/\s\S*$/,'')+'…';
  const title=!added.trim()?'Propozycja usunięcia':!removed.trim()?'Propozycja dodania':'Propozycja zmiany';
  return `<strong>${title}</strong><div class="sd-excerpt">${escHtml(left)}${removed?`<del>${escHtml(removed)}</del>`:''}${added?`<ins>${escHtml(added)}</ins>`:''}${escHtml(right)}</div>`;
}
function sdProposalReactions(c,key,can){
  const reactions=Object.entries(c.reactions||{}).filter(([,names])=>names.length);
  if(c.likes?.length)reactions.unshift(['💜',c.likes]);
  return reactions.map(([emoji,names])=>`<button type="button" aria-pressed="${names.includes(MY_NAME)}" title="${escAttr(names.join(', '))}" ${can?`onclick="sdReactProposal(this,${key},${sdArgs(emoji)})"`:'disabled'}>${reactionLabelHTML(emoji)} ${names.length}</button>`).join('')+
    (can?`<button type="button" class="sd-plus-reaction" aria-label="Dodaj reakcję" onclick="openFullMessageReaction(this,emoji=>sdReactProposal(this,${key},emoji))">☺ +</button>`:'');
}
function sdReactProposal(button,id,did,sid,key,emoji){
  const {idea,comment:c}=sdFindComment(id,did,sid,key);
  if(!c||c.resolved||!isActiveProjectMember(idea)||!emoji||Object.hasOwn(Object.prototype,emoji))return;
  const reactions=c.reactions??={};
  const names=emoji==='💜'?(c.likes??=[]):(reactions[emoji]??=[]);
  if(names.includes(MY_NAME))names.splice(names.indexOf(MY_NAME),1);else names.push(MY_NAME);
  button.closest('.sd-proposal-reactions').innerHTML=sdProposalReactions(c,sdArgs(id,did,sid,key),true);
  queuePersistence();
}
function sdProposalCard(idea,d,section,c){
  const key=sdArgs(idea.id,d.did,section.id,c.id),can=isActiveProjectMember(idea);
  const {eligible,yes,needed}=sdProposalCount(idea,d,c);
  const owner=sdOwner(d,section)===MY_NAME,allowed=sdCanStructure(idea,d)&&section.state!=='pending';
  const voted=yes.includes(MY_NAME);
  const hideCount=sdView(idea.id,d.did).blind&&!voted&&!section.keepVotes?.includes(MY_NAME);
  const menu=sdButton('Pokaż fragment',`sdJumpComment(${key})`)+
    (can&&c.by===MY_NAME?sdButton('Edytuj uzasadnienie',`sdCommentAction(${key},'edit')`)+sdButton('Wycofaj',`sdCommentAction(${key},'resolve')`):'')+
    (allowed&&owner?sdButton('Odrzuć',`sdCommentAction(${key},'reject')`):'');
  const label=owner?'Zaakceptuj':voted?'Oddano głos':'Głosuj za';
  const auto=['Propozycja zmiany','Propozycja usunięcia','Propozycja nowej wersji'].includes(c.text);
  return `<div class="sd-proposal-card">
    <header><div>${sdProfile(c.by,{avatar:true,ideaId:idea.id})}${sdTime(c.at)}</div>
      ${sdMenu('Opcje propozycji','⋯',menu)}
      <button type="button" aria-label="Zamknij propozycję" onclick="sdSetMargin(this,'compact')">${sdIcon('close')}</button></header>
    ${sdProposalExcerpt(section,c)}
    <small class="sd-orphan" hidden>Fragment zmieniono lub usunięto.</small>
    ${auto?'':`<p>${escHtml(c.text)}</p>`}
    <div class="sd-proposal-reactions">${sdProposalReactions(c,key,can)}</div>
    <div class="sd-proposal-result"><div ${hideCount?'hidden':''}><strong>${yes.length} z ${eligible.length} za</strong><small>Potrzeba ${needed} ${needed===1?'głosu':'głosów'}</small></div>
    ${allowed&&(owner||eligible.includes(MY_NAME))?`<button type="button" class="sd-primary" ${!owner&&voted?'disabled':''} onclick="sdApplySuggestion(${key})">${owner?sdIcon('check'):''}${label}</button>`:section.state==='pending'?sdButton('Głosowanie',`sdOpenMarginVote(${sdArgs(idea.id,d.did,section.id)})`):''}</div>
    ${(c.replies||[]).map(row=>`<div class="sd-note-reply">${sdProfile(row.by,{avatar:true,ideaId:idea.id})}<p>${sdReplyText(row)}</p></div>`).join('')}
    ${can?sdProposalComposer(key):''}</div>`;
}
function sdProposalComposer(key){
  return `<form class="sd-answer" onsubmit="event.preventDefault();sdPostAnswer(this,${key})">
    <div contenteditable="true" role="textbox" aria-label="Napisz odpowiedź" data-hint="Napisz odpowiedź…"></div>
    <div class="sd-answer-tools">
      <button type="button" onmousedown="event.preventDefault()" onclick="sdAnswerTool(this,'bold')" aria-label="Pogrubienie"><b>B</b></button>
      <button type="button" onmousedown="event.preventDefault()" onclick="sdAnswerTool(this,'italic')" aria-label="Kursywa"><i>I</i></button>
      <input type="file" hidden onchange="this.nextElementSibling.textContent=this.files[0]?.name||'+ plik'">
      <button type="button" class="sd-attach" onclick="this.previousElementSibling.click()">+ plik</button>
      <button type="button" aria-label="Dodaj emotkę" onmousedown="event.preventDefault()" onclick="openExpandedMessageReaction(this,emoji=>sdAnswerTool(this,'insertText',emoji))">☺</button>
      <button type="submit" aria-label="Wyślij">${sdIcon('send')}</button>
    </div></form>`;
}
function sdAnswerTool(button,command,value){
  const editor=button.form.querySelector('[contenteditable]');
  editor.focus();document.execCommand(command,false,value);
}
function sdReplyText(row){
  const file=row.file;
  const link=file&&/^data:[^,]*;base64,[a-z0-9+/=]+$/i.test(file.data)?
    `<a download="${escAttr(file.name)}" href="${escAttr(file.data)}">${escHtml(file.name)}</a>`:'';
  return (row.rich?sanitizeRichHtml(row.rich):escHtml(row.text))+link;
}
async function sdPostAnswer(form,id,did,sid,key){
  const editor=form.querySelector('[contenteditable]'),text=editor.innerText.trim(),upload=form.querySelector('input').files[0];
  if(!text&&!upload)return;
  if(text.length>2500||upload?.size>2*1024*1024)return toast('Maksymalnie 2500 znaków i plik do 2 MB.','warn');
  const rich=sanitizeRichHtml(editor.innerHTML),send=form.querySelector('[type=submit]');
  send.disabled=true;
  try{
    const file=upload?{name:upload.name,data:await fileAsData(upload)}:null;
    const {idea,comment}=sdFindComment(id,did,sid,key);
    if(!comment||comment.resolved||!isActiveProjectMember(idea))return;
    const row={by:MY_NAME,text,rich,file,at:new Date().toISOString()};
    (comment.replies||=[]).push(row);
    if(!persistNow()){
      comment.replies.pop();return toast('Nie udało się zapisać odpowiedzi.','warn');
    }
    sdMentions(idea,did,sid,text);queuePersistence();sdReopen(id,did);
  }catch{toast('Nie udało się wysłać odpowiedzi.','warn');}
  finally{send.disabled=false;}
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
      html+=note('state-'+sid,pending?'voting':'approved',(pending?sdButton('Głosowanie',`sdOpenMarginVote(${base})`,'sd-state-link','voteBars'):`<button class="sd-state-link" type="button" title="Zatwierdzono · Podświetl tekst" aria-label="Podświetl zatwierdzony tekst" aria-pressed="false">${sdIcon('check')}</button>`)+
        (pending&&counts?`<small>${counts.total} z ${counts.eligible} głosów</small><progress max="${counts.eligible||1}" value="${counts.total}"></progress>`:'')+
        (pending&&vote?.documentProposal?sdProposalText(vote):''));
    }
    for(const c of section.comments||[]){
      if(c.resolved)continue;
      const key=sdArgs(idea.id,d.did,sid,c.id),suggest=c.kind==='suggestion';
      if(suggest){
        html+=note(c.id,'proposal',`<button type="button" class="sd-open-proposal" title="Propozycja zmiany" aria-label="Propozycja zmiany" onclick="sdSetMargin(this,'full')">${sdIcon('pen')}<b>1</b></button>`+sdProposalCard(idea,d,section,c));
        continue;
      }
      {
        const count=1+(c.replies?.length||0),expanded=state.openThread===c.id;
        html+=note('threads-'+c.id,'thread-count',`<button type="button" aria-label="Wątek komentarza, wiadomości: ${count}" aria-expanded="${expanded}" onclick="sdToggleThreads(${key})">${sdIcon('comment')} ${count}</button>`);
        if(!expanded)continue;
      }
      const menu=sdButton('Pokaż fragment',`sdJumpComment(${key})`)+
        (can&&c.by===MY_NAME?sdButton('Edytuj',`sdCommentAction(${key},'edit')`):'')+
        (can&&(c.by===MY_NAME||sdCanStructure(idea,d))?sdButton('Rozwiąż',`sdCommentAction(${key},'resolve')`):'');
      html+=note(c.id,'message',`<header>${sdProfile(c.by,{avatar:true,ideaId:idea.id})}${sdMenu('Opcje komentarza','⋯',menu)}
        ${can?sdButton('♡ '+(c.likes?.length||0),`sdCommentAction(${key},'like')`):''}</header>
        ${sdTime(c.at)}<small class="sd-orphan" hidden>Fragment zmieniono lub usunięto.</small>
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
  for(const tip of root.querySelectorAll('.sd-author-info:popover-open'))tip.hidePopover();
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
  if(sdView(id,did).focusWriting)return;
  const draft=root.querySelector('.sd-notes textarea');
  if(draft){draft.focus({preventScroll:true});draft.scrollIntoView({block:'nearest'});}
  else root.querySelector('.sd-note.sd-picked')?.scrollIntoView({block:'nearest'});
}
function sdDecorate(root,idea,d){
  const page=root.querySelector('.sd-page'),stage=page.querySelector('.sd-stage'),top=stage.getBoundingClientRect().top;
  const state=sdView(idea.id,d.did),positions=new Map();
  const notes=[...root.querySelectorAll('[data-note-key]')];
  sdDrawAuthors(root,d,state,positions,top);
  for(const section of d.sections){
    const sid=section.id,body=sdReaders(root,sid);
    if(!body)continue;
    const card=body.closest('.doc-section-card'),rect=card.getBoundingClientRect();
    const area=body.getBoundingClientRect();
    const lead=(body.closest('.sd-sheet')._breaks?.get(body.firstElementChild)||0)*Number(stage.dataset.scale);
    positions.set('state-'+sid,rect.top-top+lead);

    const vote=sdCurrentVote(idea,d,sid);
    const anchors=(section.comments||[]).filter(c=>!c.resolved);
    if(vote?.open&&vote.previousSection?.id===sid&&typeof vote.documentProposal?.html==='string'&&!anchors.some(c=>c.id===vote.documentCommentId)){
      const before=sdPlain(vote.previousSection.html),after=sdPlain(vote.documentProposal.html);
      const {start,end}=sdDiffBounds(before,after),stop=before.length-end;
      if(stop>start)anchors.push({id:'state-'+sid,kind:'vote',anchor:{quote:before.slice(start,stop),before:before.slice(Math.max(start-28,0),start),after:before.slice(stop,stop+28)}});
    }
    if(state.noteDraft&&state.composing?.sid===sid)anchors.push({...state.composing,id:'draft-'+sid});
    for(const c of anchors){
      const location=sdLocate(body.textContent,c.anchor);
      const range=location&&sdTextRange(body,location.start,location.end);
      const lines=range?[...range.getClientRects()].filter(r=>r.height&&r.width):[];
      const note=notes.find(n=>n.dataset.noteKey===c.id);
      const warning=note?.querySelector('.sd-orphan');
      if(warning)warning.hidden=!c.anchor||!!lines.length||body._proposal===c;
      const at=lines[0]?.top??(area.height?area.top:rect.top);
      positions.set(c.id,at-top);
      positions.set('threads-'+c.id,at-top);
    }
  }
  const items=[...root.querySelectorAll('.sd-collab .sd-lane > *')];
  for(const node of items){
    const pos=positions.get(node.dataset.noteKey||node);
    node.hidden=pos===undefined;
    node._target=pos??Infinity;
  }
  // Grouped headings and paragraphs share the first avatar's position.
  const writers=new Map(),paragraphs=new Map();
  for(const node of items){
    if(node.hidden||!node.dataset.writer)continue;
    for(const part of node._parts){
      if(!writers.has(part.sid)||writers.get(part.sid)._target>node._target)writers.set(part.sid,node);
      if(!paragraphs.has(part.sid))paragraphs.set(part.sid,[]);
      paragraphs.get(part.sid).push(part);
    }
  }
  for(const node of notes){
    if(node.hidden||!node.classList.contains('sd-approved'))continue;
    const writer=writers.get(node.dataset.noteSection);
    if(writer)node._target=writer._target;
  }
  if(stage.dataset.margin==='compact'){
    const groups=new Map();
    for(const node of notes){
      if(node.hidden)continue;
      const sid=node.dataset.noteSection,blocks=paragraphs.get(sid);
      if(!node.classList.contains('sd-proposal'))continue;
      const owner=blocks?.findLast(block=>block.top<=node._target+1);
      const key=owner||sid;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(node);
    }
    for(const group of groups.values()){
      group.sort((a,b)=>a._target-b._target);
      const button=group[0].querySelector('.sd-open-proposal');
      button.querySelector('b').textContent=group.length;
      button.setAttribute('aria-label','Propozycje zmian ('+group.length+')');
      for(const extra of group.slice(1))extra.hidden=true;
    }
  }
  const order=node=>node.dataset.writer?0:node.classList.contains('sd-approved')?1:2;
  items.sort((a,b)=>a._target-b._target||order(a)-order(b));
  let cursor=0;
  for(const node of items){
    if(node.hidden||!node.offsetWidth)continue;
    const y=Math.max(cursor,node._target);
    if(node.dataset.writer)node.style.setProperty('--sd-offset',(node._target-y)+'px');
    node.style.top=y+'px';
    cursor=y+node.offsetHeight+3;
  }
  stage.style.setProperty('--notes-height',cursor+'px');
}
document.addEventListener('selectionchange',()=>{
  const root=sdRoot(),selection=window.getSelection();
  if(root?._updateCredits)root._updateCredits();
  if(!root||selection?.isCollapsed||!selection?.rangeCount)return;
  const range=selection.getRangeAt(0),ancestor=range.commonAncestorContainer;
  const body=(ancestor.nodeType===1?ancestor:ancestor.parentElement)?.closest('.doc-section-editor,.doc-section-read');
  if(!body||!root.contains(body)||!body.closest('[data-doc-section-id]'))return;
  const id=Number(root.dataset.ideaId),did=root.dataset.docId,sid=body.closest('[data-doc-section-id]').dataset.docSectionId,{idea}=docSectionOf(id,did,sid);
  if(!isActiveProjectMember(idea))return;
  if(body.matches('.doc-section-editor'))rememberDocumentEditor(body);
  else{documentActiveEditor=null;documentEditorRange=null;}
  const anchor=sdAnchor(body,range);if(!anchor)return;
  const state=sdView(id,did),start=range.startContainer;
  if(body.dataset.variant){delete state.selection;return;}
  const paragraph=(start.nodeType===1?start:start.parentElement)?.closest('p');
  const paragraphs=[...body.querySelectorAll('p')];
  state.selection={sid,anchor,paragraph:paragraph&&body.contains(paragraph)&&paragraph.contains(range.endContainer)?paragraphs.indexOf(paragraph):-1};
  if(state.mode==='edit'&&state.section!==sid)sdFocus(id,did,sid,false);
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
  if(comment.kind==='suggestion'&&!sdCanSuggest(section,comment))return;
  if(comment.kind==='suggestion')delete section.keepVotes;
  (section.comments||=[]).push(comment);delete state.composing;
  sdMentions(idea,did,sid,body);
  const inline=state.noteDraft;
  state.noteDraft=false;state.comment=comment.id;
  if(inline)state.openThread=comment.id;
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
    if(comment.kind==='suggestion'&&!comment.resolved)return sdProposalCard(idea,d,section,comment);
    const text=sdPlain(section.html),found=comment.anchor&&sdLocate(text,comment.anchor);
    return `<article class="sd-comment ${state.comment===comment.id?'sd-current':''}">
      ${comment.anchor?`<button class="sd-quote" onclick="sdJumpComment(${item})">„${escHtml(comment.anchor.quote)}”</button>${!found?'<small>Fragment zmieniono lub usunięto.</small>':''}`:''}
      <header>${sdProfile(comment.by,{avatar:true,ideaId:idea.id})}${sdTime(comment.at)}</header><p>${escHtml(comment.text)}</p>
      ${comment.kind==='suggestion'?`<div class="sd-suggestion">${comment.operation==='insert'?'<span>Dodaj po zaznaczeniu</span>':`<del>${escHtml(comment.anchor?.quote||'')}</del>`} → <ins>${escHtml(comment.replacement||'Usuń fragment')}</ins></div>`:''}
      ${comment.replies?.map(row=>`<div class="sd-reply"><div><header>${sdProfile(row.by,{avatar:true,ideaId:idea.id})}${sdTime(row.at)}</header><p>${sdReplyText(row)}</p></div></div>`).join('')||''}
      ${can?`<div class="sd-comment-actions">${sdButton('Lubię to '+(comment.likes?.length||''),`sdCommentAction(${item},'like')`)}${comment.by===MY_NAME?sdButton('Edytuj',`sdCommentAction(${item},'edit')`):''}
        ${resolve?sdButton(comment.resolved?'Otwórz ponownie':'Rozwiąż',`sdCommentAction(${item},'resolve')`):''}
        </div>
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
  const {idea,d,section,comment}=sdFindComment(id,did,sid,key);
  if(!comment||!isActiveProjectMember(idea))return;
  if(action==='edit'&&comment.by===MY_NAME){
    if(value===undefined)return appModal(`<h3>Edytuj komentarz</h3><form class="sd-form" onsubmit="event.preventDefault();sdCommentAction(${sdArgs(id,did,sid,key,'edit')},this.elements.text.value)"><textarea name="text" required>${escHtml(comment.text)}</textarea><button>Zapisz</button></form>`);
    if(!value.trim())return;
    comment.text=value.trim();comment.editedAt=new Date().toISOString();closeAppModal();
  }else if(action==='like'){
    const likes=new Set(comment.likes||[]);if(likes.has(MY_NAME))likes.delete(MY_NAME);else likes.add(MY_NAME);comment.likes=[...likes];
  }else if(action==='resolve'&&(comment.by===MY_NAME||sdCanStructure(idea,d))){
    if(comment.resolved&&comment.kind==='suggestion'&&!sdCanSuggest(section,comment))return;
    if(comment.resolved)delete comment.supporters;
    comment.resolved=!comment.resolved;
  }
  else if(action==='reject'&&sdCanStructure(idea,d)){comment.resolved=true;comment.outcome='rejected';}
  else return;
  queuePersistence();sdReopen(id,did);
}
function sdApplySuggestion(id,did,sid,key){
  const {idea,d,section}=docSectionOf(id,did,sid);
  if(!section)return;
  sdFlush(id,did,sid);
  const group=sdAmendments(section).find(g=>g.items.some(c=>c.id===key));
  if(!group)return;
  if(group.items.length>1||sdView(id,did).drawer==='decisions'){
    const state=sdView(id,did);state.section=sid;
    (state.previews??=new Map()).set(sid,group.id);
    sdChange(id,did,'drawer','decisions');
    return toast('Sprawdź wariant przed podjęciem decyzji.','ok');
  }
  sdVariantVote(idea,d,section,group,sdOwner(d,section)===MY_NAME,false);
}
function sdVariantVote(idea,d,s,group,accept,whole=true){
  if(!sdCanStructure(idea,d)||s.state==='pending'||(accept&&sdOwner(d,s)!==MY_NAME))return;
  if(group.stale)return toast('Fragment uległ zmianie. Sprawdź propozycję ponownie.','warn');
  const {eligible,needed}=sdProposalCount(idea,d,{});
  const alternatives=sdAmendments(s).filter(g=>!g.stale);
  const items=group.items||[];
  if(!accept){
    if(!eligible.includes(MY_NAME))return;
    s.keepVotes=(s.keepVotes||[]).filter(n=>n!==MY_NAME);
    for(const g of alternatives)for(const c of g.items)c.supporters=(c.supporters||[]).filter(n=>n!==MY_NAME);
    if(!group.id)s.keepVotes.push(MY_NAME);
    for(const c of items)c.supporters.push(MY_NAME);
  }
  const yes=eligible.filter(name=>group.id?items.every(c=>c.supporters?.includes(name)):s.keepVotes?.includes(name));
  if(!accept&&yes.length<needed){
    queuePersistence();sdReopen(idea.id,d.did);return;
  }
  const now=new Date().toISOString();
  const decision={method:accept?'author':'majority',eligible,yes,at:now,variant:group.id||'original'};
  if(group.id){
    const html=sdPatchedHtml(s,group);
    sdVersion(s,'Przed przyjęciem sugestii');
    const kind=sdEditKind(s.html,html);
    s.credits=items.length===1?sdProposalCredits(s,html,items[0]):sdCreditChange(s,html,group.by,now);
    for(const c of items){
      if(c.origin)(s.origins||=[]).push(c.origin);
      Object.assign(c,{acceptedBy:accept?MY_NAME:'Większość współautorów',acceptedAt:now,decision,resolved:true,outcome:'accepted'});
    }
    s.html=html;s.lastWriter=group.by;s.lastSaved=now;s.editing=false;
    const template=document.createElement('template');template.innerHTML=html;
    s.title=template.content.querySelector('h1,h2,h3')?.textContent.trim()||s.title;
    const result=accept?'Zaakceptowano':`Przyjęto większością (${yes.length} z ${eligible.length})`;
    sdVersion(s,(kind?kind+' · ':'')+result+' · Propozycja: '+group.by);
  }
  if(whole)for(const g of alternatives)for(const c of g.items){
    if(!c.resolved)Object.assign(c,{resolved:true,outcome:'rejected',decision});
  }
  delete s.keepVotes;
  sdView(idea.id,d.did).previews?.delete(s.id);
  syncDocHtmlFromSections(d);queuePersistence();openIdea(idea.id,true);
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
    const editing=parts.filter(section=>sdOwner(d,section)===name).map(section=>section.title);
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

  const before=sdSnapshot(section),proposal={...before,html:sanitizeRichHtml(html)};
  const source=section.comments?.find(c=>c.id===commentId);
  proposal.credits=sdProposalCredits(section,proposal.html,source);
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
  if(sdView(idea.id,d.did).titleHistory){
    const changes=(d.versions||[]).filter(v=>v.note?.startsWith('Zmiana nazwy:')).reverse();
    return `<h2>Historia tytułu</h2><h3>${escHtml(d.title)}</h3>
      ${changes.map(v=>`<p>${sdTime(v.at||v.date)} · ${sdProfile(v.by,{ideaId:idea.id})} · ${escHtml(v.note)}</p>`).join('')}
      <p>${sdTime(d.createdAt)} · ${sdProfile(d.by,{ideaId:idea.id})} · Utworzenie dokumentu</p>`;
  }
  const decisions=(section?.comments||[]).filter(c=>c.acceptedBy);
  const versionList=(section?.versions||[]).slice().reverse();
  return `<h2>Historia wersji</h2>${section?`<h3>${escHtml(section.title)}</h3>`:''}
  ${sdOrigins(section)}
  ${decisions.length?`<h3>Historia decyzji</h3>${decisions.map(c=>`<p>${sdTime(c.acceptedAt)} · ${sdProfile(c.acceptedBy,{ideaId:idea.id})} · Zaakceptowano propozycję od ${sdProfile(c.by,{ideaId:idea.id})}</p>`).join('')}<h3>Zmiany tekstu</h3>`:''}
  ${versionList.map((version,index)=>`<details class="sd-history"><summary>${sdTime(version.at)} · ${sdProfile(version.by,{ideaId:idea.id})} · ${escHtml(version.reason)}</summary>
    <article>${sanitizeRichHtml(version.html)}</article><details><summary>Porównaj z aktualną treścią</summary>${sdDiff(version.html,section.html,true)}</details>
    ${sdCanWork(idea,d,section)?sdButton('Przywróć jako nowy szkic',`sdRestore(${sdArgs(idea.id,d.did,section.id,versionList.length-1-index)})`):''}</details>`).join('')||'<p class="sd-muted">Brak zapisanych wersji sekcji.</p>'}
  <h3>Historia dokumentu</h3>${(d.versions||[]).slice().reverse().map(v=>`<p>${sdTime(v.at||v.date)} · ${sdProfile(v.by,{ideaId:idea.id})} · ${escHtml(v.note||'')}</p>`).join('')}`;
}
function sdRestore(id,did,sid,index){
  const {idea,d,section}=docSectionOf(id,did,sid),version=section?.versions?.[index];
  if(!version||!sdCanWork(idea,d,section))return;
  sdVersion(section,'Treść przed przywróceniem');section.credits=version.credits||sdCreditChange(section,version.html,section.author);section.html=version.html;section.title=version.title;section.state='draft';section.editing=false;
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
