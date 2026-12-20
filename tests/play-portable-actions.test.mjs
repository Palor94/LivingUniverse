import test from 'node:test';
import assert from 'node:assert/strict';
import {portableActivityPose as pose} from '../app/public/play-seating.js';

const sprite={id:'a',outfit:'room_pose',expression:'mozdulat-kartyalap'};
const man={id:'actor',room_poses:[sprite]};
const context={location:'room',minute:20};
const chat={location_id:'room',character:man,channel:'in_person',status:'open'};
const action={speaker:'character',speaker_id:man.id,text:'*Megkeveri a kártyát.*'};

test('public routines can describe tone or the next stop without cancelling the current task',()=>{
  const examples=[
    ['brigadebed','Főz az egész brigádra, és megkínál mindenkit, mielőtt ő maga leülne.',1],
    ['pocsolya','A botjával kiméri a pocsolya mélységét, majd inkább körbesétálja.',1],
    ['zarojelentes','Aláírja a zárójelentést. Csak akkor lapoz tovább, ha összeállt a kép.',.71],
    ['padvege','Egy pad végén foglal helyet, és csak akkor int, ha visszanéznek rá.',.71],
    ['kezjelzes','Kézjellel kéri a raklapot, és elrakja a szállítólevelet.',1],
    ['dokumentacio','Nappalos műszak a férfiosztályon.',1],
    ['sarfolt','A bakancsáról találgat.',1],
    ['rendeles','Rendelés és kórházi munka, oldott, de nem harsány beszéddel.',1],
    ['olvasopad','Újságot olvas, majd sétál a Városligetben.',.71],
    ['epitesradio','Az építkezésen irányít, rövid, határozott mondatokkal, a munkásokat név szerint ismeri.',1],
    ['vizsgakonyv','Energiaitallal tanul éjszakába nyúlóan.',.71],
    ['interju','A téren forgat utcai interjút.',1],
    ['barista','Reggeli kávét főz a kávézóban.',1]
  ];
  for(const [key,activity,scale] of examples){
    const actor={...man,activity,room_poses:[{...sprite,expression:'mozdulat-'+key}]};
    assert.equal(pose(actor,null,'dressed',context)?.pose_scale,scale,key);
    for(const text of ['Nem '+activity,activity+'?', 'Holnap '+activity])
      assert.equal(pose({...actor,activity:text},null,'dressed',context),null);
    for(const change of [{street_walk:{}},{posture:'sleep'}])
      assert.equal(pose({...actor,...change},null,'dressed',context),null);
    assert.equal(pose(actor,{...chat,lines:[{...action,text:'*Abbahagyja és odafordul.*'}]},'dressed',context),null);
  }
});

test('specific actions outrank generic prop matches regardless of scan order',()=>{
  for(const [generic,specific,activity] of [
    ['konyv','lapozas','A kilátóból végignézi a partot. Könyvet lapoz.'],
    ['termoszkave','termosztoltes','Kávét tölt a termoszából.'],
    ['ebeddoboz','eteleshordo','Ételhordóból ebédel.']
  ]){
    const rows=[generic,specific].map(id=>({...sprite,id,expression:'mozdulat-'+id}));
    for(const room_poses of [rows,[...rows].reverse()])
      assert.equal(pose({...man,activity,room_poses},null,'dressed',context)?.id,specific);
    assert.equal(pose({...man,activity,room_poses:rows.slice(0,1)},null,'dressed',context)?.id,generic);
  }
});

test('a change of outfit or a different actor cannot borrow the card pose',()=>{
  const person={...man,activity:'Kártyát kever.'};
  assert.equal(pose(person,null,'dressed',context).id,'a');
  for(const outfit of ['shirtless','swimwear','sleep','intimate','nude'])
    assert.equal(pose(person,null,outfit,context),null);
  for(const bad of [{character_id:'other'},{face_only:true},{missing:true},{rejected:true},{image_id:'other'}])
    assert.equal(pose({...person,room_poses:[{...sprite,...bad}]},null,'dressed',context),null);
});

test('only an actual action attributed to this speaker in this room counts',()=>{
  const pick=(lines,extra={})=>pose(man,{...chat,lines,...extra},'dressed',context);
  assert.equal(pick([action]).pose_scale,.71);
  for(const change of [{speaker:'palor'},{speaker_id:'other'},{pending:true},
    {text:'Kártyát keverek?'},{text:'*Nem keveri a kártyát.*'},{text:'*Leteszi a kártyát.*'}])
    assert.equal(pick([{...action,...change}]),null);
  assert.equal(pick([action,{...action,text:'*Feláll.*'}]),null);
  assert.equal(pick([action],{location_id:'elsewhere'}),null);
  assert.equal(pick([action],{channel:'phone'}),null);
  assert.equal(pick([action],{body:{acts:['contact']}}),null);
});

test('a short rest permits a venue detail without replacing a specific activity',()=>{
  const location='a8fcfb21-bea5-4e63-bd3f-dd4583b6dc2d';
  const person={...man,activity:'Pihenőt tart az erdőszélen.',room_poses:[{...sprite,expression:'mozdulat-kulacs'}]};
  assert.equal(pose(person,null,'shirtless',{location,minute:20}).id,'a');
  assert.equal(pose(person,null,'shirtless',{location,minute:35}),null);
  assert.equal(pose(person,null,'shirtless',context),null);
  assert.equal(pose({...person,activity:'A térképet nézi.'},null,'shirtless',{location,minute:20}),null);
});
