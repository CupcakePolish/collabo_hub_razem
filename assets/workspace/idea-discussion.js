const discussionDesk=(()=>{
  const paths={
    pin:'M14 3l7 7-2 2-1-1-5 5v4l-9-9h4l5-5-1-1zM8 16l-6 6',
    arrow:'m9 5 7 7-7 7',all:'M3 4h18v13H8l-5 4z',unread:'M2 5h20v14H2zM2 5l10 8L22 5',
    saved:'M5 3h14v18l-7-5-7 5z',przeglad:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
    zadania:'M4 4h16v16H4zM8 12l3 3 5-6',budzet:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',
    glosowania:'M12 3v17M6 21h12M3 6h18M6 6l-4 9h8zM18 6l-4 9h8z',spotkania:'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',dokumenty:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
    search:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15 15l6 6'
  };
  const icon=k=>k==='mentions'?'<span class="desk-at">@</span>':`<svg class="desk-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.all}"/></svg>`;
  function toggle(nav){
    const expanded=nav.classList.contains('discussion-expanded');
    return `<div class="idea-nav-tools">
      <button type="button" class="desk-toggle" aria-expanded="${expanded}" aria-label="${expanded?'Zwiń':'Rozwiń'} menu pomysłu" onclick="discussionDesk.expand(this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M16 4v16"/></svg>
      </button>
      <input type="search" aria-label="Szukaj w zakładkach" placeholder="Szukaj w zakładkach…" autocomplete="off" oninput="discussionDesk.searchTabs(this)" onkeydown="discussionDesk.tabKey(event,this)">
    </div><small class="idea-nav-empty" role="status" hidden>Brak pasujących zakładek.</small>`;
  }
  function searchTabs(input){
    const nav=input.closest('nav');
    const normalize=value=>value.toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ł','l').trim();
    const query=normalize(input.value);
    let count=0;
    for(const button of nav.querySelectorAll('.idea-section-link')){
      button.hidden=!normalize(button.textContent).includes(query);
      if(!button.hidden)count++;
    }
    nav.querySelector('.idea-nav-empty').hidden=!!count;
  }
  function tabKey(event,input){
    const nav=input.closest('nav'),first=nav.querySelector('.idea-section-link:not([hidden])');
    if(event.key==='Escape'){
      event.preventDefault();
      if(input.value){input.value='';searchTabs(input);}
      else expand(nav.querySelector('.desk-toggle'));
    }else if(first&&['Enter','ArrowDown'].includes(event.key)){
      event.preventDefault();
      if(event.key==='Enter')first.click();else first.focus();
    }
  }
  function expand(button){
    const nav=button.closest('nav'),expanded=nav.classList.toggle('discussion-expanded');
    const input=button.nextElementSibling;
    input.value='';searchTabs(input);
    button.setAttribute('aria-expanded',String(expanded));
    button.setAttribute('aria-label',(expanded?'Zwiń':'Rozwiń')+' menu pomysłu');
    if(expanded)input.focus();else button.focus();
  }
  const bookmark=(c,m)=>JSON.stringify([c.key,m.id,m.at,m.by]);
  const badge=n=>n?`<b class="desk-count">${n}</b>`:'';
  function filter(idea,rows){
    const saved=discussionPreferences().bookmarks||{};
    const groups={all:[],unread:[],mentions:[],saved:[]},counts={unread:0,mentions:0};
    const mention='@'+MY_NAME.split(' ')[0].toLocaleLowerCase('pl');
    const mentionsMe=m=>String(m.text||m.tekst||'').toLocaleLowerCase('pl').includes(mention);
    for(const row of rows){
      const c=ideaWorkspaceContact(idea,row);
      const messages=row.contact?discoverChatMessages(c):ideaThreadMessages(row);
      if(row.section!=='przeglad'&&!messages.length)continue;
      const posts=messages.flatMap(m=>[m,...(m.discussionReplies||[])]);
      const unread=posts.filter(m=>discussionMessageUnread(m));
      row.unread=unread.length;
      counts.unread+=row.unread;
      counts.mentions+=unread.filter(mentionsMe).length;
      groups.all.push(row);
      if(row.unread)groups.unread.push(row);
      if(posts.some(mentionsMe))groups.mentions.push(row);
      if(messages.some(m=>saved[bookmark(c,m)]))groups.saved.push(row);
    }
    const current=Object.hasOwn(groups,ideaDiscussionUI.filter)?ideaDiscussionUI.filter:'all';
    const html='<div class="desk-views">'+Object.entries({all:'Wszystkie wątki',unread:'Nieprzeczytane',mentions:'Wzmianki',saved:'Zapisane'}).map(([k,label])=>
      `<button type="button" aria-pressed="${current===k}" onclick="ideaDiscussionUI.filter='${k}';openIdea(${idea.id},true)">${icon(k)}${label}${badge(counts[k])}</button>`).join('')+'</div>';
    return {rows:groups[current],html};
  }
  function updateBadge(element,count){
    element.querySelector(':scope > .desk-count')?.remove();
    const arrow=element.querySelector(':scope > svg:last-child');
    if(arrow)arrow.insertAdjacentHTML('beforebegin',badge(count));
    else element.insertAdjacentHTML('beforeend',badge(count));
  }
  function favorite(button){
    const prefs=discussionPreferences(),key=button.dataset.key;
    const ids=new Set(prefs.favoriteChannels||[]);
    if(ids.has(key))ids.delete(key);else ids.add(key);
    prefs.favoriteChannels=[...ids];
    saveDiscussionPreferences(prefs);
    rememberDiscussionSidebar();
    openIdea(Number(ideaDiscussionUI.ideaId),true);
  }
  function tree(idea,rows){
    const favorites=new Set(discussionPreferences().favoriteChannels||[]);
    const key=row=>ideaWorkspaceContact(idea,row).key;
    const channels=rows.filter(r=>r.section==='przeglad');
    const sum=list=>list.reduce((n,r)=>n+r.unread,0);
    const line=(row,title=row.title)=>{
      const channel=row.section==='przeglad',fav=favorites.has(key(row));
      return `<div class="idw-thread-line"><button type="button" data-thread-id="${escAttr(row.id)}" class="idw-thread${String(row.id)===ideaDiscussionUI.selectedId?' on':''}${row.unread?' idc-has-unread':''}" onclick="setIdeaDiscussionThread(${idea.id},this.dataset.threadId)">${icon(channel?'przeglad':'all')}<span><b>${escHtml(title)}</b></span>${badge(row.unread)}</button>
        ${channel?`<button type="button" class="desk-fav" data-key="${escAttr(key(row))}" aria-label="${fav?'Usuń z ulubionych':'Dodaj do ulubionych'}: ${escAttr(title)}" aria-pressed="${fav}" onclick="discussionDesk.favorite(this)">${icon('star')}</button>`:''}</div>`;
    };
    const filtering=!!ideaDiscussionUI.search.trim()||ideaDiscussionUI.filter!=='all';
    const branch=(id,title,symbol,list,content)=>{
      const open=filtering?list.length>0:!!ideaDiscussionUI.branches?.[id];
      return `<details data-branch="${escAttr(id)}" ${open?'open':''} ontoggle="if(!ideaDiscussionUI.search.trim()&&ideaDiscussionUI.filter==='all')(ideaDiscussionUI.branches??={})[this.dataset.branch]=this.open"><summary>${icon(symbol)}<span>${escHtml(title)}</span>${badge(sum(list))}${icon('arrow')}</summary>${content||'<small>Brak rozmów</small>'}</details>`;
    };
    const linked=[['zadania','Zadania'],['dokumenty','Dokumenty'],['budzet','Zasoby'],['glosowania','Decyzje'],['spotkania','Spotkania'],['zespol','Zespół']];
    const sections=linked.map(([section,label])=>{
      const list=rows.filter(r=>r.section===section);
      if(!list.length&&(filtering||section==='zespol'))return '';
      let content='';
      if(['zadania','dokumenty'].includes(section)){
        const parents=new Map();
        for(const row of list){
          if(!parents.has(row.sourceId))parents.set(row.sourceId,[]);
          parents.get(row.sourceId).push(row);
        }
        for(const [id,threads] of parents){
          const title=threads[0].parentTitle;
          content+=section==='zadania'&&threads.length===1?line(threads[0],title):branch(section+':'+id,title,section,threads,threads.map(r=>line(r)).join(''));
        }
      }else content=list.map(r=>line(r)).join('');
      return branch(section,label,section,list,content);
    }).join('');
    const starred=channels.filter(r=>favorites.has(key(r)));
    return `<div class="idc-thread-scroll" aria-label="Wątki dyskusji">
      ${starred.length?`<section class="idw-category desk-tree"><h3>Ulubione</h3>${starred.map(r=>line(r)).join('')}</section>`:''}
      <section class="idw-category desk-tree" data-group="przeglad"><h3>Kanały${isActiveProjectMember(idea)?`<button type="button" class="desk-create" onclick="openIdeaDiscussionCreate(${idea.id})" aria-label="Dodaj kanał">＋</button>`:''}</h3>
      ${channels.filter(r=>!favorites.has(key(r))).map(r=>line(r)).join('')}</section>
      ${sections?`<section class="idw-category desk-tree desk-linked"><h3>Powiązane dyskusje</h3>${sections}</section>`:''}</div>`;
  }
  function mountPins(page,heading,host,c,messages){
    const layout=page.querySelector('.idw-layout');
    if(!layout)return;
    const label='Przypięte wiadomości';
    const editable=()=>{
      const state=ideaCenterCurrent();
      return state?.c?.key===c.key&&isActiveProjectMember(state.idea)&&!projectWorkLocked(state.idea);
    };
    let toggle=heading.querySelector('.desk-pins');
    if(!toggle){
      toggle=document.createElement('button');
      toggle.type='button';
      toggle.className='desk-pins';
      toggle.setAttribute('aria-label',label);
      heading.append(toggle);
    }
    if(ideaCenterReply?.key===c.key||toggle.dataset.channel!==String(c.key))toggle.setAttribute('aria-expanded','false');
    toggle.dataset.channel=c.key;
    const close=()=>{
      layout.querySelector('.desk-pinned-panel')?.remove();
      toggle.setAttribute('aria-expanded','false');
    };
    function draw(rows){
      const pinned=rows.map((m,i)=>({m,i})).filter(({m})=>m.pinnedAt).sort((a,b)=>b.m.pinnedAt-a.m.pinnedAt);
      toggle.innerHTML=icon('pin')+'<span>'+pinned.length+'</span>';
      toggle.setAttribute('aria-label',label+', '+pinned.length);
      toggle.dataset.tooltip=label;
      if(toggle.getAttribute('aria-expanded')!=='true')return;
      ideaCenterReply=null;
      layout.querySelector('.idc-replies')?.remove();
      const panel=document.createElement('aside');
      panel.className='idc-replies desk-pinned-panel';
      panel.setAttribute('aria-label',label);
      panel.innerHTML='<header><h2>Przypięte wiadomości</h2><button type="button" aria-label="Zamknij przypięte wiadomości">×</button></header><div class="desk-pin-list"></div>';
      panel.querySelector('button').onclick=()=>{close();toggle.focus();};
      const list=panel.lastElementChild;
      if(!pinned.length)list.textContent='W tym kanale nie ma jeszcze przypiętych wiadomości.';
      for(const {m,i} of pinned){
        const item=document.createElement('article');
        item.innerHTML='<button type="button" class="desk-pin-open"><strong></strong><span></span><small>Otwórz wątek ›</small></button>';
        item.querySelector('strong').textContent=m.by;
        item.querySelector('span').textContent=m.text||'Załącznik';
        item.firstElementChild.onclick=()=>{close();ideaCenterOpenReplies(c,i);};
        if(editable())item.append(pinButton(m,i));
        list.append(item);
      }
      layout.append(panel);
    }
    function pinButton(m,i){
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='desk-save desk-pin';
      btn.innerHTML=icon('pin');
      btn.setAttribute('aria-pressed',String(!!m.pinnedAt));
      btn.ariaLabel=m.pinnedAt?'Odepnij wiadomość':'Przypnij wiadomość';
      btn.onclick=e=>{
        e.stopPropagation();
        if(!editable())return;
        const rows=discoverChatMessages(c),target=rows[i];
        if(!target||target.id!==m.id||target.at!==m.at||target.by!==m.by)return;
        if(target.pinnedAt)delete target.pinnedAt;
        else target.pinnedAt=Date.now();
        persistChatMessages(c,rows);
        const next=pinButton(target,i);
        host.querySelectorAll('.dc-message-row')[i]?.querySelector('.desk-pin')?.replaceWith(next);
        draw(rows);
      };
      return btn;
    }
    toggle.onclick=()=>{
      if(toggle.getAttribute('aria-expanded')==='true')return close();
      toggle.setAttribute('aria-expanded','true');
      draw(discoverChatMessages(c));
    };
    if(editable())host.querySelectorAll('.dc-message-row').forEach((row,i)=>{
      row.querySelector('.desk-pin')?.remove();
      if(messages[i])row.querySelector('.idw-post-author')?.append(pinButton(messages[i],i));
    });
    draw(messages);
  }
  function mount(host,c,messages){
    const page=host.closest('.idw');
    if(!page)return;
    const heading=page.querySelector('.idw-heading');
    if(heading){
      let input=heading.querySelector('.desk-query');
      if(!input){
        const search=document.createElement('label');
        search.className='desk-channel-search';
        search.innerHTML=icon('search');
        input=document.createElement('input');
        input.type='search';
        input.className='desk-query';
        input.placeholder='Szukaj w kanale…';
        input.autocomplete='off';
        input.setAttribute('aria-label','Szukaj w kanale');
        search.append(input);
        heading.append(search);
        input.onkeydown=e=>{
          if(e.key==='Escape'&&input.value){
            e.preventDefault();
            e.stopPropagation();
            input.value='';
            input.oninput();
          }
        };
      }
      input.oninput=()=>{
        const q=input.value.trim().toLowerCase();
        const current=discoverChatMessages(c);
        host.querySelectorAll('.dc-message-row').forEach((row,n)=>{
          const m=current[n];
          row.classList.toggle('desk-hide',!!q&&![m,...(m?.discussionReplies||[])].some(x=>[x?.by,x?.text].join(' ').toLowerCase().includes(q)));
        });
        host.classList.toggle('desk-filtering',!!q);
      };
      input.oninput();
    }
    const saved=discussionPreferences().bookmarks||{};
    host.querySelectorAll('.dc-message-row').forEach((row,n)=>{
      const m=messages[n],header=row.querySelector('.idw-post-author');
      if(!m||!header||header.querySelector('.desk-save'))return;
      row.querySelector('.desk-done')?.remove();
      const key=bookmark(c,m),button=document.createElement('button');
      button.type='button';button.className='desk-save';button.innerHTML=icon('saved');
      const mark=on=>{button.setAttribute('aria-pressed',String(!!on));button.ariaLabel=on?'Usuń z zapisanych':'Zapisz wiadomość';};
      mark(saved[key]);
      button.onclick=()=>{
        const p=discussionPreferences();p.bookmarks??={};
        if(p.bookmarks[key])delete p.bookmarks[key];else p.bookmarks[key]=true;
        saveDiscussionPreferences(p);mark(p.bookmarks[key]);
        const {idea}=ideaCenterCurrent();
        if(ideaDiscussionUI.filter==='saved')openIdea(idea.id,true);
        else page.querySelector('.desk-views').outerHTML=filter(idea,ideaDiscussionRows(idea)).html;
      };
      header.append(button);
      if(m.settlement)row.querySelector('.idc-open-replies')?.insertAdjacentHTML('beforebegin','<span class="desk-done">✓ Rozwiązany</span>');
    });
    if(heading)mountPins(page,heading,host,c,messages);
    const panel=page.querySelector('.idc-replies');
    if(!panel||ideaCenterReply?.key!==c.key||c.type!=='idea-thread')return;
    const index=ideaCenterReply.index,m=messages[index],{idea}=ideaCenterCurrent();
    if(!m)return;
    if(m.settlement){
      panel.querySelector('form').hidden=true;
      panel.querySelector('.idc-parent').insertAdjacentHTML('afterend',`<div class="desk-result"><strong>✓ Ustalenie</strong><p>${escHtml(m.settlement.text)}</p></div>`);
    }
    if(!isActiveProjectMember(idea)||projectWorkLocked(idea))return;
    const resolve=document.createElement('button');
    resolve.className='desk-resolve';
    resolve.textContent=m.settlement?'Otwórz wątek ponownie':'Oznacz jako rozwiązany';
    resolve.onclick=()=>{
      const text=m.settlement?'':prompt('Jakie jest ustalenie zespołu?')?.trim();
      if(!m.settlement&&!text)return;
      const rows=discoverChatMessages(c),target=rows[index];
      if(!target||target.id!==m.id||!isActiveProjectMember(idea)||projectWorkLocked(idea))return;
      if(text)target.settlement={text,by:MY_NAME,at:new Date().toISOString()};
      else delete target.settlement;
      persistChatMessages(c,rows);mountIdeaWorkspaceChat(true);
    };
    panel.append(resolve);
  }
  return {toggle,expand,searchTabs,tabKey,filter,tree,favorite,updateBadge,icon,mount};
})();
