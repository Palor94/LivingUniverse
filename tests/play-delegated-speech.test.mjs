import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {turnDelivery,easeAddress,varyAction} from '../app/play/dialogue-style.mjs';
import {cadenceHint} from '../app/reply-check.mjs';
import {advanceScene,readScene} from '../app/play/scene-state.mjs';
import {controlPrompt} from '../app/play/intimate-presence.mjs';
import {groupKissInvitation} from '../app/play/group-conversation.mjs';
import {profileText,castProfileTexts} from '../app/profile-prompt.mjs';

test('delegated motion stays in first person, with the addressee kept distinct from the speaker',()=>{
  const lines=['*Bólintok.*','*Megállok.*','*Leülök.* Na Palor, itt jó?'];
  assert.match(cadenceHint(lines),/hagyd önmagában/);
  const handover=cadenceHint(lines,'',{action:true});
  assert.doesNotMatch(handover,/hagyd önmagában/);
  assert.match(handover,/változik/);
  const lead=turnDelivery({own:lines,lead:true});
  assert.match(lead,/második személy/);
  assert.match(lead,/kérdés és felszólítás nélkül/);
  assert.match(lead,/megszólítást/);
  assert.doesNotMatch(lead,/Bólintok|Leülök/);
  assert.doesNotMatch(turnDelivery({own:lines,lead:true,silent:true}),/beszélj|mondanivalód/);
  assert.match(turnDelivery({slower:true}),/saját mozdulatodon/);
  const group=controlPrompt({mode:'partner',group:true,name:'Teszt Béla'}).join(' ');
  assert.match(group,/Teszt Béla kezdeményezzen önállóan/);
  assert.doesNotMatch(group,/hozzád/);
});

test('a gesture-only speaker gets variation cues about his own movement, never an order to speak',()=>{
  const own=['*Lassan bólintok, morajlást hallatok.*'];
  const hint=turnDelivery({own,silent:true,lead:true});
  assert.match(hint,/igével kezdd/);
  assert.match(hint,/előző hangot ne ismételd/);
  assert.doesNotMatch(hint,/mondd|beszélj(?!\p{L})|morajlást/u);
  assert.doesNotMatch(turnDelivery({own:[],silent:true}),/igével kezdd/);
});

test('a direct invitation differs from a fictional or refused act in a group',()=>{
  for(const s of ['Mit szólnátok egy csókhoz?','Csókolj meg!','*Megcsókollak.*','Lenne kedvetek egy csókhoz?'])
    assert.ok(groupKissInvitation(s),s);
  for(const s of ['Ne csókolj meg!','Azt mondta, hogy csókolj meg.','„Megcsókollak.”','Tegnap csókolóztunk.',
    'Szeretem a csókos jeleneteket.','Mit szólnátok egy filmhez?','Nem kérek egy csókot.'])
    assert.ok(!groupKissInvitation(s),s);
});

test('continuation favours the partner without suppressing a real choice, an outing or a pause',()=>{
  const step={number:2,total:3,goal:'continue'};
  const one=turnDelivery({own:['Te mit néznél inkább?'],step,lead:true});
  assert.match(one,/tárgyak maradjanak mellékesek/);
  assert.match(one,/valódi döntése kell, várj/);
  assert.match(one,/Ne válts témát/);
  for(const s of [{...step,number:3},{...step,goal:'evening'},{...step,goal:'surprise'}])
    assert.doesNotMatch(turnDelivery({lead:true,step:s}),/tárgyak maradjanak/);
  assert.doesNotMatch(turnDelivery({lead:false,step}),/tárgyak maradjanak/);
});

test('repeated gesture openings keep pace, meaningful speech, quotations and state evidence',()=>{
  const own=['*Lassan bólintok.*'],silent={silent:true};
  const draft={reply:'*Lassan megérintem a kezed, és óvatosan leülök.*'};
  assert.equal(varyAction(draft,own,silent).reply,'*Megérintem a kezed, és óvatosan leülök.*');
  assert.equal(varyAction(draft,[],silent),draft);
  assert.equal(varyAction(draft,own,{...silent,slower:true}),draft);
  for(const d of [{...draft,__truncated:true},{...draft,flow:[{quote:'Lassan megérintem'}]},
      {reply:'*Lassan érintem meg a kezed, és óvatosan leülök.*'},
      {reply:'*Lassan bólintok.*'},{reply:'*Lassan beszélek.* „Finoman!”'}])
    assert.equal(varyAction(d,own,silent),d);
  const recent=['Mmm, yes. *Mosolygok.*','Mmm... *Bólintok.*'];
  const hum={reply:'Mmm... *Leülök melléd.*'};
  assert.equal(varyAction(hum,recent).reply,'*Leülök melléd.*');
  assert.equal(varyAction(hum,recent.slice(-1)),hum);
  for(const d of [{reply:'Mmm... yes! *Leülök melléd.*'},{reply:'Mmm... *Bólintok.* Wait.'},
      {...hum,arc:{quote:'Mmm'}},{...hum,__truncated:true}])
    assert.equal(varyAction(d,recent),d);
});

test('a first group invitation can receive a personal reply without automatically recording a kiss',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'off'});
  for(const person of [w.a,w.b,w.c]){
    const key='ghost:character:'+person.id;
    const record=JSON.parse(w.app.db.prepare('select value from application_settings where key=?').get(key).value);
    record.values.birth_date=entry('1989-04-04');
    w.app.db.prepare('update application_settings set value=? where key=?').run(JSON.stringify(record),key);
  }
  const chat=await w.start('group','Mit szólnátok egy csókhoz?');
  const req=w.requests.at(-1);
  assert.match(req.user,/közvetlenül csókot kezdeményezett/);
  assert.doesNotMatch(req.system,/nincs benne intim/);
  assert.ok(!chat.lines.some(l=>l.beat==='kiss'));
  assert.ok(!chat.scene_state?.actions?.some(a=>a.act==='csókol'));
});

test('one-to-one address edits preserve the speaker’s action, the first greeting, direct evidence and objections',()=>{
  const own=['*Bólintok.* Basszus Palor, már megint.'];
  const original={reply:'*Az ajtó felé nézek.* Basszus Palor, fussunk inkább.',beat:'talk',flow:[{quote:'Az ajtó felé nézek.'}]};
  const edited=easeAddress(original,own);
  assert.equal(edited.reply,'*Az ajtó felé nézek.* Fussunk inkább.');
  assert.equal(edited.flow,original.flow);
  assert.equal(easeAddress(original,[]),original);
  assert.equal(easeAddress({reply:'Ezt régóta akartam, Palor.'},own).reply,'Ezt régóta akartam.');
  assert.equal(easeAddress({reply:'Hát Palor, ilyet még sose láttam.'},own).reply,'Hát, ilyet még sose láttam.');
  for(const sample of [{...original,flow:[{quote:'Palor, fussunk inkább.'}]},{...original,__truncated:true},
    {reply:'Nem megyek haza, Palor.'},{reply:'Palor, ne csináld ezt.'},{reply:'*Felállok.* Palor, állj meg.'},
    {reply:'„Palor, menjünk most haza.”'},{reply:'Palor, ez?'},{reply:'*Szólok Palornak.*'},
    {reply:'Palor az én társam.'},{reply:'*Megállok.* Most azonnal várj, Palor.'}]){
    assert.equal(easeAddress(sample,own),sample);
  }
});

test('a gesture the partner already heard stays in history but cannot force the next private turn to answer it again',()=>{
  const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Aladár'}];
  const advance=(state,turnId,lines)=>advanceScene(state,{turnId,cast,lines,body:null}).state;
  const first=advance(readScene(null,cast),'first',[{id:'p',text:'*Megcsókollak.*'},{id:'a',text:'Hűha.'}]);
  assert.ok(first.reactions.some(r=>r.status==='pending'&&r.to==='a'));
  const old=structuredClone(first);
  const next=advance(first,'preview',[]);
  assert.deepEqual(first,old);
  assert.equal(next.reactions.length,0);
  const fresh=advance(first,'preview',[{id:'p',text:'*Átölellek.*'}]);
  assert.ok(fresh.reactions.some(r=>r.status==='pending'&&r.to==='a'&&r.turn_id==='preview'));
  const open=advance(readScene(null,cast),'first',[{id:'p',text:'Ölelj át!'},{id:'a',text:'Egy pillanat.'}]);
  assert.ok(advance(open,'preview',[]).requests.some(r=>r.status==='open'));
});

test('voice, rules and the authored profile survive omitting line samples from active dialogue',()=>{
  const p={template:{fields:['play_voice','play_rules','play_lines'].map(id=>({id,label:id,type:'text'}))},
    values:{play_voice:entry('HANG'),play_rules:entry('SAJÁT SZABÁLY'),play_lines:entry('MINTAMONDAT')}};
  const original=structuredClone(p);
  assert.match(profileText(p),/MINTAMONDAT/);
  assert.match(castProfileTexts([p]).texts[0],/MINTAMONDAT/);
  for(const text of [profileText(p,{dialogue:{omitSamples:true}}),castProfileTexts([p],{omitSamples:true}).texts[0]]){
    assert.match(text,/HANG/);assert.match(text,/SAJÁT SZABÁLY/);assert.doesNotMatch(text,/MINTAMONDAT/);
  }
  assert.deepEqual(p,original);
});

test('a delegated step after repeated address saves one clean line and costs just one model request',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'auto'});
  w.control.reply={reply:'*Bólintok.* Na Palor, ennek örülök.',beat:'kiss'};
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'De jó itt.'});
  await w.call('/api/play/conversations/'+chat.id+'/control',{mode:'partner',expected_line_id:chat.lines.at(-1).id,expected_mode:'mutual'});
  const before=w.requests.length;
  w.control.reply={reply:'*Elmosolyodom.* Na Palor, ez remek lesz.',beat:'kiss'};
  const next=await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead'});
  assert.equal(w.requests.length,before+1);
  assert.equal(next.lines.at(-1).text,'*Elmosolyodom.* Ez remek lesz.');
  assert.equal(next.control_mode,'partner');
  const reload=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(reload.lines.at(-1).text,next.lines.at(-1).text);
});

test('a gesture-only lead varies the opening locally while the first action and pace stay intact',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'auto'});
  const key='ghost:character:'+w.a.id;
  const profile=JSON.parse(w.app.db.prepare('select value from application_settings where key=?').get(key).value);
  profile.values.speech=entry('Nem beszél: mozdulatokkal, kézjelekkel fejezi ki magát.');
  w.app.db.prepare('update application_settings set value=? where key=?').run(JSON.stringify(profile),key);
  w.control.reply={reply:'*Lassan bólintok.*',beat:'talk'};
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'Most te jössz.'});
  const prior=chat.lines.at(-1);
  const before=w.requests.length;
  w.control.reply={reply:'*Lassan közelebb hajolok hozzád, és óvatosan megfogom a kezed.*',beat:'talk'};
  const next=await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead',
    scene_step:{number:1,total:3,goal:'continue',anchor:prior.id}});
  assert.equal(w.requests.length,before+1);
  assert.match(w.requests.at(-1).user,/tárgyak maradjanak mellékesek/);
  assert.equal(next.lines.at(-2).text,'*Lassan bólintok.*');
  assert.equal(next.lines.at(-1).text,'*Közelebb hajolok hozzád, és óvatosan megfogom a kezed.*');
});
