import test from 'node:test';
import assert from 'node:assert/strict';
import {projectArt} from '../app/public/play-project-art.js';
import {projects} from '../app/play/featured-projects.mjs';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';

test('each featured project has four distinct drawings on each of its three paths',()=>{
  const keys=featuredIds.map(featuredKey);
  assert.deepEqual(new Set(keys),new Set(Object.keys(projects)));
  const seen=new Set();
  for(const key of keys){
    for(const variant of ['own','together','play']){
      for(let phase=0;phase<4;phase++){
        const art=projectArt({key,variant,phase});
        assert.match(art,/^<svg [^>]*viewBox="0 0 96 76"[^>]*aria-hidden="true"[^>]*>.+<\/svg>$/);
        assert.doesNotMatch(art,/<(?!\/?(?:svg|ellipse|path|rect|g)\b)|\b(?:id|href|on\w+|style)=|url\(|>[^<]+<|NaN|undefined|Infinity/i);
        assert.ok(!seen.has(art),`${key} ${variant} ${phase} repeated another illustration`);
        seen.add(art);
      }
    }
  }
  assert.equal(seen.size,16*3*4);
});

test('project art rejects unknown keys and never copies arbitrary fields into SVG',()=>{
  const injected='"><script>alert(1)</script>';
  for(const key of ['constructor','__proto__','toString',injected,[],undefined,null]){
    assert.equal(projectArt({key}),'');
  }
  assert.equal(projectArt(), '');
  const key='pakozdi';
  assert.equal(projectArt({key,phase:injected,variant:injected,title:injected}),projectArt({key,phase:0,variant:'own'}));
  assert.equal(projectArt({key,phase:10}),projectArt({key,phase:3}));
  assert.equal(projectArt({key,phase:-1}),projectArt({key,phase:0}));
});
