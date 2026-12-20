import {randomUUID} from 'node:crypto';

const options={
  again:{topic:'meet_again',label:'Szeretnétek újra találkozni',propose:'Találkozzunk újra?',accept:'Rendben, találkozzunk újra.',decline:'Nem szeretnék újra találkozni.',
    wording:/^(?:találkozzunk újra|szívesen találkoznék veled újra|szeretnélek újra látni|szeretnék újra találkozni veled)$/u},
  one_time:{topic:'meet_again',label:'Egyszeri alkalomként tekintetek rá',propose:'Maradjon egyszeri alkalom?',accept:'Rendben, maradjon egyszeri alkalom.',decline:'Nem szeretném, hogy egyszeri alkalom maradjon.',
    wording:/^(?:maradjon (?:ez )?egyszeri alkalom|szeretném, ha egyszeri alkalom maradna)$/u},
  private:{topic:'discretion',label:'Köztetek marad, hogy találkoztatok',propose:'Maradjon ez köztünk?',accept:'Rendben, maradjon ez köztünk.',decline:'Nem szeretném, hogy ez köztünk maradjon.',
    wording:/^(?:maradjon (?:ez )?köztünk|szeretném, ha ez köztünk maradna|tartsuk ezt meg kettőnknek)$/u},
  open:{topic:'discretion',label:'Társaságban megemlíthetitek, hogy találkoztatok',propose:'Beszélhetünk a többieknek arról, hogy találkoztunk?',accept:'Rendben, beszélhetünk a többieknek arról, hogy találkoztunk.',decline:'Nem szeretném, hogy a többieknek beszéljünk a találkozásról.',
    wording:/^(?:beszélhetünk a többieknek arról, hogy találkoztunk|elmondhatjuk a többieknek, hogy találkoztunk)$/u}
};
const endLines={meet_again:'Visszavonom az újabb találkozásról szóló megállapodásomat.',discretion:'Visszavonom a diszkrécióról szóló megállapodásomat.'};
const topics=Object.keys(endLines);
const actions=['propose','accept','decline','counter','end'];
const option=(topic,value)=>typeof value==='string'&&Object.hasOwn(options,value)&&options[value].topic===topic?options[value]:null;
const valid=(x,npc=false)=>x&&typeof x==='object'&&!Array.isArray(x)&&actions.includes(x.action)&&topics.includes(x.topic)&&
  Object.keys(x).every(k=>['action','topic','value','id',...(npc?['quote']:[])].includes(k))&&
  (x.id===undefined||typeof x.id==='string'&&x.id.length<=40)&&(x.value===undefined||x.value===null||!!option(x.topic,x.value));

export const agreementOutputRule='Újabb találkozás vagy diszkréció megbeszélésekor opcionális "agreement":{"action":"propose|accept|decline|counter|end","topic":"meet_again|discretion","value":"again|one_time|private|open","id":"az elem ID-je vagy this_turn a mostani rögzített játékosjavaslatnál","quote":"pontos, teljes saját kimondott mondat"}. Javaslat vagy ellenjavaslat: '+Object.entries(options).map(([value,o])=>`${value}: „${o.propose}”`).join(' ')+' Elfogadás: „Rendben, …” és ugyanaz a feltétel kijelentő mondatban. Foglalás, vonzalom és intim beleegyezés külön döntés.';

function target(view,actor,x){
  const pending=view.pending.find(p=>p.topic===x.topic);
  if(x.action==='propose')return pending?null:option(x.topic,x.value)&&{value:x.value};
  if(x.action==='end')return view.active.find(p=>p.topic===x.topic&&p.id===x.id)||null;
  if(!pending||pending.id!==x.id||pending.actor===actor)return null;
  if(x.action!=='counter')return pending;
  return x.value!==pending.value&&option(x.topic,x.value)?{value:x.value}:null;
}

function actionError(message,status){return Object.assign(new Error(message),{status});}

export function playerAgreementLine(view,x){
  if(!valid(x))throw actionError('Ismeretlen megállapodási művelet.',400);
  const t=target(view,'palor',x);
  if(!t)throw actionError('A megállapodás közben változott. Nézd meg az aktuális állapotot.',409);
  return x.action==='end'?endLines[x.topic]:options[t.value][x.action==='counter'?'propose':x.action];
}

const normalized=s=>s.trim().toLocaleLowerCase('hu').replace(/[.!?]+$/u,'').replace(/\s+/gu,' ');
function ownSentence(quote,reply){
  if(typeof quote!=='string'||typeof reply!=='string'||quote.trim().length>160)return false;
  // Narration and attributed quotations never count as an actor's own commitment.
  const spoken=reply.replace(/\*[^*]*\*/gu,' ').replace(/„[^”]*”|“[^”]*”|«[^»]*»|"[^"]*"/gu,' ');
  return (spoken.match(/[^.!?\n]+[.!?]*/gu)||[]).some(s=>s.trim()===quote.trim());
}

function npcEvidence(x,t,reply){
  if(!t||!ownSentence(x.quote,reply))return false;
  const quote=normalized(x.quote);
  if(x.action==='end')return !x.quote.trim().endsWith('?')&&quote===normalized(endLines[x.topic]);
  const words=options[t.value];
  if(x.action==='propose'||x.action==='counter')return words.wording.test(quote);
  if(x.quote.trim().endsWith('?'))return false;
  if(x.action==='decline')return quote===normalized(words.decline);
  return quote===normalized(words.accept)||/^(?:rendben|igen|jó|oké|persze), /u.test(quote)&&words.wording.test(quote.replace(/^(?:rendben|igen|jó|oké|persze), /u,''));
}

function apply(view,row){
  const x={action:row.action,topic:row.topic,value:row.value,id:row.target_id};
  const t=target(view,row.actor,x);
  if(!t||row.value!==t.value)return;
  const shown={id:row.id,topic:row.topic,value:row.value,actor:row.actor,quote:row.quote,line_id:row.line_id,conversation_id:row.conversation_id,created_at:row.created_at};
  if(row.action==='end'){
    view.active=view.active.filter(x=>x.topic!==row.topic);
    return;
  }
  view.pending=view.pending.filter(x=>x.topic!==row.topic);
  if(row.action==='accept'){
    view.active=view.active.filter(x=>x.topic!==row.topic);
    view.active.push({...shown,proposal_id:t.id});
  }else if(row.action==='propose'||row.action==='counter')view.pending.push(shown);
}

export function createAgreements({db,one,all,run}){
  db.exec(`CREATE TABLE IF NOT EXISTS play_agreement_events (
    id TEXT PRIMARY KEY,character_id TEXT NOT NULL REFERENCES characters(id),
    conversation_id TEXT NOT NULL REFERENCES play_conversations(id),
    line_id TEXT NOT NULL UNIQUE REFERENCES play_lines(id),
    actor TEXT NOT NULL CHECK(actor IN ('palor','npc')),
    action TEXT NOT NULL CHECK(action IN ('propose','counter','accept','decline','end')),
    topic TEXT NOT NULL CHECK(topic IN ('meet_again','discretion')),
    value TEXT NOT NULL CHECK((topic='meet_again' AND value IN ('again','one_time')) OR (topic='discretion' AND value IN ('private','open'))),
    target_id TEXT,quote TEXT NOT NULL,created_at TEXT NOT NULL,rewound_at TEXT);
    CREATE INDEX IF NOT EXISTS play_agreement_character ON play_agreement_events(character_id);`);

  function view(cid){
    const state={pending:[],active:[]};
    if(typeof cid!=='string'||!cid)return state;
    for(const row of all(`SELECT a.* FROM play_agreement_events a
      JOIN play_conversations c ON c.id=a.conversation_id AND c.character_id=a.character_id
      JOIN active_play_lines l ON l.id=a.line_id AND l.conversation_id=c.id
      WHERE a.character_id=? AND a.rewound_at IS NULL AND c.rewound_at IS NULL AND c.mode<>'group'
      ORDER BY l.rowid`,cid))apply(state,row);
    return state;
  }

  function prompt(cid){
    const state=view(cid);
    if(!state.active.length&&!state.pending.length)return '';
    const lines=[...state.active.map(x=>`- Közös döntés: ${options[x.value].label}. ID: ${x.id}.`),
      ...state.pending.map(x=>`- Függő javaslat (${x.actor==='palor'?'Paloré':'a tiéd'}): ${options[x.value].propose} ID: ${x.id}.`)];
    return ['KETTŐTÖK MEGÁLLAPODÁSAI (bizalmas kontextus, csak ha ideillik):',...lines,
      'Az újabb találkozás rögzített szándék. Ha illik, ajánlhatsz időpontot; az a foglalási szabályokon múlik. Az egyszeri alkalmat tartsd tiszteletben. A részletek bizalmasak. Minden új intim helyzet külön, aktuális döntés.'].join('\n');
  }

  function source(cid,conversationId,id,actor){
    return one(`SELECT l.text FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id
      WHERE l.id=? AND c.id=? AND c.character_id=? AND c.rewound_at IS NULL AND c.status='open' AND c.mode<>'group'
        AND l.speaker=? AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id)`,id,conversationId,cid,actor==='palor'?'palor':'character');
  }

  // Called in the same transaction that inserts the accepted transcript lines.
  function recordTurn({cid,conversationId,playerAction,playerLineId,npcAction,npcLineId,reply,at}){
    if(!playerAction&&!npcAction)return;
    const state=view(cid);
    const save=(actor,x,t,line,quote)=>{
      const row={id:randomUUID(),character_id:cid,conversation_id:conversationId,line_id:line,actor,action:x.action,topic:x.topic,value:t.value,target_id:x.action==='propose'?null:x.id,quote,created_at:at};
      run(`INSERT INTO play_agreement_events(id,character_id,conversation_id,line_id,actor,action,topic,value,target_id,quote,created_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,row.id,cid,conversationId,line,actor,row.action,row.topic,row.value,row.target_id,quote,at);
      apply(state,row);
      return row.id;
    };
    let turnOffer=null;
    if(playerAction){
      const quote=playerAgreementLine(state,playerAction);
      if(!playerLineId||source(cid,conversationId,playerLineId,'palor')?.text!==quote)throw actionError('A játékos megállapodási sora nem található.',409);
      const id=save('palor',playerAction,target(state,'palor',playerAction),playerLineId,quote);
      if(playerAction.action==='propose'||playerAction.action==='counter')turnOffer=state.pending.find(p=>p.id===id);
    }
    if(!valid(npcAction,true))return;
    const x=npcAction.id==='this_turn'&&turnOffer?.topic===npcAction.topic&&['accept','decline','counter'].includes(npcAction.action)?{...npcAction,id:turnOffer.id}:npcAction;
    const t=target(state,'npc',x);
    if(npcLineId&&npcEvidence(x,t,reply)&&source(cid,conversationId,npcLineId,'npc')?.text===reply){
      save('npc',x,t,npcLineId,x.quote.trim());
    }
  }

  const lineIds=conversationId=>all('SELECT line_id FROM play_agreement_events WHERE conversation_id=?',conversationId).map(r=>r.line_id);
  return {view,prompt,recordTurn,lineIds};
}
