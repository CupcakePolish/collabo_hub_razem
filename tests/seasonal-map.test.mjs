import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../assets/about/seasonal-map.js',import.meta.url),'utf8');

test('all 16 combinations use one background and the matching overlay, with cleanup on exit',async()=>{
  let active=true, observe, tick, visibility, cleared=0, loads=0, imageSrc;
  const image={set src(value){imageSrc=value;loads++;},removeAttribute(){imageSrc=undefined;}};
  const svg={innerHTML:''}, scene={dataset:{},querySelector:key=>key==='img'?image:svg};
  const buttons={season:{},time:{}};
  const groups=Object.fromEntries(Object.keys(buttons).map(key=>[key,{dataset:{choice:key},querySelector:()=>({focus(){}}),querySelectorAll:()=>[]}]));
  const controls={addEventListener(){}},motion={setAttribute(){}};
  const host={classList:{contains:()=>active},after(){},replaceChildren(){this.firstElementChild=null;},
    set innerHTML(html){this.markup=html;this.firstElementChild={};},
    querySelector(selector){return ({'.ch-map-scene':scene,'.ch-map-controls':controls,img:image,'[data-motion]':motion,'[data-choice="season"]':groups.season,'[data-choice="time"]':groups.time})[selector];}};
  const document={hidden:false,getElementById:()=>host,createElement:()=>({classList:{contains:()=>false}}),
    addEventListener(type,fn){if(type==='visibilitychange')visibility=fn;},removeEventListener(){visibility=null;}};
  vm.runInNewContext(source,{document,APP_TIME_ZONE:'Europe/Warsaw',screenHash:route=>'#'+route,matchMedia:()=>({matches:false}),
    MutationObserver:class{constructor(fn){observe=fn;}observe(){}},
    setInterval(fn){tick=fn;return 1;},clearInterval(){cleared++;}});
  function choose(key,value){
    const button={dataset:{value},hasAttribute:()=>false,closest:()=>groups[key]};
    controls.onclick({target:{closest:()=>button}});
  }
  for(const season of ['wiosna','lato','jesien','zima']){
    choose('season',season);
    const before=loads;
    for(const time of ['morning','day','sunset','night']){
      choose('time',time);
      assert.equal(scene.dataset.time,time);
      assert.equal(scene.dataset.season,season);
      assert.equal(imageSrc,'assets/about/seasons/'+season+'.webp');
      assert.match(svg.innerHTML,/ch-map-stream/);
      assert.equal(/stroke-dasharray/.test(svg.innerHTML),season!=='zima');
    }
    assert.equal(loads,before);
    const bytes=await readFile(new URL('../'+imageSrc,import.meta.url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  assert.match(host.markup,/ch-map-animals/);
  document.hidden=true;visibility();
  assert.equal(scene.dataset.motion,'false');
  document.hidden=false;tick();
  assert.equal(scene.dataset.motion,'true');
  active=false;observe();
  assert.equal(cleared,1);
  assert.equal(visibility,null);
  assert.equal(imageSrc,undefined);
  assert.equal(host.firstElementChild,null);
});
