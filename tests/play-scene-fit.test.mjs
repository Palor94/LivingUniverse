import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameKey,projectSceneMatch} from '../app/play/snapshot-match.mjs';
import {conversationSceneLine,conversationPreviewLine} from '../app/public/play-scene.js';

function setup({catalogue=false}={}){
  const first={location_id:'cafe',palor_id:'a',members:['b'],guests:[],
    clothing:{people:[{id:'b',coverage:{upper_body:'covered'},items:[{slot:'top',name:'póló',state:'worn'}]}]},
    body:{position:'Az asztalnál ülnek.',people:[{id:'b',posture:'ül',hands:'az asztalon',facing:'szemben',legs:'keresztben'}],acts:[]}};
  const last=structuredClone(first),frames={first,last};
  const scene={media_id:'pic',kind:'image',scene_match:true,level:'non_intimate',...(catalogue?
    {moment_level:'non_intimate',match_grade:96}:{source:'picture_order',history_only:true,ordered_current:true,frame_key:frameKey(first)})};
  const lines=[{id:'first',beat:'talk',text:'*Kávét iszik.*',scene},{id:'last',beat:'talk',text:'*Kávét iszik.*'}];
  const context={locationId:'cafe',palorId:'a',members:['b'],guests:[],readFrame:id=>frames[id]};
  return {first,last,frames,scene,context,lines,project:()=>projectSceneMatch(lines,context)};
}

test('a late photo survives a paraphrase and minor gestures without adding another history attachment',()=>{
  const f=setup();
  f.last.body.position='Ülnek az asztalnál.';
  f.last.body.people[0].hands='az asztalon pihennek';
  const scene=f.project();
  assert.equal(scene.current_for,'last');
  assert.ok(scene.match_grade>=75&&scene.match_grade<90);
  assert.ok(scene.match_reason);
  assert.equal(conversationSceneLine(f.lines),f.lines[0]);
  assert.equal(conversationPreviewLine(f.lines),null);
  assert.equal(f.lines[1].scene,undefined);
  assert.equal(f.scene.history_only,true);
});

test('several small differences suggest a thumbnail, a known output conflict never takes over',()=>{
  const f=setup();
  Object.assign(f.last.body.people[0],{hands:'ölben',facing:'ablak felé',legs:'kinyújtva'});
  f.project();
  assert.ok(f.scene.match_grade>=60&&f.scene.match_grade<75);
  assert.equal(f.scene.preview_for,'last');
  assert.equal(conversationSceneLine(f.lines),null);
  assert.equal(conversationPreviewLine(f.lines),f.lines[0]);
  assert.equal(conversationPreviewLine([...f.lines,{id:'next',beat:'talk'}]),null);
  for(const verdict of ['conflict','partial','unknown','match']){
    const g=setup();
    g.scene.output_review={verdict};
    g.lines.pop();delete g.scene.history_only;
    g.project();
    assert.equal(!!conversationSceneLine(g.lines),['match','unknown'].includes(verdict));
    assert.equal(!!conversationPreviewLine(g.lines),verdict==='partial');
  }
});

test('a catalogue clip with a verified moment continues over dialogue, stops at contradictory actions',()=>{
  const f=setup({catalogue:true});
  Object.assign(f.scene,{kind:'video',start_at:4.5});
  f.lines.at(-1).text='Persze.';
  f.project();
  assert.equal(conversationSceneLine(f.lines)?.scene.start_at,4.5);
  for(const [name,change] of Object.entries({
    action:f=>f.lines.at(-1).text='*Futni indulok.*',
    room:f=>f.last.location_id='elsewhere',
    cast:f=>f.last.members.push('c'),
    dress:f=>f.last.clothing.people[0].coverage.upper_body='bare',
    owner:f=>f.last.body.owner={text:'Máshogyan.'},
    posture:f=>f.last.body.people[0].posture='áll',
    position:f=>f.last.body.position='Állnak az asztalnál.',
    stopped:f=>f.lines.at(-1).text='*Megállok.*',
    missing:f=>delete f.frames.last,
    historical:f=>f.scene.ordered_current=false,
    interrupted:f=>{f.frames.between={...f.first,members:[]};f.lines.splice(1,0,{id:'between',beat:'talk'});}
  })){
    const g=setup({catalogue:name!=='historical'});change(g);g.project();
    assert.equal(conversationSceneLine(g.lines),null,name);
    assert.equal(conversationPreviewLine(g.lines),null,name);
  }
});

test('the best still applicable automatic picture wins and a partial late picture can be opened beside it',()=>{
  for(const verdict of ['match','partial','conflict']){
    const f=setup();
    f.scene.output_review={verdict};
    f.lines[1].scene={media_id:'catalogue',kind:'video',start_at:3,level:'non_intimate',moment_level:'non_intimate',scene_match:true,match_grade:92};
    f.project();
    assert.equal(conversationSceneLine(f.lines)?.scene.media_id,verdict==='match'?'pic':'catalogue');
    assert.equal(!!conversationPreviewLine(f.lines),verdict==='partial');
  }
  const f=setup();f.last.body.people[0].hands='ölben';
  f.lines[1].scene={media_id:'better',level:'non_intimate',moment_level:'non_intimate',scene_match:true,match_grade:98};
  assert.equal(f.project().media_id,'better');
});

test('hand and gaze refinements are minor, changed spatial roles and shared generic verbs cannot hide conflicts',()=>{
  const f=setup();
  f.first.spatial={b:{posture:'ül',to:'a',orientation:'szemben',gaze:'felé néz',left:'támasz',left_surface:'asztal'}};
  f.scene.frame_key=frameKey(f.first);
  f.last.spatial={b:{...f.first.spatial.b,gaze:'félrenéz',left_surface:'szék'}};
  assert.equal(f.project()?.match_grade,80);
  f.last.spatial.b.posture='áll';
  assert.equal(f.project(),null);
  assert.equal(conversationSceneLine(f.lines),null);
  const g=setup();
  g.lines[0].text='*Beszélgetünk és kávézunk.*';
  g.lines[1].text='*Beszélgetünk és futunk.*';
  assert.equal(g.project(),null);
});

test('fit thresholds are inclusive, and evaluating the same view twice never accumulates a deduction',()=>{
  for(const grade of [100,90,89,75,74,60,59]){
    const f=setup({catalogue:true});f.scene.match_grade=grade;
    f.project();
    assert.equal(f.scene.match_band,grade>=90?'full':grade>=75?'near':grade>=60?'preview':'history');
    assert.equal(Boolean(conversationPreviewLine(f.lines)),grade>=60&&grade<75);
    assert.equal(Boolean(conversationSceneLine(f.lines)),grade>=75);
  }
  const f=setup({catalogue:true});
  f.last.body.people[0].hands='ölben';
  assert.equal(f.project()?.match_grade,85);
  assert.equal(f.project()?.match_grade,85);
});
