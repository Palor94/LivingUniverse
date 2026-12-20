import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {isIntimacyStop} from '../app/play/intimacy-direction.mjs';
import {quietObservation} from '../app/play/approach-turn.mjs';
import {turnDelivery,repeatedStarts,varyStart,varyAction} from '../app/play/dialogue-style.mjs';
import {requestedPause} from '../app/play/scene-motives.mjs';
import {readScene,advanceScene} from '../app/play/scene-state.mjs';
import {profileText} from '../app/profile-prompt.mjs';
import {voiceReminder} from '../app/voice-reminder.mjs';

async function pair(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'auto'});
  w.control.reply={reply:'*Melléd ülök.*',beat:'kiss'};
  const c=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'De jó együtt.'});
  await w.call('/api/play/conversations/'+c.id+'/control',{mode:'partner',expected_line_id:c.lines.at(-1).id,expected_mode:'mutual'});
  const send=(b,reply)=>{w.control.reply={reply,beat:'kiss'};return w.call('/api/play/talk',{conversation_id:c.id,...b});};
  return {w,c,send};
}

test('a direct quiet request is distinct from a quote, a topic restriction and the player’s own silence',()=>{
  for(const s of ['Most ne beszéljünk.','Maradj csendben egy kicsit, kérlek!','Csak maradj csendben.',
      'Kérlek, ne szólj most.','*Bólintok.* Csendet kérek.','Most inkább csak csendben.'])
    assert.ok(quietObservation([],s,false),s);
  for(const s of ['„Most ne beszéljünk.”','Ne beszélj a munkáról.','Nem szeretnék csendet.',
      'Most nem szeretnék beszélni.','Azt kérte, maradj csendben.','Én most hallgatnék.',
      'Ne maradj csendben.','*Azt gondolom, maradjunk csendben.*','Beszéljünk mégis.'])
    assert.equal(quietObservation([],s,false),false,s);
});

test('quiet request applies immediately and survives lead, a gesture and a reload until the player resumes',async t=>{
  const {w,c,send}=await pair(t);
  const count=w.requests.length;
  for(const b of [{text:'Most ne beszéljünk.'},{initiative:'lead'},{text:'*Rád mosolygok.*'},{initiative:'lead'}]){
    const r=await send(b,'*Bólintok.* Persze, hallgatok.');
    assert.match(w.requests.at(-1).system,/Palor csendet kért/);
    assert.equal(r.lines.at(-1).text,'*Bólintok.*');
    assert.equal(r.control_mode,'partner');
    assert.equal((await w.call('/api/play/conversations/'+c.id)).lines.at(-1).text,'*Bólintok.*');
  }
  const spoken=await send({text:'Most már beszélgethetünk.'},'Ennek örülök.');
  assert.equal(spoken.lines.at(-1).text,'Ennek örülök.');
  assert.doesNotMatch(w.requests.at(-1).system,/Palor csendet kért/);
  assert.equal(w.requests.length,count+5);
});

test('stop with a brief time qualifier after a gesture is local and clears delegation',async t=>{
  for(const line of ['Kérlek, állj meg egy kicsit.','*Hátrébb húzódom.* Állj meg!',
      '*Bólintok.* Kérlek, álljunk meg egy percre.','*Állj meg!*'])
    assert.ok(isIntimacyStop(line),line);
  for(const line of ['*Bólintok.* Ne állj meg!','*Sóhajtok.* „Állj meg!”','Állj meg a kapunál!',
      '*Megfordulok.* Elég jól megy.','Állj mellém egy percre.','Azt mondta, állj meg.'])
    assert.equal(isIntimacyStop(line),false,line);
  const {w,send}=await pair(t);
  const count=w.requests.length;
  const end=await send({text:'*Hátrébb húzódom.* Állj meg egy pillanatra, kérlek!'},'Nem érkezhet meg.');
  assert.equal(end.lines.at(-1).text,'*Megállok.*');
  assert.equal(end.control_mode,'mutual');
  assert.equal(w.requests.length,count);
});

test('omit only explicitly labelled examples embedded in speech and voice, retaining later rules',()=>{
  for(const key of ['speech','play_voice']){
    const p={template:{fields:[{id:key,label:key,type:'text'}]},
      values:{[key]:entry('Halkan beszél. Példák: „MINTA.” „MÁSIK.” Nem szereti a zajt.')}};
    assert.match(profileText(p),/MINTA/);
    assert.match(voiceReminder(p),/MÁSIK/);
    for(const text of [profileText(p,{dialogue:{omitSamples:true}}),voiceReminder(p,{omitSamples:true})]){
      assert.match(text,/Halkan beszél\. Nem szereti a zajt\./);
      assert.doesNotMatch(text,/MINTA|MÁSIK/);
    }
  }
});

test('repeated interjections are recognised across positions without quoting them back',()=>{
  const hint=turnDelivery({own:['Hú, ez jó, basszus.','Basszus, tényleg!'],lead:true,delegated:true});
  assert.match(hint,/visszatérő felkiáltást/);
  assert.doesNotMatch(hint,/basszus|tényleg(?!\p{L})/iu);
});

test('a long lead includes a short recent line only once while retaining the dialogue and voice',async t=>{
  const {w,send}=await pair(t);
  const count=w.requests.length;
  for(let i=0;i<9;i++)await send({initiative:'lead'},'*Bólintok.* Rendben vagyok '+i+'.');
  const {user}=w.requests.at(-1);
  assert.equal((user.match(/Rendben vagyok 7\./gu)||[]).length,1);
  assert.match(user,/ismerőst ne szólítsd meg/);
  assert.match(user,/A BESZÉLGETÉS EDDIG/);
  assert.equal(w.requests.length,count+9);
});

test('a rest remains the focus during silent steps until the player explicitly resumes',async t=>{
  for(const s of ['Pihenjünk egy kicsit.','*Bólintok.* Tartsunk szünetet.'])assert.ok(requestedPause(s));
  for(const s of ['„Pihenjünk egy kicsit.”','Ne pihenjünk.','Pihenjünk egy kicsit?','Holnap pihenjünk!'])
    assert.ok(!requestedPause(s));
  const {w,send}=await pair(t);
  for(const input of [{text:'Pihenjünk egy kicsit.'},...Array(5).fill({initiative:'lead'})]){
    await send(input,'*Hátradőlök.*');
    assert.match(w.requests.at(-1).user,/Palor pihenni szeretne/);
    assert.doesNotMatch(w.requests.at(-1).user,/Te kezdeményezz önállóan/);
  }
  await send({pace:'continue'},'*Bólintok.*');
  assert.doesNotMatch(w.requests.at(-1).user,/Palor pihenni szeretne/);
  await send({initiative:'lead'},'*Bólintok.*');
  assert.doesNotMatch(w.requests.at(-1).user,/Palor pihenni szeretne/);
});

test('overused aside and adverb vary without changing pace, stop, short reactions or evidence',()=>{
  const prefix='Basszus, öregem, ';
  const own=['*Lassan leülök melléd.* '+prefix+'ez remek.','*Bólintok.*',
    '*Lassan felállok a fotelből.* '+prefix+'ez jó.','*Lassan megfogom a kilincset.*'];
  const starts=repeatedStarts(own);
  const draft={reply:'*Lassan lehajolok a kulcsért.* '+prefix+'ez nagyon tetszik nekem.'};
  assert.equal(varyStart(draft,starts).reply,'*Lehajolok lassan a kulcsért.* Ez nagyon tetszik nekem.');
  assert.equal(repeatedStarts(own.slice(0,2)),null);
  for(const d of [{...draft,__truncated:true},{...draft,flow:[{quote:'Lassan lehajolok'}]},
      {reply:'„Basszus, öregem, ez remek lesz.”'},{reply:prefix+'ne menj el!'},
      {reply:prefix+'jól van.'},{reply:'*Lassan érintem meg a kezed.*'},{reply:'*Lassan a kezedre nézek.*'},
      {reply:'*Gyorsan felállok a padról.*'},{reply:'*Lassan megállok a falnál.* Állj meg!'}])
    assert.equal(varyStart(d,starts),d);
});

test('a trailing hum can go only after repetition and when the complete gesture survives',()=>{
  const own=['Hmmm... jó.','*Felnézek.* Hmm...'];
  assert.equal(varyAction({reply:'*Leülök.* Hmm...'},own).reply,'*Leülök.*');
  for(const d of [{reply:'Hmm...'},{reply:'*Leülök.* Hmm... igen.'},
      {reply:'*Leülök.* Hmm...',flow:[{quote:'Hmm...'}]},{reply:'*Leülök.* Hmm?'}])
    assert.equal(varyAction(d,own),d);
});

test('personal space in English is a signal from the speaker, not a decision for Palor',()=>{
  const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
  const next=text=>advanceScene(readScene(null,cast),{cast,turnId:'one',lines:[{id:'a',text}]}).state;
  for(const line of ['Could you please step back?','I need some space right now.',
      'I must insist we keep a professional distance this evening.','Please give me some space.']){
    const state=next(line);
    assert.equal(state.motives.a?.kind,'space',line);
    assert.equal(state.motives.p,undefined);
  }
  for(const line of ['I do not need space.','Distance.','He asked me to step back.','We need space for a meeting.',
      'Do you need some space?','I need some space?','“Please step back.”'])
    assert.equal(next(line).motives.a,undefined,line);
});

test('a run of commentary prompts a movement while preserving an actual spoken boundary',async t=>{
  const {w,send}=await pair(t);
  await send({initiative:'lead'},'I like it here.');
  await send({initiative:'lead'},'I need some space right now.');
  const c=await send({initiative:'lead'},'Please step back.');
  assert.match(w.requests.at(-1).user,/Te kértél távolságot/);
  assert.match(w.requests.at(-1).system,/Az előző két válaszodban csak beszéltél/);
  assert.equal(c.lines.at(-1).text,'Please step back.');
  await send({text:'Rendben.'},'Köszönöm.');
  assert.doesNotMatch(w.requests.at(-1).system,/Az előző két válaszodban csak beszéltél/);
});
