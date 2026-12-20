import test from 'node:test';
import assert from 'node:assert/strict';
import {matchMediaContext,sceneConcepts,sceneRequirements,observationText} from '../app/media-context.mjs';

test('reviewed activities match Hungarian narration independently of background objects',()=>{
  for(const [text,action]of [
    ['Megmosom a kezem.','washing_hands'],['Megtörlöm a hajam.','drying_hair'],['Letérdelek.','kneeling'],
    ['Egymásra nézünk.','looking_at_each_other'],['Megfogom a kezed.','holding_hands'],
    ['Lehúzom a fürdőnadrágom.','undressing'],['Mikrofont fogok.','holding_microphone'],
    ['Kártyázunk.','cards'],['A parton horgászunk.','fishing'],['Leülök és beszélgetünk.','talking'],
    ['Leültök? *Állva megölellek.*','hugging'],['Nem beszélgetünk, hanem napozunk.','sunbathing']
  ]){
    const req=sceneRequirements(text);
    assert.deepEqual(req.required,[action],text);
    assert.equal(matchMediaContext(text,'Könyv a polcon.','',req,[action]).matchesAction,true,text);
    assert.equal(matchMediaContext(text,text,'',req,['reading']).matchesAction,false,text);
  }
  assert.deepEqual(sceneRequirements('Szerelem és sportcipő.').required,[]);
  assert.deepEqual(sceneRequirements('A hálószobában.').required,[]);
  assert.equal(matchMediaContext('A hálószobában.','Ágy a hálószobában.','',sceneRequirements('A hálószobában.'),['sitting']).matchesAction,false);
});

test('a seated scene respects the named furniture and the main activity of the narrated moment',()=>{
  const fits=(text,description,actions)=>matchMediaContext(text,description,'',sceneRequirements(text),actions).matchesAction;
  assert.ok(fits('Leülünk a kanapéra.','A pamlagon ülnek.',['sitting']));
  assert.ok(!fits('Leülünk a kanapéra.','Az ágyon ülnek.',['sitting']));
  assert.ok(fits('A kanapé jó lesz? *Leülünk az ágy szélére.*','Ketten ülnek egy kórtermi ágyon.',['sitting']));
  assert.ok(!fits('Állva beszélgetünk és kártyázunk.','Két férfi beszélget.',['standing','talking']));
  assert.ok(!fits('Kávét iszunk.','Vizet isznak.',['drinking']));
  assert.ok(fits('Kávét iszunk.','Kávéscsészét tartanak.',['sitting','coffee']));
});

test('Hungarian scene matching recognizes actions and word variants without generic camera bonuses',()=>{
  for(const [query,good,bad]of [
    ['Leülök melléd a vonaton, együtt utazunk.','Egy férfi ül a vasúti kocsiban.','Egy férfi arca és felsőteste jól látható.'],
    ['Olvassunk valamit a kanapén.','Könyvet tartva ül a pamlagon.','Teljes alakos férfi egy szobában.'],
    ['Edzés előtt nyújtózom.','Karját a feje fölé emelve nyújt a sportcsarnokban.','Arca jól látható, felsőteste részben a képen van.'],
    ['Megjavítjuk a kocsit.','Két férfi a nyitott motorteret vizsgálja.','Egy férfi ablakon néz ki.'],
    ['Indulok tusolni.','Egy férfi a zuhany alatt mosakszik.','Egy férfi könyvet olvas.']
  ])assert.ok(matchMediaContext(query,good).score>matchMediaContext(query,bad).score,query);
  assert.equal(matchMediaContext('Egy férfi arca jól látható.','Egy férfi felsőteste és arca jól látható.').score,0);
  assert.ok(!sceneConcepts('Nem vonaton ülünk, hanem a kertben.').has('train'));
  assert.ok(sceneConcepts('Nem vonaton ülünk, hanem a kertben.').has('garden'));
});

test('uncertain and rejected observations never supply a scene match; accepted creator corrections do',()=>{
  const raw={scene_details:{environment:{observed_function:{hu:'vasúti kocsi'},uncertain:true},activities:[{id:'a1',activity:{hu:'Könyvet olvas'},position:{hu:'Kanapén ül'},uncertain:false}]},tags:[]};
  const observation=observationText(raw,{fields:{'activity:a1':{state:'rejected'},'position:a1':{state:'accepted',value:{hu:'Kertben ül'}}}});
  assert.ok(!observation.includes('olvas'));assert.ok(!observation.includes('vasúti'));
  assert.ok(observation.includes('Kertben'));assert.ok(!observation.includes('Kanapén'));
});
