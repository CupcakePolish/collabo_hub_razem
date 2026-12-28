// Space details use the catalog's schedule, reservations and access rules.
const meetingSpace=(()=>{
  const h=escHtml,a=escAttr,icon=rdIcon;
  const canEdit=r=>[r.owner,r.caretaker].includes(MY_NAME);
  const title=r=>r.displayTitle||r.name;
  const dayName=day=>rdFormat(day,{day:'numeric',month:'long',year:'numeric'});
  const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const label=(s,v)=>`<label>${s}${v}</label>`;
  const options=(list,value)=>list.map(([k,l])=>`<option value="${a(String(k))}" ${String(k)===String(value)?'selected':''}>${h(String(l))}</option>`).join('');
  const pic=(src,alt='')=>{
    if(Number.isInteger(src)&&src>=0&&src<=3)return `<span class="ms-photo"><svg role="img" aria-label="${a(alt)}" viewBox="${(src%2)*768+3} ${Math.floor(src/2)*512+3} 762 506" preserveAspectRatio="xMidYMid slice"><image href="assets/meeting-room.png" width="1536" height="1024"/></svg></span>`;
    return /^data:image\/(png|jpeg|webp);base64,/.test(src)?`<span class="ms-photo"><img src="${a(src)}" alt="${a(alt)}"></span>`:`<span class="ms-photo ms-placeholder">${icon('tools')}</span>`;
  };
  const button=(key,text,cl='',attrs='')=>`<button type="button" class="${cl}" data-ms="${key}" ${attrs}>${text}</button>`;
  const profileButton=member=>button('profile',h(member.name),'board-comment-author-name ms-profile',`data-key="${a(String(member.id))}"`);
  const person=(name,role)=>`<div class="ms-person">${invitationAvatarHTML(name)}<div><small>${role}</small>${rdPerson(name,null,profileButton)}</div></div>`;
  function seed(){
    const today=rcDay(),monday=rdWeek(today);
    const reservations=[[0,9,11],[1,15,17],[2,13,15],[4,15,17]].map(([i,start,end])=>{
      const day=rdDayAdd(monday,i);
      return {id:'meeting-demo-'+i,from:day+'T'+time(start*60),to:day+'T'+time(end*60),repeatUntil:rdDayAdd(day,35),quantity:1,scope:'individual',by:'Anna Wiśniewska',approval:'caretaker',status:'confirmed',createdAt:new Date().toISOString()};
    });
    const exception=rdDayAdd(monday,3);
    return {id:'meeting-space-001',termId:'resource-room',name:'Sala spotkań',displayTitle:'Sala spotkań',brand:'',type:'Przestrzeń',typeKey:'space',category:'Przestrzeń',categoryKey:'space',resourceType:'space',code:'PRZ-012',source:'community',status:'available',statusLabel:'Dostępna',createdAt:new Date().toISOString(),location:'Wrocław',owner:'Patrycja Kowalska',caretaker:'Patrycja Kowalska',addedBy:'Patrycja Kowalska',approval:'caretaker',sharing:'free',capacity:1,quantity:'1 sala',unit:'sala',features:['45 m²','12 osób'],tags:['Warsztaty','Konsultacje','Spotkania'],description:'Sala do spotkań stacjonarnych i hybrydowych. Ma duży ekran, kamerę konferencyjną, tablicę suchościeralną i regulowane oświetlenie.',photo:'',reservations,
      schedule:{mode:'weekly',days:[1,2,3,4,5],start:'08:00',end:'18:00',exceptions:[{kind:'unavailable',from:exception+'T12:00',to:exception+'T13:00'}]},
      space:{type:'Sala konferencyjna',size:45,seats:12,country:'Polska',region:'Dolnośląskie',street:'ul. Przykładowa 12',building:'Budynek A',floor:'2',room:'214',hidden:true,images:[0,1,2],
      items:[{name:'Projektor',qty:1,unit:'szt.',model:'Epson EB-FH52',photos:[3],description:'Kabel HDMI w szafce.',params:['HDMI','4000 ANSI lm'],link:'projector-014',pdf:{name:'Instrukcja projektora.pdf',data:'assets/meeting-projector.pdf'}},
        {name:'Krzesła konferencyjne',qty:12,unit:'szt.',model:'',photos:[1],description:'Tapicerowane krzesła przy stole konferencyjnym.',params:[]},
        {name:'Tablica suchościeralna',qty:1,unit:'szt.',model:'120 × 90 cm',photos:[2],description:'Markery i gąbka na półce pod tablicą.',params:[]}]}};
  }
  function blocks(r,day,exclude=''){
    const events=rdOccurrences(r,day).filter(e=>e.id!==exclude);
    const list=[];
    for(let n=480;n<1080;n+=30){
      const from=day+'T'+time(n),to=day+'T'+time(n+30);
      const kind=!rdScheduled(r,from,to)?'closed':events.some(e=>e.start<Date.parse(to)&&e.end>Date.parse(from))?'taken':'free';
      const last=list.at(-1);
      if(last?.kind===kind)last.end=n+30;
      else list.push({start:n,end:n+30,kind});
    }
    return list;
  }
  const statusText={closed:'Niedostępna',taken:'Zarezerwowana',free:'Dostępna'};
  const weekdays=['Pn','Wt','Śr','Cz','Pt','So','Nd'];
  function availability(r,s){
    const first=s.day.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;
    const days=new Date(Date.UTC(+first.slice(0,4),+first.slice(5,7),0)).getUTCDate();
    const cells=Array.from({length:days},(_,i)=>{
      const day=rdDayAdd(first,i),list=blocks(r,day);
      const type=!list.some(b=>b.kind==='free')?'closed':list.length>1?'partial':'free';
      return button('day',`${i+1}<i class="${type}"></i>`,'',`data-day="${day}" aria-pressed="${day===s.day}" aria-label="${dayName(day)}, ${statusText[type]||'Częściowo dostępna'}"`);
    }).join('');
    const unavailable=blocks(r,s.day).filter(b=>b.kind!=='free');
    return `<aside class="ms-availability"><h2>${icon('calendar')} Dostępność</h2>
      <div class="ms-line">${button('prev','‹','','aria-label="Poprzedni miesiąc"')}<strong>${rdFormat(first,{month:'long',year:'numeric'})}</strong>${button('next','›','','aria-label="Następny miesiąc"')}</div>
      <div class="ms-month">${weekdays.map(d=>'<span>'+d+'</span>').join('')}${'<span></span>'.repeat(offset)}${cells}</div>
      <div class="ms-legend"><span><i class="free"></i>Dostępna</span><span><i class="partial"></i>Częściowo</span><span><i class="closed"></i>Niedostępna</span></div>
      <div class="ms-summary"><strong>${dayName(s.day)}</strong>
      ${unavailable.length?unavailable.map(b=>`<p>${b.start===480&&b.end===1080?'Cały dzień':time(b.start)+' – '+time(b.end)} · ${statusText[b.kind]}</p>`).join(''):'<p>Brak rezerwacji i wyłączeń.</p>'}
      <small>Godziny otwarcia od poniedziałku do piątku 8:00–18:00</small></div>
      ${button('book','Przejdź do rezerwacji','ch-btn-primary ms-wide')}${person(r.caretaker,'Zatwierdza')}</aside>`;
  }
  function overview(r,s){
    const p=r.space;
    const address=!p.hidden||canEdit(r)||rdBookings(r).some(x=>x.by===MY_NAME&&x.status==='confirmed'&&(x.repeatUntil||x.to.slice(0,10))>=rcDay());
    const place=[r.location,p.country].filter(Boolean).join(', ');
    const exact=[p.street,p.building,p.floor&&'Piętro '+p.floor,p.room&&'Sala '+p.room].filter(Boolean).join(', ');
    const liked=(r.spaceLikes||[]).includes(MY_NAME);
    return `<div class="ms-columns"><section class="ms-overview">
      <div class="ms-line"><h1>${h(title(r))}</h1>${canEdit(r)?gear():''}${button('like',liked?'♥':'♡','ms-square',`aria-label="Ulubione" aria-pressed="${liked}"`)}${button('share','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.5 10.5l7-4m-7 7 7 4"/></svg>','ms-square','aria-label="Udostępnij"')}</div>
      <div class="ms-meta">
        <span>${dictionaryNavIcon('concept')}Zasób · Przestrzeń${/^Sala\b/.test(p.type)?' · <button type="button" data-ms="room-term">Sala</button>':''}</span>
        <strong>${h(p.type)}</strong>
      </div>
      <div class="ms-place">${dictionaryNavIcon('location')}
        <div><div class="ms-place-line"><strong>${h(place)}</strong> <a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(place+(address?' '+p.street:''))}">Pokaż na mapie</a></div>
          ${address&&exact?'<small>'+h(exact)+'</small>':''}
        </div>
      </div>
      <div class="ms-gallery count-${Math.min(3,p.images.length)}">${p.images.slice(0,3).map((src,i)=>button('zoom',pic(src,title(r))+(i===Math.min(p.images.length,3)-1?`<span>Wszystkie zdjęcia (${p.images.length})</span>`:''),'',`data-i="${i}"`)).join('')}</div>
      <div class="ms-facts"><div>${icon('tools')}<strong>${+p.size} m²</strong><small>Powierzchnia</small></div><div>${icon('team')}<strong>${+p.seats} ${polishCountWord(p.seats,'osoba','osoby','osób')}</strong><small>Pojemność</small></div><div>${icon('tag')}<strong>Bezpłatnie</strong></div></div>
      <h2>O przestrzeni</h2><div class="ms-copy">${formatDescription(r.description)}</div>
      <h3>Przeznaczenie</h3><div class="ms-tags">${r.tags.map(t=>'<span>'+h(t)+'</span>').join('')}</div>
      <div class="ms-people">${person(r.owner,'Właściciel')}${person(r.caretaker,'Opiekun')}</div>
      </section>${availability(r,s)}</div>`;
  }
  function formatDescription(value){
    return h(value||'').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/_([^_\n]+)_/g,'<em>$1</em>').replace(/^- /gm,'• ');
  }
  function reservation(r,s){
    const first=rdWeek(s.day),days=Array.from({length:5},(_,i)=>rdDayAdd(first,i));
    if(!days.includes(s.day))days.push(rdDayAdd(first,5),rdDayAdd(first,6));
    const slots=Array.from({length:21},(_,i)=>time(480+i*30));
    const times=(key,list)=>`<select data-time="${key}">${options([['','—'],...list.map(v=>[v,v])],rdClock(s[key]))}</select>`;
    const target=rdTargets(s.scope);
    const count=s.repeatUntil>=s.day?Math.floor((Date.parse(s.repeatUntil)-Date.parse(s.day))/604800000)+1:0;
    const minutes=str=>Number(str.slice(11,13))*60+Number(str.slice(14,16));
    const rect=(start,end)=>`top:${(start-480)/6}%;height:${(end-start)/6}%`;
    const selected=s.from&&s.to&&s.from<s.to;
    const columns=days.map((day,i)=>{
      const list=blocks(r,day,s.edit);
      return `<div class="ms-col">${button('day',weekdays[i]+' '+Number(day.slice(8)),'ms-day',`data-day="${day}" aria-pressed="${day===s.day}"`)}
        <div class="ms-track">${slots.slice(0,-1).map((t,j)=>button('slot','','',`data-day="${day}" data-j="${j}" aria-pressed="${!!selected&&day===s.day&&day+'T'+t>=s.from&&day+'T'+t<s.to}" aria-label="${dayName(day)} ${t}" ${list.some(b=>b.kind!=='free'&&b.start<=480+j*30&&480+j*30<b.end)?'disabled':''}`)).join('')}
        ${list.filter(b=>b.kind!=='free').map(b=>`<span class="${b.kind}" style="${rect(b.start,b.end)}">${b.kind==='taken'?'Zajęte':'Niedostępne'}</span>`).join('')}
        ${day===s.day&&selected?`<span class="ms-chosen" style="${rect(minutes(s.from),minutes(s.to))}">${rdClock(s.from)}–${rdClock(s.to)}</span>`:''}</div></div>`;
    }).join('');
    const invalid=selected&&(!rdCapacity(r,s.from,s.to,s.edit)||Date.parse(s.from)<Date.now());
    return `<div class="ms-columns ms-book"><section aria-label="Kalendarz rezerwacji">
      <div class="ms-week-head"><div class="ms-line">${button('prev','‹','ms-square','aria-label="Poprzedni tydzień"')}<h3>${rdFormat(first)} – ${dayName(days.at(-1))}</h3>${button('next','›','ms-square','aria-label="Następny tydzień"')}</div>${button('today','Dzisiaj','ch-btn-secondary')}</div>
      <div class="ms-week"><div class="ms-times">${slots.filter((_,i)=>!(i%2)).map(v=>'<span>'+v+'</span>').join('')}</div>${columns}</div>
      <div class="ms-legend"><span><i class="selected"></i>Wybrane</span><span><i class="taken"></i>Zajęte</span><span><i class="closed"></i>Niedostępne</span><span><i class="open"></i>Dostępne</span></div>
      </section><aside class="ms-request"><h2>Szczegóły rezerwacji</h2>
      <input type="date" aria-label="Dzień rezerwacji" data-field="day" value="${s.day}">
      <div class="ms-pair">${label('Od',times('from',slots.slice(0,-1)))}${label('Do',times('to',slots.slice(1)))}</div>
      ${invalid||s.from&&s.to&&!selected?'<small role="alert">Wybierz dostępny termin w przyszłości.</small>':''}
      <h3>Dla kogo?</h3><div class="ms-scopes">${[['individual','Dla mnie','person'],['idea','Pomysł','idea'],['team','Zespół','team']].map(([key,l,k])=>button('scope',icon(k)+l,'',`data-key="${key}" aria-pressed="${s.scope===key}"`)).join('')}</div>
      ${s.scope!=='individual'?label(s.scope==='idea'?'Pomysł':'Zespół',`<select data-field="target">${options([['',target.length?'Wybierz…':'Brak dostępnych opcji'],...target],s.target)}</select>`):''}
      <label class="ms-check"><input type="checkbox" data-field="repeatOpen" ${s.repeatOpen?'checked':''}> Powtarzaj co tydzień</label>
      ${s.repeatOpen?label('Do',`<input type="date" min="${s.day}" max="${rdDayAdd(s.day,366)}" value="${a(s.repeatUntil)}" data-field="repeatUntil"><small>${count} ${polishCountWord(count,'spotkanie','spotkania','spotkań')}</small>`):''}
      ${label('Wiadomość do opiekuna',`<textarea rows="3" data-note>${h(s.note||'')}</textarea>`)}
      <div class="ms-tags"><span>Bezpłatnie</span></div>${person(r.caretaker,'Zatwierdza')}
      ${button('submit',s.edit?'Zapisz zmianę terminu':'Poproś o rezerwację','ch-btn-primary ms-wide',!selected||invalid||s.repeatOpen&&!count||s.scope!=='individual'&&!s.target?'disabled':'')}
      ${s.edit?button('cancel-edit','Anuluj zmianę','ch-btn-secondary'):''}</aside></div>
      <h2>Rezerwacje i prośby</h2>${rdHistory(r,true)}`;
  }
  const amenities=[['Wi-Fi','Sieć dla gości. Dane do logowania udostępnia opiekun.'],['Klimatyzacja','Pilot przy wejściu.'],['Ogrzewanie','Indywidualna regulacja temperatury na termostacie przy drzwiach.'],['Światło dzienne','Duże okna z roletami.'],['Dostęp do kuchni','Kuchnia obok sali.'],['Toaleta','Na tym samym piętrze.'],['Parking','Miejsca dla gości od strony dziedzińca.'],['Gniazdka elektryczne','Pod stołem i przy ekranie.'],['Dostęp dla osób na wózkach','Przejazd od wejścia do sali.'],['Winda','Z parteru na piętro sali.'],['Wejście bez schodów','Wejście główne z poziomu chodnika.'],['Dostosowana toaleta','Przy windzie na piętrze sali.']];
  const amenityPaths=['M2 8Q12-1 22 8M5 12q7-7 14 0M9 16q3-3 6 0M12 20v-1','M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3','M4 5h16v14H4zM8 3v18m4-18v18m4-18v18','M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2','M3 6h14v8a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 7h3a3 3 0 0 1 0 6h-3M2 22h19','M7 3v2m-4 9V8h8v6M7 9v12M17 3v2m-4 10 3-7h2l3 7zM17 15v6','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 17V7h4a3 3 0 0 1 0 6H9','M14 2 4 14h7l-1 8 10-12h-7z','M9 5a2 2 0 1 1 0-4 2 2 0 1 1 0 4v9h7l4 7 2-1M9 9h6M6 11a6 6 0 1 0 8 7','M3 2h18v20H3zM8 16V8l-2 2m2-2 2 2m6-2v8l-2-2m2 2 2-2','M2 19h20V5z','M4 4h16v8H4zM5 12q0 6 5 6v3h4v-3q5 0 5-6'];
  const defaultAmenities=amenities.map(([name])=>name);
  amenities.push(['Rolety','Możliwość zaciemnienia sali.'],['Woda pitna','Dostęp do wody pitnej.'],['Szatnia','Miejsce na odzież wierzchnią.'],['Stojaki rowerowe','Miejsce do przypięcia roweru.']);
  amenityPaths.push('M3 3h18v13H3zM3 7h18M3 11h18M18 16v5','M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z','M9 6a3 3 0 1 1 3 3v3L2 19h20l-10-7','M9 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0M23 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 16l5-8 4 8H5m9 0 3-10h-3m3 0 2 10');
  const amenityGroups=[[0,1,2,4,3,5,6,7,12,13,14,15],[9,10,11,8]];

  const ruleGlyph=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const roomConditions=[
    ['building-access','Aktywne','Nieaktywne','Zobacz uprawnienie'],
    ['safety-course','Ukończony','Nieukończony','Otwórz kurs'],
    ['multimedia','','','Zobacz zadania',20],
    ['organization-representative','Posiadany','Nieposiadany','Poproś o mandat'],
    ['room-rules','Zaakceptowany','Niezaakceptowany','Otwórz regulamin']
  ];
  function accessRows(){
    const catalog=duCatalog();
    return roomConditions.map(([key,yes,no,action,limit])=>{
      const id='cap-skill-'+key;
      const term=catalog.rows.find(row=>row.id===duResolveId(id,catalog));
      const original=roomCompetencies.find(row=>row.id===key);
      const kind=competencyKind(term||original);
      const name=term?.name||original.name;
      const valid=term?.category==='competency'&&term.status!=='archived';
      const evidence=myProfile.competencyRecords?.[term?.id]??myProfile.competencyRecords?.[id];
      const points=limit?profileCompetencyEvidence(myProfile,name).points+Number(evidence?.points??0):0;
      const done=valid&&(limit?points>=limit:(evidence?.active??false));
      const status=!valid?'Wpis niedostępny':done?yes:no;
      return {id:term?.id,key,kind,name,valid,points,limit,done,status,action,demo:evidence?.demo};
    });
  }
  function accessRow(row){
    const {id,key,kind,name,valid,points,limit,done,status,action}=row;
    const url='#dictionary/'+encodeURIComponent(id);
    const percent=limit?Math.min(100,Math.round(points*100/limit)):0;
    const mark=done?ruleGlyph('M5 12l5 5L19 7'):ruleGlyph('M10 4a2.25 2.25 0 0 1 4 0l8 14a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3z M12 9v5m0 3v.1');
    const state=limit&&valid?`<div class="ms-score">${points}/${limit} punktów pracy<div><progress aria-label="Punkty pracy" value="${percent}" max="100"></progress>${percent}%</div></div>`:`<span class="ms-status">${mark}${status}</span>`;
    let control=`<a href="${url}">${action}</a>`;
    if(key==='room-rules')control='<a href="assets/meeting-rules.pdf" target="_blank" rel="noopener">Otwórz regulamin</a>';
    if(limit)control=button('tasks',action,'ch-btn-secondary',`data-key="${a(id)}"`);
    if(kind==='mandate')control=done?`<a href="${url}">Zobacz mandat</a>`:button('mandate',action,'ch-btn-secondary');
    return `<tr class="${done?'ms-met':'ms-unmet'}">
      <th scope="row"><div><span>${dictionaryNavIcon(kind)}</span>${valid?`<a href="${url}">${h(name)}</a>`:h(name)}</div></th>
      <td>${competencyKinds[kind][0]}</td><td>${state}</td><td>${valid?control:'—'}</td></tr>`;
  }
  function rules(r){
    const access=accessRows(),met=access.filter(row=>row.done).length;
    const terms=[['tag','Bezpłatnie'],['clock','Maksymalnie 4 godziny dziennie'],['team','Rezerwację zatwierdza opiekun'],['calendar','Odwołaj rezerwację co najmniej 2 godziny przed spotkaniem']];
    const step=(title,summary,body,open=false)=>`<details ${open?'open':''}><summary><span>${title}<small>${summary}</small></span>${dictionaryNavIcon('arrow')}</summary><div>${body}</div></details>`;
    return `<section class="ms-rules">
      <div class="ms-access-head">
        <h2 id="ms-conditions">Warunki dostępu <span class="ms-count ${met===access.length?'ms-complete':''}">Spełniasz ${met} z ${access.length}</span></h2>
        ${button('competencies',dictionaryNavIcon('concept')+'Moje kompetencje')}
      </div>
      <div class="ms-access-wrap"><table aria-labelledby="ms-conditions">
        <thead><tr><th scope="col">Warunek</th><th scope="col">Rodzaj</th><th scope="col">Twój status</th><th scope="col">Działanie</th></tr></thead>
        <tbody>${access.map(accessRow).join('')}</tbody></table>
      </div>
      ${access.some(row=>row.demo)?'<small class="ms-demo">Statusy i początkowe 15 punktów pochodzą z profilu demonstracyjnego.</small>':''}
      <div class="ms-rules-grid"><div>
        <h2 class="ms-terms">Zasady korzystania</h2>
        ${terms.map(([key,text])=>`<div class="ms-term">${icon(key)}${text}</div>`).join('')}
      </div>
      <aside class="ms-instructions"><h2>Instrukcje</h2>
        ${step('Przed spotkaniem','Odbiór kluczy i wejście do sali',`<img src="assets/meeting-reception.png" alt="Recepcja z drewnianą ladą obok strefy wypoczynkowej"><h3>Odbiór kluczy</h3><p>Pokaż potwierdzenie rezerwacji w recepcji ${r.space.hidden?'budynku':h(r.space.building||'budynku')}.</p><div class="ms-lock">${ruleGlyph('M4 10h16v12H4z M8 10V6a4 4 0 1 1 8 0v4M12 15v2')}Po zatwierdzeniu rezerwacji zapytaj w recepcji o kod wejścia.</div>`,true)}
        ${step('Podczas spotkania','Zasady zachowania i obsługa sprzętu',`<p>W sali może przebywać maksymalnie ${+r.space.seats} ${polishCountWord(r.space.seats,'osoba','osoby','osób')}. Zadbaj o ciszę na korytarzu i zgłoś opiekunowi ewentualne usterki.</p><p>Przed użyciem sprzętu sprawdź instrukcje w zakładce <a href="${a(resourceHash(r.id))}/equipment">Wyposażenie</a>.</p>`)}
        ${step('Po spotkaniu','Porządkowanie sali i zwrot kluczy','<p>Wyłącz sprzęt, zetrzyj tablicę i ustaw krzesła na miejscu. Zabierz swoje rzeczy, zamknij salę i oddaj klucze w recepcji.</p>')}
        <div class="ms-rules-file">${ruleGlyph('M5 2h10l5 5v15H5z M14 2v6h6M9 13h7m-7 4h5')}<a href="assets/meeting-rules.pdf" download="Regulamin sali.pdf">Regulamin sali.pdf</a></div>
      </aside></div></section>`;
  }
  function equipment(r){
    const features=amenityGroups.map((ids,n)=>{
      const visible=ids.filter(i=>duOffersAmenity(r,amenities[i][0]));
      if(!visible.length)return '';
      return `<h2>${n?'Dostępność architektoniczna':'Udogodnienia'}</h2><div class="ms-amenities">${visible.map(i=>{
        const [name,desc]=amenities[i];
        return `<details><summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${amenityPaths[i]}"/></svg>${h(name)}${dictionaryNavIcon('arrow')}</summary><p>${h(desc)}</p></details>`;
      }).join('')}</div>`;
    }).join('');
    return `<section class="ms-equipment">${r.space.items.map((item,i)=>{
      const linked=catalogResources.find(x=>x.id===item.link&&rcVisible(x)&&(!x.sourceDocument||rcDocument(x))&&(!x.paused||rcOwn(x)));
      return `<details ${i===0?'open':''}><summary>${pic(item.photos[0],item.name)}<span><strong>${h(item.name)}</strong>${h(info(item))}</span>${dictionaryNavIcon('arrow')}</summary>
      <div class="ms-spec">${h(item.params.join(' · '))}<p>${h(item.description)}</p>
      ${item.photos.slice(1).map(src=>pic(src,item.name)).join('')}
      ${linked?`<a href="${a(resourceHash(linked.id))}">Powiązany zasób</a>`:''}
      ${item.pdf&&(item.pdf.data==='assets/meeting-projector.pdf'||/^data:application\/pdf;base64,/.test(item.pdf.data))?`<a download="${a(item.pdf.name)}" href="${a(item.pdf.data)}">Instrukcja obsługi PDF</a>`:''}</div></details>`;
    }).join('')||'<p>Brak wyposażenia.</p>'}${features}</section>`;
  }
  function info(item){return [item.qty+' '+item.unit,item.model].filter(Boolean).join(' · ')}

  const gear=()=>button('edit-space',profileGearIcon(),'ms-square','aria-label="Edytuj salę" title="Edytuj salę"');
  function beginEdit(r,s){
    const {displayTitle,location,description,tags,space,id}=r;
    s.draft=structuredClone({id,displayTitle:displayTitle||r.name,location,description,tags,space});
    s.draft.space.amenities??=amenities.filter(([name])=>duOffersAmenity(r,name)).map(([name])=>name);
    s.undo=[];s.redo=[];s.item=0;
  }
  function finishEdit(s){
    s.draft=null;s.undo=[];s.redo=[];s.item=0;
  }
  function editBar(s){
    return `<div class="ms-editbar"><strong>Edytujesz salę</strong>
      ${button('undo','↶ Cofnij','',s.undo.length?'':'disabled')}
      ${button('redo','↷ Ponów','',s.redo.length?'':'disabled')}
      ${button('cancel','Odrzuć','ch-btn-secondary')}
      <button type="submit" class="ch-btn-primary">Zapisz zmiany</button></div>`;
  }
  function editAmenities(p){
    return amenityGroups.map((ids,n)=>{
      const list=ids.map(i=>({name:amenities[i][0],i}));
      const missing=list.filter(x=>!p.amenities.includes(x.name));
      const heading=n?'Dostępność architektoniczna':'Udogodnienia';
      return `<section class="ms-edit-amenities"><h2>${heading}</h2><div class="ms-tags">
        ${list.filter(x=>p.amenities.includes(x.name)).map(({name,i})=>button('remove-amenity',h(name)+' ×','',`data-i="${i}" aria-label="Usuń – ${a(name)}"`)).join('')}
        ${missing.length?`<select data-add-amenity aria-label="Dodaj – ${heading}">${options([['','＋ Dodaj z listy'],...missing.map(x=>[String(x.i),x.name])],'')}</select>`:''}
      </div></section>`;
    }).join('');
  }
  function inlineFields(d,index,tab){
    const p=d.space,item=p.items[index];
    const field=(key,text,obj=p,type='text',extra='')=>label(text,`<input type="${type}" data-bind="${key}" value="${a(String(obj[key]??''))}" ${extra}>`);
    const photos=(arr,main)=>`<div class="ms-photos">${arr.map((src,i)=>`<div>${pic(src)}${main?button('primary',i?'Ustaw główne':'★ Główne','',`data-i="${i}"`):''}${button(main?'remove-photo':'remove-item-photo','×','ms-x',`data-i="${i}" aria-label="Usuń zdjęcie"`)}</div>`).join('')}<label>＋ Dodaj zdjęcia<input type="file" multiple accept="image/jpeg,image/png,image/webp" data-upload="${main?'room':'item'}"></label></div>`;
    const select=(key,text,list,val)=>label(text,`<select data-bind="${key}">${options(list.map(v=>[v,v]),val)}</select>`);
    if(tab==='overview')return `<section class="ms-overview ms-edit-overview">
      <input class="ms-edit-title" data-bind="displayTitle" aria-label="Nazwa sali" required value="${a(d.displayTitle)}">
      <div class="ms-meta"><span>${dictionaryNavIcon('concept')}Zasób · Przestrzeń · Sala</span>
      ${select('type','Rodzaj przestrzeni',[...new Set(['Sala konferencyjna','Sala szkoleniowa','Sala wykładowa','Sala warsztatowa','Biuro','Pracownia','Studio','Inna przestrzeń',p.type])],p.type)}</div>
      <div class="ms-edit-address">
        <div class="ms-pair">${field('location','Miasto',d,'text','required')}${field('country','Kraj')}</div>
        <details><summary>${dictionaryNavIcon('location')} Adres i widoczność ${dictionaryNavIcon('arrow')}</summary>
          <div class="ms-stack"><div class="ms-pair">${field('region','Województwo')}${field('street','Ulica i numer')}</div>
          <div class="ms-pair">${field('building','Budynek')}${field('floor','Piętro')}${field('room','Sala')}</div>
          <label class="ms-check"><input type="checkbox" data-bind="hidden" ${p.hidden?'checked':''}> Ukryj dokładny adres do czasu przyznania dostępu</label></div>
        </details>
      </div>
      ${photos(p.images,true)}
      <div class="ms-pair">${field('size','Powierzchnia (m²)',p,'number','min="0.1" step="0.1" required')}${field('seats','Pojemność (osoby)',p,'number','min="1" required')}</div>
      <div><h2><label for="ms-description">O przestrzeni</label></h2>
      <div class="ms-format">${['Pogrubienie','Kursywa','Lista punktowana','Lista numerowana'].map((t,i)=>button('format',['<b>B</b>','<em>I</em>','• ≡','1. ≡'][i],'',`data-i="${i}" title="${t}"`)).join('')}</div>
      <textarea id="ms-description" data-bind="description" rows="4">${h(d.description)}</textarea></div>
      <div><h3>Przeznaczenie</h3><div class="ms-tags">${d.tags.map((t,i)=>button('untag',h(t)+' ×','',`data-i="${i}"`)).join('')}<input data-tag placeholder="Dodaj i naciśnij Enter" aria-label="Dodaj przeznaczenie"></div></div>
      ${editAmenities(p)}
      ${button('edit-equipment','Edytuj wyposażenie →','ch-btn-secondary')}
    </section>`;
    const linked=rcRows().filter(x=>x.id!==d.id&&!x.sourceDocument&&!x.paused&&catalogResources.some(y=>y.id===x.id));
    const details=item?`<div class="ms-fields ms-item-edit"><div class="ms-pair">${field('qty','Ilość',item,'number','min="1" required')}${select('unit','Jednostka',['szt.','zest.','opak.','m'],item.unit)}</div>
      ${field('model','Model',item)}${label('Opis',`<textarea data-bind="itemDescription">${h(item.description)}</textarea>`)}
      <strong>Zdjęcia</strong>${photos(item.photos,false)}
      <strong>Parametry</strong>${item.params.map((v,i)=>`<div class="ms-pair"><input aria-label="Parametr" data-param="${i}" value="${a(v)}">${button('del-param','×','',`data-i="${i}" aria-label="Usuń parametr"`)}</div>`).join('')}
      ${button('param','＋ Dodaj parametr','ch-btn-secondary')}
      <strong>Instrukcje</strong>${item.pdf?button('del-pdf',h(item.pdf.name)+' ×','ch-btn-secondary'):'<input type="file" aria-label="Dodaj instrukcję PDF" data-upload="pdf" accept="application/pdf">'}
      ${label('Powiązany zasób',`<select data-bind="link">${options([['','Brak'],...linked.map(x=>[x.id,x.displayName])],item.link)}</select>`)}</div>`:'';
    return `<section class="ms-stack ms-edit-equipment"><h1>Wyposażenie</h1>
      <div class="ms-search"><input type="search" data-find aria-label="Dodaj wyposażenie" placeholder="＋ Dodaj wyposażenie ze słownika"><div hidden></div></div>
      ${p.items.map((it,i)=>`<div class="ms-item">
        ${button('item',pic(it.photos[0])+`<span><strong>${h(it.name)}</strong>${h(info(it))}</span>`,'',`data-i="${i}" aria-expanded="${index===i}"`)}
        ${button('remove','×','ms-x',`data-i="${i}" aria-label="Usuń ${a(it.name)}"`)}
        ${index===i?details:''}</div>`).join('')}
      ${editAmenities(p)}</section>`;
  }
  async function upload(file,pdf){
    if(pdf){
      if(file.type!=='application/pdf')throw Error('Wybierz plik PDF.');
      return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve({name:file.name,data:reader.result});
        reader.onerror=()=>reject(Error('Nie udało się odczytać pliku.'));
        reader.readAsDataURL(file);
      });
    }
    const image=await createImageBitmap(file);
    const scale=Math.min(1,1100/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
    return canvas.toDataURL('image/jpeg',.78);
  }
  function bindInline(host,r,s,tab){
    const form=host.querySelector('.ms-settings'),d=s.draft,p=d.space,item=p.items[s.item];
    const valid=()=>canEdit(r)&&rdRow()===r&&form.isConnected&&s.owner===MY_NAME&&s.draft===d;
    const pending=form.querySelector('[data-tag]');
    const redraw=()=>{
      const y=window.scrollY,open=form.querySelector('.ms-edit-address details')?.open;
      renderCatalogResourceDetail();
      if(open)document.querySelector('#resource-page .ms-edit-address details')?.setAttribute('open','');
      window.scrollTo(0,y);
    };
    const snapshot=()=>({draft:structuredClone(d),item:s.item,tab});
    let last=null;
    function remember(el=null){
      if(el&&last===el)return;
      last=el;
      s.undo.push(snapshot());
      if(s.undo.length>40)s.undo.shift();
      s.redo=[];
      form.querySelector('[data-ms=undo]').disabled=false;
      form.querySelector('[data-ms=redo]').disabled=true;
    }
    function history(back){
      const stack=back?s.undo:s.redo;
      if(!stack.length)return;
      (back?s.redo:s.undo).push(snapshot());
      const state=stack.pop();
      s.draft=state.draft;s.item=state.item;
      if(state.tab!==tab)return rdTab(state.tab);
      redraw();
    }
    function tag(){
      const text=pending?.value.trim();
      if(!text)return;
      if(!d.tags.includes(text)){remember();d.tags.push(text);}
      pending.value='';
    }
    if(pending)pending.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();tag();redraw();document.querySelector('#resource-page [data-tag]')?.focus();}
    };
    const search=form.querySelector('[data-find]');
    if(search){
      const menu=search.nextElementSibling,choices=equipmentChoices();
      function find(){
        const q=search.value.trim();
        menu.hidden=false;
        menu.innerHTML=choices.filter(t=>duNorm(t).includes(duNorm(q))).map(t=>button('add',icon('tools')+h(t),'',`data-name="${a(t)}"`)).join('')+
          (q&&!choices.some(t=>duNorm(t)===duNorm(q))?button('add','＋ Dodaj „'+h(q)+'” do sali','',`data-name="${a(q)}"`):'')+
          button('propose','＋ Zaproponuj pojęcie');
      }
      search.onfocus=find;search.oninput=find;
      search.onkeydown=e=>{if(e.key==='Escape')menu.hidden=true;if(e.key==='Enter'){e.preventDefault();menu.querySelector('button')?.click()}};
      form.addEventListener('focusin',e=>{if(!e.target.closest('.ms-search'))menu.hidden=true});
    }
    form.onfocusout=()=>{last=null;};
    form.onkeydown=e=>{
      if(e.key==='Enter'&&e.target.matches('input:not([type=file])'))e.preventDefault();
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.target.matches('input,textarea')&&valid()){
        e.preventDefault();history(!e.shiftKey);
      }
    };
    form.oninput=e=>{
      const el=e.target,k=el.dataset.bind;
      if(!valid()||(!k&&!el.hasAttribute('data-param')))return;
      remember(el.matches('select,[type=checkbox]')?null:el);
      if(k==='displayTitle')host.querySelector('.ms-id strong').textContent=el.value;
      if(k==='location')host.querySelector('.ms-id div span').innerHTML=dictionaryNavIcon('location')+h(el.value);
      if(!k){item.params[Number(el.dataset.param)]=el.value;return;}
      const val=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;
      if(['displayTitle','description','location'].includes(k))d[k]=val;
      else if(k==='itemDescription')item.description=val;
      else if(['qty','unit','model','link'].includes(k))item[k]=val;
      else if(Object.hasOwn(p,k))p[k]=val;
    };
    form.onchange=async e=>{
      if(!valid())return;
      if(e.target.matches('[data-add-amenity]')&&e.target.value){
        tag();remember();
        p.amenities.push(amenities[Number(e.target.value)][0]);
        return redraw();
      }
      const kind=e.target.dataset.upload;
      if(!kind||!e.target.files.length)return;
      host.inert=true;
      try{
        const data=await Promise.all([...e.target.files].map(f=>upload(f,kind==='pdf')));
        if(!valid())return;
        tag();remember();
        if(kind==='pdf')item.pdf=data[0];else (kind==='room'?p.images:item.photos).push(...data);
        redraw();
      }catch{toast('Nie udało się dodać pliku. Sprawdź jego format.','warn')}
      finally{host.inert=false}
    };
    form.onclick=e=>{
      const btn=e.target.closest('[data-ms]');if(!btn||!valid())return;
      const i=Number(btn.dataset.i),action=btn.dataset.ms;
      if(action==='cancel'){finishEdit(s);return redraw();}
      if(action==='undo'||action==='redo')return history(action==='undo');
      if(action==='edit-equipment'){tag();return rdTab('equipment');}
      if(action!=='format')tag();
      if(!['item','propose'].includes(action))remember();
      switch(action){
        case 'remove-amenity':p.amenities=p.amenities.filter(name=>name!==amenities[i][0]);break;
        case 'format':{
          const el=form.querySelector('#ms-description'),from=el.selectionStart,to=el.selectionEnd,text=el.value.slice(from,to);
          const mark=['**','_'][i];
          el.setRangeText(mark?mark+text+mark:text.split('\n').map((l,n)=>(i===2?'- ':(n+1)+'. ')+l).join('\n'),from,to,'end');
          if(mark)el.setSelectionRange(from+mark.length,to+mark.length);
          d.description=el.value;el.focus();return;
        }
        case 'primary':p.images.unshift(...p.images.splice(i,1));break;
        case 'remove-photo':p.images.splice(i,1);break;
        case 'remove-item-photo':item.photos.splice(i,1);break;
        case 'untag':d.tags.splice(i,1);break;
        case 'item':s.item=s.item===i?-1:i;break;
        case 'remove':p.items.splice(i,1);s.item=Math.max(0,Math.min(s.item,p.items.length-1));break;
        case 'param':item.params.push('');break;
        case 'del-param':item.params.splice(i,1);break;
        case 'del-pdf':delete item.pdf;break;
        case 'propose':{
          const name=search.value.trim();openDictionaryProposal();Object.assign(competencyChangeDraft,{name,category:'resource',resourceType:'item'});return renderNewDictionaryEntry();
        }
        case 'add':{
          const name=btn.dataset.name;
          let pos=p.items.findIndex(x=>duNorm(x.name)===duNorm(name));
          if(pos<0)pos=p.items.push({name,termId:duFind(name,'resource')?.id||'',qty:1,unit:'szt.',model:'',photos:[],params:[],description:''})-1;
          s.item=pos;break;
        }
        default:return;
      }
      redraw();
      if(btn.dataset.ms==='param')Array.from(host.querySelectorAll('[data-param]')).at(-1)?.focus();
    };
    form.onsubmit=e=>{
      e.preventDefault();if(!valid())return;
      if(p.items.some(it=>!Number.isInteger(it.qty)||it.qty<1))return toast('Sprawdź ilość każdego elementu wyposażenia.','warn');
      if(!d.displayTitle.trim()||!d.location.trim())return toast('Uzupełnij nazwę i miasto.','warn');
      if(!Number.isInteger(p.seats)||p.seats<1||!(p.size>0)||Math.abs(p.size*10-Math.round(p.size*10))>1e-6)return toast('Sprawdź powierzchnię i pojemność w Przeglądzie.','warn');
      tag();
      const before=duClone(r);
      const city=duFind(d.location.trim(),'city');
      Object.assign(r,{space:p,displayTitle:d.displayTitle.trim(),location:d.location.trim(),locationTermId:city?.id||'',description:d.description,tags:d.tags,features:[p.size+' m²',p.seats+' osób'],updatedAt:new Date().toISOString()});
      rdLog(r,'parameters','Zaktualizowano dane przestrzeni i wyposażenie');
      if(!persistNow()){toast('Nie udało się zapisać ustawień. Sprawdź rozmiar załączników.','warn');for(const k of Object.keys(r))if(!Object.hasOwn(before,k))delete r[k];Object.assign(r,before);return}
      finishEdit(s);toast('Zapisano zmiany.','ok');redraw();
    };
    return tag;
  }

  function render(host,r,requested){
    rdSample=null;
    const s=rdState(r);
    if(s.owner!==MY_NAME){
      finishEdit(s);
      const initial=rcRange()?.[0]?.slice(0,10)||rcDay();
      Object.assign(s,{owner:MY_NAME,needs:null,draft:null,edit:'',scope:'individual',note:'',target:'',linked:'',day:initial,from:'',to:'',repeatUntil:'',repeatOpen:false,quantity:1});
    }
    const tabs=[['overview','Przegląd',catalogResourceIcon('box')],['rules','Zasady korzystania',ruleGlyph('M12 21H4V3h15v9M8 8h7M8 12h4m2 5 3 3 5-6')],['reservations','Rezerwacje',icon('calendar')],['equipment','Wyposażenie',icon('tools')],['ideas','Powiązane pomysły',icon('idea')],['needs','Powiązane potrzeby',ruleGlyph('M9 15l6-6M7 11l-2 2a4 4 0 0 0 6 6l3-3M10 8l3-3a4 4 0 0 1 6 6l-2 2')],['opinions','Opinie',catalogResourceIcon('opinion')],['history','Historia',icon('clock')]];
    if(!canEdit(r)&&s.draft)finishEdit(s);
    if(requested==='settings'){
      catalogResourceDetailTab='overview';
      setAppHash(resourceHash(r.id),true);
      if(canEdit(r)&&!s.draft)beginEdit(r,s);
    }
    const [tab,caption]=tabs.find(([k])=>k===requested)||tabs[0];
    const editing=s.draft&&['overview','equipment'].includes(tab);
    const view=editing?s.draft:r;
    const contents={overview:()=>overview(r,s),rules:()=>rules(r),reservations:()=>reservation(r,s),equipment:()=>equipment(r),ideas:()=>reRelatedIdeas(r),needs:()=>'<section class="rn"></section>',opinions:()=>catalogResourceOpinionsViewV2(r,{showHeading:false}),history:()=>rdHistory(r)};
    const editContent=()=>`<form class="ms-settings">${editBar(s)}
      ${tab==='overview'?`<div class="ms-columns">${inlineFields(view,s.item,tab)}<div inert>${availability(r,s)}</div></div>`:inlineFields(view,s.item,tab)}
    </form>`;
    const heading=tab==='equipment'?`<div class="ms-line ms-equipment-title"><h1>Wyposażenie</h1>${canEdit(r)?gear():''}</div>`:['opinions','history'].includes(tab)?'<h1>'+h(caption)+'</h1>':'';
    host.innerHTML=`<div class="ms-layout"><aside class="ms-side">
      <div class="ms-id">${pic(view.space.images[0],title(view))}<div><strong>${h(title(view))}</strong><span>${dictionaryNavIcon('location')}${h(view.location)}</span></div></div>
      ${tabs.map(([k,text,svg])=>button('tab',svg+h(text),'',`data-key="${k}" aria-pressed="${tab===k}"`)).join('')}</aside>
      <div class="ms-content" role="region" aria-label="${a(caption)}">${editing?editContent():heading+contents[tab]()}</div></div>`;
    const root=host.querySelector('.ms-layout');
    if(tab==='needs')roomNeeds.mount(root.querySelector('.rn'),r,s);
    const commitTag=editing?bindInline(root,r,s,tab):null;
    function choose(day){
      s.day=day;s.week=rdWeek(day);s.endDay=day;s.from='';s.to='';
      if(s.repeatOpen&&s.repeatUntil<day)s.repeatUntil=rdDayAdd(day,14);
    }
    function refresh(){renderCatalogResourceDetail()}
    function zoom(i){
      const images=r.space.images;
      appModal(`<h3>${h(title(r))}</h3><div class="ms-light">${pic(images[i],title(r))}<div class="ms-line">${button('left','‹','ch-btn-secondary','aria-label="Poprzednie zdjęcie"')}${i+1} / ${images.length}${button('right','›','ch-btn-secondary','aria-label="Następne zdjęcie"')}</div></div>`,'ms-modal');
      const el=document.querySelector('#app-modal .ms-light');
      el.querySelector('[data-ms=left]').onclick=()=>zoom((i+images.length-1)%images.length);
      el.querySelector('[data-ms=right]').onclick=()=>zoom((i+1)%images.length);
    }
    root.onclick=e=>{
      const btn=e.target.closest('button[data-ms]');if(!btn||btn.closest('.ms-settings'))return;
      const {ms,key,day,i,j}=btn.dataset;
      switch(ms){
        case 'edit-space':
          if(!canEdit(r))return;
          beginEdit(r,s);
          return refresh();
        case 'tab':{
          commitTag?.();
          return rdTab(key);
        }
        case 'room-term':return openDictionaryEntry('resource-room');
        case 'profile':return openMember(Number(key));
        case 'zoom':return zoom(+i);
        case 'competencies':return openProfileCompetencyManager();
        case 'tasks':return showDictionaryCompetencyUsage(key,'tasks');
        case 'mandate':{
          appModal(`<h3>Poproś o mandat</h3><p>Skopiuj prośbę i przekaż ją osobie upoważnionej do nadania mandatu w organizacji.</p>
            <textarea rows="4" aria-label="Treść prośby">Proszę o przyznanie mandatu reprezentanta organizacji w celu korzystania z przestrzeni „${h(title(r))}”.</textarea>
            <div class="app-modal-actions"><button type="button" class="ch-btn-secondary" onclick="closeAppModal()">Anuluj</button>
            <button type="button" class="ch-btn-primary" data-copy-request>Kopiuj prośbę</button></div>`);
          const modal=document.getElementById('app-modal');
          modal.querySelector('[data-copy-request]').onclick=async()=>{
            const field=modal.querySelector('textarea');
            try{await navigator.clipboard.writeText(field.value);toast('Skopiowano prośbę.','ok')}
            catch{field.select();toast('Skopiuj zaznaczoną treść.','warn')}
          };
          return;
        }
        case 'share':return shareCatalogResource(r.id);
        case 'like':{
          const before=r.spaceLikes||[];
          r.spaceLikes=before.includes(MY_NAME)?before.filter(n=>n!==MY_NAME):[...before,MY_NAME];
          rdPersist(r,{spaceLikes:before});break;
        }
        case 'book':if(!s.edit)choose(s.day);return rdTab('reservations');
        case 'day':choose(day);break;
        case 'today':choose(rcDay());break;
        case 'prev':case 'next':{
          const sign=ms==='next'?1:-1;
          if(tab==='reservations')choose(rdDayAdd(s.day,7*sign));
          else {const date=new Date(s.day.slice(0,7)+'-01T12:00Z');date.setUTCMonth(date.getUTCMonth()+sign);choose(date.toISOString().slice(0,10))}
          break;
        }
        case 'slot':{
          const start=480+Number(j)*30;
          const from=day+'T'+time(start),to=day+'T'+time(start+30);
          if(btn.getAttribute('aria-pressed')==='true'){s.from='';s.to=''}
          else if(s.day===day&&s.from&&from>=s.from&&rdCapacity(r,s.from,to,s.edit))s.to=to;
          else {choose(day);s.from=from;s.to=to}
          break;
        }
        case 'scope':s.scope=key;s.target='';s.linked='';break;
        case 'cancel-edit':s.edit='';s.note='';s.repeatOpen=false;s.repeatUntil='';choose(s.day);break;
        case 'submit':{
          const prior=r.reservations.length,changed=s.edit;
          rdSubmit();
          if(r.reservations.length>prior||changed&&!s.edit){
            s.note='';s.repeatOpen=false;s.repeatUntil='';choose(s.day);
          }
          break;
        }
        default:return;
      }
      refresh();
    };
    root.oninput=e=>{if(e.target.matches('[data-note]'))s.note=e.target.value};
    root.onchange=e=>{
      const el=e.target,{field,time:key}=el.dataset;
      if(key)s[key]=el.value?s.day+'T'+el.value:'';
      else if(field==='day'&&el.value)choose(el.value);
      else if(field==='repeatOpen'){s.repeatOpen=el.checked;s.repeatUntil=el.checked?rdDayAdd(s.day,14):''}
      else if(field==='repeatUntil'||field==='target')s[field]=el.value;
      else return;
      refresh();
    };
  }
  const equipmentChoices=()=>[...new Set([...rcResourceTerms().filter(x=>x.resourceType==='item').map(x=>x.name),'Mikrofon bezprzewodowy','Mikrofon stołowy','Projektor','Krzesła konferencyjne','Tablica suchościeralna','Kamera konferencyjna','Ekran','Głośniki'])];
  return {render,pic,seed,amenities,amenityPaths,amenityGroups,defaultAmenities};
})();
if(!catalogResources.some(row=>row.id==='meeting-space-001'))catalogResources.unshift(meetingSpace.seed());

