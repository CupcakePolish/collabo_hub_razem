const ideaLibrary=(()=>{
  const views=new WeakMap();
  const args=(...values)=>values.map(v=>escAttr(JSON.stringify(v))).join(',');
  const tabs=['Wszystkie','Dokumenty','Pliki','Linki','Kosz'];
  function state(i){
    if(!views.has(i))views.set(i,{checked:new Set(),tab:0,q:'',folder:'',author:'',sort:'date',selected:'',list:false});
    return views.get(i);
  }
  function select(i,key){
    Object.assign(state(i),{selected:key,tab:i.library?.meta?.[key]?.trash?4:0,folder:meta(i,key).folder||'',q:'',author:''});
  }
  const editable=i=>!projectWorkLocked(i)&&(isActiveProjectMember(i)||(isPrivateIdeaDraft(i)&&canOpenPrivateIdeaDraft(i)));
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
  const library=i=>i.library??={folders:[],links:[],meta:{}};
  const folders=i=>i.library?.folders||[];
  const folderBy=(i,id)=>folders(i).find(f=>f.id===id);
  const fk=f=>'folder:'+f.id;
  const meta=(i,key)=>i.library?.meta?.[key]||{};
  function path(i,id){
    const chain=[];
    for(let f=folderBy(i,id);f&&!chain.includes(f);f=folderBy(i,f.parent))chain.unshift(f);
    return chain;
  }
  function rule(i,key){
    const f=folders(i).find(x=>fk(x)===key);
    for(const k of [key,...path(i,f?f.parent:meta(i,key).folder).reverse().map(fk)]){
      if(meta(i,k).managers)return {source:k,names:meta(i,k).managers};
    }
    return {source:'',names:null};
  }
  const manage=(i,key)=>editable(i)&&(!rule(i,key).names||rule(i,key).names.includes(MY_NAME));
  const destination=(i,id)=>!id?editable(i):!!folderBy(i,id)&&!meta(i,'folder:'+id).trash&&manage(i,'folder:'+id);
  function place(i,key,folder=state(i).folder){
    if(folder&&destination(i,folder))library(i).meta[key]={folder};
  }
  function applyRule(i,v){
    const data=library(i),key=v.libraryKey;
    if(!key)return;
    data.meta[key]={...meta(i,key),managers:v.libraryManagers};
  }
  function access(i,key,r){
    const {source,names}=rule(i,key),team=participantsOf(i);
    const members=names?team.filter(n=>names.includes(n)):team;
    const origin=source===key?'Wyjątek zatwierdzony przez zespół':source?'Dziedziczone z folderu „'+folderBy(i,source.slice(7))?.title+'”':'Dziedziczone z pomysłu';
    const locked=projectWorkLocked(i),draft=isPrivateIdeaDraft(i);
    const edit=locked?'Projekt tylko do odczytu':r?.type===1?
      (r.d.frozen||r.d.adopted?'Dokument zablokowany':'Aktywni uczestnicy zgodnie z prawem do edycji sekcji i przydziałem pióra'):
      r?.task?'Zgodnie z zasadami zadania':r?.type===2?'Plik do pobrania, bez edycji treści': 'Zgodnie z zasadami zarządzania';
    return `<section class="il-access"><h3>Dostęp</h3><p>${escHtml(origin)}</p>
      <p><b>Podgląd</b> · ${draft?'Właściciel szkicu':'Osoby z dostępem do pomysłu'}</p>
      <p><b>Edycja</b> · ${escHtml(edit)}</p>
      <p><b>Zarządzanie w bibliotece</b> · ${locked?'Zablokowane':draft?'Właściciel szkicu':escHtml(members.join(', ')||'Brak aktywnych uczestników')}</p>
      <small>Skopiowanie linku nie zmienia dostępu.</small></section>`;
  }
  function dialog(title,body,submit,save='Zapisz'){
    appModal(`<form id="il-create"><h2>${escHtml(title)}</h2>${body}<div><button type="button" onclick="closeAppModal()">Anuluj</button>
      ${submit?`<button class="prop-btn">${save}</button>`:''}</div></form>`);
    const form=document.getElementById('il-create');
    form.onsubmit=e=>{e.preventDefault();if(submit)submit(new FormData(form));};
  }
  function permissions(i,key,title,r){
    const existing=i.votes?.find(v=>v.open&&v.libraryKey===key);
    const propose=editable(i)&&!isPrivateIdeaDraft(i)&&!existing;
    const names=meta(i,key).managers;
    const options=participantsOf(i).map(n=>`<label><input type="checkbox" name="person" value="${escAttr(n)}" ${names?.includes(n)?'checked':''}>${escHtml(n)}</label>`).join('');
    dialog(title,access(i,key,r)+(existing?'<p>Trwa głosowanie nad dostępem.</p>':propose?`<fieldset><legend>Zasady zarządzania</legend>
      <select name="mode"><option value="inherit">Dziedzicz zasady</option><option value="custom" ${names?'selected':''}>Tylko wybrane osoby</option></select>${options}</fieldset>`:''),propose?data=>{
      if(!editable(i)||(i.votes??=[]).some(v=>v.open&&v.libraryKey===key))return;
      const people=data.get('mode')==='custom'?data.getAll('person'):null;
      if(people&&!people.length)return toast('Wybierz osoby zarządzające.','warn');
      const id='v'+crypto.randomUUID();
      const prop='Biblioteka · Zarządzanie „'+title+'” — '+(people?.join(', ')||'dziedziczenie zasad');
      i.votes.push({id,prop,kind:'library-access',libraryKey:key,libraryManagers:people,proposedBy:MY_NAME,yes:0,no:0,open:true,date:TODAY,deadline:DEADLINE(),reasons:[]});
      closeAppModal();notifyVote(i);queuePersistence();openVote(i.id,id);
    }:null,'Poddaj pod głosowanie');
  }
  const more=(key,title)=>`<button class="il-more" data-il="more" data-value="${escAttr(key)}" aria-label="Opcje: ${escAttr(title)}">⋯</button>`;
  function displayName(r){
    return r.duplicate?r.title+' · '+r.duplicate:r.title;
  }
  function removed(m){
    if(!m.trash)return '';
    return `<small>Usunięto · ${escHtml(m.deletedBy||'Brak informacji o autorze')} · ${date(m.deletedAt)}</small>`;
  }
  function nav(i){
    const s=state(i),chain=path(i,s.folder);
    return `<nav class="il-path" aria-label="Ścieżka folderu">${btn('folder','Biblioteka')}${chain.map(f=>' › '+btn('folder',f.title,'',f.id)).join('')}${chain.length?more(fk(chain.at(-1)),chain.at(-1).title):''}</nav>`;
  }
  function folderCards(i){
    const s=state(i),trash=s.tab===4;
    return folders(i).filter(f=>trash?meta(i,fk(f)).trash:(f.parent||'')===s.folder&&!meta(i,fk(f)).trash).map(f=>{
      const n=folders(i).filter(x=>x.parent===f.id&&!meta(i,fk(x)).trash).length+s.rows.filter(r=>r.meta.folder===f.id&&!r.meta.trash).length;
      return `<div class="il-item"><button data-il="${trash?'more':'folder'}" data-value="${escAttr(trash?fk(f):f.id)}" data-color="${Number(f.color)||0}">${icon('folder')}<span>${escHtml(f.title)}${trash?removed(meta(i,fk(f))):`<small>${n} ${plural(n,['element','elementy','elementów'])}</small>`}</span></button>${more(fk(f),f.title)}</div>`;
    }).join('');
  }
  function history(r){
    return `<details class="il-history"><summary>Historia wersji (${r.versions.length})</summary>${r.versions.slice().reverse().map(v=>`<p>${escHtml(v.by)} · ${date(v.at||v.date)}<br>${escHtml(v.reason||v.note)}</p>`).join('')||'<p>Brak wcześniejszych wersji.</p>'}</details>`;
  }
  function actions(i,key){
    const s=state(i),f=folders(i).find(x=>fk(x)===key),r=s.rows.find(x=>x.key===key);
    if(!f&&!r)return;
    const title=f?f.title:displayName(r),deleted=meta(i,key).trash;
    const option=(a,t)=>btn(a,t,'',key);
    const commands=manage(i,key)?deleted?option('restore','Przywróć'):
      option('rename','Zmień nazwę')+(f?option('color','Zmień kolor'):'')+option('move','Przenieś')+option('remove',f?'Usuń folder':'Do kosza'):'';
    appModal(`<div class="il-library il-menu" data-project="${i.id}"><div class="il-line"><h2>${escHtml(title)}</h2><button onclick="closeAppModal()" aria-label="Zamknij">×</button></div>
      ${commands}${option('permissions',f?'Uprawnienia':'Dostęp')}
${r?option('share','Kopiuj link')+history(r):access(i,key)}</div>`);
  }
  function operate(i,act,key){
    const s=state(i),lib=library(i),f=folderBy(i,key.startsWith('folder:')?key.slice(7):null);
    const batch=!key,rows=s.rows.filter(x=>batch?s.checked.has(x.key):x.key===key);
    const r=rows[0],title=f?.title||r?.title;
    if(!f&&!r)return;
    if(act==='permissions')return permissions(i,key,title,r);
    const keys=f?[key]:rows.map(x=>x.key);
    const allowed=()=>keys.every(k=>manage(i,k));
    if(!allowed())return;
    const finish=()=>{
      closeAppModal();s.checked.clear();s.selected='';
      if(meta(i,'folder:'+s.folder).trash)s.folder=f?.parent||'';
      queuePersistence();openIdea(i.id,true);
    };
    const patch=(k,change)=>{lib.meta[k]={...meta(i,k),...change};};
    if(act==='rename'){
      if(r?.type===1)return openDocRename(i.id,r.d.did);
      return dialog('Zmień nazwę',`<input aria-label="Nazwa" name="name" value="${escAttr(title)}" maxlength="160" required>`,data=>{
        const name=data.get('name').trim();
        if(!name||!allowed())return;
        if(f)f.title=name;
        else{
          if(!r.task)r.d.title=name;
          patch(key,{alias:r.task?name:undefined,history:[...(r.meta.history||[]),{by:MY_NAME,at:new Date().toISOString(),note:title+' → '+name}]});
        }
        finish();
      });
    }
    if(act==='color'&&f)return dialog('Zmień kolor',`<select name="color">${['Fioletowy','Niebieski','Zielony','Żółty','Różowy'].map((name,n)=>option(String(n+1),name,String(f.color))).join('')}</select>`,data=>{
      if(allowed()){f.color=Number(data.get('color'));finish();}
    });
    const children=f?folders(i).filter(x=>path(i,x.id).includes(f)):[];
    const nested=f?s.rows.filter(x=>path(i,x.meta.folder).includes(f)):[];
    const tree=[...children.map(fk),...nested.map(x=>x.key)];
    if(act==='move'){
      const options=folders(i).filter(x=>!children.includes(x)&&destination(i,x.id)).map(x=>option(x.id,path(i,x.id).map(a=>a.title).join(' › '),f?.parent||r?.meta.folder)).join('');
      return dialog('Przenieś do folderu',`<select name="target"><option value="">Biblioteka</option>${options}</select><small>Elementy bez wyjątków odziedziczą zasady folderu docelowego.</small>`,data=>{
        const dest=data.get('target');
        if(!allowed()||!destination(i,dest)||children.some(x=>x.id===dest)||!tree.every(k=>manage(i,k)))return toast('Brak dostępu do przeniesienia zawartości.','warn');
        if(f)f.parent=dest;else rows.forEach(x=>patch(x.key,{folder:dest}));
        finish();
      },'Przenieś');
    }
    if(act==='restore'){
      const group=meta(i,key).group;
      const restore=new Set(keys);
      if(f&&group)for(const k of tree)if(meta(i,k).group===group)restore.add(k);
      for(const x of path(i,f?f.parent:r.meta.folder))if(meta(i,fk(x)).trash)restore.add(fk(x));
      if(![...restore].every(k=>manage(i,k)))return toast('Brak dostępu do przywrócenia całej ścieżki.','warn');
      for(const k of restore)patch(k,{trash:false,group:null,deletedAt:null,deletedBy:null});
      return finish();
    }
    if(act!=='remove')return;
    const affected=f?nested.filter(x=>!x.meta.trash):rows;
    const warnings=affected.map(x=>{
      const refs=relations(i,x).map(a=>escHtml(a.label+' · '+a.name));
      return refs.length?`<p><b>${escHtml(displayName(x))}</b><br>${refs.join('<br>')}</p>`:'';
    }).join('');
    dialog(f?'Usuń folder „'+title+'”':'Do kosza · '+rows.length,`${f?'<select name="mode"><option value="keep">Zachowaj zawartość w folderze nadrzędnym</option><option value="tree">Przenieś folder z zawartością do kosza</option></select>':rows.map(x=>escHtml(displayName(x))).join(', ')}
      ${warnings?'<strong>Powiązania pozostaną dostępne</strong>'+warnings:''}`,data=>{
      if(!allowed()||!tree.every(k=>manage(i,k)))return toast('Brak dostępu do całej zawartości.','warn');
      if(f&&data.get('mode')==='keep'){
        children.filter(x=>x.parent===f.id).forEach(x=>x.parent=f.parent||'');
        nested.filter(x=>x.meta.folder===f.id).forEach(x=>patch(x.key,{folder:f.parent||''}));
      }else keys.push(...tree);
      const change={trash:true,deletedBy:MY_NAME,deletedAt:new Date().toISOString(),group:crypto.randomUUID()};
      for(const k of keys)if(!meta(i,k).trash)patch(k,change);
      finish();
    },'Do kosza');
  }
  function entries(i,taskFiles){
    const rows=[];
    function add(key,type,d,action,task,title){
      const ext=(d.name||d.nazwa||title||'').match(/\.([a-z0-9]{1,6})$/i)?.[1]?.toUpperCase();
      const versions=[...(meta(i,key).history||[]),...(d.versions||[]),...(d.sections||[]).flatMap(s=>s.versions||[])];
      const by=d.by||d.kto||d.osoba||'';
      const created=d.createdAt||d.date||d.kiedy;
      const edited=[created,d.updatedAt,d.editedAt,d.adoptedDate,...versions.map(v=>v.at||v.date),...(d.sections||[]).map(s=>s.lastSaved||s.updatedAt)].filter(Boolean).sort((a,b)=>stamp(b)-stamp(a))[0];
      const status=type===1?(d.adopted?'Uchwalony':d.voting?'W głosowaniu':'Roboczy'):task?'Załączony':type===3?'Link':d.wip?'Roboczy':'Końcowy';
      rows.push({key,type,d,task,action,versions,by,created,edited,status,title:meta(i,key).alias||title||d.title||d.name||'Bez nazwy',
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
    const s=state(i);
    const items=rows.filter(r=>!!r.meta.trash===(s.tab===4)&&(!s.tab||s.tab===4||r.type===s.tab)&&(s.tab===4||s.q.trim()&&!s.folder||(r.meta.folder||'')===s.folder)&&(!s.author||r.by===s.author)&&
      [r.title,r.by,r.d.desc,r.d.url,r.d.name,r.task?.tytul].join(' ').toLowerCase().includes(s.q.trim().toLowerCase()));
    items.sort((a,b)=>s.sort==='name'?a.title.localeCompare(b.title,'pl'):s.sort==='author'?a.by.localeCompare(b.by,'pl'):stamp(b.edited)-stamp(a.edited));
    function card(r,mode){
      const list=mode==='row',pin=mode==='pin';
      const source=r.task?.tytul||r.task?.title||path(i,r.meta.folder).map(f=>f.title).join(' › ')||'Biblioteka';
      const context=r.duplicate||r.task||s.q?source:'';
      const check=manage(i,r.key)&&!r.meta.trash?`<input type="checkbox" class="il-check" aria-label="Zaznacz: ${escAttr(r.title)}" value="${escAttr(r.key)}" ${s.checked.has(r.key)?'checked':''}>`:'';
      return `<div class="il-item">${check}<button type="button" class="il-card ${mode} ${s.selected===r.key?'chosen':''}" data-il="select" data-value="${escAttr(r.key)}">
        ${pin?icon('pin'):list?'':preview(r)}
        <span class="il-name">${badge(r)}<span><strong title="${escAttr(r.title)}">${escHtml(r.title)}</strong>${r.duplicate?`<small title="${escAttr(r.duplicate)}">${escHtml(r.duplicate)}</small>`:''}${context?`<small title="${escAttr(source)}">${escHtml(context)}</small>`:''}${removed(r.meta)}${list?'':`<small>${r.by?escHtml(r.by)+' · ':''}${date(r.edited)}</small>`}</span></span>
        ${list?`<span>${escHtml(r.by||'—')}</span><span>${date(r.edited)}</span><span><em data-state="${r.status}">${r.status}</em></span>`:''}</button>${more(r.key,r.title)}</div>`;
    }
    const group=(title,cls,html)=>html?`<h3>${title}</h3><div class="il-group ${cls}">${html}</div>`:'';
    const bulk=s.checked.size?`<div class="il-actions"><strong>Zaznaczono: ${s.checked.size}</strong>${btn('move','Przenieś')}${btn('remove','Do kosza')}${btn('clear','Odznacz')}</div>`:'';
    const tiles=group('Foldery','folders',folderCards(i));
    const folderHtml=bulk+tiles;
    if(!items.length&&tiles)return folderHtml;
    if(!items.length)return folderHtml+'<p class="il-empty">Brak elementów w tym widoku.</p>';
    if(s.list)return folderHtml+`<div class="il-table"><div class="il-card row"><b>Nazwa</b><b>Autor</b><b>Ostatnia edycja</b><b>Status</b>${icon('info')}</div>${items.map(r=>card(r,'row')).join('')}</div>`;
    const pins=items.filter(r=>r.meta.pinned&&!r.meta.trash);
    return bulk+group('Przypięte','pins',pins.map(r=>card(r,'pin')).join(''))+tiles+
      group(s.sort==='date'&&s.tab!==4?'Ostatnio edytowane':tabs[s.tab],'tiles',items.filter(r=>!pins.includes(r)).map(r=>card(r,'tile')).join(''));
  }
  function relations(i,r){
    const d=r.d,id=i.id,doc=r.type===1;
    const related=[];
    const relation=(label,name,action)=>related.push({label,name,action});
    for(const t of i.tasks||[])if(t===r.task||r.tasks?.has(t)||doc&&(d.taskId===t.id||t.materialDocs?.includes(d.did)||t.workElements?.some(w=>w.materialDocs?.includes(d.did))))
      relation('Zadanie',t.tytul||t.title,`openLinkedTaskFromDoc(${args(id,t.id)})`);
    if(doc){
      for(const v of i.votes||[])if(v.did===d.did||v.libraryKey===r.key)relation('Decyzja',v.prop||v.title||v.question||r.title,`openVote(${args(id,v.id)})`);
      for(const m of i.meetings||[])if(m.agendaItems?.some(a=>a.documentId===d.did))relation('Spotkanie',m.title||m.name,`openMeetingPage('idea',${args(id,m.id)})`);
    }
    return related;
  }
  function panel(i,r){
    const d=r.d,id=i.id,doc=r.type===1,link=r.type===3;
    const field=(k,v)=>`<div class="il-field"><span>${k}</span><span>${v}</span></div>`;
    const related=relations(i,r).map(({label,name,action})=>`<button onclick="${action}">${label} · ${escHtml(name)}</button>`);
    const others=doc?[...new Set([...(d.collaborators||[]),...r.versions.map(v=>v.by)].filter(x=>x&&x!==r.by))]:[];
    const download=doc?`sdExport(${args(id,d.did)})`:r.action;
    const open=link?`<a href="${escAttr(d.url)}" target="_blank" rel="noopener noreferrer">Otwórz</a>`:
      doc?`<button class="primary" onclick="${r.action}">${icon('external')}Otwórz</button>`:
      plainFile(d)?btn('read','Otwórz','external','','primary'):
      /^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,/i.test(d.img||d.data||d.dane)?btn('open','Otwórz','external','','primary'):'';
    const pending=i.votes?.some(v=>v.open&&v.kind==='doc-unadopt'&&v.did===d.did);
    return `<aside class="il-side">
      <div class="il-line">${badge(r)}<h2>${escHtml(r.title)}</h2>${btn('close','Zamknij podgląd','close','','only')}</div>
      ${r.duplicate?`<small>${escHtml(r.duplicate)}</small>`:''}
      ${preview(r)}${removed(r.meta)}
      <div class="il-actions">${open}${download?`<button onclick="${download}">${icon('download')}Pobierz</button>`:''}${btn('share','Kopiuj link','share',r.key)}</div>
      ${field('Autor',escHtml(r.by||'—'))}${others.length?field('Współtwórcy',escHtml(others.join(', '))):''}
      ${field('Utworzono',date(r.created))}${field('Edytowano',date(r.edited))}${field('Status',r.status)}
      ${history(r)}${access(i,r.key,r)}
      ${d.adopted?field('Uchwalono',date(d.adoptedDate)+` · ${d.adoptCount||1}× · Sekcje: ${d.adoptedSectionIds?.length||0}`)+(pending?'Trwa głosowanie nad obaleniem':editable(i)?`<button onclick="startDocUnadopt(${args(id,d.did)})">Wnioskuj o obalenie</button>`:''):''}
      ${related.length?'<h2>Powiązania</h2>'+related.join(''):''}
      <div class="il-actions">${btn('permissions','Dostęp','',r.key)}
        ${manage(i,r.key)?r.meta.trash?btn('restore','Przywróć','',r.key):btn('pin',r.meta.pinned?'Odepnij':'Przypnij','pin')+btn('rename','Zmień nazwę','',r.key)+btn('move','Przenieś','',r.key)+btn('remove','Do kosza','',r.key):''}</div>
    </aside>`;
  }
  const option=(v,text,current)=>`<option value="${escAttr(v)}" ${v===current?'selected':''}>${escHtml(text)}</option>`;
  function render(i,form,files){
    const s=state(i),rows=entries(i,files),r=rows.find(x=>x.key===s.selected||x.aliases?.includes(s.selected));
    if(r)s.selected=r.key;
    s.rows=rows;
    const counts=new Map();
    for(const x of rows)counts.set(x.title,(counts.get(x.title)||0)+1);
    const seen=new Map();
    for(const x of rows){
      if(counts.get(x.title)<2)continue;
      const n=(seen.get(x.title)||0)+1;
      seen.set(x.title,n);
      const excerpt=(plainFile(x.d)||x.d.desc||x.d.url||'').trim().replace(/\s+/g,' ').slice(0,74);
      x.duplicate=n+' z '+counts.get(x.title)+(excerpt?' · '+excerpt:'');
    }
    if(s.folder&&(!folderBy(i,s.folder)||meta(i,'folder:'+s.folder).trash))s.folder='';
    for(const key of s.checked)if(!rows.some(x=>x.key===key&&!x.meta.trash&&manage(i,key)))s.checked.delete(key);
    const authors=[...new Set(rows.map(x=>x.by).filter(Boolean))].sort();
    return `<div class="il-library ${r?'split':''}" data-project="${i.id}">
      <div class="il-main">
        <div class="il-line"><h2>Biblioteka</h2>
          ${s.tab!==4&&destination(i,s.folder)?`<details class="il-add"><summary>${icon('plus')} Dodaj ${icon('down')}</summary><div>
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
        ${s.tab!==4?nav(i):''}${form}<div data-results>${results(i,rows)}</div>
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
      const parent=state(i).folder;
      if(!destination(i,parent))return;
      if(folder){row.parent=parent;row.color=1+lib.folders.length%5;}
      const key=(link?'link:':'file:')+id;
      if(!folder)place(i,key,parent);
      target.push(row);
      if(!persistNow()){target.pop();delete lib.meta[key];return;}
      closeAppModal();
      select(i,folder?'':key);state(i).folder=parent;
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
    const act=b.dataset.il,v=b.dataset.value,r=s.rows.find(x=>x.key===(act==='share'?v:s.selected));
    if(act==='more')return actions(i,v);
    if(['rename','color','permissions','move','remove','restore'].includes(act))return operate(i,act,v);
    if(['tab','folder','clear'].includes(act))s.checked.clear();
    if(act==='clear'){openIdea(i.id,true);return;}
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
    else if(act==='tab')Object.assign(s,{tab:Number(v),folder:Number(v)===4?'':s.folder,selected:''});
    else if(act==='folder')Object.assign(s,{folder:v,selected:'',q:'',author:''});
    else {
      if(!editable(i))return;
      if(menu)menu.open=false;
      if(act==='doc'||act==='upload'){
        Object.assign(s,{tab:0,selected:'',q:'',author:''});i.docCreateMode='editor';
        return act==='doc'?startDocCreate(i.id):startFileCreate(i.id);
      }
      if(['newFolder','link','import'].includes(act))return create(i,act);
      if(act==='pin'&&manage(i,r.key)){
        library(i).meta[r.key]={...r.meta,pinned:!r.meta.pinned};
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
    s.checked.clear();s.q=e.target.value;
    root.querySelector('[data-results]').innerHTML=results(i,s.rows);
  });
  document.addEventListener('change',e=>{
    if(e.target.matches('.il-check')){
      const root=e.target.closest('.il-library'),i=project(root),s=state(i);
      if(e.target.checked)s.checked.add(e.target.value);else s.checked.delete(e.target.value);
      root.querySelector('[data-results]').innerHTML=results(i,s.rows);
      return;
    }
    if(!e.target.matches('.il-library select[data-field]'))return;
    const i=project(e.target.closest('.il-library')),s=state(i);
    s[e.target.dataset.field]=e.target.value;
    s.checked.clear();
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
    const parent=state(i).folder;
    if(state(i).tab===4||!destination(i,parent))return;
    let count=0;
    for(const f of files){
      if(f.size>BOARD_POST_DOCUMENT_FILE_LIMIT){toast('Za duży plik: '+f.name,'warn');continue;}
      const data=await fileAsData(f);
      if(!data||!destination(i,parent))continue;
      i.files.push({id:crypto.randomUUID(),title:f.name,name:f.name,desc,by:MY_NAME,date:new Date().toISOString(),data,mime:f.type,wip,likes:0,reactions:{},comments:[]});
      const key='file:'+i.files.at(-1).id;
      place(i,key,parent);
      if(!persistNow()){i.files.pop();delete library(i).meta[key];break;}
      count++;
      i.log.push({text:MY_NAME+' dodaje plik: '+f.name,date:TODAY,time:NOW_TIME(),type:'plik'});
      maybeNotify(i,'Nowy plik: '+f.name);
    }
    if(!count)return;
    i.docCreate=false;
    queuePersistence();
    const root=document.querySelector('.il-library');
    if(root&&project(root)===i){select(i,'');state(i).folder=parent;openIdea(i.id,true);}
  }
  return {render,select,upload,place,applyRule,manage,current:i=>state(i).folder};
})();
