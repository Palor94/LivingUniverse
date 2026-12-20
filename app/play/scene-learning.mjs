import {updateActions} from './scene-actions.mjs';
import {updateDynamics} from './scene-dynamics.mjs';
import {directionOf} from './scene-choices.mjs';

// Keep only categorical evidence per public turn. Never store offered text,
// names, quotations or a permanent, inferred preference on either character.
const labels={
  'csókol':'csók','ölel':'ölelés','simogat':'simogatás','markol':'szoros fogás',
  'dörzsöl':'dörzsölés','szop':'orális kényeztetés','nyal':'nyalás','behatol':'behatolás',
  slower:'lassabb tempó',faster:'gyorsabb tempó'
};
const formats={action:'önálló mozdulat',speech:'kimondott mondat',mixed:'mozdulat és beszéd együtt'};
const directions={folytatas:'folytatás',reakcio:'közvetlen reakció',szo:'megszólalás',valtoztatas:'finom változtatás',kezdemenyezes:'új kezdeményezés',otlet:'szokatlan ötlet'};
const approaches={lead:'átvette az irányítást',yield:'átadta neked az irányítást',slower:'lassított',faster:'gyorsított'};
const fold=text=>text.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
const validId=id=>typeof id==='string'&&id.trim()&&!id.startsWith('guest:');
const scoped=({playerId,partnerId,context})=>validId(playerId)&&validId(partnerId)&&
  playerId!==partnerId&&['everyday','intimate'].includes(context);

function form(text){
  const speech=text.replace(/\*[^*]+\*/gu,' ').trim();
  const length=(text.match(/\p{L}+/gu)||[]).length;
  return {format:!speech?'action':speech===text.trim()?'speech':'mixed',
    length:length<=8?'short':length>=17?'long':'medium',question:Number(speech.includes('?'))};
}

// A response must describe the speaker's own experience and refer to a
// single action by the other person. Never use an inherited pose, request,
// unperformed suggestion or mood to fill in a missing action.
const references=[
  ['ölel',/\b(?:oleles(?:ed|t)?|(?:at|meg)?olelsz)\b/],
  ['csókol',/\b(?:csok(?:od|ot)?|(?:meg)?csokolsz)\b/],
  ['simogat',/\b(?:simogatas(?:od|t)?|(?:meg)?simogatsz)\b/],
  ['markol',/\b(?:fogasod|markolsz|szoritasz)\b/],
  ['dörzsöl',/\bdorzsolsz\b/],['szop',/\b(?:le)?szopsz\b/],
  ['nyal',/\b(?:ki)?nyalsz\b/],['behatol',/\b(?:belem hatolsz|behatolsz|bennem vagy)\b/],
  ['slower',/\b(?:lassabban|lassitasz|lassabb tempo)\b/],
  ['faster',/\b(?:gyorsabban|gyorsitasz|gyorsabb tempo)\b/]
];
const filler=new Set('a az ez ezt azt most nekem en nagyon igazan tenyleg igy igen pont annyira ahogy amikor hogy ahogyan'.split(' '));
function reaction(actionText,answer,actor,recipient,cast,playerId){
  if(!actionText||!answer||/[?"„“”«»]/u.test(answer))return null;
  const said=fold(answer.replace(/\*[^*]+\*/gu,' ')).replace(/[^a-z]+/gu,' ').trim();
  const named=references.find(([,pattern])=>pattern.test(said));
  // An unqualified answer could be about the question rather than the
  // simultaneous gesture. Only a named reaction disambiguates it.
  if(!named&&actionText.includes('?'))return null;
  const words=(named?said.replace(named[1],' '):said).split(' ').filter(w=>w&&!filler.has(w)).join(' ');
  const negative=/^(?:nem (?:jo|jol ?esik|esik jol|tetszik|szeretem|kerem)|allj meg|hagyd abba)$/.test(words);
  const positive=/^(?:jol ?esik|jol ?esett|esik jol|esett jol|elvezem|imadom|szeretem|tetszik)$/.test(words)||
    words==='jo'&&/\bnekem\b/.test(said);
  if(!positive&&!negative)return null;
  const {history}=updateActions(null,{cast,playerId,lines:[{id:actor,text:actionText}]});
  const actions=new Set(history.filter(a=>a.by===actor&&a.to===recipient).map(a=>a.act));
  const action=fold(actionText);
  if(!/\?|\b(?:nem|ne|majd|ha|talan|mondta|mondtam|tegnap)\b/.test(action)&&!/[„“”«»"]/u.test(action)){
    if(/\b(?:lassitok|lassabban mozgok)\b/.test(action))actions.add('slower');
    if(/\b(?:gyorsitok|gyorsabban mozgok)\b/.test(action))actions.add('faster');
  }
  const act=named?.[0]||(actions.size===1?[...actions][0]:null);
  return act&&actions.has(act)&&Object.hasOwn(labels,act)?(negative?'!':'')+act:null;
}

// Keep the evidence window bounded. A trend needs three local observations
// or six for this same pair and situation across locations. Prefer local
// evidence when it is available, and abstain on a split sample.
function tendency(local,recent,field,eligible){
  for(const [rows,min] of [[local,3],[recent,6]]){
    const sample=rows.filter(eligible).slice(0,24);
    if(sample.length<min)continue;
    const counts=new Map();
    for(const row of sample)counts.set(row[field],(counts.get(row[field])||0)+1);
    for(const [value,n] of counts)if(n>=min&&n*3>=sample.length*2)return value;
    return null;
  }
  return null;
}

function likes(local,recent,field){
  const result=[];
  for(const act of Object.keys(labels)){
    const opposite=act==='slower'?'faster':act==='faster'?'slower':null;
    for(const [rows,min] of [[local,3],[recent,6]]){
      let n=0,veto=false;
      for(const row of rows){
        const signal=row[field];
        if(signal==='!'+act||opposite&&signal===opposite){veto=true;break;}
        if(signal===act&&++n>=min){result.push(act);break;}
      }
      if(veto||n>=min)break;
    }
  }
  return result;
}

function describe(rows,locationId){
  const local=rows.filter(row=>row.location_id===locationId);
  // Only a changed dimension of a verified rewrite is evidence of how the
  // player writes. A click reveals a button choice, not authorship.
  const own=bit=>row=>row.source==='own'||row.source==='edited'&&(row.edits&bit);
  const format=tendency(local,rows,'format',own(1)),length=tendency(local,rows,'length',own(2));
  const question=tendency(local,rows,'question',own(4));
  const style={format,length:length==='medium'?null:length,question:question===null?null:!!question};
  const pickedFormat=tendency(local,rows,'format',row=>row.source==='picked');
  const pickedDirection=tendency(local,rows,'direction',row=>row.source==='picked'&&Object.hasOwn(directions,row.direction));
  const approach=tendency(local,rows,'approach',row=>Object.hasOwn(approaches,row.approach)||Object.hasOwn(labels,row.approach));
  const playerLikes=likes(local,rows,'player_like'),partnerLikes=likes(local,rows,'partner_like');
  const hint=acts=>acts.map(act=>labels[act]).join(', ');
  const styleHints=[formats[format],style.length==='short'?'rövid sorok':style.length==='long'?'bővebb sorok':'',
    style.question===true?'gyakori kérdések':style.question===false?'kevés kérdés':''].filter(Boolean);
  const partnerPrompt=[
    playerLikes.length?'Palor korábban többször is jól reagált erre kettőtök között – '+hint(playerLikes)+'.':'',
    approach?'Palor korábban többször '+(approaches[approach]||'ezt kezdeményezte veled – '+labels[approach])+'.':'',
    approach||playerLikes.length?'A mostani jelzése az első. A régi minta csak támpont, ettől még nem történt új lépés.':''
  ].filter(Boolean).join(' ');
  const playerPrompt=[
    styleHints.length?'Palor saját vagy átírt soraiban gyakori a következő forma – '+styleHints.join(', ')+'.':'',
    pickedFormat&&!format?'A játékos többször választott ilyen formájú javaslatot – '+formats[pickedFormat]+'.':'',
    pickedDirection?'Korábban gyakran választott irány – '+directions[pickedDirection]+'.':'',
    partnerLikes.length?'A partnered korábban többször jól reagált erre – '+hint(partnerLikes)+'. A jelenlegi jelzése az első.':''
  ].filter(Boolean).join('\n');
  return {style,pickedFormat,pickedDirection,approach,playerLikes,partnerLikes,partnerPrompt,playerPrompt};
}

// Every read goes back through the active lines. Undoing either half of a
// turn or rewinding the conversation therefore also undoes its influence.
const onlyPair=`c.channel='in_person' AND c.mode<>'group' AND c.rewound_at IS NULL
  AND p.speaker='palor' AND r.speaker='character' AND p.rowid<r.rowid
  AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
  AND NOT EXISTS (SELECT 1 FROM play_line_speaker s WHERE s.line_id IN (p.id,r.id))`;

export function installSceneLearning({db,one,all,run}){
  db.exec(`CREATE TABLE IF NOT EXISTS play_scene_feedback(
    line_id TEXT PRIMARY KEY REFERENCES play_lines(id) ON DELETE CASCADE,
    reply_id TEXT UNIQUE NOT NULL REFERENCES play_lines(id) ON DELETE CASCADE,
    prior_id TEXT REFERENCES play_lines(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL,partner_id TEXT NOT NULL,location_id TEXT,
    context TEXT NOT NULL CHECK(context IN ('everyday','intimate')),
    source TEXT NOT NULL CHECK(source IN ('picked','edited','own')),
    format TEXT NOT NULL CHECK(format IN ('action','speech','mixed')),
    length TEXT NOT NULL CHECK(length IN ('short','medium','long')),
    question INTEGER NOT NULL,edits INTEGER NOT NULL,player_like TEXT,partner_like TEXT,direction TEXT,approach TEXT);
    CREATE INDEX IF NOT EXISTS play_scene_feedback_pair ON play_scene_feedback(player_id,partner_id,context);`);
  const columns=all('PRAGMA table_info(play_scene_feedback)').map(c=>c.name);
  for(const name of ['direction','approach'])if(!columns.includes(name))db.exec('ALTER TABLE play_scene_feedback ADD COLUMN '+name+' TEXT');

  function record(args){
    const {conversationId,playerLineId,replyId,playerId,partnerId,locationId=null,context,
      playerText,replyText,selected,original,priorText,cast}=args;
    if(!scoped(args)||!conversationId||!playerLineId||!replyId||!playerText?.trim()||!replyText?.trim()||
       !Array.isArray(cast)||cast.length!==2||![playerId,partnerId].every(id=>cast.some(p=>p.id===id)))return;
    const source=one(`SELECT p.rowid pos FROM play_conversations c
      JOIN active_play_lines p ON p.conversation_id=c.id AND p.id=?
      JOIN active_play_lines r ON r.conversation_id=c.id AND r.id=?
      WHERE c.id=? AND c.character_id=? AND c.location_id IS ? AND p.text=? AND r.text=? AND ${onlyPair}
        AND NOT EXISTS (SELECT 1 FROM active_play_lines l
          WHERE l.conversation_id=c.id AND l.rowid>p.rowid AND l.rowid<r.rowid)`,
      playerLineId,replyId,conversationId,partnerId,locationId,playerText,replyText);
    if(!source)return;
    const prior=priorText&&one(`SELECT l.id,l.text,l.speaker,s.character_id FROM active_play_lines l
      LEFT JOIN play_line_speaker s ON s.line_id=l.id
      WHERE l.conversation_id=? AND l.rowid<? ORDER BY l.rowid DESC LIMIT 1`,conversationId,source.pos);
    const before=typeof original==='string'&&original.trim();
    const kind=before&&before!==playerText.trim()?'edited':selected===true||before?'picked':'own';
    const actual=form(playerText),offered=kind==='edited'?form(before):null;
    const edits=offered?Number(offered.format!==actual.format)+2*(offered.length!==actual.length)+4*(offered.question!==actual.question):0;
    const playerLike=kind!=='picked'&&prior?.speaker==='character'&&!prior.character_id&&prior.text===priorText?
      reaction(prior.text,playerText,partnerId,playerId,cast,playerId):null;
    const partnerLike=reaction(playerText,replyText,playerId,partnerId,cast,playerId);
    // The player must have actually acted. Neither a standing assignment
    // nor the partner's next line is evidence of a new initiative.
    const lines=[{id:playerId,text:playerText}];
    const observed=updateDynamics(null,{cast,playerId,lines,actions:[]});
    const started=args.state?.motion?.filter(m=>m.turnId===replyId&&m.by===playerId&&m.to===partnerId&&m.stage==='begin')||[];
    let approach=null;
    if(kind!=='picked'){
      if(observed.leader_id&&observed.leader_id===args.state?.leader_id)approach=observed.leader_id===playerId?'lead':'yield';
      else if(observed.pace&&observed.pace===args.state?.pace)approach=observed.pace;
      else if(started.length===1&&updateActions(null,{cast,playerId,lines}).actions.some(a=>
        a.by===playerId&&a.to===partnerId&&a.act===started[0].act))approach=started[0].act;
    }
    run(`INSERT OR IGNORE INTO play_scene_feedback
      (line_id,reply_id,prior_id,player_id,partner_id,location_id,context,source,format,length,question,edits,player_like,partner_like,direction,approach)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,playerLineId,replyId,playerLike?prior.id:null,playerId,partnerId,locationId,
      context,kind,actual.format,actual.length,actual.question,edits,playerLike,partnerLike,directionOf(playerText),approach);
  }

  function read(args){
    const {playerId,partnerId,context,locationId=null}=args;
    const rows=scoped(args)?all(`SELECT f.location_id,f.source,f.format,f.length,f.question,f.edits,f.partner_like,f.direction,f.approach,
        CASE WHEN prior.id IS NOT NULL THEN f.player_like END player_like
      FROM play_scene_feedback f JOIN active_play_lines p ON p.id=f.line_id
      JOIN play_conversations c ON c.id=p.conversation_id AND c.character_id=f.partner_id
      JOIN active_play_lines r ON r.id=f.reply_id AND r.conversation_id=c.id
      LEFT JOIN active_play_lines prior ON prior.id=f.prior_id AND prior.conversation_id=c.id AND prior.speaker='character'
      WHERE f.player_id=? AND f.partner_id=? AND f.context=? AND ${onlyPair}
      ORDER BY p.rowid DESC LIMIT 96`,playerId,partnerId,context):[];
    return describe(rows,locationId);
  }
  return {record,read};
}
