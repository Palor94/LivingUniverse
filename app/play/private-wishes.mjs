import {draw} from '../wants.mjs';
import {addDays} from '../world-common.mjs';
import {detail,scale,tastes,disposition} from '../intimate-portrait.mjs';
import {pairNotesSql,verifiedNoteKindSql,pairPaused} from './pair-memory.mjs';
import {mutualFeedback} from './encounter-memory.mjs';

// Derive rather than copy a second history. Each count belongs to a distinct
// closed pair conversation with verified active lines. No group, guest or
// deleted evidence, and no quote from an earlier transcript in the cue.
export function pairExperience(all,id,day,playerId){
  const rows=all('SELECT c.id,c.world_day,l.speaker,l.text,'+verifiedNoteKindSql+' kind '+
    'FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id '+
    'JOIN json_each('+pairNotesSql+') n ON '+verifiedNoteKindSql+" IN ('wish','liked','limit','plan') "+
    "WHERE c.character_id=? AND c.rewound_at IS NULL AND c.status='closed' AND c.channel='in_person' AND c.mode<>'group' "+
    "AND c.world_day<=? AND l.speaker IN ('palor','character') AND length(l.text) BETWEEN 1 AND 400 "+
    'AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) '+
    "AND coalesce(c.participants_json,'[]')='[]' "+
    'AND NOT EXISTS(SELECT 1 FROM play_line_speaker s JOIN active_play_lines a ON a.id=s.line_id WHERE a.conversation_id=c.id) '+
    'ORDER BY c.world_day DESC,c.rowid DESC,l.rowid DESC LIMIT 96',id,day);
  return experienceFrom(rows,day,playerId?mutualFeedback(all,id,playerId,day):[]);
}

const uncertain=/[?"„”*]|(?:^|\s)(?:nem|ne|sem|volna|ha|soha|bárcsak|talán|majd|lehet|vagy|régen)(?!\p{L})/iu;
const knownThemes=[
  ['csók',/csók/iu],['ölelés',/ölel|búj/iu],['lassú tempó',/lass/iu],
  ['simogatás',/simogat/iu],['játékosság',/játékos/iu],['masszázs',/masszázs|masszíroz/iu],
  ['szerepcsere',/szerepcser/iu],['közelség',/közelség/iu]
];
export function experienceFrom(rows,day,feedback=[]){
  const sessions=new Map(),interests=new Map();
  let boundary=false,wish='',wishDay='',plan=false;
  for(const row of rows){
    if(row.kind==='limit'){boundary=row.world_day>=addDays(day,-3);break;}
    if(uncertain.test(row.text))continue;
    const themes=knownThemes.filter(([,re])=>re.test(row.text)).map(([tag])=>tag);
    const own=row.speaker==='character';
    if(own&&row.kind==='wish'&&!wish&&themes.length===1&&row.world_day>=addDays(day,-6)&&/szeretnék|szeretném|vágyom|kívánom/iu.test(row.text)){
      wish=themes[0];wishDay=row.world_day;
    }
    if(own&&row.kind==='plan'&&row.world_day>=addDays(day,-3)&&/kettesben|találkoz|randi/iu.test(row.text))plan=true;
    if(row.kind!=='liked'||!/jólesett|jól esett|tetszett|élveztem|imádtam|szerettem/iu.test(row.text)||!themes.length)continue;
    if(!sessions.has(row.id))sessions.set(row.id,{character:new Set(),palor:new Set()});
    const pair=sessions.get(row.id);
    for(const tag of themes)pair[row.speaker].add(tag);
  }
  for(const item of feedback){
    if(!sessions.has(item.id))sessions.set(item.id,{character:new Set(),palor:new Set()});
    for(const speaker of ['character','palor'])sessions.get(item.id)[speaker].add(item.tag);
  }
  let positive=0;
  for(const s of sessions.values()){
    const shared=[...s.character].filter(tag=>s.palor.has(tag));
    if(shared.length)positive++;
    for(const tag of shared)interests.set(tag,(interests.get(tag)||0)+1);
  }
  const [favorite,times]=[...interests].sort((a,b)=>b[1]-a[1])[0]||['',0];
  return {positive,favorite,times,boundary,wish,wishDay,plan};
}

// A short-lived idea recurs for a few game days. Reopening the interface
// does not advance it. The seed contains stable IDs, never the owner's name.
export function privateWish(p,id,day,experience={}){
  const {preferred,limits}=tastes(p);
  if(experience.boundary||limits.has('szex'))return null;
  const allowed=s=>s&&![...limits].some(t=>s.toLowerCase().includes(t));
  if(allowed(experience.wish))return {topic:experience.wish,origin:'wish',since:experience.wishDay};
  const known=preferred.filter(t=>t.weight>=3&&t.direction!=='látni');
  const choices=[];
  if(allowed(experience.favorite))choices.push({topic:experience.favorite,origin:'shared',weight:Math.min(6,experience.times+2)});
  for(const t of known)choices.push({topic:t.tag,direction:t.direction,origin:'taste',weight:t.weight-2});
  if(experience.positive>=2)for(const text of detail(p,'palor_fantasy').split(/\n/u).map(s=>s.trim()).filter(allowed))
    choices.push({topic:text,origin:'fantasy',weight:4});
  if(!choices.length)return null;
  const period=scale(p,'libido')>.4?2:scale(p,'libido')<-.4?5:3;
  const offset=Math.floor(draw(id+'|cycle')*period);
  const index=Math.floor((Date.parse(day+'T00:00:00Z')/86400000+offset)/period);
  const since=new Date((index*period-offset)*86400000).toISOString().slice(0,10);
  let sample=draw(id+'|'+index+'|private')*choices.reduce((n,x)=>n+x.weight,0);
  const selected=choices.find(x=>(sample-=x.weight)<0)||choices[0];
  return {...selected,since};
}

export function personalCue({profile:p,id,day,experience:e,phase,turn=0,history=[],text='',slow=false,gestures=false}){
  if(e.boundary||phase==='closed')return '';
  const after=phase==='after',flirt=phase==='flirt',physical=phase==='building';
  const recent=history.filter(l=>l.speaker==='character').slice(-5).map(l=>l.text).join(' ').toLowerCase();
  const {limits}=tastes(p);
  if(limits.has('szex'))return '';
  const safe=s=>s&&![...limits].some(t=>s.toLowerCase().includes(t));
  const cues=[];
  const use=(key,prefix)=>{
    const value=detail(p,key);
    if(safe(value)&&!recent.includes(value.toLowerCase()))cues.push(prefix+value);
  };
  if(after)use('intimate_rest','Pihenéskor ezt szeretnéd: ');
  else if(physical||slow){
    use('sensitive_touch','Csak megfelelő, már leírt érintés esetén: ');
    use('intimate_expression','Saját testi jelzésed lehet: ');
  }
  if(!slow&&!after&&!gestures){
    if(flirt)use('intimate_hint','Csak finom utalás: ');
    if(!flirt||e.positive)use('palor_attraction','Ez fog meg Palorban: ');
    if(!flirt)use('palor_exception','Csak Palorral: ');
    const asked=/titk|fantázi|vágysz|mire gondolsz|kíváncsi|mit szeretnél/iu.test(text);
    if(!flirt&&e.positive>=1&&(asked||turn%5===2))use('intimate_confidence','Bizalmasan megoszthatod vele: ');
    if(!flirt&&e.positive>=3&&(asked||turn%7===4))use('intimate_discovery','Formálódó kíváncsiság. Kérdezz rá, ne állítsd megtörténtnek: ');
    const fantasy=asked&&e.positive>=2&&/fantázi|álmodoz/iu.test(text)&&
      detail(p,'palor_fantasy').split('\n').map(s=>s.trim()).find(s=>safe(s)&&!recent.includes(s.toLowerCase()));
    const wish=fantasy?{topic:fantasy,origin:'fantasy'}:privateWish(p,id,day,e);
    if(!flirt&&wish&&safe(wish.topic)&&!recent.includes(wish.topic.toLowerCase())&&(asked||turn%4===0)){
      const why=wish.origin==='shared'?'Korábban mindketten jeleztétek, hogy tetszett':
        wish.origin==='wish'?'Korábban te vetetted fel':'Egy lehetséges saját vágyad';
      cues.push(why+' – '+wish.topic+(wish.direction?' ('+wish.direction+')':'')+'. Csak felvetés, Palor döntését hagyd nyitva.');
    }
    if(!flirt&&e.times>=2&&safe(e.favorite))cues.push('Többször kölcsönösen kedveltétek: '+e.favorite+'. Ebben már magabiztosabb lehetsz, a mostani jelzése az első.');
    if(!flirt&&e.plan)cues.push('Korábban találkozót vetettél fel. Csak akkor térj vissza rá, ha még aktuális.');
  }
  const manner=slow||gestures?'':disposition(p,phase,turn);
  if(manner)cues.push('Hangvétel: '+manner+'.');
  if(!cues.length)return '';
  return ['KETTESBEN PALORRAL – saját belső indíték. Legfeljebb egy ideillő részlet hasson. Ne sorold fel, ne ismételd. Az aktuális kérés és a határok az elsők.',...cues].join('\n');
}

export function encounterPortrait(all,args){
  if(pairPaused(all,args.id,addDays(args.day,-1),args.day))return '';
  return personalCue({...args,experience:pairExperience(all,args.id,args.day,args.playerId)});
}
// Select from the already approved invitation vocabulary. Only a private,
// otherwise eligible initiative reaches this function. Never copy a quote.
export function wishStep(idea,fallback){
  if(!idea||fallback==='privacy'||idea.direction==='látni')return fallback;
  if(idea.direction==='kapni')return 'ask';
  return new Map([['csók','kiss'],['ölelés','hold'],['lassú tempó','slow'],['lassabb tempó','slow'],
    ['játékosság','play'],['simogatás','touch'],['gyengédség','slow'],['nyugodt tempó','slow']
  ]).get(idea.topic)||fallback;
}
// An offscreen thought can guide a previously eligible follow-up. Neither
// a private tag nor the text of a private fantasy enters the message channel.
export function offscreenWish(all,p,id,day,mayWrite,playerId){
  if(pairPaused(all,id,addDays(day,-1),day))return '';
  const e=pairExperience(all,id,day,playerId),wish=privateWish(p,id,day,e);
  if(!wish)return '';
  const cue=wish.origin==='shared'?'Egy kölcsönösen kedvelt pillanat jut eszedbe Palorral.':
    wish.origin==='wish'?'Eszedbe jut, amit magad kértél Palortól.':
    wish.origin==='fantasy'?'Kíváncsi vagy, milyen lenne Palorral egy új helyzet.':'Elképzelsz egy neked tetsző pillanatot Palorral.';
  return cue+' Ez csak saját gondolat. '+(mayWrite?'A meglevő közös ügyhöz illő kettesben töltött alkalmat javasolhatsz, intim részletek nélkül.':'Emiatt ne küldj üzenetet.');
}
