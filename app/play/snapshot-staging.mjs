// Only visible facts from the ordered line. No current outfit lookup, earlier
// dialogue, emotion predictions, unobserved intentions or arbitrary profile text.
const expression={mosoly:'smiling',nevet:'laughing',figyel:'attentive',flortol:'flirtatious',ideges:'tense',meglepett:'surprised',szomoru:'sad'};
const posture={'áll':'standing','ül':'seated','térdel':'kneeling','guggol':'squatting','négykézláb':'on all fours',
  'előrehajol':'bending forward','hanyatt fekszik':'lying on back','hason fekszik':'lying face down','oldalt fekszik':'lying on side'};
const gaze={'csukott szem':'eyes closed','nyitott szem':'eyes open','félrenéz':'looking away','felé néz':'looking at','szemébe néz':'making eye contact with'};
const relation={'szemben':'facing','háttal':'back to','mellette':'beside','mögötte':'behind','előtte':'in front of','alul':'below','felül':'above','közel':'near','távol':'far from'};
const surfaces={'korlát':'railing','fal':'wall','ágy':'bed','asztal':'table','pad':'bench','padló':'floor','szék':'chair'};
const targets={'nyak':'neck','tarkó':'nape','váll':'shoulder','arc':'face','száj':'mouth','mellkas':'chest','hát':'back','derék':'waist','csípő':'hip','comb':'thigh','kéz':'hand','kar':'arm','haj':'hair'};
const hand={'simogat':'stroking','markol':'holding','dörzsöl':'rubbing','érint':'touching','ölel':'embracing'};
const lookup=(map,k)=>Object.hasOwn(map,k)?map[k]:null;
const sides=['left','right'];

export function visibleSpatial(state,ids){
  const out={};
  for(const id of ids){
    const p=state?.spatial?.[id];if(!p)continue;
    const row={};
    if(lookup(posture,p.posture))row.posture=p.posture;
    if(ids.has(p.to))for(const k of ['orientation','relative','distance'])if(lookup(relation,p[k])){row.to=p.to;row[k]=p[k];}
    if(lookup(gaze,p.gaze)&&(!p.gaze_id||ids.has(p.gaze_id))){
      row.gaze=p.gaze;
      if(p.gaze_id)row.gaze_id=p.gaze_id;
    }
    for(const side of sides){
      const partner=p[side+'_id'],surface=p[side+'_surface'],target=p[side+'_target'];
      if(p[side]==='támasz'&&lookup(surfaces,surface)){row[side]=p[side];row[side+'_surface']=surface;}
      if(ids.has(partner)&&lookup(hand,p[side])&&lookup(targets,target)){
        row[side]=p[side];row[side+'_id']=partner;row[side+'_target']=target;
      }
    }
    if(Object.keys(row).length)out[id]=row;
  }
  return out;
}

function wardrobe(person){
  if(!person)return null;
  if(person.sleeping)return 'sleep';
  const c=person.coverage||{},items=(person.items||[]).filter(i=>i.state==='worn');
  if(c.whole_body==='bare'||c.upper_body==='bare'&&c.lower_body==='bare')return 'bare';
  if(person.undressing||c.lower_body==='bare'||(person.items||[]).some(i=>['open','displaced','damaged'].includes(i.state)))return 'partial';
  if(c.upper_body==='covered'||items.some(i=>['full_body','outer','top','under_top'].includes(i.slot)))return 'dressed';
  if(c.upper_body!=='bare')return null;
  if(items.some(i=>['bottom','under_bottom'].includes(i.slot)&&/úszó|uszo|fürdőnadrág|furdonadrag|swim/iu.test(i.name)))return 'swimwear';
  if(!items.some(i=>i.slot==='bottom')&&items.some(i=>i.slot==='under_bottom'))return 'underwear';
  return 'shirtless';
}
// A legacy line can have dialogue but no captured wardrobe. The description
// may veto an optional dressed figure. It cannot add or swap in a reference.
export function omitDressedSprites(frame,names,description){
  const fold=s=>' '+s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
  const omit=new Set();
  for(const clause of description.split(/[.!?;]|\b(?:while|whereas|but)\b/iu)){
    if(!/\b(?:shirtless|bare[- ]chested|bare (?:chest|torso|upper body)|topless|without (?:a |his )?(?:shirt|top)|(?:shirt|top) off|swim(?:wear|ming trunks| trunks| briefs)|underwear|boxer briefs|undressed|nude|naked|unclothed)\b/iu.test(clause))continue;
    if(/\b(?:not|never|no longer|isn't|wasn't|would|might)\b/iu.test(clause))continue;
    const text=fold(clause),named=[...names].filter(([,name])=>name&&text.includes(fold(name)));
    const actors=named.length&&!/\b(?:both|all)\b/i.test(clause)?named:names;
    for(const [id] of actors){
      if(!wardrobe(frame?.clothing?.people?.find(p=>p.id===id)))omit.add(id);
    }
  }
  return [...omit];
}
export function snapshotSprite(pool,frame,id,content){
  const wear=wardrobe(frame?.clothing?.people?.find(p=>p.id===id)),mood=frame?.expressions?.[id];
  // Avoid a contradictory optional input. Unknown clothing never selects
  // an intimate variant. Group bystanders do not inherit another man's act.
  const active=content==='sexual_activity'&&!frame?.body?.owner?.text&&frame?.body?.acts?.some(a=>a.by===id||a.to===id);
  const outfit=wear==='bare'?(content==='non_intimate'?null:active?'nude':'intimate'):wear||'dressed';
  if(!outfit||['sleep','partial'].includes(wear))return null;
  const row=pool.filter(s=>s.outfit===outfit);
  return row.find(s=>s.expression===mood)||row.find(s=>s.expression==='alap')||null;
}

export function visibleStaging(frame,names){
  if(!frame||frame.partial)return '';
  const lines=[];
  const spatial=frame.body?.owner?.text?{}:visibleSpatial(frame,new Set(names.keys()));
  for(const [id,name] of names){
    const p=spatial[id]||{},dress=frame.clothing?.people?.find(person=>person.id===id);
    const pose=!frame.body?.owner?.text&&frame.body?.people?.find(person=>person.id===id);
    const facts=[lookup(expression,frame.expressions?.[id]),lookup(posture,p.posture||pose?.posture)];
    const other=names.get(p.to)||(names.size===2?[...names].find(([k])=>k!==id)?.[1]:null);
    if(other)for(const r of new Set([p.orientation,p.relative||pose?.relative,p.distance])){
      if(lookup(relation,r))facts.push(relation[r]+' '+other);
    }
    if(p.gaze)facts.push(gaze[p.gaze]+(p.gaze_id?' '+names.get(p.gaze_id):''));
    for(const side of sides){
      if(p[side+'_surface'])facts.push(side+' hand on '+surfaces[p[side+'_surface']]);
      if(p[side+'_id'])facts.push(side+' hand '+hand[p[side]]+' '+names.get(p[side+'_id'])+"'s "+targets[p[side+'_target']]);
    }
    const wear=wardrobe(dress);
    if(wear==='sleep')facts.push('asleep under blanket to waist');
    else if(wear==='bare')facts.push('unclothed');
    else if(wear){
      if(['swimwear','underwear'].includes(wear))facts.push(wear);
      if(dress.undressing)facts.push('undressing');
      for(const [region,label] of [['upper_body','torso'],['lower_body','lower body']]){
        const state=dress.coverage?.[region];
        if(['bare','covered'].includes(state))facts.push(label+' '+state);
      }
    }
    if(facts.some(Boolean))lines.push(name+' — '+facts.filter(Boolean).join(', ')+'.');
  }
  return lines.length?'Visible details at this instant: '+lines.join(' '):'';
}
