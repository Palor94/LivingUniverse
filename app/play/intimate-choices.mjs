import {groupMemoOf,groupIsIntimate,listeningGroup} from './group-conversation.mjs';
import {createHash} from 'node:crypto';

// Each gesture is a player line. Neither the button nor the model's metadata
// can speak on behalf of another man. Only his recorded answer can do that.
const actions=[
  {kind:'near',label:'Közelebb hajolok',text:'*Közelebb hajolok hozzád, és a szemedbe nézek.*',
    cue:'A tekintetre reagálj. Az arcod, a hangod vagy egy apró mozdulat elárulhatja, mire vágysz most.'},
  {kind:'touch',label:'Megérintem',text:'*A kezemet finoman az alkarodra teszem.*',
    cue:'A konkrét érintésből indulj ki. Ha jólesik, jelezd vagy mutasd meg, hová tennéd a kezét.'},
  {kind:'kiss',label:'Csókot kérek',text:'*Az ajkaidra nézek.* Megcsókolhatlak?',
    cue:'Válaszolj a kérdésre a saját hangodon. A kérdésből önmagában még nem történt csók.'},
  {kind:'stay',label:'Maradj így',text:'Így jó. Maradjunk még egy kicsit így.',
    cue:'Tartsátok a jelenlegi testhelyzetet és az érintéseket. Maradj ennél a pillanatnál, új lépés nélkül.'},
  {kind:'you',label:'Te vezetsz',text:'Most te vezess. Mutasd meg, mire vágysz!',
    cue:'Ha vállalod, vedd át a kezdeményezést egy konkrét saját ötlettel. Ne kérdezd vissza, mi legyen. A saját, már ismert ízlésed és az eddigi közös játékotok adjon neki személyes hangot.'},
  {kind:'me',label:'Én vezetek',text:'Most én szeretnélek vezetni. Benne vagy?',
    cue:'Válaszolj arra, hogy Palor vezetne. A következő lépést hagyd meg neki, jelezheted, minek örülnél.'},
  {kind:'reverse',label:'Cseréljünk',text:'Cseréljünk? Most én is kipróbálnám a te helyedben.',
    cue:'A legutóbbi konkrét közös mozdulatból indulj ki. Ha cserélnétek, saját szavaiddal nevezd meg, melyik részt vállalnád át és mit kérsz tőle. Ha nem egyértelmű, kérdezz rá. Csak az eljátszott mozdulat változtathat a testhelyzeten.'},
  {kind:'tease',label:'Próbára teszem',text:'*Vigyorogva a szemedbe nézek.* Aki előbb elneveti magát, elárulja egy vágyát. Állod?',
    cue:'Ha beszállsz, próbáld kizökkenteni egy szemtelen, helyzetbe illő saját poénnal. Csak az veszít, aki tényleg elnevette magát. Palor reakciójáról ő dönt.'},
  {kind:'together',label:'Ti ketten',text:'Most rátok vagyok kíváncsi. Mit csinálnátok szívesen egymással?',
    cue:'A két megszólított egymásnak is válaszoljon. Mindegyikük a saját nevében döntsön. A többiek ettől még nem vesznek részt a mozdulatban.'},
  {kind:'tradition',label:'Legyen a szokásunk',text:'Legyen ez a mi közös szokásunk? Máskor is szívesen visszatérnék hozzá veled.',
    cue:'A felidézett pillanatról döntesz. Szeretnéd máskor is közös szokásként felidézni? Ha igen, mondd ki a saját szavaiddal, hogy máskor is szeretnéd. Most még nem kezdődik el újra.'},
  {kind:'quiet',label:'Csendben lezárom',text:'Most jólesne egy kis csend. Ezt így szeretném lezárni.',
    cue:'A jelenet itt lezárul.'},
  {kind:'again',label:'Újra így?',text:'Emlékszel arra a közös pillanatra? Lenne kedved újra kipróbálni?',
    cue:'Az idézett jelenet kettőtök vagy az itt levő társaság valódi emléke. Mi esne most jól belőle, és mit változtatnál? A régi igen csak a múlté.'}
];
const samePeople=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every(id=>a.includes(id));
const findAction=kind=>actions.find(action=>action.kind===kind);

// A request and an appreciated action are different memories. For actions
// use the existing two-person, first-hand feedback, never a proposal or mood.
const felt={csókol:['kiss','Csók'],ölel:['near','Ölelés'],simogat:['touch','Simogatás'],
  markol:['touch','Szoros fogás'],dörzsöl:['touch','Érintés'],slower:['stay','Lassabb tempó'],
  faster:['faster','Gyorsabb tempó'],szop:['oral','Orális kényeztetés'],nyal:['lick','Nyalás'],behatol:['penetration','Behatolás']};
const proposals=[
  [/^(?:megcsókolhatlak|csókolózzunk|kérhetek egy csókot)\?$/iu,'kiss','Egy csók kérése'],
  [/^(?:(?:át|meg)ölelhetlek|összebújunk|összebújhatunk)\?$/iu,'near','Egy ölelés kérése'],
  [/^(?:megérinthetlek|megsimogathatlak|megfoghatom a kezed)\?$/iu,'touch','Érintés kérése'],
  [/^(?:most )?én vezessek\?$/iu,'me','Ki vezessen?'],
  [/^(?:most )?te vezetsz\?$/iu,'you','Ki vezessen?']
];
function proposal(text,reply,byPartner){
  if(!/^(?:(?:igen|persze|jó|rendben|oké|örömmel|benne vagyok)(?:[,!.]?\s+)?(?:szeretném|szívesen|jöhet|kérlek|akarom)?|szeretném|szívesen|jöhet|akarom)[.!]*$/iu.test(reply.trim()))return null;
  const found=proposals.find(([re])=>re.test(text.trim()));
  if(!found)return null;
  const [,kind,label]=found;
  return [byPartner?({me:'you',you:'me'}[kind]||kind):kind,label];
}
const exchangeFingerprint=(player,partner)=>createHash('sha256').update(JSON.stringify([player,partner])).digest('hex');
const exchangeLines=(m,name)=>{
  const pair=[['Palor',m.text],...m.quotes.map(q=>[name(q.id),q.text])];
  return m.by_partner?pair.reverse():pair;
};

export function positiveAnswer(text,kind){
  if(typeof text!=='string'||text.length>500)return false;
  const spoken=text.replace(/\*[^*]*(?:\*|$)|„[^”]*(?:”|$)|"[^"]*(?:"|$)/gu,' ').trim();
  if(/(?:^|[^\p{L}])(?:nem|ne|de|mégse|mégsem|állj|talán|majd|lenne|volna|inkább|viszont|várj|stop|hagyjuk|elég|ha|kivéve)(?!\p{L})/iu.test(text))return false;
  const yes=/^(?:igen|persze|jó|benne vagyok|örömmel|állom|rendben|akarom|szeretném|imádom|jöhet|ez jó|így jó|nagyon jó|szívesen|oké)(?=[\s.,!]|$)/iu.test(spoken);
  if(kind!=='tradition')return yes&&!spoken.split(/[.!]/u)[0].includes('?');
  // One-off enthusiasm does not make an agreement for future meetings.
  // Recheck stored confirmations under the same rule as newly spoken ones.
  if(/[?？]|(?:^|[^\p{L}])(?:csak|egyszer|egyetlen|egyszeri|utoljára|kérdés|kizárólag|egyelőre|mégis|bizonytalan|esetleg|semmiképp)(?!\p{L})/iu.test(spoken))return false;
  if(/^(?:igen|persze|benne vagyok|örömmel|rendben|szeretném|szívesen|(?:(?:igen|jó|persze|rendben)[,.!]?\s+)?legyen(?: így)?)[.!]*$/iu.test(spoken))return true;
  return (yes||/^legyen\s/iu.test(spoken))&&/(?:^|[^\p{L}])(?:szokásunk|szokásunkká|hagyományunk|máskor is|legközelebb is|ezentúl is|ezután is|rendszeresen)(?!\p{L})/iu.test(spoken);
}

export function installCloseness({one,all,participantsOf,fail}){
  const currentIds=c=>c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id];
  const eligible=(c,memo)=>c?.status==='open'&&!c.rewound_at&&c.channel==='in_person'&&
    memo.intimacy_arc?.phase!=='closed'&&!(c.mode==='group'&&memo.intimacy_arc?.phase==='settling')&&
    (c.mode==='intimate'||c.mode==='group'&&groupIsIntimate(memo,one(`SELECT m.beat FROM play_line_meta m
      JOIN active_play_lines l ON l.id=m.line_id WHERE l.conversation_id=? AND l.created_at>? ORDER BY l.rowid DESC LIMIT 1`,c.id,memo.moved_at||'')?.beat))&&
    !one('SELECT 1 FROM play_guests WHERE conversation_id=? LIMIT 1',c.id);
  const lastId=id=>one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',id)?.id;

  // Store only references in the normal memo. Rewinds, corrections and a
  // change of audience invalidate the link before a quotation can reappear.
  function readMoment(conv,memo,entry,ids){
    if(!samePeople(entry?.audience,ids)||!ids.includes(entry.target_id))return null;
    if(entry.typed){
      if(conv.mode==='group'||ids.length!==1||conv.character_id!==entry.target_id)return null;
      const m=exchange(conv.id,entry.target_id,entry.palor_id,entry.player_id,true);
      if(!m||m.kind!==entry.kind||m.reply!==entry.replies?.[0]||m.signature!==entry.typed||m.by_partner!==entry.by_partner)return null;
      return {id:entry.player_id,kind:m.kind,label:m.label,day:conv.world_day,target_id:entry.target_id,
        text:m.player,quotes:[{id:entry.target_id,text:m.partner}],by_partner:m.by_partner,proposal:m.proposal};
    }
    const action=findAction(entry.kind);
    if(!action||['again','quiet'].includes(action.kind)||!Array.isArray(entry.replies))return null;
    const player=one("SELECT text FROM active_play_lines WHERE conversation_id=? AND id=? AND speaker='palor'",conv.id,entry.player_id);
    if(player?.text!==action.text)return null;
    const group=conv.mode==='group';
    const heard=id=>!group||samePeople(memo.heard?.[id],ids);
    if(!heard(entry.player_id))return null;
    const expected=action.kind==='together'?[entry.target_id,entry.other_id]:[entry.target_id];
    if(expected.length!==entry.replies.length)return null;
    const quotes=[];
    for(const [i,lid] of entry.replies.entries()){
      if(!heard(lid)||!ids.includes(expected[i]))return null;
      const line=one(`SELECT l.text,s.character_id FROM active_play_lines l LEFT JOIN play_line_speaker s ON s.line_id=l.id
        WHERE l.conversation_id=? AND l.id=? AND l.speaker='character'`,conv.id,lid);
      if((group?line?.character_id:conv.character_id)!==expected[i]||!positiveAnswer(line?.text,entry.kind))return null;
      quotes.push({id:expected[i],text:line.text});
    }
    return {id:entry.player_id,kind:action.kind,label:action.label,text:player.text,day:conv.world_day,quotes,target_id:entry.target_id};
  }
  function memories(c,memo,ids,currentOnly=false){
    const result=[];
    function collect(row,m){
      for(const saved of m.shared_moments||[]){
        if(result.length>=3)break;
        const moment=readMoment(row,m,saved,ids);
        if(moment&&!result.some(r=>r.target_id===moment.target_id&&r.kind===moment.kind))result.push(moment);
      }
    }
    collect(c,memo);
    if(!currentOnly&&result.length<3){
      const past=all(`SELECT id,world_day,character_id,mode,memo_json FROM play_conversations c WHERE status='closed'
        AND channel='in_person' AND rewound_at IS NULL AND memo_json LIKE '%"shared_moments"%'
        AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
        AND ${c.mode==='group'?"mode='group' AND EXISTS (SELECT 1 FROM json_each(c.participants_json) WHERE value=?)":"mode<>'group' AND character_id=?"}
        ORDER BY rowid DESC LIMIT 12`,ids[0]);
      for(const row of past){
        if(result.length>=3)break;
        collect(row,groupMemoOf(row));
      }
    }
    return result;
  }
  // Store references to the original exchange and both confirmations. This
  // only belongs to the pair. A correction invalidating either line retires it.
  function tradition(cid){
    const row=one(`SELECT id,world_day,character_id,mode,memo_json FROM play_conversations c
      WHERE character_id=? AND mode<>'group' AND rewound_at IS NULL AND channel='in_person'
        AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
        AND memo_json LIKE '%"pair_tradition"%' ORDER BY rowid DESC LIMIT 1`,cid);
    if(!row)return null;
    const mark=groupMemoOf(row).pair_tradition;
    if(!mark||mark.confirm?.kind!=='tradition'||mark.source?.player_id!==mark.line||!readMoment(row,groupMemoOf(row),mark.confirm,[cid]))return null;
    const source=one(`SELECT c.id,c.world_day,c.character_id,c.mode,c.memo_json FROM play_conversations c
      JOIN active_play_lines l ON c.id=l.conversation_id WHERE l.id=? AND c.character_id=?
      AND c.rewound_at IS NULL AND c.mode<>'group' AND NOT EXISTS(SELECT 1 FROM play_guests WHERE conversation_id=c.id)`,mark.line,cid);
    if(!source)return null;
    const m=groupMemoOf(source);
    return readMoment(source,m,mark.source,[cid]);
  }
  function traditionPrompt(cid){
    const agreed=tradition(cid);
    if(!agreed)return [];
    return ['KETTŐTÖK SZOKÁSA. Közösen megbeszéltétek, hogy ezt máskor is szívesen felidézitek. '+
      'Az eredeti beszélgetés idézete '+JSON.stringify(exchangeLines(agreed,()=> 'te'))+
      '. A magad módján rákérdezhetsz. Minden alkalom új döntés, nem tekinthető megtörténtnek.'];
  }
  // The arrival engine needs only which proposal this pair confirmed. Keep
  // the actual words and the other man's reaction inside their conversation.
  function priorProposal(actorId,targetId,since,day){
    const saved=all("SELECT id,world_day,character_id,mode,memo_json FROM play_conversations c "+
      "WHERE c.character_id=? AND c.mode<>'group' AND c.status='closed' AND c.channel='in_person' "+
      "AND c.rewound_at IS NULL AND c.world_day BETWEEN ? AND ? AND c.memo_json LIKE '%\"shared_moments\"%' "+
      "AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) ORDER BY c.rowid DESC LIMIT 6",actorId,since,day);
    for(const c of saved){
      const memo=groupMemoOf(c);
      for(const entry of memo.shared_moments||[]){
        const m=readMoment(c,memo,entry,[actorId]);
        if(m&&(!entry.typed||entry.palor_id===targetId))return {actorId,targetId,kind:m.kind,line:m.id};
      }
    }
    return null;
  }
  function view(c,memo=groupMemoOf(c)){
    if(!eligible(c,memo))return null;
    const ids=currentIds(c),based_on=lastId(c.id);
    if(!based_on||!ids.length)return null;
    const settling=memo.intimacy_arc?.phase==='settling';
    const moments=memories(c,memo,ids,settling);
    if(c.mode!=='group'){
      const shared=tradition(c.character_id);
      if(shared){
        const index=moments.findIndex(m=>m.id===shared.id);
        if(index<0&&!settling)moments.push({...shared,tradition:true});
        else if(index>=0)moments[index].tradition=true;
      }
    }
    // A previous meeting or a later line can never appoint the current lead.
    const newest=memo.shared_moments?.[0];
    const agreed=!settling&&!newest?.typed&&newest?.replies?.includes(based_on)&&newest.player_id===moments[0]?.id;
    const leader=agreed&&(newest.kind==='me'?'palor':newest.kind==='you'?newest.target_id:null);
    const offered=a=>a.kind==='quiet'?settling:a.kind==='tradition'?c.mode!=='group'&&moments.some(m=>!m.tradition):
      !settling&&(a.kind==='together'?ids.length>1:a.kind!=='again'||moments.length);
    return {based_on,...(leader?{leader}:{}),...(settling?{settling:true}:{}),actions:actions.filter(offered)
      .map(({kind,text,label})=>({kind,text,label})),moments};
  }
  function select(body,c,ids,locationId){
    if(body.closeness===undefined)return null;
    const reject=()=>{throw fail('Ez a közös pillanat már megváltozott. Válassz újra.',409);};
    const input=body.closeness;
    if(!input||typeof input!=='object'||body.opener||body.pace||body.agreement||body.activity_id||body.photo_id||
       !c||body.conversation_id!==c.id||c.location_id!==locationId||!samePeople(currentIds(c),ids))reject();
    const options=view(c),action=findAction(input.kind);
    if(!options||input.based_on!==options.based_on||!action||!options.actions.some(a=>a.kind===input.kind)||body.text!==action.text||!ids.includes(input.target_id)||
      c.mode==='group'&&body.address_id!==input.target_id)reject();
    const recall=['again','tradition'].includes(input.kind);
    const again=recall?options.moments.find(m=>m.id===input.moment_id&&m.target_id===input.target_id):null;
    if(recall&&!again||input.kind==='tradition'&&again.tradition)reject();
    const second=input.kind==='together'?input.other_id:again?.quotes[1]?.id;
    if((input.kind==='together'||second)&&(!ids.includes(second)||second===input.target_id))reject();
    return {action,target_id:input.target_id,other_id:second,again,audience:ids,hold:action.kind==='stay'};
  }

  function prompt(move,people){
    if(!move)return [];
    const name=id=>people.find(p=>p.id===id)?.name;
    const target=[move.target_id,move.other_id].filter(Boolean).map(name).join(' és ');
    const previous=move.again;
    const echo=previous?'\nKorábbi közös részlet, csak idézet. '+JSON.stringify(exchangeLines(previous,name))+
      (previous.proposal?' Ebből csak a kérés és a válasz ismert. A mozdulat megtörténtére ne következtess.':''):'';
    return ['PALOR MOSTANI GESZTUSA · '+target+' felé. '+move.action.cue+echo+
      '\nHa elfogadod, a saját mondatodból derüljön ki. A kimondott kérés és a már megtett mozdulat különbözhet. Csak azt rögzítsd a jelenetben, ami ténylegesen megtörtént.'];
  }
  function record(memo,move,playerId,spoken){
    if(!move||!playerId||move.actorId||!move.action||['again','quiet'].includes(move.action.kind)||
        !move.audience?.includes(move.target_id))return {};
    const replies=[];
    for(const id of [move.target_id,move.other_id].filter(Boolean)){
      const mine=spoken.filter(r=>r.id===id);
      if(mine.length!==1||!mine[0].line_id||!positiveAnswer(mine[0].text,move.action.kind))return {};
      replies.push(mine[0].line_id);
    }
    const entry={player_id:playerId,kind:move.action.kind,target_id:move.target_id,other_id:move.other_id,replies,audience:move.audience};
    if(move.action.kind==='tradition'){
      const source=one('SELECT c.memo_json FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id WHERE l.id=?',move.again.id);
      const original=groupMemoOf(source).shared_moments?.find(m=>m.player_id===move.again.id);
      return original?{pair_tradition:{confirm:entry,line:move.again.id,source:original}}:{};
    }
    return {shared_moments:[entry,...(memo?.shared_moments||[])].slice(0,6)};
  }
  // The scene learner has already checked the submitted line's source. Find
  // the immediately adjacent answer in the same private conversation. Frame
  // snapshots are saved later in this transaction, so verify them on recall.
  function exchange(conversationId,cid,pid,playerId,recall=false){
    if(!pid||!cid||cid===pid||!playerId)return null;
    const row=one(`SELECT f.player_like,f.partner_like,f.prior_id,p.text player,r.text reply,r.id reply_id,
        prev.id earlier,prev.text question,prev.speaker earlier_speaker
      FROM play_scene_feedback f JOIN active_play_lines p ON p.id=f.line_id
      JOIN active_play_lines r ON r.id=f.reply_id AND r.conversation_id=p.conversation_id
      JOIN play_conversations c ON c.id=p.conversation_id AND c.character_id=f.partner_id
      LEFT JOIN active_play_lines prev ON prev.id=(SELECT l.id FROM active_play_lines l
        WHERE l.conversation_id=c.id AND l.rowid<p.rowid ORDER BY l.rowid DESC LIMIT 1)
      WHERE c.id=? AND f.partner_id=? AND f.player_id=? AND p.id=? AND f.context='intimate'
        AND f.source IN ('own','edited') AND p.speaker='palor' AND r.speaker='character' AND p.rowid<r.rowid
        AND c.mode<>'group' AND c.channel='in_person' AND c.rewound_at IS NULL
        AND NOT EXISTS(SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id AND l.rowid BETWEEN p.rowid+1 AND r.rowid-1)
        AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
        AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id IN (p.id,r.id,prev.id))`,
      conversationId,cid,pid,playerId);
    if(!row||row.player_like?.startsWith('!')||row.partner_like?.startsWith('!'))return null;
    const current=felt[row.partner_like],previous=row.prior_id===row.earlier&&felt[row.player_like];
    const request=proposal(row.player,row.reply,false);
    const his=row.earlier_speaker==='character'&&proposal(row.question,row.player,true);
    const found=current||previous||request||his;
    if(!found||[current,previous,request,his].filter(Boolean).length!==1)return null;
    const by_partner=!!(previous||his),partner=by_partner?row.question:row.reply,reply=by_partner?row.earlier:row.reply_id;
    if(by_partner&&row.earlier_speaker!=='character')return null;
    if(recall){
      const proof=one(`SELECT count(*) n,count(DISTINCT json_extract(state_json,'$.location_id')) places
        FROM play_line_frames WHERE line_id IN (?,?) AND json_extract(state_json,'$.palor_id')=?
          AND json_extract(state_json,'$.members')=json_array(?) AND json_extract(state_json,'$.guests')='[]'`,
        playerId,reply,pid,cid);
      if(proof.n!==2||proof.places!==1)return null;
    }
    return {kind:found[0],label:found[1],player:row.player,partner,reply,by_partner,proposal:!!(request||his),
      signature:exchangeFingerprint(row.player,partner)};
  }
  function recordExchange(memo,conversationId,cid,pid,playerId){
    const m=exchange(conversationId,cid,pid,playerId);
    if(!m)return {};
    const entry={typed:m.signature,player_id:playerId,palor_id:pid,kind:m.kind,target_id:cid,
      replies:[m.reply],audience:[cid],by_partner:m.by_partner};
    return {shared_moments:[entry,...(memo?.shared_moments||[])].slice(0,6)};
  }
  return {view,select,prompt,record,recordExchange,traditionPrompt,priorProposal};
}
