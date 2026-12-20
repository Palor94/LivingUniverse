import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profileText} from '../app/profile-prompt.mjs';
import {dialogueWindow,momentLines} from '../app/play/dialogue-context.mjs';

function profile(values){
  const fields=Object.entries(values).map(([id,v])=>({id,label:id,source:id,
    type:typeof v==='number'?'scale':'text',max:10}));
  return {template:{fields},values:Object.fromEntries(Object.entries(values).map(([id,value])=>[id,{value}]))};
}

test('direct dialogue keeps the role and a relevant late passage without broadening field access',()=>{
  const filler='Hosszú leírás egy korábbi munkanapról. '.repeat(22);
  const p=profile({play_voice:'Saját hang',speech:'Rövid kérdések. '+filler,goals:'A verseny.',identity:'Kertész.',
    personality:'Türelmes.',appearance_summary:'Ősz.',autonomy:9,origin:'META_ONLY',secrets:'FOR_OWNER_ONLY',
    intimacy:'PRIVATE_FIELD',weekly_routine:filler+'Szombatonként a vásárcsarnokba jár.',
    ...Object.fromEntries(Array.from({length:20},(_,i)=>['extra'+i,filler]))});
  const dialogue={text:'Szombatonként mikor vagy a vásárcsarnokban?'};
  const short=profileText(p,{dialogue});
  assert.ok(short.length<=3600&&short.length<profileText(p).length/2);
  for(const key of ['Saját hang','Rövid kérdések','verseny','9/10','Kertész','Türelmes','Ősz','vásárcsarnokba jár'])assert.ok(short.includes(key),key);
  assert.doesNotMatch(short,/META_ONLY|FOR_OWNER_ONLY|PRIVATE_FIELD/);
  const privateText=profileText(p,{explicit:true,secrets:true,dialogue});
  assert.match(privateText,/PRIVATE_FIELD/);
  assert.match(privateText,/FOR_OWNER_ONLY/);
  assert.doesNotMatch(privateText,/META_ONLY/);
  assert.equal(profileText(p,{use:'agent',dialogue}),profileText(p,{use:'agent'}));
  assert.equal(profileText(p,{use:'group',dialogue}),profileText(p,{use:'group'}));
});

test('short dialogue cards stay intact, accepted empty values stay empty',()=>{
  const p=profile({identity:'',goals:'Egy terv.',extraversion:0});
  p.legacy={identity:'OLD_VALUE'};
  const direct=profileText(p,{dialogue:{text:'Honnan jöttél?'}});
  assert.equal(direct,profileText(p));
  assert.doesNotMatch(direct,/OLD_VALUE/);
  assert.match(direct,/0\/10/);
  assert.equal(profileText(null,{dialogue:{}}),'');
});

test('use the shorter window only when the summary covers the gap, keeping guests and silent turns together',()=>{
  const history=Array.from({length:10},(_,i)=>[
    i%2?{speaker:'palor',text:'Kérdés'}:{speaker:'actor',text:'Kezdés',turn_start:true},
    {speaker:'guest',text:'Megjegyzés'},{speaker:'actor',text:'Válasz'}
  ]).flat();
  assert.deepEqual(dialogueWindow(history,{lines:20},false),history);
  assert.deepEqual(dialogueWindow(history,{text:'Első rész',lines:14},false),history);
  assert.deepEqual(dialogueWindow(history,{text:'Első rész',lines:15},false),history.slice(15));
  assert.deepEqual(dialogueWindow(history,null,true),history.slice(12));
  history.at(-1).text='x'.repeat(8000);
  assert.deepEqual(dialogueWindow(history,null,false),history);
  history.at(-1).text='x'.repeat(19000);
  assert.deepEqual(dialogueWindow(history,null,false),history.slice(-3));
});

test('recent moments preserve the latest line, topic and chronology without duplicates',()=>{
  const lines=['Az útvonal balra vezet.','1','2','3','2','4','Most értem haza.'];
  assert.deepEqual(momentLines(lines,'Ismered az útvonalat?'),[lines[0],'2','4',lines.at(-1)]);
});
