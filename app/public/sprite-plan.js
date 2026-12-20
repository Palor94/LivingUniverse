// Shared by the creator, the server-side brief and the Play camera.
// x, foot, top and seat refer to the unscaled photograph. hip refers to the PNG.
export const poseNames={stand:'Áll',walk:'Lép',change:'Átöltözik',sit:'Ülőbútoron ül',ground:'Földön ül',
  crouch:'Guggol',kneel:'Térdel',lie:'Fekszik'};
const fraction={stand:1,walk:.98,change:.96,sit:.71,ground:.53,crouch:.55,kneel:.72,lie:.35};
export const saunaPhoto='88a1afed-a832-4625-a738-dc3cfeb55ca8';
const presets={
  [saunaPhoto]:{hash:'edc1073a34b7aa8fff7f79f752d2e08ebe4901835230b762a8fd217b23b64c0b',
    sit:{x:.554,seat:.358,foot:.488,hip:.67},floor:[.5,.79,.65]},
  '83ed37b1-2c96-4fbf-828c-964b354e9269':{hash:'aa5395fba7e6e0116201a712292cf14831a17ac7005a6b87eb67c9a72dc279d0',
    floor:[.72,.713,.628]}
};
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function spriteCue(activity){
  return String(activity||'').split(/[,;]?\s+(?:majd|azután|mielőtt|aztán)\s+|[.!?](?:\s|$)|,\s+(?:és nem|de nem)\s+/iu)[0].trim();
}
export function inferPose(activity){
  // Use the first actual action, not the next stop or the name of the room.
  const a=fold(spriteCue(activity));
  const choices=[['ground',/\b(?:foldon|fuvon|talajon|torolkozojen) (?:ul|pihen)|\btorokules/],
    ['sit',/\b(?:ul(?:ve|do(?:ge)?l\w*|nek)?|leul\w*|ulesben|uldel\w*|ul a|helyet foglal|lehuppan\w*)\b/],
    ['lie',/\b(?:fekszik|fekve|hever\w*|elnyulik(?! az este)|lefekszik|hanyatt|hasal\w*)\b/],
    ['crouch',/\b(?:le)?guggol\w*/],['kneel',/\b(?:le)?terdel\w*/],
    ['change',/\b(?:atoltoz\w*|oltozes\w*|vetkoz\w*|oltozik|(?:fel|le)veszi a (?:polo|ing|nadrag)\w*)/],
    ['walk',/\b(?:setal\w*|gyalogol\w*|lepked\w*|bandukol\w*|fut|kocog\w*)\b/],['stand',/\b(?:all|allva|felall)\b/]];
  let first=Infinity,result='stand';
  for(const [kind,re] of choices){
    const i=a.search(re);
    if(i>=0&&i<first&&!/\bnem\s*$/.test(a.slice(0,i))){first=i;result=kind;}
  }
  return result;
}
export function suggestedPlacement({kind,image,hash,floor=[],legacy=false}){
  const known=presets[image],preset=known&&(hash===known.hash||legacy&&hash===undefined)?known:null;
  if(kind==='sit'&&preset?.sit)return {kind,...preset.sit,source:'photo'};
  const point=floor.find(p=>p.length===3&&p.every(Number.isFinite)&&p[1]>p[2]&&p[2]>.15);
  const [x,foot,h]=point||preset?.floor||[.5,.868,.74];
  const source=kind==='sit'||kind==='lie'?'manual':point?'floor':preset?'photo':'manual';
  return kind==='sit'?{kind,x,foot,seat:foot-h*.71*.33,hip:.67,source}:
    {kind,x,foot,top:foot-h*fraction[kind],source};
}
// A seat is a two-point constraint. The feet and the pelvis must touch two
// different surfaces. Changing the distance between them changes the scale.
export function placementFor(kind,input){
  if(!Object.hasOwn(poseNames,kind)||!input)return null;
  const {x,foot,seat,hip}=input,sit=kind==='sit';
  const unit=v=>Number.isFinite(v)&&v>0&&v<1;
  if(!unit(x)||!unit(foot)||sit&&(!unit(seat)||!unit(hip)||hip<.45||hip>.85||seat>=foot))return null;
  const top=sit?foot-(foot-seat)/(1-hip):input.top;
  if(!unit(top)||foot-top<.06)return null;
  return {kind,x,foot,top,...(sit?{seat,hip}:{})};
}
export function planFrame({W,H,iw,ih,bottom=72,placement,aspect=2/3}){
  const p=placementFor(placement?.kind,placement);
  if(!p||![W,H,iw,ih,aspect].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(bottom)||bottom<0)return null;
  const top=Math.min(68,H*.105),available=H-bottom-top;
  if(available<120)return null;
  const ratio=iw/ih,span=p.foot-p.top,seated=p.kind==='sit';
  const target=Math.min(available,W*.94/aspect);
  const photoH=Math.max(H,W/ratio,target/span),photoW=photoH*ratio;
  // At extreme window ratios a cover crop may be larger than the available
  // dialogue area. Keep the primary contact fixed even if the body must shrink.
  const height=Math.min(target,photoH*span),hip=seated?p.hip:1;
  const dx=clamp(W*.52-p.x*photoW,W-photoW,0);
  const anchor=(seated?p.seat:p.foot)*photoH;
  const dy=clamp(H-bottom-(1-hip)*height-anchor,H-photoH,0);
  return {W,H,iw,ih,s:photoH/ih,dx,dy,height,actorX:dx+p.x*photoW,actorY:dy+anchor-hip*height,seated,hip};
}
// Usable intervals for the centres of the feet, not the shoulders. Optional
// fourth value is a ceiling for far-away strips behind furniture. Keys are
// hashes of the actual photos, so a new background cannot inherit old marks.
const walkable=new Map([
  ['4f13ef96400e31d24fe1b64fc468205f1c08130709658e06f9ccebcc227e7e76',[[.325,.955,.773]]], // gym
  ['80b2daf97b7df53a52d8b6c24cfc5cd4010330289a9d1e61accfe6c4bb8fe9b8',[[.12,.18,.665,.688],[.24,.498,.79],[.499,.735,.981,.99],[.74,.826,.824,.89]]], // café
  ['daaedb69c802e42de1e33c4411c5afd6ad02e85f8e9b18f15e7648a58d7e9bcb',[[.04,.331,.65]]], // shore
  ['64126bbc105ea67c64143594829f23299ae70cf33613699b719cefa9a1e6fdf8',[[.23,.43,.774],[.44,.55,.69],[.56,.84,.891],[.87,.95,.77]]], // dorm
  ['930d562b3c9667bfbe462a7d588ded541e9897561182ce4a0b2428fafd3c75e3',[[.2,.786,.785]]], // balcony
  ['13eb4590b022f0149d950e0793840cd1b7bac05b5465c4b1701bb79dcd33ea0d',[[.12,.4,.864],[.42,.89,.764]]], // reading room
  ['7357d0611386d64961f38c26909be86a61754efe6567723f542dd744efbf714c',[[.405,.517,.77],[.55,.737,.943]]], // riverside café
  ['cf074729fd533328fdfc020007d9abf3e0609f16a1aa0a35c2a828e9b690f8c3',[[.133,.868,.749]]], // lockers
  ['7d949664a6f3eeb2a50bbc00851f1a29fccf8011b86cc6f52769cc86e916676a',[[.365,.755,.752]]], // park
  ['2c7c1b98da7306f9cb7da03b28fd793d6935230c57b2df0bdfb30d16ea6c94fc',[[.12,.926,.796]]], // studio
  ['2cc18231cc1109f0cb3199aa2e81c500a7f97f6a8063db0eb8d355cea7b071ce',[[.26,.94,.892],[.53,.91,.72]]], // sand
  ['f8370953507cb30ef8be5827c8ae6adb43197bf63d62d7dd45112dc9c9f29f35',[[.192,.681,.83],[.53,.76,.686,.82]]], // lookout
  [presets[saunaPhoto].hash,[[.238,.727,.714]]]
]);

// Solve in the original photograph, before the viewport (or dialogue) is
// known. A chair cannot move with the camera. A standing neighbour can use
// another floor mark, or the nearest free part of the same depth plane.
export function placeCast(actors,floor,iw,ih,hash,photoBands){
  if(!(iw>0&&ih>0)||!actors.length)return null;
  const fixed=[],moving=[],used=new Set();
  for(const a of actors){
    if(!a.id||used.has(a.id)||!Number.isFinite(a.aspect)||a.aspect<=0)return null;
    used.add(a.id);
    const p=a.placement;
    if(!p||![p.x,p.top,p.foot].every(Number.isFinite)||p.foot<=p.top)return null;
    const item={id:a.id,x:p.x,foot:p.foot,h:p.foot-p.top,ratio:a.aspect*ih/iw,
      hip:p.hip||1,kind:p.kind,priority:a.priority||0};
    if(a.fixed||p.kind==='sit'||p.kind==='lie')fixed.push(item);
    else moving.push(item);
  }
  // Keep the result independent of network/decode order. A checked action
  // has first choice of its measured mark before a generic standing cutout.
  moving.sort((a,b)=>b.priority-a.priority||a.x-b.x||a.id.localeCompare(b.id));
  const margin=.009;
  const bands=actors.length>1&&(photoBands?.length?photoBands:walkable.get(hash));
  const marks=(floor||[]).filter(m=>Array.isArray(m)&&m.length>=3&&m.every(Number.isFinite)&&m[2]>0&&m[1]>m[2]);
  function arrange(scale,sweep=0){
    const placed=fixed.slice();
    for(const [index,a] of moving.entries()){
      let best,score=Infinity;
      function tryPoint(x,y,height,penalty){
        // Stagger the depth of neighbours sharing the same front row.
        // Both soles and stature follow the same receding floor plane.
        const depth=actors.length<3?1:[1,.875,.965,.825,.936][index%5];
        const targetFoot=y-height*(1-scale*depth)*.58;
        for(const [lo,hi,near,far=.969] of bands||[[0,1,.08,.995]]){
          const foot=clamp(targetFoot,near,far);
          const perspective=clamp((foot-.32)/Math.max(.15,targetFoot-.32),.75,1.08);
          const h=Math.min(foot-.035,height*scale*depth*perspective);
          const half=h*a.ratio/2,left=Math.max(lo,margin+half),right=Math.min(hi,1-margin-half);
          if(left>right)continue;
          const centers=[sweep<0?left:sweep>0?right:x,...placed.flatMap(b=>{
            const gap=half+b.h*b.ratio/2+margin;
            return [b.x-gap,b.x+gap];
          })];
          for(const target of centers){
            const cx=clamp(target,left,right);
            const cost=sweep?(sweep<0?cx:1-cx)+penalty*.2:
              penalty+Math.abs(cx-x)*1.6+Math.abs(cx-a.x)*.35+Math.abs(foot-y)*.39;
            if(cost>=score||placed.some(b=>Math.abs(b.x-cx)+1e-8<half+b.h*b.ratio/2+margin))continue;
            best={...a,x:cx,foot,h};score=cost;
          }
        }
      }
      tryPoint(a.x,a.foot,a.h,0);
      if(!sweep&&score>0)for(const [x,y,depth] of marks){
        const ratio=clamp((y-.32)/Math.max(.15,a.foot-.32),.73,1.10);
        const h=a.kind==='stand'?clamp(depth,a.h*.9,a.h*1.10):a.h*ratio;
        tryPoint(x,y,Math.min(y-.035,h),.055+Math.abs(y-a.foot)*.65+Math.abs(a.h-h)*.55);
      }
      if(!best)return null;
      placed.push(best);
    }
    return placed;
  }
  // Only free figures can step back. Never shrink a seated man off his bench.
  // Try both sides of the available floor before reducing anybody. A
  // centrally occupied mark can split a usable aisle into two small gaps.
  const fit=scale=>arrange(scale)||arrange(scale,-1)||arrange(scale,1);
  let placed=fit(1);
  if(!placed){
    let lo=0,hi=1;
    for(let i=0;i<10;i++){
      const mid=(lo+hi)/2,trial=fit(mid);
      if(trial){lo=mid;placed=trial;}else hi=mid;
    }
  }
  return placed;
}

// All feet, hips, furniture, door hotspots and foreground masks share one
// image transform. Bound the group, not just the first person in the list.
export function castFrame({W,H,iw,ih,bottom=72,placed}){
  if(!placed?.length||![W,H,iw,ih].every(n=>Number.isFinite(n)&&n>0)||!Number.isFinite(bottom))return null;
  const top=Math.min(83,H*.14),edge=Math.min(32,W*.025);
  bottom=clamp(bottom,0,Math.max(0,H-top-110));
  const x0=iw*Math.min(...placed.map(a=>a.x-a.h*a.ratio/2));
  const x1=iw*Math.max(...placed.map(a=>a.x+a.h*a.ratio/2));
  const y0=ih*Math.min(...placed.map(a=>a.foot-a.h));
  const y1=ih*Math.max(...placed.map(a=>a.foot));
  const s=Math.min((W-2*edge)/(x1-x0),(H-top-bottom)/(y1-y0));
  if(!Number.isFinite(s)||s<=0)return null;
  // Prefer a full-bleed photograph, but protect the supports and the heads
  // if the controls leave less space than the original photo requires.
  const offset=(size,image,start,end,near,far)=>{
    const center=(near+size-far-(start+end)*s)/2;
    const limit=size-image*s;
    const pan=limit>0?limit/2:clamp(center,limit,0);
    return clamp(pan,near-start*s,size-far-end*s);
  };
  const dx=offset(W,iw,x0,x1,edge,edge),dy=offset(H,ih,y0,y1,top,bottom);
  const boxes=new Map(placed.map(a=>[a.id,{actorX:dx+a.x*iw*s,actorY:dy+(a.foot-a.h)*ih*s,
    height:a.h*ih*s,width:a.h*a.ratio*iw*s,depth:Math.round(a.foot*1000),hip:a.hip,seated:a.kind==='sit'}]));
  return {W,H,iw,ih,s,dx,dy,boxes};
}

const poses={
  stand:'Stand with weight resting naturally on one leg. Keep both soles at the ground line.',
  walk:'Freeze a natural mid-stride step, weight on the planted foot, opposite arm forward and trailing heel raised.',
  change:'Catch the exact moment of changing clothes. Hands grip the specified garment, fabric folds at the grip and both feet bear weight. Keep the underwear on.',
  sit:'Sit with weight on the thighs and pelvis, knees bent, both soles resting on the lower support. No standing or squatting.',
  ground:'Sit directly on the ground, pelvis supported, legs naturally folded in front.',
  crouch:'Squat low, hips behind bent knees, weight on both feet.',
  kneel:'Kneel with the shins resting on the surface, weight distributed through the knees.',
  lie:'Lie horizontally, weight resting on the supporting surface. Show the complete silhouette from head to feet.'
};
const clothes={dressed:'Keep the established clothes appropriate to this activity.',shirtless:'Bare chest, keep the established lower clothing and footwear appropriate to this action.',swimwear:'Wear the established swim trunks, barefoot.'};
export const planOutfits=Object.keys(clothes);
export function spriteDirections(plan){
  if(!plan)return [
    'Pose: standing upright, full body from head to toe, facing the viewer with a slight three-quarter turn, arms relaxed at his sides, weight evenly on both feet.',
    'Clothing: his everyday clothes that fit the appearance notes; keep exactly the same outfit in every expression version.',
    'Lighting: soft, even studio light from the front-left, no harsh shadows, no rim light, natural skin tones.',
    'Background: a completely flat, solid chroma-key green (#00B140). No floor, no shadow on the ground, no props, no text, no logo, no watermark.',
    'Framing: vertical 2:3 portrait, the whole body inside the frame with a small margin above the head and below the feet, camera at chest height, sharp focus.',
    'Expression: a calm, neutral, natural expression.'
  ];
  const {placement:p,activity,location,outfit,light}=plan;
  if(!placementFor(p?.kind,p)||!planOutfits.includes(outfit))throw Error('Érvénytelen helyszíni képi terv.');
  const pct=v=>Math.round(v*1000)/10+'%';
  return [
    `Scene context only: ${location}. One frame of this scheduled action (Hungarian): “${activity}” Keep only the object actually held. No bystanders or extra poses.`,
    'Pose: '+poses[p.kind]+(p.kind==='sit'?` Place the underside of his thighs at ${pct(p.hip)} of the cutout height measured from the top, feet at its base. The seat already exists in the scene.`:''),
    'Clothing: '+clothes[outfit],
    `Lighting: ${light}. Match the perspective and light of the location. Preserve realistic proportions without wide-angle distortion.`,
    'Background: fully transparent PNG with clean alpha around hair, fingers and clothes. Exclude walls, benches, chairs, beds, floor, shadows on surfaces, labels and watermarks.',
    `Framing: ${p.kind==='lie'?'landscape 3:2':'vertical 2:3'}, one full figure centred horizontally, filling the canvas height with minimal clear padding. Keep head, hands and feet inside. The game positions the cutout.`,
    'Expression: '+(/mosoly|nevet/i.test(activity)?'a genuine smile, looking up if specified.':'natural and appropriate to the exact action.')
  ];
}
