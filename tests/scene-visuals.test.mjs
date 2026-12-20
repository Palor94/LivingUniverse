import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actionHtml} from '../app/public/play-dialog.js';
import {palorReceiving,pickChoices} from '../app/play/suggestions.mjs';
import {closeupFrame,bedActPlacement,bedScenePose,projectRoomPose,roomPoseCamera} from '../app/public/play-scene.js';

// Owner audit 2026-12-01 (sex-scene visuals). Synthetic lines only.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('narrated actions become action text, escaped, with no stray asterisks',()=>{
  assert.equal(actionHtml('*közel hajolok* Szia <b>',esc),'<em class="vn-act">közel hajolok</em> Szia &lt;b&gt;');
  assert.equal(actionHtml('Gyere *még',esc),'Gyere <em class="vn-act">még</em>');
  assert.equal(actionHtml('csak *egy* és *kettő*',esc),'csak <em class="vn-act">egy</em> és <em class="vn-act">kettő</em>');
  assert.equal(actionHtml('nincs csillag',esc),'nincs csillag');
});

test('suggestions never have Palor penetrating while the lines show him receiving',()=>{
  const lines=[{speaker:'palor',text:'Hatolj belém, kérlek.'},{speaker:'character',text:'*lassan nyomom magam beléd*'}];
  assert.equal(palorReceiving(lines),true);
  assert.equal(palorReceiving([{speaker:'palor',text:'*lassan beléd nyomom magam*'},{speaker:'character',text:'Igen, mélyebben bennem!'}]),false);
  const picked=pickChoices(['*mélyebbre hatolok* Kurva jó','Ne beszélj, csak szoríts.','*felemelem a csípőm, hogy mélyebben legyél bennem*'],{receiving:true});
  assert.deepEqual(picked,['*felemelem a csípőm, hogy mélyebben legyél bennem*','Ne beszélj, csak szoríts.']);
  assert.equal(pickChoices(['*mélyebbre hatolok*','Szia'],{receiving:false}).length,2);
});

test('a lying (wide) pose lies low in the scene instead of floating at the top',()=>{
  const f=closeupFrame({width:1320,height:701,imageWidth:1568,imageHeight:734,portrait:true});
  assert.ok(f.height<=701*.7+1,'at most 70% of the height');assert.ok(f.width<=1320*.86+1,'at most 86% of the width');
  assert.ok(f.y>100,'not pinned to the top');assert.ok(f.y+f.height<=701,'inside the scene');
  const standing=closeupFrame({width:1320,height:701,imageWidth:400,imageHeight:1000});assert.equal(standing.y,12);
});

// Owner 2026-12-01: during sex he is front and centre, lying on his own bed in the room photo.
const spot={expression:'fekvo-lap',kind:'bed',x:.53,y:.545,width:.40,flip:true,frameFit:true,act:{scale:.8}};
const man={id:'m1',name:'Teszt',room_poses:[{id:'s1',expression:'fekvo-lap',width:2172,height:724},{id:'s2',expression:'fekvo-egyuttlet',width:1760,height:864},{id:'s3',expression:'fekvo-lap-nude-flaccid',width:2176,height:720}]};
const bedRoom={actorPoses:{m1:spot}};
const at=(m,extra={})=>({speaker:'character',created_at:'2026-12-01T10:0'+m+':00Z',...extra});
const scene=lines=>({id:'t1',status:'open',channel:'in_person',mode:'intimate',character:{id:'m1'},lines});

test('the act pose lies on his calibrated bed spot: same centre and mattress line, 80% wide',()=>{
  const p=bedActPlacement(spot,man.room_poses[0],man.room_poses[1]);
  assert.equal(p.kind,'bed_act');assert.equal(p.flip,true);assert.ok(Math.abs(p.width-.32)<1e-9);
  assert.ok(Math.abs(p.x+p.width/2-(spot.x+spot.width/2))<1e-9,'same centre');
  const frame={dx:0,dy:0,iw:1168,ih:784,s:1};
  const a=projectRoomPose(frame,spot,man.room_poses[0]),b=projectRoomPose(frame,p,man.room_poses[1]);
  assert.ok(Math.abs((a.y+a.height)-(b.y+b.height))<1e-6,'same mattress line');
  assert.equal(bedActPlacement({...spot,act:undefined},man.room_poses[0],man.room_poses[1]),null,'only where the room marks it');
});

test('during sex the bed pose is used; after it he stays naked on the bed until he gets up',()=>{
  const sex=[at(0,{text:'*lassan mozgok benned*',beat:'sex',sex_active:true})];
  const during=bedScenePose(man,scene(sex),bedRoom);
  assert.equal(during.expression,'fekvo-egyuttlet');assert.equal(during.placement.kind,'bed_act');
  const after=bedScenePose(man,scene([...sex,at(1,{text:'*zihálva fekszem melletted*',beat:'after',sex_active:false})]),bedRoom);
  assert.equal(after.expression,'fekvo-lap-nude-flaccid');assert.equal(after.placement.x,spot.x);assert.equal(after.placement.scene,true);
  assert.equal(bedScenePose(man,scene([...sex,at(1,{beat:'after',sex_active:false,text:'*felállok és felveszem a pólóm*'})]),bedRoom),null);
  assert.equal(bedScenePose(man,scene([at(0,{text:'Szia',beat:'talk'})]),bedRoom),null,'no sex yet: no bed pose');
  assert.equal(bedScenePose(man,{...scene(sex),status:'closed'},bedRoom),null);
  assert.equal(bedScenePose(man,scene(sex),{actorPoses:{}}),null,'no bed spot: the close-up stays');
});

test('the oral pair (a close shot) is not laid on the bed',()=>{
  const oral={...man,oral_sprites:[{id:'o1',expression:'palor-paros-oralis',outfit:'oral',width:1456,height:1072}]};
  const talk={...scene([at(0,{text:'*leszoplak lassan*',beat:'sex',sex_active:true})]),scene_label:'orális szex'};
  assert.equal(bedScenePose(oral,talk,bedRoom),null);
});

test('the bed camera keeps the lowered act figure between the header and the reply',()=>{
  const W=375,H=700,iw=1168,ih=784,s=Math.max(W/iw,H/ih),safeTop=160,safeBottom=H*.38;
  const p=bedActPlacement(spot,man.room_poses[0],man.room_poses[1]),sprite=man.room_poses[1];
  const camera=roomPoseCamera({W,H,iw,ih,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2,safeTop,safeBottom},p,sprite);
  const box=projectRoomPose(camera,p,sprite);
  assert.ok(box.y>=Math.max(H*.08,Math.min(H*.3,safeTop))-1,'below the header');
  assert.ok(box.y+box.height<=H*.96-safeBottom+1,'above the reply');
  assert.ok(box.width>=W*.5,'front and centre: at least half the screen wide');
});

// Owner 2026-12-01: "correct these" – trackers, act photos, Palor's figure. Synthetic names only.
import {prepareClothing,commitClothing,withNarratedClothing,clothingView} from '../app/clothing-continuity.mjs';
import {narratedBody,commitBody,bodyLines} from '../app/play/body-tracker.mjs';
import {sceneConcepts} from '../app/media-context.mjs';
import {palorBedPlacement,unionPose} from '../app/public/play-scene.js';

test('one-to-one undressing without names is recorded; "inget" alone stays his own shirt',()=>{
  const cast=[{id:'P',name:'Palor'},{id:'T',name:'Teszt Ottó'}];
  let memo={};const turn=(text,reply='')=>{const plan=prepareClothing({memo,cast,playerId:'P',playerText:text}),spoken=[{id:'T',text:reply}];memo={clothing:commitClothing(plan,withNarratedClothing(plan,[],spoken),spoken)};return clothingView(memo,cast).people;};
  turn('*lehúzom a pólóját, aztán a nadrágod is*');
  let people=turn('Leveszem az összes ruhám. Azért vagyunk mindketten meztelenek');
  assert.deepEqual(people.map(p=>[p.name,p.coverage.whole_body]),[['Palor','bare'],['Teszt Ottó','bare']]);
  assert.deepEqual(people[1].items.map(i=>i.name+':'+i.state).sort(),['nadrág:removed','póló:removed']);
  memo={};people=turn('*Kék inget viselek.*');assert.deepEqual(people,[],'no change verb, no proposal');
  const plan=prepareClothing({memo:{},cast,playerId:'P',playerText:'*Kék inget viselek.*'});
  const worn=commitClothing(plan,[{actor_id:'P',item_id:null,item:'kék ing',slot:'top',state:'worn',source:'player',quote:'Kék inget viselek.'}]);
  assert.equal(worn.applied,1,'"inget" is not "ingét": still Palor\'s own shirt');
});

test('narrated positions and acts become a grounded body state; requests are not facts',()=>{
  const cast=[{id:'P',name:'Palor'},{id:'T',name:'Teszt Ottó'}];
  const s=commitBody(null,narratedBody([{speaker:'P',text:'*hanyatt fekszem az ágyon*'},{speaker:'T',text:'*lassan nyomom magam beléd*'}],cast),{cast,evidence:['*hanyatt fekszem az ágyon*','*lassan nyomom magam beléd*']});
  // His kneeling over Palor is not narrated, but it follows from the act (owner 2026-12-07).
  assert.deepEqual(bodyLines(s),['Palor: hanyatt fekszik','Teszt Ottó: térdel, szemben (az aktusból következik)','Teszt Ottó → Palor: behatol (pénisz)']);
  assert.equal(narratedBody([{speaker:'P',text:'Dugj meg! Hatolj belém?'}],cast),null);
  assert.deepEqual(commitBody(null,{people:[{name:'Palor',posture:'hanyatt',relative:'alatta',quote:'hanyatt fekszem'}]},{cast,evidence:['*hanyatt fekszem*']}).people.map(p=>[p.posture,p.relative]),[['hanyatt fekszik','alul']],'near-miss words map onto the lists');
});

test('a turn naming a sex act asks for that act in the photo; everyday words count',()=>{
  assert.ok(sceneConcepts('lassan dugom a seggét').has('penetration'));
  assert.ok(sceneConcepts('Pákozdi farka mélyen bennem').has('penetration'));
  assert.ok(sceneConcepts('leszopom lassan').has('oral_activity'));
  assert.ok(!sceneConcepts('nem dugunk ma').has('penetration'),'negated');
});

test('Palor lies in front of his partner on the same bed, and the camera frames both',()=>{
  const act={kind:'bed_act',x:.57,y:.545,width:.32,flip:true,groundOffset:-.0238},s={width:1760,height:864};
  const p=palorBedPlacement(act,s,s);
  assert.equal(p.flip,true,'heads towards the same pillows');assert.ok(p.x<act.x&&p.y>act.y,'a little towards the foot end and nearer the camera');
  assert.equal(palorBedPlacement({...act,kind:'bed'},s,s),null,'only during the act');
  const u=unionPose([{pose:act,sprite:s},{pose:p,sprite:s}],1168,784);
  assert.ok(u.pose.x<=p.x&&u.pose.x+u.pose.width>=act.x+act.width-1e-9);assert.equal(u.pose.scene,true);
});

test('an act picture made in the room replaces the cut-outs for the act it shows',async()=>{
  const {bedPlateKey}=await import('../app/public/play-scene.js');
  const him={id:'m1',name:'Teszt',room_poses:[...man.room_poses,{id:'p1',expression:'jelenet-anal-palor-kap',width:1536,height:1024}]};
  const room={actorPoses:{m1:{...spot,plates:{'anal-palor-kap':{expression:'jelenet-anal-palor-kap',focus:[.3,.2,.6,.5]},'oralis-palor-ad':{expression:'jelenet-oralis-palor-ad',focus:[.3,.3,.5,.5]}}}}};
  const sex=[at(0,{text:'*lassan nyomom magam beléd*',beat:'sex',sex_active:true})];
  assert.equal(bedPlateKey(scene(sex),him),'anal-palor-kap','his narration: he is inside Palor');
  assert.equal(bedPlateKey({...scene(sex),body:{acts:['Palor → Teszt: szop (száj)']}},him),'oralis-palor-ad','the tracked act wins');
  const p=bedScenePose(him,scene(sex),room);
  assert.equal(p.expression,'jelenet-anal-palor-kap');assert.deepEqual([p.placement.kind,p.placement.x,p.placement.width,p.placement.headRight],['bed_plate',0,1,true]);
  // The picture for the tracked act is not installed yet: the cut-out on the bed stays.
  assert.equal(bedScenePose(him,{...scene(sex),body:{acts:['Palor → Teszt: szop (száj)']}},room).placement.kind,'bed_act');
});
