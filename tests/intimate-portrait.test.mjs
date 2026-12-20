import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {portraitFields,defaultTemplate,validateEntry} from '../app/ghost-profile.mjs';
import {portraitIds,parseTastes,preferenceWeights} from '../app/public/ghost-import.js';
import {profileText,castProfileTexts} from '../app/profile-prompt.mjs';
import {intimateCard} from '../app/intimate-card.mjs';
import {commonTastes,tastes,scale,disposition} from '../app/intimate-portrait.mjs';
import {npcPreferences,npcFit,worldIntimacy,npcPairGuide,relationshipCue} from '../app/world-intimacy.mjs';
import {pairKey} from '../app/world-common.mjs';
import {momentValues} from '../app/play/intimate-presence.mjs';
import {privateWish,personalCue,pairExperience,experienceFrom,offscreenWish,wishStep} from '../app/play/private-wishes.mjs';

const day='2026-11-12';
const record=fields=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,entry(v)]));
const profile=fields=>({template:defaultTemplate,values:record(fields)});
const weighted=(txt,fields)=>profile({weighted_tastes:txt,...fields});
const fit=(a,b)=>npcFit(npcPreferences(a),npcPreferences(b));
const row=(speaker,text,kind='liked',id='c')=>({speaker,text,kind,id,world_day:day});
const rows=[row('palor','Élveztem a csókot.'),row('character','Jólesett a csók.')];

test('15 independent scales and 10 optional text fields can be saved without inventing unknowns',()=>{
  assert.equal(portraitIds.size,25);
  assert.equal(portraitFields.filter(f=>f.type==='scale').length,15);
  for(const field of portraitFields){
    if(field.type==='scale'){
      for(const value of [0,null,5,10])validateEntry(entry(value),field);
      assert.throws(()=>validateEntry(entry(11),field));
    }else if(field.id==='weighted_tastes'){
      for(const level of preferenceWeights)validateEntry(entry('masszázs | '+level+' | adni'),field);
      for(const bad of ['név','masszázs | jó | együtt',' | kedveli | adni','kéz | kizárt | adni\nKéz | kedveli | adni'])
        assert.throws(()=>validateEntry(entry(bad),field));
    }else assert.throws(()=>validateEntry(entry('x'.repeat(301)),field));
  }
  assert.equal(scale(profile({libido:0}),'libido'),-1);
  assert.equal(scale(profile({libido:null}),'libido'),0);
  assert.equal(scale(profile({}),'libido'),0);
  assert.deepEqual(parseTastes(' Ölelés | RAJONG ÉRTE | kapni ').rows,[{tag:'ölelés',weight:5,direction:'kapni'}]);
});

test('direction, strength and rejection change the ranking, even when another field lists the same item',()=>{
  const give=weighted('masszázs | rajong érte | adni'),receive=weighted('masszázs | nagyon szereti | kapni'),
    curious=weighted('masszázs | kíváncsi | kapni'),neutral=weighted('masszázs | közömbös | kapni');
  assert.ok(fit(give,receive).rank>fit(give,curious).rank);
  assert.ok(fit(give,curious).rank>fit(give,neutral).rank);
  assert.equal(fit(give,give).rank,0);
  assert.equal(fit(give,receive).rank,fit(receive,give).rank);
  const closed=weighted('masszázs | kizárt | kapni',{fetishes:'masszázs'});
  assert.equal(commonTastes(tastes(closed),tastes(give)).length,0);
  assert.doesNotMatch(intimateCard(closed,'flirt'),/masszázs/iu);
  assert.match(intimateCard(closed),/Kizárt: masszázs/);
  assert.doesNotMatch(intimateCard(closed),/Fétisek:/u);
  const leather=weighted('bőr | rajong érte | együtt',{fetishes:'bőr'});
  assert.match(intimateCard(leather),/Fétisek: bőr[\s\S]+anyagát[\s\S]+rajong érte/u);
  assert.doesNotMatch(intimateCard(weighted('bőr | közömbös | együtt',{fetishes:'bőr'}),'flirt'),/bőr/u);
  assert.equal(worldIntimacy({intimate:true,summary:'Masszázs.'},['a','b'],id=>id==='a'?closed:give),null);
  const soft=profile({sexual_role:'aktív',role_flexibility:9}),hard=profile({sexual_role:'aktív'});
  assert.equal(fit(hard,hard).rank,-1);
  assert.ok(fit(soft,hard).rank>=0);
});

test('a descriptive interest remains a weak preference and is withdrawn by an explicit empty field',()=>{
  const p=profile({sexuality:'Szereti a játékos közeledést, ahol az egyik vagy a másik vezet. Tempója kényelmes.'});
  const snapshot=JSON.stringify(p);
  assert.deepEqual(tastes(p).preferred.map(x=>x.tag),['játékosság','nyugodt tempó']);
  assert.equal(tastes(p).listed.size,0);
  assert.equal(JSON.stringify(p),snapshot);
  p.values.weighted_tastes=entry('');
  assert.deepEqual(tastes(p).preferred,[]);
  for(const s of ['Nem szereti a masszázst.','Partnere szereti az ölelést.','Szereti a csókot?','Szereti a masszázst vagy a csókot.'])
    assert.equal(tastes(profile({sexuality:s})).preferred.length,0);
});

test('only mutually attested, distinct encounters can raise disclosure, a later boundary takes priority',()=>{
  const p=profile({intimate_hint:'FINOM',intimate_confidence:'BIZALOM',palor_fantasy:'FANTÁZIA',
    intimate_discovery:'ALAKUL',sensitive_touch:'TESTI',palor_attraction:'TEKINTETE'});
  const more=n=>experienceFrom(Array.from({length:n},(_,i)=>rows.map(r=>({...r,id:String(i)}))).flat(),day);
  const cue=(experience,phase='opening',opts={})=>personalCue({profile:p,experience,phase,turn:0,text:'Mire vágysz?',id:'a',day,...opts});
  assert.equal(experienceFrom([...rows,...rows],day).positive,1);
  assert.equal(experienceFrom(rows,day,[{id:'c',tag:'csók'}]).positive,1);
  assert.equal(experienceFrom(rows,day,[{id:'other',tag:'csók'}]).times,2);
  assert.equal(experienceFrom([rows[0],row('character','Jólesett az ölelés.')],day).positive,0);
  assert.equal(experienceFrom([rows[0],row('character','Nem tetszett a csók.')],day).positive,0);
  assert.doesNotMatch(cue(more(0)),/BIZALOM|ALAKUL|FANTÁZIA/);
  assert.match(cue(more(0),'flirt'),/FINOM/);
  assert.match(cue(more(1)),/BIZALOM/);
  assert.match(cue(more(2),'opening',{text:'Milyen fantáziád van?'}),/FANTÁZIA/);
  assert.doesNotMatch(cue(more(1)),/ALAKUL|FANTÁZIA/);
  assert.match(cue(more(3)),/ALAKUL/);
  assert.match(cue(more(3),'building',{slow:true}),/TESTI/);
  assert.doesNotMatch(cue(more(3),'building',{slow:true}),/FANTÁZIA|ALAKUL/);
  assert.equal(cue(more(3),'closed'),'');
  assert.equal(cue(experienceFrom([row('palor','Állj!','limit'),...rows],day)),'');
  for(const s of [profileText(p),profileText(p,{use:'agent',secrets:true}),profileText(p,{explicit:true}),...castProfileTexts([p,p],{explicit:true,intimate:true}).texts])
    assert.doesNotMatch(s,/FINOM|BIZALOM|FANTÁZIA|ALAKUL|TESTI|TEKINTETE/);
});

test('private wishes survive re-opening, rotate, and never provide permission for a message',()=>{
  const p=weighted('csók | kedveli | együtt\nölelés | kedveli | kapni',{palor_fantasy:'REJTETT'});
  const e={positive:3};
  assert.deepEqual(privateWish(p,'a',day,e),privateWish(p,'a',day,e));
  const options=new Set(Array.from({length:28},(_,i)=>privateWish(p,'a','2026-11-'+String(i+1).padStart(2,'0'),e).topic));
  assert.ok(options.has('REJTETT'));assert.ok(options.size>=2);
  assert.equal(privateWish(p,'a',day,{boundary:true}),null);
  assert.equal(wishStep({topic:'csók',direction:'kapni'},'lead'),'ask');
  assert.equal(wishStep({topic:'csók',direction:'adni'},'lead'),'kiss');
  assert.equal(wishStep({topic:'ölelés'},'privacy'),'privacy');
  const fleeting=offscreenWish(()=>[],p,'a',day,false);
  assert.match(fleeting,/ne küldj/);assert.doesNotMatch(fleeting,/REJTETT|ölelés|csók/);
});

test('arousal, fatigue and self-control react to the authored values without assigning a physical role',()=>{
  const sample=n=>momentValues({actor:{id:'a',profile:profile({arousal_speed:n,stamina:n,body_control:n,experimentation:n,libido:n})}},null,false);
  const high=sample(10),low=sample(0);
  assert.ok(high.arousal>low.arousal&&high.desire>low.desire&&high.fatigue<low.fatigue);
  assert.ok(high.restraint>low.restraint&&high.curiosity>low.curiosity);
  assert.match(disposition(profile({dominance:10,sexual_role:'passzív'}),'building'),/vezetsz/);
});

test('own repeated encounters, unreciprocated interest and an actual mutual triangle are distinct',()=>{
  const cast=['a','b','c'].map(id=>({id,profile:profile({})}));
  const known=new Set(['a|b','a|c','b|c'].map(k=>pairKey(...k.split('|'))));
  const intents=cast.map(a=>({id:a.id,wants_to_meet:cast.filter(b=>a!==b).map(b=>b.id)}));
  assert.match(npcPairGuide(cast,known,intents),/Mindhárman/);
  intents[0].wants_to_meet.pop();
  assert.doesNotMatch(npcPairGuide(cast,known,intents),/Mindhárman/);
  const history=()=>[{ids:'["a","b"]'},{ids:'["a","b"]'},{ids:'["a","c"]',pair:'{"phase":"interest","from":"a"}'}];
  const cue=relationshipCue(history,cast[0],new Map([['b','Béla'],['c','Csaba']]),day,'p');
  assert.match(cue,/Béla és te többször/);assert.match(cue,/Csaba felé/);
  assert.doesNotMatch(relationshipCue(history,cast[0],new Map([['c','Csaba']]),day,'p'),/Béla/);
});

test('desktop API, personal conversation, closed pair evidence and rewind use the same live records',async t=>{
  const w=await livingWorld(t),all=(sql,...args)=>w.app.db.prepare(sql).all(...args);
  const url='/api/characters/'+w.a.id+'/ghost',g=await w.call(url);
  const fields={identity:'Nem: férfi. Kor: 34 éves.',dominance:8,weighted_tastes:'ölelés | kedveli | kapni',palor_attraction:'PRIVÁT-JEL',intimate_confidence:'REJTETT'};
  await w.call(url+'/manual',{expected_version:g.version,template_version:g.template.version,expected_legacy:g.legacy,values:record(fields)});
  const refreshed=await w.call(url);
  assert.equal(refreshed.intimate_preview.items[0].direction,'kapni');
  w.control.reply.reply=rows[1].text;
  w.control.summary.pair_notes=rows.map(({speaker,text,kind})=>({speaker,kind,quote:text}));
  const conv=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:rows[0].text});
  assert.match(w.requests.at(-1).user,/PRIVÁT-JEL/);assert.doesNotMatch(w.requests.at(-1).user,/REJTETT/);
  assert.equal(pairExperience(all,w.a.id,day).positive,0);
  await w.end(conv);
  assert.equal(pairExperience(all,w.a.id,day).positive,1);
  assert.equal(pairExperience(all,w.b.id,day).positive,0);
  w.app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run(new Date().toISOString(),conv.id);
  assert.equal(pairExperience(all,w.a.id,day).positive,0);
});
