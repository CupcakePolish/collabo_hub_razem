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
    for(const [offset,by,name,from,to] of [[4,'Anna Wiśniewska','Warsztaty dla młodzieży','10:00','12:00'],[1,'Katarzyna Zielińska','Konsultacje','13:00','15:00']]){
      let day=rdDayAdd(monday,offset);
      if(day<=today)day=rdDayAdd(day,7);
      reservations.push({id:'meeting-request-'+offset,title:name,from:day+'T'+from,to:day+'T'+to,by,quantity:1,scope:'individual',approval:'owner',status:'pending',createdAt:new Date().toISOString()});
    }
    const exception=rdDayAdd(monday,3);
    return {id:'meeting-space-001',termId:'resource-room',name:'Sala spotkań',displayTitle:'Sala spotkań',brand:'',type:'Przestrzeń',typeKey:'space',category:'Przestrzeń',categoryKey:'space',resourceType:'space',code:'PRZ-012',source:'community',status:'available',statusLabel:'Dostępna',createdAt:new Date().toISOString(),location:'Wrocław',owner:'Patrycja Kowalska',caretaker:'Patrycja Kowalska',addedBy:'Patrycja Kowalska',approval:'caretaker',sharing:'free',capacity:1,quantity:'1 sala',unit:'sala',features:['45 m²','12 osób'],tags:['Warsztaty','Konsultacje','Spotkania'],description:'Sala do spotkań stacjonarnych i hybrydowych. Ma duży ekran, kamerę konferencyjną, tablicę suchościeralną i regulowane oświetlenie.',photo:'',reservations,
      schedule:{mode:'weekly',days:[1,2,3,4,5],start:'08:00',end:'18:00',exceptions:[{kind:'unavailable',from:exception+'T12:00',to:exception+'T13:00'}]},
      space:{type:'Sala konferencyjna',size:45,seats:12,country:'Polska',region:'Dolnośląskie',street:'ul. Przykładowa 12',building:'Budynek A',floor:'2',room:'214',hidden:true,images:[0,1,2],
      items:[{name:'Projektor',qty:1,unit:'szt.',model:'Epson EB-FH52',photos:[3],description:'Kabel HDMI w szafce.',params:['HDMI','4000 ANSI lm'],link:'projector-014',pdf:{name:'Instrukcja projektora.pdf',data:'assets/meeting-projector.pdf'}},
        {name:'Krzesła konferencyjne',qty:12,unit:'szt.',model:'',photos:[1],description:'Tapicerowane krzesła przy stole konferencyjnym.',params:[]},
        {name:'Tablica suchościeralna',qty:1,unit:'szt.',model:'120 × 90 cm',photos:[2],description:'Markery i gąbka na półce pod tablicą.',params:[]}]}};
  }
  function blocks(r,day,exclude='',availabilityOnly=false){
    const events=rdOccurrences(r,day).filter(e=>e.id!==exclude&&(!availabilityOnly||e.status!=='pending'));
    const regular=availabilityOnly&&r.schedule?.exceptions?.length?
      {...r,schedule:{...r.schedule,exceptions:r.schedule.exceptions.filter(x=>x.kind==='available')}}:r;
    const list=[];
    for(let n=0;n<1440;n+=30){
      const from=day+'T'+time(n),to=rdEnd(day,time(n+30));
      const used=events.reduce((sum,e)=>sum+(e.start<Date.parse(to)&&e.end>Date.parse(from)?Number(e.quantity)||1:0),0);
      const kind=!rdScheduled(r,from,to)?'closed':used?'taken':'free';
      const outside=availabilityOnly&&kind==='closed'&&!rdScheduled(regular,from,to);
      const last=list.at(-1);
      if(last?.kind===kind&&last.used===used&&last.outside===outside)last.end=n+30;
      else list.push({start:n,end:n+30,kind,used,outside});
    }
    return list;
  }
  const statusText={closed:'Niedostępna',taken:'Zarezerwowana',free:'Dostępna'};
  const weekdays=['Pn','Wt','Śr','Cz','Pt','So','Nd'];
  function daySummary(day,list,limit){
    const date=rdFormat(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const rows=list.map(({start,end,kind,used})=>{
      const partial=kind==='taken'&&used<limit;
      const label=partial?used+' z '+limit+' rezerwacji':kind==='free'?'Wolna':kind==='closed'?'Niedostępna':'Zarezerwowana';
      const hint=partial?'Możesz poprosić o drugą rezerwację.': '';
      return `<div class="ms-period"><strong>${start===0&&end===1440?'Cały dzień':time(start)+'–'+time(end)}</strong>
        <span class="ms-state ${partial?'partial':kind}">${label}${partial?'<i tabindex="0" aria-label="Sala dopuszcza dwie równoległe rezerwacje" title="Sala dopuszcza dwie równoległe rezerwacje">i</i>':''}</span>
        ${hint?`<small>${hint}</small>`:''}</div>`;
    }).join('');
    return `<section class="ms-summary" aria-live="polite"><h3>${icon('calendar')}${h(date[0].toLocaleUpperCase('pl')+date.slice(1))}</h3>${rows}</section>`;
  }
  function availability(r,s,creating=false){
    const limit=r.schedule?.parallel?2:1;
    let intervals=[];
    const first=s.day.slice(0,7)+'-01',offset=(new Date(first+'T12:00Z').getUTCDay()+6)%7;
    const days=new Date(Date.UTC(+first.slice(0,4),+first.slice(5,7),0)).getUTCDate();
    const cells=Array.from({length:days},(_,i)=>{
      const day=rdDayAdd(first,i),all=blocks(r,day,'',true);
      const list=all.slice();
      if(list.length>1&&list[0].outside)list.shift();
      if(list.length>1&&list.at(-1).outside)list.pop();
      if(day===s.day)intervals=list;
      const type=!list.some(b=>b.kind!=='closed'&&b.used<limit)?'closed':list.every(b=>b.kind==='free')?'free':'partial';
      return button('day',`${i+1}<i class="${type}"></i>`,'',`data-day="${day}" aria-pressed="${day===s.day}" aria-label="${dayName(day)}, ${statusText[type]||'Częściowo dostępna'}"`);
    }).join('');
    return `<aside class="ms-availability"><h2>${icon('calendar')} Dostępność</h2>
      <div class="ms-line">${button('prev','‹','','aria-label="Poprzedni miesiąc"')}<strong>${rdFormat(first,{month:'long',year:'numeric'})}</strong>${button('next','›','','aria-label="Następny miesiąc"')}</div>
      <div class="ms-month">${weekdays.map(d=>'<span>'+d+'</span>').join('')}${'<span></span>'.repeat(offset)}${cells}</div>
      ${creating?draftSchedule(r):`<div class="ms-legend"><span><i class="free"></i>Dostępna</span><span><i class="partial"></i>Częściowo</span><span><i class="closed"></i>Niedostępna</span></div>
      ${daySummary(s.day,intervals,limit)}
      ${button('book','Przejdź do rezerwacji <span aria-hidden="true">→</span>','ch-btn-primary ms-wide')}
      <div class="ms-approver">${person(r.owner,'Rezerwacje zatwierdza')}
      ${button('room-chat',ruleGlyph('M21 11a9 8 0 0 1-9 8H9l-5 3 1-6a8 8 0 0 1-2-5 9 8 0 0 1 18 0Z'),'','aria-label="Otwórz rozmowę o sali" title="Rozmowa o sali"')}</div>`}</aside>`;
  }
  const pencil=()=>ruleGlyph('M4 16L16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1z M14 6l4 4');
  function noteFiles(files,edit){
    return files.map((file,i)=>`<span class="ms-note-file">
      <button type="button" class="ms-file-name" data-index="${i}" aria-expanded="false" title="${a(file.name)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h6"/></svg><span>${h(file.name)}</span></button>
      ${edit?`<button type="button" data-file-action="remove" aria-label="Usuń plik ${a(file.name)}">×</button>`:''}
      <span class="ms-file-options" hidden><button type="button" data-file-action="open">Otwórz</button><button type="button" data-file-action="download">Pobierz</button></span>
    </span>`).join('');
  }
  function noteCard(p,kind,key,name,text,fallback,edit){
    const id=kind+':'+key,files=p.noteFiles?.[id]||[],runs=p.noteRuns?.[id];
    const content=text.trim()&&runs?.length?runs.map(([str,b,i])=>{
      const value=h(str),body=b?`<b>${value}</b>`:value;
      return i?`<i>${body}</i>`:body;
    }).join(''):h(text.trim()?text:edit?'':fallback);
    const tools=`<div class="ms-note-tools">
      <button type="button" data-tool="bold" title="Pogrubienie" aria-label="Pogrubienie"><b>B</b></button>
      <button type="button" data-tool="italic" title="Kursywa" aria-label="Kursywa"><i>I</i></button>
      <input type="file" multiple hidden><button type="button" data-tool="file">+ plik</button>
      <button type="button" data-tool="emoji" title="Dodaj emotkę" aria-label="Dodaj emotkę"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 10h.2M15 10h.2M8 14q4 5 8 0"/></svg></button>
    </div>`;
    return `<div class="ms-note${edit?' ms-note-edit':''}" data-note-id="${a(id)}">
      <div class="ms-note-text" ${edit?`contenteditable="true" role="textbox" aria-multiline="true" aria-label="Opis – ${a(name)}" data-placeholder="${a(fallback||'Dodaj opis…')}" data-${kind}="${a(key)}"`:''}>${content}</div>
      <div class="ms-note-files">${noteFiles(files,edit)}</div>${edit?tools:''}</div>`;
  }
  function readRuns(editor){
    const runs=[];
    function visit(node,b=false,i=false){
      if(node.nodeType===3){runs.push([node.data,b,i]);return;}
      if(node.nodeName==='BR'){runs.push(['\n',false,false]);return;}
      if(node.previousSibling&&/^(DIV|P)$/.test(node.nodeName))runs.push(['\n',false,false]);
      for(const child of node.childNodes)visit(child,b||/^(B|STRONG)$/.test(node.nodeName),i||/^(I|EM)$/.test(node.nodeName));
    }
    for(const child of editor.childNodes)visit(child);
    return runs;
  }
  function useNoteFile(file,action){
    try{
      const data=atob(file.data.split(',')[1]);
      const type=/^(application\/pdf|text\/plain|image\/(png|jpeg|gif|webp|avif)|audio\/(mpeg|ogg|wav)|video\/(mp4|webm))$/.test(file.type)?file.type:'application/octet-stream';
      const url=URL.createObjectURL(new Blob([Uint8Array.from(data,c=>c.charCodeAt(0))],{type}));
      const link=document.createElement('a');link.href=url;
      if(action==='download'||type==='application/octet-stream'){
        if(action==='open')toast('Ten format otworzysz po pobraniu pliku.');
        link.download=file.name;
      }else{link.target='_blank';link.rel='noopener noreferrer';}
      link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch{toast('Nie udało się odczytać załącznika.','warn');}
  }
  function purposes(r,edit){
    const choices=duCatalog().rows.filter(x=>x.branch==='purposes'&&x.category==='concept'&&x.status==='active');
    const tags=r.tags||[],p=r.space,selected=new Set();
    const cards=tags.map((tag,i)=>{
      const term=choices.find(x=>x.id===p.purposeIds?.[tag])||choices.find(x=>duNorm(x.name)===duNorm(tag));
      const key=term?.id||tag,name=term?.name||tag;
      selected.add(key);
      const text=p.purposeDescriptions?.[key]||'';
      const fallback=term?.definition?.trim()||'Brak opisu przeznaczenia.';
      const link=term&&!edit?button('purpose',h(name),'ms-purpose-name idc-hover-label',`data-key="${a(key)}" data-tooltip="Kliknij, aby otworzyć w słowniku" aria-label="${a(name)} – otwórz w słowniku"`):`<strong>${h(name)}</strong>`;
      const heading=`<span class="ms-purpose-icon">${term?duEntryIcon(term):dictionaryNavIcon('concept')}</span>${link}
        <svg class="ms-purpose-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>
        ${edit?button('untag','×','ms-purpose-remove',`data-i="${i}" aria-label="Usuń ${a(name)}" title="Usuń przeznaczenie"`):''}`;
      return `<details class="ms-purpose" ${edit?'open':''}><summary class="ms-purpose-head">${heading}</summary>
        ${noteCard(p,'purpose-description',key,name,text,fallback,edit)}
      </details>`;
    });
    const missing=choices.filter(x=>!selected.has(x.id));
    if(edit&&missing.length)cards.push(`<select aria-label="Dodaj przeznaczenie" data-purpose>${options([['','＋ Dodaj przeznaczenie'],...missing.map(x=>[x.id,x.name])],'')} </select>`);
    return cards.length?`<h2>Przeznaczenie</h2><div class="ms-purposes">${cards.join('')}</div>`:'';
  }
  function overview(r,s,edit=false){
    const p=r.space;
    const address=!p.hidden||canEdit(r)||rdBookings(r).some(x=>x.by===MY_NAME&&x.status==='confirmed'&&(x.repeatUntil||x.to.slice(0,10))>=rcDay());
    const place=[r.location,p.country].filter(Boolean).join(', ');
    const exact=[p.street,p.building,p.floor&&'Piętro '+p.floor,p.room&&'Sala '+p.room].filter(Boolean).join(', ');
    const liked=(r.spaceLikes||[]).includes(MY_NAME);
    return `<div class="ms-columns"><section class="ms-overview">
      <div class="ms-line"><h1>${h(title(r)||'Dodaj nazwę')}</h1>${button('like',liked?'♥':'♡','ms-square',`aria-label="Ulubione" aria-pressed="${liked}"`)}${button('share','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.5 10.5l7-4m-7 7 7 4"/></svg>','ms-square','aria-label="Udostępnij"')}</div>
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
      <div class="ms-facts"><div>${icon('tools')}<strong>${+p.size} m²</strong><small>Powierzchnia</small></div><div>${icon('team')}<strong>${+p.seats} ${polishCountWord(p.seats,'osoba','osoby','osób')}</strong><small>Pojemność</small></div><div>${icon('tag')}<strong>${h(rcTerms[r.sharing]||'Bezpłatnie')}</strong></div></div>
      <h2>O przestrzeni</h2><div class="ms-copy">${formatDescription(r.description)}</div>
      ${purposes(r,edit)}
      <div class="ms-people">${person(r.owner,'Właściciel')}${person(r.caretaker,'Opiekun')}</div>
      </section>${availability(r,s)}</div>`;
  }
  function formatDescription(value){
    return h(value||'').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/_([^_\n]+)_/g,'<em>$1</em>').replace(/^- /gm,'• ');
  }
  const owner=r=>r.owner===MY_NAME;
  const hours=Array.from({length:49},(_,i)=>time(i*30));
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
  const weekdayNames=['Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota','Niedziela'];
  const slotsFor=(schedule,i)=>schedule.weeklySlots?.[i]??(schedule.days?.includes((i+1)%7)?[[schedule.start,schedule.end]]:[]);
  function calendarDays(r,s){
    if(s.period==='day')return [s.day];
    const monday=rdWeek(s.day),days=weekdays.map((_,i)=>rdDayAdd(monday,i));
    return days.slice(5).some(day=>day===s.day||r.schedule?.exceptions?.some(x=>x.from.slice(0,10)===day)||rdOccurrences(r,day).length||blocks(r,day).some(b=>b.kind==='free'))?days:days.slice(0,5);
  }
  function extent(r,days){
    let start=480,end=1080;
    for(const day of days)for(const b of blocks(r,day)){
      if(b.kind==='closed')continue;
      start=Math.min(start,Math.floor(b.start/60)*60);
      end=Math.max(end,Math.ceil(b.end/60)*60);
    }
    return {start,end};
  }
  const action=(key,text,id='',cls='ch-btn-secondary',extra='')=>`<button type="button" class="${cls}" data-rb="${key}" data-ref="${a(String(id))}" ${extra}>${text}</button>`;
  function bookingName(b){
    if(b.title)return b.title;
    if(b.scope==='idea')return ideas.find(x=>String(x.id)===String(b.target))?.title||'Pomysł';
    if(b.scope==='team')return projectTeams.find(x=>String(x.id)===String(b.target))?.name||'Zespół';
    return b.by===MY_NAME?'Moja rezerwacja':b.by||'Rezerwacja';
  }
  function roomParts(r,s){
    if(!s.from||!s.to||s.from>=s.to)return [];
    const result=[];
    for(const t of hours.slice(0,-1)){
      const from=s.day+'T'+t,to=rdEnd(s.day,time(minutes(t)+30));
      if(from<s.from||to>s.to||!rdScheduled(r,from,to))continue;
      if(result.at(-1)?.to===from)result.at(-1).to=to;
      else result.push({from,to});
    }
    return result;
  }
  const spanText=b=>rdParts(b).map(p=>rdClock(p.from)+'–'+(rdClock(p.to)==='00:00'?'24:00':rdClock(p.to))).join(' · ');
  const when=b=>dayName(b.from.slice(0,10))+' · '+spanText(b);
  const bookingStatus=b=>b.alternative?'W trakcie zmiany terminu':b.status==='cancelled'&&b.cancelledBy&&b.cancelledBy!==b.by?'Usunięta przez właściciela':rdLabels[b.status];
  function dayEvents(r,day,start,end,filter='all',exclude=''){
    const targets=new Set(['idea','team'].flatMap(scope=>rdTargets(scope).map(([id])=>scope+':'+id)));
    const offset=t=>t>=Date.parse(rdEnd(day,'24:00'))?1440:new Date(t).getHours()*60+new Date(t).getMinutes();
    const events=rdOccurrences(r,day).filter(b=>b.id!==exclude&&(filter==='all'||(filter==='mine'?b.by===MY_NAME:b.scope===filter&&(targets.has(b.scope+':'+b.target)||b.by===MY_NAME)))).map(b=>{
      const readable=rdMayRead(r,b),kind=b.alternative&&readable?'changing':b.status==='pending'?'pending':'confirmed';
      return {start:offset(b.start),end:offset(b.end),kind,title:readable?(b.alternative?'Zmiana · ':'')+(b.purpose||bookingName(b)):kind==='pending'?'Prośba':'Rezerwacja',id:b.id,day};
    });
    if(filter==='all'){
      const exceptions=r.schedule?.exceptions||[];
      for(const b of blocks(r,day).filter(x=>x.kind==='closed')){
        for(let n=Math.max(start,b.start);n<Math.min(end,b.end);n+=30){
          const ref=exceptions.findIndex(x=>x.kind!=='available'&&x.from<=day+'T'+time(n)&&x.to>day+'T'+time(n));
          const last=events.at(-1);
          if(last?.ref===ref&&last.end===n)last.end=n+30;
          else events.push({start:n,end:n+30,kind:'closed',ref,title:ref<0?'Poza godzinami':owner(r)&&exceptions[ref].label||'Blokada'});
        }
      }
    }
    events.sort((x,y)=>x.start-y.start);
    let group=[],until=-1,lanes=[];
    for(const v of events){
      if(v.start>=until){group=[];lanes=[];}
      until=Math.max(until,v.end);
      const lane=lanes.findIndex(t=>t<=v.start);
      v.lane=lane<0?lanes.length:lane;
      lanes[v.lane]=v.end;group.push(v);
      for(const item of group)item.width=lanes.length;
    }
    return events;
  }
  function eventTile(v,start,end,selecting=false){
    const text=`<b>${v.kind==='pending'?'◷ ':v.kind==='confirmed'?'✓ ':''}${h(v.title)}</b> <span>${time(v.start)}–${time(v.end)}</span>`;
    const style=end?`style="top:${100*(v.start-start)/(end-start)}%;height:${100*(v.end-v.start)/(end-start)}%;left:${100*v.lane/v.width}%;width:${100/v.width}%"`:'';
    const attrs=`${style} title="${a(v.title)} · ${time(v.start)}–${time(v.end)}" data-date="${v.day||''}"`;
    const cls='rb-event '+v.kind;
    if(!selecting&&(v.id||v.ref>=0))return action(v.id?'event':'block-info',text,v.id||v.ref,cls,attrs);
    return `<div class="${cls}" ${attrs}>${text}</div>`;
  }
  function calendar(r,s){
    const days=calendarDays(r,s),{start,end}=extent(r,days),length=end-start;
    const filter=s.bookingFilter||'all';
    const columns=days.map(day=>({day,events:dayEvents(r,day,start,end,filter)}));
    const list=columns.map(({day,events})=>events.length?`<h3>${dayName(day)}</h3>${events.map(v=>eventTile(v)).join('')}`:'').join('');
    return `<div class="rb-controls">
      ${action('today','Dzisiaj')}${action('move','‹',-1,'ch-btn-secondary','aria-label="Wstecz"')}${action('move','›',1,'ch-btn-secondary','aria-label="Dalej"')}
      <label class="rb-date">${days.length>1?rdFormat(days[0])+' – ':''}${dayName(days.at(-1))} ⌄<input type="date" data-rb-field="date" value="${s.day}" aria-label="Wybierz dzień"></label>
      <select aria-label="Okres" data-rb-field="period">${options([['week','Tydzień'],['day','Dzień']],s.period)}</select>
      <select aria-label="Filtr terminów" data-rb-field="bookingFilter">${options([['all','Wszystkie terminy'],['mine','Tylko moje rezerwacje'],['idea','Rezerwacje moich pomysłów'],['team','Rezerwacje moich zespołów']],filter)}</select>
      ${action('view',icon('calendar')+' Kalendarz','grid',s.list?'ch-btn-secondary':'ch-btn-primary')}${action('view','☰ Lista','list',s.list?'ch-btn-primary':'ch-btn-secondary')}</div>
      ${s.list?`<div class="rb-list">${list||'Brak terminów w wybranym okresie.'}</div>`:
      `<div class="rb-scroll"><div class="rb-grid" style="--days:${days.length};--hours:${length/60}">
        <div><div class="rb-day"></div>${Array.from({length:length/60},(_,i)=>`<div class="rb-hour">${time(start+i*60)}</div>`).join('')}</div>
        ${columns.map(({day,events})=>`<div><div class="rb-day">${rdFormat(day,{weekday:'short',day:'numeric',month:'short'})}</div><div class="rb-track">${events.map(v=>eventTile(v,start,end)).join('')}</div></div>`).join('')}</div></div>`}
      <div class="ms-legend"><span><i class="open"></i>Wolny termin</span><span><i class="confirmed"></i>Potwierdzona</span><span><i class="pending"></i>Prośba</span><span><i class="changing"></i>Zmiana terminu</span><span><i class="closed"></i>Blokada</span></div>`;
  }
  function requestList(r,s,requests){
    const mine=s.bookingTab==='mine';
    const rows=mine?rdBookings(r).filter(b=>b.by===MY_NAME).sort((a,b)=>b.from.localeCompare(a.from)):requests;
    const b=rows.find(x=>x.id===s.bookingId)||rows[0];
    if(!b)return `<p>${mine?'Nie masz jeszcze rezerwacji.':'Brak próśb do rozpatrzenia.'}</p>`;
    const scope={individual:'Dla siebie',team:'Zespół',idea:'Pomysł'};
    return `<div class="rb-split"><section><h2>${mine?'Moje rezerwacje':'Do rozpatrzenia'}</h2>
      ${rows.map(x=>action('select',invitationAvatarHTML(x.by)+`<span><b>${h(bookingName(x))}</b>${h(mine||x.alternative?bookingStatus(x):x.by+' · '+scope[x.scope])}<small>${when(x)}</small></span>${dictionaryNavIcon('arrow')}`,x.id,'rb-row',`aria-pressed="${x===b}"`)).join('')}</section>
      <aside class="rb-card rb-summary" data-summary="${a(b.id)}"></aside></div>`;
  }
  function scheduleView(r,s,creating=false){
    if(!s.plan)s.planDirty=false;
    const plan=s.plan??=structuredClone(r.schedule);
    plan.exceptions??=[];
    plan.weeklySlots??=weekdayNames.map((_,i)=>slotsFor(plan,i));
    const clock=(i,j,k,val)=>`<select aria-label="${weekdayNames[i]} ${k?'do':'od'}" data-range="${i},${j},${k}">${options((k?hours.slice(1):hours.slice(0,-1)).map(t=>[t,t]),val)}</select>`;
    return `<div class="rb-split rb-plan"><section class="rb-card"><h2>Stałe godziny dostępności</h2><p>Poza tymi godzinami sala jest niedostępna.</p>
      ${plan.weeklySlots.map((ranges,i)=>`<div class="rb-weekday">
        <label><input type="checkbox" role="switch" data-weekday="${i}" ${ranges.length?'checked':''}>${weekdayNames[i]}</label>
        <div>${ranges.map(([from,to],j)=>`<div class="rb-range">${clock(i,j,0,from)} – ${clock(i,j,1,to)}
          ${action(j?'remove':'plus',j?'⊖':'⊕',i+','+j,'rb-plain',`aria-label="${j?'Usuń zakres':'Dodaj zakres'}"`)}</div>`).join('')||'Niedostępna'}</div></div>`).join('')}</section>
      <aside class="rb-card"><h2>${icon('calendar')} Wyjątki od harmonogramu</h2><p>Wyjątki mają pierwszeństwo przed stałymi godzinami.</p>
        ${plan.exceptions.map((v,i)=>`<div class="rb-ex"><div><b>${dayName(v.from.slice(0,10))}</b><small>${h(v.label||(v.kind==='available'?'Dostępna':'Blokada'))} · ${rdClock(v.from)}–${rdClock(v.to)==='00:00'?'24:00':rdClock(v.to)}</small></div>
        ${action('exception','✎',i,'rb-plain','aria-label="Edytuj wyjątek"')}${action('delete','×',i,'rb-plain','aria-label="Usuń wyjątek"')}</div>`).join('')}
        ${action('exception','＋ Dodaj wyjątek','','ch-btn-secondary ms-wide')}
        <h3>Równoległe rezerwacje</h3>
        <label class="ms-check"><input type="checkbox" data-parallel ${plan.parallel?'checked':''}> Pozwól na dwie rezerwacje jednocześnie</label>
        <p>Można wysłać prośbę o zajęty termin. Limit dotyczy potwierdzonych rezerwacji.</p>
        <h3>Domyślna dostępność</h3><p>Dni bez ustawionych godzin pozostają niedostępne.</p>
        ${creating?'':`<div class="rb-controls">${action('discard','Odrzuć zmiany')}${action('save','Zapisz harmonogram','','ch-btn-primary')}</div>`}
      </aside></div>`;
  }
  function savePlan(r,s,plan,creation){
    if(!owner(r))return false;
    for(const ranges of plan.weeklySlots||[]){
      ranges.sort((x,y)=>x[0].localeCompare(y[0]));
      if(ranges.some(([from,to],i)=>from>=to||i&&from<ranges[i-1][1])){
        toast('Sprawdź kolejność godzin i usuń nakładające się przedziały.','warn');return false;
      }
    }
    const test={...r,schedule:plan};
    for(const b of rdBookings(r)){
      if(!['pending','confirmed'].includes(b.status))continue;
      for(let day=b.from.slice(0,10);day<=(b.repeatUntil||b.from.slice(0,10));day=rdDayAdd(day,7)){
        for(const part of rdParts(b)){
          const from=day+part.from.slice(10),to=rdEnd(day,rdClock(part.to)==='00:00'?'24:00':rdClock(part.to));
          if(Date.parse(to)>Date.now()&&(!rdScheduled(test,from,to)||b.status==='confirmed'&&!rdCapacity(test,from,to,b.id))){
            toast('Zmiana koliduje z rezerwacją lub prośbą na '+dayName(day)+'.','warn');return false;
          }
        }
      }
    }
    if(creation){
      const previous=r.schedule;
      r.schedule=plan;
      if(!creation.save()){r.schedule=previous;return false;}
      s.plan=null;s.planDirty=false;
      return true;
    }
    const snapshot={schedule:r.schedule,resourceHistory:duClone(r.resourceHistory||[])};
    r.schedule=plan;rdLog(r,'parameters','Zmieniono dostępność sali');
    if(!rdPersist(r,snapshot)){toast('Nie udało się zapisać harmonogramu.','warn');return false;}
    s.plan=null;toast('Zapisano harmonogram.','ok');return true;
  }
  function timeDialog(r,s,mode,ref,creation){

    if(!s.planDirty&&mode!=='exception')s.plan=null;
    const plan=structuredClone(s.plan||r.schedule);
    plan.exceptions??=[];
    const existing=['exception','change-block'].includes(mode)&&ref!==''&&plan.exceptions[+ref];
    const v=existing;
    const day=v?v.from.slice(0,10):s.day;
    const clock=(key,list,selected)=>`<select name="${key}">${options(list.map(t=>[t,t]),selected)}</select>`;
    appModal(`<form id="rb-dialog" class="rb-dialog"><h3>${mode==='change-block'?'Zmień blokadę':mode==='block'?'Zablokuj termin':'Wyjątek od harmonogramu'}</h3>
      <label>Data<input name="day" type="date" required value="${day}"></label>
      ${mode==='exception'?`<label>Rodzaj<select name="kind">${options([['unavailable','Blokada'],['available','Dodatkowa dostępność']],v?.kind)}</select></label>`:''}
      <label>Nazwa<input name="label" placeholder="Np. serwis" value="${a(v?.label||'')}"></label>
      <div class="ms-pair"><label>Od ${clock('from',hours.slice(0,-1),v?rdClock(v.from):'00:00')}</label>
      <label>Do ${clock('to',hours.slice(1),v&&rdClock(v.to)!=='00:00'?rdClock(v.to):'24:00')}</label></div>
      <div class="app-modal-actions"><button type="button" class="ch-btn-secondary" onclick="closeAppModal()">Anuluj</button>
      <button class="ch-btn-primary">${mode==='block'?'Zablokuj':'Zastosuj'}</button></div></form>`);
    document.getElementById('rb-dialog').onsubmit=e=>{
      e.preventDefault();
      if(!owner(r)||(creation?!creation.active():rdRow()!==r)||s.owner!==MY_NAME)return;
      const data=Object.fromEntries(new FormData(e.target)),from=data.day+'T'+data.from,to=rdEnd(data.day,data.to);
      if(from>=to)return toast('Koniec musi być później niż początek.','warn');
      {
        const next={from,to,kind:data.kind||'unavailable',label:data.label.trim()};
        if(existing)plan.exceptions.splice(+ref,1);
        if(plan.exceptions.some(x=>x.from<to&&from<x.to))return toast('Ten zakres pokrywa się z innym wyjątkiem.','warn');
        plan.exceptions.push(next);plan.exceptions.sort((x,y)=>x.from.localeCompare(y.from));
        if((mode==='block'||mode==='change-block')&&!s.plan){if(!savePlan(r,s,plan))return;}
        else{creation?.remember();s.plan=plan;s.planDirty=true;s.bookingTab='schedule';toast(creation?'Dodano wyjątek. Zapisz szkic, aby go zachować.':'Wyjątek dodano do szkicu. Zapisz harmonogram, aby go zastosować.','ok');}
      }
      closeAppModal();if(creation)creation.draw();else renderCatalogResourceDetail();
    };
  }
  function changeTime(r,b,key,alt,cancel){
    if(!rdMayRead(r,b)||!r.reservations.includes(b)||!['pending','confirmed'].includes(b.status))return false;
    const proposal=b.alternative,send=key==='send';
    if(send&&proposal)return false;
    if(!send&&(!proposal||(proposal.by||r.owner)===MY_NAME))return false;
    const next=send?alt:proposal;
    if(key!=='decline'&&(Date.parse(next.from)<=Date.now()||next.repeatUntil&&next.repeatUntil<next.from.slice(0,10)||!rdSeriesFits(r,{...b,...next},b.id))){
      toast('Termin jest niedostępny. Wybierz przyszły termin w godzinach otwarcia.','warn');return false;
    }
    const before={reservations:duClone(r.reservations),resourceHistory:duClone(r.resourceHistory||[])};
    let text;
    if(send&&r.owner!==b.by){
      b.alternative={...alt,by:MY_NAME,cancelOnDecline:cancel};
      text='Wysłano propozycję zmiany terminu';
    }else{
      if(key==='decline'){
        if(cancel||proposal.cancelOnDecline){
          b.status='cancelled';b.cancelledBy=proposal.cancelOnDecline?proposal.by:MY_NAME;
          text='Odrzucono zmianę i anulowano rezerwację';
        }else text='Odrzucono zmianę. Pozostawiono dotychczasowy termin';
      }else{
        const {from,to,parts,repeatUntil}=next;
        Object.assign(b,{from,to,parts:parts||null,repeatUntil,status:'confirmed',confirmedBy:MY_NAME,confirmedAt:new Date().toISOString()});
        text='Potwierdzono nowy termin';
      }
      delete b.alternative;
    }
    rdLog(r,'reservation',text,b);
    if(!rdPersist(r,before)){toast('Nie udało się zapisać zmiany.','warn');return false;}
    toast(text,'ok');return true;
  }
  function bookings(r,s){
    const requests=owner(r)?(r.reservations||[]).filter(b=>b.alternative?(b.alternative.by||r.owner)!==MY_NAME:b.status==='pending'):[];
    const changes=rdBookings(r).filter(b=>b.by===MY_NAME&&b.alternative&&(b.alternative.by||r.owner)!==MY_NAME).length;
    const tabs=[['calendar','Kalendarz'],...(owner(r)?[['requests','Prośby ('+requests.length+')']]:[]),['mine','Moje rezerwacje'+(changes?' ('+changes+')':'')],...(owner(r)?[['schedule','Dostępność']]:[])];
    if(s.edit)s.bookingTab='new';
    if(s.bookingTab==='new')return `<div class="ms-bookings">${action('back','← Wróć do kalendarza','','rb-back')}${reservation(r,s)}</div>`;
    if(!tabs.some(([key])=>key===s.bookingTab))s.bookingTab='calendar';
    return `<section class="ms-bookings"><div class="rb-heading"><div><h1>Rezerwacje</h1><p>Właściciel: <b>${h(r.owner)}</b></p></div>
      ${owner(r)?action('block','Zablokuj termin'):''}${action('new','＋ Nowa rezerwacja','','ch-btn-primary')}</div>
      <nav>${tabs.map(([key,text])=>action('tab',text,key,'',`aria-pressed="${s.bookingTab===key}"`)).join('')}</nav>
      ${s.bookingTab==='calendar'?calendar(r,s):s.bookingTab==='schedule'?scheduleView(r,s):requestList(r,s,requests)}</section>`;
  }
  function bookingStamp(label,name,at){
    const stamp=at&&Date.parse(at);
    const diff=stamp?Math.max(0,Date.now()-stamp):0;
    const [unit,scale]=diff>=86400000?['day',86400000]:diff>=3600000?['hour',3600000]:['minute',60000];
    const relative=diff<60000?'przed chwilą':new Intl.RelativeTimeFormat('pl').format(-Math.floor(diff/scale),unit);
    return `<div class="rb-stamp"><b>${label}</b>${invitationAvatarHTML(name)}<strong>${h(name)}</strong>
      ${stamp?`<time tabindex="0" data-exact="${a(rdWhen(at))}">${relative}</time>`:''}</div>`;
  }
  function bookingSummary(r,s,b,date,card){
    const read=rdMayRead(r,b),mine=b.by===MY_NAME,manager=owner(r);
    const active=read&&r.reservations.includes(b)&&['pending','confirmed'].includes(b.status);
    const scope={individual:'Dla siebie',team:'Zespół',idea:'Pomysł'};
    const proposal=read&&b.alternative,reply=proposal&&(proposal.by||r.owner)!==MY_NAME;
    const chat=action('chat',ruleGlyph('M3 4h18v13H9l-6 4zM7 10h.3m4.5 0h.3m4.5 0h.3'),b.id,'rc-chat-circle rb-chat','aria-label="Otwórz rozmowę" title="Rozmowa o rezerwacji"');
    const approval=r.resourceHistory?.slice().reverse().find(x=>x.bookingId===b.id&&['Potwierdzona','Potwierdzono rezerwację'].includes(x.text));
    const confirmed=b.status==='confirmed';
    const day=date||b.from.slice(0,10);
    const startDay=b.from.slice(0,10)<rcDay()&&b.repeatUntil?day:b.from.slice(0,10);
    const recurrence=['Co niedzielę','Co poniedziałek','Co wtorek','Co środę','Co czwartek','Co piątek','Co sobotę'][new Date(day+'T12:00').getDay()];
    if(!card)appModal('<section class="ms-bookings rb-summary"></section>','rb-modal');
    const box=card||document.querySelector('#app-modal .rb-summary');
    const close=()=>{if(!card)closeAppModal()};
    const cancelOption=`<label class="rb-opt"><input type="checkbox" name="cancel"> Anuluj rezerwację w razie odrzucenia zmiany</label>`;
    const clock=(key,list,value)=>`<select name="${key}">${options(list.map(t=>[t,t]),value)}</select>`;
    function draw(edit=false){
      const status=confirmed&&!proposal?'✓ Potwierdzona':read?bookingStatus(b):rdLabels[b.status];
      box.innerHTML=`<header class="rb-top"><h2>${read?h(b.by):'Rezerwacja sali'}</h2>${read?chat:''}
        <strong class="rb-pill ${confirmed&&!proposal?'ok':''}">${h(status)}</strong>
        ${card?'':action('close','×','','rb-close','aria-label="Zamknij"')}</header>
        <div class="rb-moment">${icon('calendar')}<strong>${dayName(day)} · ${spanText(b)}</strong></div>
        ${b.repeatUntil?`<div class="rb-moment">${ruleGlyph('M3 4v6h6M21 20v-6h-6M3 10a9 9 0 0 1 16-4M21 14a9 9 0 0 1-16 4')}<div>${recurrence} do ${dayName(b.repeatUntil)}<small>Działania dotyczą całej serii.</small></div></div>`:''}
        ${read?`<dl><dt>Rezerwacja</dt><dd>${h(scope[b.scope]||'Rezerwacja')}${b.scope!=='individual'?' · '+h(bookingName(b)):''}</dd>
        <dt>Cel</dt><dd>${h(b.purpose||b.title||'Nie podano')}</dd>
        ${b.note?`<dt>Wiadomość</dt><dd>${h(b.note)}</dd>`:''}</dl>
        <div class="rb-stamps">${bookingStamp('Rezerwujący',b.by,b.createdAt)}
        ${confirmed?bookingStamp('Zatwierdzenie',b.confirmedBy||approval?.by||r.owner,b.confirmedAt||approval?.at):''}</div>`:'<p>Szczegóły widzą właściciel sali i osoba rezerwująca.</p>'}
        ${edit?`<form class="rb-inline">
          <div class="rb-inputs"><label>${b.repeatUntil?'Początek serii':'Data'}<input type="date" name="day" required min="${rcDay()}" value="${startDay}"></label>
          <label>Od${clock('from',hours.slice(0,-1),rdClock(b.from))}</label>
          <label>Do${clock('to',hours.slice(1),rdClock(b.to)==='00:00'?'24:00':rdClock(b.to))}</label></div>
          <small data-preview aria-live="polite"></small>${mine&&manager?'':cancelOption}
          <footer>${action('back','Wróć')}<button type="submit" class="ch-btn-primary">${mine&&manager?'Zapisz termin':'Wyślij propozycję'}</button></footer></form>`:`
          ${proposal?`<div class="rb-change"><strong>Proponowany termin</strong><p>${when(proposal)}</p>
          ${reply?'':`<small>Propozycja czeka na decyzję drugiej strony.</small>`}
          ${proposal.cancelOnDecline?'<b>Odrzucenie zmiany anuluje rezerwację.</b>':(reply?cancelOption:'<small>Po odmowie pozostanie poprzedni termin, chyba że druga strona wybierze anulowanie.</small>')}</div>`:''}
          ${active?`<footer>
          ${action('cancel',ruleGlyph('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7')+(mine?'Anuluj rezerwację':'Usuń rezerwację'),b.id,'rb-danger')}
          ${proposal?reply?action('decline','Odrzuć zmianę')+action('accept','Przyjmij termin','','ch-btn-primary'):'':`
          ${manager&&!confirmed?action('approve','Potwierdź',b.id,'ch-btn-primary'):''}
          ${action('propose',icon('calendar')+(mine&&manager?'Zmień termin':'Poproś o zmianę terminu'),b.id,'ch-btn-primary')}`}</footer>`:''}`}`;
      if(!edit)return;
      const form=box.querySelector('form');
      function preview(){
        const data=Object.fromEntries(new FormData(form));
        if(!data.day)return null;
        const from=data.day+'T'+data.from,to=rdEnd(data.day,data.to);
        const parts=roomParts(r,{from,to,day:data.day});
        const ok=parts.length&&parts[0].from===from&&parts.at(-1).to===to;
        form.querySelector('[data-preview]').textContent=ok?spanText({parts}):'Wybierz zakres w dostępnych godzinach.';
        return ok?{from,to,parts:parts.length>1?parts:null,repeatUntil:b.repeatUntil}:null;
      }
      form.oninput=preview;preview();
      form.onsubmit=e=>{
        e.preventDefault();
        if(rdRow()!==r||s.owner!==MY_NAME)return;
        const alt=preview();
        if(!alt)return;
        if(alt.from===b.from&&alt.to===b.to)return toast('Wybierz inny termin.','warn');
        if(changeTime(r,b,'send',alt,!!form.querySelector('[name=cancel]')?.checked)){close();renderCatalogResourceDetail();}
      };
      form.querySelector('input').focus();
    }
    draw();
    box.onclick=e=>{
      e.stopPropagation();
      const btn=e.target.closest('[data-rb]');if(!btn||rdRow()!==r||s.owner!==MY_NAME)return;
      const key=btn.dataset.rb;
      if(key==='close')return close();
      if(key==='chat'){close();return rdChat(b.id);}
      if(!active)return;
      if(key==='propose'||key==='back')return draw(key==='propose');
      if(key==='accept'||key==='decline'){
        const cancel=!!box.querySelector('[name=cancel]')?.checked;
        if(key==='decline'&&(cancel||proposal.cancelOnDecline)&&!btn.dataset.confirm){
          btn.dataset.confirm='1';btn.textContent='Odrzuć i anuluj rezerwację';return;
        }
        if(changeTime(r,b,key,null,cancel)){close();renderCatalogResourceDetail();}
        return;
      }
      if(key==='cancel'&&!btn.dataset.confirm){btn.dataset.confirm='1';btn.textContent=mine?'Potwierdź anulowanie':'Potwierdź usunięcie';return;}
      if(['cancel','approve'].includes(key)){close();rdOperate(b.id,key);}
    };
  }
  function blockSummary(r,s,ref){
    const block=r.schedule.exceptions[+ref];
    if(!block||block.kind==='available')return;
    appModal(`<section class="ms-bookings rb-summary"><h2>${h(owner(r)&&block.label||'Blokada')}</h2>
      <p>${when(block)}</p><div class="rb-controls">
      ${owner(r)?action('change-block','Zmień blokadę')+action('unblock','Zdejmij blokadę','','rb-danger'):''}
      ${action('close','Zamknij')}</div></section>`);
    document.querySelector('#app-modal .rb-summary').onclick=e=>{
      const btn=e.target.closest('[data-rb]');if(!btn)return;
      closeAppModal();
      if(!owner(r)||rdRow()!==r||s.owner!==MY_NAME||r.schedule.exceptions[+ref]!==block||btn.dataset.rb==='close')return;
      if(s.plan&&s.planDirty){s.bookingTab='schedule';toast('Najpierw zapisz lub odrzuć zmiany harmonogramu.','warn');return renderCatalogResourceDetail();}
      if(btn.dataset.rb==='change-block')return timeDialog(r,s,'change-block',ref);
      const plan=structuredClone(r.schedule);
      plan.exceptions.splice(+ref,1);
      if(savePlan(r,s,plan))renderCatalogResourceDetail();
    };
  }
  function bindBookings(root,r,s,choose,creation){
    const refresh=creation?creation.draw:renderCatalogResourceDetail;
    const panel=root.querySelector('.ms-bookings');
    const summary=panel.querySelector('[data-summary]');
    if(summary){
      const selected=rdBookings(r).find(x=>x.id===summary.dataset.summary);
      if(selected&&rdMayRead(r,selected))bookingSummary(r,s,selected,'',summary);
    }
    panel.addEventListener('change',e=>{
      const el=e.target,{rbField,range,weekday}=el.dataset;
      if(owner(r)&&el.matches('[data-parallel],[data-range],[data-weekday]')){creation?.remember();s.planDirty=true;}
      if(owner(r)&&el.hasAttribute('data-parallel')){s.plan.parallel=el.checked;return;}
      if(rbField==='date'&&el.value)choose(el.value);
      else if(['period','bookingFilter'].includes(rbField))s[rbField]=el.value;
      else if(owner(r)&&range){
        const [i,j,k]=range.split(',');s.plan.weeklySlots[i][j][k]=el.value;
        return;
      }else if(owner(r)&&weekday)s.plan.weeklySlots[weekday]=el.checked?[['08:00','18:00']]:[];
      else return;
      refresh();
    });
    panel.addEventListener('click',e=>{
      const button=e.target.closest('[data-rb]');if(!button||(creation?!creation.active():rdRow()!==r)||s.owner!==MY_NAME)return;
      const {rb:key,ref}=button.dataset;
      const b=rdBookings(r).find(x=>x.id===ref);
      switch(key){
        case 'back':s.bookingTab='calendar';s.edit='';s.from='';s.to='';s.note='';s.repeatOpen=false;s.repeatUntil='';break;
        case 'new':s.bookingTab='new';s.purpose='';s.scope='individual';s.target='';s.linked='';s.edit='';s.note='';s.repeatOpen=false;s.repeatUntil='';choose(s.day);break;
        case 'tab':s.bookingTab=ref;s.bookingId='';break;
        case 'move':choose(rdDayAdd(s.day,+ref*(s.period==='day'?1:7)));break;
        case 'today':choose(rcDay());break;
        case 'view':s.list=ref==='list';break;
        case 'select':s.bookingId=ref;break;
        case 'event':if(b)bookingSummary(r,s,b,button.dataset.date);return;
        case 'block-info':return blockSummary(r,s,ref);
        default:{
          if(!owner(r))return;
          if(['block','exception'].includes(key))return timeDialog(r,s,key,ref,creation);
          if(['plus','remove','delete'].includes(key)){creation?.remember();s.planDirty=true;}
          if(key==='discard')s.plan=null;
          if(key==='save'&&!savePlan(r,s,s.plan,creation))return;
          if(key==='delete')s.plan.exceptions.splice(+ref,1);
          if(key==='plus'||key==='remove'){
            const [i,j]=ref.split(','),ranges=s.plan.weeklySlots[i];
            if(key==='remove')ranges.splice(+j,1);
            else{
              const last=ranges.at(-1),start=minutes(last[0]),end=minutes(last[1]);
              if(end-start>=90){
                const mid=Math.floor((start+end)/60)*30;
                last[1]=time(mid);ranges.push([time(mid+30),time(end)]);
              }else ranges.push(['18:00','19:00']);
            }
          }
        }
      }
      refresh();
    });
  }
  function reservation(r,s){
    const days=calendarDays(r,{day:s.day}),first=days[0],range=extent(r,days);
    const slots=hours.slice(range.start/30,range.end/30+1);
    const times=(key,list)=>`<select data-time="${key}">${options([['','—'],...list.map(v=>[v,v])],key==='to'&&s.to&&s.to.slice(0,10)!==s.day?'24:00':rdClock(s[key]))}</select>`;
    const target=rdTargets(s.scope);
    const count=s.repeatUntil>=s.day?Math.floor((Date.parse(s.repeatUntil)-Date.parse(s.day))/604800000)+1:0;
    const selected=s.from&&s.to&&s.from<s.to;
    const parts=roomParts(r,s);
    const invalid=selected&&(!parts.length||parts[0].from!==s.from||parts.at(-1).to!==s.to||Date.parse(s.from)<Date.now());
    const columns=days.map((day,i)=>{
      const events=dayEvents(r,day,range.start,range.end,'all',s.edit);
      const cells=slots.slice(0,-1).map((t,j)=>{
        const start=range.start+j*30,from=day+'T'+t;
        const chosen=parts.some(p=>from>=p.from&&from<p.to);
        const disabled=!rdScheduled(r,from,rdEnd(day,time(start+30)));
        return button('slot','','',`data-day="${day}" data-j="${start}" aria-pressed="${chosen}" aria-label="${dayName(day)} ${t}" ${disabled?'disabled':''}`);
      }).join('');
      return `<div class="ms-col">${button('day',weekdays[i]+' '+Number(day.slice(8)),'ms-day',`data-day="${day}" aria-pressed="${day===s.day}"`)}
        <div class="ms-track">${cells}${events.map(v=>eventTile(v,range.start,range.end,true)).join('')}</div></div>`;
    }).join('');
    return `<div class="ms-columns ms-book"><section aria-label="Kalendarz rezerwacji">
      <div class="ms-week-head"><div class="ms-line">${button('prev','‹','ms-square','aria-label="Poprzedni tydzień"')}<h3>${rdFormat(first)} – ${dayName(days.at(-1))}</h3>${button('next','›','ms-square','aria-label="Następny tydzień"')}</div>${button('today','Dzisiaj','ch-btn-secondary')}</div>
      <div class="ms-week" style="--slots:${slots.length-1}"><div class="ms-times">${slots.filter((_,i)=>!(i%2)).map(v=>'<span>'+v+'</span>').join('')}</div>${columns}</div>
      <div class="ms-legend"><span><i class="selected"></i>Wybrane</span><span><i class="confirmed"></i>Potwierdzona</span><span><i class="pending"></i>Prośba</span><span><i class="closed"></i>Niedostępne</span><span><i class="open"></i>Dostępne</span></div>
      </section><aside class="ms-request"><h2>Szczegóły rezerwacji</h2>
      <input type="date" aria-label="Dzień rezerwacji" data-field="day" value="${s.day}">
      <div class="ms-pair">${label('Od',times('from',slots.slice(0,-1)))}${label('Do',times('to',slots.slice(1)))}</div>
      ${invalid||s.from&&s.to&&!selected?'<small role="alert">Wybierz dostępny termin w przyszłości.</small>':''}
      ${!selected?'<small>Wybierz początek i ostatnie pół godziny. Blokady wewnątrz zakresu zostaną pominięte.</small>':''}
      ${parts.length&&!invalid?`<strong>${spanText({parts})}</strong>${parts.some(p=>!rdCapacity(r,p.from,p.to,s.edit))?'<small>Termin jest zajęty. Możesz wysłać prośbę do właściciela.</small>':''}`:''}
      ${label('Cel rezerwacji',`<input data-purpose-text placeholder="Np. warsztaty dla młodzieży" value="${a(s.purpose||'')}">`)}
      <h3>Dla kogo?</h3><div class="ms-scopes">${[['individual','Dla mnie','person'],['idea','Pomysł','idea'],['team','Zespół','team']].map(([key,l,k])=>button('scope',icon(k)+l,'',`data-key="${key}" aria-pressed="${s.scope===key}"`)).join('')}</div>
      ${s.scope!=='individual'?label(s.scope==='idea'?'Pomysł':'Zespół',`<select data-field="target">${options([['',target.length?'Wybierz…':'Brak dostępnych opcji'],...target],s.target)}</select>`):''}
      <label class="ms-check"><input type="checkbox" data-field="repeatOpen" ${s.repeatOpen?'checked':''}> Powtarzaj co tydzień</label>
      ${s.repeatOpen?label('Do',`<input type="date" min="${s.day}" max="${rdDayAdd(s.day,366)}" value="${a(s.repeatUntil)}" data-field="repeatUntil"><small>${count} ${polishCountWord(count,'spotkanie','spotkania','spotkań')}</small>`):''}
      ${label('Wiadomość do właściciela',`<textarea rows="3" data-note>${h(s.note||'')}</textarea>`)}
      <div class="ms-tags"><span>${h(rcTerms[r.sharing]||'Bezpłatnie')}</span></div>${person(r.owner,'Zatwierdza')}
      ${button('submit',s.edit?'Zapisz zmianę terminu':'Poproś o rezerwację','ch-btn-primary ms-wide',!selected||invalid||s.repeatOpen&&!count||s.scope!=='individual'&&!s.target?'disabled':'')}
      ${s.edit?button('cancel-edit','Anuluj zmianę','ch-btn-secondary'):''}</aside></div>`;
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
  const defaultTerms=[['tag','Bezpłatnie'],['clock','Maksymalnie 4 godziny dziennie'],['team','Rezerwację zatwierdza opiekun'],['calendar','Odwołaj rezerwację co najmniej 2 godziny przed spotkaniem']];
  function rules(r,edit=false){
    const terms=r.space.terms??defaultTerms;
    if(r.space.custom)return `<section class="ms-rules"><h2>Zasady korzystania</h2>
      ${terms.map(([key,text],i)=>`<div class="ms-term">${icon(key)}<div data-rule="${i}">${h(text)||'Dodaj treść zasady'}</div>${edit?button('remove-rule','×','ms-remove',`data-i="${i}" aria-label="Usuń zasadę"`):''}</div>`).join('')}
      ${edit?button('add-rule','＋ Dodaj zasadę','ch-btn-secondary'):terms.length?'':'<p>Nie dodano zasad.</p>'}</section>`;
    const access=accessRows(),met=access.filter(row=>row.done).length;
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
        ${terms.map(([key,text],i)=>`<div class="ms-term">${icon(key)}<div data-rule="${i}">${h(text)||'Dodaj treść zasady'}</div>${edit?button('remove-rule','×','ms-remove',`data-i="${i}" aria-label="Usuń zasadę"`):''}</div>`).join('')}
        ${edit?button('add-rule','＋ Dodaj zasadę','ch-btn-secondary'):''}
      </div>
      <aside class="ms-instructions"><h2>Instrukcje</h2>
        ${step('Przed spotkaniem','Odbiór kluczy i wejście do sali',`<img src="assets/meeting-reception.png" alt="Recepcja z drewnianą ladą obok strefy wypoczynkowej"><h3>Odbiór kluczy</h3><p>Pokaż potwierdzenie rezerwacji w recepcji ${r.space.hidden?'budynku':h(r.space.building||'budynku')}.</p><div class="ms-lock">${ruleGlyph('M4 10h16v12H4z M8 10V6a4 4 0 1 1 8 0v4M12 15v2')}Po zatwierdzeniu rezerwacji zapytaj w recepcji o kod wejścia.</div>`,true)}
        ${step('Podczas spotkania','Zasady zachowania i obsługa sprzętu',`<p>W sali może przebywać maksymalnie ${+r.space.seats} ${polishCountWord(r.space.seats,'osoba','osoby','osób')}. Zadbaj o ciszę na korytarzu i zgłoś opiekunowi ewentualne usterki.</p><p>Przed użyciem sprzętu sprawdź instrukcje w zakładce <a href="${a(resourceHash(r.id))}/equipment">Wyposażenie</a>.</p>`)}
        ${step('Po spotkaniu','Porządkowanie sali i zwrot kluczy','<p>Wyłącz sprzęt, zetrzyj tablicę i ustaw krzesła na miejscu. Zabierz swoje rzeczy, zamknij salę i oddaj klucze w recepcji.</p>')}
        <div class="ms-rules-file">${ruleGlyph('M5 2h10l5 5v15H5z M14 2v6h6M9 13h7m-7 4h5')}<a href="assets/meeting-rules.pdf" download="Regulamin sali.pdf">Regulamin sali.pdf</a></div>
      </aside></div></section>`;
  }
  function equipment(r){
    const visible=amenityGroups.flat().filter(i=>duOffersAmenity(r,amenities[i][0]));
    const features=visible.length?`<h2>Udogodnienia</h2><div class="ms-amenities">${visible.map(i=>{
      const [name,desc]=amenities[i];
      return `<details><summary>${amenityIcon(i)}${h(name)}${dictionaryNavIcon('arrow')}</summary>${noteCard(r.space,'am-note',name,name,r.space.amenityNotes?.[name]??desc,'',false)}</details>`;
    }).join('')}</div>`:'';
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

  const gear=editing=>{
    const text=editing?'Tryb edycji':'Edytuj salę';
    return button('edit-space',profileGearIcon(),'ms-square',`aria-label="${text}" title="${text}" aria-pressed="${!!editing}"`);
  };
  function beginEdit(r,s){
    const {displayTitle,location,description,tags,space,id}=r;
    s.draft=structuredClone({id,displayTitle:displayTitle||r.name,location,description,tags,space});
    s.draft.space.amenities??=amenities.filter(([name])=>duOffersAmenity(r,name)).map(([name])=>name);
    s.draft.space.terms??=defaultTerms.map(pair=>[...pair]);
    s.undo=[];s.redo=[];s.item=-1;s.photos=false;
  }
  function finishEdit(s){
    s.draft=null;s.undo=[];s.redo=[];s.item=0;
  }
  const changeText=n=>n+' '+polishCountWord(n,'niezapisana zmiana','niezapisane zmiany','niezapisanych zmian');
  function editBar(s,creating=false){
    const historyButton=(key,label)=>button(key,
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3"/></svg>',
      'ms-history',`title="${label}" aria-label="${label}" ${s[key].length?'':'disabled'}`);
    return `<div class="ms-editbar">${pencil()}<strong>${creating?'Szkic':'Tryb edycji'}</strong>
      <small aria-live="polite">${creating?'':changeText(s.undo.length)}</small>
      ${historyButton('undo','Cofnij')}${historyButton('redo','Ponów')}
      ${button('cancel','Odrzuć zmiany','ch-btn-secondary')}
      ${creating?button('new-save','Zapisz szkic','ch-btn-secondary')+button('new-publish','Opublikuj','ch-btn-primary','disabled'):
        '<button type="submit" class="ch-btn-primary">Zapisz zmiany</button>'}</div>`;
  }
  const amenityIcon=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${amenityPaths[i]}"/></svg>`;
  const filledSpace=p=>({...p,amenities:p.amenities.filter(Boolean)});
  function editAmenities(p){
    const choices=amenityGroups.flat().filter(i=>!p.amenities.includes(amenities[i][0]));
    const arrow='<svg class="ms-am-arrow" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
    const cards=p.amenities.map((name,i)=>{
      const remove=button('remove-amenity','×','ms-am-remove',`data-i="${i}" aria-label="Usuń ${a(name||'puste pole')}"`);
      if(name){
        const idx=amenities.findIndex(x=>x[0]===name);
        return `<details class="ms-am-card"><summary>${idx<0?dictionaryNavIcon('concept'):amenityIcon(idx)}<strong>${h(name)}</strong>${arrow}${remove}</summary>
          ${noteCard(p,'am-note',name,name,p.amenityNotes?.[name]??amenities[idx]?.[1]??'','',true)}</details>`;
      }
      return `<div class="ms-am-card ms-am-picker">
        <div>${catalogResourceIcon('search')}<input type="text" autocomplete="off" data-am-search aria-label="Szukaj udogodnienia" placeholder="Szukaj udogodnienia…" aria-expanded="false" aria-controls="ms-am-list-${i}">${remove}
        <button type="button" class="ms-am-toggle" aria-label="Lista udogodnień" aria-expanded="false" aria-controls="ms-am-list-${i}">${arrow}</button></div>
        <div class="ms-am-menu" id="ms-am-list-${i}" hidden>${choices.map(j=>button('choose-amenity',amenityIcon(j)+`<span>${h(amenities[j][0])}</span><b aria-hidden="true">＋</b>`,'',`data-i="${i}" data-choice="${j}"`)).join('')}
        <small role="status" hidden>Brak pasujących udogodnień.</small></div></div>`;
    });
    if(choices.length>p.amenities.filter(x=>!x).length)cards.push(button('add-amenity','＋ Dodaj udogodnienie','ms-am-add'));
    return `<section class="ms-edit-amenities"><h2>Udogodnienia</h2><div class="ms-amenities">${cards.join('')}</div></section>`;
  }
  function bindAmenityPicker(card){
    const input=card.querySelector('input'),toggle=card.querySelector('.ms-am-toggle'),menu=card.querySelector('.ms-am-menu');
    const choices=[...menu.querySelectorAll('button')];
    function show(open){
      menu.hidden=!open;
      for(const el of [input,toggle])el.setAttribute('aria-expanded',String(open));
      if(!open)return;
      const q=duNorm(input.value);
      choices.forEach(el=>el.hidden=!duNorm(el.querySelector('span').textContent).includes(q));
      menu.querySelector('small').hidden=choices.some(el=>!el.hidden);
      const rect=card.getBoundingClientRect();
      card.classList.toggle('ms-am-above',innerHeight-rect.bottom<menu.offsetHeight+95&&rect.top>menu.offsetHeight+75);
    }
    menu.onmousedown=toggle.onmousedown=e=>e.preventDefault();
    input.onfocus=input.onclick=input.oninput=()=>show(true);
    toggle.onclick=()=>{if(menu.hidden){input.focus();show(true);}else show(false);};
    card.onfocusout=e=>{if(!card.contains(e.relatedTarget))show(false);};
    card.onkeydown=e=>{
      if(e.key==='Escape'){input.focus();show(false);return;}
      if(e.key==='Enter'&&e.target===input){e.preventDefault();menu.querySelector('button:not([hidden])')?.click();return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();show(true);
      const list=choices.filter(el=>!el.hidden),index=list.indexOf(e.target);
      (e.key==='ArrowDown'?list[index+1]:list[index-1])?.focus();
      if(index===0&&e.key==='ArrowUp')input.focus();
    };
  }

  const field=(key,text,obj,type='text',extra='')=>label(text,`<input type="${type}" data-bind="${key}" value="${a(String(obj[key]??''))}" ${extra}>`);
  const photos=(arr,main)=>`<div class="ms-photos">${arr.map((src,i)=>`<div>${pic(src)}${main?button('primary',i?'Ustaw główne':'★ Główne','',`data-i="${i}"`):''}${button(main?'remove-photo':'remove-item-photo','×','ms-x',`data-i="${i}" aria-label="Usuń zdjęcie"`)}</div>`).join('')}<label>＋ Dodaj zdjęcia<input type="file" multiple accept="image/jpeg,image/png,image/webp" data-upload="${main?'room':'item'}"></label></div>`;
  const select=(key,text,list,val)=>label(text,`<select data-bind="${key}">${options(list.map(v=>[v,v]),val)}</select>`);
  function spot(node,editor,update){
    node.classList.add('ms-spot');
    node.tabIndex=0;
    node.insertAdjacentHTML('beforeend',`<i class="ms-pencil">${pencil()}</i>`);
    function open(e){
      if(node.classList.contains('ms-writing')||e.target.closest('a'))return;
      const read=[...node.childNodes];
      node.classList.add('ms-writing');
      node.removeAttribute('tabindex');
      node.innerHTML=editor();
      const input=node.querySelector('input,textarea,select');
      input.focus({preventScroll:true});
      if(input.type==='text')input.setSelectionRange(input.value.length,input.value.length);
      function close(){
        if(node.contains(document.activeElement)||!node.isConnected)return;
        node.removeEventListener('focusout',leave);
        node.classList.remove('ms-writing');
        node.tabIndex=0;
        node.replaceChildren(...read);
        update(node);
      }
      function leave(){
        // Keep the clicked control in place until its click has fired.
        if(document.querySelector('.ms-layout :active'))document.addEventListener('pointerup',()=>setTimeout(close,0),{once:true});
        else setTimeout(close,0);
      }
      node.addEventListener('focusout',leave);
    }
    node.onclick=open;
    node.onkeydown=e=>{
      if(e.target===node&&['Enter',' '].includes(e.key)){e.preventDefault();open(e)}
      else if(e.key==='Escape'||(e.key==='Enter'&&e.target.matches('input:not([type=checkbox])'))){
        e.preventDefault();e.target.blur();
      }
    };
  }
  function bindOverview(form,d,s,isOwner){
    const p=d.space,get=selector=>form.querySelector(selector);
    spot(get('h1'),()=>`<input class="ms-plain" aria-label="Nazwa sali" data-bind="displayTitle" value="${a(d.displayTitle)}">`,
      el=>el.firstChild.textContent=d.displayTitle||'Dodaj nazwę');
    spot(get('.ms-meta strong'),()=>select('type','Rodzaj przestrzeni',[...new Set(['Sala konferencyjna','Sala szkoleniowa','Sala wykładowa','Sala warsztatowa','Biuro','Pracownia','Studio','Inna przestrzeń',p.type])],p.type),
      el=>el.firstChild.textContent=p.type);
    spot(get('.ms-place'),()=>`${dictionaryNavIcon('location')}<div class="ms-stack">
      <div class="ms-pair">${field('street','Ulica i numer',p)}${field('location','Miasto',d)}</div>
      <div class="ms-pair">${field('region','Województwo',p)}${field('country','Kraj',p)}</div>
      <div class="ms-pair">${field('building','Budynek',p)}${field('floor','Piętro',p)}${field('room','Sala',p)}</div>
      <label class="ms-check"><input type="checkbox" data-bind="hidden" ${p.hidden?'checked':''}> Ukryj dokładny adres do czasu przyznania dostępu</label></div>`,
      el=>{
        const place=[d.location,p.country].filter(Boolean).join(', ');
        el.querySelector('strong').textContent=place||'Dodaj adres';
        el.querySelector('a').href='https://www.openstreetmap.org/search?query='+encodeURIComponent(place+' '+p.street);
        const line=el.querySelector('.ms-place-line');
        if(!el.querySelector('small'))line.after(document.createElement('small'));
        el.querySelector('small').textContent=[p.street,p.building,p.floor&&'Piętro '+p.floor,p.room&&'Sala '+p.room].filter(Boolean).join(', ');
      });
    ['size','seats'].forEach((key,i)=>{
      const el=form.querySelectorAll('.ms-facts strong')[i];
      spot(el,()=>`<button type="button" data-step="-1" aria-label="Zmniejsz">−</button><input type="number" aria-label="${i?'Pojemność':'Powierzchnia'}" min="${i?1:0.1}" step="${i?1:0.1}" data-bind="${key}" value="${+p[key]}"><button type="button" data-step="1" aria-label="Zwiększ">+</button>`,
        node=>node.firstChild.textContent=p[key]+' '+(i?polishCountWord(p.seats,'osoba','osoby','osób'):'m²'));
    });
    const copy=get('.ms-copy');
    if(!d.description)copy.textContent='Dodaj opis';
    spot(copy,()=>`<div class="ms-format">${['Pogrubienie','Kursywa','Lista punktowana','Lista numerowana'].map((t,i)=>button('format',['<b>B</b>','<em>I</em>','• ≡','1. ≡'][i],'',`data-i="${i}" title="${t}"`)).join('')}</div><textarea aria-label="Opis" id="ms-description" data-bind="description" rows="4">${h(d.description)}</textarea>`,
      node=>node.innerHTML=(formatDescription(d.description)||'Dodaj opis')+node.lastElementChild.outerHTML);
    const gallery=get('.ms-gallery');
    if(s.photos||!p.images.length)gallery.outerHTML=photos(p.images,true)+(p.images.length?button('photos','Gotowe','ch-btn-secondary'):'');
    else gallery.querySelector('button:last-child > span:last-child').textContent='Edytuj zdjęcia';
    if(isOwner)get('[data-ms=book]').outerHTML=button('schedule','Edytuj harmonogram','ch-btn-secondary ms-wide');
  }
  function inlineFields(d,index){
    const p=d.space,item=p.items[index];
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
  function bindNotes(root,p,change){
    for(const note of root.querySelectorAll('.ms-note')){
      const id=note.dataset.noteId,editor=note.querySelector('.ms-note-text'),list=note.querySelector('.ms-note-files');
      const files=()=>p.noteFiles?.[id]||[];
      const update=next=>{
        if(!change?.valid())return;
        change.remember();
        (p.noteFiles??={})[id]=next;
        if(change.creation&&!change.creation.save()){
          change.history(true);return;
        }
        list.innerHTML=noteFiles(next,true);
      };
      list.onfocusout=e=>{
        if(e.target.closest('.ms-note-file')?.contains(e.relatedTarget))return;
        list.querySelectorAll('.ms-file-options').forEach(menu=>menu.hidden=true);
        list.querySelectorAll('.ms-file-name').forEach(btn=>btn.setAttribute('aria-expanded','false'));
      };
      list.onkeydown=e=>{
        if(e.key==='Escape'){
          const tile=e.target.closest('.ms-note-file');
          tile.querySelector('.ms-file-options').hidden=true;
          const trigger=tile.querySelector('.ms-file-name');
          trigger.setAttribute('aria-expanded','false');trigger.focus();
        }
      };
      list.onmousedown=e=>{if(e.target.closest('[data-file-action]'))e.preventDefault();};
      list.onclick=e=>{
        const tile=e.target.closest('.ms-note-file');if(!tile)return;
        const trigger=tile.querySelector('.ms-file-name'),menu=tile.querySelector('.ms-file-options');
        const index=+trigger.dataset.index,action=e.target.closest('button')?.dataset.fileAction;
        if(!action){
          trigger.focus();menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));return;
        }
        menu.hidden=true;trigger.setAttribute('aria-expanded','false');
        if(action==='remove')update(files().filter((_,i)=>i!==index));
        else useNoteFile(files()[index],action);
      };
      if(!change)continue;
      const picker=note.querySelector('input[type=file]'),tools=note.querySelector('.ms-note-tools');
      picker.onchange=async()=>{
        const chosen=Array.from(picker.files);picker.value='';
        if(!chosen.length)return;
        root.inert=true;
        try{
          const added=await Promise.all(chosen.map(async file=>({name:file.name,type:file.type,data:await fileAsData(file)})));
          if(added.some(file=>!file.data))throw Error();
          update([...files(),...added]);
        }catch{toast('Nie udało się dodać załącznika.','warn');}
        finally{root.inert=false;}
      };
      editor.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));};
      editor.ondrop=e=>e.preventDefault();
      editor.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();document.execCommand('insertLineBreak');}};
      tools.onmousedown=e=>e.preventDefault();
      tools.onclick=e=>{
        const btn=e.target.closest('[data-tool]');if(!btn)return;
        const tool=btn.dataset.tool;
        if(tool==='file')return picker.click();
        editor.focus();
        if(tool==='emoji'){
          const sel=getSelection(),range=sel.rangeCount&&sel.getRangeAt(0).cloneRange();
          return openExpandedMessageReaction(btn,emoji=>{
            if(!change.valid())return;
            editor.focus();
            if(range&&editor.contains(range.commonAncestorContainer)){sel.removeAllRanges();sel.addRange(range);}
            document.execCommand('insertText',false,emoji);
          });
        }
        document.execCommand(tool);
      };
    }
  }
  function bindInline(host,r,s,tab,creation){
    const form=host.querySelector('.ms-settings'),d=s.draft,p=d.space,item=p.items[s.item];
    const valid=()=>canEdit(r)&&(creation?creation.active():rdRow()===r)&&form.isConnected&&s.owner===MY_NAME&&s.draft===d;
    const page=host.parentElement;
    const redraw=()=>{
      if(creation){creation.save();creation.draw();return;}
      const y=window.scrollY;
      renderCatalogResourceDetail();
      window.scrollTo(0,y);
    };
    const snapshot=()=>({draft:structuredClone(d),item:s.item,tab});
    let last=null;
    function remember(el=null){
      if(el&&last===el)return;
      last=el;
      if(creation)return creation.remember();
      s.undo.push(snapshot());
      if(s.undo.length>40)s.undo.shift();
      s.redo=[];
      form.querySelector('.ms-editbar small').textContent=changeText(s.undo.length);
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
    if(tab==='overview'&&!creation)bindOverview(form,d,s,owner(r));
    form.querySelectorAll('[data-rule]').forEach(node=>{
      const row=p.terms[+node.dataset.rule];
      spot(node,()=>`<textarea class="ms-plain" aria-label="Zasada korzystania" rows="2" data-rule-text="${node.dataset.rule}">${h(row[1])}</textarea>`,
        el=>el.firstChild.textContent=row[1]||'Dodaj treść zasady');
    });
    bindNotes(form,p,{valid,remember,history,creation});
    form.querySelectorAll('.ms-am-picker').forEach(bindAmenityPicker);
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
      if(!creation&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.target.matches('input,textarea,[contenteditable]')&&valid()){
        e.preventDefault();history(!e.shiftKey);
      }
    };
    form.oninput=e=>{
      const el=e.target,k=el.dataset.bind;
      if(valid()&&el.matches('.ms-note-text')){
        remember(el);
        const runs=readRuns(el),key=el.dataset.amNote||el.dataset.purposeDescription;
        const field=el.dataset.amNote?'amenityNotes':'purposeDescriptions';
        (p[field]??={})[key]=runs.map(run=>run[0]).join('');
        (p.noteRuns??={})[el.closest('.ms-note').dataset.noteId]=runs;
        return;
      }
      if(valid()&&el.hasAttribute('data-rule-text')){
        remember(el);p.terms[+el.dataset.ruleText][1]=el.value;return;
      }
      if(!valid()||(!k&&!el.hasAttribute('data-param')))return;
      remember(el.matches('select,[type=checkbox]')?null:el);
      if(k==='displayTitle')host.querySelector('.ms-id strong').textContent=el.value;
      if(k==='location')host.querySelector('.ms-id div span').innerHTML=dictionaryNavIcon('location')+h(el.value);
      if(!k){item.params[Number(el.dataset.param)]=el.value;return;}
      const val=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;
      if(['displayTitle','description','location','sharing'].includes(k))d[k]=val;
      else if(k==='itemDescription')item.description=val;
      else if(['qty','unit','model','link'].includes(k))item[k]=val;
      else if(Object.hasOwn(p,k))p[k]=val;
    };
    form.onchange=async e=>{
      if(!valid())return;
      if(e.target.matches('[data-purpose]')&&e.target.value){
        const term=duRecord(e.target.value);
        if(!term||term.branch!=='purposes'||term.status!=='active')return;
        remember();d.tags.push(term.name);
        (p.purposeIds??={})[term.name]=term.id;
        redraw();
        [...host.querySelectorAll('[data-purpose-description]')].find(el=>el.dataset.purposeDescription===term.id)?.focus();
        return;
      }
      const kind=e.target.dataset.upload;
      if(!kind||!e.target.files.length)return;
      host.inert=true;
      try{
        const data=await Promise.all([...e.target.files].map(f=>upload(f,kind==='pdf')));
        if(!valid())return;
        remember();
        if(kind==='pdf')item.pdf=data[0];else (kind==='room'?p.images:item.photos).push(...data);
        redraw();
      }catch{toast('Nie udało się dodać pliku. Sprawdź jego format.','warn')}
      finally{host.inert=false}
    };
    form.onclick=e=>{
      const step=e.target.closest('[data-step]');
      if(step&&valid()){
        const input=step.parentElement.querySelector('input');
        const prev=input.value;
        input.stepUp(Number(step.dataset.step));
        if(input.value!==prev)input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      const btn=e.target.closest('[data-ms]');if(!btn||!valid())return;
      const i=Number(btn.dataset.i),action=btn.dataset.ms;
      if(creation&&action.startsWith('new-'))return;
      if(action==='cancel'){finishEdit(s);return redraw();}
      if(action==='undo'||action==='redo')return history(action==='undo');
      if(['room-chat','like','share','profile','room-term','prev','next','day','book','schedule','tasks','mandate','competencies'].includes(action))return;
      e.stopPropagation();
      if(action==='zoom'||action==='photos'){s.photos=!s.photos;return redraw();}
      if(!['item','propose'].includes(action))remember();
      switch(action){
        case 'add-rule':p.terms.push(['tag','']);break;
        case 'remove-rule':p.terms.splice(i,1);break;
        case 'add-amenity':p.amenities.push('');break;
        case 'remove-amenity':delete p.noteFiles?.['am-note:'+p.amenities[i]];delete p.noteRuns?.['am-note:'+p.amenities[i]];delete p.amenityNotes?.[p.amenities[i]];p.amenities.splice(i,1);break;
        case 'choose-amenity':p.amenities[i]=amenities[+btn.dataset.choice][0];break;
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
        case 'untag':{
          const key=btn.closest('.ms-purpose').querySelector('[data-purpose-description]').dataset.purposeDescription;
          delete p.noteFiles?.['purpose-description:'+key];delete p.noteRuns?.['purpose-description:'+key];
          delete p.purposeDescriptions?.[key];
          delete p.purposeIds?.[d.tags[i]];
          d.tags.splice(i,1);break;
        }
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
      if(action==='add-amenity')Array.from(host.querySelectorAll('[data-am-search]')).at(-1)?.focus();
      if(action==='add-rule')Array.from(page.querySelectorAll('[data-rule]')).at(-1)?.click();
      if(btn.dataset.ms==='param')Array.from(page.querySelectorAll('[data-param]')).at(-1)?.focus();
    };
    form.onsubmit=e=>{
      e.preventDefault();if(!valid()||creation)return;
      if(p.items.some(it=>!Number.isInteger(it.qty)||it.qty<1))return toast('Sprawdź ilość każdego elementu wyposażenia.','warn');
      if(!d.displayTitle.trim()||!d.location.trim())return toast('Uzupełnij nazwę i miasto.','warn');
      if(!Number.isInteger(p.seats)||p.seats<1||!(p.size>0)||Math.abs(p.size*10-Math.round(p.size*10))>1e-6)return toast('Sprawdź powierzchnię i pojemność w Przeglądzie.','warn');
      if(p.terms.some(row=>!row[1].trim()))return toast('Uzupełnij lub usuń pustą zasadę.','warn');
      const before=duClone(r);
      const city=duFind(d.location.trim(),'city');
      Object.assign(r,{space:filledSpace(p),displayTitle:d.displayTitle.trim(),location:d.location.trim(),locationTermId:city?.id||'',description:d.description,tags:d.tags,features:[p.size+' m²',p.seats+' osób'],updatedAt:new Date().toISOString()});
      rdLog(r,'parameters','Zaktualizowano dane przestrzeni i wyposażenie');
      if(!persistNow()){toast('Nie udało się zapisać ustawień. Sprawdź rozmiar załączników.','warn');for(const k of Object.keys(r))if(!Object.hasOwn(before,k))delete r[k];Object.assign(r,before);return}
      finishEdit(s);toast('Zapisano zmiany.','ok');redraw();
    };

  }

  function roomTabs(){
    return [['overview','Przegląd',catalogResourceIcon('box')],['rules','Zasady korzystania',ruleGlyph('M12 21H4V3h15v9M8 8h7M8 12h4m2 5 3 3 5-6')],['reservations','Rezerwacje',icon('calendar')],['equipment','Wyposażenie',icon('tools')],['ideas','Powiązane pomysły',icon('idea')],['needs','Powiązane potrzeby',ruleGlyph('M9 15l6-6M7 11l-2 2a4 4 0 0 0 6 6l3-3M10 8l3-3a4 4 0 0 1 6 6l-2 2')],['opinions','Opinie',catalogResourceIcon('opinion')],['history','Historia',icon('clock')]];
  }
  function initDraft(r){
    Object.assign(r,{name:'Sala',location:r.location||'',description:r.description||'',sharing:'',tags:[],reservations:[],resourceType:'space',typeKey:'space',categoryKey:'space',
      space:{custom:true,type:'',size:'',seats:'',street:'',building:'',floor:'',room:'',region:'',country:'',hidden:true,images:[],amenities:[],terms:[],items:[]},
      schedule:{mode:'weekly',days:[],weeklySlots:weekdayNames.map(()=>[]),exceptions:[]}});
  }
  const imageAdd=()=>ruleGlyph('M16 19H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v8M2 16l6-6 7 7M12 14l4-4 4 4M15 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0M20 16v7m-3.5-3.5h7');
  const scheduled=r=>r.schedule.weeklySlots.some(x=>x.length)||r.schedule.exceptions.some(x=>x.kind==='available');
  function draftSchedule(r){
    const ready=scheduled(r);
    return `<div class="ms-new-schedule">${icon('calendar')}<h2>${ready?'Harmonogram sali':'Brak harmonogramu'}</h2>
      <p>${ready?'Zielone dni mają ustalone godziny dostępności.':'Ustal dni i godziny dostępności sali.'}</p>
      ${button('new-plan',ready?'Edytuj dostępność':'Ustaw dostępność','ch-btn-secondary')}</div>`;
  }
  function draftOverview(r,s){
    const p=r.space;
    const types=[...new Set(['Sala konferencyjna','Sala szkoleniowa','Sala wykładowa','Sala warsztatowa',...rcResourceTerms().map(t=>t.name).filter(n=>/^Sala /i.test(n))])];
    const location=[r.location,p.country].filter(Boolean).join(', ');
    const exact=[p.street,p.building,p.floor&&'Piętro '+p.floor,p.room&&'Sala '+p.room].filter(Boolean).join(', ');
    const photo=(_,i)=>p.images[i]?`<div class="ms-new-image">${pic(p.images[i])}${button('remove-photo','×','',`data-i="${i}" aria-label="Usuń zdjęcie"`)}${i?button('primary','Ustaw jako główne','',`data-i="${i}"`):''}</div>`:
      button('new-photo',i?'＋':imageAdd()+'<strong>Dodaj zdjęcia</strong><small>lub przeciągnij je tutaj</small>','ms-new-drop','aria-label="Dodaj zdjęcia"');
    return `<div class="ms-columns"><section class="ms-overview">
      <div class="ms-line ms-new-head"><input id="re-resource-name" data-bind="displayTitle" aria-label="Nazwa sali" placeholder="Wpisz nazwę sali" value="${a(r.displayTitle)}">
      </div>
      <div class="ms-meta"><span>${dictionaryNavIcon('concept')}Zasób · Przestrzeń · Sala</span>
      <select aria-label="Rodzaj sali" data-bind="type">${options([['','Wybierz rodzaj sali'],...types.map(t=>[t,t])],p.type)}</select></div>
      <details class="ms-new-location"><summary class="ms-place">${dictionaryNavIcon('location')}<div><strong>${h(location||'Dodaj lokalizację')}</strong><small>${h(exact||'Ulica, budynek, piętro, numer sali')}</small></div></summary>
        <div class="ms-stack"><div class="ms-pair">${field('street','Ulica i numer',p)}${field('location','Miasto',r)}</div>
        <div class="ms-pair">${field('region','Województwo',p)}${field('country','Kraj',p)}</div>
        <div class="ms-pair">${field('building','Budynek',p)}${field('floor','Piętro',p)}${field('room','Sala',p)}</div>
        <label class="ms-check"><input type="checkbox" data-bind="hidden" ${p.hidden?'checked':''}> Ukryj dokładny adres do czasu przyznania dostępu</label></div></details>
      <input hidden type="file" accept="image/*" multiple data-upload="room">
      <div class="ms-gallery ms-new-gallery">${Array.from({length:3},photo).join('')}</div>
      ${p.images.length>3?'<div class="ms-new-extra">'+Array.from({length:p.images.length-3},(_,i)=>photo(null,i+3)).join('')+'</div>':''}
      <div class="ms-facts"><div>${icon('tools')}<strong><input type="number" min="0.1" step="0.1" placeholder="—" data-bind="size" aria-label="Powierzchnia" value="${a(String(p.size||''))}"> m²</strong><small>Powierzchnia</small></div>
      <div>${icon('team')}<strong><input type="number" min="1" placeholder="—" data-bind="seats" aria-label="Pojemność" value="${a(String(p.seats||''))}"> osób</strong><small>Pojemność</small></div>
      <div>${icon('tag')}<select data-bind="sharing" aria-label="Odpłatność">${options([['','Wybierz'],...rcEnabledTerms()],r.sharing)}</select><small>Odpłatność</small></div></div>
      <h2>O przestrzeni</h2><textarea data-bind="description" rows="3" placeholder="Dodaj opis sali…" aria-label="Opis sali">${h(r.description)}</textarea>
      ${purposes(r,true)}
      <small id="ms-required" aria-live="polite"></small>
      </section>${availability(r,s,true)}</div>`;
  }
  function renderDraft(host,r,requested){
    let p=r.space,baseline=structuredClone(r);
    const s={owner:MY_NAME,item:-1,day:rcDay(),draft:r,undo:[],redo:[]};
    let tab=['overview','rules','equipment','reservations'].includes(requested)?requested:'overview';
    const active=()=>r.owner===MY_NAME&&parseAppRoute().draftId===r.id&&host.querySelector('.ms-new')?.dataset.id===r.id;
    function save(notify=false){
      if(!active())return false;
      const rows=reDrafts(),i=rows.findIndex(x=>x.id===r.id);if(i<0)return false;
      rows[i]={...r,space:filledSpace(p)};
      if(!reWriteDrafts(rows)){toast('Nie udało się zapisać szkicu. Sprawdź rozmiar zdjęć.','warn');return false;}
      if(notify)toast('Zapisano szkic sali w zakładce Moje.','ok');
      return true;
    }
    function missing(){
      return [!r.displayTitle.trim()&&'nazwa',!p.type&&'rodzaj sali',!r.location.trim()&&'miasto',
        (!(p.size>0)||Math.abs(p.size*10-Math.round(p.size*10))>1e-6)&&'powierzchnia',
        (!Number.isInteger(p.seats)||p.seats<1)&&'pojemność',!rcEnabledTerms().some(([key])=>key===r.sharing)&&'odpłatność',
        p.terms.some(x=>!x[1].trim())&&'treść zasad',p.items.some(x=>!Number.isInteger(x.qty)||x.qty<1)&&'liczba sztuk wyposażenia'].filter(Boolean);
    }
    function publish(){
      if(missing().length||!save())return;
      const name=r.displayTitle.trim(),city=r.location.trim();
      const row={...r,space:filledSpace(p),name,displayTitle:name,location:city,locationTermId:duFind(city,'city')?.id||'',category:'Przestrzeń',type:'Przestrzeń',unit:'sala',quantity:'1 sala',status:'available',statusLabel:'Dostępna',features:[p.size+' m²',p.seats+' osób'],updated:TODAY,audience:rcAudience(r)};
      for(const key of ['owner','caretaker','offerer'])row[key+'Id']=members.find(m=>m.name===row[key])?.id??myProfile.id;
      rdLog(row,'parameters','Dodano salę');
      catalogResources.unshift(row);
      if(!persistNow()){catalogResources.splice(catalogResources.indexOf(row),1);toast('Nie udało się dodać sali. Szkic został zachowany.','warn');return;}
      reWriteDrafts(reDrafts());
      setAppHash(resourceHash(row.id),true);openCatalogResource(row.id,{fromRoute:true});toast('Dodano salę.','ok');
    }
    const snapshot=()=>structuredClone({draft:r,item:s.item,tab,plan:s.plan,dirty:s.planDirty});
    function remember(){
      s.undo.push(snapshot());
      if(s.undo.length>40)s.undo.shift();
      s.redo=[];
      update();
    }
    function restore(state){
      r=state.draft;p=r.space;s.draft=r;s.item=state.item;
      s.plan=state.plan;s.planDirty=state.dirty;
      if(tab!==state.tab){tab=state.tab;setAppHash(reDraftHash(r.id,tab),true);}
      save();draw();
    }
    function history(back){
      const stack=back?s.undo:s.redo;
      if(!stack.length)return;
      (back?s.redo:s.undo).push(snapshot());
      restore(stack.pop());
    }
    function commitPlan(){
      return !s.planDirty||savePlan(r,s,s.plan,creation);
    }
    function navigate(key){
      if(!commitPlan()||!save())return;
      tab=key;setAppHash(reDraftHash(r.id,key));draw();
    }
    function update(){
      const btn=host.querySelector('[data-ms="new-publish"]');if(!btn)return;
      const fields=missing();btn.disabled=!!fields.length;
      btn.title=fields.length?'Uzupełnij: '+fields.join(', '):'Dodaj salę do katalogu';
      const bar=btn.closest('.ms-editbar');
      bar.querySelector('[data-ms=undo]').disabled=!s.undo.length;
      bar.querySelector('[data-ms=redo]').disabled=!s.redo.length;
      bar.querySelector('[data-ms=cancel]').disabled=!s.undo.length&&!s.redo.length;
      bar.querySelector('small').textContent=s.undo.length?'Zmiany w szkicu: '+s.undo.length:'Brak zmian';
      if(tab!=='overview')return;
      btn.setAttribute('aria-describedby','ms-required');
      host.querySelector('#ms-required').textContent=fields.length?btn.title+'.':'';
      host.querySelector('.ms-id strong').textContent=r.displayTitle||'Nazwa sali';
      host.querySelector('.ms-id div span').innerHTML=dictionaryNavIcon('location')+h(r.location||'Miasto');
      host.querySelector('.ms-new-location strong').textContent=[r.location,p.country].filter(Boolean).join(', ')||'Dodaj lokalizację';
      host.querySelector('.ms-new-location small').textContent=[p.street,p.building,p.floor&&'Piętro '+p.floor,p.room&&'Sala '+p.room].filter(Boolean).join(', ')||'Ulica, budynek, piętro, numer sali';
    }
    const creation={active,save,draw,remember};
    function draw(){
      const schedule=tab==='reservations';
      const content=schedule?`<section class="ms-bookings"><h1>Dostępność</h1>${scheduleView(r,s,true)}</section>`:
        `<form class="ms-settings" novalidate>${tab==='overview'?draftOverview(r,s):tab==='equipment'?inlineFields(r,s.item):rules(r,true)}</form>`;
      host.innerHTML=`<div class="ms-layout ms-new" data-id="${a(r.id)}">
        <aside class="ms-side"><div class="ms-id">
          ${button('new-cover',p.images.length?pic(p.images[0]):imageAdd(),'ms-new-cover','aria-label="Zdjęcie sali"')}
          <div><strong>${h(r.displayTitle||'Nazwa sali')}</strong><b>Szkic</b><span>${dictionaryNavIcon('location')}${h(r.location||'Miasto')}</span></div></div>
          ${roomTabs().map(([k,name,svg],i)=>button('new-tab',svg+h(name),'',`data-key="${k}" aria-pressed="${k===tab}" ${i>3?'disabled title="Dostępne po dodaniu sali"':''}`)).join('')}
        </aside><div class="ms-content">${content}${editBar(s,true)}</div></div>`;
      const root=host.querySelector('.ms-new');
      if(schedule)bindBookings(root,r,s,null,creation);
      else{
        bindInline(host,r,s,tab,creation);
        root.addEventListener('input',e=>{if(!e.target.matches('[data-find],[data-am-search],input[type=file]')){update();save();}});
        root.querySelector('.ms-settings').onsubmit=e=>e.preventDefault();
      }
      update();
      if(tab==='overview'){
        const gallery=root.querySelector('.ms-new-gallery');
        gallery.ondragover=e=>{e.preventDefault();gallery.classList.add('ms-drag')};
        gallery.ondragleave=()=>gallery.classList.remove('ms-drag');
        gallery.ondrop=e=>{
          e.preventDefault();gallery.classList.remove('ms-drag');
          const input=root.querySelector('[data-upload=room]');
          input.files=e.dataTransfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
        };
      }
      root.addEventListener('click',e=>{
        const el=e.target.closest('[data-ms]');if(!el||!active())return;
        switch(el.dataset.ms){
          case 'new-tab':return navigate(el.dataset.key);
          case 'undo':case 'redo':return history(el.dataset.ms==='undo');
          case 'cancel':
            s.undo=[];s.redo=[];
            return restore({draft:structuredClone(baseline),item:-1,tab});
          case 'new-save':
            if(!commitPlan()||!save(true))return;
            p.amenities=p.amenities.filter(Boolean);baseline=structuredClone(r);s.undo=[];s.redo=[];return draw();
          case 'new-publish':if(commitPlan())publish();return;
          case 'new-plan':return navigate('reservations');
          case 'new-cover':if(tab!=='overview')return navigate('overview');
          case 'new-photo':return root.querySelector('[data-upload=room]').click();
          case 'prev':case 'next':{
            const first=s.day.slice(0,7)+'-01';
            s.day=rdDayAdd(first,el.dataset.ms==='prev'?-1:32).slice(0,7)+'-01';return draw();
          }
          case 'day':s.day=el.dataset.day;return draw();
        }
      });
    }
    draw();
  }
  function render(host,r,requested){
    rdSample=null;
    const s=rdState(r);
    if(s.owner!==MY_NAME){
      finishEdit(s);
      const initial=rcRange()?.[0]?.slice(0,10)||rcDay();
      Object.assign(s,{owner:MY_NAME,bookingTab:'calendar',bookingId:'',purpose:'',plan:null,bookingFilter:'all',needs:null,draft:null,edit:'',scope:'individual',note:'',target:'',linked:'',day:initial,from:'',to:'',repeatUntil:'',repeatOpen:false,quantity:1});
    }
    const tabs=roomTabs();
    if(!canEdit(r)&&s.draft)finishEdit(s);
    if(requested==='settings'){
      catalogResourceDetailTab='overview';
      setAppHash(resourceHash(r.id),true);
      if(canEdit(r)&&!s.draft)beginEdit(r,s);
    }
    const [tab,caption]=tabs.find(([k])=>k===requested)||tabs[0];
    const editable=['overview','equipment','rules'].includes(tab);
    const editing=s.draft&&editable;
    const view=editing?s.draft:r;
    const contents={overview:()=>overview(r,s),rules:()=>rules(r),reservations:()=>bookings(r,s),equipment:()=>equipment(r),ideas:()=>reRelatedIdeas(r),needs:()=>'<section class="rn"></section>',opinions:()=>catalogResourceOpinionsViewV2(r,{showHeading:false}),history:()=>rdHistory(r)};
    const editContent=()=>`<form class="ms-settings" novalidate>
      ${tab==='overview'?overview({...r,...view},s,true):tab==='rules'?rules({...r,...view},true):inlineFields(view,s.item)}
      ${editBar(s)}
    </form>`;
    const heading=tab==='equipment'?`<div class="ms-line ms-equipment-title"><h1>Wyposażenie</h1></div>`:['opinions','history'].includes(tab)?'<h1>'+h(caption)+'</h1>':'';
    host.innerHTML=`<div class="ms-layout"><aside class="ms-side">
      <div class="ms-id">${pic(view.space.images[0],title(view))}<div>${canEdit(r)?gear(editing):''}<strong>${h(title(view))}</strong><span>${dictionaryNavIcon('location')}${h(view.location)}</span></div></div>
      ${tabs.map(([k,text,svg])=>button('tab',svg+h(text),'',`data-key="${k}" aria-pressed="${tab===k}"`)).join('')}</aside>
      <div class="ms-content" role="region" aria-label="${a(caption)}">${editing?editContent():heading+contents[tab]()}</div></div>`;
    const root=host.querySelector('.ms-layout');
    if(tab==='reservations')bindBookings(root,r,s,choose);
    if(tab==='needs')roomNeeds.mount(root.querySelector('.rn'),r,s);
    if(editing)bindInline(root,r,s,tab);
    else bindNotes(root,r.space);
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
      const btn=e.target.closest('button[data-ms]');if(!btn)return;
      const {ms,key,day,i,j}=btn.dataset;
      switch(ms){
        case 'edit-space':
          if(!canEdit(r))return;
          if(!s.draft)beginEdit(r,s);
          if(!editable)return rdTab('overview');
          if(editing){
            if(!s.undo.length){finishEdit(s);return refresh();}
            return root.querySelector('.ms-editbar [type=submit]').focus();
          }
          return refresh();
        case 'purpose':return openDictionaryEntry(key);
        case 'schedule':
          if(!owner(r))return;
          s.edit='';s.bookingTab='schedule';return rdTab('reservations');
        case 'tab':{

          if(key==='reservations'){s.bookingTab='calendar';s.edit='';s.from='';s.to='';}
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
        case 'room-chat':return rdChat();
        case 'share':return shareCatalogResource(r.id);
        case 'like':{
          const before=r.spaceLikes||[];
          r.spaceLikes=before.includes(MY_NAME)?before.filter(n=>n!==MY_NAME):[...before,MY_NAME];
          rdPersist(r,{spaceLikes:before});break;
        }
        case 'book':s.bookingTab='new';s.purpose='';s.scope='individual';s.target='';s.linked='';s.edit='';s.repeatOpen=false;s.repeatUntil='';s.note='';choose(s.day);return rdTab('reservations');
        case 'day':choose(day);break;
        case 'today':choose(rcDay());break;
        case 'prev':case 'next':{
          const sign=ms==='next'?1:-1;
          if(tab==='reservations')choose(rdDayAdd(s.day,7*sign));
          else {const date=new Date(s.day.slice(0,7)+'-01T12:00Z');date.setUTCMonth(date.getUTCMonth()+sign);choose(date.toISOString().slice(0,10))}
          break;
        }
        case 'slot':{
          const start=Number(j);
          const from=day+'T'+time(start),to=rdEnd(day,time(start+30));
          if(btn.getAttribute('aria-pressed')==='true'){s.from='';s.to=''}
          else if(s.day===day&&s.from&&from>=s.from)s.to=to;
          else if(s.day===day&&s.to&&to<=s.to)s.from=from;
          else {choose(day);s.from=from;s.to=to}
          break;
        }
        case 'scope':s.scope=key;s.target='';s.linked='';break;
        case 'cancel-edit':s.bookingTab='mine';s.edit='';s.note='';s.repeatOpen=false;s.repeatUntil='';choose(s.day);break;
        case 'submit':{
          const prior=r.reservations.length,changed=s.edit;
          const parts=roomParts(r,s);
          if(!parts.length||parts[0].from!==s.from||parts.at(-1).to!==s.to)return;
          rdSubmit(parts);
          if(r.reservations.length>prior||changed&&!s.edit){
            s.bookingTab='mine';s.bookingId=r.reservations.at(-1)?.id;
            s.note='';s.repeatOpen=false;s.repeatUntil='';choose(s.day);
          }
          break;
        }
        default:return;
      }
      refresh();
    };
    root.oninput=e=>{if(e.target.matches('[data-purpose-text]'))s.purpose=e.target.value;if(e.target.matches('[data-note]'))s.note=e.target.value};
    root.onchange=e=>{
      const el=e.target,{field,time:key}=el.dataset;
      if(key)s[key]=el.value?rdEnd(s.day,el.value):'';
      else if(field==='day'&&el.value)choose(el.value);
      else if(field==='repeatOpen'){s.repeatOpen=el.checked;s.repeatUntil=el.checked?rdDayAdd(s.day,14):''}
      else if(field==='repeatUntil'||field==='target')s[field]=el.value;
      else return;
      refresh();
    };
  }
  const equipmentChoices=()=>[...new Set([...rcResourceTerms().filter(x=>x.resourceType==='item').map(x=>x.name),'Mikrofon bezprzewodowy','Mikrofon stołowy','Projektor','Krzesła konferencyjne','Tablica suchościeralna','Kamera konferencyjna','Ekran','Głośniki'])];
  return {render,initDraft,renderDraft,pic,seed,amenities,amenityPaths,amenityGroups,defaultAmenities};
})();
if(!catalogResources.some(row=>row.id==='meeting-space-001'))catalogResources.unshift(meetingSpace.seed());

