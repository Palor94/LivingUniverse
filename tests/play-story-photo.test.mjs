import test from 'node:test';
import assert from 'node:assert/strict';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';
import {storyPhotoKey} from '../app/public/play-story-photo.js';

test('a story photo requires both the right actor and his own active story',()=>{
  const keys=featuredIds.map(featuredKey);
  const match=(id,key)=>storyPhotoKey({id,personal_decision:{story:{key}}});
  for(const [i,id] of featuredIds.entries()){
    assert.equal(match(id,keys[i]),keys[i]);
    assert.equal(match(id,keys[(i+1)%keys.length]),null);
    assert.equal(storyPhotoKey({id}),null);
    assert.equal(match('unknown',keys[i]),null);
  }
  assert.equal(storyPhotoKey(null),null);
});
