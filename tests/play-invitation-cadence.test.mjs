import {test} from 'node:test';
import assert from 'node:assert/strict';
import {featuredIds} from '../app/public/play-featured-cast.js';
import {invitationStyle,personalExchange} from '../app/play/featured-invitations.mjs';
import {chooseInvitationLine,desireExchange} from '../app/play/desire.mjs';
import {adaptInvitation} from '../app/play/invitation-language.mjs';

const traits=['attachment','directness','bluntness','sarcasm','autonomy','openness','attentiveness',
  'expressiveness','security','recognition','play_voice','speech'];
const men=traits.map((key,i)=>({id:'synth-'+i,profile:{values:{[key]:{value:i===10?'Szűkszavú.':i===11?'Halkan beszél.':9}}}}));
const authors=featuredIds.map((id,i)=>({id,profile:men[i%men.length].profile}));
const steps=['hold','kiss','lead','follow','ask','play','privacy','slow','touch'];
const contexts=[{},{returning:true},{returning:true,venue:'pub'},{scores:{resentment:1}},
  ...steps.map(step=>({own:{wish:'desire',step}})),...steps.map(step=>({deferred:{step}}))];

function visit(man,context,recent,i){
  const actor={...man,privateLeisure:!context.venue};
  const req={actor,profile:man.profile,actorId:actor.id,targetId:'p',seed:man.id+'|'+i,
    venue:'home',recent,...context};
  return adaptInvitation({...req,kind:'intimacy',words:personalExchange(req,desireExchange(req)),privateLeisure:actor.privateLeisure});
}

for(const [kind,cast] of [['generated',men],['authored',authors],
  ['English',[{id:'english',profile:{values:{speech:{value:'Csak angolul beszél, udvarias.'}}}}]]]){
  test('each local invitation makes one ask per decision – '+kind,()=>{
    for(const man of cast){
      const style=invitationStyle(man.id,man.profile);
      assert.equal(style.ordinary.match(/\?/gu)?.length,1,style.ordinary);
      for(const context of [...contexts,{moment:{actorId:man.id,targetId:'p',kind:'you',line:'confirmed'}}]){
        const recent=[];
        for(let i=0;i<6;i++){
          const row=visit(man,context,recent,i);
          for(const text of [row.gesture,row.followup])assert.equal(text.match(/\?/gu)?.length,1,text);
          recent.unshift(row);
        }
      }
    }
  });
}

test('a nickname can color a public invitation without immediately repeating it after acceptance',()=>{
  const names=/\b(?:Palorka|Palor|tesó|doktorkám|doktor úr|kollégám)(?!\p{L})/giu;
  for(const man of authors){
    const recent=[];
    for(let i=0;i<9;i++){
      const row=visit(man,{venue:'pub'},recent,i);
      const spoken=[row.gesture,row.followup].join(' ');
      assert.ok((spoken.match(names)||[]).length<=1,spoken);
      recent.unshift(row);
    }
  }
});

test('a different preamble does not earn the same question another turn when an alternative fits',()=>{
  const recent=[{gesture:'Lehalkítja a hangját. „Most én jövök. Benne vagy?”'}];
  for(let i=0;i<24;i++){
    const ask=chooseInvitationLine(['Nekem tetszik. Benne vagy?','Volna kedved hozzá?'],String(i),recent,'gesture');
    assert.match(ask,/Volna kedved hozzá/u);
  }
  // The chosen step is authoritative even when every variant shares an ending.
  assert.ok(chooseInvitationLine(['Akkor most. Benne vagy?'],'single',recent,'gesture'));
});
