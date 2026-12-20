import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journeyFrames} from '../app/public/play-journey.js';
import {journeyPreview} from '../app/journey-preview.mjs';

test('the route preserves departure stairs, transport footage, arrival street and the final event',()=>{
  const via=[{id:'stairs',image_id:'a'},{id:'street',night_image:'/night'}];
  const frames=journeyFrames({via,departure_count:1,scenes:[{name:'train',video_id:'b'}],encounter:{kind:'event',text:'megálló'}});
  assert.deepEqual(frames,[via[0],{name:'train',video_id:'b'},{...via[1],text:'megálló'}]);
  assert.equal(via[1].text,undefined);
});
test('the street choice owns the meeting view and the intended room stays unseen',()=>{
  const view={id:'street',image_id:'street-photo'};
  assert.deepEqual(journeyFrames({via:[view],encounter:{text:'Szia!',street_meet:{view,destination_id:'room'}}}),[]);
  assert.deepEqual(journeyFrames({encounter:{text:'Szia!',kind:'person'}}),[{name:'',text:'Szia!'}]);
});
test('ordinary browser video bypasses the optional MOV converter',async()=>{
  assert.equal(await journeyPreview('already.mp4',{}),null);
});
