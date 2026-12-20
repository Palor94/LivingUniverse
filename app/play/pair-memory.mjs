import {isIntimacyStop} from './intimacy-direction.mjs';

// Only verbatim first-hand statements from a two-person conversation.
// Stored in the normal summary so a rewind removes them from recall.
export const pairRule='Opcionális pair_notes: legfeljebb három {speaker:"palor" vagy "character",kind:"liked" (mi esett jól), "wish" (saját vágy), "limit" (határ) vagy "plan" (felvetés),quote:"szó szerinti teljes saját sor"}. Csak világosan kimondott személyes közlést válassz, feltételezést ne. Üres lista is jó.';
const labels={liked:'élmény',wish:'vágy',limit:'határ',plan:'felvetés'};
export function pairNotes(raw,lines){
  if(!Array.isArray(raw)||lines.some(l=>String(l.speaker_id||'').startsWith('guest:')))return [];
  const notes=[];
  for(const n of raw){
    if(!Object.hasOwn(labels,n?.kind)||!['palor','character'].includes(n.speaker)||typeof n.quote!=='string'||!n.quote.trim()||n.quote.length>400)continue;
    const l=lines.find(l=>l.speaker===n.speaker&&l.text===n.quote);
    if(l&&!notes.some(x=>x.line===l.id))notes.push({line:l.id,speaker:n.speaker,kind:n.kind,quote:n.quote});
    if(notes.length===3)break;
  }
  return notes;
}
export function pairRecall(rows){
  const lines=[];
  for(const row of rows){
    let summary;try{summary=JSON.parse(row.summary_json);}catch{continue;}
    for(const n of summary?.pair_notes||[]){
      if(Object.hasOwn(labels,n.kind))lines.push(row.world_day+' · '+(n.speaker==='palor'?'Palor':'te')+' ('+labels[n.kind]+') — '+n.quote);
    }
  }
  return lines.length?'KETTŐTÖK KORÁBBI MONDATAI. Ezek akkori élmények és szándékok. A mostani jelzés az irányadó. Ha ideillik, kezdeményezhetsz egy korábbi ötlet alapján, saját szavaiddal.\n'+lines.slice(0,6).join('\n'):'';
}
// Shared by initiative and private recall. Only iterate a real notes array.
// SQLite returns primitive strings unquoted in json_each(), so guard each
// extraction by type even when the whole conversation summary is valid.
export const pairNotesSql=`CASE WHEN json_valid(c.summary_json) THEN
  CASE WHEN json_type(c.summary_json,'$.pair_notes')='array' THEN json_extract(c.summary_json,'$.pair_notes') END END`;
export const verifiedNoteKindSql=`CASE WHEN n.type='object' THEN
  CASE WHEN json_extract(n.value,'$.line')=l.id AND json_extract(n.value,'$.speaker')=l.speaker
    AND json_extract(n.value,'$.quote')=l.text THEN json_extract(n.value,'$.kind') END END`;

// Only recent, first-person wishes tied to a still active, private turn.
// Ambiguous text, questions, narrated actions and suggestions are not decisions.
export function pairIntention(all,actorId,since,day){
  const rows=all(`SELECT l.id,l.text,l.speaker,${verifiedNoteKindSql} kind
    FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id
    JOIN json_each(${pairNotesSql}) n ON ${verifiedNoteKindSql} IN ('liked','wish','limit','plan')
    WHERE c.character_id=? AND c.mode<>'group' AND c.rewound_at IS NULL AND c.status='closed'
      AND c.channel='in_person' AND c.world_day BETWEEN ? AND ?
      AND l.speaker IN ('palor','character') AND length(l.text) BETWEEN 1 AND 400
      AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
      AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id)
    ORDER BY l.rowid DESC LIMIT 12`,actorId,since,day);
  const limit=rows.find(row=>row.kind==='limit');
  if(limit)return {limit:true,line:limit.id};
  for(const row of rows){
    if(row.kind!=='wish'||row.speaker!=='character')continue;
    const phrase=row.text.trim().toLocaleLowerCase('hu').replace(/[.!]+$/u,'');
    const wishText=phrase.replace(/^veled szeretnék /u,'szeretnék veled ')
      .replace(/^lassan (szeretnék veled (?:szeretkezni|lefeküdni))$/u,'$1, de lassan');
    const specific=/^(?:szeretnék veled (?:szeretkezni|lefeküdni)|szeretnék (?:szeretkezni|lefeküdni) veled),? (?:de |és )?(?:most )?(lassan|én vezetnék|azt szeretném, hogy te vezess|egy csókkal kezdeném|előbb átölelnélek)$/u.exec(wishText);
    if(specific)return {wish:'desire',line:row.id,step:{
      'lassan':'slow','én vezetnék':'lead','azt szeretném, hogy te vezess':'follow','egy csókkal kezdeném':'kiss','előbb átölelnélek':'hold'
    }[specific[1]]};
    const wish=[
      ['desire',/^(?:szeretnék veled (?:szeretkezni|lefeküdni)|szeretnék (?:szeretkezni|lefeküdni) veled|le szeretnék feküdni veled|szeretkezni szeretnék veled)$/u],
      ['lead',/^(?:szeretném,? ha (?:most )?én vezetnék|most én szeretnék (?:kezdeni|vezetni)|hadd kezdjem most én)$/u],
      ['activity',/^(?:szeretnék veled sétálni|sétálnék veled egyet)$/u],
      ['close',/^(?:szívesen leülnék melléd|szeretném,? ha mellém ülnél)$/u],
      ['pleasure',/^(?:szeretnék veled kettesben maradni|szeretnék közelebb kerülni hozzád)$/u],
      ['game',/^(?:szeretnék veled játszani|szívesen játszanék veled)$/u]
    ].find(([,pattern])=>pattern.test(wishText))?.[0];
    return wish?{wish,line:row.id}:null;
  }
  return null;
}

// Only Palor can pause his own invitations with a direct answer. Keep either
// participant's explicit pair_notes limit separately in pairIntention.
export function pairPaused(all,actorId,since,day){
  return all("SELECT l.text FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id "+
    "WHERE l.speaker='palor' AND c.character_id=? AND c.rewound_at IS NULL AND c.world_day BETWEEN ? AND ? "+
    "AND c.mode<>'group' AND c.channel='in_person' AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) "+
    "AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id)",actorId,since,day)
    .some(l=>isIntimacyStop(l.text)||desireRefusal(l.text));
}
const normalized=text=>String(text||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('hu');
// A request to slow down or time to think governs the present turn. Only
// an explicit postponement can be a reason to ask again on a later visit.
export function desireTiming(text){
  const line=normalized(text).replace(/[.!…]+$/u,'');
  // “Később, jó?” proposes a delay, “Később?” asks a question.
  const reply=line.replace(/^(?:igen|jó|(?:én is )?(?:kívánlak|szeretném)|kívánlak én is)[,!.…]? (?:de )?/u,'')
    .replace(/, (?:jó|rendben|oké)\?$/u,'');
  const later=reply.replace(/^(?:most nem|nem most|ne most|köszönöm|köszi)[,!.…]? (?:de )?/u,'');
  const when=later.replace(/^(?:(?:inkább|talán|majd|csak) ){1,2}/u,'');
  if(/^(?:egy kicsit )?később(?:,? kérlek| szívesen)?$/u.test(when)||
     /^(?:hagyjuk|halasszuk|tegyük át)(?: ezt)?(?: inkább)? későbbre(?:,? kérlek)?$/u.test(when))return 'deferred';
  if(when==='később?')return 'uncertain';
  // Only strip a specific, benign suggestion. A second clause can be a stop.
  const pace=reply.replace(/^(?:kérlek,? |lehetne )/u,'').replace(/[.!…] jól ?esne,? ha leülnél mellém$/u,'');
  if(/^(?:(?:inkább|csak) )?(?:(?:egy )?kicsit )?(?:lassabban|lassan|lassítsunk|lassíts|ne siessünk|ne siess|ne siettess|ne kapkodjunk)(?: egy kicsit)?(?:,? kérlek)?\??$/u.test(pace)||
     /^(?:most )?nem (?:akarom|szeretném) elsietni(?: a dolgot)?$|^(?:most )?nem (?:akarok|szeretnék) sietni$/u.test(pace))return 'slow';
  if(/^(?:kérlek,? )?adj (?:még )?egy kis időt$/u.test(reply)||/^(?:ma|egyelőre) csak beszélgessünk$/u.test(reply))return 'uncertain';
  const thought=line.replace(/[.!…] (?:mi lenne,? ha beszélgetnénk|beszélgessünk|beszélgethetnénk)(?: inkább)?(?: egy kicsit)?\??$/u,'');
  if(/^(?:most |még |most még )?(?:nem tudom(?:,? (?:hogy )?(?:mit (?:mondjak|válaszoljak|szeretnék|akarok)|mire vágyom))?|nem vagyok (?:benne biztos|biztos(?: benne)?)|bizonytalan vagyok|gondolkodnom kell|nem döntöttem el)$/u.test(thought))return 'uncertain';
  return null;
}
export function desireRefusal(text){
  const line=normalized(text);
  if(desireTiming(line))return false;
  // Match a whole answer, so "most ne menj el" or "nem most találkozunk
  // először" cannot become a refusal just because of the first two words.
  const answer=line.replace(/^(?:(?:köszönöm|köszi|bocs|bocsánat),? (?:de )?|kérlek,? |nem, )/u,'');
  if(/^(?:nem|nem most|most (?:inkább )?(?:nem|ne)|(?:most )?(?:inkább )?csak beszélgessünk|(?:most )?ne érj hozzám|meggondoltam magam|(?:inkább )?mégsem?|(?:most )?már nem (?:szeretném|akarom))(?:,? kérlek)?[.!…]*$/u.test(answer))return true;
  // An earlier yes in this same message cannot cancel a direct final stop.
  const last=line.split(/(?:[.!…] |,? (?:de|viszont) )/u).at(-1)
    .replace(/^(?:kérlek|légy szíves),? /u,'').replace(/^ezt (?:most )?(?=hagy(?:d|juk) abba)/u,'');
  if(isIntimacyStop(last)||/^(?:most )?(?:még )?(?:ne érj hozzám|inkább ne|ne most|mégsem?|nem kérem|nem vagyok rá kapható|erre nem vagyok kapható|nem|ne)(?:,? kérlek)?[.!…]*$/u.test(last))return true;
  // These complete sentences concern leaving, embarrassment or uncertainty.
  // They commit to nothing. A second clause can still contain a real stop.
  if(/^(?:most )?(?:nem (?:akarom|szeretném)(?:,? hogy (?:elmenj|abbahagyd|vége legyen)|,? ha (?:elmennél|abbahagynád)| elrontani ezt a pillanatot)|nem (?:akarok|szeretnék) (?:még )?(?:hazamenni|elmenni))[.!…]*$/u.test(line)||
     /^inkább ne (?:menj el|állj meg|hagyd abba)[.!…]*$/u.test(line))return false;
  if(/^(?:kérlek[, ]+)?(?:nem|ne|állj|hagyd|várj|még ne|most inkább nem|(?:köszönöm|köszi),? nem|nem,? (?:köszönöm|köszi)|nem akarok)[.!…]*$/iu.test(line))return true;
  // Keep the object of "nem akarok" explicit. "Nem akarok még elmenni"
  // or "Kérlek, ne állj meg" must not turn into a recorded refusal.
  if(/^(?:kérlek[, ]+)?nem akarok (?:most )?(?:semmit|(?:veled )?(?:lefeküdni|szeretkezni)(?: veled)?)(?=$|[,.!…])/iu.test(line))return true;
  return /^(?:(?:kérlek|inkább)[, ]+)?(?:most nem|nem kérem|nem akarom|nem szeretném|nem szeretnék|nem kívánlak|ne érj hozzám|inkább ne|ne most|meggondoltam magam|mégsem|pihenjünk|pihenni szeretnék|hagyj békén|csak beszélgessünk|ne erőltesd|ne kérdezd újra)(?=$|[\s,.!?…])/iu.test(line);
}
