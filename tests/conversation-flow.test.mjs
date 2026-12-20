import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFlow,commitFlow,flowAim,flowPrompt,flowIssues,recentExchanges,flowSuggestionContext,FLOW_HEAD,FLOW_PROMPT_MAX} from '../app/conversation-flow.mjs';
import {queryBestContent,recordSelection} from '../app/vendor/yarn-saliency.mjs';
import {agendaFor,agendaCandidates} from '../app/agenda.mjs';

const profile={values:{goals:{value:'Megtervezni a közös sétát.'}}};
const cast=[{id:'a',name:'Teszt Ádám',profile},{id:'guest:b',name:'Teszt Béla'}];
const make=opts=>prepareFlow({cast,day:'2026-11-24',...opts});
const update=(status,id,quote,actor_id='a')=>[{actor_id,intent_id:id,status,quote}];

test('MIT saliency port: ineligible content never wins; unused relevant alternative wins; query has no side effect',()=>{
  const choices=[{id:'consumed',eligible:false,complexity:99},{id:'ask',complexity:2},{id:'other',complexity:1}];
  const views={};assert.equal(queryBestContent(choices,views).id,'ask');assert.deepEqual(views,{});
  const used=recordSelection(views,'ask');assert.equal(queryBestContent(choices,used).id,'other');assert.deepEqual(views,{});
  assert.equal(queryBestContent([{id:'never',eligible:false}],used),null);
  assert.equal(queryBestContent([{id:'first'},{id:'second'}]).id,'first','stable ties');
});

test('an answered intention survives long context and cannot be restarted by a paraphrase or model reopen',()=>{
  const first=make(),id=first.selections[0].intent.id,original=structuredClone(first.state);
  const quote='Menjünk el sétálni a parkba.';
  const offered=commitFlow(first,update('offered',id,quote),[{id:'a',text:quote,line_id:'own-1'}]);
  assert.deepEqual(first.state,original,'only commit creates a new snapshot');
  const second=make({memo:{flow:offered},playerText:'A sétát megbeszéltük, holnap indulunk.'});
  const settled=commitFlow(second,update('addressed',id,'A sétát megbeszéltük, holnap indulunk.'),[{id:'a',text:'Rendben, addig pakolok.'}]);
  let memo=settled;
  for(let n=0;n<35;n++){
    const plan=make({memo:{flow:memo},playerText:'Másik téma '+n});
    assert.equal(flowAim(plan,'a'),'');memo=commitFlow(plan,[],[{id:'a',text:'Másféle válasz '+n}]);
  }
  const next=make({memo:{flow:memo}}),paraphrase='Most már igazán elindulhatnánk a zöldbe.';
  assert.equal(flowIssues(next,update('offered',id,paraphrase),[{id:'a',text:paraphrase}]).length,1);
  const unchanged=commitFlow(next,update('offered',id,paraphrase),[{id:'a',text:paraphrase}]);
  assert.equal(unchanged.people[0].intents.find(i=>i.id===id).status,'addressed');
  assert.match(flowPrompt(next),/holnap indulunk/,'resolution survives outside the transcript window');
  assert.match(flowSuggestionContext(unchanged),/Megtervezni a közös sétát/);
  assert.deepEqual(profile,{values:{goals:{value:'Megtervezni a közös sétát.'}}},'canonical motive unchanged');
});

test('one agenda cue is not resent forever even when a legacy model omits flow metadata',()=>{
  const first=make(),after=commitFlow(first,undefined,[{id:'a',text:'Csak köszönök.'}]);
  const next=make({memo:{flow:after}});assert.equal(flowAim(next,'a'),'');assert.match(flowPrompt(next),/cued/);
  assert.equal(after.people[0].intents[0].status,'open','a prompt cue is not a claimed action');
});

test('flow updates require current exact evidence, known speakers and own requests; metadata is never consent',()=>{
  const plan=make(),id=plan.selections[0].intent.id;
  for(const raw of [update('closed',id,'Kitalált bizonyíték'),update('offered',id,'Palor most válaszol.'),update('closed',id,'Saját mondat.','unknown'),update('reopened',id,'Saját mondat.')]){
    const after=commitFlow({...plan,playerText:'Palor most válaszol.'},raw,[{id:'a',text:'Saját mondat.'}]);
    assert.equal(after.people[0].intents[0].status,'open');
  }
  const guest='Hozok magamnak egy pohár vizet.';
  const after=commitFlow(plan,[{actor_id:'guest:b',intent_id:'new',status:'offered',quote:guest,consent:true,level_delta:5}],[{id:'a',text:'Más mondat.'},{id:'guest:b',text:guest,line_id:'guest-1'}]);
  assert.equal(after.people[0].intents[0].status,'open');assert.equal(after.people[1].intents[0].evidence.line_id,'guest-1');
  assert.doesNotMatch(JSON.stringify(after),/consent|level_delta/);
  const next=make({memo:{flow:after}});
  assert.equal(flowIssues(next,update('offered','new',guest,'guest:b'),[{id:'guest:b',text:guest}]).length,1,'new cannot disguise an exact known request');
});

test('narration, boundaries and pace survive as context without rewriting personality or forcing acts',()=>{
  const first=make({playerText:'*Átmegyünk a kertbe.* Most hagyjuk ezt.'});
  assert.equal(flowAim(first,'a'),'');assert.equal(first.state.boundary,true);
  const after=commitFlow(first,[],[{id:'a',text:'Rendben.'}]);
  const later=make({memo:{flow:after},playerText:'Beszéljünk másról.'});
  assert.equal(flowAim(later,'a'),'');assert.match(flowPrompt(later),/Átmegyünk a kertbe/);
  for(const pace of ['slower','stop'])assert.equal(make({pace}).selections[0].tactic.id,'respond');
});

test('expired wishes cannot return through the separate agenda route; third-person groups respect boundaries',()=>{
  const inner={world_day:'2026-10-01',wants_from_palor:'Régi követelés.',concerns:['Régi aggodalom.']};
  assert.deepEqual(agendaCandidates({inner,day:'2026-11-24'}),[]);
  assert.equal(agendaFor({inner,day:'2026-11-24'}),'');
  assert.match(agendaFor({inner,person:'ő',palorText:'Hagyjuk ezt.'}),/PALOR HATÁRT HÚZOTT/);
  const old=prepareFlow({cast:[{id:'a',name:'Teszt',inner}],day:'2026-10-01'});
  const now=prepareFlow({cast:[{id:'a',name:'Teszt',inner}],day:'2026-11-24',memo:{flow:old.state}});
  assert.equal(flowAim(now,'a'),'','an existing open but expired agenda item also becomes ineligible');
});

test('recent context keeps complete exchanges independently of guest count and honors its text budget',()=>{
  const rows=Array.from({length:18},(_,n)=>[{speaker:'palor',text:'Kérdés '+n},{speaker:'character',text:'Válasz '+n},{speaker:'character',speaker_id:'guest:b',text:'Vendég '+n}]).flat();
  const recent=recentExchanges(rows);assert.equal(recent.length,30);assert.equal(recent[0].text,'Kérdés 8');
  const small=recentExchanges(rows,10,120);assert.equal(small[0].speaker,'palor');assert.ok(small.reduce((n,l)=>n+l.text.length,0)<=120);
});

test('dynamic flow prompt stays bounded for a busy group without deleting its persisted history',()=>{
  const people=Array.from({length:4},(_,n)=>({id:'actor-'+n,name:'Teszt férfi '+n,profile}));
  let plan=prepareFlow({cast:people,day:'2026-11-24'});
  for(let turn=0;turn<20;turn++){
    const spoken=people.map(p=>({id:p.id,text:'Egy új kérés '+turn+' '+('részlet '.repeat(22))}));
    const flow=spoken.map(p=>({actor_id:p.id,intent_id:'new',status:'offered',quote:p.text}));
    const state=commitFlow(plan,flow,spoken);
    plan=prepareFlow({memo:{flow:state},cast:people,day:'2026-11-24',playerText:'*'+('Új helyzet '.repeat(35))+turn+'*'});
  }
  const before=structuredClone(plan.state),prompt=flowPrompt(plan);
  assert.ok(prompt.length<=FLOW_PROMPT_MAX);
  assert.deepEqual(plan.state,before,'trimming a prompt is not deleting persistent evidence');
  const parsed=JSON.parse(prompt.slice(FLOW_HEAD.length).split('\n')[0]);
  assert.equal(parsed.actors.length,4);assert.ok(parsed.actors.every(a=>a.intents.length>=1));
});
