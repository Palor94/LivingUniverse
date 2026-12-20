import {SLOTS} from '../world-common.mjs';

// An owner's "seen" flag, a venue shared with Palor or being mentioned in
// prose cannot give Palor access to a private meeting. Use the same rule for
// the list, export and individual picture/feedback requests.
const active=`e.status IN ('accepted','applied') AND e.rewound_at IS NULL`;
const present=`json_type(e.payload_json,'$.private_life') IS NULL AND (
  json_extract(e.payload_json,'$.with_palor')=1 OR
  EXISTS(SELECT 1 FROM json_each(e.payload_json,'$.character_ids') WHERE value=?))`;
const personal=`${active} AND ${present} AND (
  json_extract(e.payload_json,'$.play_conversation_id') IS NULL OR EXISTS(
    SELECT 1 FROM play_conversations pc WHERE pc.id=json_extract(e.payload_json,'$.play_conversation_id')
      AND pc.status='closed' AND pc.rewound_at IS NULL))`;
const visibleMemory=`m.status='approved' AND m.visibility IN ('participants','public')`;
const labels={experience:'Saját élmény',observed:'Megfigyelés',creator:'Alkotói nézet',
  heard:'Hallomás',belief:'Feltételezés',message:'Üzenet'};
const hearsay=/(?:^|[.!…]\s+)(?:(?:úgy|azt) hallottam|úgy hírlik|azt (?:beszélik|mesélték|mondják))[, ]+\s*(?:hogy\s+)?\p{L}/iu;
const newest=(a,b)=>b.world_day.localeCompare(a.world_day)||b.created_at.localeCompare(a.created_at);

export function createJournal({one,all,w,director,playSettings}){
  function journalEvent(id,view){
    const creator=view==='creator';
    return one(`SELECT e.id,e.title,e.summary,e.payload_json FROM world_events e
      WHERE e.id=? AND ${creator?active:personal}`,id,...(creator?[]:[w.palor()?.id??null]));
  }

  function personalNotes(pid,conversations){
    const notes=[];
    function note(row,source,title,summary){
      notes.push({id:source+'-'+row.key,world_day:row.world_day,created_at:row.created_at,slot:'',
        kind:'everyday',status:'applied',title,summary,characters:row.name?[row.name]:[],
        intimate:false,with_palor:false,source,source_label:labels[source]});
    }
    // Autonomous gossip normally excludes the protagonist. Attribute a
    // report he actually heard in play, quoting only the speaker's words.
    if(conversations.length){
      const lines=all(`SELECT l.id key,l.text,c.world_day,l.created_at,a.name
        FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id
        LEFT JOIN play_line_speaker s ON s.line_id=l.id
        JOIN characters a ON a.id=coalesce(s.character_id,CASE WHEN c.mode<>'group' THEN c.character_id END)
        WHERE c.id IN (SELECT value FROM json_each(?)) AND l.speaker='character'
        ORDER BY c.world_day DESC,l.created_at DESC,l.rowid DESC`,JSON.stringify(conversations));
      for(const row of lines)if(hearsay.test(row.text))note(row,'heard','Amit hallottam',row.text);
    }
    // A link in world_knowledge identifies the source, not a licence to copy
    // its original title, summary, participants, date or media into the diary.
    const reports=all(`SELECT k.rowid key,k.world_day,k.created_at,a.name,
        (SELECT m.text FROM character_memories m WHERE m.character_id=k.character_id AND ${visibleMemory}
           AND (m.related_event_id=k.event_id OR m.id IN (
             SELECT s.memory_id FROM social_experiences s WHERE s.event_id=k.event_id
               AND s.character_id=k.character_id AND s.via_character_id=k.via_character_id AND s.rewound_at IS NULL))
           ORDER BY m.rowid DESC LIMIT 1) text
      FROM world_knowledge k JOIN characters a ON a.id=k.via_character_id
      JOIN world_events origin ON origin.id=k.event_id JOIN world_events e ON e.id=k.meeting_event_id
      WHERE k.character_id=? AND k.rewound_at IS NULL AND origin.rewound_at IS NULL
        AND origin.status IN ('applied','accepted') AND ${personal}
        AND EXISTS(SELECT 1 FROM json_each(e.payload_json,'$.character_ids') WHERE value=k.via_character_id)
      ORDER BY k.world_day DESC,k.created_at DESC,k.rowid DESC LIMIT 80`,pid,pid);
    for(const row of reports)note(row,'heard','Amit hallottam',row.text||'A beszámoló részletei nem maradtak meg.');
    const messages=all(`SELECT m.id key,m.world_day,m.created_at,m.text,c.name
      FROM world_messages m JOIN characters c ON c.id=m.from_character_id
      WHERE m.read_at IS NOT NULL AND m.rewound_at IS NULL
      ORDER BY m.world_day DESC,m.created_at DESC,m.rowid DESC LIMIT 80`);
    for(const row of messages)note(row,'message','Ezt írta nekem',row.text);
    // A belief has its own author. Every cited memory or conversation must
    // still be visible to Palor, even when it predates the 80-entry window.
    const beliefs=all(`SELECT b.id key,b.world_day,b.created_at,b.text,b.about_name name FROM world_beliefs b
      WHERE b.character_id=? AND b.rewound_at IS NULL AND b.text<>''
      AND json_valid(b.memory_ids_json) AND json_array_length(b.memory_ids_json)>0
      AND NOT EXISTS(SELECT 1 FROM json_each(b.memory_ids_json) ref
        WHERE NOT EXISTS(SELECT 1 FROM character_memories m WHERE m.id=ref.value AND m.character_id=b.character_id AND ${visibleMemory})
          AND NOT EXISTS(SELECT 1 FROM world_events e WHERE e.id=ref.value AND ${personal}))
      ORDER BY b.world_day DESC,b.created_at DESC,b.rowid DESC LIMIT 80`,pid,pid);
    for(const row of beliefs)note(row,'belief','Így gondoltam akkor',row.text);
    return notes;
  }

  function journal(view='palor'){
    const creator=view==='creator',pid=w.palor()?.id??null,adult=playSettings().adult;
    const names=new Map(all('SELECT id,name FROM characters').map(c=>[c.id,c.name]));
    const rows=all(`SELECT e.id,e.world_day,e.created_at,e.kind,e.status,e.title,e.summary,e.payload_json,
        CASE WHEN json_valid(c.summary_json) THEN json_extract(c.summary_json,'$.observed') END observed
      FROM world_events e LEFT JOIN play_conversations c ON c.id=json_extract(e.payload_json,'$.play_conversation_id')
      WHERE ${creator?"e.rewound_at IS NULL AND e.status<>'refused'":personal}
      ORDER BY e.world_day DESC,e.created_at DESC,e.rowid DESC LIMIT 80`,...(creator?[]:[pid]));
    const conversations=[];
    const events=rows.map(({payload_json,observed,...event})=>{
      const p=JSON.parse(payload_json),ids=p.character_ids||[],hide=p.intimate&&!adult;
      const with_palor=!!(p.with_palor||pid&&ids.includes(pid));
      const source=observed?'observed':with_palor?'experience':'creator';
      if(!hide&&p.play_conversation_id)conversations.push(p.play_conversation_id);
      if(hide){event.title='Intim pillanat';event.summary='(A részletek rejtve, mert a felnőtt tartalom ki van kapcsolva.)';}
      return {...event,slot:SLOTS.find(s=>s.id===p.slot)?.label||(p.slot==='nap'?'egész nap':''),
        intimate:!!p.intimate,with_palor,characters:ids.map(id=>names.get(id)||'?'),source,source_label:labels[source]};
    });
    if(!creator&&pid)events.push(...personalNotes(pid,conversations));
    return {view:creator?'creator':'palor',events:events.sort(newest).slice(0,80).map(({created_at,...event})=>event),
      threads:(w.storyThreads?.palorView()||[]).map(x=>({...x,people:x.character_ids.map(id=>names.get(id)||'?')}))};
  }

  async function journalWithMedia(view){
    const j=journal(view);
    for(const e of j.events.filter(e=>['experience','observed','creator'].includes(e.source)&&e.status!=='proposed').slice(0,40)){
      const row=journalEvent(e.id,view);
      try{e.media=row?await director.forEvent(row):null;}catch{e.media=null;}
    }
    return j;
  }
  return {journal,journalWithMedia,journalEvent};
}
