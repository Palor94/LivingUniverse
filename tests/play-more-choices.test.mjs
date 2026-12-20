import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {pickChoices,playerLines} from '../app/play/suggestions.mjs';
import {BEACH_LINES} from '../app/play/beach-encounter.mjs';
import {replyPages} from '../app/public/play-reply-options.js';

const instant=['*Megigazítom a széket mellettem.*','Kávé helyett most teát kérek.','Mutasd a rajzot, amit említettél!'];
const rows=[
  {slot:'CSAVAR',text:'Fizessünk felváltva, ma én kezdek.'},
  {slot:'csavar',text:'Vigyünk egy adagot a többieknek is!'},
  {slot:'szó',text:'Legyen dupla, tej nélkül.'},
  {slot:'szó',text:'Köszönöm, inkább vizet innék.'},
  {slot:' LÉPÉS ',text:' <b>*A pulthoz lépek.*</b> '},
  {slot:'lépés',text:'*Odanyújtom az étlapot.*'}
];
const first=['*A pulthoz lépek.*',rows[2].text,rows[0].text];
const rest=[rows[5].text,rows[3].text,rows[1].text];
const menu=v=>[...v.choices,...v.more_choices];
const reload=(w,v)=>w.call('/api/play/conversations/'+v.id);
const observed=(w,v,text)=>{
  const line=v.lines.findLast(l=>l.speaker==='palor'&&l.text===text);
  return JSON.parse(w.app.db.prepare('SELECT details FROM palor_observations WHERE line_id=?').get(line.id).details);
};

async function setup(t,inline=[],mode='separate',side=rows){
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:mode,auto_scene:false});
  const reply={...w.control.reply,reply:'Kérsz még egy kávét?',choices:inline};
  Object.defineProperty(w.control,'reply',{get(){
    return w.requests.at(-1).system.includes('Palor következő lépéseit javaslod')?{choices:side}:reply;
  }});
  return w;
}

test('one candidate from each cleaned slot leads each page, with no role or repetition bypass',()=>{
  assert.deepEqual(pickChoices(rows,{max:6}),[...first,...rest]);
  const choices=pickChoices(['Jó!','JÓ.','*Palor bólint.*','*Mélyebbre hatolok.*','Te döntsd el.',
    '*A pulthoz lépek.*','*Odanyújtom az étlapot.*','*Lassan odanyújtom az étlapot.*','A számom marad.'],
    {max:6,receiving:true,recent:['*A pulthoz lépek.*']});
  assert.deepEqual(choices,['*Odanyújtom az étlapot.*','Jó!','A számom marad.']);
});

test('all six distinct suggestions survive reopening and second-page clicks count as selected',async t=>{
  const w=await setup(t);
  const v=await w.start('in_person','Köszönöm a meghívást.');
  assert.deepEqual(v.choices,first);
  assert.deepEqual(v.more_choices,rest);
  assert.deepEqual(menu(await reload(w,v)),menu(v));
  assert.equal(w.requests.length,2);
  assert.match(w.requests[0].system,/közvetlen válasz a feltett kérdésre/);
  assert.match(w.requests[1].system,/közvetlenül válaszoljon a feltett kérdésre/);
  assert.equal(w.requests[1].maxTokens,420);
  const text=rest[2];
  const next=await w.call('/api/play/talk',{conversation_id:v.id,text,selected_offer:true});
  const data=observed(w,next,text);
  assert.equal(data.selected,true);assert.equal(data.matches_offer,true);
  assert.deepEqual(data.offered,menu(v));
  assert.ok(!menu(next).includes(text));
  const stored=w.app.db.prepare('SELECT l.speaker,l.text,m.choices_json FROM active_play_lines l LEFT JOIN play_line_meta m ON l.id=m.line_id WHERE l.conversation_id=? ORDER BY l.rowid').all(v.id);
  assert.deepEqual(playerLines(stored),['Köszönöm a meghívást.']);
  await w.turn(next,'Azért a zenét halkítsuk le.');
  const style=w.requests.at(-1).user.split('A JÁTÉKOS SAJÁT SORAI')[1].split('\n\n')[0];
  assert.ok(!style.includes(text));
});

test('the streamed tail keeps a good immediate page, supplements it and saves that same order',async t=>{
  const w=await setup(t,instant);
  const response=await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/talk',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({channel:'in_person',character_id:w.a.id,opener:true,stream:true,defer_choices:true})
  });
  assert.ok(response.ok);
  const messages=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
  const {done,pending_choices}=messages.find(m=>m.done),tail=messages.at(-1).suggestions;
  assert.equal(pending_choices,true);
  assert.deepEqual(done.choices,instant);assert.deepEqual(done.more_choices,[]);
  assert.equal(tail.reply_id,done.lines.at(-1).id);assert.equal(tail.conversation_id,done.id);
  assert.deepEqual(tail.choices,instant);assert.deepEqual(tail.more_choices,first);
  assert.deepEqual(menu(await reload(w,done)),menu(tail));
  assert.equal(w.requests.length,2);
});

test('inline shore openers keep their first slot and make room for displaced suggestions without another call',async t=>{
  const w=await setup(t,instant,'inline');
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  await w.call('/api/play/settings',{adult:true});
  const v=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.equal(v.choices[0],BEACH_LINES.challenge);
  assert.equal(v.choices.length,3);assert.ok(v.more_choices.length>0&&v.more_choices.length<=3);
  assert.ok(instant.every(s=>menu(v).includes(s)));
  assert.deepEqual(menu(await reload(w,v)),menu(v));
  assert.equal(w.requests.length,1);
});

test('phone choices stay with the phone and group suggestions need no additional request',async t=>{
  const typed=['*Átküldöm a kávézó címét.*','Igen, egy dupla jól esne.','Legközelebb én hívlak meg.'];
  const side=['*Megírom, mikorra érek oda.*','Espressót kérek cukor nélkül.','Találkozzunk félúton a parknál!'];
  const w=await setup(t,typed,'separate',side);
  const phone=await w.start('phone');
  assert.equal(w.requests.length,2);
  for(const request of w.requests)assert.match(request.system,/Telefonon kizárólag üzenetben/);
  assert.deepEqual(menu(phone),[...typed,...side]);
  assert.deepEqual(menu(await reload(w,phone)),menu(phone));
  await w.end(phone);
  const before=w.requests.length;
  const group=await w.start('group');
  assert.equal(w.requests.length,before+1);
  assert.deepEqual(group.choices,typed);
  assert.deepEqual(group.more_choices,[]);
  assert.match(w.requests.at(-1).system,/Legyen világos, kihez szól/);
});

test('both pages of older stored suggestions obey the recipient role even if no valid answer remains',async t=>{
  const w=await setup(t,instant,'inline');
  const v=await w.start('in_person');
  const last=v.lines.at(-1);
  w.app.db.prepare("UPDATE play_conversations SET mode='intimate' WHERE id=?").run(v.id);
  w.app.db.prepare('UPDATE play_lines SET text=? WHERE id=?').run('Benned vagyok.',last.id);
  const set=w.app.db.prepare('UPDATE play_line_meta SET choices_json=? WHERE line_id=?');
  set.run(JSON.stringify([...instant,'*Mélyebbre hatolok.*','Még egy percet kérek.']),last.id);
  const filtered=await reload(w,v);
  assert.deepEqual(filtered.choices,instant);assert.deepEqual(filtered.more_choices,['Még egy percet kérek.']);
  set.run(JSON.stringify(['*Mélyebbre hatolok.*']),last.id);
  assert.deepEqual(menu(await reload(w,v)),[]);
});

test('only a verified local click is removed from the next style sample, even after reopening',async t=>{
  const w=await setup(t,instant,'inline');
  const v=await w.start('in_person','Köszönöm a meghívást.');
  const initial=replyPages(v);
  const text=initial[1][0];
  assert.ok(text&&!menu(v).includes(text));
  const next=await w.call('/api/play/talk',{conversation_id:v.id,text,selected_offer:true});
  const selected=observed(w,next,text);
  assert.equal(selected.selected,true);assert.equal(selected.matches_offer,true);
  assert.deepEqual(selected.offered,initial.flat());
  const reopened=await reload(w,next);
  assert.ok(!replyPages(reopened).flat().includes(text));
  const other='Az ablak mellett szoktam reggelizni.';
  const forged=await w.call('/api/play/talk',{conversation_id:v.id,text:other,selected_offer:true});
  const marked=observed(w,forged,other);
  assert.equal(marked.selected,undefined);assert.equal(marked.matches_offer,false);
  await w.turn(forged,'Ma csendes itt minden.');
  const style=w.requests.at(-1).user.split('A JÁTÉKOS SAJÁT SORAI')[1].split('\n\n')[0];
  assert.ok(!style.includes(text));
  assert.ok(style.includes(other));
  assert.equal(w.requests.length,4);
});

test('a local phone opening and a local group response are verified against their own menus',async t=>{
  const w=await setup(t,[],'inline');
  const first=replyPages(null,{phone:true})[0][0];
  const phone=await w.call('/api/play/talk',{character_id:w.a.id,channel:'phone',text:first,selected_offer:true});
  assert.equal(observed(w,phone,first).selected,true);
  await w.turn(phone,'Kíváncsi voltam, ráérsz-e.');
  assert.ok(!w.requests.at(-1).user.includes('A JÁTÉKOS SAJÁT SORAI'));
  await w.end(phone);
  const group=await w.start('group');
  const pages=replyPages(group,{group:true}),text=pages[1][0];
  const result=await w.call('/api/play/group-talk',{conversation_id:group.id,text,selected_offer:true});
  const selection=observed(w,result,text);
  assert.equal(selection.selected,true);
  assert.deepEqual(selection.offered,pages.flat());
});
