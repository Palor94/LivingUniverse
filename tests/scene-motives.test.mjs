import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {installGhostProfiles} from '../app/ghost-profile.mjs';
import {updateActions} from '../app/play/scene-actions.mjs';
import {updateDynamics} from '../app/play/scene-dynamics.mjs';
import {updateMotives,motivesPrompt,motivesView,personalityPrompt} from '../app/play/scene-motives.mjs';

const pair=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const group=[...pair,{id:'b',name:'Teszt Béla'}];
const p=text=>({id:'p',text}),a=text=>({id:'a',text}),b=text=>({id:'b',text});
function turn(previous,turnId,lines=[],options={}){
  const cast=options.cast||pair,actions=[];
  const input={cast,playerId:'p',lines,turnId,...options};
  const physical=updateActions(previous,{...input,onAction:item=>actions.push(item)});
  const state={...physical,...updateDynamics(previous,{...input,actions}),turn_id:turnId,cast_ids:cast.map(c=>c.id)};
  return {...state,...updateMotives(previous,{actions,...input,state})};
}

test('a stated intention survives a neutral reply, changes owner-specific direction, and ends on fulfillment',()=>{
  const s=turn(null,'one',[a('Szeretnék közelebb bújni hozzád.'),p('Most én szeretném átvenni az irányítást.')]);
  assert.deepEqual([s.motives.a.kind,s.motives.a.to,s.motives.p.kind],['closeness','p','lead']);
  const next=turn(s,'two',[a('Értem.'),p('Itt vagyok.')]);
  assert.equal(next.motives.a.kind,'closeness');
  const changed=turn(next,'three',[a('Most lassítani szeretnék.'),p('*Átveszem az irányítást.*')]);
  assert.equal(changed.motives.p,undefined);
  assert.equal(changed.motives.a.kind,'slower');
  const slow=turn(changed,'four',[p('*Lassítok.*')]);
  assert.deepEqual(slow.motives,{});
  assert.equal(s.motives.a.kind,'closeness');
});

test('permission keeps the correct performer and acceptance is not fulfillment',()=>{
  const s=turn(null,'ask',[p('Megcsókolhatlak?'),a('Rendben.')]);
  assert.deepEqual([s.motives.p.kind,s.motives.p.to,s.motives.p.performer],['kiss','a','p']);
  const reverse=turn(s,'reverse',[a('*Megcsókollak.*')]);
  assert.equal(reverse.motives.p.kind,'kiss');
  assert.equal(turn(reverse,'done',[p('*Megcsókollak.*')]).motives.p,undefined);
  assert.deepEqual(turn(s,'decline',[a('Most nem.')]).motives,{});
  assert.deepEqual(turn(s,'withdraw',[p('Mégsem szeretném.')]).motives,{});
  assert.deepEqual(turn(null,'same',[a('Csókolj meg!'),p('*Megcsókollak.*')]).motives,{});
});

test('only the recipient can answer the actual move, before or after a silent turn',()=>{
  const s=turn(null,'one',[p('*Megcsókollak.*'),a('Itt vagyok.')]);
  assert.deepEqual(s.reactions.map(r=>[r.by,r.to,r.act,r.status]),[['p','a','csókol','pending']]);
  assert.match(motivesPrompt(s,pair),/Ábel.*(reagál|válasz)/i);
  const next=turn(s,'two',[p('Ez jólesett.'),a('Értem.')]);
  assert.equal(next.reactions[0].status,'pending');
  const done=turn(next,'three',[a('Nagyon jólesett a csókod.')]);
  assert.equal(done.reactions[0].status,'responded');
  assert.equal(s.reactions[0].status,'pending');
  assert.doesNotMatch(motivesPrompt(done,pair),/először|előbb|még nem reagált/iu);
  const same=turn(null,'same',[a('*Átölellek.*'),p('*Viszonzom az ölelést.*')]);
  assert.equal(same.reactions[0].status,'responded');
  const early=turn(null,'early',[a('Jólesett a csókod.'),p('*Megcsókollak.*')]);
  assert.equal(early.reactions[0].status,'pending');
});

test('a refusal answers the gesture, and spoken wishes, promises and invented actions are not gestures',()=>{
  const s=turn(null,'one',[p('*Megsimogatom a vállad.*'),a('Nem esik jól.')]);
  assert.equal(s.reactions[0].status,'responded');
  const unknown=turn(null,'two',[p('Megcsókolhatlak?'),a('Majd átölellek.')],{actions:[
    {by:'a',to:'p',act:'csókol',quote:'kitalált idézet'},
    {by:'a',to:'p',act:'ölel',quote:'Majd átölellek',turnId:'earlier'},
    {by:'x',to:'p',act:'ölel',quote:'Majd átölellek'}
  ]});
  assert.deepEqual(unknown.reactions,[]);
});

test('several men can react independently, ambiguous names or feedback do not choose a partner',()=>{
  const input={cast:group};
  const s=turn(null,'one',[p('*Megcsókolom Ábelt.*'),b('*Átölelem Ábelt.*'),a('Ez jólesett.')],input);
  assert.equal(s.reactions.length,2);
  assert.ok(s.reactions.every(r=>r.to==='a'&&r.status==='pending'));
  const reply=turn(s,'two',[a('Palor, jólesett a csókod.'),b('Szeretnélek megölelni.')],input);
  assert.deepEqual(reply.reactions.map(r=>r.status),['responded','pending']);
  assert.ok(!reply.motives.b?.to);
  const view=motivesView(reply,pair);
  assert.doesNotMatch(JSON.stringify(view),/Béla|ölel/);
  const reduced=turn(reply,'three',[p('Igen.')]);
  assert.ok(!reduced.reactions.some(r=>r.by==='b'||r.to==='b'));
});

test('emotion and physical signals coexist, fade separately, and do not invent the player’s response',()=>{
  const s=turn(null,'one',[a('Nagyon bízom benned. Zavarban vagyok. *Remeg a kezem.*'),p('Tudom.')]);
  assert.deepEqual(Object.keys(s.emotions.a).sort(),['embarrassment','trembling','trust']);
  assert.equal(s.emotions.p,undefined);
  const next=turn(s,'two',[a('Kifulladtam.')]);
  assert.ok(next.emotions.a.trust.intensity>0&&next.emotions.a.trust.intensity<s.emotions.a.trust.intensity);
  assert.ok(next.emotions.a.trembling&&next.emotions.a.breathless);
  const calm=turn(next,'three',[a('Már nem vagyok zavarban. Újra egyenletesen lélegzem.')]);
  assert.equal(calm.emotions.a.embarrassment,undefined);
  assert.equal(calm.emotions.a.breathless,undefined);
  let faded=calm;
  for(let i=0;i<8;i++)faded=turn(faded,'later'+i,[a('Igen.')]);
  assert.deepEqual(faded.emotions,{});
  assert.equal(motivesPrompt(faded,pair),'');
});

test('recognized cues are independent of the global scene phase, posture, third-person claims or hypotheticals',()=>{
  const s=turn(null,'one',[p('Izgatott vagyok. Elfáradtam. Elégedett vagyok.'),
    a('*Játékosan rád kacsintok.* *Gyengéden megérintem az arcodat.*')]);
  assert.deepEqual(Object.keys(s.emotions.p).sort(),['excitement','fatigue','satisfaction']);
  assert.deepEqual(Object.keys(s.emotions.a).sort(),['playfulness','tenderness']);
  const denied=turn(null,'two',[a('Palor zavarban van. Azt mondta, hogy „Nagyon bízom benned.”'),
    p('Nem vagyok fáradt. Ha remegek, pihenek. Szeretnék lassítani? Tegnap elégedett voltam.')]);
  assert.deepEqual(denied.emotions,{});
  assert.deepEqual(denied.motives,{});
  assert.deepEqual(motivesView(denied,pair),{motives:[],emotions:[],reactions:[]});
});

test('previews and manual corrections do not consume a turn, repeats and long scenes stay bounded',()=>{
  const s=turn(null,'one',[p('Bízom benned.'),a('Szeretnék közelebb bújni hozzád. *Megcsókollak.*')]);
  const preview=turn(s,'preview',[p('Rendben.')]);
  const fixed=turn(s,'two',[a('Nagyon elfáradtam.')],{corrected:true});
  for(const k of ['motives','emotions','reactions']){
    assert.deepEqual(preview[k],s[k]);
    assert.deepEqual(fixed[k],s[k]);
  }
  let state=s;
  for(let i=0;i<24;i++)state=turn(state,'t'+i,[p('*Megcsókollak.*')]);
  assert.ok(state.reactions.length<=8&&state.reactions.length>0);
  assert.deepEqual(state.motives,{});
  assert.deepEqual(turn(state,'pause',[],{paused:true}).reactions,[]);
});

test('one situation produces distinct acting cues from public traits, with no raw profile or unrelated prompts',()=>{
  const s=turn(null,'one',[p('*Megcsókollak.*')]);
  const guidance=(id,field,value,visibility='public',state=s)=>personalityPrompt(state,{id,name:'Teszt Ábel',
    profile:{values:{[field]:{value,visibility,source:'FORRÁS',interpretation:'TITOK'},secrets:{value:'TITKOS'}}}});
  const voices=['sarcasm','attentiveness','directness'].map(field=>guidance('a',field,9));
  assert.equal(new Set(voices).size,3);
  for(const text of voices){
    assert.match(text,/Ábel/);
    assert.doesNotMatch(text,/FORRÁS|TITOK|TITKOS|9/);
  }
  assert.equal(guidance('a','directness',9,'creator'),'');
  assert.equal(guidance('a','directness',null),'');
  assert.equal(guidance('a','directness',9,'public',{}),'');
  assert.equal(guidance('x','directness',9),'');
  assert.equal(guidance('p','directness',9),'');
});

test('a public personality adjective can color the response without copying any profile prose',()=>{
  const s=turn(null,'one',[p('*Megcsókollak.*')]);
  function voice(value,visibility='public'){
    const profile={values:{personality:{visibility,value},speech:{value:'Határozott és TITKOS',visibility:'creator'}}};
    return personalityPrompt(s,{id:'a',name:'Teszt Ábel',profile});
  }
  const voices=['Játékos','Gyengéd','Határozott'].map(w=>voice(w+', privát egyedi mondat.'));
  assert.ok(voices.every(v=>v.includes('Ábel')&&!/privát|TITKOS/.test(v)));
  assert.equal(new Set(voices).size,3);
  assert.equal(voice('Gyengéd','creator'),'');
  assert.equal(voice('Nem játékos. Szívesen olvas.'),'');
});

test('second-person observations, quotes, and the player’s unsaid thoughts create no motive',()=>{
  const s=turn(null,'one',[a('Látom, hogy szeretnél közelebb jönni. Te akarsz lassítani.'),
    p('Azt mondtad: „Szeretnék pihenni.”')]);
  assert.deepEqual(s.motives,{});
  assert.deepEqual(s.emotions,{});
});

test('several pending gestures need specific feedback, and a response never guesses its target',()=>{
  const s=turn(null,'one',[p('*Átölellek. Megcsókollak.*'),a('Jólesik.')]);
  assert.deepEqual(s.reactions.map(r=>r.status),['pending','pending']);
  const t=turn(s,'two',[a('Jól esik a csókod.')]);
  assert.deepEqual(t.reactions.map(r=>r.status),['pending','responded']);
  assert.doesNotMatch(motivesPrompt(t,pair),/csók/);
});

test('an explicit role-independent reason to lead or yield does not invent an action',()=>{
  const s=turn(null,'one',[a('Most én szeretnék irányítani.'),p('Szeretném átadni neked a vezetést.')]);
  assert.deepEqual([s.motives.a.kind,s.motives.p.kind],['lead','yield']);
  assert.deepEqual(s.reactions,[]);
  assert.equal(s.leader_id,null);
  const done=turn(s,'two',[p('Most te irányítasz.')]);
  assert.deepEqual(done.motives,{});
});

test('a change in trust or fatigue supersedes an earlier signal without attributing another person’s state',()=>{
  const s=turn(null,'one',[a('Nagyon bízom benned. Nagyon elfáradtam.'),p('Megremegek.')]);
  const calm=turn(s,'two',[a('Már nem bízom benned. Kipihentem magam.')]);
  assert.equal(calm.emotions.a,undefined);
  assert.ok(calm.emotions.p.trembling);
});

test('real Ghost profile save/get permits public scale guidance only for this actor in a relevant exchange',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("CREATE TABLE characters(id TEXT PRIMARY KEY, name TEXT); INSERT INTO characters VALUES ('a','Teszt Ábel'); CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);");
  const profiles=installGhostProfiles({
    one:(sql,...args)=>db.prepare(sql).get(...args),
    run:(sql,...args)=>db.prepare(sql).run(...args),
    transaction:fn=>fn()
  });
  const save=(value,visibility)=>{
    const old=profiles.get('a');
    return profiles.saveManual('a',{expected_version:old.version,template_version:old.template.version,
      values:{directness:{value,visibility,kind:'fact',interpretation:'NEM NYILVÁNOS',source:'teszt'}}});
  };
  const action=turn(null,'one',[p('*Megcsókollak.*')]);
  const voice=(s,id='a')=>personalityPrompt(s,{id,name:'Teszt Ábel',profile:profiles.get('a')});
  assert.throws(()=>save(9,'admin'));
  assert.throws(()=>save(11,'public'));
  save(9,'creator');
  assert.equal(voice(action),'');
  save(9,'public');
  assert.match(voice(action),/Ábel/);
  assert.doesNotMatch(voice(action),/NYILVÁNOS/);
  assert.equal(voice({...action,cast_ids:['p','b'],reactions:[{by:'p',to:'b',status:'pending',act:'csókol'}]},'b'),'');
  const ordinary=turn(null,'ordinary',[p('Szia!'),a('A könyvet és Palor korábbi segítségét említem.')]);
  assert.equal(voice(ordinary),'');
  assert.equal(motivesPrompt(ordinary,pair),'');
});

test('a recipient can report the move and his reaction in the same sentence',()=>{
  const s=turn(null,'one',[a('*Beleremegek, ahogy megcsókolsz.*')]);
  assert.deepEqual(s.reactions.map(r=>[r.by,r.to,r.status]),[['p','a','responded']]);
  assert.ok(s.emotions.a.trembling);
  const later=turn(null,'two',[a('*Átölellek.*'),p('*Az ölelésedtől elpirulok.*')]);
  assert.equal(later.reactions[0].status,'responded');
});

test('an intense cue fades in the acting instructions without exposing its raw source',()=>{
  const s=turn(null,'one',[a('Nagyon elfáradtam, mert a 12-es busszal jöttem.')]);
  const first=turn(s,'two',[p('Értem.')]);
  const second=turn(first,'three',[p('Itt vagyok.')]);
  assert.notEqual(motivesPrompt(first,pair),motivesPrompt(second,pair));
  assert.ok(motivesPrompt(second,pair).includes('fáradtság'));
  assert.doesNotMatch(motivesPrompt(s,pair),/busz|12-es/);
});

test('the display distinguishes an offer to perform a gesture from asking the partner to do it',()=>{
  const describe=text=>motivesView(turn(null,'one',[p(text)]),pair).motives[0];
  assert.notEqual(describe('Megcsókolhatlak?'),describe('Csókolj meg!'));
  assert.notEqual(describe('Diktálhatom a tempót?'),describe('Diktáld a tempót!'));
});
