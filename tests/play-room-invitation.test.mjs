import test from 'node:test';
import assert from 'node:assert/strict';
import {roomAccepted,roomKind,roomOffer} from '../app/play/room-invitation.mjs';

const room=(id,label)=>Object.freeze({id,label,kind:roomKind(label)});
const shower=room('s','Férfi zuhanyzó'),bath=room('b','Fürdőszoba'),kitchen=room('k','Konyha');
const targets=[shower,bath,kitchen];

test('a direct invitation identifies the reachable shower without interpreting the gestures',()=>{
  for(const line of [
    'Na menjünk be a zuhanyzóba', '*Az ajtóra mutatok.* Na, menjünk be a zuhanyzóba! *Várok.*',
    'Gyere velem zuhanyozni.', 'Gyere, menjünk be a zuhany alá, jó?', 'Bejössz velem a zuhanyzóba?',
    'Melegem van. Tusoljunk le együtt!', 'Irány a zuhanyzó!', 'Na, menjünk be a férfi zuhanyzóba. Benne vagy?',
    'Van kedved együtt zuhanyozni?', 'Jössz velem a zuhany alá?', 'Lezuhanyozunk együtt?',
    'Van kedved egy közös zuhanyhoz?', 'Vegyünk egy gyors zuhanyt!', 'Mit szólnál egy közös zuhanyhoz?',
    'Lassan indulnék. Atmegyunk a zuhanyzoba?', 'Menjunk be a zuhanyzoba. Jossz?'
  ])assert.deepEqual(roomOffer(line,targets),{...shower,shower:true},line);
});

test('a shower in the bathroom is distinct from merely visiting the bathroom',()=>{
  assert.deepEqual(roomOffer('Gyere velem zuhanyozni!',[kitchen,bath]),{...bath,shower:true});
  assert.deepEqual(roomOffer('Menjünk be a fürdőbe zuhanyozni.',targets),{...bath,shower:true});
  assert.deepEqual(roomOffer('Menjünk be a fürdőbe egy gyors közös zuhanyra!',targets),{...bath,shower:true});
  assert.deepEqual(roomOffer('Gyere velem a fürdőbe, vegyünk egy zuhanyt!',targets),{...bath,shower:true});
  assert.equal(roomOffer('Menjünk át a fürdőszobába!',targets),bath);
  assert.equal(roomOffer('Jössz velem a fürdőbe?',targets),bath);
  assert.equal(roomOffer('Gyere a zuhanyzóba!',[kitchen]),null);
  assert.equal(roomOffer('Gyere a zuhanyzóba!',[bath,room('b2','Másik fürdő')]),null);
  assert.equal(roomOffer('Gyere a zuhanyzóba!',[...targets,room('s2','Kerti zuhanyzó')]),null);
  assert.deepEqual(roomOffer('Gyere a férfi zuhanyzóba!',[...targets,room('s2','Kerti zuhanyzó')]),{...shower,shower:true});
});

test('a visit from the briefing room to the medical room follows local terminology in either direction',()=>{
  const medical=room('m','Orvosi szoba'),briefing=room('r','Referáló');
  assert.equal(medical.kind,'medical');
  assert.equal(briefing.kind,'briefing');
  for(const line of ['Menjünk át az orvosiba!', 'Na gyere velem az orvosi szobába.', 'Átjössz velem a dokiszobába?',
    'Gyere, menjünk vissza az orvosiba.', 'Menjünk át a referálóból az orvosi szobába.',
    'Gyere át velem az orvosiba, ott nem zavar senki.', 'Bejössz velem az orvosiba, hogy kettesben lehessünk?',
    'Átjössz velem az orvosiba? Ott nem fog senki zavarni.', 'Menjünk át az orvosiba. Ott nyugodtabban beszélhetünk.']){
    assert.equal(roomOffer(line,[medical,shower]),medical,line);
  }
  assert.equal(roomOffer('Menjünk vissza a referálóba.',[briefing,shower]),briefing);
  assert.equal(roomOffer('Menjünk az orvosi szobába vagy a zuhanyzóba?',[medical,shower]),null);
  assert.equal(roomAccepted('Igen, menjünk át az orvosi szobába.',medical),true);
  assert.equal(roomAccepted('Igen, menjünk a referálóba.',medical),false);
});

test('Hungarian room labels and directional cases resolve to the original target',()=>{
  for(const [kind,label,line] of [
    ['bedroom','Hálószoba','Menjünk át a hálóba!'],
    ['living','Nappali','Gyere be velem a nappaliba.'],
    ['kitchen','Konyha','Jössz velem a konyhába?'],
    ['sauna','Finn szauna','Bejössz a szaunába?'],
    ['locker','Férfiöltöző','Gyere az öltözőbe.'],
    ['terrace','Terasz','Menjünk ki a teraszra.'],
    ['pool','Medence','Menjünk be a medencébe!'],
    ['other','Privát kabin','Gyere velem a privát kabinba!']
  ]){
    const target=room('x',label);
    assert.equal(target.kind,kind,label);
    assert.equal(roomOffer(line,[target,bath]),target,line);
  }
  assert.equal(roomKind('Szauna – Folyosó'),'other');
  assert.equal(roomKind('Lakás - Fürdőszoba'),'bath');
  assert.equal(roomKind('Zuhanyzó előtti folyosó'),'other');
});

test('a quote, future plan, hypothetical, refusal or another question cannot make a plain yes move Palor',()=>{
  for(const line of [
    '', '*Menjünk be a zuhanyzóba.*','*Gyere velem zuhanyozni!* Melegem van.',
    '„Menjünk be a zuhanyzóba!”','Azt mondta: "Gyere velem zuhanyozni."', 'Azt mondtad, menjünk be a zuhanyzóba.',
    'Azt kérdezted, hogy menjünk be a zuhanyzóba?', '(Menjünk be a zuhanyzóba.)',
    'Láttad a zuhanyzót?', 'A zuhanyzóban jó meleg van.', 'A zuhanyzó mellett beszélgessünk.',
    'Gyere a zuhanyzó elé!', 'Te mész egyedül a zuhanyzóba.', 'Megyek a zuhanyzóba.',
    'Talán menjünk a zuhanyzóba?', 'Ha van kedved, gyere a zuhanyzóba.', 'Ne menjünk a zuhanyzóba!',
    'Nem kell, hogy a zuhanyzóba gyere.', 'Később menjünk a zuhanyzóba!', 'Menjünk majd zuhanyozni.',
    'Menjünk be a zuhanyzóba öt perc múlva.', 'Menjünk be a zuhanyzóba, ott nem akarok maradni.',
    'Menjünk be a zuhanyzóba vagy a konyhába?', 'Gyere a zuhanyzóba, aztán menjünk a konyhába!',
    'Menjünk a zuhanyzóba. Kérsz egy sört?', 'Menjünk a zuhanyzóba, kérsz egy sört?',
    'Menjünk a zuhanyzóba és kérsz egy sört?', 'Kérsz egy sört? Menjünk a zuhanyzóba?',
    'Menjünk a konyhába. Menjünk be a zuhanyzóba!', 'Menjünk a zuhanyzóba. Vagy inkább maradjunk?'
  ])assert.equal(roomOffer(line,targets),null,line);
});

test('a privacy suggestion is an answer only in the context of a direct question about where to go',()=>{
  const place=room('office','Orvosi szoba');
  assert.equal(roomOffer('Az orvosiban akarlak megcsókolni. Jössz velem?',[place]),place);
  assert.equal(roomOffer('Az orvosi szobában folytassuk.',[place]),place);
  assert.equal(roomOffer('Az orvosiban akarlak megcsókolni.',[place]),null);
  assert.equal(roomOffer('Holnap az orvosiban folytassuk. Jó?',[place]),null);
  for(const sentence of ['Orvosi szobában kettesben lennénk.','Az orvosi szoba kettesben jobb, ott nem zavar senki.']){
    assert.equal(roomOffer(sentence,[place],'Hol lehetnénk kettesben?'),place);
    assert.equal(roomOffer(sentence,[place],'Hogy vagy?'),null);
  }
  assert.equal(roomOffer('Kérsz egy kávét? Az orvosiban kettesben lennénk.',[place],'Hová menjünk?'),null);
  assert.equal(roomOffer('Az orvosiban kettesben lennénk.',[place,room('other','Orvosi szoba')],'Hol legyünk?'),null);
});

test('an echo about heat or an explanation about cooling off does not obscure the final shower invitation',()=>{
  for(const line of ['Tényleg meleged lett? Nekem is. Gyere velem a zuhanyzóba.',
    'Jól esne felfrissülni, mi? Gyere, menjünk a zuhanyzóba, együtt lehűlünk ott.',
    'Menjünk át a zuhanyzóba közös zuhanyra, hogy lehűljünk.']){
    assert.equal(roomOffer(line,targets)?.shower,true,line);
  }
  assert.equal(roomAccepted('*Megrázom a fejem.* Igen.',shower),false);
});

test('a clear assent is required even with an outstanding invitation',()=>{
  const offer=roomOffer('Menjünk a zuhanyzóba!',targets);
  for(const line of ['Igen.', 'Menjünk!', 'Rendben!', 'Oké, menjünk be!', 'Jó ötlet!', 'Benne vagyok.',
    'Persze, megyek veled.', 'igen, menjünk', '*Bólintok.* Igen!', 'Követlek.', 'Igen, menjünk be a zuhanyzóba!'])
    assert.equal(roomAccepted(line,offer),true,line);
  for(const line of ['', 'Talán.', 'Nem.', 'Igen?', 'Igen, de maradjunk.', 'Igen, de előbb várj.',
    'Menjünk majd.', 'Igen, csak ne most.', 'Igen, viszont a konyhába.', 'Inkább mégsem.', 'Igen a sörre.',
    '„Igen.”','*Igen.*', '*Nem indulok el.* Igen!', 'Igen, de ne vetkőzzünk.', 'Menjünk a konyhába.'])
    assert.equal(roomAccepted(line,offer),false,line);
  assert.equal(roomAccepted('Igen.',null),false);
});
