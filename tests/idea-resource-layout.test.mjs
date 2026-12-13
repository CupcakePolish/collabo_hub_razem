import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/<script id="idea-resource-reference-script">([\s\S]*?)<\/script>/)[1];
function context(extra={}){
  const ctx=vm.createContext({renderResources(){},renderResourceWorkspaceDetail(){},mountResourceSharedChat(){},
    escAttr:x=>String(x??'').replaceAll('"','&quot;'),escHtml:x=>String(x??'').replaceAll('<','&lt;'),
    safeUserUrl:(value)=>/^(assets\/|https?:\/\/|data:image\/)/.test(value)?value:'',
    competencyFormattedIcon:(src,format)=>`<img src="${src}" data-zoom="${format?.zoom||100}">`,
    resourceWorkspaceIcon:()=>'',resourcePolishIcon:()=>'',budgetRaised:c=>c.raised||0,
    resourceThreads:idea=>idea.threads||[],...extra});
  vm.runInContext(source,ctx);return ctx;
}
test('current dictionary artwork takes priority and legacy local photos still work',()=>{
  const ctx=context();
  assert.equal(ctx.resourceReferencePhoto({photo:'assets/resources/projector.jpg',icon:'https://example.com/icon.png'}),'https://example.com/icon.png');
  assert.equal(ctx.resourceReferencePhoto({icon:'camera',image:'https://example.com/photo.png'}),'https://example.com/photo.png');
  assert.equal(ctx.resourceReferencePhoto({photo:'javascript:alert(1)',icon:'camera'}),'');
  assert.match(ctx.resourceReferencePicture({photo:'assets/resources/projector.jpg',name:'Projektor'}),/<img/);
  assert.doesNotMatch(ctx.resourceReferencePicture({name:'Projektor'}),/<img/);
});
test('financial needs use distinct art according to their purpose',()=>{
  const ctx=context();
  for(const [name,kind] of [['Ekspertyza prawna','legal'],['Materiały i grafika','art'],['Przejazdy i transport','transport'],['Wynajem sali','space'],['Druk ulotek','print'],['Catering','food'],['Hosting i domena','tech']]){
    assert.equal(ctx.resourceReferencePurpose(name),kind);
    assert.match(ctx.resourceReferenceArt(name),/var\(--art-secondary\)/);
  }
});
test('funding percentage is capped and zero targets do not produce NaN',()=>{
  const ctx=context();
  assert.match(ctx.resourceReferenceProgress({amount:300,raised:120}),/<span>40%<\/span>/);
  assert.match(ctx.resourceReferenceProgress({amount:300,raised:1000}),/<span>100%<\/span>/);
  assert.match(ctx.resourceReferenceProgress({amount:0,raised:0}),/<span>0%<\/span>/);
});
test('unopened funding has its action and no conditions notice',()=>{
  const ctx=context(),idea={id:1,budgetItems:[]},need={id:'projector'};
  const result=ctx.resourceReferenceFunding(idea,need);
  assert.match(result,/Otwórz finansowanie/);
  assert.doesNotMatch(result,/Warunki|Nie powiązano|Zobacz finanse/);
  const cost={bid:'rent',materialId:need.id,amount:300,raised:120};idea.budgetItems=[cost];
  assert.equal(ctx.resourceReferenceCost(idea,need),cost);
  assert.match(ctx.resourceReferenceFunding(idea,need),/Wesprzyj/);
});
test('offer and discussion tabs always show total counts including zero',()=>{
  const ctx=context();
  const result=ctx.resourceReferenceTabs({id:1,threads:[{posty:[{},{}]}]},{id:'projector',offers:[{}]},'overview');
  assert.match(result,/aria-label="1 ofert"/);
  assert.match(result,/aria-label="2 wiadomości"/);
  assert.match(ctx.resourceReferenceTabs({id:1},{id:'empty',offers:[]},'overview'),/aria-label="0 ofert"/);
});
test('rerender preserves each scroll position and resets only changed details',()=>{
  const positions={main:{scrollTop:230},detail:{scrollTop:140},catalog:{scrollTop:50}},restored={main:{scrollTop:0},detail:{scrollTop:0},catalog:{scrollTop:0}};
  const find=(nodes,selector)=>nodes[selector.split('irw-').at(-1)],state={detailNeed:'projector',detailTab:'overview'};
  const previous={dataset:{detailKey:'projector:overview:false:false'},querySelector:selector=>find(positions,selector)};
  const current={dataset:{},querySelector:selector=>find(restored,selector)};
  let callback;
  const ctx=context({document:{querySelector:()=>previous},requestAnimationFrame:fn=>{callback=fn;}});
  ctx.resourceReferenceRestoreScroll(current,state,1);
  ctx.document.querySelector=()=>current;callback();
  assert.deepEqual(restored,{main:{scrollTop:230},detail:{scrollTop:140},catalog:{scrollTop:50}});
  ctx.document.querySelector=()=>previous;
  ctx.resourceReferenceRestoreScroll(current,{...state,detailNeed:'screen'},1);
  ctx.document.querySelector=()=>current;callback();
  assert.equal(restored.main.scrollTop,230);assert.equal(restored.detail.scrollTop,0);
});

test('idea resource thumbnails display the configured dictionary icon and crop',()=>{
  const ctx=context();
  const term={name:'Projektor',photo:'assets/resources/legacy.jpg',icon:'assets/resources/projector.webp',iconFormat:{zoom:130}};
  const picture=ctx.resourceReferencePicture(term);
  assert.match(picture,/projector\.webp" data-zoom="130"/);
  assert.doesNotMatch(picture,/legacy\.jpg/);
});

test('resource thumbnails delegate to the same artwork renderer as the dictionary',()=>{
  const term={id:'resource-example',category:'resource',name:'Projektor'};
  const ctx=context({duEntryIcon:row=>{
    assert.equal(row,term);
    return '<img src="assets/resources/dictionary-photo.webp">';
  }});
  assert.match(ctx.resourceReferencePicture(term),/dictionary-photo\.webp/);
});

test('linked task and document cards are visible without expanding their sections',()=>{
  const ctx=context({MY_NAME:'Anna',resourceNeedAuthor:()=> 'Anna',isActiveProjectMember:()=>true,resourceOverviewIcon:()=>''});
  const need={id:'need',documentIds:['doc']};
  const idea={id:1,tasks:[{id:'task',title:'Ustawić projektor',fazy:[{resources:[{id:'need',kind:'material'}]}]}],docs:[{did:'doc',title:'Instrukcja.pdf'}]};
  const html=ctx.resourceReferenceRelations(idea,need);
  assert.match(html,/Ustawić projektor/);
  assert.match(html,/Instrukcja\.pdf/);
  assert.doesNotMatch(html,/<details|<summary/);
});
