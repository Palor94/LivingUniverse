import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calibratedRoom,poseOcclusion,panoramaCamera,roomCamera,soloRoomCamera,roomFigures,roomPoseSprite,pairedRoomSprite,projectRoomPose,sceneNudeState,sceneSpriteOutfit,sceneOutfitSprite} from '../app/public/play-scene.js';

test('Norbi keeps the living-room mark across both states with only paired artwork in the catalogue',()=>{
  const photo={node:{location_id:'03b5be94-8a31-49ea-8db6-7ec5a25569d6'},image_id:'14cfcb37-181b-451e-9d11-306030fdc134',image_sha256:'0b4a4fe6fc8c6aeb9232b36a5606d7807d8e96a920a135472b91e0ff7632819e'};
  const room=calibratedRoom(photo),id='cfb8e8dc-80d0-4c39-a560-a0bed09255fe';
  const person={id,activity:'Éppen itt van.',room_poses:['flaccid','erect'].map(state=>({expression:'flort-norbiek-haza-nude-'+state}))};
  const talk={status:'open',channel:'in_person',character:person,clothing:{people:[{id,coverage:{whole_body:'bare'}}]},lines:[]};
  for(const [i,outfit] of ['intimate','nude'].entries()){
    const sprite=roomPoseSprite(person,talk,room,'bare',outfit);
    assert.equal(sprite.expression,person.room_poses[i].expression);
    assert.equal(sprite.placement,room.actorPoses[id]);
  }
  assert.equal(roomPoseSprite(person,null,room,null,'dressed'),null);
  assert.equal(roomPoseSprite({...person,room_poses:[]},talk,room,'bare','nude'),null);
  assert.equal(calibratedRoom({...photo,image_sha256:'changed'}),null);
});

test('an unscheduled pair uses only its own photographed mark and releases it after movement',()=>{
  const actor={id:'driver'},sprite={expression:'kamion-nude-erect'},placement={expression:'kamion',x:.3,y:.35,width:.1};
  const room={activityPoses:{driver:[placement]}},talk={character:actor,lines:[]};
  assert.equal(pairedRoomSprite(room,actor,sprite,talk).placement,placement);
  assert.equal(pairedRoomSprite(room,{id:'other'},sprite,talk),null);
  assert.equal(pairedRoomSprite({},actor,sprite,talk),null);
  talk.lines.push({speaker:'character',speaker_id:'driver',text:'*Elindulok a mosdóba.*'});
  assert.equal(pairedRoomSprite(room,actor,sprite,talk),null);
});

test('new activity and flirt pairs are selected per character and keep their pose across state changes',()=>{
  const person={id:'actor',activity:'A nappaliban pihen',room_poses:[
    {id:'f1',expression:'flort-nappali-nude-flaccid'}, {id:'e1',expression:'flort-nappali-nude-erect'},
    {id:'f2',expression:'napi-park-nude-flaccid'}, {id:'e2',expression:'napi-park-nude-erect'}]};
  const talk={scene_place_name:'Nappali'};
  assert.equal(sceneOutfitSprite(person,'intimate','alap',talk).id,'f1');
  assert.equal(sceneOutfitSprite(person,'nude','alap',talk).id,'e1');
  assert.equal(sceneOutfitSprite({...person,activity:'A parkban sétál'},'nude','alap',{scene_place_name:'Park'}).id,'e2');
  assert.equal(sceneOutfitSprite({...person,room_poses:[person.room_poses[0]]},'nude','alap',talk),null);
});

test('the new bedroom stage keeps Attila on the matching floor marks',()=>{
  const room=calibratedRoom({node:{location_id:'3d5d18d7-a722-41fd-99df-9550ad047c09'},image_id:'9da1eba5-56f0-499b-95c8-aa10b6d4f6e5',image_sha256:'f878f594f268e9d65b8fc562acdbdd53dd3e7780c5f905b7d2d69ec7d0cc2c57'});
  const id='c12f1678-d524-42b0-b165-f8634ae1d618',person={id,activity:'Az ágy szélén ül.',room_poses:['ulo-pihenes','ulo-pihenes-nude-flaccid','allo-kek-torolkozo','allo-kek-torolkozo-nude-flaccid'].map(expression=>({expression}))};
  const talk={status:'open',channel:'in_person',character:{id},clothing:{people:[{id,coverage:{whole_body:'bare'},items:[]}]},lines:[]};
  assert.equal(roomPoseSprite(person,talk,room,'bare','intimate').placement.y,.355);
  talk.lines.push({speaker:'character',text:'*Felállok.*'});
  assert.equal(roomPoseSprite(person,talk,room,'bare','intimate').placement.y,.168);
});

test('full-body nude poses follow clothing and actions in the current scene',()=>{
  const id='test-person';
  const person={id,sprites_nude:[{id:'full',expression:'alap'},{id:'hand',expression:'kezben'}],sprites_intimate:[{id:'crop',expression:'alap'}]};
  const talk={status:'open',channel:'in_person',character:{id},clothing:{people:[{id,coverage:{whole_body:'bare'}}]},
    lines:[{speaker:'character',beat:'sex',text:'*Megfogom a saját farkamat.*'}]};
  assert.equal(sceneSpriteOutfit(talk,id),'nude');
  assert.equal(sceneOutfitSprite(person,'nude','alap',talk).id,'full');
  talk.lines[0].text='*Lehunyom a szemem.*';
  assert.equal(sceneOutfitSprite(person,'nude','alap',talk).id,'full');
  assert.equal(sceneOutfitSprite({...person,sprites_nude:[]},'nude','alap',talk).id,'crop');
  talk.lines[0].beat='after';
  assert.equal(sceneSpriteOutfit(talk,id),'intimate');
  assert.equal(sceneSpriteOutfit(null,id),'dressed');
});

test('nude figures start flaccid and become erect only as the sex scene heats up',()=>{
  const id='test-person',person={id,coverage:{whole_body:'bare'},items:[]};
  const talk={status:'open',channel:'in_person',mode:'intimate',character:{id},clothing:{people:[person]},lines:[]};
  const line=(beat,text,created_at)=>({speaker:'character',speaker_id:id,beat,text,created_at});
  talk.lines=[line('undress','*Leveszem az utolsó ruhámat.*','1')];
  assert.equal(sceneNudeState(talk),'flaccid');
  assert.equal(sceneSpriteOutfit(talk,id),'intimate','first naked picture is the flaccid set');
  talk.lines.push(line('undress','Orálisan kényeztetlek.','2'));
  assert.equal(sceneNudeState(talk),'erect','an explicit oral cue heats the picture even if the broad beat lags');
  assert.equal(sceneSpriteOutfit(talk,id),'nude');
  talk.lines.push(line('sex','*Magamhoz húzlak.*','3'));
  assert.equal(sceneNudeState(talk),'erect','the sex beat keeps the erect set selected');
  talk.lines.push(line('after','*Melléd fekszem és kifújom magam.*','4'));
  assert.equal(sceneNudeState(talk),'flaccid');
  assert.equal(sceneSpriteOutfit(talk,id),'intimate','aftermath no longer leaves the erect pose stuck');
});

test('a saved active scene selects the fitted full-body variant despite a lagging kiss beat',()=>{
  const id='visitor',expression='fekvo-torolkozo';
  const person={id,activity:'A törölközőjén napozik.',room_poses:[expression,expression+'-nude-flaccid',expression+'-nude-erect'].map(expression=>({expression}))};
  const room={actorPoses:{[id]:{expression,kind:'towel'}}};
  const talk={status:'open',channel:'in_person',character:{id},scene_label:'keményen baszás kutyapózban',
    lines:[{speaker:'character',beat:'kiss',created_at:'2',text:'Rendben.'}],clothing:{people:[{id,items:[],coverage:{whole_body:'bare',lower_body:'bare'}}]}};
  const pose=()=>roomPoseSprite(person,talk,room,'bare',sceneSpriteOutfit(talk,id,{beachOutfit:'swimwear'}));
  assert.equal(pose().expression,expression+'-nude-erect');
  talk.lines[0].beat='after';
  assert.equal(pose().expression,expression+'-nude-flaccid');
  talk.lines[0].beat='kiss';
  talk.moved_at='3';
  assert.equal(pose().expression,expression+'-nude-flaccid');
});

test('group members change state independently and keep their last state',()=>{
  const ids=['a','b'],talk={status:'open',channel:'in_person',mode:'group',participants:ids.map(id=>({id})),
    clothing:{people:ids.map(id=>({id,coverage:{whole_body:'bare'},items:[]}))},
    lines:[{speaker:'character',speaker_id:'a',beat:'undress',text:'*A farkam megmerevedik.*'}]};
  assert.equal(sceneSpriteOutfit(talk,'a'),'nude');
  assert.equal(sceneSpriteOutfit(talk,'b'),'intimate');
  talk.lines.push({speaker:'character',speaker_id:'b',text:'*A farkam megmerevedik.*'});
  assert.equal(sceneSpriteOutfit(talk,'b'),'nude');
  talk.lines.push({speaker:'character',speaker_id:'a',text:'*Az izgalmam lelohad.*'});
  assert.equal(sceneSpriteOutfit(talk,'a'),'intimate');
  assert.equal(sceneSpriteOutfit(talk,'b'),'nude');
});

test('an ongoing encounter keeps the same full-body pose through conversation beats until an end or a move',()=>{
  const id='visitor',expression='fekvo-torolkozo';
  const person={id,activity:'A törölközőjén napozik.',room_poses:[expression,expression+'-nude-flaccid',expression+'-nude-erect'].map(expression=>({expression}))};
  const room={actorPoses:{[id]:{expression,kind:'towel'}}};
  const talk={status:'open',channel:'in_person',character:{id},lines:[],clothing:{people:[{id,coverage:{whole_body:'bare',lower_body:'bare'},items:[]}]}};
  const turn=(beat,label,extra={})=>{talk.scene_label=label;talk.lines.push({speaker:'character',text:'Igen.',beat,created_at:String(talk.lines.length+1),...extra});};
  const pose=()=>roomPoseSprite(person,talk,room,'bare',sceneSpriteOutfit(talk,id))?.expression;
  turn('sex',''); // legacy reply, saved before visual continuity was recorded
  for(const beat of ['talk','kiss','flirt','undress']){
    turn(beat,'Közelebb húzódik');
    assert.equal(pose(),expression+'-nude-erect');
  }
  person.activity='Feláll.';
  assert.equal(pose(),undefined,'the previous pose is cleared when he stands');
  turn('talk','',{sex_active:false});
  assert.equal(pose(),undefined,'standing resumes when the encounter ends');
  person.activity='A törölközőjén napozik.';
  turn('kiss','');
  assert.equal(pose(),expression+'-nude-flaccid');
  turn('flirt','Erőteljes kutyapóz a nádasban');
  assert.equal(pose(),expression+'-nude-erect');
  talk.moved_at=talk.lines.at(-1).created_at;
  turn('flirt','');
  assert.equal(pose(),expression+'-nude-flaccid');
});

test('Attila uses the matching resting pose only in his calibrated room',()=>{
  const id='c12f1678-d524-42b0-b165-f8634ae1d618';
  const room=calibratedRoom({node:{location_id:'3d5d18d7-a722-41fd-99df-9550ad047c09'},image_id:'4a00802f-1f85-4ef9-871d-8a3c19cd91a3'});
  const person={id,activity:'A szobájában alszik.',room_poses:[{expression:'fekvo-alvas'},{expression:'fekvo-ebren'}]};
  assert.equal(roomPoseSprite(person,null,room)?.expression,'fekvo-alvas');
  assert.equal(roomPoseSprite({...person,activity:'Az ágyban pihen.'},null,room)?.expression,'fekvo-ebren');
  assert.equal(roomPoseSprite({...person,activity:'Feláll.'},null,room),null);
  const talk={status:'open',channel:'in_person',character:{id},clothing:{people:[{id,items:[{slot:'top',state:'worn'}]}]},lines:[]};
  assert.equal(roomPoseSprite(person,talk,room),null);
});

const room={floor:[[.64,.86,.67],[.23,.85,.61],[.77,.78,.55],[.42,.92,.76],[.87,.93,.75]]};

test('reedbed visitors stay on separate photographed paths in the overview and branch cameras',()=>{
  const place={node:{location_id:'00512c0b-4bd1-4c73-a213-b02c275289ea'},image_id:'e3a8fc8d-367a-4ed8-b9ee-3b9d2d10e9bd',image_sha256:'533c2883b28261b6d2c0a4478a4ec0599a5ca26165d4cc16ce282babf6d3415c'};
  const paths=calibratedRoom(place),ids=Array.from({length:24},(_,i)=>'visitor-'+String(i).padStart(2,'0'));
  assert.equal(calibratedRoom({...place,image_sha256:'replacement'}),null);
  for(const [W,H] of [[1862,797],[390,392]]){
    const iw=1903,ih=826,s=Math.max(W/iw,H/ih),base={W,H,iw,ih,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2};
    for(const focus of [null,...Object.values(paths.views)]){
      const frame=panoramaCamera(base,focus),points=roomFigures(frame,paths,ids);
      assert.equal(new Set([...points.values()].map(p=>[p.x,p.y].join(','))).size,ids.length);
      for(const [i,[x,y,height]] of paths.floor.entries()){
        const actor=points.get(ids[i]);
        assert.ok(Math.abs((actor.x-frame.dx)/(iw*frame.s)-x)<1e-9);
        assert.ok(Math.abs((actor.y-frame.dy)/(ih*frame.s)-y)<1e-9);
        assert.ok(Math.abs(actor.height/(ih*frame.s)-height)<1e-9);
        if(!focus)assert.ok(actor.x-actor.maxWidth/2>=0&&actor.x+actor.maxWidth/2<=W&&actor.y<=H);
      }
    }
  }
});

function frame(W,H){
  const iw=1672,ih=941,s=Math.max(W/iw,H/ih);
  return {W,H,iw,ih,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2};
}

test('all camera views cover wide and narrow screens and map the floor with the background transform',()=>{
  for(const [W,H] of [[1366,640],[390,700]]){
    const base=frame(W,H);
    for(const point of [[.15,.53],[.87,.68],null]){
      const view=roomCamera(base,point);
      assert.ok(view.dx<=0&&view.dy<=0);
      assert.ok(view.dx+view.iw*view.s>=W&&view.dy+view.ih*view.s>=H);
      assert.ok(Math.abs(base.dx*view.zoom+view.offsetX-view.dx)<1e-8);
      assert.ok(Math.abs(base.dy*view.zoom+view.offsetY-view.dy)<1e-8);
    }
  }
});

test('casting order does not move the figures and a narrow layout keeps their buttons on screen',()=>{
  const base=frame(390,700),view=roomCamera(base,[.8,.6]);
  const cast=['person-1','person-2','person-3','person-4','person-5'];
  const positions=roomFigures(view,room,cast);
  assert.deepEqual(positions,roomFigures(view,room,cast.toReversed()));
  for(const p of positions.values()){
    assert.ok(p.x-p.maxWidth/2>0&&p.x+p.maxWidth/2<view.W);
    assert.ok(p.y-p.height>0&&p.y<view.H);
  }
  const expanded=roomFigures(view,room,[...cast,'person-6']);assert.equal(expanded.size,6);for(const id of cast)assert.deepEqual(expanded.get(id),positions.get(id));
});

test('a narrow window follows the remaining actor’s original floor mark when other actors leave',()=>{
  const scene={floor:[[.28,.92,.68],[.72,.86,.59]]};
  const base=frame(390,700);
  roomFigures(base,scene,['a','b']);
  const view=soloRoomCamera(base,scene,'b');
  const placed=roomFigures(view,scene,['b']).get('b');
  assert.ok(Math.abs(placed.x-base.W/2)<1);
  assert.ok(Math.abs(placed.x-(view.dx+.72*base.iw*view.s))<1);
});

test('unknown locations use the default visual novel stage',()=>{
  assert.equal(calibratedRoom({node:{location_id:'synthetic-room'},image_id:'synthetic-backdrop'}),null);
});

test('new room poses require the matching actor, location backdrop, activity and clothing',()=>{
  const id='1f3927c7-497f-45ae-8940-eb6bbf6785a7';
  const place={node:{location_id:'533080eb-49c3-44b2-baed-aacd0643d1cb'},image_id:'48e4215c-a49c-4b6f-8e9f-57db8bbc3962'};
  const room=calibratedRoom(place),person={id,activity:'Zuhanyzás után törölközik',room_poses:[{expression:'allo-torolkozo',id:'sprite'}]};
  assert.equal(roomPoseSprite(person,null,room,null)?.id,'sprite');
  assert.equal(roomPoseSprite({...person,activity:'Dolgozik'},null,room,null),null);
  assert.equal(roomPoseSprite({...person,id:'other'},null,room,null),null);
  const talk={status:'open',channel:'in_person',character:{id},lines:[],clothing:{people:[{id,items:[{slot:'top',state:'worn'}]}]}};
  assert.equal(roomPoseSprite(person,talk,room,null),null);
  assert.equal(calibratedRoom({...place,image_id:'different'}),null);
  talk.clothing.people[0].items=[];talk.lines=[{speaker:'character',text:'*Felöltözöm.*'}];
  assert.equal(roomPoseSprite(person,talk,room,null),null);
});

test('seated and urinal poses follow observed activities without posing other actors',()=>{
  const p={id:'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23',activity:'Leül a padra pihenni',room_poses:[{expression:'ulo-oltozo'}]};
  const room=calibratedRoom({node:{location_id:'9bd672e5-4b8c-4921-bc0b-98f04aacd975'},image_id:'6591dffd-b428-4a6c-a639-4caafe761703'});
  assert.equal(roomPoseSprite(p,null,room)?.expression,'ulo-oltozo');
  assert.equal(roomPoseSprite({...p,activity:'A szekrényben keresgél'},null,room),null);
  const talk={status:'open',channel:'in_person',character:p,lines:[{speaker:'character',text:'*Felállok.*'}]};
  assert.equal(roomPoseSprite(p,talk,room),null);
});

test('everyday room poses are specific to their activity and recorded clothing',()=>{
  const cases=[
    ['aec5194d-9d86-4425-a882-356a40cbab07','e0b2c6d7-d82a-497e-a1d7-e2440ebe37c6','1f3927c7-497f-45ae-8940-eb6bbf6785a7','allo-korhaz-admin','Kórlapokat olvas'],
    ['961b82fd-56d1-4e89-9c10-d99a9347dd89','e0f44a57-c469-454a-b1fe-c763fbbb90e6','c12f1678-d524-42b0-b165-f8634ae1d618','allo-konyha-kave','Kávézik'],
    ['beada51d-8903-4bb6-b5d6-4eae820daf31','5ff84238-cdb6-458f-aa7b-c2ae2b456bbd','9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23','ulo-kanape','Leül a kanapéra']
  ];
  for(const [location_id,image_id,id,expression,activity] of cases){
    const room=calibratedRoom({node:{location_id},image_id}),person={id,activity,room_poses:[{expression}]};
    assert.equal(roomPoseSprite(person,null,room)?.expression,expression);
    assert.equal(roomPoseSprite({...person,activity:'Kimegy'},null,room),null);
    assert.equal(roomPoseSprite(person,{status:'open',channel:'in_person',character:{id},lines:[]},room,'bare'),null);
  }
});

test('scheduled living room and factory activities choose the matching actor pose',()=>{
  const cases=[
    ['badb866d-7903-4904-ae32-30db3d51f8aa','2e3f0a30-112b-4978-b178-76c71df62ad4','1f3927c7-497f-45ae-8940-eb6bbf6785a7','ulo-nappali','Otthon a nappaliban ül.'],
    ['b114d68a-eed3-412c-9c80-ffd885fe4c59','8da49d55-e22e-40e0-bd29-3cc10ecc3afb','c12f1678-d524-42b0-b165-f8634ae1d618','allo-gyar','Targoncavezetői műszak a kerékgyárban.']
  ];
  for(const [location_id,image_id,id,expression,activity] of cases){
    const room=calibratedRoom({node:{location_id},image_id});
    const person={id,activity,room_poses:[{expression}]};
    assert.equal(roomPoseSprite(person,null,room)?.expression,expression);
    assert.equal(roomPoseSprite({...person,id:'different'},null,room),null);
  }
});

test('a furniture sprite follows the actor’s own movement and recorded outfit',()=>{
  const man={id:'marko',room_poses:['ruhas','felmeztelen','boxer'].map(x=>({expression:'ulo-'+x}))};
  const scene={channel:'in_person',status:'open',character:man,lines:[]};
  const sofa={pose:{character_id:man.id,kind:'ulo'}};
  const line=(speaker,text)=>({speaker,text});
  scene.lines=[line('palor','*Leülök a kanapéra.*'),line('character','Leülhetnék a kanapéra.'),line('character','*Palor leül a kanapéra.*')];
  assert.equal(roomPoseSprite(man,scene,sofa),null);
  scene.lines.push(line('character','*Leülök a kanapéra.*'));
  assert.equal(roomPoseSprite(man,scene,sofa).expression,'ulo-ruhas');
  assert.equal(roomPoseSprite(man,scene,sofa,'bare').expression,'ulo-felmeztelen');
  scene.clothing={people:[{id:man.id,items:[{slot:'bottom',state:'removed'},{slot:'under_bottom',state:'worn',name:'boxeralsó'}]}]};
  assert.equal(roomPoseSprite(man,scene,sofa,'bare').expression,'ulo-boxer');
  scene.lines.push(line('character','*Felállok.*'));
  assert.equal(roomPoseSprite(man,scene,sofa,'bare'),null);
});

test('narrow camera can reveal the sofa without zooming or detaching the pose',()=>{
  const sofa={x:.678,y:.438,width:.245},sprite={width:1122,height:1402};
  const camera=roomCamera(frame(390,750),[sofa.x+sofa.width/2,sofa.y],1);
  const box=projectRoomPose(camera,sofa,sprite);
  assert.equal(camera.zoom,1);
  assert.ok(box.x-box.width/2>=0&&box.x+box.width/2<=390);
});

test('doorway-calibrated figures scale with the photograph and use the recorded height',()=>{
  const room={photoScale:true,floor:[[.63,.87,.53]]};
  const size=(view,cm)=>roomFigures(view,room,['actor'],new Map([['actor',cm]])).get('actor').height;
  const narrow=roomCamera(frame(390,700),null);
  const wide=roomCamera(frame(1200,700),null);
  assert.ok(Math.abs(size(narrow,178)-size(wide,178))<1e-8,'equal backdrop scales yield equal heights');
  assert.ok(size(wide,190)>size(wide,175));
  assert.ok(size(roomCamera(frame(1650,700),null),178)>size(wide,178));
});

test('a fitted outfit keeps the centre and head height of the parked driver',()=>{
  const id='d3b56d6d-fbee-43ef-bb08-91a9659b61f5';
  const room=calibratedRoom({node:{location_id:'314c6b11-8d8d-42de-95b0-588b6fcfeb01'},image_id:'7582019e-591a-43e5-a853-c53cde61cd69'});
  const original={expression:'allo-kamion',width:500,height:1500};
  const person={id,activity:'A kamionja mellett pihen.',room_poses:[original],sprites_underwear:[{id:'briefs',expression:'alap',width:450,height:1500}],sprites_intimate:[{id:'torso',expression:'alap',width:450,height:630}]};
  const clothes={id,coverage:{upper_body:'bare'},items:[{slot:'under_bottom',state:'worn',name:'boxer'}]};
  const talk={status:'open',channel:'in_person',character:{id},clothing:{people:[clothes]},lines:[]};
  const dressed=roomPoseSprite(person,null,room),briefs=roomPoseSprite(person,talk,room,'bare');
  const shirtless={id:'shirtless',expression:'alap',width:440,height:1480};
  assert.equal(roomPoseSprite({...person,sprites_shirtless:[shirtless]},null,room,null,'shirtless').id,shirtless.id);
  assert.equal(roomPoseSprite(person,null,room,null,'dressed').expression,original.expression);
  assert.equal(briefs.id,'briefs');
  clothes.coverage.whole_body='bare';
  const torso=roomPoseSprite(person,talk,room,'bare');
  assert.equal(torso.id,'torso');
  const centre=s=>s.placement.x+s.placement.width/2,height=s=>s.placement.width*s.height/s.width;
  for(const outfit of [briefs,torso]){
    assert.equal(outfit.placement.y,dressed.placement.y);
    assert.ok(Math.abs(centre(outfit)-centre(dressed))<1e-8);
  }
  assert.ok(Math.abs(height(briefs)-height(dressed))<1e-8);
  assert.ok(Math.abs(height(torso)-height(dressed)*.42)<1e-8);
  assert.equal(roomPoseSprite({...person,activity:'Kimegy'},talk,room,'bare'),null);
});

test('a waist-up sprite can stand behind location scenery without replacing a full outfit',()=>{
  const portrait={id:'portrait',expression:'alap',torso_only:true,width:90,height:100};
  const person={id:'resident',sprites_shirtless:[portrait],sprites:[]};
  const placement={kind:'torso_cover',expression:'alap',x:.03,y:.55,width:.14};
  const room={actorPoses:{resident:placement}};
  assert.equal(roomPoseSprite(person,null,room,null,'shirtless')?.placement,placement);
  assert.equal(roomPoseSprite(person,null,room,null,'dressed')?.id,'portrait');
  assert.equal(roomPoseSprite({...person,sprites:[{id:'full'}]},null,room,null,'dressed'),null);
  assert.equal(roomPoseSprite(person,null,room,null,'swimwear'),null);
});

test('daily activity poses require the same room photo and visible activity, and yield to changed clothing and actions',()=>{
  const cid='c9cb2654-d084-405d-84fa-924f31321eff';
  const pose={expression:'napi-munka',outfit:'shirtless',markers:['sulyzos edzes'],x:.3,y:.2,width:.2};
  const actor={id:cid,activity:'Súlyzós edzés munka után.',room_poses:[{expression:pose.expression,id:'figure'}]};
  const photo={node:{location_id:'room'},image_id:'image',image_sha256:'hash',room_calibration:{image_id:'image',image_sha256:'hash',calibration:{floor:[[.5,.8,.5]]}},
    activity_poses:{image_id:'image',image_sha256:'hash',actors:{[cid]:[pose]}}};
  const room=calibratedRoom(photo);
  assert.equal(roomPoseSprite(actor,null,room,null,'dressed')?.id,'figure');
  assert.equal(roomPoseSprite({...actor,activity:'Hazament.'},null,room,null,'dressed'),null);
  assert.equal(roomPoseSprite(actor,null,calibratedRoom({...photo,activity_poses:{...photo.activity_poses,image_sha256:'old'}}),null,'dressed'),null);
  const talk={status:'open',channel:'in_person',character:{id:cid},clothing:{people:[{id:cid,items:[{slot:'top',state:'worn'}]}]}};
  assert.equal(roomPoseSprite(actor,talk,room,'covered','dressed'),null);
  const variants={...actor,room_poses:[...actor.room_poses,...['flaccid','erect'].map(state=>({id:state,expression:pose.expression+'-nude-'+state}))]};
  const bare={...talk,clothing:{people:[{id:cid,coverage:{whole_body:'bare'},items:[]}]}};
  for(const [outfit,state] of [['intimate','flaccid'],['nude','erect']]){
    const selected=roomPoseSprite(variants,bare,room,'bare',outfit);
    assert.equal(selected?.id,state);
    assert.equal(selected?.placement,pose);
    assert.notEqual(roomPoseSprite(variants,talk,room,'covered',outfit)?.id,state);
  }
  assert.equal(roomPoseSprite(actor,{...talk,clothing:null,lines:[{speaker:'character',text:'*Feláll és elindul.*'}]},room,null,'dressed'),null);
  assert.match(poseOcclusion({dx:0,dy:0,iw:200,ih:100,s:1},{x:50,y:20,width:40,height:50},[[.2,.4],[.3,.4],[.3,.6]]),/25.000% 40.000%/);
});
