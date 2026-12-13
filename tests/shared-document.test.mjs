import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const source=await readFile(new URL('../assets/workspace/shared-document.js',import.meta.url),'utf8');

function context(overrides={}){
  const noop=()=>{};
  const scope=vm.createContext({
    crypto,MY_NAME:'Anna',TODAY:'13 gru 2026',DEADLINE:()=> '2027-01-10',
    document:{addEventListener:noop,querySelector:()=>null},window:{addEventListener:noop},setInterval:noop,
    docEditorStep:noop,trackDocSectionEdit:noop,saveDocSectionDraft:noop,openDocThread:noop,openDoc:noop,saveDocHtml:noop,
    takeDocSectionPen:noop,requestDocSectionPen:noop,submitDocumentBallot:noop,
    isActiveProjectMember:(idea,name='Anna')=>idea.members.includes(name),projectWorkLocked:()=>false,participantsOf:idea=>idea.members,
    ensureDocSections:d=>d.sections,ensureVoteModeSnapshot:noop,lazyDeadlineTs:proposal=>proposal.deadlineTs||=Date.now()+172800000,
    documentSectionEligible:(_idea,_d,s)=>s.state==='draft',escHtml:String,escAttr:String,documentEditorIcon:()=>'<svg></svg>',
    ...overrides
  });
  vm.runInContext(source,scope);
  return scope;
}
test('outline renders independent section statuses and adds checkboxes only during votes',()=>{
  const scope=context(),idea={id:1,members:['Anna']},d={did:'d',by:'Anna',sections:[
    {id:'one',title:'Cel zespołu',state:'accepted'},{id:'two',title:'Wdrożenie',state:'draft',penHolder:'Anna'}
  ]};
  const state={mode:'edit',section:'two'};
  const edit=scope.sdOutline(idea,d,state);
  assert.match(edit,/Cel zespołu/);
  assert.match(edit,/data-sd-outline="two" aria-current="true"/);
  assert.match(edit,/Zatwierdzona/);
  assert.doesNotMatch(edit,/checkbox/);
  assert.match(scope.sdOutline(idea,d,{...state,mode:'votes'}),/type="checkbox"/);
});
test('annotation follows text changes, and ambiguous or removed text does not attach to another fragment',()=>{
  const scope=context();
  const anchor={quote:'60 dni',before:'w terminie ',after:' od wniosku'};
  const text='Wstęp. W terminie 60 dni. Złożenie w terminie 60 dni od wniosku.';
  const location=scope.sdLocate(text,anchor);
  assert.equal(location.start,text.lastIndexOf('60 dni'));
  assert.equal(scope.sdLocate('60 dni lub 60 dni',{quote:'60 dni'}),null);
  assert.equal(scope.sdLocate('30 dni',anchor),null);
  assert.equal(scope.sdLocate('Nowy wstęp. Złożenie w terminie 60 dni od wniosku.',anchor).end,38);
});
test('vote freezes the document electorate at creation and uses the existing decision queue',()=>{
  const scope=context(),idea={members:['Anna','Marta','Tomasz']},d={did:'d',by:'Anna',collaborators:['Marta']};
  const section={id:'s',title:'Cel',html:'<p>Treść</p>',state:'draft',penHolder:'Anna',editing:true};
  const vote=scope.sdNewVote(idea,d,[scope.sdSnapshot(section)],'Przyjąć',true);
  d.collaborators.push('Tomasz');
  scope.sdLockSection(section);
  assert.deepEqual([...vote.electorate],['Anna','Marta']);
  assert.equal(vote.sectionSnapshots[0].html,'<p>Treść</p>');
  assert.equal(section.state,'pending');
  assert.equal(section.editing,false);
  assert.equal(section.penHolder,'');
  assert.equal(idea.votes[0],vote);
  scope.sdStartReaction(idea,d,vote);
  scope.sdStartReaction(idea,d,vote);
  assert.equal(idea.proposals.length,1);
});
test('reservations overlap only if they share active time',()=>{
  const scope=context();
  assert.equal(scope.sdLeaseConflict({start:0,end:10},{start:10,end:15}),false);
  assert.equal(scope.sdLeaseConflict({start:0,end:10},{start:6,end:15}),true);
});

test('ballot uses the shared eligibility and only shows the verdict after closure',()=>{
  const scope=context({
    ideaDecisionCounts:()=>({eligible:3,total:2,required:2,ballots:{}}),
    canCurrentUserVote:(_idea,vote)=>vote.open,renderIdeaDecisionDeadline:()=>'<time>Termin</time>',
    voteVerdict:()=>'<b>Wynik decyzji</b>'
  });
  const doc={did:'d',by:'Anna'},vote={id:'v',did:'d',sectionId:'s',open:true};
  const idea={id:1,members:['Anna'],votes:[vote]},state={section:'s',ballotChoice:{vote:'v',choice:'abstain'}};
  const open=scope.sdBallot(idea,doc,state);
  assert.match(open,/Wstrzymuję się/);
  assert.match(open,/aria-pressed="true"/);
  assert.doesNotMatch(open,/Wynik decyzji/);
  vote.open=false;
  const closed=scope.sdBallot(idea,doc,state);
  assert.match(closed,/Wynik decyzji/);
  assert.doesNotMatch(closed,/Oddaj głos/);
});
test('document timestamps show Polish relative time and an exact hover date',()=>{
  const scope=context(),at='2026-12-12T12:05:00Z';
  const markup=scope.sdTime(at,Date.parse('2026-12-13T12:05:00Z'));
  assert.match(markup,/datetime="2026-12-12T12:05:00.000Z"/);
  assert.match(markup,/title="12 grudnia 2026[^"]*"/);
  assert.match(markup,/>1 dzień temu<\/time>/);
  assert.equal(scope.sdTime(null),'');
});

test('known contributors link to their profiles',()=>{
  const scope=context({members:[{id:'anna',name:'Anna'}],memberHash:id=>'#member/'+id});
  assert.match(scope.sdProfile('Anna',{ideaId:1}),/href="#member\/anna"/);
  assert.doesNotMatch(scope.sdProfile('Gość'),/<a /);
});
