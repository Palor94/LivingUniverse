import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calibratedRoom} from '../app/public/play-scene.js';
import {gardonyNudi} from '../app/public/room-layout.js';
import {gardonyStages,gardonyFigures,gardonyActivitySprite,reedsId,nookId,entryPose,resolveVisiblePose} from '../app/public/gardony-staging.js';
import {needsSeatedPortrait,sceneOutfitSprite} from '../app/public/play-scene.js';
const room=()=>calibratedRoom({node:{location_id:gardonyNudi.location},image_id:gardonyNudi.backdrop,image_sha256:gardonyNudi.fingerprint});
const frame={iw:1672,ih:941,s:1,dx:0,dy:0,W:1672,H:941};
test('walkers, swimmers and resting figures occupy different ground; departures release marks',()=>{
 const r=room(),people=[{id:'a',activity:'Sétál az ösvényen.'},{id:'b',activity:'Úszás után jön ki a vízből.'},{id:'c',activity:'Napozik.'}];
 const first=gardonyFigures(frame,r,people,new Map());
 assert.ok(first.get('a').x<.3*frame.iw);assert.ok(first.get('b').y<.6*frame.ih);assert.ok(first.get('c').y>.7*frame.ih);
 const next=gardonyFigures(frame,r,[people[2],people[0]],new Map());assert.deepEqual(next.get('a'),first.get('a'));assert.equal(next.has('b'),false);
});
test('eight walkers get eight separate marks instead of repeating a path slot',()=>{
 const points=gardonyFigures(frame,room(),Array.from({length:8},(_,i)=>({id:String(i),activity:'Sétál.'})),new Map());
 assert.equal(new Set([...points.values()].map(p=>p.x+','+p.y)).size,8);
});
test('ordinary nude activity selects the existing relaxed pose, never an aroused or clothed substitute',()=>{
 const p={id:'soma',activity:'A törölközőn pihen.',room_poses:[{id:'rest',expression:'fekvo-torolkozo-nude-flaccid'},{id:'other',expression:'fekvo-torolkozo-nude-erect'}]};
 assert.equal(gardonyActivitySprite(p,null,room(),'intimate').id,'rest');
 assert.equal(gardonyActivitySprite({...p,room_poses:[p.room_poses[1]]},null,room(),'intimate'),null);
 assert.equal(gardonyActivitySprite(p,{status:'open'},room(),'intimate'),null);
});
test('both sublocations require their inspected image fingerprint',()=>{
 for(const id of [reedsId,nookId]){const s=gardonyStages.get(id),p={node:{location_id:id},image_id:s.backdrop,image_sha256:s.fingerprint};assert.equal(calibratedRoom(p).gardony,id);assert.equal(calibratedRoom({...p,image_sha256:'changed'}),null);}
});

const seatedActor=()=>({id:'s',activity:'Úszás után a törölközőjén üldögél.',beach_outfit:'intimate',room_poses:
 ['gardony-ulo-nude-flaccid','fekvo-torolkozo-nude-flaccid','gardony-allo-nude-flaccid','gardony-ulo-nude-erect','uszas-utan-nude-flaccid']
 .map((expression,i)=>({id:'p'+i,expression,width:984,height:1312}))});
const arrival=people=>entryPose({people,location_id:gardonyNudi.location,image_id:gardonyNudi.backdrop,image_sha256:gardonyNudi.fingerprint});
test('an unverified shore image never inherits measured marks',()=>{
 assert.equal(calibratedRoom({node:{location_id:gardonyNudi.location},image_id:gardonyNudi.backdrop}),null);
 assert.equal(sceneOutfitSprite({...seatedActor(),beach_outfit:null},'intimate','alap'),null);
});
test('a neighbour keeps his own mark when the first man stands and the page reloads',()=>{
 const roster=['a','b'].map(id=>({...seatedActor(),id}));
 const fresh=()=>({...room(),floor:structuredClone(room().floor)});
 const before=gardonyFigures(frame,fresh(),roster,new Map());
 const after=gardonyFigures(frame,fresh(),roster,new Map([['a',{outdoorKind:'stand'}],['b',{outdoorKind:'rest'}]]),arrival(roster));
 assert.deepEqual(after.get('b'),before.get('b'));assert.notEqual(after.get('a').y,before.get('a').y);
});
test('sitting on his towel after swimming survives an opening, silence and reload on the same dry mark',()=>{
 const p=seatedActor(),r=room(),pose=t=>gardonyActivitySprite(p,t,r,'intimate');
 const point=s=>gardonyFigures(frame,r,[p],new Map([[p.id,s]])).get(p.id);
 const before=pose(null),mark=point(before);
 assert.equal(before.expression,'gardony-ulo-nude-flaccid');
 assert.equal(before.outdoorKind,'rest');assert.ok(mark.y>.7*frame.ih);
 assert.ok(before.pose_scale<.8);assert.ok(!before.placement);
 const talk={status:'open',channel:'in_person',location_id:r.gardony,character:{id:p.id},entry_pose:arrival([p]),lines:[]};
 p.activity='Éppen itt van.';
 assert.equal(pose(talk).id,before.id);assert.deepEqual(point(pose(talk)),mark);
 talk.lines.push({speaker:'character',text:'Szia! *Felálljak?*'});
 assert.deepEqual(pose(structuredClone(talk)),before);
 talk.lines.push({speaker:'character',text:'*Felállok.*',created_at:'2'});
 assert.equal(pose(talk).expression,'gardony-allo-nude-flaccid');
 assert.notEqual(point(pose(talk)).y,mark.y);
 assert.notEqual(sceneOutfitSprite(p,'intimate','alap',talk)?.id,before.id);
});
test('only the right participant moves, and an incompatible outfit or background releases the pose',()=>{
 const p=seatedActor(),other={...seatedActor(),id:'t'},r=room();
 const t={status:'open',channel:'in_person',location_id:r.gardony,mode:'group',participants:[p,other],entry_pose:arrival([p,other]),lines:[
   {speaker:'character',speaker_id:'t',text:'*Felállok.*',created_at:'1'}]};
 p.activity='';other.activity='';
 assert.equal(gardonyActivitySprite(other,t,r,'intimate').id,'p2');
 assert.equal(gardonyActivitySprite(p,t,r,'intimate').id,'p0');
 assert.equal(gardonyActivitySprite(p,t,r,'nude').id,'p3');
 assert.equal(gardonyActivitySprite(p,t,r,'swimwear'),null);
 assert.equal(gardonyActivitySprite(p,t,{...r,fingerprint:'changed'},'intimate'),null);
 assert.equal(gardonyActivitySprite(p,t,{...r,backdrop:'changed'},'intimate'),null);
 assert.equal(gardonyActivitySprite(p,{...t,location_id:reedsId},r,'intimate'),null);
 assert.equal(gardonyActivitySprite(p,{...t,participants:[other]},r,'intimate'),null);
 assert.notEqual(gardonyActivitySprite(p,{...t,moved_at:'3',entry_pose:null},r,'intimate')?.id,'p0');
 t.body={people:[{id:'s',posture:'áll'},{id:'t',posture:'ül'}]};
 assert.equal(resolveVisiblePose({person:p,talk:t,room:r,outfit:'intimate'}).evidence,'body');
 assert.equal(gardonyActivitySprite(p,t,r,'intimate').id,'p2');
 assert.equal(gardonyActivitySprite(other,t,r,'intimate').id,'p2');
});
test('a seated guest with no suitable cutout gets a portrait even if he has a lying or foreign sprite',()=>{
 const p=seatedActor(),r=room(),t={status:'open',channel:'in_person',character:p,location_id:r.gardony,entry_pose:arrival([p])};
 p.activity='';
 for(const change of [{character_id:'other'},{width:0},{missing:true},{rejected:true},{torso_only:true}]){
  p.room_poses[0]={id:'p0',expression:'gardony-ulo-nude-flaccid',...change};
  assert.equal(gardonyActivitySprite(p,t,r,'intimate'),null);
  assert.equal(needsSeatedPortrait(p,t,r),true);
 }
});
