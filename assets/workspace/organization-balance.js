/* Organization-wide projections of published idea data; no sample totals. */
const organizationBalanceUI={tab:'overview',team:'',month:'',idea:'',query:'',selected:''};
function balanceNumber(value){const n=Number(value);return Number.isFinite(n)&&n>0?n:0;}
function balanceHours(phase){
  for(const key of ['estimatedHours','hoursRequired','hours'])if(phase[key]!==undefined&&phase[key]!=='')return balanceNumber(phase[key]);
  const match=String(phase.estymata||'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:h|godz\.?|godzin(?:y|a)?)$/i);
  return match?balanceNumber(match[1].replace(',','.')):0;
}
function balanceMonth(value){
  if(!value)return '';const iso=String(value).match(/^(\d{4}-\d{2})/);if(iso)return iso[1];
  const parsed=parsePlDateTime(String(value));return parsed&&!Number.isNaN(parsed.getTime())?`${parsed.getFullYear()}-${String(parsed.getMonth()+1).padStart(2,'0')}`:'';
}
function balanceIdeaTeam(idea,teams){return teams.find(t=>(t.projectIds||[]).some(id=>String(id)===String(idea.id))||[idea.teamId,idea.teamOriginId].filter(Boolean).some(id=>String(id)===String(t.id)));}
function collectOrganizationBalance(projects,teams=[],filters={}){
  const entries=[],history=[],published=projects.filter(idea=>!isPrivateIdeaDraft(idea));
  const included=published.filter(idea=>(!filters.idea||String(idea.id)===String(filters.idea))&&(!filters.team||String(balanceIdeaTeam(idea,teams)?.id)===String(filters.team)));
  const add=(idea,row)=>{if(!filters.month||balanceMonth(row.date)===filters.month)entries.push({...row,ideaId:idea.id,ideaTitle:idea.title,teamId:balanceIdeaTeam(idea,teams)?.id||''});};
  for(const idea of included){
    const archived=projectIsArchived(idea);
    if(!archived){
      for(const task of idea.tasks||[]){
        const phases=task.fazy?.length?task.fazy:[{id:task.id,kompetencja:task.skill||task.umiejetnosc,wlasciciele:task.assignedTo?[task.assignedTo]:[],stan:task.status==='zrobione'?'zrobiona':'nieobsadzona'}];
        for(const phase of phases){
          const hours=balanceHours(phase),assigned=(phase.wlasciciele||[]).length||phase.wlasciciel||phase.stan==='zrobiona'||task.ukonczone;
          add(idea,{kind:'skills',key:'skill:'+String(phase.kompetencja||'Wsparcie zespołu').toLocaleLowerCase('pl')+':'+(hours?'hours':'phases'),name:phase.kompetencja||'Wsparcie zespołu',unit:hours?'godz.':'etapów',required:hours||1,covered:assigned?(hours||1):0,hours:!!hours,sourceId:task.id,tab:'zadania',date:phase.estymata||task.deadline||task.termin||'',description:task.tytul||task.title||'Zadanie'});
        }
      }
      for(const need of idea.materialResources||[]){
        const requirements=resourceNeedRequirements(need),rows=requirements.length?requirements:[{termId:need.termId,quantity:need.quantity||1,term:{name:need.name}}];
        for(const row of rows){
          const term=row.term||dictionaryEntries().find(term=>term.id===row.termId),name=term?.name||need.name,required=balanceNumber(row.quantity||need.quantity||1),unit=need.unit||'szt.';
          // Bundle offers without a resource id cannot cover every distinct resource in the bundle.
          const matching=(need.offers||[]).filter(offer=>offer.state==='accepted'&&(rows.length===1||offer.termId===row.termId||offer.resourceTermId===row.termId));
          const reserved=(rows.length===1&&typeof rdLinkedQuantity==='function'?rdLinkedQuantity(idea.id,need.id):0)+(idea.resourceReservations||[]).filter(reservation=>reservation.needId===need.id&&reservation.status==='confirmed'&&rows.length===1).reduce((n,reservation)=>n+balanceNumber(reservation.quantity||1),0);
          const covered=Math.min(required,Math.max(reserved,matching.reduce((n,offer)=>n+balanceNumber(offer.quantity),0)));
          add(idea,{kind:'resources',key:'resource:'+(row.termId||name.toLocaleLowerCase('pl'))+':'+unit,name,unit,required,covered,sourceId:need.id,tab:'budzet',date:row.neededFrom||need.neededFrom||'',description:need.why||'',termId:row.termId});
        }
      }
      for(const cost of idea.budgetItems||[]){
        if(['odrzucona','anulowana','cancelled','rejected'].includes(cost.costState||cost.stanKosztu))continue;
        const required=balanceNumber(cost.amount??cost.kwota),investment=cost.investment===true||/inwest/.test(String(cost.category||cost.kind||cost.type||''));
        add(idea,{kind:investment?'investments':'finance',key:'cost:'+String(cost.name||cost.nazwa||cost.desc||'Finansowanie').trim().toLocaleLowerCase('pl'),name:cost.name||cost.nazwa||cost.desc||'Finansowanie',unit:'zł',required,covered:Math.min(required,balanceNumber(budgetRaised(cost))),sourceId:cost.bid,tab:'budzet',date:cost.neededFrom||cost.neededBy||'',description:cost.forWhat||cost.desc||''});
      }
    }
    for(const [index,event] of (idea.log||[]).entries())if(!filters.month||balanceMonth(event.date)===filters.month)history.push({...event,ideaId:idea.id,ideaTitle:idea.title,index});
  }
  const grouped=new Map();
  for(const entry of entries){const key=entry.kind+':'+entry.key;let group=grouped.get(key);if(!group){group={...entry,required:0,covered:0,items:[],ideaIds:new Set()};grouped.set(key,group);}group.required+=entry.required;group.covered+=entry.covered;group.items.push(entry);group.ideaIds.add(entry.ideaId);}
  const groups=[...grouped.values()].map(group=>({...group,missing:Math.max(0,group.required-group.covered),ideaCount:group.ideaIds.size}));
  const resources=entries.filter(row=>row.kind==='resources'),hours=entries.filter(row=>row.kind==='skills'&&row.hours),phases=entries.filter(row=>row.kind==='skills'&&!row.hours),money=entries.filter(row=>['finance','investments'].includes(row.kind));
  const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0);
  history.sort((a,b)=>{const at=parsePlDateTime(String(a.date||'')),bt=parsePlDateTime(String(b.date||''));return (bt?.getTime()||0)-(at?.getTime()||0);});
  return {groups,entries,history,projects:included,totals:{hoursRequired:sum(hours,'required'),hoursCovered:sum(hours,'covered'),phasesRequired:sum(phases,'required'),phasesCovered:sum(phases,'covered'),resourcesRequired:resources.length,resourcesCovered:resources.filter(row=>row.covered>=row.required).length,moneyRequired:sum(money,'required'),moneyCovered:sum(money,'covered')}};
}
function balanceIcon(kind){
  const paths={overview:'<path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',skills:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',resources:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5M12 12 3 7m9 5v10"/>',finance:'<path d="M3 7h17v14H3ZM3 7V4l14-2v5M15 12h7v5h-7Z"/>',investments:'<path d="M3 15h4v7H3Zm7-6h4v13h-4Zm7-7h4v20h-4Z"/>',history:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 9M12 7v5l4 2"/>'};
  return `<span class="ob-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[kind]||paths.resources}</svg></span>`;
}
function balanceFormat(value){return Number(value||0).toLocaleString('pl-PL',{maximumFractionDigits:1});}
function balanceProgress(covered,required){const percent=required?Math.min(100,Math.round(covered/required*100)):0;return `<progress aria-label="Zapewniono ${percent}%" max="${required||1}" value="${covered}"></progress>`;}
function organizationBalanceSet(key,value){if(!Object.hasOwn(organizationBalanceUI,key))return;organizationBalanceUI[key]=value;if(key==='team')organizationBalanceUI.idea='';if(key!=='selected')organizationBalanceUI.selected='';renderOrganizationBalance();if(key==='query')requestAnimationFrame(()=>{const input=document.getElementById('ob-search');input?.focus();input?.setSelectionRange(value.length,value.length);});}
function balanceOpenSource(ideaId,tab,sourceId,kind){
  const idea=ideas.find(idea=>String(idea.id)===String(ideaId));if(!idea||isPrivateIdeaDraft(idea))return;
  go('idea',null,'nl-ideas');idea.viewTab=tab;
  if(kind==='resources'){const state=resourceWorkspaceState(idea.id);state.detailNeed=sourceId;state.detailBudget='';state.detailTab='overview';state.tab='needs';}
  if(['finance','investments'].includes(kind)){const state=resourceWorkspaceState(idea.id);state.detailNeed='';state.detailBudget=sourceId;state.detailBudgetTab='funding';state.tab='needs';}
  openIdea(idea.id,true);if(kind==='skills')taskWorkspaceSelect(idea.id,String(sourceId));
}
function balanceSourceAction(row){return `balanceOpenSource(${Number(row.ideaId)},'${escAttr(row.tab)}','${escAttr(row.sourceId)}','${row.kind}')`;}
function renderOrganizationBalance(){
  const host=document.getElementById('s-platform-register');if(!host)return;
  host.setAttribute('aria-label','Bilans organizacji');host.classList.remove('platform-map-empty');
  const state=organizationBalanceUI,teams=(typeof projectTeams!=='undefined'?projectTeams:[]).filter(team=>!team.draft),data=collectOrganizationBalance(ideas,teams,state),totals=data.totals;
  const all=collectOrganizationBalance(ideas,teams),months=[...new Set(all.entries.map(row=>balanceMonth(row.date)).concat(all.history.map(row=>balanceMonth(row.date))).filter(Boolean))].sort().reverse();
  const kinds=state.tab==='overview'?['skills','resources','finance','investments']:[state.tab],query=state.query.toLocaleLowerCase('pl');
  const groups=data.groups.filter(group=>kinds.includes(group.kind)&&(state.tab!=='overview'||group.missing>0)&&(!query||[group.name,...group.items.map(item=>item.ideaTitle)].join(' ').toLocaleLowerCase('pl').includes(query))).sort((a,b)=>(b.missing/Math.max(1,b.required))-(a.missing/Math.max(1,a.required))||a.name.localeCompare(b.name,'pl'));
  const selected=groups.find(group=>group.key===state.selected)||groups[0],nav=[['overview','Przegląd'],['skills','Kompetencje i czas'],['resources','Zasoby'],['finance','Finanse'],['investments','Inwestycje'],['history','Historia']];
  const options=(rows,value)=>rows.map(([key,label])=>`<option value="${escAttr(key)}"${String(value)===String(key)?' selected':''}>${escHtml(label)}</option>`).join('');
  const art=group=>group.kind==='skills'?'<span class="ob-group-emoji" aria-hidden="true">'+dictionarySkillIcon(group.name)+'</span>':resourceReferencePicture(dictionaryEntries().find(term=>term.id===group.termId),group.name);
  host.innerHTML=`<div class="ob-layout"><aside class="ob-sidebar"><a class="ob-back" href="#about" onclick="event.preventDefault();go('about',null,'nl-about')">‹ O platformie</a><h1>Bilans<br>organizacji</h1><nav aria-label="Sekcje bilansu">${nav.map(([key,label])=>`<button class="${state.tab===key?'on':''}" onclick="organizationBalanceSet('tab','${key}')">${balanceIcon(key)}${label}</button>`).join('')}</nav><div class="ob-filters"><h2>Filtry</h2><label><span>Zespół</span><select onchange="organizationBalanceSet('team',this.value)">${options([['','Cała organizacja'],...teams.map(team=>[team.id,team.name])],state.team)}</select></label><label><span>Termin potrzeby</span><select onchange="organizationBalanceSet('month',this.value)">${options([['','Wszystkie terminy'],...months.map(month=>[month,new Date(month+'-01T12:00:00').toLocaleDateString('pl-PL',{month:'long',year:'numeric'})])],state.month)}</select></label><label><span>Pomysł</span><select onchange="organizationBalanceSet('idea',this.value)">${options([['','Wszystkie pomysły'],...ideas.filter(idea=>!isPrivateIdeaDraft(idea)&&(!state.team||String(balanceIdeaTeam(idea,teams)?.id)===String(state.team))).map(idea=>[idea.id,idea.title])],state.idea)}</select></label></div></aside>
    <main class="ob-main"><header class="ob-hero"><div><span class="ob-eyebrow">Dane z ${data.projects.length} pomysłów</span><h2>Bilans <em>organizacji</em></h2><p>Czego potrzebujemy i co możemy wspólnie zapewnić?</p></div><img src="assets/about/organization-balance.svg" alt="Wspólne równoważenie potrzeb i wsparcia"></header>
    <section class="ob-stats" aria-label="Podsumowanie bilansu">${[
      ['skills','Czas pracy',totals.hoursRequired?`${balanceFormat(totals.hoursCovered)} z ${balanceFormat(totals.hoursRequired)} godz.`:`${balanceFormat(totals.phasesCovered)} z ${balanceFormat(totals.phasesRequired)} etapów`,totals.hoursRequired?`Brakuje ${balanceFormat(totals.hoursRequired-totals.hoursCovered)} godz.`:'Etapy bez estymat godzinowych'],
      ['resources','Potrzeby rzeczowe',`${totals.resourcesCovered} z ${totals.resourcesRequired}`,`${totals.resourcesRequired-totals.resourcesCovered} potrzeb do zapewnienia`],
      ['finance','Finansowanie',`${balanceFormat(totals.moneyCovered)} z ${balanceFormat(totals.moneyRequired)} zł`,`Brakuje ${balanceFormat(totals.moneyRequired-totals.moneyCovered)} zł`]
    ].map(([kind,label,value,caption])=>`<button class="ob-stat ${kind}" onclick="organizationBalanceSet('tab','${kind}')">${balanceIcon(kind)}<span><b>${label}</b><strong>${value}</strong><small>${caption}</small></span></button>`).join('')}</section>
    ${state.tab==='history'?`<section class="ob-panel"><h2>Historia pomysłów</h2>${data.history.length?data.history.map(event=>`<a class="ob-history" href="#idea/${event.ideaId}/rejestr"><span><b>${escHtml(event.text||'Zmiana w pomyśle')}</b><small>${escHtml(event.ideaTitle)}</small></span><time>${escHtml([event.date,event.time].filter(Boolean).join(' '))}</time></a>`).join(''):'<p class="ob-empty">Brak wpisów dla wybranych filtrów.</p>'}</section>`:
    `<section class="ob-panel"><div class="ob-panel-head"><h2>${state.tab==='overview'?'Gdzie brakuje wsparcia?':nav.find(([key])=>key===state.tab)?.[1]}</h2><label class="ob-search">${resourceWorkspaceIcon('search')}<input id="ob-search" type="search" value="${escAttr(state.query)}" placeholder="Szukaj w bilansie" oninput="organizationBalanceSet('query',this.value)"></label></div>
      ${groups.map(group=>`<button class="ob-group${selected===group?' on':''}" aria-pressed="${selected===group}" onclick="organizationBalanceSet('selected','${escAttr(group.key)}')"><span class="ob-group-name">${art(group)}<span><b>${escHtml(group.name)}</b><small>${group.ideaCount} ${polishCountWord(group.ideaCount,'pomysł','pomysły','pomysłów')}</small></span></span><span class="ob-group-progress">${balanceProgress(group.covered,group.required)}<small>${balanceFormat(group.covered)} z ${balanceFormat(group.required)} ${escHtml(group.unit)}</small></span><span class="ob-shortage ${group.missing?'':'covered'}">${group.missing?'Brakuje '+balanceFormat(group.missing)+' '+escHtml(group.unit):'Zapewnione'}</span><span aria-hidden="true">›</span></button>`).join('')||`<p class="ob-empty">${state.tab==='investments'?'Brak kosztów oznaczonych jako inwestycje.':state.query?'Brak wyników dla tej frazy.':'Brak potrzeb w tym widoku.'}</p>`}
    </section>${selected?`<section class="ob-panel ob-detail"><div class="ob-panel-head"><h2>${art(selected)} ${escHtml(selected.name)}</h2><button class="ob-primary" onclick="${balanceSourceAction(selected.items.find(row=>row.required>row.covered)||selected.items[0])}">${selected.kind==='skills'?'Zobacz zadania':selected.kind==='resources'?'Zaoferuj zasób':'Zobacz finansowanie'}</button></div>${selected.items.map(row=>`<button class="ob-detail-row" onclick="${balanceSourceAction(row)}"><span><b>${escHtml(row.ideaTitle)}</b><small>${escHtml(row.description)}</small></span>${balanceProgress(row.covered,row.required)}<span>${balanceFormat(row.covered)} z ${balanceFormat(row.required)} ${escHtml(row.unit)}</span><span aria-hidden="true">›</span></button>`).join('')}</section>`:''}`}
    ${state.tab==='resources'&&typeof rcRows==='function'?`<section class="ob-panel"><h2>Zasoby w katalogu</h2><p>${rcRows().filter(row=>row.status==='available').length} dostępnych z ${rcRows().length} pozycji widocznych dla tego konta.</p><a href="#resources">Otwórz katalog zasobów</a></section>`:''}
    <p class="ob-note">Bilans obejmuje opublikowane pomysły. Wsparcie rzeczowe liczymy z przyjętych ofert i potwierdzonych rezerwacji, finansowanie z zaakceptowanych deklaracji, a czas z obsadzonych etapów zadań. Prywatne szkice są pomijane.</p></main></div>`;
}
const goBeforeOrganizationBalance=go;
go=function(name,...args){const result=goBeforeOrganizationBalance(name,...args);if(name==='platform-register'){renderOrganizationBalance();document.getElementById('nl-about')?.classList.add('on');}return result;};
if(document.getElementById('s-platform-register')?.classList.contains('on'))renderOrganizationBalance();
