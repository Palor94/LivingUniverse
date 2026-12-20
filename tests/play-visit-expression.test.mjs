import test from 'node:test';
import assert from 'node:assert/strict';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';
import {visitExpression,visitGesture} from '../app/public/play-visit-expression.js';
import {poseReaction} from '../app/public/play-seating.js';
import {sceneOutfitSprite} from '../app/public/play-scene.js';
import {syncAtmosphere,visitingActors} from '../app/public/play-atmosphere.js';
import {JIWAN,KORNEL} from '../app/public/play-dorm.js';

const byKey=key=>featuredIds.find(id=>featuredKey(id)===key);
const place={node:{location_id:'home'},image_id:'img',image_sha256:'hash'};
const initiative=(actor_id,kind='intimacy')=>({actor_id,kind,text:'Egy kérdés.',actions:[{action:'talk'}]});
const person=(id,wardrobe='dressed')=>{
  const row=outfit=>['alap','mosoly','nevet','meglepett','ideges',id===JIWAN?'flörtöl':'flortol']
    .map(expression=>({id:outfit+'-'+expression,character_id:id,outfit,expression,width:480,height:950}));
  return {id,sprites:row(wardrobe),sprites_shirtless:row('shirtless')};
};
const visit=(p,options)=>visitExpression(p,{place,clock:{day:'2026-12-01',slot_index:1},outfit:'dressed',...options});
const offer=(p,options)=>visit(p,{place:{...place,initiative:initiative(p.id)},...options});

test('visible offers use each actor’s current row and distinguish the offer from a group invitation',()=>{
  assert.equal(featuredIds.length,16);
  for(const id of featuredIds.filter(id=>id!==KORNEL)){
    const p=person(id);
    for(const outfit of ['dressed','shirtless']){
      const sprite=sceneOutfitSprite(p,outfit,offer(p,{outfit}));
      assert.equal(sprite.character_id,id);
      assert.equal(sprite.outfit,outfit);
      assert.equal(sprite.expression,id===JIWAN?'flörtöl':'flortol');
      assert.equal(visit(p,{outfit,place:{...place,initiative:initiative(id,'company')}}),'mosoly');
      assert.equal(visit(p,{outfit,place:{...place,initiative:initiative('other')}}),undefined);
      assert.equal(visit(p,{outfit,place:{...place,initiative:{...initiative(id),actions:[]}}}),undefined);
    }
  }
  assert.equal(offer(person('other')),undefined);
});

test('the only extra take in the dorm wardrobe stays bound to the right upright resident',()=>{
  const p=person(KORNEL);
  p.sprites=p.sprites.slice(0,1);
  const glasses={id:'glasses',character_id:p.id,outfit:'room_pose',expression:'szemuveg-igazitas'};
  p.room_poses=[glasses];
  const take=(props={},dorm=true)=>visitGesture({...p,...props},p.sprites[0].id,{dorm});
  assert.equal(offer(p),undefined);
  assert.equal(take(),glasses);
  assert.equal(take({},false),null);
  assert.equal(take({posture:'sleep'}),null);
  assert.equal(take({room_poses:[{...glasses,character_id:JIWAN}]}),null);
  assert.equal(take({room_poses:[{...glasses,rejected:true}]}),null);
});

test('a later choice changes the reaction and redraws in the same slot are stable',()=>{
  const p=person(byKey('norbi'));
  const branch=variant=>({...p,personal_decision:{stage:3,story:{phase:2,variant}}});
  assert.equal(visit(branch('play')),'nevet');
  assert.equal(visit(branch('together')),'mosoly');
  assert.equal(visit(branch('own')),visit(branch('own')));
  assert.notEqual(visit(branch('own')),visit(branch('own'),{clock:{day:'2026-12-02',slot_index:1}}));
  assert.equal(visit({...p,room_return:{cue:'Elmosolyodik, és feléd int.'}}),'mosoly');
  assert.equal(visit({...branch('play'),mood:'bad'}),'ideges');
  const first=visitGesture(p,'dressed-alap');
  assert.equal(first.expression,'nevet');
  assert.equal(visitGesture(p,'dressed-alap',{previous:first.id}).expression,'mosoly');
});

test('only a same-place attributed action can provide a missing dialogue expression',()=>{
  const p={...person(JIWAN),routine_pose:{state:'seated'}};
  const line={speaker:'character',speaker_id:p.id,text:'*Elnevetem magam.*',created_at:'b'};
  const talk={status:'open',channel:'in_person',mode:'group',participants:[p],location_id:'home',lines:[line]};
  assert.equal(visit(p,{talk}),'nevet');
  assert.equal(visit(p,{talk,mood:'ideges'}),'ideges');
  const pose={id:'seat',character_id:p.id,placement:{kind:'chair',outfit:'dressed'}};
  assert.equal(poseReaction(p,pose,visit(p,{talk}),'dressed').id,'dressed-nevet');
  assert.equal(poseReaction(p,pose,visit(p,{talk}),'shirtless'),null);
  for(const change of [{channel:'phone'},{location_id:'away'},{status:'closed'},{moved_at:'c'},{participants:[]}]){
    assert.equal(visit(p,{talk:{...talk,...change}}),undefined);
  }
  for(const change of [{speaker:'palor'},{speaker_id:'other'},{speaker_id:null},{pending:true},
    {text:'*Talán elmosolyodok.*'},{text:'*Nem nevetek.*'},{text:'„*Elmosolyodom.*”'},{text:'Kacsintok?'}]){
    assert.equal(visit(p,{talk:{...talk,lines:[{...line,...change}]}}),undefined);
  }
  assert.equal(visit(p,{talk:{...talk,lines:[line,{...line,text:'Rendben.'}]}}),undefined);
});

test('stale, unavailable, cropped or bound art cannot replace posture, equipment or uniform',()=>{
  const p=person(byKey('gabor'),'police');
  assert.equal(sceneOutfitSprite(p,'dressed',offer(p)).outfit,'police');
  assert.equal(visitGesture(p,'police-alap').outfit,'police');
  for(const alteration of [{character_id:JIWAN},{outfit:'dressed'},{missing:true},{rejected:true},{use_allowed:false},
    {face_only:true},{scope:'face'},{stale:true},{image_id:'elsewhere'},{torso_only:true},{width:0},{width:1400}]){
    const invalid={...p,sprites:p.sprites.map(s=>s.expression==='alap'?s:{...s,...alteration})};
    assert.equal(offer(invalid),undefined);
    assert.equal(visitGesture(invalid,'police-alap'),null);
  }
  for(const state of [{posture:'sleep'},{routine_outdoor:true},{routine_prop:'box'},{routine_pose:{}},{street_walk:{}}]){
    assert.equal(offer({...p,...state}),undefined);
    assert.equal(visitGesture({...p,...state},'police-alap'),null);
  }
  for(const opts of [{skip:true},{outfit:'sleep'},{outfit:'swimwear'},{outfit:'intimate'},{outfit:'nude'}]){
    assert.equal(offer(p,opts),undefined);
  }
  assert.equal(visitGesture({...p,activity:'Az asztalnál ül.'},'police-alap'),null);
  assert.equal(visitGesture(p,'other-take'),null);
});

test('visitors can react on matching stages without inheriting dorm lights or camera',()=>{
  const a=person(byKey('abel')),people=[a,person(byKey('zoli'))];
  const here={...place,initiative:initiative(a.id)};
  const room={backdrop:'img',fingerprint:'hash',location_id:'home'};
  assert.deepEqual(visitingActors(here,room,people),[a.id]);
  for(const extra of [{backdrop:'other'},{fingerprint:'changed'},{location_id:'other'},{panorama:true},{gardony:true}]){
    assert.deepEqual(visitingActors(here,{...room,...extra},people),[]);
  }
  let signal;
  const vn={dataset:{}};
  const stage={closest:()=>vn,ownerDocument:{defaultView:{matchMedia:()=>({matches:false})}},
    addEventListener(type,fn,opts){if(type==='pointerover')signal=opts.signal;}};
  const input={place:here,room,people};
  try{
    syncAtmosphere(stage,input);
    assert.deepEqual(vn.dataset,{});
    assert.equal(signal.aborted,false);
    syncAtmosphere(stage,{...input,talking:true});
    assert.equal(signal.aborted,true);
    syncAtmosphere(stage,input);
    assert.equal(signal.aborted,false);
    syncAtmosphere(stage,{...input,place:{...here,image_busy:true}});
    assert.equal(signal.aborted,true);
  }finally{syncAtmosphere(stage,{place:null});}
});
