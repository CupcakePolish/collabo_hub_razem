(() => {
  const host = document.getElementById('s-about');
  const seasons = {wiosna:['🌸','Wiosna'],lato:['☀️','Lato'],jesien:['🍂','Jesień'],zima:['❄️','Zima']};
  const times = {morning:['🌅','Poranek'],day:['☀️','Dzień'],sunset:['🌇','Zachód'],night:['🌙','Noc']};
  // Coordinates checked on each source image, in the shared 620 × 295 overlay.
  const scenery = {
    wiosna:{stream:'241,294 260,253 311,245 332,254 353,282 385,295', fountain:[295,148], lights:[[235,81],[406,90],[516,62],[122,187]]},
    lato:{stream:'241,294 260,253 311,245 332,254 353,282 385,295', fountain:[295,148], lights:[[235,81],[406,90],[516,62],[122,187]]},
    jesien:{stream:'239,294 259,254 308,244 331,254 351,282 379,295', fountain:[295,148], lights:[[235,81],[406,90],[516,62],[122,187]]},
    zima:{stream:'242,294 261,254 308,245 331,256 351,280 380,295', fountain:[295,148], lights:[[235,81],[406,90],[516,62],[122,187]]}
  };
  const links = [
    ['emoji-center','Centrum emotikon',18,37],
    ['guides','Tutoriale i przewodniki',83,37],
    ['about-info','O CollaboHub',47.5,60],
    ['platform-rules','Zasady platformy',17,79],
    ['platform-register','Bilans organizacji',83,79]
  ];
  const settings = {season:'auto',time:'auto',motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
  const calendar = new Intl.DateTimeFormat('en-GB',{timeZone:APP_TIME_ZONE,month:'numeric',hour:'numeric',hourCycle:'h23'});
  const info = document.createElement('main');
  info.id = 's-about-info';
  info.className = 'screen';
  info.innerHTML = '<article class="ch-map-info"><a href="#about">‹ Mapa CollaboHub</a><h1>O CollaboHub</h1><p>CollaboHub pomaga zamieniać pomysły we wspólną pracę, demokratycznie podejmować decyzje i dokumentować efekty.</p><ul><li><a href="#ideas">Pomysły</a> — zgłaszaj inicjatywy i dołączaj do realizacji.</li><li><a href="#teams">Zespoły</a> — organizuj współpracę i zadania.</li><li><a href="#voting">Głosowania</a> — bierz udział w decyzjach platformy.</li></ul></article>';
  host.after(info);

  function variants(date = new Date()) {
    const {month,hour} = Object.fromEntries(calendar.formatToParts(date).map(({type,value})=>[type,Number(value)]));
    return {
      season:settings.season==='auto'?Object.keys(seasons)[(Math.floor((month%12)/3)+3)%4]:settings.season,
      time:settings.time==='auto'?(hour<5||hour>=20?'night':hour<8?'morning':hour<17?'day':'sunset'):settings.time
    };
  }
  function effects(season) {
    const {stream,fountain:[x,y],lights} = scenery[season];
    const particles = Array.from({length:season==='zima'?64:24},(_,i) => {
      const px=i*137%620, py=i*61%295, delay=-(i%19)*.47;
      return `<ellipse class="ch-particle" cx="${px}" cy="${py}" rx="${season==='zima'?1+i%3*.45:2.3}" ry="${season==='zima'?1+i%3*.45:1.2}" style="--delay:${delay}s;--duration:${6+i%8}s"/>`;
    }).join('');
    return `<defs><clipPath id="ch-map-stream"><polygon points="${stream}"/></clipPath><radialGradient id="ch-map-light"><stop stop-color="#fff5bb" stop-opacity=".85"/><stop offset="1" stop-color="#ffab46" stop-opacity="0"/></radialGradient></defs>
      <g class="ch-map-lights">${lights.map(([lx,ly])=>`<circle cx="${lx}" cy="${ly}" r="22" fill="url(#ch-map-light)"/>`).join('')}</g>
      <g class="ch-map-water" clip-path="url(#ch-map-stream)">${Array.from({length:25},(_,i)=>`<path style="--delay:-${i*.21}s" d="M${242+i*19%108} ${241+i*7%54}q9 -1 18 0"/>`).join('')}</g>
      ${season==='zima'?'':`<g class="ch-map-water">${[-1,1].map(side=>`<path d="M${x+side*7} ${y-4}q${side*12} -13 ${side*24} 1" stroke-dasharray="1 5"/>`).join('')}</g>`}
      <g class="ch-map-particles">${particles}</g>`;
  }
  function chooser(key,label,options) {
    return `<details data-choice="${key}"><summary aria-label="${label}" title="${label}"><span aria-hidden="true"></span></summary><div role="group" aria-label="${label}">${Object.entries({auto:['◷','Automatycznie'],...options}).map(([value,[icon,name]])=>`<button type="button" data-value="${value}"><span aria-hidden="true">${icon}</span> ${name}</button>`).join('')}</div></details>`;
  }
  let timer;
  function refresh() {
    const scene=host.querySelector('.ch-map-scene');
    if(!scene)return;
    const {season,time}=variants();
    if(scene.dataset.season!==season){
      scene.dataset.season=season;
      scene.querySelector('img').src='assets/about/seasons/'+season+'.webp';
      scene.querySelector('svg').innerHTML=effects(season);
    }
    scene.dataset.time=time;
    scene.dataset.motion=String(settings.motion&&!document.hidden);
    for(const [key,icon] of [['season',seasons[season][0]],['time',times[time][0]]]){
      const group=host.querySelector(`[data-choice="${key}"]`);
      group.querySelector('summary span').textContent=icon;
      group.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.value===settings[key])));
    }
    host.querySelector('[data-motion]').setAttribute('aria-pressed',String(settings.motion));
    host.querySelector('[data-motion]').textContent=settings.motion?'⏸':'▶';
  }
  function mount(){
    host.innerHTML=`<div class="ch-map-view"><div class="ch-map-controls">${chooser('season','Pora roku',seasons)}${chooser('time','Pora dnia',times)}<button type="button" data-motion aria-label="Animacje mapy" title="Animacje mapy"></button></div><div class="ch-map-scene"><img alt=""><svg viewBox="0 0 620 295" preserveAspectRatio="none" aria-hidden="true"></svg><div class="ch-map-animals" aria-hidden="true"></div><h1>Mapa <em>CollaboHub</em></h1><nav aria-label="Miejsca na mapie">${links.map(([route,label,x,y])=>`<a href="${screenHash(route)}" style="--x:${x}%;--y:${y}%">${label}</a>`).join('')}</nav></div></div>`;
    const controls=host.querySelector('.ch-map-controls');
    controls.onclick=event=>{
      const button=event.target.closest('button');
      if(!button)return;
      if(button.hasAttribute('data-motion'))settings.motion=!settings.motion;
      else{const menu=button.closest('details');settings[menu.dataset.choice]=button.dataset.value;menu.open=false;menu.querySelector('summary').focus();}
      refresh();
    };
    controls.addEventListener('toggle',event=>{if(event.target.open)controls.querySelectorAll('details').forEach(menu=>{if(menu!==event.target)menu.open=false;});},true);
    controls.onkeydown=event=>{if(event.key==='Escape'){const menu=event.target.closest('details[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();}}};
    document.addEventListener('visibilitychange',refresh);
    timer=setInterval(refresh,30000);
    refresh();
  }
  function sync(){
    if(host.classList.contains('on')){if(!host.firstElementChild)mount();}
    else if(host.firstElementChild){
      clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      host.querySelector('img')?.removeAttribute('src');
      host.replaceChildren();
    }
    if(info.classList.contains('on'))document.getElementById('nl-about')?.classList.add('on');
  }
  host.replaceChildren();
  const observer=new MutationObserver(sync);
  for(const screen of [host,info])observer.observe(screen,{attributes:true,attributeFilter:['class']});
  sync();
})();
