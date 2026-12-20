import {test} from 'node:test';
import assert from 'node:assert/strict';
import {photoRoleFit,preparePhoto} from '../app/public/play-photo-loader.js';
import {movedPose} from '../app/public/room-calibration.js';

test('named media roles must match both ends of a directed action',()=>{
  const roles=[
    {character_id:'A',activity_id:'one',role:'giving_manual'},
    {character_id:'B',activity_id:'one',role:'receiving_manual'}
  ];
  const act=(by,to)=>({by,to,act:'maszturbál'});
  assert.equal(photoRoleFit([act('A','B')],roles),2);
  assert.equal(photoRoleFit([act('B','A')],roles),-1);
  assert.equal(photoRoleFit([act('B','A'),act('A','B')],roles),2);
  assert.equal(photoRoleFit([act('A','C'),act('D','B')],roles),-1);
  assert.equal(photoRoleFit([],roles),0);
  assert.equal(photoRoleFit([act('A','B')],[]),0);
});

test('a scene image remains off stage until decoded and failure returns no candidate',async()=>{
  const ready=Promise.withResolvers(),image={decode:()=>ready.promise};
  let visible=null;
  const pending=preparePhoto({kind:'image'},'slow',()=>image).then(result=>visible=result);
  await Promise.resolve();
  assert.equal(visible,null);
  ready.resolve();
  await pending;
  assert.equal(visible,image);
  await assert.rejects(preparePhoto({kind:'image'},'broken',()=>({decode:async()=>{throw Error('decode failed');}})),/decode failed/);
});

test('video waits for the selected moment and keeps autoplay muted',async()=>{
  const video={duration:30,seeking:true};
  let visible=null;
  const pending=preparePhoto({kind:'video',start_at:12},'clip',()=>video).then(result=>visible=result);
  video.onloadedmetadata();video.onloadeddata();await Promise.resolve();
  assert.equal(video.currentTime,12);assert.equal(video.muted,true);assert.equal(visible,null);
  video.seeking=false;video.onseeked();await pending;
  assert.equal(visible,video);assert.equal(video.onloadeddata,null);
});

test('drag and resize operate in image coordinates, preserving alternate poses and the undo source',()=>{
  const actor={x:.25,y:.75,width:.25,kind:'bench',expression:'sit',sleep:{expression:'rest'}};
  assert.deepEqual(movedPose(actor,.25,-.25,false),{...actor,x:.5,y:.5});
  assert.deepEqual(movedPose(actor,.25,-.25,true),{...actor,width:.5});
  assert.equal(movedPose(actor,-.5,0,true).width,.015);
  assert.equal(movedPose(actor,-.5,0,false).x,0);
  assert.equal(actor.x,.25);assert.equal(actor.width,.25);
});
