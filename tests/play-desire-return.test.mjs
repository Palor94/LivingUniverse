import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adultCastMember,desireExchange} from '../app/play/desire.mjs';

const profiles=['attachment','directness','bluntness','sarcasm','autonomy','openness','attentiveness',
  'expressiveness','security','recognition'].map(key=>({[key]:9})).concat([{play_voice:'Szűkszavú.'},{speech:'Halkan beszél.'}])
  .map(fields=>({values:Object.fromEntries(Object.entries({...fields,secrets:'PRIVATE',identity:'PRIVATE'}).map(([k,value])=>[k,{value}]))}));
const base={actorId:'a',targetId:'p',seed:'shore-12'};
const moment={actorId:'a',targetId:'p',kind:'you',line:'PRIVATE'};
test('Hungarian adult self-descriptions, past years and family members are distinct from a current age',()=>{
  const eligible=(identity,extra={})=>adultCastMember('a',{values:Object.fromEntries(Object.entries({identity,...extra})
    .map(([k,value])=>[k,{value}]))},'2026-12-19');
  const records=[
    'Családi háttér és felnövekedés: Meglévő: Példa, magyar férfi, 32 éves fiktív férfi. Kamaszként sportolt.',
    '- Kor: kb. 40 (kitalált felnőtt)\n- Gyerekkor: régebben a gyerekkora volt a témája.',
    '- Kor: kb. 48 (kitalált felnőtt)\n- Gyerekkor: szerette a focit.\n- Család: apa és három gyerek él együtt. A gyerekei, akikről mesélt.',
    '22 éves, gyerekkora óta szeret írni.',
    'Nem: férfi. Kor: 24 év. Gyerekként szívesen játszott.',
    '[Kánon] Példa Pál 53 éves, erős férfi; két felnőtt gyereke van, a gyerekek már elköltöztek.',
    '[Kánon] Teszt. Felnőtt hím. Ők gyerekkorukban találkoztak.',
  ];
  for(const record of records){
    assert.ok(eligible(record),record);
    for(const text of ['17 éves.','Gyerek.','Kiskorú.','Kamasz.','Kora bizonytalan.','Jelenleg 14 éves.','Életkor: 16.','Ő maga még gyerek.']){
      assert.equal(eligible(record+' '+text),false,text);
      assert.equal(eligible(record,{appearance_detail:text}),false,text);
    }
    assert.equal(eligible(record,{birth_date:'2012-01-01'}),false);
  }
  const history='36 éves (született 1990-ben). 17–31 éves kora között másik városban élt.';
  assert.ok(eligible(history,{birth_date:'1990-02-01'}));
  assert.equal(eligible(history.replace('17–31 éves kora között','17–31 éves'),{birth_date:'1990-02-01'}),false);
  assert.equal(eligible(history.replace('17–31','17–41'),{birth_date:'1990-02-01'}),false);
  for(const record of ['Gyerekként úszott.','- Gyerekkor: vidéken élt.','Az apja 40 éves, ő gyerek.','Ő is kamasz.','17 éves, gyerekkora óta sportol.'])assert.equal(eligible(record),false);
});

test('an estimated birth year alone never establishes age or contradicts a current age',()=>{
  const eligible=(identity,birth_date)=>adultCastMember('a',{values:{identity:{value:identity},birth_date:{value:birth_date}}},'2026-12-19');
  const adult='Példa egy 30 éves fiktív férfi. Gyerekkora nyugodt volt. Csendes gyerek volt, sokat olvasott.';
  const estimate='[Hipotézis] 1995 körül született.';
  assert.ok(eligible(adult,estimate));
  for(const id of ['','Egy felnőtt férfi.',adult.replace('30','17'),adult.replace('30','18'),adult.replace('30','50'),adult+' Gyerek.',adult+' 16 éves.',adult.replace('gyerek volt','gyerek')])assert.equal(eligible(id,estimate),false);
  for(const date of [estimate.replace('1995','2010'),estimate.replace('1995','2008'),estimate+' Bizonytalan.',estimate.replace('1995','1995–2013')])assert.equal(eligible(adult,date),false);
});
test('only an unambiguous canonical adult self-age can replace an explicitly absent birth date',()=>{
  const birth_date='[Kánon] 34 éves felnőtt fiktív férfi. Születési dátuma nincs: a nyilvántartás ezt nem rögzíti.';
  const eligible=(date,fields={})=>adultCastMember('a',{values:Object.fromEntries(Object.entries({birth_date:date,...fields})
    .map(([k,value])=>[k,{value}]))},'2026-12-19');
  assert.ok(eligible(birth_date));
  assert.ok(eligible(birth_date.replace('34','18')));
  for(const date of [birth_date.replace('34','17'),birth_date.replace('34','17–34'),birth_date.replace('[Kánon] ',''),
    birth_date.replace('felnőtt','bizonytalan korú'),birth_date.replace('34','kb. 34'),
    birth_date.replace('fiktív','kiskorú'),birth_date.replace('nincs:','nincs: 2011-03-01,'),
    birth_date.replace('a nyilvántartás ezt nem rögzíti','életkora ismeretlen'),
    '[Becslés] 1980 körül született.','[Kánon] 34 éves felnőtt fiktív férfi.']){
    assert.equal(eligible(date),false,date);
  }
  for(const fields of [{age:16},{gender:'nő'},{identity:'17 éves.'},{appearance_summary:'Age unknown.'},
    {appearance_detail:'Kiskorú.'},{identity:'Életkora bizonytalan.'}])assert.equal(eligible(birth_date,fields),false);
});
test('only an explicitly adult biography can contain a Hungarian childhood heading or reminiscence',()=>{
  const eligible=values=>adultCastMember('a',{values:Object.fromEntries(Object.entries(values)
    .map(([k,value])=>[k,{value}]))},'2026-12-19');
  for(const identity of ['Gyerekként sokat olvasott.','Gyerekkor, későbbi tanulmányok.']){
    assert.ok(eligible({birth_date:'1982-02-01',identity}));
    assert.ok(eligible({identity:'Kor: 35\n'+identity}));
    assert.equal(eligible({identity}),false);
    assert.equal(eligible({age:16,identity}),false);
    assert.equal(eligible({age:36,appearance_detail:identity}),false);
    for(const conflict of ['Gyerek.','Tizenéves kamasz.','17 éves.','Életkor: 16','Kiskorú.','Kora bizonytalan.'])
      assert.equal(eligible({birth_date:'1992',identity:identity+' '+conflict}),false);
  }
});
const cases=[
  ['accepted',{returning:true}],
  ['postponed',{deferred:{step:'slow',gesture:'PRIVATE'}}],
  ['own words',{own:{wish:'desire',step:'follow',quote:'PRIVATE'}}],
  ['shared gesture',{moment}],
  ['hurt',{scores:{resentment:1}}]
];
for(const [context,details] of cases){
  test('the man keeps his own voice on a later invitation and question – '+context,()=>{
    const offers=profiles.map(profile=>desireExchange({...base,profile,...details}));
    for(const field of ['voice','gesture','followup'])assert.equal(new Set(offers.map(o=>o[field])).size,profiles.length,field);
    for(const [index,offer] of offers.entries()){
      const request={...base,profile:profiles[index],...details};
      assert.deepEqual(desireExchange(request),offer);
      let recent=[];
      for(let i=0;i<6;i++){
        const next=desireExchange({...request,recent});
        assert.match(next.gesture,/szeretkez|lefeküd|feküdni/iu);
        assert.match(next.followup,/\?/u);
        assert.doesNotMatch(next.gesture+next.followup,/PRIVATE|lefeküdtünk|szeretkeztünk|csókolóztunk|megígérted/iu);
        if(details.returning)assert.match(next.gesture,/múltkor|legutóbb/iu);
        if(details.deferred)assert.match(next.gesture,/későbbre/iu);
        assert.notEqual(next.gesture,recent[0]?.gesture);
        assert.notEqual(next.followup,recent[0]?.followup);
        recent=[next,...recent.slice(0,1)];
      }
    }
  });
}

test('a proposed step yields to the same pair’s postponement, wish, shared gesture and boundaries',()=>{
  const choose=opts=>desireExchange({...base,profile:profiles[1],planStep:'play',...opts});
  const own={wish:'desire',step:'hold'},deferred={step:'slow'},scores={boundaries:1};
  assert.equal(choose({deferred,own,moment,scores}).step,'slow');
  assert.equal(choose({own,moment,scores}).step,'hold');
  assert.equal(choose({moment,scores}).step,'lead');
  assert.equal(choose({scores}).step,'ask');
  const planned=choose({});
  assert.equal(planned.step,'play');
  for(const other of [{actorId:'b'},{targetId:'b'},{line:null}]){
    assert.deepEqual(choose({moment:{...moment,...other}}),planned);
  }
  for(const planStep of ['PRIVATE','__proto__','toString',null,['lead']]){
    assert.equal(choose({planStep}).step,'kiss');
  }
});

test('a known venue can give the proposal a local detail without displacing a requested pace',()=>{
  for(const [venue,cue] of Object.entries({sauna:/szaun/iu,shore:/part/iu,gym:/edzés|terem/iu,home:/itthon|otthon|lakás/iu,
    truck:/pihenő|kamion/iu,pub:/pult|kocsma|korsó/iu,outdoors:/szabadban|szabad ég|séta|sétál/iu})){
    const offers=Array.from({length:64},(_,i)=>desireExchange({...base,profile:profiles[1],venue,seed:String(i),
      own:{wish:'desire',step:'slow'},planStep:'play'}));
    for(const o of offers){
      assert.equal(o.step,'slow');
      assert.match(o.followup,/lassan|siet|ráérősen/iu);
    }
    assert.ok(offers.some(o=>cue.test(o.followup)),venue);
    assert.ok(offers.some(o=>!cue.test(o.followup)),venue);
  }
  const without=desireExchange(base);
  for(const venue of [null,'PRIVATE','toString','__proto__'])assert.deepEqual(desireExchange({...base,venue}),without);
});

test('a shared plan in the same venue still leaves room for each voice',()=>{
  for(let i=0;i<32;i++){
    const offers=profiles.map(profile=>desireExchange({...base,profile,venue:'sauna',seed:String(i),moment}));
    assert.equal(new Set(offers.map(o=>o.followup)).size,profiles.length);
    for(const o of offers){
      assert.equal(o.step,'lead');
      assert.match(o.followup,/én (?:kezd|vezet)|rám bíznád/iu);
    }
  }
});
