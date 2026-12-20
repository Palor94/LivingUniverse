import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanRoomCalibration} from '../app/room-calibration.mjs';
import {kindOf} from '../app/place-network.mjs';
import {calibratedRoom,roomPoseSprite,needsSeatedPortrait,poseOcclusion} from '../app/public/play-scene.js';
import {isCabin,cabinPoseCandidate,cabinPose,reactionPortrait,portraitLayout,arrangePortraits} from '../app/public/play-seating.js';
import {outfitExpressions,visiblePosture,poseReaction,scheduledFrame} from '../app/public/play-seating.js';
test('scheduled seating follows the photographed bench and step across desktop resizes',()=>{
  const photo={image:'88a1afed-a832-4625-a738-dc3cfeb55ca8',expression:'mozdulat-szaunapad',iw:1672,ih:941};
  for(const [W,H,bottom] of [[1400,800,72],[990,470,205],[1190,650,80],[1680,890,245]]){
    const f=scheduledFrame({...photo,W,H,bottom});
    assert.ok(f.actorY>=0&&f.actorY+f.height<=H-bottom+3);
    assert.ok(Math.abs((f.actorY+.67*f.height-f.dy)/(f.s*f.ih)-.358)<.001);
    assert.ok(Math.abs((f.actorY+.99*f.height-f.dy)/(f.s*f.ih)-.484)<.009);
    assert.ok(f.dx<=0&&f.dy<=0&&f.dx+f.iw*f.s>=W-1&&f.dy+f.ih*f.s>=H-1);
  }
  assert.equal(scheduledFrame({...photo,image:'other',W:1400,H:800}),null);
});
import {visibleOutfit,sceneOutfitSprite} from '../app/public/play-scene.js';
import {entryPose} from '../app/public/gardony-staging.js';

const actor='10000000-0000-4000-8000-000000000001';
const man={id:actor,room_poses:[{id:'s',expression:'ulo-utas',width:200,height:240}]};
const seat={expression:'ulo-utas',kind:'passenger_seat',x:.52,y:.35,width:.33};
const mark={floor:[[.5,.9,.42]],actorPoses:{[actor]:seat}};

test('a quote, reported plan or invitation does not move the seated speaker, the next real action does',()=>{
  const person={...man,activity:'A kanapén üldögél.',room_poses:[{id:'seat',expression:'ulo-kanape'}]};
  const room={actorPoses:{[actor]:{...seat,kind:'sofa',expression:'ulo-kanape'}}};
  const talk={channel:'in_person',status:'open',character:person,lines:[]};
  for(const text of ['„Felállok.”','Azt mondom, hogy felállok.','Úgy tervezem, felállok.','Felálljak?','Felállnék.', 'Azt idézem: „felállok”.']){
    talk.lines.push({speaker:'character',text:'*'+text+'*'});
    assert.equal(roomPoseSprite(person,talk,room,null,'dressed')?.id,'seat',text);
  }
  talk.lines.push({speaker:'character',text:'„*Felállok.*”'});
  assert.equal(roomPoseSprite(person,talk,room,null,'dressed')?.id,'seat');
  talk.lines.push({speaker:'character',text:'*Felállok.*'});
  assert.equal(roomPoseSprite(person,talk,room,null,'dressed'),null);
});

test('public activity cuts choose the exact prop, outfit and camera and preserve them across a saved opening',()=>{
  const room={location_id:'park',backdrop:'image',fingerprint:'hash',camera:'wide'};
  const base={...seat,kind:'scheduled',markers:['ül'],expression:'ulo-hokedli',outfit:'shirtless'};
  const p={...man,activity:'Leül a hokedlire.',room_poses:[{id:'seat',expression:'ulo-hokedli'},{id:'bench',expression:'ulo-pad'}]};
  const here=(additional={},person=p,talk=null)=>roomPoseSprite(person,talk,{...room,activityPoses:{
    [actor]:[{...base,expression:'ulo-pad'},{...base,markers:['hokedli'],...additional}]}},null,'shirtless');
  assert.equal(here()?.id,'seat');
  for(const change of [{camera:'other'},{outfit:'dressed'},{contact:false},{image_id:'changed'},{character_id:'other'},{support:'bench'}]){
    assert.equal(here(change),null,JSON.stringify(change));
  }
  for(const change of [{character_id:'other'},{missing:true},{rejected:true},{use_allowed:false},{face_only:true},{stale:true},{camera:'other'}]){
    assert.equal(here({},{...p,room_poses:[{...p.room_poses[0],...change}]}),null,JSON.stringify(change));
  }
  const talk={channel:'in_person',status:'open',mode:'group',participants:[p],location_id:'park',lines:[],
    entry_pose:{location_id:'park',image_id:'image',image_sha256:'hash',people:[{id:actor,state:'seated',support:'stool',expression:'ulo-hokedli',outfit:'shirtless'}]}};
  assert.equal(here({},{...p,activity:''},talk)?.id,'seat');
  talk.lines.push({speaker:'character',speaker_id:actor,text:'*Felállok.*'});
  assert.equal(here({},p,talk),null);
  assert.equal(here({},{...p,activity:'Kiteszi a hokedlit.'}),null);
  assert.equal(here({}, {...p,activity:'Kiteszi a hokedlit.'},{...talk,lines:[{speaker:'character',speaker_id:actor,text:'*Leülök a hokedlire.*'}]})?.id,'seat');
});

test('a matching mood can be shown separately without changing a seated body or wardrobe',()=>{
  const p={id:actor,sprites:[{id:'street',expression:'mosoly'}],sprites_shirtless:[{id:'base',expression:'alap'},
    {id:'smile',expression:'mosoly'},{id:'focus',expression:'figyel'},{id:'flirt',expression:'flörtöl'}]};
  const pose={id:'body',expression:'ulo-hokedli'};
  assert.equal(poseReaction(p,pose,'mosoly','shirtless')?.id,'smile');
  assert.equal(poseReaction(p,pose,'figyel','shirtless')?.id,'focus');
  assert.equal(poseReaction(p,pose,'flortol','shirtless')?.id,'flirt');
  assert.equal(poseReaction(p,{...pose,mood:'mosoly'},'mosoly','shirtless'),null);
  assert.equal(poseReaction(p,pose,'alap','shirtless'),null);
  assert.equal(poseReaction(p,pose,'mosoly','swimwear'),null);
  assert.deepEqual(outfitExpressions(p,'shirtless'),['alap','mosoly','figyel','flortol']);
  assert.equal(sceneOutfitSprite(p,'shirtless','flortol').id,'flirt');
});

test('all seven activity slots keep their own calibrated cut through a greeting, group and reload',()=>{
  const slots=[
    ['ulo-hokedli','A hokedlin ül a parkoló szélén.','hokedlin ül','shirtless','seated'],
    ['seta-bekotout','A bekötőutat járja.','bekötőutat járja','shirtless','standing'],
    ['piheno-erdoszel','Pihenőt tart az erdőszélen.','pihenőt tart az erdőszélen','shirtless','rest'],
    ['ulo-kavezo','Leül egy italra.','leül egy italra','dressed','seated'],
    ['ulo-kavezo','Leül egy kávéra.','leül egy kávéra','dressed','seated'],
    ['seta-park','A parkban sétál.','sétál','dressed','standing'],
    ['seta-park','Sétál egyet.','sétál','dressed','standing']
  ];
  for(const [index,[expression,activity,marker,outfit,state]] of slots.entries()){
    const id='actor-'+index;
    const person={id,activity,room_poses:[{id:'cut-'+index,character_id:id,expression}]};
    const mark={expression,outfit,kind:'scheduled',markers:[marker],x:.5,y:.3,width:.2};
    const room={location_id:'site',backdrop:'image',fingerprint:'hash',activityPoses:{[id]:[mark]}};
    const chosen=roomPoseSprite(person,null,room,null,outfit);
    assert.equal(chosen?.id,'cut-'+index);
    const entry_pose=entryPose({location_id:'site',image_id:'image',image_sha256:'hash',people:[{...person,visible_cut:{expression:chosen.expression,outfit,state}}]});
    const talk={channel:'in_person',status:'open',character:{id},location_id:'site',entry_pose,lines:[]};
    person.activity='';
    const current=t=>roomPoseSprite(person,t,room,null,outfit);
    assert.deepEqual(current(talk),chosen);
    Object.assign(talk,{mode:'group',participants:[{id},{id:'other'}],lines:[{speaker:'character',speaker_id:'other',text:'*Felállok.*'}]});
    assert.deepEqual(current(structuredClone(talk)),chosen);
    assert.equal(roomPoseSprite(person,talk,{...room,fingerprint:'changed'},null,outfit),null);
    talk.lines.push({speaker:'character',speaker_id:id,text:'*Elindulok.*'});
    assert.equal(current(talk),null);
  }
});

test('interiors do not include the truck stop, garage or car park',()=>{
  for(const [name,expected] of [['Próba autója',true],['Kamionparkoló',false],['M7 Kamion-pihenő',false],
    ['Garázs',false],['Utastér',true],['Autóparkoló',false],['Vezetőfülke',true]]){
    const node={name,kind:'place'};
    assert.equal(isCabin({node:{...node,place_kind:kindOf(node)}}),expected,name);
  }
  assert.equal(isCabin({node:{name:'Próba',place_kind:'vehicle'}}),true);
  for(const [short_name,kind] of [['Útszéli étkezde','room'],['Sofőrpihenő','room'],['Kamionfülke','room']]){
    assert.equal(kindOf({name:'M7 Kamion-pihenő - '+short_name,short_name}),kind);
  }
  assert.equal(isCabin({node:{short_name:'Kamionfülke',place_kind:'room'}}),true);
});

test('a seat requires matching character, picture, seat, pose, outfit and stored sprite',()=>{
  const place={node:{location_id:'test'},image_id:'car',image_sha256:'picture',
    room_calibration:{image_id:'car',image_sha256:'picture',calibration:cleanRoomCalibration(mark)}};
  const get=(p=man,room=calibratedRoom(place),outfit='dressed')=>cabinPose(p,room,[p],outfit);
  const a=get();
  assert.equal(a.id,'s');assert.equal(a.placement.frameFit,true);
  for(const change of [{image_id:'other'},{image_sha256:'replaced'},{image_busy:true}]){
    assert.equal(get(man,calibratedRoom({...place,...change})),null);
  }
  assert.equal(get({...man,id:'another'}),null);
  assert.equal(get({...man,room_poses:[{...man.room_poses[0],missing:true}]}),null);
  assert.equal(get(man,{floor:mark.floor}),null);
  assert.equal(get(man,{...mark,actorPoses:{[actor]:{...seat,kind:'bench'}}}),null);
  assert.equal(get(man,mark,'shirtless'),null);
  for(const expression of ['allo','allo-utas','fekvo-utas','ulo-allo','driver-standing','seated_lying']){
    assert.equal(cabinPoseCandidate({expression}),false);
  }
  const expression='ulo-utas-nude-flaccid',p={...man,room_poses:[{...man.room_poses[0],expression}]};
  const room={...mark,actorPoses:{[actor]:{...seat,expression}}};
  assert.equal(get(p,room,'intimate').id,'s');
  assert.equal(get(p,room,'nude'),null);
  assert.equal(get(p,room,'dressed'),null);
});

test('competing marks never stack two characters on one seat in either order',()=>{
  const other={...man,id:'other'};
  const room={...mark,actorPoses:{...mark.actorPoses,other:{...seat}}};
  for(const list of [[man,other],[other,man]]){
    for(const p of list)assert.equal(cabinPose(p,room,list),null);
  }
  assert.equal(cabinPose(man,room,[man]).id,'s');
  room.actorPoses.other.kind='driver_seat';
  assert.equal(cabinPose(man,room,[man,other]).id,'s');
});

test('a known driver cannot sit in a passenger pose, and a man who steps out leaves his seat',()=>{
  assert.equal(cabinPose(man,{...mark,actorPoses:{[actor]:{...seat,kind:'driver_seat'}}},[man]),null);
  const talk={status:'open',channel:'in_person',character:man,lines:[]};
  const pose=()=>cabinPose(man,mark,[man],'dressed',talk);
  talk.lines.push({speaker:'character',text:'*Talán kiszállok.*'});assert.equal(pose().id,'s');
  talk.lines.push({speaker:'character',text:'*Kiszállok az autóból.*'});assert.equal(pose(),null);
  talk.lines.push({speaker:'character',text:'*Leülök az utasülésre.*'});assert.equal(pose().id,'s');
  assert.equal(cabinPose({...man,room_poses:[{...man.room_poses[0],width:0}]},mark,[man]),null);
});

test('an action changes the support under one man, without reusing a chair, a standing or a broken cutout',()=>{
  const talk={status:'open',channel:'in_person',character:man,lines:[]};
  const say=text=>talk.lines.push({speaker:'character',text:'*'+text+'*'});
  const seated='ulo-pihenes',lying='fekvo-pihenes';
  const at=(kind,expression=seated,extra={})=>{
    const person={...man,pose:{character_id:actor,expression},room_poses:[{expression,width:250,height:360,...extra}]};
    return roomPoseSprite(person,talk,{actorPoses:{[actor]:{...seat,kind,expression}}});
  };
  say('Leülök az asztalhoz.');
  assert.equal(at('table_seat')?.expression,seated);
  assert.equal(at('sofa'),null);
  assert.equal(at('table_seat','standing-man'),null);
  assert.equal(at('table_seat',seated,{missing:true}),null);
  assert.equal(needsSeatedPortrait(man,talk,null),true);
  say('Átülök a padra.');assert.equal(at('table_seat'),null);
  assert.equal(at('sauna_bench')?.expression,seated);
  say('Elnyúlok a napágyon.');assert.equal(at('sauna_bench'),null);
  assert.equal(at('bedrest',lying),null);assert.equal(at('sunbed',lying)?.expression,lying);
  say('Felállok.');assert.equal(at('sunbed',lying),null);
  assert.equal(needsSeatedPortrait(man,talk,null),false);
});

test('a flipped cutout keeps the foreground mask fixed to the photographed furniture',()=>{
  const mask=flip=>poseOcclusion({dx:0,dy:0,iw:200,ih:100,s:1},{x:50,y:20,width:40,height:50},[[.2,.4],[.3,.4],[.3,.6]],flip);
  assert.match(mask(false),/0% 0%,25.000% 40.000%/);
  assert.match(mask(true),/0% 0%,75.000% 40.000%/);
});

test('portraits use the right wardrobe and expression without landscape or unavailable cutouts',()=>{
  const p={sprites:[{id:'a',expression:'alap'},{id:'s',expression:'smile'},{id:'x',expression:'sleep',width:400,height:120},
      {id:'m',expression:'missing',missing:true}],sprites_shirtless:[{id:'b',expression:'alap'}]};
  assert.equal(reactionPortrait(p,'smile').id,'s');
  assert.equal(reactionPortrait(p,'sleep','dressed').id,'a');
  assert.equal(reactionPortrait(p,'missing','dressed').id,'a');
  assert.equal(reactionPortrait(p,'alap','shirtless').id,'b');
  assert.equal(reactionPortrait({sprites_shirtless:p.sprites_shirtless},'alap'),null);
});

test('one visible wardrobe controls expressions and portraits without displacing an occupied sofa',()=>{
  const person={id:'a',sprites:[{id:'d',expression:'alap'},{id:'sad',expression:'szomoru'}],
    sprites_shirtless:[{id:'s',expression:'alap'},{id:'f',expression:'flortol'},{id:'missing',expression:'mosoly',missing:true}],
    sprites_swimwear:[{id:'m',expression:'mosoly'},{expression:'boxer'}]};
  const talk={channel:'in_person',status:'open',character:person,clothing:{people:[{id:'a',coverage:{upper_body:'bare'}}]}};
  const outfit=visibleOutfit(person,{},talk);
  assert.equal(outfit,'shirtless');
  assert.deepEqual(outfitExpressions(person,outfit),['alap','flortol']);
  assert.equal(sceneOutfitSprite(person,outfit,'szomoru').id,'s');
  assert.equal(reactionPortrait(person,'flortol',outfit).id,'f');
  assert.equal(reactionPortrait(person,'mosoly','swimwear').id,'m');
  assert.deepEqual(outfitExpressions(person,'swimwear'),['mosoly']);
  const room={location_id:'home',backdrop:'photo',fingerprint:'hash',actorPoses:{a:{kind:'sofa',expression:'ulo-kanape'}}};
  Object.assign(talk,{location_id:'home',mood:'szomoru',clothing:{people:[]},entry_pose:{location_id:'home',image_id:'photo',image_sha256:'hash',people:[{id:'a',state:'seated',support:'sofa'}]}});
  person.room_poses=[{expression:'ulo-kanape',id:'sit'}];
  assert.equal(roomPoseSprite(person,talk,room,null,'dressed')?.id,'sit');
  assert.equal(visiblePosture(person,talk,{...room,fingerprint:'changed'}),null);
  talk.body={people:[{id:'other',posture:'áll'},{id:'a',posture:'ül',where:'a kanapén'}]};
  assert.equal(visiblePosture(person,talk,room).evidence,'body');
});

test('separate portraits stay in frame, leave room for dialogue and never overlap',()=>{
  for(const [w,h,n] of [[1144,560,1],[864,240,2],[520,400,5],[380,190,5],[680,68,4],[300,185,10],[280,65,11],[320,450,17]]){
    const boxes=portraitLayout(w,h,n);
    assert.equal(boxes.length,n);
    for(const [i,b] of boxes.entries()){
      assert.ok(b.right>=0&&b.top>=0&&b.width+b.right<=w&&b.top+b.height<=h);
      for(const a of boxes.slice(0,i)){
        assert.ok(a.right+a.width<=b.right||b.right+b.width<=a.right||a.top+a.height<=b.top||b.top+b.height<=a.top);
      }
    }
  }
  const style={setProperty(k,v){this[k]=parseFloat(v);}};
  const card={style,inert:true},stage={getBoundingClientRect:()=>({top:95,width:900})};
  const vn={getBoundingClientRect:()=>({top:90,height:650,bottom:740}),querySelector:()=>({getBoundingClientRect:()=>({top:340,height:400})})};
  arrangePortraits(stage,vn,[card]);assert.equal(card.inert,false);
  assert.ok(95+style['--reaction-top']+style['--reaction-height']<340);
});
