import {addDays,localDay} from '../world-common.mjs';
import {draw} from '../wants.mjs';
import {featuredKey} from '../public/play-featured-cast.js';
import {projects} from './featured-projects.mjs';
import {projectPlace} from './featured-places.mjs';

export const putAside='Ezt a tervet most tegyük félre. Mesélj valami másról!';
const norm=s=>s.toLocaleLowerCase('hu').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const routes=['together','play'];
const options=new Map(Object.entries(projects).map(([key,p])=>{
  const choices=new Map();
  for(const variant of routes)for(const step of ['offer','follow','finish']){
    choices.set(norm(p[variant][step]),{variant,step});
  }
  return [key,choices];
}));

// Local calendar days, including 23/25-hour days. The object can progress
// while Palor is away. Peeking or reloading never starts a collaboration.
function ownPhase(id,day){
  const n=Date.parse(day+'T00:00:00Z')/86400000;
  const offset=Math.floor(draw(id+'/project')*8);
  return Math.floor(((n+offset)%8+8)%8/2);
}
function choice(key,line){
  // An unrelated boundary still suppresses approaches via maySignal. Only
  // the project-specific decline puts this particular undertaking on hold.
  const text=norm(line);
  return options.get(key).get(text)||(text===norm(putAside)?{step:'pause'}:null);
}

function moment(id,key,day,last){
  const p=projects[key],variant=last?.variant||'own',route=p[variant];
  if(!route){
    const phase=ownPhase(id,day);
    return {stage:1,cue:p.cue,lines:[p.together.offer,p.play.offer,putAside],
      story:{key,title:p.title,variant,phase,detail:p.steps[phase]}};
  }
  const done=last.step==='follow';
  return {stage:done?3:2,cue:done?route.result:route.change,
    lines:done?[route.finish,putAside]:[route.follow,p[variant==='together'?'play':'together'].offer,putAside],
    story:{key,title:p.title,variant,phase:done?3:2,detail:done?route.result:route.change}};
}

// Replay recent, one-to-one, actually sent lines, in order. Never store
// an acceptance alongside the journal. Undoing its source removes the branch.
export function projectMoments(all,ids,location,at){
  const actors=new Map(ids.filter(id=>projectPlace(id,location)).map(id=>[id,featuredKey(id)]));
  const result=new Map();
  if(!actors.size)return result;
  const day=localDay(at),start=new Date(addDays(day,-14)+'T00:00:00').toISOString();
  const rows=all(`SELECT * FROM (
    SELECT c.character_id AS actor,l.text,l.created_at,json_extract(f.state_json,'$.location_id') AS place,
      row_number() OVER (PARTITION BY c.character_id ORDER BY l.rowid DESC) AS seq
    FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id
    JOIN play_line_frames f ON f.line_id=l.id
    WHERE c.character_id IN (${[...actors.keys()].map(()=>'?').join(',')})
      AND c.channel='in_person' AND c.mode IN ('normal','intimate') AND c.rewound_at IS NULL
      AND l.speaker='palor' AND l.created_at BETWEEN ? AND ?
      AND json_array_length(f.state_json,'$.guests')=0
      AND json_array_length(f.state_json,'$.members')=1 AND json_extract(f.state_json,'$.members[0]')=c.character_id
    ) WHERE seq<=96 ORDER BY seq DESC`,...actors.keys(),start,at.toISOString());
  const history=new Map();
  for(const row of rows){
    if(!projectPlace(row.actor,row.place))continue;
    const picked=choice(actors.get(row.actor),row.text);
    if(!picked)continue;
    const previous=history.get(row.actor),date=localDay(new Date(row.created_at));
    if(picked.step==='follow'||picked.step==='finish'){
      if(!previous||previous.variant!==picked.variant||previous.day>=date||previous.day<addDays(date,-6)||
        previous.step!==(picked.step==='follow'?'offer':'follow'))continue;
    }
    history.set(row.actor,{...picked,day:date});
  }
  for(const [id,key] of actors){
    const last=history.get(id);
    if(last?.day===day||last?.step==='pause'&&last.day>=addDays(day,-3)||
       last?.step==='finish'&&last.day>=addDays(day,-2))continue;
    const active=last?.variant&&last.step!=='finish'&&last.day>=addDays(day,-6);
    result.set(id,moment(id,key,day,active?last:null));
  }
  return result;
}

export function projectHint(m){
  if(!m?.story)return [];
  const {title,detail,variant}=m.story;
  const before=variant==='own'?'A saját ötleted, nem közös emlék.':
    'Palor korábban ezt javasolta: „'+projects[m.story.key][variant][m.stage===3?'follow':'offer']+'” A javaslatból ne következtess közös eseményre.';
  return ['Most látható részlet a saját tervedből („'+title+'”): '+detail+' '+before+
    ' A konkrét kérdésre válaszolj a saját hangodon. A játékos helyett ne dönts.'];
}
