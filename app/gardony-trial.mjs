// Authored, isolated playtest. These events are never written into the world catalogue.
import {createHash} from 'node:crypto';
export const revision='gardony-return-1';
export function newTrial(actor){return {revision,actor,base:null,branches:{},feedback:[]};}
export function begin(state,preference){
  if(state.base)throw Error('Az első találkozás már mentve van.');
  if(!['water','quiet'].includes(preference))throw Error('Ismeretlen választás.');
  const base={actor:state.actor,preference,events:[{kind:'first_meeting',place:'Gárdonyi nudi',heardBy:['Palor',state.actor.id],fact:preference==='water'?'Palor a víz mellett szeretett volna maradni.':'Palor csendesebb helyen szeretett volna beszélgetni.'}],day:2};
  state.base={...base,hash:createHash('sha256').update(JSON.stringify(base)).digest('hex')};
  for(const v of ['A','B'])state.branches[v]={baseHash:state.base.hash,step:0,events:[],finished:false};
  return state;
}
export function scene(state,v){
  if(!state.base)return {speaker:'Imre',text:'Szia. Van mellettem hely. A víz felől most kellemesebb a levegő. Te itt maradnál, vagy inkább keresnél egy csendesebb részt?',choices:[['water','A víz mellett maradnék.'],['quiet','Inkább csendesebb helyen beszélgetnék.']]};
  const b=state.branches[v];if(!b)throw Error('Ismeretlen változat.');
  const preferred=state.base.preference==='water'?'a víz mellett':'egy csendesebb helyen';
  if(b.step===0)return {speaker:state.actor.name,text:v==='A'?`Megint itt vagy. Múltkor ${preferred} szerettél volna maradni. Megjegyeztem. Ma is ahhoz van kedved?`:`Örülök, hogy visszajöttél. Múltkor ${preferred} szerettél volna maradni. Most én is választanék: sétáljunk egyet a parton? Vagy ma máshoz van kedved?`,choices:[['same','Jólesik, hogy emlékszel. Maradjunk a múltkorinál.'],['change','Ma inkább sétálnék veled a parton.'],['leave','Most csak köszönni jöttem.']]};
  const choice=b.events[0]?.choice;
  if(b.step===1){
    if(choice==='leave')return {speaker:state.actor.name,text:'Rendben. Jó volt látni. Majd összefutunk, amikor ráérsz.',choices:[['finish','Elköszönök.']]};
    return {speaker:state.actor.name,text:choice==='change'?(v==='A'?'Rendben, induljunk. Attól, hogy múltkor mást választottál, ma még lehet más kedved.':'Akkor menjünk. A múltkori választásodat megjegyeztem, de nem akarom minden alkalommal ugyanazt az estét ismételni.'):(v==='A'?`Akkor maradjunk ${preferred}. Jó, hogy most már nem teljesen ismeretlenül ülünk egymás mellé.`:`Akkor ma a te választásod. Maradjunk ${preferred}. A sétát máskorra tartogatom.`),choices:[['warm','Miattad is volt kedvem visszajönni.'],['curious','Te mire emlékszel leginkább a múltkorról?'],['finish','Most indulok. Találkozzunk máskor is.']]};
  }
  if(b.step===2)return {speaker:state.actor.name,text:b.events[1]?.choice==='warm'?(v==='A'?'Ennek örülök. Én is örültem, amikor megláttalak.':'Na, ezt jó hallani. Akkor legközelebb én keresek nekünk helyet. Aztán majd eldöntöd, tetszik-e.'):`Arra, hogy elmondtad, neked hol lenne jó. Többet ebből még nem tudok rólad. De szívesen megtudnám.`,choices:[['finish','Elteszem ezt a pillanatot, és lezárom a próbát.']]};
  return {speaker:'Játékpróba',text:'Ez a változat véget ért. A másik változat ugyanabból az első találkozásból indul.',choices:[]};
}
export function advance(state,v,choice){
  const b=state.branches[v];if(!b||b.finished)throw Error('Ez az ág nem folytatható.');
  const s=scene(state,v);if(!s.choices.some(([id])=>id===choice))throw Error('Ez a választás most nem érhető el.');
  b.events.push({step:b.step,choice,reply:s.text});
  if(choice==='finish'){b.finished=true;b.step=3;}else b.step++;
  return state;
}
export function resetBranch(state,v){if(!['A','B'].includes(v)||!state.base)throw Error('Ismeretlen ág.');state.branches[v]={baseHash:state.base.hash,step:0,events:[],finished:false};return state;}
export function feedback(state,input){
  if(!state.branches.A?.finished||!state.branches.B?.finished)throw Error('Előbb mindkét változatot fejezd be.');
  if(!['A','B','neither','equal'].includes(input.choice))throw Error('Válassz eredményt.');
  const moment=String(input.moment||'').trim(),next=String(input.next||'').trim();
  if(!moment||moment.length>2000||next.length>2000)throw Error('Írj egy konkrét pillanatot, legfeljebb 2000 karakterben.');
  state.feedback.push({at:new Date().toISOString(),baseHash:state.base.hash,choice:input.choice,moment,next,branches:structuredClone(state.branches)});
  return state;
}
