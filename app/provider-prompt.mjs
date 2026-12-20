// The text sent to an image provider for a reference-conditioned picture.
// Some models accept only a short prompt (Seedream 5.5: 6,000 characters, 2026-11-30).
export const PROMPT_LIMITS={'seedream-5-5-uncensored':5800}; // 6,000 minus a safety margin
const SEE_SCENE='(see the approved appearance notes in the scene)';
const SCENE_NOTES='Approved appearance notes for ';
const FLOOR=300;

// Only local Seedream conversation orders opt into this format. A pose input
// is separate from the numbered identity images and never supplies a face.
function namedInputs(binding,scene){
  const {name,slot,references,sprite_inputs=[]}=binding;
  const purposes={face:'exact face',body:'proportions only',general:'appearance',detail:'detail'};
  const parts=[];
  for(const role of Object.keys(purposes)){
    const images=references.filter(r=>r.role===role).map(r=>'Image '+r.input_index);
    if(images.length)parts.push(purposes[role]+' '+images.join(', '));
  }
  const identityOnly=scene.includes('Slot '+slot+' — use the dressed figure for identity only.');
  // A body crop can be headless. Never designate it as a portrait or a
  // wardrobe input, even if it is the only approved reference for this man.
  const hasIdentity=references.some(r=>r.role==='face'||r.role==='general');
  for(const sprite of sprite_inputs){
    const purpose=identityOnly?'identity only':hasIdentity?'clothing':'identity and clothing';
    parts.push(purpose+' Image '+sprite.input_index+(identityOnly?'':' ('+sprite.outfit+')'));
  }
  return 'Character slot '+slot+' '+JSON.stringify(name)+' — '+parts.join(', ')+'.';
}

// The shared scene template predates role-specific inputs. Correct its stock
// all-features claim only for incomplete packs. Never rewrite a story line,
// an appearance note or a user-supplied identity description.
function scopeIdentityLine(lines,bindings){
  const index=lines.findIndex(line=>line.startsWith('Identity: '));
  if(index<0)return;
  for(const {name,slot,references} of bindings){
    if(references.some(r=>r.role==='face')&&references.some(r=>r.role==='body'))continue;
    const claim=name+' matches his attached approved reference photos exactly (face, hair, body, body hair).';
    const line=lines[index],start=line.indexOf(claim);
    if(start<0||start!=='Identity: '.length&&!line.slice(0,start).endsWith('. '))continue;
    lines[index]=line.slice(0,start)+name+' uses only the listed roles in slot '+slot+'.'+line.slice(start+claim.length);
  }
}

// Keep the default camera out of any explicitly set or occluded view. The
// standard "candid camera at eye level" footer isn't a gaze instruction.
const lockedView=[
  /^(?:Camera|Body positions|Output asset):/im,
  /\b(?:full[- ](?:body|length)|head[- ]to[- ]toe|(?:chest|waist|knees?)[- ]up|mid[- ]thigh|wide shot|long shot|close[- ]?up|crop(?:ped|ping)?|over[- ]the[- ]shoulder|profile|side view|from behind|rear view|face[- ]down|hidden face|silhouette|framing|viewpoint)\b/i,
  /\b(?:back(?:s)? (?:turned|(?:to|towards?|facing) (?:the )?(?:camera|viewer))|back to back|back of (?:his|their|the) head|walking away|turn(?:s|ed|ing)? away|(?:high|low)[- ]angle|from (?:above|below)|overhead shot)\b/i,
  /\b(?:eyes? (?:are )?(?:closed|shut)|closed eyes|(?:clos(?:es?|ing)|shuts?) (?:his|their) eyes|faces? (?:is |are )?(?:partly |partially |fully )?(?:hidden|obscured|covered|occluded))\b/i
];
function conversationCamera(lines,bindings){
  const count=bindings.length;
  const visible=lines.filter(line=>!line.startsWith(SCENE_NOTES)&&!line.startsWith('Slot ')&&
    !/^(?:Body continuity|Identity):/.test(line)).join('\n')
    .replace(/candid camera at eye level/gi,'')
    // Keep the text sent to Seedream unchanged. These describe objects,
    // not the camera crop ("full-length trousers" in a saved conversation).
    .replace(/\bfull[- ]length\s+(?=(?:trousers|pants|jeans|slacks|coats?|mirrors?|curtains?)\b)/gi,'');
  if(lockedView.some(pattern=>pattern.test(visible)))return '';
  const attention=/\b(?:gaz\w*|look\w*|star(?:e|es|ing)|eyes?|eye-line|watch\w*|read\w*|glanc\w*|attention|focus\w*)\b/i.test(visible);
  const facing=/\b(?:fac(?:e|ing) (?:each other|one another)|face[- ]to[- ]face)\b/i.test(visible)||
    bindings.some(b=>b.name&&visible.toLowerCase().includes('facing '+b.name.toLowerCase()));
  const eyes=count===2&&facing&&!attention?' Keep natural eye contact when facing each other.':'';
  return 'Camera: choose an open, nearly frontal angle. Keep the stated head positions. Frame '+(count===2?'both':'all')+
    ' faces large and sharp in gentle three-quarter views with both eyes and the far cheek visible where natural.'+
    eyes+' Prefer waist-up or mid-thigh only if the framing, motion, eye-lines, posture, hands and props stay intact.\n';
}

// Returns the provider prompt, or null when it cannot fit the limit. Only approved
// appearance notes are shortened (they repeat what the references already show);
// the policy line, slot bindings and the scene itself are never cut.
export function buildProviderPrompt({policyPrompt='',bindings,scene,limit=30000,snapshotFaces=false}){
  const head=policyPrompt+(snapshotFaces?
    'One photo of fictional adults. Use only each man’s assigned inputs. Keep his facial structure, age and build. Never blend identities or swap clothes. The scene sets clothing, then each man’s own outfit image. Never copy clothes or state of undress from body references. Diagrams guide pose only.\n':
    'Create one image of the selected fictional adults. Keep facial identity and body proportions consistent with each character\'s references. Use only the images assigned to each name. A face crop supplies facial features, a body crop supplies build, and a pose diagram supplies geometry only. Do not copy one character\'s proportions or clothing onto another.\n');
  // An appearance already quoted in the scene is not sent a second time.
  const appearances=bindings.map(b=>b.appearance&&scene.includes(SCENE_NOTES+b.name+':')?SEE_SCENE:b.appearance||'');
  const lines=scene.split('\n');
  if(snapshotFaces)scopeIdentityLine(lines,bindings);
  let camera=snapshotFaces?conversationCamera(lines,bindings):'';
  // Only oversized group pictures with separately preserved visual facts
  // need the shorter layout. Every image keeps its exact slot and role.
  let compact=false;
  const headers=bindings.map(b=>{
    if(snapshotFaces){
      const inputs=namedInputs(b,scene);
      return appearance=>inputs+(appearance&&appearance!==SEE_SCENE?' '+JSON.stringify(appearance):'');
    }
    const refs=[...b.references,...(b.sprite_inputs||[])].map(r=>({image:'Image '+r.input_index,role:r.outfit||r.role}));
    const label='Character slot '+b.slot+': ';
    return appearance=>compact?label+JSON.stringify(b.name)+' '+refs.map(r=>r.image+' '+r.role).join(', ')+
      (appearance&&appearance!==SEE_SCENE?' '+JSON.stringify(appearance):''):
      label+JSON.stringify({name:b.name,approved_appearance:appearance,reference_inputs:refs});
  });
  const build=()=>head+headers.map((render,i)=>render(appearances[i])).join('\n')+'\n'+camera+'Scene requested by the creator:\n'+lines.join('\n');
  const candidates=[
    ...appearances.map((value,i)=>({get:()=>appearances[i],set:v=>{appearances[i]=v;},skip:value===SEE_SCENE})),
    ...lines.map((line,i)=>({get:()=>lines[i],set:v=>{lines[i]=v;},skip:!line.startsWith(SCENE_NOTES),prefix:line.indexOf(':',SCENE_NOTES.length)+2}))
  ].filter(c=>!c.skip);
  for(let excess=build().length-limit;excess>0;excess=build().length-limit){
    const floor=c=>compact?Math.max(72,(c.prefix||0)+28):FLOOR;
    const longest=candidates.filter(c=>c.get().length>floor(c)).sort((a,b)=>b.get().length-a.get().length)[0];
    if(!longest){
      if(camera){camera='';continue;}
      if(compact||bindings.length<3||!bindings.every(b=>b.visual_profile&&Object.keys(b.visual_profile.facts||{}).length))return null;
      compact=true;
      continue;
    }
    // The ellipsis is part of the floor. Otherwise a 301-character field
    // can keep producing the same 301 characters while the scene is too long.
    const text=longest.get(),end=Math.max(floor(longest)-1,text.length-excess-8);
    longest.set(text.slice(0,end).replace(/[\uD800-\uDBFF]$/u,'').trimEnd()+'…');
  }
  return build();
}
