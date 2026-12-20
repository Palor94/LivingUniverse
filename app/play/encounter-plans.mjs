// Private, conversation-local directions. Only witnessed words become history.
import {scale01,draw} from '../wants.mjs';

const paths={
  attention:['attachment','Figyeld meg, mi esik jól neki, ajánlj egy közös percet.', 'Egy lassú mozdulattal jelezd, hogy még maradnál.','Ha érdeklődik, térj vissza egy valóban közös részletre.'],
  challenge:['recognition','Játékos kihívással próbáld magadra vonni a figyelmét.','Kínálj játékos szerepcserét, és hagyd neki a döntést.','Adj tétet a saját vállalásodnak, vagy ajánlj visszavágót.'],
  lead:['autonomy','Legyen egy saját javaslatod az itt elérhető lehetőségekből.','Mutasd meg, hogyan vezetnél, és hagyj időt a válaszára.','Vidd tovább a vállalt részedet, ne szervezz a nevében.'],
  company:['extraversion','Adj alkalmat a többieknek is egymáshoz fordulni.','Fordulj egy másik jelenlévő felé a saját ötleteddel.','Vedd fel egy társad ténylegesen elhangzott gondolatát.'],
  discovery:['openness','Keress új oldalát annak, amit itt együtt kipróbálhatnátok.','Változtass a saját kezdeményezéseden az ismert ízlésed szerint.','Mutass egy szokatlan, de ideillő folytatást.']
};
const temper={
  attention:'Egy személyes gesztussal jelezhetsz, anélkül, hogy számon kérnél bármit.',
  challenge:'Próbálhatsz saját kihívással előállni, a másikat ne minősítsd.',
  lead:'Mondd ki röviden, te mit szeretnél, vagy folytasd a saját dolgodat.',
  company:'Kezdj valamit azokkal, akik tényleg itt vannak.',
  discovery:'Válassz saját, új programot, ha a körülmények megengedik.'
};
export function planFor(person,{day,place,group=false,previous,signal='',scores={}}){
  const options=Object.keys(paths).filter(k=>group||k!=='company');
  const profile=person.profile;
  const score=k=>(scale01(profile,paths[k][0])??.5)+
    (k==='attention'&&scores.trust>0?.09:0)+draw([person.id,day,place,k].join('|'))*.14;
  options.sort((a,b)=>score(b)-score(a));
  const old=previous?.day===day&&previous?.place===place&&options.includes(previous?.path)?previous:null;
  // A change of direction is not an enduring opinion about Palor.
  const change=/(?:^|[\s,])(?:mégse[m]?|inkább mást|másik ötlet|meggondoltam magam|váltsunk|valami mást)(?=$|[\s,.!?])/iu.test(signal);
  const path=change&&old?options.find(k=>k!==old.path):old?.path||options[0];
  return {day,place,path,turn:change||!old?1:old.turn+1};
}
export function voiceDirection(profile){
  const part=(key,low,high)=>{const n=scale01(profile,key);return n==null?'':n<=.3?low:n>=.7?high:'';};
  return [part('directness','Finom célzással is élhetsz.','Kerekítsd rövidre, mondd ki egyenesen.'),
    part('sarcasm','Hagyd a csipkelődést.','Ha adódik, saját száraz poénnal reagálj.'),
    part('expressiveness','Egy mozdulat elég lehet.','Engedd, hogy a hangodon is hallatszódjon a hangulatod.'),
    part('extraversion','Röviden is felelhetsz.','Ha más is itt van, vond be a szóváltásba.')
  ].filter(Boolean).join(' ');
}
// Shape the delivery of a chosen gesture, without inferring a preference
// or overriding the current pace, role or a stop.
function closeStyle(profile,turn){
  const traits=[
    ['attentiveness','Az ő legutóbbi jelzésére válaszolj egy pontos apró gesztussal.'],
    ['expressiveness','Azt mutasd meg, rajtad mi látszik ebből a pillanatból.'],
    ['directness','Mondd ki röviden, épp mi esik jól neked.'],
    ['sarcasm','Ha belefér a pillanatba, egy saját, csipkelődő félmondat elég.'],
    ['openness','Az ismert ízléseden belül ajánlhatsz egy apró változtatást.']
  ].map(([key,line])=>[scale01(profile,key),line]).filter(([value])=>value>=.7).sort((a,b)=>b[0]-a[0]);
  if(!traits.length)return voiceDirection(profile);
  return traits[(turn-1)%Math.min(2,traits.length)][1];
}
export function encounterPlan(people,{day,place,memo,signal,intimate,observing,goal,guided=false,initiatives={},leavingFor,scores=()=>({})}){
  const state={},directions=[];
  for(const person of people){
    const p=planFor(person,{day,place,previous:memo?.visit_plans?.[person.id],group:people.length>1,signal,scores:scores(person.id)});
    const event=initiatives[person.id];
    state[person.id]=event?{...p,initiative_id:event.id}:p;
    if(event&&!observing&&!intimate&&(p.turn<=2||event.answeringNow||event.interrupted||event.kind==='intimacy'&&['declined','stopped'].includes(event.state))){
      directions.push(person.name+' · '+event.hint+' '+voiceDirection(person.profile));
      continue;
    }
    // The scene already supplied an individual response. Do not assign a second intention.
    if(guided&&!leavingFor&&!observing)continue;
    const hint=observing?'A saját éppen zajló tevékenységedből indulj ki.':paths[p.path][intimate?2:p.turn>1?3:1];
    directions.push(person.name+' · '+hint+' '+(intimate&&!observing?closeStyle(person.profile,p.turn):voiceDirection(person.profile))+(leavingFor&&!leavingFor.includes(person.id)?
      ' A közös indulás javaslatát hallottad, a folytatást nem ismered. '+temper[p.path]:''));
  }
  const action=goal==='evening'?'Szervezz egy következő programot. Az elérhető helyből és időből indulj ki, javaslat után várd meg Palor válaszát.':
    goal==='surprise'?'Lepd meg egy új, hozzád illő ötlettel, csak meglévő szereplőkkel és valós lehetőségekkel.':'';
  return {state,prompt:!directions.length&&!action?'':['SAJÁT SZÁNDÉKOK. Ötlet, nem tény. Palor döntése és tempója az első.',...directions,action].filter(Boolean).join('\n')};
}

export const STEP_LIMIT_USD=.10;
export function checkSequence(body,last,fail){
  if(body.scene_step===undefined)return;
  const s=body.scene_step;
  if(!body.initiative||body.opener||!s||![1,3,5].includes(s.total)||!Number.isInteger(s.number)||s.number<1||s.number>s.total||
     !['continue','evening','surprise'].includes(s.goal)||body.initiative==='observe'&&s.goal!=='continue'||!last||last!==s.anchor)
    throw fail('A jelenet megváltozott. Indíts új lépést az aktuális helyzetből.',409);
}

export function departureReaction(one,person){
  // This man saw the departure only. The destination and later conversation
  // are intentionally not joined, even when both were in the same group.
  const seen=one(`SELECT c.world_day,c.memo_json FROM play_conversations c
    WHERE c.rewound_at IS NULL AND c.status='closed' AND c.mode='group'
      AND EXISTS(SELECT 1 FROM json_each(c.memo_json,'$.witnessed_exit.stayed') WHERE value=?)
      AND NOT EXISTS(SELECT 1 FROM play_conversations newer WHERE newer.rowid>c.rowid
        AND newer.mode<>'group' AND newer.character_id=? AND newer.status='closed' AND newer.rewound_at IS NULL)
    ORDER BY c.rowid DESC LIMIT 1`,person.id,person.id);
  if(!seen)return [];
  const memo=JSON.parse(seen.memo_json),who=memo.witnessed_exit.left.map(id=>one('SELECT name FROM characters WHERE id=?',id)?.name).filter(Boolean);
  if(!who.length)return [];
  const path=memo.visit_plans?.[person.id]?.path;
  return ['AMIT LÁTTÁL ('+seen.world_day+'). Palor elindult más társaságban ('+who.join(', ')+'). Te ott maradtál. A folytatásukat nem láttad. '+
    (temper[path]||'A saját természeted szerint reagálhatsz.')+' Nem biztos, hogy rosszul esett.'];
}
