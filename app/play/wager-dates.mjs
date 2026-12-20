import {randomUUID} from 'node:crypto';
import {addDays,SLOTS} from '../world-common.mjs';
import {wagerDateLine} from '../public/play-side-games.js';
import {spoken} from './encounters.mjs';

// The spoken answer is authoritative. Only a clear, unconditional answer to
// this specific question can reserve a slot. The player can always ask again.
export function wagerReply(text,slot,today){
  const line=spoken(text).trim();
  if(/[?]|(?:^|[^\p{L}])(?:talán|majd|lehet|lenne|inkább|helyett|viszont|várj|máskor|máshol|mégsem biztos|holnapután|feltéve|kivéve|szerinte)(?!\p{L})/iu.test(line))return 'unsure';
  if(/(?:^|[^\p{L}])(?:nem|ne|mégsem|mégse|hagyjuk|kihagyom|kiszállok|állj|visszavonom)(?!\p{L})/iu.test(line))return 'declined';
  if(/(?:^|[^\p{L}])(?:de|ha|csak|bár|amennyiben|vagy|esetleg)(?!\p{L})/iu.test(line))return 'unsure';
  const words=line.toLocaleLowerCase('hu').match(/\p{L}+/gu)||[];
  if(words.includes(slot.day===today?'holnap':'ma')||SLOTS.some(s=>s.id!==slot.id&&words.includes(s.label)))return 'unsure';
  return /^(?:igen|persze|jó nekem|jó így|benne vagyok|áll a randi|megbeszéltük|ott leszek|rendben|mehet|oké|örömmel|szívesen|elfogadom)(?=[,.!\s]|$)/iu.test(line)?'accepted':'unsure';
}

export function createWagerDates({one,run,clock,iso,fail,appointments,allowed}){
  function offer(c){
    const now=clock(),slots=[];
    for(let i=now.slot_index+1;i<SLOTS.length*2;i++){
      const day=i<SLOTS.length?now.day:addDays(now.day,1),slot=SLOTS[i%SLOTS.length];
      if(!appointments.booking(c.character_id,day,slot.id))slots.push({day,id:slot.id,label:slot.label});
    }
    const last=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',c.id);
    return slots.length&&last?{slots,based_on:last.id}:null;
  }
  function prepare(body,c,card,nodes){
    const pick=body.wager_date;
    if(!pick||!c||body.conversation_id!==c.id||!card?.date_winner||!card.date||
      Object.keys(body).some(k=>!['conversation_id','text','wager_date','stream','defer_choices'].includes(k))||
      Object.keys(pick).some(k=>!['based_on','node_id','day','slot'].includes(k))||card.date.based_on!==pick.based_on)
      throw fail('A fogadás közben megváltozott. Nyisd meg újra a szkandert.',409);
    const slot=card.date.slots.find(s=>s.day===pick.day&&s.id===pick.slot);
    const node=nodes.find(n=>n.id===pick.node_id&&n.location_id&&!n.archived&&n.placed!==false);
    if(!slot||!node||body.text!==wagerDateLine(node,slot)||!allowed(c.character_id,node))
      throw fail('Válassz ismét helyet és időpontot a szkanderrandihoz.',409);
    const winner=card.date_winner;
    return {winner,slot,location:node.location_id,place:node.path||node.name,request:pick,
      prompt:'SZKANDER UTÁNI RANDI. '+(winner==='palor'?'Palor nyert, te hívod el.':'Te nyertél, Palor hív el.')+
        ' A most írt helyet és időt egyeztetitek. Csak akkor kezdj egyértelmű igennel (például „Igen”, „Áll a randi”, „Ott leszek”), ha pont ezt fogadod el. Másik időpont esetén mondj ellenjavaslatot. A találkozó még nem történt meg.'};
  }
  // Called in the same transaction as the two lines and the undo record.
  function commit(cid,plan,reply,state){
    const {slot,winner,place,location}=plan,k=clock(),answer=wagerReply(reply,slot,k.day);
    const end=result=>({...state,stage:'start',accepted:[],result});
    if(answer==='declined')return end('Most nem beszéltetek meg randit.');
    if(answer!=='accepted'||slot.day<k.day||slot.day===k.day&&SLOTS.findIndex(s=>s.id===slot.id)<=k.slot_index||
       appointments.booking(cid,slot.day,slot.id)||!allowed(cid,{location_id:location})){
      return {...state,stage:'date',result:answer==='accepted'?'Ez az időpont már nem szabad. Egyeztessetek újra.':'Még nincs biztos igen. Egyeztessetek pontosan!'};
    }
    const id=randomUUID(),at=iso();
    run("INSERT INTO play_appointments VALUES(?,?,?,?,?,'accepted',?)",id,cid,location,slot.day,slot.id,at);
    run('INSERT INTO play_dates(appointment_id,created_at) VALUES(?,?)',id,at);
    run('INSERT INTO play_appointment_sources VALUES(?,?,?)',id,'gym_'+winner,at);
    return {...end('Szkanderrandi · '+slot.day+' '+slot.label+' · '+place),booked:id};
  }
  return {offer,prepare,commit};
}

export function wagerArrival(date){
  if(!date||date.met_at||!['gym_palor','gym_partner'].includes(date.source))return '';
  return 'SZKANDERVISSZAVÁGÓ. '+(date.source==='gym_palor'?'Palor nyert, te hívtad el randira.':'Te nyertél, Palor hívott el randira.')+
    ' Ez az a találkozó, amit a szkander után megbeszéltetek. A saját stílusodban felidézheted a fogadást, kérhetsz visszavágót vagy javasolhatsz folytatást.';
}
