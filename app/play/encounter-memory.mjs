import {isIntimacyStop} from './intimacy-direction.mjs';
import {desireRefusal,pairRecall,pairNotesSql as notes,verifiedNoteKindSql as verifiedKind} from './pair-memory.mjs';

// An episode is not a permanent preference. Reconstruct it from active lines
// on demand so undo, rewind and deletion require no second source of truth.
const validId=id=>typeof id==='string'&&id.trim()&&!id.startsWith('guest:');
const validDay=day=>/^\d{4}-\d{2}-\d{2}$/u.test(day);
const pairScope=`c.mode<>'group' AND c.character_id=? AND coalesce(c.participants_json,'[]')='[]'
  AND NOT EXISTS (SELECT 1 FROM active_play_lines l JOIN play_line_speaker s ON s.line_id=l.id
    WHERE l.conversation_id=c.id)`;
const priorScope=`c.channel='in_person' AND c.status='closed' AND c.rewound_at IS NULL AND c.world_day<=?
  AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)`;

// Legacy notes may keep a literal promise or boundary. The attribution, ID
// and quote all have to survive together in this exact private conversation.
export function verifiedPairRecall(all,{partnerId,day}){
  if(!validId(partnerId)||!validDay(day))return '';
  const rows=all(`WITH recent AS (
      SELECT c.id,c.rowid seq,c.world_day,c.closed_at,${notes} notes
      FROM play_conversations c WHERE ${pairScope} AND ${priorScope} AND json_array_length(${notes})>0
      ORDER BY c.closed_at DESC,c.rowid DESC LIMIT 4)
    SELECT c.world_day,json_object('pair_notes',json_group_array(json(n.value))) summary_json
    FROM recent c JOIN json_each(c.notes) n JOIN active_play_lines l
      ON l.id=CASE WHEN n.type='object' THEN json_extract(n.value,'$.line') END AND l.conversation_id=c.id
    WHERE ${verifiedKind} IN ('liked','wish','limit','plan') AND length(l.text) BETWEEN 1 AND 400
      AND l.speaker IN ('palor','character')
    GROUP BY c.id ORDER BY c.closed_at DESC,c.seq DESC`,partnerId,day);
  return pairRecall(rows);
}

// Each phrase is a bounded first-person action from a recorded after-beat.
// Ignore wishes, quotes, reported speech and guesses, including what was
// merely offered by the suggestion buttons. No raw text enters the cue.
const endings=[
  ['humour',/^(?:elnevetem magam|(?:fel|el)?nevetek|kuncogok|felkuncogok|vigyorgok|rád vigyorgok|visszavigyorgok|elmosolyodom|rád mosolygok)$/u,
    'mosollyal vagy nevetéssel oldottad a pillanatot'],
  ['quiet',/^(?:(?:csendben|csöndben|szótlanul) maradok(?: egy (?:kicsit|percig|pillanatra))?|elhallgatok|behunyom a szemem|lehunyom a szemem)$/u,
    'egy csendes pillanatot hagytál magadnak'],
  ['tender',/^(?:megfogom a kezed(?:et)?|megszorítom a kezed(?:et)?|(?:át|meg)ölellek|hozzád bújok|hozzád simulok|megsimogatom az arcod(?:at)?)$/u,
    'egy gyengéd érintéssel maradtál közel'],
  ['linger',/^(?:melletted maradok|még maradok|még egy kicsit maradok|maradok még|melléd ülök|melléd fekszem)$/u,
    'maradtál még egy kicsit'],
  ['space',/^(?:arrébb húzódom|hátrébb (?:lépek|húzódom)|hátralépek|félrehúzódom)$/u,
    'kicsit hátrébb húzódtál'],
  ['practical',/^(?:hozok (?:neked )?(?:egy pohár )?vizet|odanyújtom a törölközőt|betakarlak|rád terítem a takarót)$/u,
    'egy apró, gondoskodó mozdulattal zártál'],
  ['return',/^(?:megnézem az órá(?:m|mat|t)|felöltözöm|öltözni kezdek|elkezdek öltözni|felveszem (?:az ingem|a pólóm)(?:et|at)?)$/u,
    'az indulásra vagy az időre figyeltél']
];
function endingOf(text){
  for(const [,part] of text.matchAll(/\*([^*]+)\*/gu)){
    const action=part.trim().toLocaleLowerCase('hu').split(/(?:[.!…]+|, (?:és|majd|aztán|de)\s)/u)[0].trim()
      .replace(/^(?:csendesen|lassan|finoman|óvatosan|halkan|mosolyogva) /u,'');
    const hit=endings.find(([,re])=>re.test(action));
    if(hit&&!/[„“”«»"?]/u.test(text))return hit;
  }
  return null;
}

const gestures={
  'csókol':'a csók','ölel':'az ölelés','simogat':'a simogatás','markol':'a szoros fogás',
  'dörzsöl':'a dörzsölés','szop':'az orális kényeztetés','nyal':'a nyalás','behatol':'a behatolás',
  slower:'a lassabb tempó',faster:'a gyorsabb tempó'
};
const empty=()=>({lines:[],shared:false,playerLike:null,partnerLike:null,after:null});
const samePeople=(ids,other)=>Array.isArray(other)&&ids.length===other.length&&ids.every(id=>other.includes(id));

// Group memory is never assembled from the men's separate conversations.
// A speaker may build on his own after-moment only if the entire same cast
// was recorded as having heard it. Old turns with no audience log abstain.
function sharedEnding(all,{groupIds,partnerId,conversationId,day}){
  const rows=all(`SELECT l.text,
      (SELECT h.value FROM json_each(CASE WHEN json_valid(c.memo_json) THEN c.memo_json END,'$.heard') h
        WHERE h.key=l.id AND h.type='array') heard
    FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id
    JOIN play_line_meta m ON m.line_id=l.id AND m.beat='after'
    JOIN play_line_speaker s ON s.line_id=l.id AND s.character_id=?
    WHERE ${priorScope} AND c.id<>? AND c.mode='group' AND l.speaker='character'
      AND json_array_length(CASE WHEN json_valid(c.participants_json) THEN c.participants_json END)=?
      AND NOT EXISTS(SELECT value FROM json_each(?) EXCEPT
        SELECT value FROM json_each(CASE WHEN json_valid(c.participants_json) THEN c.participants_json END))
    ORDER BY c.closed_at DESC,c.rowid DESC,l.rowid DESC LIMIT 12`,
    partnerId,day,conversationId||'',groupIds.length,JSON.stringify(groupIds));
  for(const row of rows){
    if(!row.heard||!samePeople(groupIds,JSON.parse(row.heard)))continue;
    const ending=endingOf(row.text);
    if(ending)return ending;
  }
  return null;
}

// Use the very same verified responses as scene-learning, but recover a
// specific past exchange rather than claiming that a trend already exists.
function pairEvidence(all,{partnerId,playerId,conversationId,day,locationId}){
  const rows=all(`WITH recent AS (
      SELECT c.id,c.rowid seq,c.closed_at,${notes} notes
      FROM play_conversations c WHERE ${pairScope} AND ${priorScope} AND c.id<>?
      ORDER BY c.closed_at DESC,c.rowid DESC LIMIT 6)
    SELECT l.id,l.text,l.speaker,l.conversation_id,m.beat,
      CASE WHEN r.id IS NOT NULL AND prior.id IS NOT NULL AND f.source<>'picked' THEN f.player_like END player_like,
      CASE WHEN r.id IS NOT NULL THEN f.partner_like END partner_like,f.location_id,
      EXISTS (SELECT 1 FROM json_each(c.notes) n WHERE ${verifiedKind}='limit') limited
    FROM recent c JOIN active_play_lines l ON l.conversation_id=c.id
    LEFT JOIN play_line_meta m ON m.line_id=l.id
    LEFT JOIN play_scene_feedback f ON f.line_id=l.id AND f.player_id=? AND f.partner_id=?
      AND f.context='intimate' AND l.speaker='palor'
    LEFT JOIN active_play_lines r ON r.id=f.reply_id AND r.conversation_id=c.id AND r.speaker='character' AND r.rowid>l.rowid
    LEFT JOIN active_play_lines prior ON prior.id=f.prior_id AND prior.conversation_id=c.id AND prior.speaker='character' AND prior.rowid<l.rowid
    ORDER BY c.closed_at DESC,c.seq DESC,l.rowid DESC LIMIT 96`,partnerId,day,conversationId||'',playerId,partnerId);
  const recent=new Map(),avoid=new Set();
  let ending=null;
  for(const row of rows){
    if(row.limited||isIntimacyStop(row.text)||desireRefusal(row.text))break;
    if(!ending&&row.speaker==='character'&&row.beat==='after')ending=endingOf(row.text);
    for(const [role,signal] of [['playerLike',row.player_like],['partnerLike',row.partner_like]]){
      if(!signal)continue;
      if(signal.startsWith('!')){avoid.add(signal.slice(1));continue;}
      if(avoid.has(signal)||!Object.hasOwn(gestures,signal))continue;
      if(signal==='slower'||signal==='faster')avoid.add(signal==='slower'?'faster':'slower');
      if(!recent.has(row.conversation_id))recent.set(row.conversation_id,{playerLike:null,partnerLike:null});
      const sample=recent.get(row.conversation_id);
      if(!sample[role])sample[role]=signal;
      if(locationId&&row.location_id===locationId)sample.local=true;
    }
  }
  // Never combine two unrelated occasions into one supposedly mutual memory.
  const moments=[...recent.values()];
  const focus=moments.find(m=>m.local)||moments[0];
  return {ending,playerLike:focus?.playerLike||null,partnerLike:focus?.partnerLike||null,recent,avoid};
}

// Use the very same verified exchanges for disclosure. Keep conversation IDs
// until after de-duplication against that conversation's own pair notes.
export function mutualFeedback(all,partnerId,playerId,day){
  if(!validId(partnerId)||!validId(playerId)||!validDay(day))return [];
  const {recent,avoid}=pairEvidence(all,{partnerId,playerId,day});
  const result=[];
  for(const [id,m] of recent){
    if(!m.playerLike||m.playerLike!==m.partnerLike||avoid.has(m.playerLike))continue;
    result.push({id,tag:gestures[m.playerLike].replace(/^az? /u,'')});
  }
  return result;
}

export function encounterMemory(all,args={}){
  const {playerId,partnerId,day,channel='in_person',groupIds=[],guest,after=false,turn=0}=args;
  if(channel!=='in_person'||guest||!validId(playerId)||!validId(partnerId)||playerId===partnerId||
    !validDay(day)||!Array.isArray(groupIds))return empty();
  const group=groupIds.length>0;
  if(group&&(groupIds.length<2||!groupIds.includes(partnerId)||groupIds.includes(playerId)||
      !groupIds.every(validId)||new Set(groupIds).size!==groupIds.length))return empty();
  const {ending,playerLike=null,partnerLike=null}=group?{ending:sharedEnding(all,args)}:pairEvidence(all,args);
  const shared=!!playerLike&&playerLike===partnerLike;
  const lines=[];
  if(after&&ending){
    lines.push((group?'Korábban ugyanezzel a társasággal':'Egy korábbi kettesben töltött alkalommal')+
      ' az együttlét után '+ending[2]+'. Most a saját ritmusodban zárj, ne játszd újra a régi jelenetet.');
  }else if(!group&&(playerLike||partnerLike)&&turn<=1){
    const subject=shared?'mindketten jeleztétek, hogy jólesett nektek':playerLike?'Palor jelezte, hogy jólesett neki':'te jelezted, hogy jólesett neked';
    lines.push('Egy korábbi alkalommal '+subject+' '+gestures[playerLike||partnerLike]+
      '. Ha most is illik, egy apró gesztussal építhetsz rá. Ez csak emlék, a mostani jelzés dönt.');
  }
  return {lines,shared,playerLike,partnerLike,after:ending?.[0]||null};
}
