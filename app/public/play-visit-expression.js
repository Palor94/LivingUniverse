// Only visible cues from this visit affect the picture. No profile, diary
// text or off-screen relationship is read here. Leave the pose resolver in
// charge of posture, props and room placement.
import {featuredKey} from './play-featured-cast.js';
import {expressionKey,faceOnly,outfitRows,physicalActions,spriteAvailable,visiblePosture} from './play-seating.js';

// Different first beats for the same playful invitation. A quiet visit and
// an offer to get closer have separate palettes below.
const greeting={
  pakozdi:'mosoly',attila:'meglepett',dani:'mosoly',dezso:'mosoly',
  marko:'nevet',norbi:'nevet',nicolas:'meglepett',peter:'mosoly',
  domi:'nevet',mark:'mosoly',jiwan:'meglepett',kornel:'szemuveg-igazitas',
  zoli:'mosoly',barni:'nevet',abel:'meglepett',gabor:'mosoly'
};

function faceCue(text){
  const action=expressionKey(text);
  if(/\b(?:meglepod|felvonom a szemoldok|elkerekedik a szem)/.test(action))return 'meglepett';
  if(/\b(?:elnevet|felnevet|nevet(?:ek)?\b|kuncog|felrohog|elrohog)/.test(action))return 'nevet';
  if(/\b(?:rakacsint|kacsint|kacsingat|flortol)/.test(action))return 'flortol';
  if(/\b(?:elmosolyod|mosolyg|ramosolyog|vigyorog|vigyorgok|elvigyorod)/.test(action))return 'mosoly';
  return null;
}

function performed(person,talk,place){
  if(talk.status!=='open'||talk.channel!=='in_person'||talk.location_id!==place.node?.location_id)return null;
  const group=talk.mode==='group';
  if(group?!talk.participants?.some(p=>p.id===person.id):talk.character?.id!==person.id)return null;
  const line=talk.lines?.findLast(l=>l.speaker==='character'&&!l.pending&&
    (l.speaker_id?l.speaker_id===person.id:!group)&&(!talk.moved_at||l.created_at>talk.moved_at));
  if(!line)return null;
  for(const action of physicalActions(line.text).reverse()){
    const mood=faceCue(action);
    if(mood)return mood;
  }
  return null;
}

// The uniform is supplied as the everyday row on duty. Never mix those
// clothes with the off-duty set, even if both rows have the same mood.
export function standingRow(person,outfit){
  if(!['dressed','shirtless'].includes(outfit))return [];
  const rows=outfitRows(person,outfit).filter(s=>s.id&&!faceOnly(s)&&!s.torso_only&&
    !s.placement&&!s.pose_scale&&!s.image_id&&!s.image_sha256&&!s.location_id&&!s.camera&&
    (!s.width||!s.height||s.width<=s.height));
  const base=rows.find(s=>s.expression==='alap'),kind=base?.outfit||outfit;
  if(!base||kind!==outfit&&!(kind==='police'&&outfit==='dressed'))return [];
  return rows.filter(s=>(s.outfit||outfit)===kind);
}

function firstTake(person,outfit,keys){
  const rows=standingRow(person,outfit);
  for(const key of keys){
    if(rows.some(s=>expressionKey(s.expression)===key))return key;
  }
  return null;
}

export function visitExpression(person,{place,clock,talk,mood,outfit,skip}={}){
  const actor=featuredKey(person?.id);
  if(!actor||skip||!place||place.image_busy||person.posture==='sleep'||person.routine_outdoor||
    !['shirtless','dressed'].includes(outfit))return mood;
  if(talk){
    // Keep an explicit expression selected for this reply. A performed
    // action fills a neutral or missing expression, including a seated
    // reaction beside the line without moving the man out of his chair.
    if(mood&&expressionKey(mood)!=='alap')return mood;
    const action=performed(person,talk,place);
    return action&&firstTake(person,outfit,[action])||mood;
  }
  if(person.routine_pose||person.routine_prop||person.street_walk)return mood;
  const decision=person.personal_decision||person.room_return;
  const event=place.initiative?.actor_id===person.id&&place.initiative;
  if(event?.text&&event.actions?.length){
    if(event.kind==='intimacy')return firstTake(person,outfit,['flortol','mosoly'])||mood;
    if(event.kind==='closeness')return firstTake(person,outfit,['mosoly','flortol'])||mood;
    if(event.kind==='challenge')return firstTake(person,outfit,['nevet','mosoly'])||mood;
    return firstTake(person,outfit,['mosoly'])||mood;
  }
  if(!decision)return mood;
  // Repeat visits may carry a new beat. Keep it stable through resizes,
  // redraws and refreshes in the same game slot.
  const cue=faceCue(decision.cue);
  if(cue&&cue!=='flortol')return firstTake(person,outfit,[cue,'mosoly'])||mood;
  if(person.mood==='bad')return firstTake(person,outfit,['ideges'])||mood;
  const {variant,phase}=decision.story||{};
  if(variant==='play')return firstTake(person,outfit,['nevet','mosoly'])||mood;
  if(variant==='together')return firstTake(person,outfit,['mosoly'])||mood;
  if(!decision.lead&&!person.room_return&&decision.stage===1&&!phase)return mood;
  const turn=Number(String(clock?.day||'').slice(-2))+(clock?.slot_index||0)+(phase??decision.stage??0);
  return firstTake(person,outfit,turn%2?[greeting[actor],'mosoly']:['mosoly'])||mood;
}

// Only an ordinary upright figure can briefly change to another take.
// The room camera and the position of his feet stay exactly where they are.
export function visitGesture(person,visibleId,{scene,previous,dorm,wardrobe,baseOnly=false}={}){
  const actor=featuredKey(person?.id);
  if(!person?.id||!actor&&scene?.owner!==person.id||!visibleId||person.street_walk||person.routine_outdoor||person.routine_pose||person.routine_prop||
      person.posture==='sleep'||person.mood==='bad'||/alszik|alvás|szundít|fekszik|pihen az ágy/iu.test(person.activity||''))return null;
  const posture=visiblePosture(person,null);
  if(posture&&posture.state!=='standing')return null;
  for(const outfit of wardrobe?[wardrobe]:['dressed','shirtless']){
    const rows=standingRow(person,outfit);
    const base=rows.find(s=>s.id===visibleId);
    if(!base)continue;
    const key=expressionKey(base.expression);
    if(baseOnly&&key!=='alap')return null;
    if(!['alap','mosoly','nevet','meglepett','flortol'].includes(key))return null;
    if(actor==='kornel'&&dorm&&outfit==='dressed'&&key==='alap'){
      const glasses=person.room_poses?.find(s=>s.id&&s.id!==visibleId&&s.expression==='szemuveg-igazitas'&&
        s.outfit==='room_pose'&&spriteAvailable(person,s)&&!faceOnly(s)&&!s.torso_only);
      if(glasses)return glasses;
    }
    const first=scene?.owner===person.id?scene.gesture:greeting[actor];
    const playful=person.personal_decision?.story?.variant==='play';
    const choices=key==='flortol'?['mosoly']:key==='nevet'?['mosoly','alap']:
      key==='meglepett'?['mosoly','alap']:key==='mosoly'?(playful?['nevet','alap']:['alap']):
        [first,'mosoly',playful||person.mood==='good'?'nevet':null,person.room_return?'meglepett':null];
    const takes=choices.filter(Boolean).map(k=>rows.find(s=>s.id!==visibleId&&expressionKey(s.expression)===k)).filter(Boolean);
    return takes.find(s=>s.id!==previous)||takes[0]||null;
  }
  return null;
}
