import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {personalReturn,returnHint,personalDecisions,choosePersonalLead} from '../app/play/personal-returns.mjs';
import {encountersA} from '../app/play/encounters-a.mjs';
import {encountersB} from '../app/play/encounters-b.mjs';
import {encountersC} from '../app/play/encounters-c.mjs';
import {personalChoice,personalCardHtml,personalArrivalHtml} from '../app/public/play-dialog.js';
import {homeProject} from '../app/play/home-scenes.mjs';
import {JIWAN,KORNEL,ROOM,dormProject,roomObjects,roomChoice} from '../app/public/play-room-objects.js';

const actors=[
  ['1f3927c7-497f-45ae-8940-eb6bbf6785a7','badb866d-7903-4904-ae32-30db3d51f8aa','sideboard'],
  ['c12f1678-d524-42b0-b165-f8634ae1d618','3d5d18d7-a722-41fd-99df-9550ad047c09','wall'],
  ['58de666b-a5d3-4a31-8ba1-d2946b522f4f','e640cc93-d649-4d62-ad19-179f8d4e219f','desk'],
  ['aa0e83d9-5329-4b05-8b40-1418289641d0','3f2ed988-de34-447f-b664-d5731edcefd6','bench'],
  ['a3959a61-2ec4-4ba9-853d-edb2d292496e','78ebeb99-d1ca-43a0-972f-722a46d926de','wall'],
  ['cfb8e8dc-80d0-4c39-a560-a0bed09255fe','03b5be94-8a31-49ea-8db6-7ec5a25569d6','sofa'],
  ['2cd0be95-2a3e-4807-8ff5-06350a793b17','7420b803-8fe6-4192-ab08-472f34c53144','cushion'],
  ['ff7e2d8b-18b9-4787-baf1-542abffb53ab','db2f7ad8-0f91-4cff-b87d-5b64399a076c','runner'],
  ['13f4bcea-1b77-42bf-be82-e284922f1fd5','e16b817b-7cf5-4c3a-ac62-dfb22db8598b','board'],
  ['9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23','beada51d-8903-4bb6-b5d6-4eae820daf31','cabinet'],
  [JIWAN,ROOM,'notebook'],[KORNEL,ROOM,'model']
];
const when=day=>new Date(2026,11,day,16);
function fixture(t,id,location){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE play_conversations(id,character_id,channel,mode,rewound_at);
    CREATE TABLE play_lines(id,conversation_id,speaker,created_at,text,retracted);
    CREATE VIEW active_play_lines AS SELECT rowid AS rowid,* FROM play_lines WHERE retracted=0;
    CREATE TABLE play_line_frames(line_id,state_json);`);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  let n=0;
  const say=(text,day=10,{who=id,speaker='palor',channel='in_person',mode='normal',rewound=null,frame={}}={})=>{
    ++n;
    db.prepare('INSERT INTO play_conversations VALUES (?,?,?,?,?)').run(n,who,channel,mode,rewound);
    db.prepare('INSERT INTO play_lines VALUES (?,?,?,?,?,0)').run(n,n,speaker,when(day).toISOString(),text);
    if(frame)db.prepare('INSERT INTO play_line_frames VALUES (?,?)').run(n,JSON.stringify({location_id:location,members:[id],guests:[],...frame}));
  };
  const read=(day,current)=>personalReturn(all,id,location,when(day),current);
  const undo=()=>db.prepare('UPDATE play_lines SET retracted=1 WHERE id=(SELECT MAX(id) FROM active_play_lines)').run();
  return {say,read,undo,all};
}

for(const [id,location,key] of actors)test(key+' has two distinct next visits, a pause and an end',t=>{
  const {say,read,undo}=fixture(t,id,location);
  const item=location===ROOM?dormProject(id):homeProject(id,location);
  say(item.lines[0]);
  assert.equal(read(9),null);
  assert.equal(read(10),null);
  const seed=read(11);
  assert.equal(seed.object,key);
  assert.equal(seed.lines.length,3);
  assert.ok(returnHint(seed)[0].includes(item.lines[0]));
  assert.equal(read(11,seed.lines[2]),null);
  say(seed.lines[0],11);
  assert.equal(read(11),null);
  const first=read(12);
  undo();
  assert.deepEqual(read(12),seed);
  say(seed.lines[1],11);
  const second=read(12);
  assert.notEqual(first.cue,second.cue);
  assert.notEqual(first.lines[0],second.lines[0]);
  assert.notEqual(returnHint(first)[0],returnHint(second)[0]);
  say(second.lines[0],12);
  assert.equal(read(13),null);
  say(item.lines[0],13);
  say(seed.lines[2],14);
  assert.equal(read(15),null);
  undo();
  assert.ok(read(20));
  assert.equal(read(21),null);
});

test('only active, private, in-person Palor lines in the saved room apply',t=>{
  const {say,read}=fixture(t,KORNEL,ROOM);
  const seed=dormProject(KORNEL).lines[0];
  for(const other of [{who:JIWAN},{speaker:'actor'},{channel:'phone'},{mode:'group'},{rewound:'yes'},
    {frame:null},{frame:{guests:[JIWAN]}},{frame:{members:[JIWAN]}},{frame:{members:[KORNEL,JIWAN]}},
    {frame:{location_id:'outside'}}])say(seed,10,other);
  assert.equal(read(11),null);
  say('Megmutatod a makettet? TEST_PRIVATE_INPUT');
  say('Mikor kezdődik az előadás?');
  assert.ok(read(11));
  assert.doesNotMatch(returnHint(read(11))[0],/TEST_PRIVATE_INPUT/);
  say('Ne mutasd a makettet!');
  assert.equal(read(11),null);
  say(seed);
  for(const stop of ['Hagyjuk ezt.','Most nem.','Köszönöm, nem.','Hagyj békén!']){
    say(seed);
    assert.equal(read(11,stop),null);
    say(stop);
    assert.equal(read(11),null);
  }
});

test('a gesture and its choices expire when the actor sleeps or leaves the room',t=>{
  const {say,read}=fixture(t,JIWAN,ROOM);
  say(dormProject(JIWAN).lines[0]);
  const actor={id:JIWAN,room_return:read(11)};
  const state={place:{node:{location_id:ROOM,id:'here'},people:[actor]},here:'here'};
  const box={W:1200,H:800,iw:1200,ih:800,dx:0,dy:0,s:1};
  const find=()=>roomObjects(state,box).find(o=>o.id==='notebook');
  const offer=find(),line=actor.room_return.lines[0];
  assert.equal(offer.cue,actor.room_return.cue);
  assert.equal(roomChoice(state,box,offer,line).person.id,JIWAN);
  actor.posture='sleep';
  assert.equal(find().cue,undefined);
  assert.equal(roomChoice(state,box,offer,line),null);
  state.place.people=[{id:KORNEL}];
  assert.equal(roomChoice(state,box,offer,line),null);
});

const cast=[...encountersA,...encountersB,...encountersC];
test('all personal encounters have distinct openings and two playable paths, with no records created by viewing',t=>{
  assert.equal(cast.length,114);
  assert.equal(new Set([...actors,...cast].map(r=>r[0])).size,126);
  assert.equal(new Set(cast.map(r=>r[4])).size,cast.length);
  for(const [id,subject,topic,opening,line,cue,a,b] of cast){
    const {all,say,read,undo}=fixture(t,id,'place');
    const before=()=>personalDecisions(all,[id],'place',when(10)).get(id);
    assert.deepEqual(before(),{stage:1,lines:[line],cue:opening,topic});
    assert.equal(all('SELECT * FROM play_lines').length,0);
    assert.ok(subject.test(line),id);
    assert.notEqual(a[0],b[0]);assert.notEqual(a[1],b[1]);assert.notEqual(a[2],b[2]);
    assert.ok(!returnHint(before())[0].includes('Legutóbb'));
    say(line);
    assert.equal(before(),undefined);
    assert.equal(read(10),null);
    const second=read(11);
    assert.equal(second?.cue,cue,id);
    assert.deepEqual(second.lines.slice(0,2),[a[0],b[0]]);
    for(const [choice,gesture,final,subject] of [a,b]){
      say(choice,11);
      const next=read(12);
      assert.equal(next?.cue,gesture,id);
      assert.equal(next.stage,3);
      assert.equal(next.topic,subject);
      assert.equal(next.lines[0],final);
      assert.ok(returnHint(next)[0].includes(subject));
      say(final,12);
      assert.equal(read(13),null);
      undo();
      // Start the alternate path in a fresh timeline.
      undo();
    }
    say(second.lines[2],11);
    assert.equal(personalDecisions(all,[id],'place',when(12)).size,0);
  }
});

test('a busy shared venue uses one read, limits history per actor, and never swaps two stories',t=>{
  const [a,b]=cast;
  const {say,all}=fixture(t,a[0],'foyer');
  say(a[4]);
  say(b[4],10,{who:b[0],frame:{members:[b[0]]}});
  for(let i=0;i<50;i++)say('Másik téma.');
  let count=0;
  const decisions=personalDecisions((...args)=>{count++;return all(...args);},[a[0],b[0]],'foyer',when(11));
  assert.equal(count,1);
  assert.equal(decisions.get(a[0]).stage,1);
  assert.equal(decisions.get(b[0]).cue,b[5]);
  assert.equal(personalDecisions(all,[b[0]],'elsewhere',when(11)).get(b[0]).stage,1);
  assert.equal(personalDecisions(all,[a[0]],null,when(11)).size,0);
  assert.equal(personalDecisions(all,['other'],'foyer',when(11)).size,0);
});

test('only one man calls attention to his gesture, depending on his current wishes and duties',()=>{
  const contenders=cast.map(([id])=>({id,moment:{stage:2},reason:{}}));
  const when={day:'2026-12-24',slot:'este',rate:'normal'};
  const lead=choosePersonalLead(contenders,when);
  assert.ok(lead);
  assert.equal(choosePersonalLead([...contenders].reverse(),when),lead);
  assert.equal(choosePersonalLead(contenders,{...when,rate:'off'}),null);
  for(const reason of [{work:true},{hygiene:true},{street_walk:true},{localPause:true}]){
    assert.equal(choosePersonalLead([{id:lead,moment:{stage:3},reason}],when),null);
  }
  const solo=contenders.map(c=>choosePersonalLead([c],when));
  assert.ok(solo.includes(null)&&solo.some(Boolean));
  const other=solo.find(id=>id&&id!==lead);
  const preferred=contenders.map(c=>c.id===other?{...c,moment:{stage:3}}:c);
  assert.equal(choosePersonalLead(preferred,when),other);
});

test('a card line cannot be reused after a change of scene, recipient, cue, or posture',()=>{
  const offer={stage:2,cue:'<felnéz>',lines:['Mehet?','<b>','Máskor.']};
  const actor={id:'a',name:'A&B',personal_decision:offer};
  const place={people:[actor]};
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  assert.equal(personalChoice(place,'a',offer,'Mehet?'),actor);
  assert.equal(personalChoice(place,'b',offer,'Mehet?'),null);
  assert.equal(personalChoice(place,'a',offer,'Nem ajánlott'),null);
  assert.equal(personalChoice(place,'a',{...offer,cue:'másik'},'Mehet?'),null);
  for(const changes of [{posture:'sleep'},{activity:'Alszik.'},{street_walk:{}},{can_talk:false}]){
    assert.equal(personalChoice({people:[{...actor,...changes}]},'a'),null);
  }
  const html=personalCardHtml(actor,esc,false);
  assert.equal((html.match(/data-personal-line=/g)||[]).length,3);
  assert.match(html,/átírhatod/);
  assert.match(personalCardHtml(actor,esc,true),/elküldöd/);
  assert.doesNotMatch(html,/<felnéz>|<b>|A&B/);
  assert.match(personalArrivalHtml(actor,esc),/A&amp;B/);
});
