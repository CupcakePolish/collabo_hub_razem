const discussionDesk=(()=>{
  const paths={
    arrow:'m9 5 7 7-7 7',all:'M3 4h18v13H8l-5 4z',unread:'M2 5h20v14H2zM2 5l10 8L22 5',
    saved:'M5 3h14v18l-7-5-7 5z',przeglad:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
    zadania:'M4 4h16v16H4z',dokumenty:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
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
  function filter(idea,rows){
    const saved=discussionPreferences().bookmarks||{};
    const groups={all:rows,unread:[],mentions:[],saved:[]};
    const mention='@'+MY_NAME.split(' ')[0].toLowerCase();
    const mentionsMe=post=>String(post?.text||'').toLowerCase().includes(mention);
    for(const row of rows){
      const c=ideaWorkspaceContact(idea,row);
      const messages=row.contact?discoverChatMessages(c):ideaThreadMessages(row);
      if(discussionThreadUnread(messages))groups.unread.push(row);
      if(messages.some(m=>mentionsMe(m)||m.discussionReplies?.some(mentionsMe)))groups.mentions.push(row);
      if(messages.some(m=>saved[bookmark(c,m)]))groups.saved.push(row);
    }
    const current=Object.hasOwn(groups,ideaDiscussionUI.filter)?ideaDiscussionUI.filter:'all';
    const html='<div class="desk-views">'+Object.entries({all:'Wszystkie wątki',unread:'Nieprzeczytane',mentions:'Wzmianki',saved:'Zapisane'}).map(([k,label])=>
      `<button type="button" aria-pressed="${current===k}" onclick="ideaDiscussionUI.filter='${k}';openIdea(${idea.id},true)">${icon(k)}${label}${k!=='all'&&groups[k].length?`<b>${groups[k].length}</b>`:''}</button>`).join('')+'</div>';
    return {rows:groups[current]||rows,html};
  }
  function mount(host,c,messages){
    const page=host.closest('.idw');
    if(!page)return;
    const heading=page.querySelector('.idw-heading');
    const plus=page.querySelector('.idw-sidebar-top button');
    const group=page.querySelector('[data-group="przeglad"] h3');
    if(plus&&group){plus.className='desk-create';plus.setAttribute('aria-label','Dodaj kanał');group.append(plus);}
    if(heading&&!heading.querySelector('.desk-search')){
      const search=document.createElement('button');
      search.className='desk-search';
      search.ariaLabel='Szukaj w kanale';
      search.innerHTML=icon('search');
      heading.append(search);
      search.onclick=()=>{
        const old=page.querySelector('.desk-query');
        if(old){old.value='';old.oninput();old.remove();return;}
        const input=document.createElement('input');
        input.type='search';input.className='desk-query';input.placeholder='Szukaj w kanale…';
        input.oninput=()=>{
          const q=input.value.trim().toLowerCase();
          const current=discoverChatMessages(c);
          host.querySelectorAll('.dc-message-row').forEach((row,n)=>{
            const m=current[n];
            row.classList.toggle('desk-hide',!!q&&![m,...(m?.discussionReplies||[])].some(x=>[x?.by,x?.text].join(' ').toLowerCase().includes(q)));
          });
          host.classList.toggle('desk-filtering',!!q);
        };
        input.onkeydown=e=>{if(e.key==='Escape')search.click();};
        heading.after(input);input.focus();
      };
    }
    page.querySelector('.desk-query')?.oninput();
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
  return {toggle,expand,searchTabs,tabKey,filter,icon,mount};
})();
