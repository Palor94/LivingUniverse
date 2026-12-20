import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {voiceVariety,palorAddress,addressDraft,dialogueProfile,currentExamples} from '../app/play/voice-variety.mjs';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';

const id=featuredIds.find(id=>featuredKey(id)==='marko');
test('outdated nicknames in both voice cards are omitted without touching a player line or a different actor',()=>{
  const p={character_id:id,values:{play_voice:{value:'Viccel („doktorkám”, „tesókám”).'}},legacy:{speech_style:'Szia, doktorkám!'}};
  const projected=dialogueProfile(p);
  assert.equal(projected.values.play_voice.value,'Viccel.');
  assert.equal(projected.legacy.speech_style,'Szia, Doki!');
  assert.match(p.values.play_voice.value,/doktorkám/);
  const other={...p,character_id:'other'};
  assert.equal(dialogueProfile(other),other);
  const sample='Palor: „Szia!”\nA: „Szia, doktorkám!”\nB: „Ez kié, doktorkám?”';
  assert.equal(currentExamples(sample,[{id,name:'A'}]),'Palor: „Szia!”\nB: „Ez kié, doktorkám?”');
  assert.equal(currentExamples(sample,[{id:'other',name:'A'}]),sample);
});
test('one actor may use Doki at most once in eight own lines, including old variants',()=>{
  assert.equal(palorAddress('other'),null);
  const own=[];
  for(let i=0;i<17;i++){
    const raw='*Bólintok.* Na, doktorkám, itt vagy? Dokikám, figyelsz?';
    const text=palorAddress(id,own).clean(raw);
    assert.equal(text,i%8?'*Bólintok.* Na, itt vagy? Figyelsz?':'*Bólintok.* Na, Doki, itt vagy? Figyelsz?');
    own.push(text);
  }
  const recent=palorAddress(id,['Hogy vagy, doktorkám?']);
  assert.match(recent.hint,/semmilyen becézést/);
  assert.equal(recent.clean('Várj, Doki, ne folytasd!'),'Várj, ne folytasd!');
  assert.equal(recent.clean('Professzor úr, ülj le!'),'Ülj le!');
  assert.equal(recent.clean('Hé öcsém, de örülök!'),'Hé, de örülök!');
  assert.equal(recent.clean('Figyelek, szépfiú.'),'Figyelek.');
  assert.equal(recent.clean('Ne menj, tesókám!'),'Ne menj!');
  assert.equal(recent.clean('Doki?'),'Palor?');
  for(const s of ['*Az öcsém jut eszembe.*','A doktor úr, akit ismersz.','Azt kérdezte, „Doki, hol vagy?”','Az öcsém, ő hívott.','Palor, figyelsz?'])
    assert.equal(recent.clean(s),s);
  assert.equal(palorAddress(id,[],{company:true}).clean('Hé, öcsém!'),'Hé, öcsém!');
});

test('an exact current quote follows the address, unrelated state stays intact',()=>{
  const quote='Gyere, doktorkám, ülj le.';
  const draft={reply:'*Integetek.* '+quote,intimacy_arc:{quote},body:{quote:'*Integetek.*'},scene:'Még vár.'};
  const out=addressDraft(draft,palorAddress(id));
  assert.equal(out.reply,'*Integetek.* Gyere, Doki, ülj le.');
  assert.equal(out.intimacy_arc.quote,'Gyere, Doki, ülj le.');
  assert.deepEqual(out.body,draft.body);
  assert.equal(draft.intimacy_arc.quote,quote);
});

test('a detached nickname rests for three own turns, including gestures, without echoing private text',()=>{
  const first='Na bassza meg, doktorkám, micsoda meglepetés!';
  const own=[];
  for(const [reply,expected] of [
    [first,first],
    ['*Bólintok.* Na bassza meg, doktorkám, így már értem.','*Bólintok.* Így már értem.'],
    ['*Megigazítom a gallérom.*','*Megigazítom a gallérom.*'],
    ['Jó, doktorkám, akkor maradok.','Jó, akkor maradok.'],
    ['Kedvellek, doktorkám.','Kedvellek, doktorkám.']
  ]){
    const plan=voiceVariety(own);
    if(own.length>0&&own.length<4)assert.match(plan.hint,/megszólítás és becézés nélkül/);
    else assert.equal(plan.hint,'');
    assert.doesNotMatch(plan.hint,/doktorkám|meglepetés|bassza/iu);
    const draft={reply,beat:'kiss'},chosen=plan.revise(draft).reply;
    assert.equal(chosen,expected);
    assert.equal(draft.reply,reply);
    own.push(chosen);
  }
});

test('only an exact recurring address can be trimmed, with a complete clause and intact evidence',()=>{
  const own=['Hozzám jössz, kapitányom?'];
  const v=voiceVariety(own);
  const action='*Leülök melléd.*';
  const reply=action+' Kapitányom, itt szeretnék maradni.';
  const arc={moments:[{quote:action}]};
  assert.deepEqual(v.revise({reply,intimacy_arc:arc}),{reply:action+' Itt szeretnék maradni.',intimacy_arc:arc});
  assert.equal(v.revise({reply:'Ezt hallod, kapitányom?'}).reply,'Ezt hallod?');
  for(const draft of [
    {reply,intimacy_arc:{moments:[{quote:'Kapitányom, itt szeretnék maradni.'}]}},
    {reply,__truncated:true},{reply:'Kapitányom!'}, {reply:'Várj, kapitányom, még egy kicsit.'},
    {reply:'Ne menj el, kapitányom.'},{reply:'Valami másra gondoltam, főnököm.'},
    {reply:'A kapitányom, akit ismersz, már elment.'},{reply:'„Gyere ide, kapitányom.”'},
    {reply:'*Gyere ide, kapitányom.*'},{reply:'*Bólintok. Kapitányom, itt vagyok.'}
  ])assert.equal(v.revise(draft),draft);
  const request=voiceVariety(own,{playerText:'Szólíts újra úgy, mint az előbb.'});
  assert.equal(request.hint,'');
  assert.equal(request.revise({reply}).reply,reply);
  assert.equal(voiceVariety(['„Itt vagy, drágám?”','*Szívem, ne kalapálj!*']).trim,false);
  assert.equal(voiceVariety(['Jaj, táskám, hová lettél?']).trim,false);
});

test('private Play saves exactly one revised reply even with provider review disabled',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'off',palor_suggestions:'inline'});
  w.control.reply={reply:'Hát bazdmeg, dokikám, ezt is megértem.',beat:'kiss'};
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'De jó együtt.'});
  const before=w.requests.length;
  w.control.reply={reply:'*Bólintok.* Hát bazdmeg, dokikám, épp erre gondoltam.',beat:'kiss'};
  const next=await w.turn(chat,'Maradj itt.');
  assert.equal(w.requests.length,before+1);
  assert.match(w.requests.at(-1).user,/megszólítás és becézés nélkül/);
  assert.equal(next.lines.at(-1).text,'*Bólintok.* Épp erre gondoltam.');
  const reload=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(reload.lines.at(-1).text,next.lines.at(-1).text);
  assert.equal(reload.lines.at(-3).text,chat.lines.at(-1).text);
});
