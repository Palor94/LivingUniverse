import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateActions} from '../app/play/scene-actions.mjs';
import {updateMotion,pruneMotion,motionActions,motionConflict,motionPrompt,motionView,motionPicture} from '../app/play/scene-motion.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const group=[...cast,{id:'g',name:'Teszt Bence'}];
function turn(previous,text,more={}){
  const opts={cast,playerId:'p',turnId:'t1',lines:[{id:'p',text}],...more},actions=[];
  const state=updateActions(previous,{...opts,onAction:a=>actions.push(a)});
  return {...state,...updateMotion(previous,{...opts,state,actions})};
}
const guard=(text,state,extra={})=>motionConflict(text,state,{cast,playerId:'p',...extra});
const stage=(state,act='simogat')=>state.motion.find(a=>a.act===act)?.stage;

test('only observed changes advance a directional motion, including a stop, return and actual ending',()=>{
  const first=turn(null,'*Simogatom a hátad.*');
  assert.equal(stage(first),'begin');
  assert.deepEqual(first.motion.map(m=>[m.by,m.to,m.target]),[['p','a','hát']]);
  const chat=turn(first,'Jó így veled.',{turnId:'t2'});
  assert.deepEqual(chat.motion,first.motion);
  const ongoing=turn(chat,'*Tovább simogatom a hátad.*',{turnId:'t3'});
  assert.equal(stage(ongoing),'continue');
  const stronger=turn(ongoing,'*Erősebben simogatom a hátad.*',{turnId:'t4'});
  assert.equal(stage(stronger),'intensify');
  const slower=turn(stronger,'*Lassítok.*',{turnId:'t5'});
  assert.equal(stage(slower),'slow');
  const wait=turn(slower,'*Megállok egy pillanatra.*',{turnId:'t6'});
  assert.equal(stage(wait),'interrupted');
  const back=turn(wait,'*Folytatom a simogatást.*',{turnId:'t7'});
  assert.equal(stage(back),'resumed');
  const done=turn(back,'*Abbahagyom a simogatást.*',{turnId:'t8'});
  assert.equal(stage(done),'finished');
  assert.equal(stage(turn(done,'*Simogatom a hátad.*',{turnId:'t9'})),'begin');
  assert.equal(stage(first),'begin');
});

test('a change can be described and ended in one exchange or paused by the scene',()=>{
  const one=turn(null,'*Megcsókollak, majd eltávolodom tőled.*');
  assert.equal(stage(one,'csókol'),'finished');
  assert.equal(one.actions.length,0);
  const first=turn(null,'*Megcsókollak.*');
  const stop=turn(first,'Most pihenjünk.',{paused:true,turnId:'t2'});
  assert.equal(stage(stop,'csókol'),'interrupted');
  assert.equal(stage(turn(stop,'*Megcsókollak.*',{turnId:'t3'}),'csókol'),'resumed');
  assert.equal(motionPicture(stop,cast),'');
});

test('unperformed proposals, questions, memories and someone else’s pace do not advance the action',()=>{
  const first=turn(null,'*Simogatom a hátad.*');
  for(const text of ['Lassítok?', 'Majd gyorsítok.', 'Ha megállok, jobban esik?', 'Nem lassítok.',
    'Szeretném, ha gyorsítanál.', 'Tegnap abbahagytam.', '„Lassítok.”','Talán folytatom.',
    'Holnap erősebben simogatom a hátad.','Képzeld el, hogy gyorsítok.']){
    assert.deepEqual(turn(first,text,{turnId:'t2'}).motion,first.motion,text);
  }
  assert.deepEqual(turn(first,'',{turnId:'t2',lines:[{id:'a',text:'*Lassítok.*'}]}).motion,first.motion);
  const corrected=turn(first,'',{corrected:true,turnId:'correction',body:{owner:{text:'A bal kezem szabad.'}}});
  assert.deepEqual(corrected.motion,first.motion);
});

test('directions stay separate with parallel actions and a generic pace change cannot select one arbitrarily',()=>{
  const first=turn(null,'*Megcsókollak és simogatom a vállad.*');
  const generic=turn(first,'*Gyorsítok.*',{turnId:'t2'});
  assert.deepEqual(generic.motion,first.motion);
  const change=turn(first,'*Felgyorsítom a simogatást.*',{turnId:'t3'});
  assert.equal(stage(change),'intensify');
  assert.equal(stage(change,'csókol'),'begin');
  const other=turn(first,'',{lines:[{id:'a',text:'*Simogatom a nyakad.*'}],turnId:'t4'});
  assert.deepEqual(other.motion.filter(m=>m.act==='simogat').map(m=>m.by).sort(),['a','p']);
});

test('a grounded tracked act keeps its direction even when the recipient narrates it',()=>{
  const state=turn(null,'',{lines:[{id:'a',text:'*Már bennem vagy.*'}]});
  assert.deepEqual(state.motion.map(m=>[m.by,m.to,m.act,m.stage]),[['p','a','behatol','begin']]);
  const ended=turn(state,'*Kihúzom magam belőled.*',{turnId:'t2'});
  assert.equal(stage(ended,'behatol'),'finished');
  assert.doesNotMatch(motionPicture(ended,cast),/behatol|befejez/);
});

test('left and right hands, supports and gaze persist independently, then release on the correct side',()=>{
  const first=turn(null,'*A bal kezemmel a korlátba kapaszkodom, a jobb kezemmel simogatom a vállad. A szemedbe nézek.*');
  const p=first.spatial.p;
  assert.equal(p.left,'támasz');
  assert.equal(p.support,'korlát');
  assert.equal(p.right,'simogat');
  assert.equal(p.right_id,'a');
  assert.equal(p.right_target,'váll');
  assert.equal(p.gaze_id,'a');
  assert.equal(p.gaze,'szemébe néz');
  assert.deepEqual(turn(first,'Jó így veled.').spatial,first.spatial);
  const free=turn(first,'*Bal kézzel elengedem a korlátot. Félrenézek.*',{turnId:'t2'});
  assert.equal(free.spatial.p.left,'szabad');
  assert.equal(free.spatial.p.support,undefined);
  assert.equal(free.spatial.p.right,'simogat');
  assert.equal(motionActions(free).at(0)?.act,'simogat');
  assert.equal(motionActions(free)[0].turnId,'t1');
  assert.equal(free.spatial.p.gaze,'félrenéz');
  assert.equal(free.spatial.p.gaze_id,undefined);
  assert.equal(first.spatial.p.left,'támasz');
});

test('hand ownership can come from the tracker, then new local evidence overrides its carried snapshot',()=>{
  const body={people:[{id:'p',posture:'ül',hands:'bal kézzel a falnak támaszkodik, jobb keze szabad',
    facing:'háttal Ábelnek',distance:'több méterre',relative:'mögötte'}]};
  const first=turn(null,'Itt vagyok.',{body});
  const p=first.spatial.p;
  assert.deepEqual([p.left,p.right,p.support,p.orientation,p.reach,p.posture,p.relative],
    ['támasz','szabad','fal','háttal','nem éri el','ül','mögötte']);
  const next=turn(first,'*Felállok, elengedem a falat, majd odalépek hozzád és feléd fordulok.*',{body,previousBody:body,turnId:'t2'});
  const now=next.spatial.p;
  assert.deepEqual([now.posture,now.left,now.orientation,now.reach,now.distance],['áll','szabad','szemben','eléri','közel']);
  assert.notEqual(now.relative,'mögötte');
  assert.equal(turn(next,'Igen.',{body,previousBody:body}).spatial.p.left,'szabad');
});

test('an explicit manual correction can name either participant but does not impersonate a new turn',()=>{
  const first=turn(null,'*Mindkét kezemmel a korlátba kapaszkodom.*');
  const body={owner:{text:'Palor bal keze szabad. Ábel jobb kezével az asztalra támaszkodik. Ábel ül.'}};
  const edited=turn(first,'',{corrected:true,body,turnId:'edit'});
  assert.equal(edited.spatial.p.left,'szabad');
  assert.equal(edited.spatial.p.right,'támasz');
  assert.equal(edited.spatial.a.right,'támasz');
  assert.equal(edited.spatial.a.support,'asztal');
  assert.equal(edited.spatial.a.posture,'ül');
  assert.deepEqual(edited.motion,first.motion);
});

test('only an unambiguous participant may be the target in a group and departed references are discarded',()=>{
  const first=turn(null,'*Rád nézek. Közelebb lépek hozzád.*',{cast:group});
  assert.equal(first.spatial.p?.gaze_id,undefined);
  assert.equal(first.spatial.p?.to,undefined);
  const active=turn(null,'*Bencére nézek. Odalépek Bencéhez. A jobb kezemmel simogatom Bence nyakát.*',{cast:group});
  assert.equal(active.spatial.p.gaze_id,'g');
  assert.equal(active.spatial.p.to,'g');
  assert.equal(active.spatial.p.right_id,'g');
  assert.equal(active.motion[0].to,'g');
  const pruned=pruneMotion(active,cast);
  assert.equal(pruned.motion.length,0);
  assert.equal(pruned.spatial.p?.gaze_id,undefined);
  assert.equal(pruned.spatial.p?.right_id,undefined);
  assert.equal(pruned.spatial.p?.distance,undefined);
  assert.doesNotMatch(motionPrompt(active,cast),/Bence/);
  assert.doesNotMatch(motionPicture(active,cast),/Bence/);
});

test('proposed changes never populate an observed hand, orientation, support or gaze',()=>{
  for(const text of ['A bal kezemmel a falnak támaszkodom?', 'Talán rádfordulok.', 'Majd közelebb lépek.',
    'Ha a szemedbe nézek, mit látsz?', '„Mindkét kezem foglalt.”', 'Nem nézek rád.', 'Fordulj felém!',
    'Kérlek, fogd meg a bal kezem.', 'Csukd be a szemed.']){
    assert.deepEqual(turn(null,text).spatial,{},text);
  }
});

test('visible output includes supplemental detail but no stage, duplicate posture, old request, raw quotation or timeline ID',()=>{
  const body={people:[{id:'p',posture:'ül',hands:'bal kézzel a falnak támaszkodik'}]};
  const state=turn(null,'*A szemedbe nézek. Jobb kézzel simogatom a vállad.*',{body,turnId:'private-id'});
  state.requests=[{text:'titkos'}];
  const picture=motionPicture(state,cast);
  assert.match(picture,/Palor.*Ábel/);
  assert.doesNotMatch(picture,/titkos|private-id|elkezdődik|szemedbe nézek|támasz|ül|JELENET/);
  const view=motionView(state,cast);
  assert.equal(view.motion[0].stage,'begin');
  assert.equal(view.motion[0].label,'elkezdődik');
  assert.match(view.spatial.find(p=>p.id==='p').text,/bal kéz.*fal/);
  assert.doesNotMatch(JSON.stringify(view),/private-id|quote|titkos/);
  assert.match(motionPrompt(state,cast),/Palor.*Ábel.*simogat.*elkezdődik/);
  assert.equal(motionPrompt(null,cast),'');
  assert.equal(motionPicture(null,cast),'');
});

test('only an earlier release of the necessary hand makes a new use possible',()=>{
  const state=turn(null,'*A bal kezemmel a falnak támaszkodom, jobb kezem szabad.*');
  assert.ok(guard('*Bal kézzel megsimogatom az arcodat.*',state));
  assert.ok(guard('*Mindkét kezemmel megfogom a vállad.*',state));
  assert.ok(guard('*Bal kézzel megfogom a vállad, majd elengedem a falat.*',state));
  assert.equal(guard('*Jobb kézzel megsimogatom az arcodat.*',state),null);
  assert.equal(guard('*Elengedem a falat, és bal kézzel megsimogatom az arcodat.*',state),null);
  assert.equal(guard('*Megcsókollak.*',state),null);
  const contact=turn(null,'*A bal kezemmel simogatom a vállad.*');
  assert.equal(guard('*Bal kézzel tovább simogatom a vállad.*',contact),null);
  assert.ok(guard('*Bal kézzel megmarkolom a csípőd.*',contact));
  const both=turn(null,'*Mindkét kezemmel a korlátba kapaszkodom.*');
  assert.ok(guard('*Megérintem az arcodat.*',both));
  assert.equal(guard('*A jobb kezemmel elengedem a korlátot és megsimogatom a nyakad.*',both),null);
});

test('reach, posture and orientation conflicts require an explicit preceding transition',()=>{
  const far=turn(null,'*Két méterre állok tőled.*');
  assert.ok(guard('*Megcsókollak.*',far));
  assert.ok(guard('*Megérintem az arcodat, majd odalépek hozzád.*',far));
  assert.equal(guard('*Odalépek hozzád és megcsókollak.*',far),null);
  assert.equal(guard('Nézhetlek még egy kicsit?',far),null);
  const back=turn(null,'*Háttal ülök neked.*');
  assert.ok(guard('*Állva átölellek.*',back));
  assert.ok(guard('*A szemedbe nézek.*',back));
  assert.equal(guard('*Felállok és állva átölellek.*',back),null);
  assert.equal(guard('*Feléd fordulok, és a szemedbe nézek.*',back),null);
  const shut=turn(null,'*Lehunyom a szemem.*');
  assert.ok(guard('*Rád nézek.*',shut));
  assert.equal(guard('*Kinyitom a szemem, és rád nézek.*',shut),null);
  assert.equal(guard('Mondd, mit látsz?',shut),null);
});

test('a guest out of reach does not prevent an interaction with another person',()=>{
  const far=turn(null,'*Két méterre állok Bencétől.*',{cast:group});
  assert.ok(guard('*Megcsókolom Bencét.*',far,{cast:group}));
  assert.equal(guard('*Megcsókolom Ábelt.*',far,{cast:group}),null);
  assert.equal(guard('*Odalépek Bencéhez, majd megcsókolom Bencét.*',far,{cast:group}),null);
  assert.ok(guard('*Odalépek Ábelhez, majd megcsókolom Bencét.*',far,{cast:group}));
});

test('an explicit approach by one participant supersedes only that pair’s mutual distance',()=>{
  const first=turn(null,'*Hátralépek.*');
  const next=turn(first,'',{turnId:'t2',lines:[{id:'a',text:'*Odalépek hozzád.*'}]});
  assert.equal(guard('*Megcsókollak.*',next),null);
  assert.doesNotMatch(motionPrompt(next,cast),/nem éri el|távol/);
  assert.equal(first.spatial.p.reach,'nem éri el');
});

test('the active tracker, hand and phase agree after an interruption, explicit resumption or ending',()=>{
  const first=turn(null,'*A jobb kezemmel simogatom a vállad.*');
  const stopped=turn(first,'*Megállok egy pillanatra.*',{turnId:'t2'});
  const paused={...stopped,actions:motionActions(stopped)};
  assert.deepEqual(paused.actions,[]);
  assert.equal(paused.spatial.p?.right_id,undefined);
  const resumed=turn(paused,'*Folytatom a simogatást.*',{turnId:'t3'});
  const back={...resumed,actions:motionActions(resumed)};
  assert.equal(back.actions.length,1);
  assert.equal(back.actions[0].target,'váll');
  assert.equal(back.actions[0].turnId,'t3');
  const later=turn(back,'Jó így.',{turnId:'t4'});
  assert.deepEqual(motionActions(later),back.actions);
  const finished=turn(back,'*Befejezem a simogatást.*',{turnId:'t5'});
  assert.deepEqual(motionActions(finished),[]);
});

test('existing body contacts seed a stage without duplicate events or pretending a correction was a new turn',()=>{
  const act={by:'p',to:'a',act:'simogat',with:'kéz',target:'hát',turnId:'old'};
  const prior={actions:[act],history:[]};
  const legacy=turn(prior,'',{turnId:'manual',corrected:true});
  assert.equal(stage(legacy),'continue');
  assert.equal(legacy.motion[0].turnId,'old');
  assert.deepEqual(motionActions(legacy),[act]);
  const slower=turn(legacy,'*Lassítok.*',{turnId:'preview'});
  assert.equal(stage(slower),'slow');
  assert.equal(stage(legacy),'continue');
  const corrected=turn(slower,'',{corrected:true,turnId:'t3'});
  assert.equal(corrected.motion[0].turnId,'preview');
  assert.deepEqual(updateMotion(null,{cast,lines:[]}),{motion:[],spatial:{}});
});

test('fresh local changes do not leave foreground actions or support from an earlier leading turn',()=>{
  const first=turn(null,'*Bal kézzel simogatom a hátad. A szemedbe nézek.*');
  const ended=turn(first,'*Eltávolodom tőled.*',{turnId:'t2'});
  assert.equal(ended.spatial.p.left_id,undefined);
  assert.equal(ended.spatial.p.reach,'nem éri el');
  const stopped=turn(ended,'*Megállok.*',{turnId:'t3'});
  assert.equal(stage(stopped),'finished');
  assert.doesNotMatch(motionPicture(stopped,cast),/simogat/);
});

test('emotional closeness and unrelated tasks do not change reach or action progression',()=>{
  const first=turn(null,'*Simogatom a hátad.*');
  for(const text of ['Közel vagyok a csúcshoz.', 'Közel állsz hozzám.', 'Befejezem a mondatot.', 'Folytatom a történetet.']){
    const later=turn(first,text,{turnId:'t2'});
    assert.deepEqual(later.motion,first.motion,text);
    assert.deepEqual(later.spatial,first.spatial,text);
  }
  assert.equal(stage(turn(first,'*Folytatom a mozgást.*',{turnId:'t3'})),'continue');
});

test('a second-person hand statement is attributed to the other man only when unambiguous',()=>{
  const text='*A bal kezeddel a korlátba kapaszkodsz.*';
  const first=turn(null,text);
  assert.equal(first.spatial.a.left,'támasz');
  assert.equal(first.spatial.p?.left,undefined);
  assert.deepEqual(turn(null,text,{cast:group}).spatial,{});
});

test('two supports can be released independently, including in visible captions',()=>{
  const first=turn(null,'*Bal kézzel a falnak támaszkodom, jobb kézzel a korlátba kapaszkodom.*');
  assert.match(motionPicture(first,cast),/bal kéz.*fal.*jobb kéz.*korlát/);
  const next=turn(first,'*Elengedem a korlátot.*',{turnId:'t2'});
  assert.equal(next.spatial.p.left,'támasz');
  assert.equal(next.spatial.p.right,'szabad');
  assert.match(motionPicture(next,cast),/bal kéz.*fal/);
  assert.doesNotMatch(motionPicture(next,cast),/korlát/);
});
