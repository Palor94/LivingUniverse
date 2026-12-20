import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createSharedEncounters} from '../app/shared-encounters.mjs';

test('shared occasions: exact participation, lifetime totals, evidence markers, dates and rewind',()=>{
  const db=new DatabaseSync(':memory:');
  try{
    db.exec(`CREATE TABLE play_conversations(id TEXT PRIMARY KEY,character_id TEXT,world_day TEXT,slot TEXT,
      channel TEXT,mode TEXT,status TEXT,participants_json TEXT,summary_json TEXT,created_at TEXT,rewound_at TEXT);
      CREATE TABLE play_conversation_flags(conversation_id TEXT PRIMARY KEY,intimate_at TEXT);`);
    const insert=db.prepare('INSERT INTO play_conversations VALUES(?,?,?,?,?,?,?,?,?,?,?)');
    const add=(id,extra={})=>{const r={character_id:'actor-a',world_day:'2026-11-24',slot:'reggel',channel:'in_person',mode:'normal',status:'closed',participants_json:null,summary_json:'{}',created_at:id,rewound_at:null,...extra};insert.run(id,...Object.values(r));};
    const one=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args);
    const read=createSharedEncounters({one,all});
    assert.equal(read('actor-a').first,null);assert.equal(read('actor-a').totals.completed,0);
    add('first',{world_day:'2026-01-01',mode:'intimate',summary_json:'{"title":"Első mentett"}'});
    for(let i=0;i<25;i++)add('normal-'+String(i).padStart(2,'0'));
    add('flagged');db.prepare('INSERT INTO play_conversation_flags VALUES(?,?)').run('flagged','now');
    add('summary',{summary_json:'{"intimate":true}'});
    add('phone',{world_day:'2026-11-25',channel:'phone',mode:'intimate',summary_json:'{"intimate":true}'});
    add('group',{world_day:'2026-11-25',character_id:'actor-b',mode:'group',participants_json:'["actor-b","actor-a","actor-a"]',summary_json:'{"intimate":true}'});
    add('mention',{character_id:'actor-b',summary_json:'{"mentioned_character_ids":["actor-a"]}'});
    add('substring',{character_id:'actor-b',mode:'group',participants_json:'["actor-ab"]'});
    add('broken-group',{character_id:'actor-a',mode:'group',participants_json:'broken'});
    add('open',{status:'open'});add('rewound',{rewound_at:'now',mode:'intimate'});
    add('latest',{world_day:'2026-12-01',summary_json:'broken'});
    let result=read('actor-a');
    assert.deepEqual({...result.totals},{completed:31,phone:1,one_to_one:29,groups:1,intimate_one_to_one:3});
    assert.equal(result.first.id,'first');assert.equal(result.first_intimate.id,'first');
    assert.equal(result.latest.id,'latest');assert.equal(result.latest.title,'');
    assert.equal(result.recent.length,20,'display limit never caps totals or first date');
    assert.equal(result.recent.find(r=>r.id==='phone').intimate,false);
    assert.equal(result.recent.find(r=>r.id==='group').intimate,false,'group membership does not certify pair intimacy');
    db.prepare("UPDATE play_conversations SET rewound_at='now' WHERE id='first'").run();
    result=read('actor-a');assert.equal(result.totals.completed,30);assert.equal(result.totals.intimate_one_to_one,2);assert.notEqual(result.first_intimate.id,'first');
    db.prepare("UPDATE play_conversations SET rewound_at=NULL WHERE id='first'").run();
    assert.equal(read('actor-a').first_intimate.id,'first','undoing rewind restores the read model');
    assert.equal(read('unknown').totals.completed,0);
  }finally{db.close();}
});
