// Creator report. A missing street figure is only an actionable gap where
// this man's public schedule or a saved in-person scene calls for that row.
import {visibleOutfit} from '../public/play-scene.js';
import {expressionKey,faceOnly,outfitExpressions,reactionPortrait,spriteAvailable} from '../public/play-seating.js';

const moods=['mosoly','figyel','flortol'];
const outfits=new Set(['dressed','police','shirtless','swimwear','intimate']);
const full=s=>!s.torso_only&&!faceOnly(s);
const parse=s=>{try{return JSON.parse(s||'null');}catch{return null;}};
export function wardrobeCoverage({people,nodes,sprites,all,one,weekCells,weekStart,venue=()=>({}),venueOutfit=()=>null,natural=()=>false,work=()=>false}){
  const places=new Map(nodes.filter(n=>n.location_id&&!n.archived&&n.placed!==false).map(n=>[n.location_id,n]));
  const frames=new Map();
  for(const record of all(`SELECT c.id scene,COALESCE(s.character_id,CASE WHEN COALESCE(c.mode,'')!='group' THEN c.character_id END) actor,f.state_json
      FROM play_line_frames f JOIN active_play_lines l ON l.id=f.line_id
      JOIN play_conversations c ON c.id=l.conversation_id LEFT JOIN play_line_speaker s ON s.line_id=l.id
      WHERE c.channel='in_person' AND c.rewound_at IS NULL AND l.speaker='character'`)){
    const frame=parse(record.state_json);
    if(!record.actor||!frame||frame.partial||!frame.members?.includes(record.actor)||!places.has(frame.location_id))continue;
    if(!frames.has(record.actor))frames.set(record.actor,[]);
    frames.get(record.actor).push({scene:record.scene,frame});
  }
  const rows=[],needs=[],missingDressed=new Set(),required=new Set(),contexts=new Map();
  for(const {id,name} of people){
    const cache=new Map(),situations=new Map(),venueRows=new Map();
    const get=outfit=>{
      if(!cache.has(outfit))cache.set(outfit,(sprites?.forCharacter(id,{outfit,beachAlternates:outfit==='swimwear'})||[])
        .filter(s=>spriteAvailable({id},s)));
      return cache.get(outfit);
    };
    const dressed=get('dressed'),absent=!dressed.some(s=>full(s)&&s.expression==='alap'),natural_form=natural(id);
    if(absent)missingDressed.add(id);
    const visit=(locationId,slot,record)=>{
      const place=places.get(locationId);
      if(!place)return;
      if(!contexts.has(locationId))contexts.set(locationId,venue(place)||{});
      const {naturist,ambient}=contexts.get(locationId);
      if(!venueRows.has(locationId))venueRows.set(locationId,venueOutfit(id,place));
      const person={id,sprites:dressed,natural_form,beach_outfit:naturist?'intimate':null,venue_outfit:venueRows.get(locationId)};
      const frame=record?.frame;
      const talk=frame?{channel:'in_person',status:'open',lines:[],clothing:frame.clothing}:null;
      let outfit=visibleOutfit(person,{location_id:locationId,meeting_outfit:ambient},talk);
      if(outfit==='dressed'&&work(id,locationId)&&get('police').length)outfit='police';
      if(!outfits.has(outfit))return;
      const key=locationId+'|'+outfit;
      if(!situations.has(key))situations.set(key,{locationId,place:place.path||place.name,outfit,slots:new Set(),scenes:new Set(),
        reactions:new Map(moods.map(m=>[m,new Set()])),seated:new Set()});
      const r=situations.get(key);
      if(slot!=null)r.slots.add(slot);
      if(!record)return;
      r.scenes.add(record.scene);
      const mood=expressionKey(frame.expressions?.[id]);
      if(!r.reactions.has(mood))return;
      r.reactions.get(mood).add(record.scene);
      const posture=frame.body?.people?.find(p=>p.id===id)?.posture;
      if(['ül','seated','fekszik','lying'].includes(posture))r.seated.add(record.scene+'|'+mood);
    };
    const schedule=parse(one('SELECT value FROM application_settings WHERE key=?','world:schedule:'+id)?.value);
    if(schedule&&!schedule.advisory){
      const add=(cell,slot)=>{if(cell&&(!cell.privacy||cell.privacy==='public'))visit(cell.location_id,slot);};
      if(weekCells?.has(id))weekCells.get(id).forEach(add);
      else{
        for(const [slot,cell] of Object.entries(schedule.hours||{}))add(cell,slot);
        for(const cell of schedule.entries||[])for(const day of cell.days||[])add(cell,day+'|'+cell.slot);
      }
    }
    for(const record of frames.get(id)||[])visit(record.frame.location_id,null,record);
    for(const r of situations.values()){
      const {locationId,place,outfit}=r,list=get(outfit),base=list.find(s=>s.expression==='alap'&&full(s));
      const person={id,[['dressed','police'].includes(outfit)?'sprites':'sprites_'+outfit]:list};
      const available=outfitExpressions(person,outfit),reference=base?.id||null;
      const row={actorId:id,name,outfit,locationId,place,weekly:r.slots.size,observed:r.scenes.size,
        missingDressed:absent,reference,portraits:0,faceExpressions:[],missing:[],attentionBase:!!base&&!available.includes('figyel')};
      if(!base){
        row.missing.push('alap');required.add(id);
        needs.push({...row,expression:'alap'});
      }
      for(const [expression,scenes] of r.reactions){
        const portrait=reactionPortrait(person,expression,outfit);
        const covered=portrait&&(expressionKey(portrait.expression)===expression||expression==='figyel'&&portrait.expression==='alap');
        if(covered){
          if(faceOnly(portrait))row.faceExpressions.push(expression);
          for(const scene of scenes)if(r.seated.has(scene+'|'+expression))row.portraits++;
        }else{
          row.missing.push(expression);
          if(base&&scenes.size)needs.push({...row,expression,observed:scenes.size});
        }
      }
      if(absent||row.missing.length||row.observed||row.faceExpressions.length)rows.push(row);
    }
  }
  const byUse=(a,b)=>b.observed-a.observed||b.weekly-a.weekly||a.actorId.localeCompare(b.actorId);
  needs.sort((a,b)=>Number(b.expression==='alap')-Number(a.expression==='alap')||byUse(a,b));
  return {weekStart,missingDressed:missingDressed.size,missingRequiredBase:required.size,rows:rows.sort(byUse),needs};
}
