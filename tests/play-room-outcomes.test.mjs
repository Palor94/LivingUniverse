import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {homeScene} from '../app/play/home-scenes.mjs';
import {roomProject} from '../app/play-room-project.mjs';
import {ROOM,KORNEL,CANOPY_LINE} from '../app/public/play-dorm.js';

const owner='1f3927c7-497f-45ae-8940-eb6bbf6785a7',home='badb866d-7903-4904-ae32-30db3d51f8aa';
const photo='2e3f0a30-112b-4978-b178-76c71df62ad4',hash='6e4169468d32b3d911d1e0b749953c8d9ea3061eccde2c5668c243548ad81083';
const tomorrow=new Date('2026-12-19T13:00:00');
function fixture(t,actor=owner,location=home){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE play_conversations(id,character_id,channel,mode,rewound_at);CREATE TABLE active_play_lines(id,conversation_id,speaker,text,created_at);CREATE TABLE play_line_frames(line_id,state_json)');
  const one=(q,...args)=>db.prepare(q).get(...args);
  db.prepare("INSERT INTO play_conversations VALUES (1,?,'in_person','normal',NULL)").run(actor);
  const line=(speaker,text,guests=[])=>{
    const {lastInsertRowid:id}=db.prepare('INSERT INTO active_play_lines VALUES((SELECT count(*)+1 FROM active_play_lines),1,?,?,?)')
      .run(speaker,text,new Date('2026-12-18T16:00:00').toISOString());
    db.prepare('INSERT INTO play_line_frames VALUES(?,?)').run(id,JSON.stringify({members:[actor],location_id:location,guests}));
  };
  const scene=()=>homeScene(one,location,photo,hash,tomorrow);
  return {db,line,scene,stage:()=>location===ROOM?roomProject(one,ROOM,tomorrow).stage:scene().stage};
}

test('a szobában a saját szavakkal elfogadott tervnek van nyoma, a mintamondat elutasítása után nincs',t=>{
  const {db,line,scene,stage}=fixture(t),first=scene().objects[0].lines[0];
  line('palor',first);
  assert.equal(stage(),'base');
  line('character','Nem, maradjon így, nem kérek másik cserepet.');
  assert.equal(stage(),'base');
  line('character','Igen, szívesen.');
  assert.equal(stage(),'base');
  line('palor',first+' Segítek.');
  line('character','Igen, holnapra odateszem a cserepet.');
  assert.equal(stage(),'done');
  db.exec('DELETE FROM active_play_lines WHERE id=5');
  assert.equal(stage(),'base');
  line('character','Talán később.');
  assert.equal(stage(),'base');
  line('palor','Tegyünk ide a hajtásnak egy kis cserepet holnapra!');
  line('character','Rendben!');
  assert.equal(stage(),'done');
});

test('a hely, a címzett, a vendégek, a visszavont és idézett mondatok számítanak',t=>{
  const {line,scene,stage}=fixture(t),first=scene().objects[0].lines[0];
  for(const text of ['Ne tegyünk ide cserepet a hajtásnak!', '„'+first+'”', first+' Mégsem.', 'Ha tennénk ide cserepet a hajtásnak, örülnél?']){
    line('palor',text);
    line('character','Igen!');
    assert.equal(stage(),'base');
  }
  line('palor',first,['g']);
  line('character','Igen!',['g']);
  assert.equal(stage(),'base');
  line('palor',first);
  line('character','„Igen” helyett mondok mást.');
  assert.equal(stage(),'base');
});

test('Kornél előtetőjét ugyanaz a kétoldalú döntés kapcsolja be',t=>{
  const {line,stage}=fixture(t,KORNEL,ROOM);
  line('palor',CANOPY_LINE);
  line('character','Nem, köszönöm.');
  assert.equal(stage(),'base');
  line('palor','Tegyünk egy piros előtetőt a bejárat fölé!');
  line('character','Persze, megcsinálom.');
  assert.equal(stage(),'canopy');
});
