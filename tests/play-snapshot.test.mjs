import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchingSnapshot,frameKey} from '../app/play/snapshot-match.mjs';
import {conversationSceneLine} from '../app/public/play-scene.js';
import {currentSnapshot} from '../app/public/picture-order.js';

function fixture(){
  const first={location_id:'room',palor_id:'a',members:['b'],guests:[],partial:false,
    body:{people:[{id:'b',posture:'ül'}],acts:[{by:'a',to:'b',act:'ölel'}]},
    clothing:{turn:1,people:[{id:'a',coverage:{upper_body:'covered'},items:[]}]}};
  const second=structuredClone(first);
  second.clothing.turn++;
  second.body.people.push({id:'a',posture:'ül'});
  const frames={first,player:{...first,partial:true},second};
  const lines=[
    {id:'first',beat:'sex',sex_active:true,scene:{source:'picture_order',kind:'image',media_id:'photo',
      history_only:true,scene_match:true,level:'sexual_activity',run_id:'r',requested_at:100}},
    {id:'player',speaker:'palor'},
    {id:'second',beat:'undress',sex_active:true}
  ];
  const context={locationId:'room',palorId:'a',members:['b'],guests:[],readFrame:id=>frames[id],committedAt:()=>150};
  return {lines,first,second,context};
}

test('a late photo stays attached to its own line and can illustrate the continuing action',()=>{
  const {lines,context}=fixture();
  const line=matchingSnapshot(lines,context);
  assert.equal(line,lines[0]);
  assert.equal(conversationSceneLine(lines),null,'a history attachment alone cannot take over');
  line.scene.current_for='second';
  assert.equal(conversationSceneLine(lines),line);
  assert.equal(conversationSceneLine([...lines,{pending:true,speaker:'palor'}]),line);
  const saved={status:'placed',attachment:'history',run_id:'r',request:{conversation_id:'talk'},brief:{line_id:'first',location_id:'room'}};
  const talk={id:'talk',status:'open',location_id:'room',lines};
  assert.ok(currentSnapshot(saved,talk));
  assert.ok(!currentSnapshot({...saved,run_id:'older'},talk));
  lines.push({id:'third',beat:'talk'});
  assert.ok(!currentSnapshot(saved,talk));
  assert.equal(conversationSceneLine(lines),null);
});

test('omitted pose details during a continuing action do not mean the actors moved',()=>{
  const {lines,first,second,context}=fixture();
  first.body.position='Egymás mellett ülnek.';
  second.body.people=[];
  assert.equal(matchingSnapshot(lines,context),lines[0]);
  second.body.people.push({id:'b',posture:'áll'});
  assert.equal(matchingSnapshot(lines,context),null);
  second.body.people=[];
  second.body.acts=[];
  assert.equal(matchingSnapshot(lines,context),null);
});

test('a changed, unverified or deliberately historical moment cannot take over the stage',()=>{
  for(const [why,change] of Object.entries({
    moved:({second})=>second.location_id='another',
    left:({context})=>context.members=[],
    guest:({context})=>context.guests.push('new'),
    swap:({second})=>Object.assign(second.body.acts[0],{by:'b',to:'a'}),
    ended:({lines})=>lines.at(-1).sex_active=false,
    clothes:({second})=>second.clothing.people[0].coverage.upper_body='bare',
    posture:({second})=>second.body.people[0].posture='áll',
    incomplete:({second})=>second.partial=true,
    missing:({context})=>context.readFrame=()=>null,
    historical:({context})=>context.committedAt=()=>50,
    correction:({lines,first})=>{lines[0].scene.frame_key=frameKey(first);first.body.owner={text:'Másik helyzet'};},
    interrupted:({lines,context,first})=>{
      lines.splice(1,0,{id:'between',beat:'talk'});
      const read=context.readFrame;
      context.readFrame=id=>id==='between'?{...first,body:null}:read(id);
    }
  })){
    const f=fixture();change(f);
    assert.equal(matchingSnapshot(f.lines,f.context),null,why);
  }
});

test('ordinarily clothed snapshots follow the activity, and a newer order takes precedence',()=>{
  const {lines,first,second,context}=fixture();
  first.body.acts=[];second.body.acts=[];
  lines[0].beat=lines[2].beat='talk';
  lines[0].text='*Kávét iszik.*';
  lines[2].text='*Olvas.*';
  assert.equal(matchingSnapshot(lines,context),null);
  lines[2].text='*Kávét iszik.*';
  assert.equal(matchingSnapshot(lines,context),lines[0]);
  lines[2].scene={source:'native_order',scene_match:true,kind:'image',composition:'cutout',media_id:'new'};
  assert.equal(matchingSnapshot(lines,context),lines[2]);
});
