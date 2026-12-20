import {test} from 'node:test';
import assert from 'node:assert/strict';
import {closeupFrame,calibratedRoom} from '../app/public/play-scene.js';
import {conversationStagePeople,fullStreetScene} from '../app/public/play.js';

test('street dialogue widens for either speaker and stays wide after a neutral reply',()=>{
 const talk={status:'open',channel:'in_person',mode:'normal'};
 const action={speaker:'palor',text:'*Kezem végigsimít a dudorodó nadrágján.*'};
 const neutral={speaker:'character',beat:'talk',text:'Akkor menjünk.'};
 const scene={...talk,lines:[action,neutral]};
 assert.equal(fullStreetScene(scene),true);
 for(const cue of [{beat:'kiss'},{beat:'undress'},{beat:'sex'},{sex_active:true},{text:'Kívánlak.'}]){
   assert.equal(fullStreetScene({...talk,lines:[{speaker:'character',...cue}]}),true);
 }
 assert.equal(fullStreetScene({...talk,mode:'intimate'}),true);
 assert.equal(fullStreetScene({...talk,lines:[{...action,pending:true},neutral,{beat:'flirt',text:'Jól nézel ki.'}]}),false);
 for(const override of [{channel:'phone'},{mode:'group'},{status:'closed'}]){
   assert.equal(fullStreetScene({...scene,...override}),false);
 }
});

test('closeup preserves image proportions and keeps every head inside its available column',()=>{
 for(const width of [320,390,768,1366])for(const height of [160,340,620])for(const count of [1,2,4])for(const [iw,ih] of [[400,1400],[900,1000],[1500,600]]){
  for(let index=0;index<count;index++){
   const f=closeupFrame({width,height,imageWidth:iw,imageHeight:ih,count,index});
   assert.ok(f.y>=0&&f.y<height);
   assert.ok(f.x-f.width/2>=width/count*index);
   assert.ok(f.x+f.width/2<=width/count*(index+1));
   assert.ok(Math.abs(f.width/f.height-iw/ih)<1e-9);
  }
 }
 const cropped=closeupFrame({width:1366,height:480,imageWidth:400,imageHeight:1400});
 assert.ok(cropped.height>480,'standing image is a torso closeup, not a small full-body figure');
 const portrait=closeupFrame({width:1366,height:480,imageWidth:600,imageHeight:800,portrait:true});
 assert.ok(portrait.y+portrait.height<=480,'fallback portrait preserves its existing crop');
});

test('ending a conversation restores bystanders and places without a background remain usable',()=>{
 const people=[{id:'a'},{id:'b'}];
 assert.deepEqual(conversationStagePeople(people,{talkCharacter:people[0],talk:{status:'closed'}}),people);
 assert.equal(calibratedRoom({node:{location_id:'no-photo'}}),null);
 assert.equal(calibratedRoom(null),null);
});
