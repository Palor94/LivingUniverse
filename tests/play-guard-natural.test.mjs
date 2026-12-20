import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareFlow,commitFlow,flowIssues} from '../app/conversation-flow.mjs';
import {ambiguousRequests,validReview} from '../app/conversation-learning.mjs';
import {replyIssues} from '../app/reply-check.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const cast=[{id:'a',name:'Teszt Ádám'},{id:'b',name:'Teszt Bálint'}];
const own=text=>[{id:'a',text}];
const offer=quote=>[{actor_id:'a',intent_id:'new',status:'offered',quote}];
function after(quote,playerText=''){
  const first=prepareFlow({cast});
  const flow=commitFlow(first,offer(quote),own(quote));
  return prepareFlow({cast,memo:{flow},playerText});
}

test('a simple yes or a direct explanation cannot reopen a request through a mistaken flow label',()=>{
  const plan=after('Sétáljunk egyet?','Miért pont most?');
  const id=plan.state.people[0].intents.find(i=>i.status==='offered').id;
  for(const text of ['Hát persze, fiam, ha azt szeretnéd.', 'Igen.', 'Persze, ha akarod.', 'Mert végre kisütött a nap. Ennyi.', 'Mert ma korábban végeztem.']){
    const reply=own('*Bólintok.* '+text);
    for(const intent_id of [id,'new']){
      const raw=[{...offer(text)[0],intent_id}];
      assert.deepEqual(flowIssues(plan,raw,reply),[],text);
      assert.deepEqual(ambiguousRequests(plan,raw,reply),[],text);
      assert.deepEqual(commitFlow(plan,raw,reply).people[0].intents,plan.state.people[0].intents,text);
    }
  }
  for(const quote of ['Igen, gyere.', 'Mert jól jönne a segítséged.', 'Mert kisütött a nap. Jössz?', 'Persze?']){
    assert.equal(flowIssues(plan,[{...offer(quote)[0],intent_id:id}],own(quote)).length,1,quote);
  }
  const closed=commitFlow(plan,[{...offer('Rendben.')[0],intent_id:id,status:'closed'}],own('Rendben.'));
  assert.equal(closed.people[0].intents.find(i=>i.id===id).status,'closed');
});

test('a gesture and an ordinary reply after an offer do not trigger a semantic review',()=>{
  const plan=after('Sétáljunk egyet a fák alatt?');
  for(const text of ['*Közelebb lépek hozzád.*','*Odafordulok hozzád.* Szia.', 'Már hozzászoktam.',
    'Szeretek hozzád járni.', 'Segítek felpakolni.', 'Emlékszem, sokat segítettél.', 'Te?', 'És te?', 'Hogy érted?']){
    assert.deepEqual(ambiguousRequests(plan,[],own(text)),[],text);
  }
});

test('a reciprocal personal question picks up Palor’s topic without asking for the same thing',()=>{
  const plan=after('Jössz velem táncolni?','Mi tetszett meg bennem először?');
  const q='Mi tetszett meg neked először bennem?';
  const reply=own('Az, ahogy a lépéseket számoltad. '+q);
  for(const raw of [[],offer(q)])assert.deepEqual(ambiguousRequests(plan,raw,reply),[]);
  assert.equal(ambiguousRequests(after(q,plan.playerText),[],reply).length,1,'an earlier request for this same answer still counts');
  assert.equal(ambiguousRequests(plan,[],own('A mosolyod. Szeretnél most velem táncolni?')).length,1);
});

test('a real request inside an otherwise harmless turn has a usable actor-bound quote',()=>{
  const plan=after('Segítenél a kert rendbetételében?');
  for(const request of ['Hozz egy lapátot!', 'Segíts a kertben!', 'Most jól jönne a segítséged.','Elférne itt még egy dolgos kéz.']){
    const text='*Odafordulok hozzád.* És te? '+request;
    const [check]=ambiguousRequests(plan,request.startsWith('Elférne')?offer(request):[],own(text));
    assert.deepEqual(check.spans.map(s=>s.text),[request]);
    assert.equal(check.actor_id,'a');
  }
  const [check]=ambiguousRequests(plan,[],own('Figyelj, *felemelem a gereblyét* segíts a kertben!'));
  assert.deepEqual(check.spans.map(s=>s.text),['segíts a kertben!']);
  assert.deepEqual(ambiguousRequests(plan,[],[{id:'b',text:'Segíts a kertben!'}]),[]);
});

test('a gesture or a punctuation change cannot pass review as a replacement for a repeated question',()=>{
  const plan=after('Eljönnél sétálni?'),q='Szeretnél velem sétálni?';
  const checks=ambiguousRequests(plan,[],own(q)),check=checks[0];
  const review=[{actor_id:'a',intent_id:check.prior_ids[0],verdict:'repeated',span_id:check.spans[0].id,quote:q,reason:'Ugyanaz a kérés.'}];
  assert.equal(validReview(checks,review,own(q),own('Szeretnél *felállok* velem sétálni?')),false);
  assert.equal(validReview(checks,review,own(q),own('Szeretnél velem sétálni…')),false);
  assert.equal(validReview(checks,review,own(q),own('Inkább leülök egy kicsit.')),true);
});

test('the exact spoken span retains an ellipsis and a replacement may use a longer word',()=>{
  const plan=after('Segítenél a kertben?'),q='Segíts...';
  const checks=ambiguousRequests(plan,offer(q),own(q+' *Megállok.*')),check=checks[0];
  assert.equal(check.spans[0].text,q);
  const review=[{actor_id:'a',intent_id:check.prior_ids[0],verdict:'repeated',span_id:check.spans[0].id,quote:q,reason:'Kerti segítséget kért.'}];
  assert.equal(validReview(checks,review,own(q),own('Segítséget kaptam. Köszönöm!')),true);
  assert.equal(validReview(checks,review,own(q),own('Kérlek, segíts!')),false);
});

test('HTTP Play keeps the guard quiet on a reciprocal question and accepts one verified repair of a renewed demand',async t=>{
  const w=await livingWorld(t),actor_id=w.a.id;
  await w.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  const first='Nézd ezt a rajzot. Tetszik?',later='Nézd ezt a rajzot...',fixed='Az íveket szeretem a legjobban.';
  w.control.reply={reply:first,flow:[{actor_id,intent_id:'new',status:'offered',quote:first}]};
  const chat=await w.start('in_person','Mit mutatnál?');
  const n=w.requests.length;
  w.control.reply={reply:'*Odafordulok hozzád.* A színe. Mi tetszett meg neked először benne?'};
  await w.turn(chat,'Mi tetszett meg benne először?');
  assert.equal(w.requests.length,n+1);
  Object.defineProperty(w.control,'reply',{get(){
    const user=w.requests.at(-1).user;
    if(!user.includes('SZÁNDÉKELLENŐRZÉS:'))return {reply:later+' *Megfordítom a lapot.*',flow:[{actor_id,intent_id:'new',status:'offered',quote:later}]};
    const [check]=JSON.parse(user.split('Ellenőrzendők: ')[1].split('\nELŐZŐ VÁLTOZAT')[0]);
    return {reply:fixed,intent_review:[{actor_id,verdict:'repeated',intent_id:check.prior_ids[0],span_id:check.spans[0].id,quote:later,reason:'A rajzot már mutatta.'}]};
  }});
  const turn=await w.turn(chat,'Nekem a formája. Neked?');
  assert.equal(w.requests.length,n+3);
  assert.equal(turn.lines.at(-1).text,fixed);
  assert.equal(turn.lines.filter(l=>l.speaker==='palor').length,3);
});

test('a better answer can use the same setting or posture without repeating the earlier sentence',()=>{
  assert.deepEqual(replyIssues('A kávézó mellett megálltam, aztán hazasétáltam a sötét utcán, mert láttam, hogy bezártak.',['A kávézó mellett vártalak.']),[]);
  assert.deepEqual(replyIssues('*Melléd ülök a padra.* Nekem a fák hiányoztak.',['*Melléd ülök a padra.* Téged vártalak.']),[]);
  assert.ok(replyIssues('Nem kell bizonyítanom semmit, melletted nyugodt vagyok.',['Melletted nyugodt vagyok. Végre nem kell bizonyítanom semmit.']).length);
  assert.ok(replyIssues('*Odafordulok.* Maradj még velem a kávézó teraszán.',['*Rád nézek.* Maradj még velem a kávézó teraszán.']).length);
});
