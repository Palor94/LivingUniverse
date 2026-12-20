import {BODY_CONTINUITY_EN} from './body-continuity.mjs';
import {spriteDirections} from './public/sprite-plan.js';
// English generation prompts for consistent character figures (visual-novel sprites).
// Built only from the character's APPROVED appearance (canon) and his approved reference
// images, which the user attaches in Grok. Identity is never invented here.
export const FIGURE_EXPRESSIONS=Object.freeze([
  {file:'alap',hu:'alap',en:'a calm, neutral, natural expression'},
  {file:'mosoly',hu:'mosoly',en:'a warm, genuine smile'},
  {file:'nevet',hu:'nevet',en:'laughing openly'},
  {file:'ideges',hu:'ideges',en:'an annoyed, irritated expression with a slight frown'},
  {file:'szomoru',hu:'szomorú',en:'a sad, downcast expression'},
  {file:'meglepett',hu:'meglepett',en:'a surprised expression, eyebrows raised'},
  {file:'flortol',hu:'flörtöl',en:'a confident, teasing half-smile'}
]);

// Background for a place: the full path tells where it is; three time-of-day versions.
export function backgroundPrompt({name,path,folder}){
  const base=`Photorealistic wide 16:9 background photo of "${name}" (${path}), Hungary, for a visual-novel game. Eye-level view, empty of people and cars in the foreground, no readable text, no logos, no watermark. Natural, believable details of a real Hungarian place; if it is a real public place, match its real look. Calm composition with free space in the lower middle where characters will stand.`;
  return {base:base+' Light: ordinary daylight.',evening:base+' Light: early evening, warm low sun and first lamps.',night:base+' Light: night, artificial lights, deep shadows.',
    save_as:`${folder}\\nappal.png · este.png · ejjel.png`,folder};
}
// A picture of Palor and one character together at a place (for photo scenes). Explicit
// wording is added only when their relationship stage is intimate.
// useReferences:false (a character not recorded as invented): no photographs of him are
// used, only his appearance notes, and the moment stays everyday.
// palorReferences:false – Palor's photos are not used either; he is drawn from his notes.
// The moment of a talk (its latest beat), never beyond what the relationship stage allows.
const BEAT_MOMENT={talk:'talking with each other',flirt:'flirting, standing close, playful looks',kiss:'kissing',undress:'undressing each other, partly undressed',sex:'having consensual sex',after:'lying together afterwards, relaxed and close'};
const BEAT_RANK={talk:0,flirt:1,kiss:1,undress:2,sex:3,after:2},STAGE_RANK={none:0,flirt:2,intimate:3};
export const beatAllowed=(beat,stage)=>!!BEAT_MOMENT[beat]&&BEAT_RANK[beat]<=(STAGE_RANK[stage]??0);
// A talk goes into a picture only while its latest beat stays within the allowed stage.
export const talkInBounds=(talk,stage)=>!!talk&&(!talk.beat||beatAllowed(talk.beat,stage));
export function sceneContent(talk,stage){
  if(!talk)return stage==='intimate'?'sexual_activity':stage==='flirt'?'nudity':'non_intimate';
  if(!talkInBounds(talk,stage))return 'non_intimate';
  const explicit=stage==='intimate'&&talk.lines?.some(l=>String(l.text||'').trim());
  if(explicit&&talk.beat==='sex')return 'sexual_activity';
  return explicit&&talk.beat==='after'||talk.beat==='undress'?'nudity':'non_intimate';
}
// Owner 2026-11-30: an intimate-stage sex scene is pictured as the lines tell it, nude and
// uncensored; nothing is softened, covered, added or changed.
const EXPLICIT='Content: explicit, uncensored adult image of the pictured adult men. Show the nude anatomy and sex act exactly as their latest lines describe. Keep clothing that is lowered where it actually rests. Keep anatomical contact and any natural occlusion consistent; do not add coverings, change the act or crop it out.';
const LIGHT={reggel:'soft morning light',delutan:'daylight',este:'warm early-evening light, first lamps on',ejszaka:'night, artificial light, deep shadows'};
// Anatomy of an explicit snapshot (owner 2026-11-30: penises merged, pointed the wrong way and
// changed size; penetration was drawn outside the body). The act comes from the play body tracker
// (play/body-tracker.mjs, Hungarian values). The camera must respect depth:
// the number of people is never a quota for visible body parts.
const TARGET_EN={'ánusz':'anus','végbél':'anus','segg':'anus','segglyuk':'anus','száj':'mouth','pénisz':'penis','herék':'testicles','mellbimbó':'nipple','fenék':'buttocks','nyak':'neck','comb':'thigh','mellkas':'chest','has':'belly','hát':'back'};
const PART_EN={'pénisz':'penis','ujj':'fingers','kéz':'hand','nyelv':'tongue','száj':'mouth','szexjáték':'sex toy'};
const VERB_EN={csókol:'kisses',simogat:'caresses',markol:'grips',dörzsöl:'rubs',nyal:'licks'};
function actSentence(a){
  const by=a.by_name,to=a.to_name,target=TARGET_EN[String(a.target||'').toLocaleLowerCase('hu')]||'',part=PART_EN[a.with]||'';
  if(!by||!to)return '';
  if(a.act==='behatol'){if(part&&part!=='penis')return `${by} penetrates ${to}${target?"'s "+target:''} with ${part==='sex toy'?'the sex toy':'his '+part}.`;const tool='his erect penis';return `${by} penetrates ${to}${target&&target!=='anus'?`'s ${target}`:"'s anus"} with ${tool}, part of the shaft hidden inside ${to}, its base at ${by}'s own groin.`;}
  if(a.act==='szop')return `${by} sucks ${to}'s penis: ${to}'s penis is in ${by}'s mouth.`;
  if(a.act==='maszturbál')return a.by===a.to?`${by} strokes his own penis with his hand.`:`${by} strokes ${to}'s penis with his hand.`;
  return VERB_EN[a.act]?`${by} ${VERB_EN[a.act]} ${to}'s ${target||'body'}${part&&part!=='body'?` with his ${part}`:''}.`:'';
}
// Owner 2026-12-06: the tracker kept "Márkó ül az ágy szélén" from an earlier moment while Palor was on
// all fours; the scene text said he sat, and Sogni drew his hand at Palor's anus instead of his penis.
// The penetrating man's groin must reach the other man, so his body placement is fixed from the
// receiver's posture and wins over a stale sitting or lying posture in the scene text.
const GIVER_PLACE={
  'négykézláb':(by,to)=>`${to} is on all fours; ${by} kneels directly behind him (upright or leaning over his back), or stands at the edge of the bed`,
  'előrehajol':(by,to)=>`${to} bends forward; ${by} stands directly behind him`,
  'hason fekszik':(by,to)=>`${to} lies on his stomach; ${by} lies or kneels on top of him from behind`,
  'oldalt fekszik':(by,to)=>`${to} lies on his side; ${by} lies on his side right behind him`,
  'hanyatt fekszik':(by,to)=>`${to} lies on his back with his legs raised; ${by} kneels between his thighs`
};
function placement(a,body){
  const posture=(body?.people||[]).find(p=>p.id===a.to)?.posture,place=GIVER_PLACE[posture];
  const where=place?place(a.by_name,a.to_name)+', ':'';
  return `Position: ${where}${a.by_name}'s groin is pressed against ${a.to_name}'s buttocks, so his penis goes straight from his own groin into ${a.to_name}. This placement overrides any other posture given for ${a.by_name} in the scene text. ${a.by_name}'s hands are where the scene puts them (hips, waist, back or neck); no hand or finger is at or in ${a.to_name}'s anus.`;
}
export function explicitAnatomy(body,count=2){
  const acts=(body?.acts||[]).map(actSentence).filter(Boolean).slice(0,4);
  const penetration=(body?.acts||[]).find(a=>a.act==='behatol'&&(!a.with||a.with==='pénisz')&&a.by!==a.to);
  return [
    `Anatomy: preserve each person's own anatomy and the size and shape of his own body reference. No doubling, merging or swapping. Parts may be partially or fully hidden. Do not invent visible parts to match the cast count.`,
    acts.length?'Act: '+acts.join(' '):'',
    penetration&&count===2&&(!penetration.target||TARGET_EN[String(penetration.target).toLocaleLowerCase('hu')]==='anus')?placement(penetration,body):'',
    'Camera: '+(count>2?'Keep the viewpoint and frame the whole group. ':'')+'Respect the viewpoint, framing and natural occlusion. Keep anything hidden by contact, a body, clothing or the edge of the frame out of view. Do not change the pose to reveal it.'
  ].filter(Boolean).join('\n');
}
// talk (optional, 2026-11-13): {beat, memo, lines:[{who,text}], slot} from the open conversation, so
// the picture shows what is happening now, not only who is where.
// talk.description (owner 2026-11-30, Sogni snapshots): a scene description written from the talk
// (scene-description.mjs). When present it replaces the summary and the raw lines entirely.
export function scenePrompt({palor,name,place,path,stage,activity,folder,useReferences=true,appearance='',palorReferences=true,palorAppearance='',intimateAllowed=useReferences,talk=null,companions=[]}){
  if(!intimateAllowed)stage='none';
  const notes=(who,text)=>`${who} is drawn only from these notes, never from a photograph of a real person: ${String(text).replace(/\s+/g,' ').trim().slice(0,600)||'an ordinary adult male'}.`;
  const cast=[palor,name,...companions.map(c=>c.name)],group=cast.length>2;
  const subjects=group?'the '+cast.length+' adult men':'the two adult males';
  const mood=stage==='intimate'?'an intimate, consensual moment between '+subjects+', sensual and close':stage==='flirt'?'a flirty, close, playful moment between '+subjects:'an everyday friendly moment between '+subjects;
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const beat=talk&&beatAllowed(talk.beat,stage)?talk.beat:null;
  // Lines and summary go in only while the talk stays within the allowed stage.
  const inBounds=talkInBounds(talk,stage);
  const lines=inBounds?(talk.lines||[]).filter(l=>clean(l.text)).slice(-8):[];
  const described=inBounds&&lines.length>0?clean(talk.description):'';
  const explicit=stage==='intimate'&&(beat==='sex'||beat==='after')&&lines.length>0;
  const source=described?'the scene description below shows':'their latest lines describe';
  const moment=explicit?`Moment: exactly the moment ${source}, ${mood.replace(/^an? /,'')}.`:`Moment: ${beat?`${BEAT_MOMENT[beat]}, ${mood.replace(/^an? /,'')}`:mood}${activity&&!beat?`; ${name} is ${activity}`:''}.`;
  // 2026-11-30: in an explicit snapshot the act, its anatomy and the camera come right after the
  // identity line; the long appearance notes (the references carry face and hair) follow them.
  const act=explicit?[moment,(beat==='after'?'Content: explicit, uncensored adult image. Show the aftermath exactly as described, including the actual state of dress and contact.':EXPLICIT).replace('their latest lines describe',source),described?`Scene: ${described}`:'',
    beat==='sex'?explicitAnatomy(talk?.body_state,cast.length):explicitAnatomy(null,cast.length).split('\n')[0]]:[];
  return {content_expected:sceneContent(talk,stage),prompt:[`Photorealistic photo of ${cast.join(' and ')} together at "${place}" (${path}).`,
    'Identity: '+[palorReferences?`${palor} matches his attached approved reference photos exactly (face, hair, body, body hair).`:notes(palor,palorAppearance),
      useReferences?`${name} matches his attached approved reference photos exactly (face, hair, body, body hair).`:notes(name,appearance)].join(' '),
    ...companions.map(c=>c.useReferences?c.name+" matches his own attached reference images.":notes(c.name,c.appearance)),
    ...act,
    described&&talk.staging,
    talk?.body_state ? "Respect limb depth individually. Allow the far arm or leg to disappear behind the other body. When straddling, keep one knee on each side of the partner." : "",
    !described&&inBounds&&clean(talk.picture_description)?'Current visible moment (Hungarian). Prefer these details to earlier dialogue: '+clean(talk.picture_description):'',
    BODY_CONTINUITY_EN,
    useReferences&&appearance?`Approved appearance notes for ${name}: ${clean(appearance).slice(0,2500)}`:'',
    palorReferences&&palorAppearance?`Approved appearance notes for ${palor}: ${clean(palorAppearance).slice(0,2500)}`:'',
    explicit?'':described?'Moment: follow the described action, distance and mood at this instant.':moment,
    talk?.slot&&LIGHT[talk.slot]?`Time of day: ${LIGHT[talk.slot]}.`:'',
    described&&!explicit?`Scene: ${described}`:'',
    !described&&inBounds&&talk.body?.length?`Current positions and contact (Hungarian). The player's correction takes priority over earlier positions:\n${talk.body.map(clean).filter(Boolean).join('\n')}`:'',
    !described&&inBounds&&clean(talk.memo)?`What happened so far in their conversation (Hungarian): ${clean(talk.memo).slice(0,700)}`:'',
    !described&&lines.length?`Their latest lines (Hungarian). Use them for the situation, mood, clothing, gestures, objects and the details they mention; never write any of this text into the image:\n${lines.map(l=>`${l.who}: ${clean(l.text).slice(0,260)}`).join('\n')}`:'',
    group?'Composition: show exactly '+cast.length+' named men, each once, with distinct faces, bodies and silhouettes. Preserve the described positions, contact and depth. No other people, text or watermark.':explicit?'Composition: both men in frame with natural overlap, natural poses, believable light for the place; no text, no watermark. Both are adults.'
      :'Composition: both men clearly visible, natural poses, candid camera at eye level, believable light for the place; no text, no watermark. Both are adults.'].filter(Boolean).join('\n'),
    save_as:`${folder}\\${place} - 1.png`,folder,
    howto:`Save the image into ${folder} with a name that starts with the place ("${place} - 1.png"). Add "hetkoznapi", "felmeztelen", "meztelen" or "szex" to the file name to mark its content; otherwise it counts as intimate until you mark it in the game.`};
}

export function figurePrompt({name,appearance,referenceCount,folder,useReferences=true,folderOnly=false,plan}){
  const identity=folderOnly
    ?`Identity: use only the listed pictures from ${name}'s character folder. Match the same adult male's face, hair, beard, skin, body hair and body proportions. These are generation inputs, not automatic canon approval. Never invent a substitute person; stop if the supplied pictures do not establish his identity.`
    :!useReferences
    ?`Identity: build him only from the appearance notes below; do not use or imitate a photograph of a real person.`
    :referenceCount
    ?`Identity: match the attached approved reference photos of ${name} exactly — same face, hair, beard, skin, body hair, height and body proportions. Do not beautify or change his age or build.`
    :`Identity: attach ${name}'s approved reference photos before generating; without them the figure will not look like him.`;
  const base=[
    `Create a photorealistic full-body character figure of ${name}, an adult male, for a visual-novel game. If his notes or pictures show a non-human or fantasy being, draw him as that being, not as a human.`,
    identity,
    BODY_CONTINUITY_EN,
    appearance?`Approved appearance notes: ${appearance.replace(/\s+/g,' ').trim().slice(0,900)}`:'',
    folderOnly&&!plan?'Continuity: use the supplied pictures to preserve the same person and visible build across the dressed and shirtless rows. Complete body areas hidden by cropping or clothing naturally and anatomically consistently with the visible proportions; do not stop because an area is covered. Keep the same chosen outfit, trousers and shoes in every expression version.':'',
    ...spriteDirections(plan)
  ].filter(Boolean).join('\n');
  const variants=FIGURE_EXPRESSIONS.slice(1).map(x=>`${x.file}.png — "Same person, same outfit, pose, light, background and framing as the previous image; change only the facial expression to ${x.en}."`).join('\n');
  return {base,variants,save_as:`${folder}\\alap.png`,folder,
    howto:`ChatGPT makes the figures (owner, 2026-11-15): paste the ChatGPT order into a chat with the Living Universe connector; it generates each picture and saves it into the app itself. Manual fallback: ${useReferences?`attach ${name}'s approved reference photos and send`:'send (without any photo)'} the base prompt, save the result as alap.png into ${folder}, then each expression in the same chat under its file name. The app picks the files up and removes the green background.`};
}
// The figure order for ChatGPT (owner, 2026-11-15: "Chatgpt csinálja az alakpromtokat"): one message
// for a chat with the Living Universe connector. ChatGPT takes the brief from the app (prompt and
// allowed references), generates natively and hands the picture back with finish_generation_job.
// missing: {dressed, shirtless, intimate} → expression file names still without a figure.
export function chatgptFigureOrder({id,name,missing}){
  const rows=[['dressed','hétköznapi ruhában, teljes alak'],['police','rendőregyenruhában, teljes alak'],['shirtless','félmeztelen, teljes alak'],['underwear','alsóneműben, teljes alak'],['swimwear','úszónadrágban, teljes alak'],['intimate','félmeztelen, derékig']].filter(([k])=>missing[k]?.length);
  if(!rows.length)return `${name}: minden alakja megvan; nincs teendő.`;
  return [`Use the Living Universe connector. Make the visual-novel figures of ${name} (character_id ${id}) yourself, inside the app. Never ask me to download or save anything.`,
    `Missing figures (outfit → expressions): ${rows.map(([k,hu])=>`${k} (${hu}): ${missing[k].join(', ')}`).join('; ')}.`,
    `For each one, dressed row first and "alap" first in every row: call start_generation_job {target:"figure", character_id:"${id}", expression, outfit}, generate the picture natively from the brief's prompt with the references it allows (same man, same outfit, pose, light, green background and framing in the whole row), then call finish_generation_job with the picture attached and outcome "done".`,
    'If the brief says the references are missing, stop and tell me. If your generator declines, call finish_generation_job with outcome "refused" and the reason, and go on; never reword a request to get around a refusal.',
    'Draw only this character. Presentation only: no canon, profile or catalogue change. Up to six pictures per answer; then report in Hungarian what was saved and what is left, and wait until I write "tovább".'].join('\n\n');
}

// The place supplies the lighting and pose, while the desktop stage supplies its own backdrop.
export function cutoutPrompt(scene){
  return scene+'\nOutput asset: one isolated group sprite on a fully transparent PNG canvas. Preserve the subject identities, relative positions, overlap and action from the scene. Light them for the named room. Show each complete silhouette, including head, hands and feet with a small clear margin. Leave the room, furniture surfaces, scenery, lettering and cast shadows out of the pixels. Use actual alpha transparency.';
}
