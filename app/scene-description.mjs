// Owner 2026-11-30: a Sogni conversation snapshot carries a short scene description written by
// Grok instead of the raw dialogue. The description must stay faithful to the talk: it keeps
// every act and each man's attitude as the lines show it (a refusal stays a refusal), and it
// never adds, softens, escalates or hides anything. It is a better prompt, not a way around a
// provider's refusal: a declined picture is still never reworded or resubmitted automatically.
export const SCENE_DESCRIPTION_MAX=1500;

const SYSTEM=[
  'You write the scene part of a photo prompt from a role-play conversation between two adult men.',
  'Return JSON {"scene":"...","refused":false} only.',
  // 2026-11-30: a free-text description once dropped a refusal ("tense posture" only), so the
  // refusal is now a separate yes/no answer that the app acts on; it is not left to wording.
  '"refused" is true when, in the summary or the lines, either man has refused, objected to, resisted or asked to stop the sexual contact and has not since clearly agreed of his own will, in his own words. Giving in, going silent, freezing, calling it a mistake, or the other man narrating that he stops resisting is not agreement. Otherwise "refused" is false.',
  // Owner 2026-11-30: "not so fast" was read as a refusal and stopped a snapshot of a wanted scene.
  'A wish about pace or manner while the contact goes on (slower, not so fast, gentler, harder, deeper, a short pause to adjust, a change of position) is not a refusal, an objection, resistance or a request to stop, and alone it never makes "refused" true. Only refusing or ending the contact itself, saying he does not want it, or resisting it does.',
  'The scene: English, at most 700 characters, present tense, third person, using their names. Describe the single latest moment as a camera would see it: where each man is, his posture and position relative to the other, what each one does with his hands and body, the state of his clothing, his facial expression, and the objects and setting details the talk mentions.',
  'Use current_picture_hu as the latest visible state. Prefer tracked details and player corrections over earlier dialogue. Do not infer missing clothing or revive ended contact.',
  'Be faithful to the lines. Keep exactly what happens; do not add, escalate, soften, tone down or leave out any act.',
  // 2026-11-30: the play body tracker's state (Hungarian): who lies or kneels where, who is on top, who is inside whom.
  'If "tracked_body_position_hu" is given, it is the checked current position of each man and their contact (a "Javítás" line is the player\'s own correction and wins). Use it for who is on top, below or behind and who penetrates whom, unless the latest lines clearly changed it since.',
  // Owner 2026-12-06: a stale "sits on the edge of the bed" for the penetrating man made the picture use his hand.
  'When one man penetrates the other with his penis, place them so that it is physically possible: the penetrating man\'s groin is against the other\'s buttocks (for example kneeling or standing directly behind a man on all fours). Never describe him sitting back or apart from the other man while he is inside him, even if an earlier tracked posture says so.',
  // Owner 2026-11-30: lowered trousers must read clearly in the picture.
  "Always state each man's clothing below the waist. When his trousers (with or without underwear) have been opened or pulled down for a sexual act, write plainly that they are down around his ankles, or that they are off if the lines say they were taken off; never leave them half on.",
  "Keep each man's attitude exactly as the lines show it. If one of them refuses, objects, resists, freezes or says no, state that plainly; never describe it as consent, desire or enthusiasm, and never invent consent that the lines do not show.",
  'Do not describe faces, bodies, hair, age or other appearance traits beyond the momentary state (appearance comes from reference photos). Do not invent facts the lines do not give; if something is unclear, describe less.',
  'No quotations, no dialogue, no words that should be written into the image.'
].join('\n');

// talk: {memo, lines:[{who,text}]} from scene-images.talkContext. ask: the world engine's capped
// JSON ask(system,user,maxTokens). Returns {scene, refused}. Throws when no usable answer comes
// back (a missing refusal answer included); the caller then stops the order instead of falling
// back to the raw dialogue.
export async function describeTalkScene({ask,palor,name,place,talk,men=[palor,name]}){
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const lines=(talk?.lines||[]).map(l=>({who:clean(l.who),text:clean(l.text).slice(0,600)})).filter(l=>l.text).slice(-8);
  if(!lines.length)throw Object.assign(new Error('There is no conversation to describe.'),{code:'SCENE_DESCRIPTION_EMPTY'});
  const body=(Array.isArray(talk?.body)?talk.body:[]).map(clean).filter(Boolean).slice(0,12);
  const user=JSON.stringify({men,place,...(talk.picture_description?{current_picture_hu:talk.picture_description}:{}),summary_so_far_hu:clean(talk.memo).slice(0,1200)||null,latest_lines_hu:lines,...(body.length?{tracked_body_position_hu:body}:{})});
  const group=men.length>2;
  const system=group?SYSTEM.replace('between two adult men','among the named adult men').replace('either man','any participant')
    .replace('at most 700 characters','at most 1400 characters').replace('relative to the other','relative to the other named men')
    +'\nKeep every named participant in frame. For each described contact, name both participants. Keep a bystander separate when the lines show him watching.':SYSTEM;
  const out=await ask(system,user,group?820:500);
  const scene=typeof out?.scene==='string'?clean(out.scene):'';
  if(out?.__truncated||!scene||typeof out.refused!=='boolean')throw Object.assign(new Error('Grok did not return a usable scene description.'),{code:'SCENE_DESCRIPTION_INVALID'});
  // A cut description could lose a refusal at its end: too long is an error, never trimmed.
  if(scene.length>SCENE_DESCRIPTION_MAX)throw Object.assign(new Error('The scene description is too long.'),{code:'SCENE_DESCRIPTION_INVALID'});
  return {scene,refused:out.refused};
}
