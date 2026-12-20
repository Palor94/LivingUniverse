import {choiceKind} from '../public/play-approaches.js';
import {boundary} from '../public/play-reply-options.js';
import {isIntimacyStop} from './intimacy-direction.mjs';

// Only the latest personal meeting can change the next greeting. Resolve the
// source at opening time, so undo, forgetting and a later uneventful visit work
// without a second store of memories or any side effect from reading a view.
export function reunionSource(one,all,character,palor){
  const last=one(`SELECT id FROM play_conversations WHERE character_id=?
    AND status='closed' AND mode<>'group' AND channel='in_person' AND rewound_at IS NULL
    ORDER BY rowid DESC LIMIT 1`,character);
  if(!last)return null;
  const evidence=one(`SELECT f.plan_json FROM world_events e
    JOIN world_fact_commits f ON f.event_id=e.id AND f.source_type='conversation' AND f.rewound_at IS NULL
    WHERE e.kind='meeting' AND e.status IN ('applied','accepted') AND e.rewound_at IS NULL
      AND json_extract(e.payload_json,'$.play_conversation_id')=?
      AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=?)
      AND NOT EXISTS(SELECT 1 FROM active_play_lines l JOIN play_line_speaker s ON s.line_id=l.id WHERE l.conversation_id=?)
    LIMIT 1`,last.id,last.id,last.id);
  if(!evidence)return null;
  const plan=JSON.parse(evidence.plan_json);
  if(!plan.participants?.includes(palor)||!plan.participants?.includes(character))return null;
  const memory=plan.result?.memory_ids?.[character];
  if(memory&&!one("SELECT 1 FROM character_memories WHERE id=? AND character_id=? AND status='approved'",memory,character))return null;
  const lines=all(`SELECT l.speaker,l.text,m.spark,m.beat,m.sex_active,json_extract(frame.state_json,'$.initiative') initiative,
    json_extract(frame.state_json,'$.turn_start') turn_start,a.line_id agreement,v.line_id venue
    FROM active_play_lines l LEFT JOIN play_line_meta m ON m.line_id=l.id
    LEFT JOIN play_line_frames frame ON frame.line_id=l.id
    LEFT JOIN play_agreement_events a ON a.line_id=l.id
    LEFT JOIN play_venue_lines v ON v.line_id=l.id
    WHERE l.conversation_id=? ORDER BY l.rowid`,last.id);
  const source=lastExchange(lines);
  if(!source)return null;
  // Keep the partner's last greeting out of the prompt. It is only used
  // locally to avoid playing exactly the same motion twice in a row.
  const first=lines[0];
  if(first?.speaker==='character')source.lastAction=first.text.match(/^\*[^*]+\*/u)?.[0];
  return source;
}

// Read the action that actually happened together with the response to it.
// The list of offered buttons and Creator observations are never evidence.
export function lastExchange(lines){
  let result=null;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(line.speaker!=='character'||line.agreement)continue;
    if(line.turn_start){
      if(['observe','lead'].includes(line.initiative)&&result?.kind!=='pause'){
        result={kind:line.initiative,spark:0};
      }
      continue;
    }
    const me=lines[i-1];
    if(me?.speaker!=='palor'||me.agreement||me.venue||line.spark==null)continue;
    const kind=isIntimacyStop(me.text)||boundary(me)||boundary(line)?'pause':choiceKind(me.text);
    if(kind==='pause')return {kind,spark:0};
    // In a physical scene spark can be automatic. It must not be used
    // as evidence of liking the player's particular words or gesture.
    const scored=!line.sex_active&&['talk','flirt'].includes(line.beat);
    // A routine information request can also get a positive score. It
    // carries no personal signal by itself, even if marked as a UI choice.
    const personal=scored&&(line.beat==='flirt'||(!me.text.includes('?')&&!me.text.includes('*')&&me.text.trim().split(/\s+/u).length>=3));
    if(kind){
      const coffee=/\bkávé(?:t|ra)?\b/iu.test(me.text)||/\bkávé(?:t|ra)?\b/iu.test(lines[i-2]?.text||'');
      result={kind,spark:scored?line.spark:0,coffee};
    }else if(personal&&line.spark<0)result={kind:'guarded',spark:-1};
    else if(personal&&line.spark>0&&(!result||result.kind==='guarded')){
      // Unknown wording: remember his actual response, never guess that a
      // particular joke, promise or physical contact took place.
      result={kind:'warm',spark:1};
    }
  }
  return result;
}

// These are the partner's own visible actions. They do not move Palor, change
// a pose, grant consent, or transfer private details to a new audience.
const actions={
  humor:{
    warm:['Huncut félmosollyal rád kacsintok.','mosoly','Most te indíts egy rövid, játékos visszavágással.'],
    mild:['Félrebillentett fejjel, kis mosollyal nézek rád.','mosoly','Egy finom ugratással próbáld ki, vevő-e most is a játékra.']
  },
  honest:{
    warm:['Egy pillanatra elcsendesedem, aztán egyenesen a szemedbe nézek.','figyel','Most te mondj ki valami személyeset a saját érzéseidről.'],
    mild:['Figyelmesen feléd fordulok.','figyel','Szólj hozzá egyenesen, egy apró személyes megfigyeléssel.']
  },
  gesture:{
    warm:['Ezúttal én mosolygok rád először.','mosoly','Kezdeményezz egy közös pillanatot, a következő lépést hagyd nyitva.'],
    mild:['Finom mosollyal jelzem, hogy észrevettelek.','mosoly','Egy rövid köszönés után hagyj neki időt a válaszra.']
  },
  observe:['Bólintok, aztán hagyok egy kis csendet kettőnk között.','figyel','Vidd tovább magadtól, ami most foglalkoztat. Ne várj tőle kérdést.'],
  lead:['Intek neked, még mielőtt megszólalnál.','mosoly','Állj elő a saját konkrét ötleteddel. Ne Palortól kérj útmutatást.'],
  warm:['Ahogy észreveszlek, felderül az arcom.','mosoly','Te hozd szóba, mi esett jól a múltkori beszélgetésben, ha emlékszel rá.'],
  pause:['Teret hagyok neked, csak egy aprót biccentek.','figyel','Kezdj hétköznapi témával. Ne sürgesd, ne térj vissza a félbehagyott közeledésre.'],
  guarded:['Egy rövid pillantás után visszafogottan biccentek.','figyel','Most maradj tárgyilagos. Hagyd, hogy Palor válassza meg a hangot.']
};
const cues={
  humor:'Palor legutóbb tréfálkozott veled.',honest:'Palor legutóbb nyíltan beszélt veled.',
  gesture:'Palor legutóbb egy gesztussal fordult hozzád.',observe:'Legutóbb csendben figyelt.',
  lead:'Legutóbb rád hagyta a kezdeményezést.',pause:'Legutóbb megálltatok.',guarded:'Palor egyik mondata legutóbb rosszul érintett.',
  warm:'Legutóbb örültél annak, ahogy Palor hozzád szólt.'
};
const repeatActions={
  humor:'Egy cinkos vigyorral felvonom a szemöldököm.',honest:'Rád figyelek, most én szólalok meg először.',
  gesture:'Egy apró mosollyal biccentek feléd.',observe:'Pár pillanatig csendben maradok, aztán feléd fordulok.',
  lead:'Felemelem a kezem, hogy észrevegyél.',pause:'A helyemen maradok, csak biccentek feléd.',
  guarded:'Röviden bólintok, aztán félrenézek.',warm:'Mosolyogva intek neked.'
};

export function reunionPlan(source){
  if(!source||!Object.hasOwn(actions,source.kind))return null;
  const {kind,spark}=source;
  const guarded=spark<0;
  const entry=guarded?actions.guarded:actions[kind];
  const [initial,mood,next]=Array.isArray(entry)?entry:entry[spark>0?'warm':'mild'];
  const action=source.lastAction==='*'+initial+'*'?repeatActions[guarded?'guarded':kind]:initial;
  const feeling=kind==='guarded'||kind==='warm'?'':guarded?' Ez rosszul esett.':spark>0?' Ez jólesett.':'';
  const topic=source.coffee&&!guarded?' A kávé szóba került, a közös kávézást ne vedd kész ténynek.':'';
  return {action:'*'+action+'*',mood,restrained:guarded||kind==='pause',
    prompt:'VISZONTLÁTÁS. '+cues[kind]+feeling+topic+' A köszönésed első mozdulatát a játék már megmutatja (*'+action+'*). Ne írd le újra. '+next+' Csak a mostani helyzetből indulj ki, Palor helyett ne dönts.'};
}

export function reunionGreeting(plan,text,mood,moods){
  const own=moods.includes(mood)?mood:null;
  if(!plan)return {reply:text,mood:own};
  // A fresh refusal, distress or conflicting reaction beats a warm memory.
  if(!plan.restrained&&(boundary({text})||['ideges','szomoru'].includes(mood)||
      /\b(?:félrenézek|elfordulok|hátrálok|sietnem kell|most hagyj|rossz napom volt|szomorú vagyok)/iu.test(text)))return {reply:text,mood:own};
  const expression=moods.includes(plan.mood)?plan.mood:own;
  const opening=text.match(/^\*[^*]+\*/u)?.[0]||'';
  const repeats=['kacsintok','mosolygok','szemedbe nézek','bólintok','intek','biccentek','feléd fordulok']
    .some(cue=>plan.action.toLocaleLowerCase('hu').includes(cue)&&opening.toLocaleLowerCase('hu').includes(cue));
  const reply=opening===plan.action||repeats?text:plan.action+' '+text;
  return {reply:reply.slice(0,1500),mood:expression};
}
