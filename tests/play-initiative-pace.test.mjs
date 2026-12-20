import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {approachTurn,crossesPace} from '../app/play/approach-turn.mjs';

async function meeting(t,{accept=true}={}){
  const w=await arrivalWorld(t,{wish:'pleasure',adults:true});
  await w.wait();
  const e=(await w.place()).initiative;
  assert.equal(e.kind,'intimacy');
  if(accept)await w.call('/api/play/initiatives/'+e.id+'/respond',{action:'accept',expectedRevision:e.revision});
  const open=()=>w.call('/api/play/talk',{character_id:e.actor_id,opener:true,channel:'in_person'});
  const lead=chat=>w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead'});
  return {...w,e,open,lead};
}

for(const accept of [true,false])test('an unanswered question and a silent turn do not grant contact, button='+accept,async t=>{
  const w=await meeting(t,{accept});
  w.control.reply={reply:'*Odanyúlok, és megérintem a térded.*',beat:'kiss',intimate:true};
  const chat=await w.open();
  const lead=await w.lead(chat);
  for(const view of [chat,lead]){
    assert.equal(view.mode,'normal');
    assert.doesNotMatch(view.lines.at(-1).text,/térded/);
    assert.equal(view.lines.filter(l=>l.speaker==='palor').length,0);
  }
  assert.match(w.requests.at(-1).user,/érintés nélkül/u);
  assert.doesNotMatch(w.requests.at(-1).system,/Szexuális jelenet két beleegyező/u);
});

test('a specific hand-only request survives giving him the floor, then an explicit new gesture changes the pace',async t=>{
  const w=await meeting(t),chat=await w.open();
  w.control.reply={reply:'*Megfogom a kezed.*',beat:'talk',intimate:true};
  const hand=await w.turn(chat,'Kézen fogsz? Egyelőre csak ennyit szeretnék.');
  assert.equal(hand.mode,'normal');
  assert.match(hand.lines.at(-1).text,/Megfogom a kezed/);
  w.control.reply={reply:'*Szorosan magamhoz húzlak, aztán átölellek.*',beat:'kiss'};
  const next=await w.lead(hand);
  assert.match(w.requests.at(-1).user,/csak kézfogást/u);
  assert.doesNotMatch(next.lines.at(-1).text,/húzlak|átölellek/);
  const topic=await w.turn(next,'*Elmosolyodom.* Milyen napod volt?');
  assert.equal(topic.mode,'normal');
  assert.match(w.requests.at(-1).user,/csak kézfogást/u);
  assert.doesNotMatch(topic.lines.at(-1).text,/húzlak|átölellek/);
  w.control.reply={reply:'*Átölellek.*',beat:'kiss',intimate:true};
  const closer=await w.turn(topic,'*Átölellek.*');
  assert.equal(closer.mode,'intimate');
  assert.match(closer.lines.at(-1).text,/Átölellek/u);
});

test('a change of subject is not a change of mind, while a new direct invitation is',()=>{
  const event={kind:'intimacy',state:'accepted',answer:'accepted'};
  const change=(text,priorPace)=>approachTurn({event,history:[],text,playerTurn:true,priorPace});
  assert.equal(change('Most csak a kezemet fogd meg.')?.pace,'hand');
  assert.equal(change('És a munka?', 'hand')?.pace,'hand');
  assert.equal(change('Fogd meg a kezem.', 'hand')?.pace,'hand');
  assert.equal(change('Most már megcsókolhatsz.', 'hand'),null);
  assert.equal(change('Ölelj át.', 'hand'),null);
  assert.equal(change('Inkább majd később, jó?', 'hand')?.pace,'deferred');
  const hand={pace:'hand'};
  for(const s of ['*Megsimítom az arcod.*','*A hátadra teszem a kezem.*','*Átkarolom a vállad.*','*Csókot nyomok az arcodra.*']){
    assert.ok(crossesPace(hand,s),s);
  }
  for(const s of ['*Az arcodra nézek.*','*A hátad mögötti ablakra pillantok.*','*Megsimítom a saját arcom.*','*Elengedem a kezed.*']){
    assert.equal(crossesPace(hand,s),false,s);
  }
});

test('a normal detail stays intact, but a second draft cannot override a request just to talk',async t=>{
  const w=await meeting(t),chat=await w.open();
  await w.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  const n=w.requests.length;
  w.control.reply={reply:'Látom, hogy nem csak dumálni jöttél ide. Ez izgat, nem?',intimate:true};
  const next=await w.turn(chat,'Még nem tudom, mit szeretnék. Mi lenne, ha beszélgetnénk egy kicsit?');
  assert.equal(w.requests.length,n+2);
  assert.doesNotMatch(next.lines.at(-1).text,/izgat|dumálni/u);
  assert.equal(next.mode,'normal');
  w.control.reply={reply:'*A kezedre nézek, majd megérintem a saját vállam.* Nézd, itt fáj.'};
  const lead=await w.lead(next);
  assert.equal(lead.lines.at(-1).text,w.control.reply.reply);
});

test('a typed yes does not generate another copy of his own invitation',async t=>{
  const w=await meeting(t,{accept:false});
  await w.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  const first=w.e.text.split('„').at(-1).replace(/”$/u,'');
  const n=w.requests.length;
  w.control.reply={get reply(){return w.requests.length===n+1?first:'Jó ezt hallani. Lassan kezdeném.';}};
  const next=await w.start('in_person','Igen, én is kívánlak!');
  assert.equal(next.lines.at(-1).text,'Jó ezt hallani. Lassan kezdeném.');
  assert.equal(w.requests.length,n+2);
});

test('a direct invitation to touch is different from an unanswered proposal and from an unrelated later',()=>{
  const check=(text,event)=>approachTurn({event,history:[],text,playerTurn:true});
  const open={kind:'intimacy',state:'offered',answer:'offered'};
  assert.equal(check('Ölelj át, kérlek.',open),null);
  assert.equal(check('Most már megcsókolhatsz.',open),null);
  assert.equal(check('Később.',{kind:'challenge'}),null);
  assert.equal(check('A vonatot majd később nézem meg.',null),null);
  const wait=check('Van még valami, amit el akarsz mondani?',open);
  assert.ok(crossesPace(wait,'*Megcsókollak.*'));
  for(const s of ['*Az ablakból kinézve megérintem a saját vállam.*','*Magamhoz húzom a széket.*',
    '*Nem érek hozzád.*','*A kezedet nézem.*','*Közelebb lépek az ablakhoz.*','Megfoghatom a kezed?']){
    assert.equal(crossesPace(wait,s),false,s);
  }
});

test('a quiet observation after requesting silence only shows what he does',async t=>{
  const w=await meeting(t);
  const chat=await w.open();
  await w.turn(chat,'Én most egy kis csendre vágyom. Maradnál velem?');
  w.control.reply={reply:'*Odébb húzom a széket.* Hát, ha csend kell, akkor azt is megadom.'};
  const c=await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'observe'});
  assert.equal(c.lines.at(-1).text,'*Odébb húzom a széket.*');
  assert.match(w.requests.at(-1).system,/Palor csendet kért/u);
  w.control.reply={reply:'Persze, beszéljünk.'};
  assert.equal((await w.turn(c,'Beszéljünk mégis.')).lines.at(-1).text,w.control.reply.reply);
});

for(const line of ['Még nem döntöttem el. Mi lenne, ha sétálnánk egyet?','Én is szeretném, de ma csak beszélgessünk.','Inkább majd később, jó?']){
  test('a change of pace persists through two silent turns: '+line,async t=>{
    const w=await meeting(t),chat=await w.open();
    w.control.reply={reply:'Rendben, ráérünk.',beat:'talk',intimate:true};
    let c=await w.turn(chat,line);
    assert.equal(c.mode,'normal');
    for(let i=0;i<2;i++){
      c=await w.lead(c);
      assert.match(w.requests.at(-1).user,/érintés nélkül/u);
      assert.equal(c.mode,'normal');
    }
  });
}
