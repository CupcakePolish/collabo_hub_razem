const ideaLibrary=(()=>{
  const views=new WeakMap();
  const args=(...values)=>values.map(v=>escAttr(JSON.stringify(v))).join(',');
  const tabs=['Wszystkie','Dokumenty','Pliki','Linki','Kosz'];
  function state(i){
    if(!views.has(i))views.set(i,{tab:0,q:'',folder:'',author:'',sort:'date',selected:'',list:false});
    return views.get(i);
  }
  function select(i,key){
    Object.assign(state(i),{selected:key,tab:i.library?.meta?.[key]?.trash?4:0,folder:'',q:'',author:''});
  }
  const editable=i=>!projectWorkLocked(i)&&(isActiveProjectMember(i)||isPrivateIdeaDraft(i));
  const paths={
    download:'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
    external:'M14 3h7v7M21 3 10 14M10 5H4v15h15v-6',
    share:'M8 11l8-5M8 13l8 5M5 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M19 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6M19 16a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
    plus:'M12 4v16M4 12h16',down:'m6 9 6 6 6-6',close:'M5 5l14 14M5 19 19 5',
    doc:'M5 2h9l5 5v15H5zM14 2v6h5',folder:'M2 5h8l2 3h10v12H2z',
    upload:'M4 16v5h16v-5M12 16V3m-6 6 6-6 6 6',link:'M9 15l6-6M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3',
    layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
    pin:'m14 2 8 8-4 1-4 5-1 4-9-9 4-1 5-4zM8 16l-6 6',
    info:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 11v6M12 7v.5',
    search:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15 15l6 6',
    filter:'M3 6h18M3 12h18M3 18h18M8 4v4M16 10v4M9 16v4'
  };
  const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const btn=(act,text,k='',val='',cls='')=>`<button type="button" class="${cls}" data-il="${act}" data-value="${escAttr(String(val))}" aria-label="${escAttr(text)}">${k?icon(k):''}${cls.includes('only')?'':escHtml(text)}</button>`;
  const stamp=v=>boardDateFromValue(v)?.getTime()||0;
  function date(v){
    const t=stamp(v);
    if(!t)return escHtml(v||'—');
    const ago=Date.now()-t;
    const label=ago>6*86400000?new Date(t).toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'}):boardRelativeDateLabel(v)+(ago>=45000?' temu':'');
    return boardRelativeTimeHTML(label,boardExactDateLabel(v));
  }
  function entries(i,taskFiles){
    const rows=[];
    function add(key,type,d,action,task,title){
      const ext=(d.name||d.nazwa||title||'').match(/\.([a-z0-9]{1,6})$/i)?.[1]?.toUpperCase();
      const versions=[...(d.versions||[]),...(d.sections||[]).flatMap(s=>s.versions||[])];
      const by=d.by||d.kto||d.osoba||'';
      const created=d.createdAt||d.date||d.kiedy;
      const edited=[created,d.updatedAt,d.editedAt,d.adoptedDate,...versions.map(v=>v.at||v.date),...(d.sections||[]).map(s=>s.lastSaved||s.updatedAt)].filter(Boolean).sort((a,b)=>stamp(b)-stamp(a))[0];
      const status=type===1?(d.adopted?'Uchwalony':d.voting?'W głosowaniu':'Roboczy'):task?'Z zadania':type===3?'Link':d.wip?'Roboczy':'Końcowy';
      rows.push({key,type,d,task,action,versions,by,created,edited,status,title:title||d.title||d.name||'Bez nazwy',
        badge:type===1?'DOC':type===3?'URL':({DOCX:'DOC',XLSX:'XLS',JPEG:'JPG'}[ext]||ext||'PLIK'),meta:i.library?.meta?.[key]||{}});
    }
    i.docs.forEach(d=>add('doc:'+d.did,1,d,`openDoc(${args(i.id,d.did)})`));
    i.files.forEach((f,n)=>add('file:'+(f.id||JSON.stringify([f.name,f.date,f.by,n])),2,f,`downloadFile(${i.id},${n})`));
    // A task reference points to the original library entry, not a second upload.
    const originals=new Map(rows.map(r=>[r.d,r]));
    function attach(key,type,p,action,t,title){
      const ref=String(p.ref||'');
      const target=ref.startsWith('doc:')?i.docs.find(d=>d.did===ref.slice(4)):
        /^file:\d+$/.test(ref)?i.files[Number(ref.slice(5))]:
        p.dane&&i.files.find(f=>f.data===p.dane&&f.name===title);
      const original=originals.get(target);
      if(!original)return add(key,type,p,action,t,title);
      if(!i.library?.meta?.[original.key]&&i.library?.meta?.[key])original.meta=i.library.meta[key];
      (original.tasks??=new Set()).add(t);
      (original.aliases??=[]).push(key);
    }
    taskFiles.forEach(({source:p,task:t,title,action})=>attach('task:'+JSON.stringify([t.id,p.id||action]),2,p,action,t,title));
    if(canAccessTw(i))for(const t of i.tasks||[])for(const w of t.workElements||[])for(const p of w.pliki||[]){
      if(p.id&&!rows.some(r=>r.task===t&&r.d.id===p.id))attach('work:'+t.id+':'+p.id,2,p,`twDownloadWorkFile(${args(i.id,t.id,'',p.id)})`,t,p.nazwa||p.name);
    }
    for(const l of i.library?.links||[])if(/^https?:\/\//i.test(l.url))add('link:'+l.id,3,l);
    return rows;
  }
  const badge=r=>`<span class="il-badge" data-ext="${r.badge}">${r.badge}</span>`;
  function plainFile(d){
    const src=d.data||d.dane||'';
    if(!/^data:text\/(plain|csv|markdown)(;charset=[^;,]+)?;base64,/i.test(src))return '';
    try{
      return new TextDecoder().decode(Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0)));
    }catch{return '';}
  }
  function preview(r){
    const d=r.d,img=d.img||d.data||d.dane;
    if(/^data:image\/(jpeg|png|gif|webp|avif);base64,/i.test(img))return `<img class="il-preview" alt="" src="${escAttr(img)}">`;
    const template=document.createElement('template');
    template.innerHTML=(d.sections||[]).map(s=>s.html).join(' ')||d.html||'';
    template.content.querySelectorAll('h1,h2,h3,h4,p,li,br,div').forEach(el=>el.after('\n'));
    const text=template.content.textContent.trim()||plainFile(d)||d.desc||d.url;
    return `<span class="il-preview">${text?`<b>${escHtml(r.title)}</b>${escHtml(text.slice(0,480))}`:badge(r)}</span>`;
  }
  function results(i,rows){
    const s=state(i),folders=i.library?.folders||[];
    const items=rows.filter(r=>!!r.meta.trash===(s.tab===4)&&(!s.tab||s.tab===4||r.type===s.tab)&&(!s.folder||r.meta.folder===s.folder)&&(!s.author||r.by===s.author)&&
      [r.title,r.by,r.d.desc,r.d.url,r.d.name,r.task?.tytul].join(' ').toLowerCase().includes(s.q.trim().toLowerCase()));
    items.sort((a,b)=>s.sort==='name'?a.title.localeCompare(b.title,'pl'):s.sort==='author'?a.by.localeCompare(b.by,'pl'):stamp(b.edited)-stamp(a.edited));
    function card(r,mode){
      const list=mode==='row',pin=mode==='pin';
      return `<button type="button" class="il-card ${mode} ${s.selected===r.key?'chosen':''}" data-il="select" data-value="${escAttr(r.key)}">
        ${pin?icon('pin'):list?'':preview(r)}
        <span class="il-name">${badge(r)}<span><strong title="${escAttr(r.title)}">${escHtml(r.title)}</strong>${list?'':`<small>${r.by?escHtml(r.by)+' · ':''}${date(r.edited)}</small>`}</span></span>
        ${list?`<span>${escHtml(r.by||'—')}</span><span>${date(r.edited)}</span><span><em data-state="${r.status}">${r.status}</em></span>${icon('info')}`:''}</button>`;
    }
    const group=(title,cls,html)=>html?`<h3>${title}</h3><div class="il-group ${cls}">${html}</div>`:'';
    const folderHtml=s.folder?btn('folder','Wszystkie foldery / '+folders.find(f=>f.id===s.folder)?.title,'folder'):s.tab===4?'':group('Foldery','folders',folders.map(f=>{
      const n=items.filter(r=>r.meta.folder===f.id).length;
      return `<button data-il="folder" data-value="${escAttr(f.id)}">${icon('folder')}<span>${escHtml(f.title)}<small>${n} ${plural(n,['element','elementy','elementów'])}</small></span></button>`;
    }).join(''));
    if(!items.length)return folderHtml+'<p class="il-empty">Brak elementów w tym widoku.</p>';
    if(s.list)return folderHtml+`<div class="il-table"><div class="il-card row"><b>Nazwa</b><b>Autor</b><b>Ostatnia edycja</b><b>Status</b>${icon('info')}</div>${items.map(r=>card(r,'row')).join('')}</div>`;
    const pins=items.filter(r=>r.meta.pinned&&!r.meta.trash);
    return group('Przypięte','pins',pins.map(r=>card(r,'pin')).join(''))+folderHtml+
      group(s.sort==='date'&&s.tab!==4?'Ostatnio edytowane':tabs[s.tab],'tiles',items.filter(r=>!pins.includes(r)).map(r=>card(r,'tile')).join(''));
  }
  function panel(i,r){
    const d=r.d,id=i.id,doc=r.type===1,link=r.type===3;
    const field=(k,v)=>`<div class="il-field"><span>${k}</span><span>${v}</span></div>`;
    const related=[];
    const relation=(label,name,action)=>related.push(`<button onclick="${action}">${label} · ${escHtml(name)}</button>`);
    for(const t of i.tasks||[])if(t===r.task||r.tasks?.has(t)||doc&&(d.taskId===t.id||t.materialDocs?.includes(d.did)||t.workElements?.some(w=>w.materialDocs?.includes(d.did))))
      relation('Zadanie',t.tytul||t.title,`openLinkedTaskFromDoc(${args(id,t.id)})`);
    if(doc){
      for(const v of i.votes||[])if(v.did===d.did)relation('Decyzja',v.title||v.question||r.title,`openVote(${args(id,v.id)})`);
      for(const m of i.meetings||[])if(m.agendaItems?.some(a=>a.documentId===d.did))relation('Spotkanie',m.title||m.name,`openMeetingPage('idea',${args(id,m.id)})`);
    }
    const others=doc?[...new Set([...(d.collaborators||[]),...r.versions.map(v=>v.by)].filter(x=>x&&x!==r.by))]:[];
    const download=doc?`sdExport(${args(id,d.did)})`:r.action;
    const open=link?`<a href="${escAttr(d.url)}" target="_blank" rel="noopener noreferrer">Otwórz</a>`:
      doc?`<button class="primary" onclick="${r.action}">${icon('external')}Otwórz</button>`:
      plainFile(d)?btn('read','Otwórz','external','','primary'):
      /^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,/i.test(d.img||d.data||d.dane)?btn('open','Otwórz','external','','primary'):'';
    const pending=i.votes?.some(v=>v.open&&v.kind==='doc-unadopt'&&v.did===d.did);
    return `<aside class="il-side">
      <div class="il-line">${badge(r)}<h2>${escHtml(r.title)}</h2>${btn('close','Zamknij podgląd','close','','only')}</div>
      ${preview(r)}
      <div class="il-actions">${open}${download?`<button onclick="${download}">${icon('download')}Pobierz</button>`:''}${btn('share','Udostępnij','share')}</div>
      ${field('Autor',escHtml(r.by||'—'))}${others.length?field('Współtwórcy',escHtml(others.join(', '))):''}
      ${field('Utworzono',date(r.created))}${field('Edytowano',date(r.edited))}${field('Status',r.status)}
      ${r.versions.length?`<details><summary>Historia wersji (${r.versions.length})</summary>${r.versions.slice().reverse().map(v=>field(escHtml(v.by||'—'),date(v.at||v.date)+' '+escHtml(v.reason||v.note))).join('')}</details>`:''}
      ${d.adopted?field('Uchwalono',date(d.adoptedDate)+` · ${d.adoptCount||1}× · Sekcje: ${d.adoptedSectionIds?.length||0}`)+(pending?'Trwa głosowanie nad obaleniem':editable(i)?`<button onclick="startDocUnadopt(${args(id,d.did)})">Wnioskuj o obalenie</button>`:''):''}
      ${related.length?'<h2>Powiązania</h2>'+related.join(''):''}
      ${editable(i)?`<div class="il-actions">${r.meta.trash?btn('trash','Przywróć'):btn('pin',r.meta.pinned?'Odepnij':'Przypnij','pin')+btn('trash','Do kosza')}</div>
      ${!r.meta.trash&&i.library?.folders?.length?`<label>Folder <select data-field="move"><option value="">Bez folderu</option>${i.library.folders.map(f=>option(f.id,f.title,r.meta.folder)).join('')}</select></label>`:''}`:''}
    </aside>`;
  }
  const option=(v,text,current)=>`<option value="${escAttr(v)}" ${v===current?'selected':''}>${escHtml(text)}</option>`;
  function render(i,form,files){
    const s=state(i),rows=entries(i,files),r=rows.find(x=>x.key===s.selected||x.aliases?.includes(s.selected));
    if(r)s.selected=r.key;
    s.rows=rows;
    const authors=[...new Set(rows.map(x=>x.by).filter(Boolean))].sort();
    return `<div class="il-library ${r?'split':''}" data-project="${i.id}">
      <div class="il-main">
        <div class="il-line"><h2>Dokumenty i pliki</h2>
          ${editable(i)?`<details class="il-add"><summary>${icon('plus')} Dodaj ${icon('down')}</summary><div>
            ${btn('doc','Utwórz dokument','doc')}${btn('newFolder','Utwórz folder','folder')}
            ${btn('upload','Prześlij pliki','upload')}<small>Możesz też przeciągnąć pliki na stronę</small>
            ${btn('link','Dodaj link','link')}${btn('import','Wybierz z biblioteki platformy','layers')}
          </div></details>`:''}
        </div>
        <div class="il-tabs">${tabs.map((t,n)=>btn('tab',t,'',n,n===s.tab?'active':'')).join('')}</div>
        <div class="il-tools">
          <label>${icon('search')}<input type="search" aria-label="Szukaj w bibliotece" placeholder="Szukaj w bibliotece…" value="${escAttr(s.q)}"></label>
          ${btn('filter','Filtry','filter','',s.author||s.filters?'active':'')}
          <select aria-label="Sortowanie" data-field="sort">${option('date','Ostatnia edycja ↓',s.sort)}${option('name','Nazwa A–Z',s.sort)}${option('author','Autor A–Z',s.sort)}</select>
          <div>${btn('grid','Siatka','grid','','only'+(!s.list?' active':''))}${btn('list','Lista','list','','only'+(s.list?' active':''))}</div>
        </div>
        ${s.filters?`<select aria-label="Autor" data-field="author"><option value="">Wszyscy autorzy</option>${authors.map(a=>option(a,a,s.author)).join('')}</select>`:''}
        ${form}<div data-results>${results(i,rows)}</div>
      </div>${r?panel(i,r):''}
    </div>`;
  }

  function create(i,act){
    const folder=act==='newFolder',link=act==='link';
    const title=folder?'Utwórz folder':link?'Dodaj link':'Wybierz z biblioteki platformy';
    appModal(`<form id="il-create"><h2>${title}</h2>
      ${folder||link?'<label>Nazwa<input name="title" maxlength="160" required></label>':
        `<select required name="source" aria-label="Plik"><option value="">${resourceLibraryDocuments.length?'Wybierz plik':'Biblioteka jest pusta'}</option>${resourceLibraryDocuments.map((f,n)=>option(String(n),f.name)).join('')}</select>`}
      ${link?'<label>Adres URL<input name="url" type="url" required pattern="https?://.+" placeholder="https://"></label>':''}
      <div><button type="button" onclick="closeAppModal()">Anuluj</button><button class="prop-btn">Dodaj</button></div></form>`);
    const form=document.getElementById('il-create');
    form.querySelector('input,select').focus();
    form.onsubmit=e=>{
      e.preventDefault();
      if(!editable(i))return;
      const data=new FormData(form),name=data.get('title')?.trim(),id=crypto.randomUUID();
      if((link||folder)&&!name)return toast('Podaj nazwę.','warn');
      const lib=i.library??={folders:[],links:[],meta:{}};
      const target=folder?lib.folders:link?lib.links:i.files;
      const file=resourceLibraryDocuments[Number(data.get('source'))];
      const row={id,title:name,by:MY_NAME,date:new Date().toISOString()};
      if(link)row.url=data.get('url');
      if(!link&&!folder)Object.assign(row,{name:file.name,title:file.name,data:file.data,mime:file.type,by:file.by||MY_NAME,date:file.createdAt||row.date,likes:0,reactions:{},comments:[]});
      target.push(row);
      if(!persistNow()){target.pop();return;}
      closeAppModal();
      select(i,folder?'':(link?'link:':'file:')+id);
      openIdea(i.id,true);
    };
  }
  function project(root){return ideas.find(i=>String(i.id)===root.dataset.project);}
  document.addEventListener('click',async e=>{
    const menu=document.querySelector('.il-add[open]');
    if(menu&&!menu.contains(e.target))menu.open=false;
    const b=e.target.closest('.il-library [data-il]');
    if(!b)return;
    const root=b.closest('.il-library'),i=project(root),s=state(i);
    const act=b.dataset.il,v=b.dataset.value,r=s.rows.find(x=>x.key===s.selected);
    if(act==='share'){
      const hash='#idea/'+i.id+'/dokumenty/'+(r.type===1?'doc/'+encodeURIComponent(r.d.did):'item/'+encodeURIComponent(r.key));
      const url=location.href.split('#')[0]+hash;
      try{await navigator.clipboard.writeText(url);toast('Skopiowano odnośnik.','ok');}catch{prompt('Skopiuj odnośnik',url);}
      return;
    }
    if(act==='read'){
      appModal(`<button onclick="closeAppModal()">Zamknij</button><h2>${escHtml(r.title)}</h2><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:65vh;overflow:auto">${escHtml(plainFile(r.d))}</pre>`);
      return;
    }
    if(act==='open'){
      const src=r.d.img||r.d.data||r.d.dane;
      appModal(`<button onclick="closeAppModal()">Zamknij</button>${src.startsWith('data:image/')?`<img style="width:100%" src="${escAttr(src)}" alt="">`:`<iframe title="Podgląd PDF" style="width:100%;height:70vh" src="${escAttr(src)}"></iframe>`}`);
      return;
    }
    if(act==='select')s.selected=v;
    else if(act==='close')s.selected='';
    else if(act==='grid'||act==='list')s.list=act==='list';
    else if(act==='filter')s.filters=!s.filters;
    else if(act==='tab')Object.assign(s,{tab:Number(v),folder:'',selected:''});
    else if(act==='folder')Object.assign(s,{folder:v,selected:''});
    else {
      if(!editable(i))return;
      if(menu)menu.open=false;
      if(act==='doc'||act==='upload'){
        select(i,'');i.docCreateMode='editor';
        return act==='doc'?startDocCreate(i.id):startFileCreate(i.id);
      }
      if(['newFolder','link','import'].includes(act))return create(i,act);
      if(act==='pin'||act==='trash'){
        const lib=i.library??={folders:[],links:[],meta:{}};
        const key=act==='pin'?'pinned':'trash';
        lib.meta[r.key]={...r.meta,[key]:!r.meta[key]};
        if(act==='trash')s.selected='';
        queuePersistence();
      }
    }
    const top=root.scrollTop;
    const form=root.querySelector(".doc-create-panel");
    openIdea(i.id,true);
    const next=document.querySelector('.il-library');
    if(next){
      next.scrollTop=top;
      if(form)next.querySelector(".doc-create-panel")?.replaceWith(form);
    }
  });
  document.addEventListener('input',e=>{
    if(!e.target.matches('.il-tools input'))return;
    const root=e.target.closest('.il-library'),i=project(root),s=state(i);
    s.q=e.target.value;
    root.querySelector('[data-results]').innerHTML=results(i,s.rows);
  });
  document.addEventListener('change',e=>{
    if(!e.target.matches('.il-library select[data-field]'))return;
    const i=project(e.target.closest('.il-library')),s=state(i),field=e.target.dataset.field;
    if(field==='move'){
      if(!editable(i))return;
      i.library.meta[s.selected]={...s.rows.find(r=>r.key===s.selected)?.meta,folder:e.target.value};
      queuePersistence();
    }else s[field]=e.target.value;
    openIdea(i.id,true);
  });
  for(const event of ['dragover','drop'])document.addEventListener(event,async e=>{
    const root=e.target.closest('.il-library');
    if(!root||!e.dataTransfer.types.includes('Files')||e.target.matches('input[type=file]'))return;
    e.preventDefault();
    const i=project(root);
    if(event!=='drop'||!editable(i))return;
    await upload(i,[...e.dataTransfer.files]);
  });
  async function upload(i,files,{desc='',wip=true}={}){
    if(!editable(i))return;
    let count=0;
    for(const f of files){
      if(f.size>BOARD_POST_DOCUMENT_FILE_LIMIT){toast('Za duży plik: '+f.name,'warn');continue;}
      const data=await fileAsData(f);
      if(!data||!editable(i))continue;
      i.files.push({id:crypto.randomUUID(),title:f.name,name:f.name,desc,by:MY_NAME,date:new Date().toISOString(),data,mime:f.type,wip,likes:0,reactions:{},comments:[]});
      if(!persistNow()){i.files.pop();break;}
      count++;
      i.log.push({text:MY_NAME+' dodaje plik: '+f.name,date:TODAY,time:NOW_TIME(),type:'plik'});
      maybeNotify(i,'Nowy plik: '+f.name);
    }
    if(!count)return;
    i.docCreate=false;
    queuePersistence();
    const root=document.querySelector('.il-library');
    if(root&&project(root)===i){select(i,'');openIdea(i.id,true);}
  }
  return {render,select,upload};
})();
