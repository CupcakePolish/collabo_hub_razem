// Sample offers are separate from the projector installed in the meeting room.
const roomNeeds=(()=>{
  const h=escHtml,a=escAttr;
  const samples=[
    ['Epson EB-FH52','Fundacja Most','800 m',4000],
    ['BenQ TH585','Klub Sąsiedzki','1,4 km',3500],
    ['Acer H6518STi','Dom Kultury','2,1 km',3500]
  ];
  samples.forEach(([model,owner,distance,lumens],i)=>{
    const id='demo-room-projector-'+i;
    if(catalogResources.some(x=>x.id===id))return;
    catalogResources.push({id,termId:'resource-projector',name:'Projektor',displayTitle:model+' (demo)',brand:model,code:'DEMO-P'+(i+1),
      type:'Sprzęt multimedialny',category:'Multimedia',typeKey:'item',resourceType:'item',categoryKey:'media',
      location:'Wrocław',owner,caretaker:owner,addedBy:owner,source:'organization',capacity:1,quantity:'1 szt.',unit:'szt.',
      sharing:'free',approval:'caretaker',status:'available',statusLabel:'Dostępny',features:['HDMI',lumens+' lm'],
      tags:['Projektor','Demo'],description:'Przykładowy projektor do wypożyczenia. Odbiór i zwrot we własnym zakresie.',
      demoDistance:distance,photo:'',reservations:[],schedule:{mode:'always'}});
  });
  const extras={
    projector:['Projektor','projektor','projektora','M3 9h18v11H3zM6 13h2m10 1.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 5l2 2m4-5v4m6-1-2 2'],
    board:['Tablica suchościeralna','tablicę','tablicy','M2 4h20v13H2zM12 17v5m-4-5-3 5m11-5 3 5'],
    camera:['Kamera konferencyjna','kamerę','kamery','M2 5h13v14H2zM15 10l7-4v12l-7-4z'],
    flip:['Flipchart','flipchart','flipchartu','M5 3h14l2 12H3zM8 15l-2 7m10-7 2 7M8 8h8'],
    mic:['Mikrofon','mikrofon','mikrofonu','M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4']
  };
  const names=Object.keys(extras);
  const glyph=k=>extras[k]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="${extras[k][3]}"/></svg>`:rdIcon(k);
  const btn=(key,text,value='',cls='',attrs='')=>`<button type="button" class="${cls}" data-rn="${key}" data-value="${a(String(value))}" ${attrs}>${text}</button>`;
  const fixtures=[
    ['Sala na warsztaty','Warsztaty edukacyjne dla młodzieży',12,45,['Klimatyzacja','Wi-Fi'],['projector']],
    ['Miejsce na dyskusję','Klub czytelniczy',8,25,['Wi-Fi']],
    ['Sala na szkolenie','Akademia wolontariatu',10,35,['Wi-Fi'],['board','flip']],
    ['Spotkanie zespołu','Ogród społeczny',6,20,[]],
    ['Sala na pokaz','Kino sąsiedzkie',12,40,['Klimatyzacja'],['projector']],
    ['Sala do prezentacji','Akademia prezentacji',10,30,['Wi-Fi'],['projector','board']],
    ['Studio do transmisji','Sąsiedzi online',5,25,['Wi-Fi'],['camera']],
    ['Sala na webinar','Szkoła dialogu',8,30,['Wi-Fi'],['camera']],
    ['Próba nagrania','Podcast lokalny',4,20,[],['mic']],
    ['Konsultacje','Pracownia pomysłów',6,25,[]]
  ];
  function examples(r){
    const rows=[];
    for(let i=1;i<=90&&rows.length<fixtures.length;i++){
      const day=rdDayAdd(rcDay(),i),from=day+'T10:00',to=day+'T12:00';
      if(!rdCapacity(r,from,to))continue;
      const [name,project,seats,size,amenities,choices=[]]=fixtures[rows.length];
      rows.push({id:'demo-'+rows.length,name,project,seats,size,amenities,choices,location:'Wrocław',from,to,demo:true});
    }
    return rows;
  }
  function related(r){
    return rcNeeds().filter(x=>x.term.id===r.termId||x.term.branch==='rooms').map(x=>{
      const n=x.need,from=n.neededFrom||'',to=n.neededTo||'';
      const text=duNorm([n.why,n.requirements,...(n.requiredResources||[]).map(t=>t.name||t)].join(' '));
      return {id:x.id,name:n.name||x.displayName,project:x.idea.title,idea:x.idea,location:x.location,
        from,to,amenities:meetingSpace.amenities.filter(([label])=>text.includes(duNorm(label))).map(([label])=>label),
        required:names.filter((key,i)=>text.includes(['projektor','tablic','kamer','flipchart','mikrofon'][i])),
        choices:[],url:rcNeedHash(x.idea.id,n.id),quantity:x.remaining};
    });
  }
  function score(r,n){
    const checks=[];
    const check=(key,name,value,ok,solutions=[])=>checks.push({key,name,value,ok,solutions});
    if(n.location)check('location','Lokalizacja',n.location,duNorm(n.location.split(' — ')[0])===duNorm(r.location));
    if(n.seats)check('team','Pojemność',n.seats+' osób',r.space.seats>=n.seats);
    if(n.size)check('tools','Powierzchnia',n.size+' m²',r.space.size>=n.size);
    for(const name of n.amenities){
      const ok=duOffersAmenity(r,name);
      check('check',name,ok?'Tak':'Brak',ok);
    }
    if(!n.demo)check('room','Rodzaj zasobu',n.name,true);
    if(n.quantity>1)check('tools','Liczba sal',String(n.quantity),false);
    if(!n.demo&&n.from.includes('T')&&n.to>n.from)check('calendar','Termin',date(n),!!rdCapacity(r,n.from,n.to));
    const groups=n.choices.length?[n.choices]:(n.required||[]).map(k=>[k]);
    for(const keys of groups){
      const required=k=>n.demo&&['projector','board'].includes(k)?2:1;
      const ok=keys.some(k=>r.space.items.filter(x=>duNorm(x.name).startsWith(duNorm(extras[k][0]))).reduce((sum,x)=>sum+Number(x.qty),0)>=required(k));
      check(keys[0],keys.map(k=>extras[k][0]+(required(k)>1?' × 2':'')).join(' lub '),ok?'Tak':'Brak',ok,keys);
    }
    const missing=checks.filter(c=>!c.ok);
    return {...n,checks,missing,full:!missing.length&&checks.length>0,solutions:missing.length===1?missing[0].solutions:[]};
  }
  function date(n){
    if(!n.from)return 'Termin do ustalenia';
    const day=n.from.slice(0,10);
    return rdFormat(day,{day:'numeric',month:'long',year:'numeric'})+(n.to&&n.to.slice(0,10)!==day?' – '+rdFormat(n.to.slice(0,10)):n.from.includes('T')?' · '+n.from.slice(11,16)+(n.to?'–'+n.to.slice(11,16):''):'');
  }
  function offers(r,n,key){
    const linked=new Set(r.space.items.map(it=>it.link).filter(Boolean));
    return rcRows().filter(x=>!linked.has(x.id)&&!x.paused&&x.resourceType==='item'&&rdBookable(x)&&
      duNorm(x.location?.split(' — ')[0])===duNorm(r.location)&&duNorm(x.term?.name||x.name).startsWith(duNorm(extras[key][0])))
      .map(x=>({...x,free:n.from.includes('T')&&n.to>n.from&&Date.parse(n.from)>Date.now()&&rdCapacity(x,n.from,n.to)>0}))
      .sort((a,b)=>Number(b.free)-Number(a.free));
  }
  function mount(host,r,s){
    const state=s.needs??={tab:'matches',filter:'all',examples:examples(r)};
    const rows=[...related(r),...state.examples.filter(n=>Date.parse(n.from)>Date.now()&&rdCapacity(r,n.from,n.to))].map(x=>score(r,x));
    const full=rows.filter(n=>n.full).length;
    const benefits=names.map(key=>({key,list:rows.filter(n=>n.solutions.includes(key))})).filter(x=>x.list.length).sort((a,b)=>b.list.length-a.list.length);
    const photo=(i,label)=>`<span class="rn-photo">${meetingSpace.pic(i,label)}</span>`;
    const project=n=>n.idea?`<a href="#idea/${encodeURIComponent(n.idea.id)}">${h(n.project)} ↗</a>`:btn('example',h(n.project),n.id,'rn-link');
    const choices=n=>n.checks.length-n.missing.length;
    const empty=t=>`<p class="rn-empty">${t}</p>`;
    const active=()=>rows.filter(n=>state.filter==='all'||n.full===(state.filter==='full'));
    const current=()=>active().find(x=>x.id===state.id)||active()[0];
    const gain=()=>benefits.find(x=>x.key===state.key)||benefits[0];
    function matches(){
      const n=current();
      const filters=[['all','Wszystkie',rows.length],['full','Pełne',full],['part','Częściowe',rows.length-full]];
      const chips=`<div class="rn-chips">${filters.map(([id,text,count])=>btn('filter',text+' '+count,id,'',`aria-pressed="${state.filter===id}"`)).join('')}</div>`;
      if(!n)return chips+empty('Brak potrzeb dla tego filtra.');
      const list=active().map(x=>{
        const src=x.idea&&safeUserUrl(x.idea.projectPhoto,'image');
        const thumb=src?`<img src="${a(src)}" alt="">`:photo([0,1,2][rows.indexOf(x)%3],x.name);
        return btn('pick',`${thumb}<span><b>${h(x.name)}</b><span>${h(x.project)}</span><small>${glyph('calendar')} ${h(date(x))}</small>
          <small><i class="${x.full?'ok':''}"></i>${x.checks.length?choices(x)+'/'+x.checks.length+' · ':''}${x.full?'Pełne dopasowanie':x.missing.length?'Brak dopasowania: '+h(x.missing[0].name):'Brak danych'}</small></span>${dictionaryNavIcon('arrow')}`,x.id,'rn-choice',`aria-pressed="${x===n}"`);
      }).join('');
      return chips+`<div class="rn-grid"><section><h2>Potrzeby pomysłów</h2>${list}</section>
        <aside><h2>${h(n.name)}</h2><p>${glyph('idea')} ${project(n)}</p><p>${glyph('calendar')} ${h(date(n))}</p>
        <h3>Sala spełnia ${choices(n)} z ${n.checks.length} wymagań</h3>
        <div class="rn-meter">${n.checks.map(c=>`<i class="${c.ok?'ok':''}"></i>`).join('')}</div>
        ${n.checks.map(c=>`<div class="rn-check"><i class="${c.ok?'ok':''}">${c.ok?'✓':'!'}</i>${c.key==='location'?dictionaryNavIcon('location'):c.key==='room'?dictionaryNavIcon('room'):glyph(c.key)}<span>${h(c.name)}</span><span>${h(c.value)}</span></div>`).join('')}
        ${n.missing.flatMap(c=>c.solutions).map(k=>{
          const count=offers(r,n,k).filter(x=>x.free).length;
          return `<div class="rn-cta">${glyph(k)}<b>Wolne w okolicy: ${count}</b>${btn('choose','Dobierz '+extras[k][1]+' →',k,'ch-btn-primary')}</div>`;
        }).join('')}
        ${n.url?`<a href="${a(n.url)}">Otwórz potrzebę →</a>`:''}
        ${n.demo?'<small>Przykładowa potrzeba · porównanie wyposażenia i parametrów sali</small>':''}</aside></div>`;
    }
    function growth(){
      const g=gain();
      if(!g)return empty('Żadna z potrzeb nie wymaga pojedynczego uzupełnienia wyposażenia.');
      const key=g.key;
      return `<div class="rn-grid"><section><h2>Co warto dodać do sali?</h2>
      <p>Liczba dodatkowych potrzeb, do których sala będzie pasować.</p>
      ${benefits.map(b=>btn('gain',`<span class="rn-icon">${glyph(b.key)}</span><span><b>${extras[b.key][0]} <em>+${b.list.length}</em></b>
        <progress value="${b.list.length}" max="${benefits[0].list.length}"></progress></span>`,b.key,'rn-gain',`aria-pressed="${b===g}"`)).join('')}
      <p>Ta sama potrzeba może dopuszczać różne rozwiązania. Wyników nie sumujemy.</p></section>
      <aside>${key==='projector'?photo(3,'Projektor'):`<div class="rn-art">${glyph(key)}</div>`}
        <h2>${extras[key][0]}</h2><p>Pełne dopasowania <b>${full} → ${full+g.list.length} z ${rows.length}</b></p>
        <h3>Którym pomysłom pomoże?</h3>${g.list.map(n=>`<p>${glyph('idea')}${btn('jump',h(n.project),n.id,'rn-link')}</p>`).join('')}
        ${btn('draft','＋ Utwórz pomysł doposażenia','','ch-btn-primary')}<small>Uzasadnienie w szkicu obejmie wskazane potrzeby.</small></aside></div>`;
    }
    const model=x=>x.demoDistance?x.brand:x.displayTitle||x.brand||x.displayName;
    const image=x=>x.demoDistance?photo(3,model(x)):`<span class="rn-photo">${rcTilePhoto(x)}</span>`;
    function picker(n){
      const k=state.picker,list=offers(r,n,k),chosen=list.find(x=>x.id===state.offer)||list[0];
      return `${btn('back','← Wróć do dopasowań','','rn-link')}<div class="rn-grid"><section><h2>Dobierz ${extras[k][1]}</h2><p>${h(r.location)} · ${h(date(n))}</p>
        ${list.map(x=>btn('offer',`<i></i>${image(x)}<span><b>${h(model(x))}</b><span>${h(x.owner)} ${x.demoDistance?'· '+h(x.demoDistance):''}</span>
          <span>${h((x.features||[]).join(' · '))}</span><strong class="${x.free?'rn-free':''}">${x.free?'● Wolny w tym terminie':'Sprawdź inny termin'}</strong></span>`,x.id,'rn-offer',`aria-pressed="${x===chosen}"`)).join('')||empty('Brak pasujących ofert w tej miejscowości.')}
        </section><aside><h2>Propozycja dla pomysłu</h2><p>${project(n)}</p>
        ${chosen?`<div class="rn-bundle"><div>${photo(r.space.images[0],r.name)}${h(r.displayTitle||r.name)}</div>＋<div>${image(chosen)}${h(model(chosen))}</div></div>
        <h3>Razem spełniają ${choices(n)+Number(chosen.free)} z ${n.checks.length} wymagań</h3>
        ${chosen.approval!=='automatic'?`<p>${glyph('clock')} Wymagana zgoda opiekuna</p>`:''}
        ${chosen.demoDistance?'<p>Odbiór i zwrot we własnym zakresie.</p><small>Oferta przykładowa · zdjęcie poglądowe</small>':''}
        ${btn('book',chosen.free?'Poproś o rezerwację '+extras[k][2]:'Sprawdź dostępność',chosen.id,'ch-btn-primary')}
        ${btn('chat','Napisz do opiekuna',chosen.id,'ch-btn-secondary')}`:''}</aside></div>`;
    }
    function render(){
      const growthOpen=state.tab==='growth';
      host.innerHTML=`<h1>Powiązane potrzeby</h1><nav>${btn('tab','Dopasowania','matches','',`aria-pressed="${!growthOpen}"`)}${btn('tab','Rozwój sali','growth','',`aria-pressed="${growthOpen}"`)}</nav>
        ${growthOpen?growth():state.picker&&current()?picker(current()):matches()}<small class="rn-note">Widok zawiera przykładowe potrzeby dla Sali spotkań.</small>`;
    }
    host.onclick=e=>{
      const target=e.target.closest('[data-rn]');if(!target)return;
      const {rn,value}=target.dataset;
      const n=current();
      switch(rn){
        case 'tab':state.tab=value;state.picker=null;break;
        case 'filter':state.filter=value;break;
        case 'jump':state.tab='matches';state.filter='all';state.picker=null;state.id=value;break;
        case 'pick':state.id=value;break;
        case 'gain':state.key=value;break;
        case 'example':{
          const x=rows.find(y=>y.id===value);
          return appModal(`<h3>${h(x.project)}</h3><p>Przykładowy pomysł · ${h(x.name)}</p><p>${h(date(x))}</p><button class="ch-btn-secondary" onclick="closeAppModal()">Zamknij</button>`);
        }
        case 'choose':state.picker=value;state.offer='';break;
        case 'back':state.picker=null;break;
        case 'offer':state.offer=value;break;
        case 'draft':{
          const g=gain(),idea=createBlankPrivateIdeaDraft();
          idea.title='Doposażenie: '+(r.displayTitle||r.name)+' – '+extras[g.key][0];
          idea.desc='Dodatkowe wyposażenie pozwoli spełnić wymagania następujących potrzeb:\n'+g.list.map(x=>'• '+x.project+' – '+x.name+(x.demo?' (przykład)':'')).join('\n');
          idea.fields.cel.text=idea.desc;
          ideas.push(idea);queuePersistence();renderDraftCount();return openIdea(idea.id);
        }
        case 'book':case 'chat':{
          const x=offers(r,n,state.picker).find(row=>row.id===value);
          if(!x)return toast('Oferta nie jest już dostępna.','warn');
          if(rn==='chat'){openCatalogResource(x.id);return rdChat();}
          if(x.free){
            const day=n.from.slice(0,10),target=n.idea&&rdTargets('idea').find(([id])=>id===String(n.idea.id));
            Object.assign(rdState(x),{day,week:rdWeek(day),rangeStart:day,rangeEnd:n.to.slice(0,10),overviewMonth:day.slice(0,7),
              from:n.from,to:n.to,fullDay:false,quantity:1,scope:target?'idea':'individual',target:target?.[0]||'',linked:'',
              note:n.project+' – '+n.name,edit:'',repeatUntil:'',repeatOpen:false,consent:false});
          }
          return openCatalogResource(x.id,{tab:'availability'});
        }
      }
      render();
      if(['choose','jump','back'].includes(rn))host.scrollIntoView({block:'start'});
    };
    render();
  }
  return {mount};
})();
