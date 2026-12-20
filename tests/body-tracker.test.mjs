import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitBody,correctBody,bodyLines,bodyPrompt,bodyTrackInput,bodyView,withoutContinuityPoses,BODY_TRACK_RULE} from '../app/play/body-tracker.mjs';
import {palorSidePrompt} from '../app/play/suggestions.mjs';
import {describeTalkScene} from '../app/scene-description.mjs';

// Owner 2026-11-30: the partner was on top in missionary and inside Palor, yet the scene kept an old
// "felette térdelek" and the suggestions swapped the roles. Synthetic names and lines only.
const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const lines=['Palor: *Ábel az ágyra dönt, háton fekszek, a lábam közé térdel, és belém hatol*','Teszt Ábel: *fölötted térdelek, lassan mozgok benned*'];
const proposal={position:'misszionárius',
  people:[{name:'Palor',posture:'hanyatt fekszik',relative:'alul',where:'ágy',legs:'széttárva',hands:'',quote:'háton fekszek'},
    {name:'Ábel',posture:'térdel',relative:'felül',where:'ágy',legs:'',hands:'',quote:'fölötted térdelek'}],
  acts:[{by:'Ábel',act:'behatol',with:'pénisz',to:'Palor',target:'ánusz',quote:'belém hatol'}]};

test('a grounded update is kept: names, fixed postures, quotes from the lines',()=>{
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  assert.equal(s.position,'misszionárius');
  assert.deepEqual(bodyView(s).people.map(p=>p.id),['p','a']);
  assert.deepEqual(s.people.map(p=>[p.id,p.posture,p.relative]),[['p','hanyatt fekszik','alul'],['a','térdel','felül']]);
  assert.deepEqual(s.acts,[{by:'a',by_name:'Teszt Ábel',act:'behatol',with:'pénisz',to:'p',to_name:'Palor',target:'ánusz'}]);
  assert.deepEqual(bodyLines(s),['Póz: misszionárius','Palor: hanyatt fekszik (ágy), alul; láb: széttárva','Teszt Ábel: térdel (ágy), felül','Teszt Ábel → Palor: behatol (pénisz → ánusz)']);
  assert.match(bodyPrompt(s),/^TESTHELYZET MOST \(a jelenetkövető szerint; ha Palor mostani narrációja mást ír le, az az érvényes/);
});

test('ungrounded, unknown or invented entries are dropped and the old state stays',()=>{
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  // A quote that is not in the lines, a name not in the scene, a posture not in the list.
  const bad={people:[{name:'Palor',posture:'térdel',relative:'felül',quote:'felette térdelek'},{name:'Béla',posture:'áll',quote:'háton fekszek'},{name:'Ábel',posture:'lebeg',quote:'fölötted térdelek'}],
    acts:[{by:'Palor',act:'behatol',with:'pénisz',to:'Ábel',quote:'ez sehol nincs'}]};
  assert.equal(commitBody(s,bad,{cast,evidence:lines,at:'T2'}),s,'nothing grounded: the same state');
  assert.equal(commitBody(s,null,{cast,evidence:lines}),s);
  // An explicit empty acts list means they separated; ungrounded people entries still change nothing.
  const apart=commitBody(s,{acts:[]},{cast,evidence:lines,at:'T3'});
  assert.deepEqual(apart.acts,[]);assert.deepEqual(apart.people,s.people);
});

// Owner 2026-12-07: "ne ragadjanak be" – a doggy position stayed after the act changed and after the sex ended.
test('a changed act drops the old position name and the postures this update does not restate',()=>{
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  const more=[...lines,'Teszt Ábel: *a farkadat szopom*'];
  const next=commitBody(s,{people:[{name:'Ábel',posture:'térdel',quote:'a farkadat szopom'}],acts:[{by:'Ábel',act:'szop',to:'Palor',quote:'a farkadat szopom'}]},{cast,evidence:more,at:'T2'});
  assert.equal(next.position,'','the missionary name went with its act');
  assert.deepEqual(next.people.map(p=>p.id),['a'],"Palor's old posture is not carried into the new act");
  const same=commitBody(s,{people:[{name:'Palor',posture:'hanyatt fekszik',quote:'háton fekszek'}],acts:[{by:'Ábel',act:'behatol',to:'Palor',quote:'belém hatol'}]},{cast,evidence:lines,at:'T3'});
  assert.equal(same.position,'misszionárius','the same act keeps its name');assert.equal(same.people.length,2);
  const apart=commitBody(s,{acts:[]},{cast,evidence:lines,at:'T4'});assert.equal(apart.position,'');
});

// Owner 2026-12-07: the older man stood up and took Palor from behind, but nobody spelled out "he kneels
// behind me", so the tracker kept him sitting on the bench. The act itself implies where he is.
test('a penis act moves the penetrating man to the place the act implies, unless he was just stated',()=>{
  const seen=['Palor: *a padon ülsz, én négykézláb állok az asztalon*','Palor: *hátulról belém hatolsz*','Teszt Ábel: *hátulról mozgok benned*'];
  const act={by:'Ábel',act:'behatol',with:'pénisz',to:'Palor',quote:'hátulról belém hatolsz'};
  // The stale state: the act is already running, and his "ül" was stated back then, so it stood.
  const s=commitBody(null,{people:[{name:'Ábel',posture:'ül',where:'pad',quote:'a padon ülsz'},{name:'Palor',posture:'négykézláb',where:'asztal',quote:'négykézláb állok az asztalon'}],acts:[act]},{cast,evidence:seen,at:'T1'});
  assert.equal(s.people.find(p=>p.id==='a').posture,'ül');
  // The next turn only goes on with the act: the bench gives way.
  const next=commitBody(s,{acts:[{...act,quote:'hátulról mozgok benned'}]},{cast,evidence:seen,at:'T2'});
  const abel=next.people.find(p=>p.id==='a');
  assert.deepEqual([abel.posture,abel.relative,abel.where,abel.inferred],['térdel','mögötte','asztal',true]);
  assert.ok(bodyLines(next).includes('Teszt Ábel: térdel (asztal), mögötte (az aktusból következik)'));
  // Stated in this very update: kept even if odd. A compatible posture is never touched.
  const told=commitBody(s,{people:[{name:'Ábel',posture:'áll',quote:'hátulról mozgok benned'}],acts:[{by:'Ábel',act:'behatol',with:'pénisz',to:'Palor',quote:'hátulról belém hatolsz'}]},{cast,evidence:seen,at:'T3'});
  assert.equal(told.people.find(p=>p.id==='a').posture,'áll');assert.equal(told.people.find(p=>p.id==='a').inferred,undefined);
  const missionary=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  assert.equal(missionary.people.find(p=>p.id==='a').inferred,undefined,'kneeling over a man on his back fits');
});

test('pulling out ends the act in the narration; an after-sex turn clears the tracked act',async()=>{
  const {narratedBody,settleBody}=await import('../app/play/body-tracker.mjs');
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  const said=[{speaker:'p',text:'*Lehúzom magam Ábel farkáról* Köszi, ez jól esett'},{speaker:'a',text:'*lassan kihúzom magam belőled, és hanyatt dőlök az ágyon*'}];
  const told=narratedBody(said,cast);
  assert.deepEqual(told.acts,[]);assert.deepEqual(told.people.map(p=>[p.name,p.posture]),[['Teszt Ábel','hanyatt fekszik']]);
  const next=commitBody(s,told,{cast,evidence:said.map(l=>l.text),at:'T2'});
  assert.deepEqual(next.acts,[]);assert.equal(next.position,'');assert.equal(next.people.find(p=>p.id==='a').posture,'hanyatt fekszik');
  assert.equal(narratedBody([{speaker:'a',text:'Máris lehúzod magad rólam?'}],cast),null,'a question ends nothing');
  const settled=settleBody(s,'T3');
  assert.deepEqual([settled.position,settled.people,settled.acts,settled.owner],['',[],[],null]);
  assert.equal(settleBody(settled,'T4'),settled,'nothing left to clear');assert.equal(settleBody(null,'T4'),null);
});

test('the owner correction is the authority until the next grounded update, and may be quoted',()=>{
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  assert.throws(()=>correctBody(s,' x ','T2'),{status:400});
  const fixed=correctBody(s,'Ábel mögöttem áll, én előrehajolok az asztalra','T2');
  assert.match(bodyPrompt(fixed),/A JÁTÉKOS JAVÍTÁSA \(ez az érvényes; ami ennek ellentmond, elavult\): Ábel mögöttem áll/);
  assert.match(bodyTrackInput(fixed),/TESTHELYZET EDDIG:[^]*A JÁTÉKOS JAVÍTÁSA/);
  assert.equal(bodyView(fixed).owner,'Ábel mögöttem áll, én előrehajolok az asztalra');
  const next=commitBody(fixed,{position:'állva',people:[{name:'Palor',posture:'előrehajol',relative:'előtte',quote:'én előrehajolok'}],acts:[]},{cast,evidence:[...lines,fixed.owner.text],at:'T3'});
  assert.equal(next.owner,null,'a grounded update takes over from the correction');
  assert.equal(next.people.find(p=>p.id==='p').posture,'előrehajol');
});

test('the Palor-side call fills the body first in a hot scene only; the continuity poses step aside',()=>{
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  const hot=palorSidePrompt({partner:'Teszt Ábel',hot:true,transcript:lines,body:s});
  assert.ok(hot.system.includes(BODY_TRACK_RULE));assert.match(hot.system,/Csak JSON: \{"body":\{"position":"","people":\[\],"acts":\[\]\},"choices":/);
  assert.match(hot.user,/TESTHELYZET EDDIG:\nPóz: misszionárius\nPalor: hanyatt fekszik/);
  const cool=palorSidePrompt({partner:'Teszt Ábel',hot:false,transcript:lines,body:s});
  assert.doesNotMatch(cool.system+cool.user,/TESTHELYZET|"body"/);
  const plan={state:{phase:'building',continuity:{poses:[{id:'p',position:'felette térdelek'}],packs:[]}}};
  assert.deepEqual(withoutContinuityPoses(plan).state.continuity.poses,[]);assert.equal(plan.state.continuity.poses.length,1,'the saved plan is untouched');
});

test('the snapshot description gets the tracked position',async()=>{
  let sent;const ask=async(system,user)=>{sent={system,user:JSON.parse(user)};return {scene:'Synthetic.',refused:false};};
  await describeTalkScene({ask,palor:'Palor',name:'Teszt Ábel',place:'Szoba',talk:{lines:[{who:'Palor',text:'Szintetikus sor.'}],body:['Póz: misszionárius','Palor: hanyatt fekszik (ágy), alul']}});
  assert.deepEqual(sent.user.tracked_body_position_hu,['Póz: misszionárius','Palor: hanyatt fekszik (ágy), alul']);
  assert.match(sent.system,/"tracked_body_position_hu" is given, it is the checked current position/);
  await describeTalkScene({ask,palor:'Palor',name:'Teszt Ábel',place:'Szoba',talk:{lines:[{who:'Palor',text:'Szintetikus sor.'}]}});
  assert.equal(sent.user.tracked_body_position_hu,undefined);
});

test('in play: the side call tracks the body, the next reply reads it, the owner corrects it',async t=>{
  const {promises:fs}=await import('node:fs');const os=(await import('node:os')).default,path=(await import('node:path')).default;
  const {createApp}=await import('../app/server.mjs');const {createMockProvider}=await import('../app/world-ai.mjs');
  const savedKey=process.env.OPENAI_API_KEY;delete process.env.OPENAI_API_KEY;
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-body-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];
  const provider=createMockProvider(req=>{requests.push(req);
    if(req.system.includes('Palor következő lépéseit javaslod'))return {body:{position:'misszionárius',
      people:[{name:'Palor',posture:'hanyatt fekszik',relative:'alul',where:'ágy',legs:'széttárva',quote:'Hanyatt fekszem'},{name:'Aladár',posture:'térdel',relative:'felül',quote:'Fölötted térdelek'}],
      acts:[{by:'Teszt Aladár',act:'behatol',with:'pénisz',to:'Palor',target:'ánusz',quote:'lassan beléd hatolok'}]},
      choices:[{slot:'lépés',text:'*megemelem a csípőm*'},{slot:'szó',text:'Mélyebben.'},{slot:'csavar',text:'*a hátadba markolok*'}]};
    if(req.system.includes('foglalsz össze'))return {title:'T',summary:'S'};
    if(req.user.includes('Lehúzom magam'))return {reply:'*Lassan kihúzom magam belőled, és hanyatt dőlök az ágyon.*',beat:'after',intimacy_arc:null,choices:['Jó.']};
    return {reply:'*Fölötted térdelek, és lassan beléd hatolok.*',beat:'sex',intimacy_arc:null,choices:['Jó.']};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T19:00:00')});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});if(savedKey!==undefined)process.env.OPENAI_API_KEY=savedKey;});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
  const palor=await mk('Palor'),a=await mk('Teszt Aladár');
  app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{weekly_routine:{value:'Esténként otthon.',interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'}},history:[],proposals:[]}));
  const home=(await call('/api/locations',{name:'Aladár háza',kind:'tag'})).data;
  await call('/api/world-engine/places',{character_id:a.id,location_id:home.id,role:'home'});
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r',approved_head:'r',revisions:[{id:'r',state:{nodes:[{id:'n-home',name:'Aladár háza',parent_id:null,kind:'place',source_id:home.id,placed:true,archived:false,order:0}]}}]}));
  await call('/api/play/travel',{node_id:'n-home'});
  await call('/api/world-engine/levels',{source_id:a.id,target_id:palor.id,level:4});
  assert.equal((await call('/api/play/settings',{palor_suggestions:'separate'})).status,200);
  const first=await call('/api/play/talk',{character_id:a.id,intimate:true,text:'*Hanyatt fekszem, széttárom a lábam.*'});let v=first.data;assert.equal(first.status,200,JSON.stringify(v));
  assert.equal(v.mode,'intimate');
  assert.match(v.picture_description,/Aladár háza/);
  assert.match(v.picture_description,/misszionárius/);
  assert.equal(app.db.prepare('SELECT description FROM play_line_picture WHERE line_id=?').get(v.lines.at(-1).id).description,v.picture_description);
  assert.equal(v.body?.position,'misszionárius','the tracked state is in the talk view');
  assert.deepEqual(v.body.acts,['Teszt Aladár → Palor: behatol (pénisz → ánusz)']);
  assert.deepEqual(v.choices,['*megemelem a csípőm*','Mélyebben.','*a hátadba markolok*']);
  v=(await call('/api/play/talk',{conversation_id:v.id,text:'Igen, így!'})).data;
  const reply=requests.filter(r=>!r.system.includes('Palor következő lépéseit javaslod')&&r.user.includes('Palor: Igen, így!')).at(-1);
  assert.match(reply.user,/TESTHELYZET MOST[^]*Palor: hanyatt fekszik \(ágy\), alul[^]*Teszt Aladár → Palor: behatol/);
  // The owner's correction: stored, shown, and the authority in the next side call.
  assert.equal((await call(`/api/play/conversations/${v.id}/body`,{text:'x'})).status,400);
  const fixed=(await call(`/api/play/conversations/${v.id}/body`,{text:'Aladár mögöttem áll, én előrehajolok'})).data;
  assert.match(fixed.picture_description,/mögöttem áll/);assert.doesNotMatch(fixed.picture_description,/misszionárius/);
  assert.equal(fixed.body.owner,'Aladár mögöttem áll, én előrehajolok');
  assert.equal((await call(`/api/play/conversations/${v.id}`)).data.body.owner,'Aladár mögöttem áll, én előrehajolok');
  await call('/api/play/talk',{conversation_id:v.id,text:'Gyerünk.'});
  assert.match(requests.filter(r=>r.system.includes('Palor következő lépéseit javaslod')).at(-1).user,/A JÁTÉKOS JAVÍTÁSA \(ez az érvényes; ami ennek ellentmond, elavult\): Aladár mögöttem áll/);
  // Owner 2026-12-07: after the sex the old act does not stay; the narrated new posture does.
  await call('/api/play/talk',{conversation_id:v.id,text:'*Lehúzom magam rólad.* Köszi.'});
  const after=(await call(`/api/play/conversations/${v.id}`)).data.body;
  assert.deepEqual([after.position,after.acts,after.owner],['',[],'']);
  assert.deepEqual(after.people.map(p=>[p.name,p.posture]),[['Teszt Aladár','hanyatt fekszik']]);
});

test('an explicit snapshot prompt puts the act, anatomy and natural occlusion before the long notes',async()=>{
  const {scenePrompt,explicitAnatomy}=await import('../app/figure-prompts.mjs');
  const s=commitBody(null,proposal,{cast,evidence:lines,at:'T1'});
  const talk={beat:'sex',lines:[{who:'Palor',text:'Szintetikus sor.'}],description:'Synthetic description.',body_state:{acts:s.acts}};
  const p=scenePrompt({palor:'Palor',name:'Teszt Ábel',place:'Szoba',path:'Ház/Szoba',stage:'intimate',folder:'x',appearance:'Long synthetic notes.',palorAppearance:'Palor notes.',talk}).prompt;
  assert.match(p,/Anatomy: preserve each person's own anatomy[^]*No doubling, merging or swapping/);
  assert.match(p,/Act: Teszt Ábel penetrates Palor's anus[^]*hidden inside Palor/);
  assert.match(p,/Camera: Respect the viewpoint, framing and natural occlusion/);
  assert.doesNotMatch(p,/in total|stays separate and visible|clearly visible and unobstructed|side view at hip/);
  assert.doesNotMatch(p,/candid camera at eye level/);
  const order=['Identity:','Moment: exactly','Scene: Synthetic description.','Anatomy:','Camera:','Approved appearance notes for Teszt Ábel'].map(x=>p.indexOf(x));
  assert.deepEqual([...order].sort((a,b)=>a-b),order,'act first, the long notes after');assert.ok(order.every(i=>i>=0));
  // Without a tracked act: the anatomy rule and a general camera line still go in.
  for(const prompt of [explicitAnatomy(null),explicitAnatomy(null,3),explicitAnatomy({acts:[{act:'szop',by:'a',by_name:'Teszt Ábel',to:'p',to_name:'Palor'}]})]){
    assert.match(prompt,/may be partially or fully hidden[^]*Camera: [^]*natural occlusion/);
    assert.doesNotMatch(prompt,/in total|clearly visible|side profile view/);
  }
  // 2026-12-06: a stale sitting posture for the penetrating man drew a hand instead of the penis.
  const doggy=explicitAnatomy({people:[{id:'a',posture:'ül'},{id:'p',posture:'négykézláb'}],acts:[{act:'behatol',with:'pénisz',target:'végbél',by:'a',by_name:'Teszt Ábel',to:'p',to_name:'Palor'}]});
  assert.match(doggy,/penetrates Palor's anus with his erect penis[^]*Position: Palor is on all fours; Teszt Ábel kneels directly behind him \(upright or leaning over his back\)[^]*Teszt Ábel's groin is pressed against Palor's buttocks[^]*overrides any other posture[^]*no hand or finger is at or in Palor's anus/);
  assert.doesNotMatch(explicitAnatomy({acts:[{act:'behatol',with:'ujj',by:'a',by_name:'Teszt Ábel',to:'p',to_name:'Palor'}]}),/Position:/,'fingering keeps its hand');
  // Afterwards: only the anatomy rule; an everyday picture keeps its eye-level camera and order.
  const after=scenePrompt({palor:'Palor',name:'Teszt Ábel',place:'Szoba',path:'Ház/Szoba',stage:'intimate',folder:'x',talk:{...talk,beat:'after'}}).prompt;
  assert.match(after,/Anatomy: preserve each person/);assert.doesNotMatch(after,/Camera:|Act:/);
  const everyday=scenePrompt({palor:'Palor',name:'Teszt Ábel',place:'Szoba',path:'Ház/Szoba',stage:'none',folder:'x',talk:{beat:'talk',lines:[{who:'Palor',text:'Szia.'}]}}).prompt;
  assert.match(everyday,/candid camera at eye level/);assert.doesNotMatch(everyday,/Anatomy:/);
});
