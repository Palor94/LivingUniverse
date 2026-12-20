import {clip} from '../world-common.mjs';

const PACK_SIZE=6,PACK_COUNT=5;
const clean=(value,max)=>typeof value==='string'?clip(value.replace(/[\u0000-\u001f\u007f]/gu,' '),max):'';
const actualQuote=(line,quote)=>typeof quote==='string'&&quote.trim().length>=5&&line.text.includes(quote.trim());
const nameKey=value=>value.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
// 2026-11-30: the colloquial -k forms count too. "*…az ágyra dönt, háton fekszek…*" was missed, so a
// long-past "felette térdelek" stayed the "verified" pose and the scene ran with the roles flipped.
const POSE=/(?<!\p{L})(?:leülök|ülök|ráülök|felülök|felállok|állva maradok|letérdelek|térdelek|térdre ereszkedem|fekszem|fekszek|lefekszem|lefekszek|elfekszem|elfekszek|átfordulok|fordulok|megtámaszkodom|megtámaszkodok)(?!\p{L})/iu;
const UNCERTAIN_POSE=/(?<!\p{L})(?:nem|ne|majd|mintha|ha|talán|mondja|kérdezi|súgja|kiáltja)(?!\p{L})/iu;

function narratedPose(text){
  let latest='';
  for(const [,direction] of text.matchAll(/\*([^*]+)\*/gu)){
    for(const clause of direction.match(/[^.!?\n]+[.!?]?/gu)||[]){
      if(!clause.endsWith('?')&&!clause.includes(':')&&POSE.test(clause)&&!UNCERTAIN_POSE.test(clause))latest=clean(clause,90);
    }
  }
  return latest;
}

export function commitIntimacyContinuity(previous,proposal,{cast,lines,phase,placeId,firstLine}){
  const audience=cast.map(actor=>actor.id);
  const present=new Set(audience);
  const names=new Map(cast.map(actor=>[actor.id,nameKey(String(actor.name||'').trim().split(/\s+/u).at(-1))]));
  const poses=new Map(previous&&previous.placeId===placeId&&phase!=='closed'?(previous.poses||[]).filter(item=>present.has(item.id)&&(!item.with||present.has(item.with))).map(item=>[item.id,item]):[]);
  if(phase!=='closed')for(const update of (Array.isArray(proposal?.positions)?proposal.positions:[]).slice(0,cast.length)){
    if(!present.has(update?.id)||(update.with&&(!present.has(update.with)||update.with===update.id)))continue;
    const position=clean(update.position,90);
    if(typeof update.position!=='string'||(position&&!update.quote?.includes?.(position)))continue;
    if(!lines.some(line=>line.id===update.id&&actualQuote(line,update.quote)))continue;
    const subject=names.get(update.with);
    const namedPartner=subject&&nameKey(update.quote).match(/\p{L}+/gu)?.some(word=>word.startsWith(subject));
    if(position)poses.set(update.id,{id:update.id,with:update.with&&(cast.length===2||namedPartner)?update.with:null,position});
    else poses.delete(update.id);
  }
  if(phase!=='closed')for(const line of lines){
    const position=present.has(line.id)?narratedPose(line.text):'';
    const saved=poses.get(line.id);
    if(position&&(!saved||!position.includes(saved.position)))poses.set(line.id,{id:line.id,with:null,position});
  }
  const events=[];
  for(const entry of (Array.isArray(proposal?.moments)?proposal.moments:[]).slice(0,3)){
    if(!present.has(entry?.id)||!lines.some(line=>line.id===entry.id&&actualQuote(line,entry.quote)))continue;
    const quote=clean(entry.quote,180);
    if(!events.some(event=>event.id===entry.id&&event.quote===quote))events.push({id:entry.id,quote});
  }
  const packs=(previous?.packs||[]).map(pack=>[...pack]);
  // Keep verbatim excerpts even when the model omitted annotations.
  if(!events.length)for(const line of lines.slice(0,2))if(present.has(line.id)&&line.text.trim())events.push({id:line.id,quote:clean(line.text,180)});
  if(!packs.at(-1)||packs.at(-1).length>=PACK_SIZE)packs.push([]);
  packs.at(-1).push({phase,audience,events,firstLine});
  return {placeId,poses:[...poses.values()],packs:packs.slice(-PACK_COUNT)};
}

export function intimacyContinuityPrompt(state,cast,placeId,{closing=false,transcriptStart}={}){
  if(!state)return '';
  const names=new Map(cast.map(actor=>[actor.id,actor.name]));
  // The transcript contains complete turns beginning at this line. Do not
  // quote them twice. Older saves without a usable offset keep their quotes.
  const indexed=Number.isSafeInteger(transcriptStart)&&transcriptStart>=0;
  const eligible=turn=>closing||(
    !(indexed&&Number.isSafeInteger(turn.firstLine)&&turn.firstLine>=transcriptStart)&&
    [...names.keys()].every(id=>turn.audience.includes(id)));
  const packs=(state.packs||[]).map(pack=>{
    const visible=pack.filter(eligible);
    const events=visible.flatMap(turn=>turn.events.map(event=>`${names.get(event.id)||event.id}: „${event.quote}”`));
    return events.length?[...new Set(visible.map(turn=>turn.phase))].join(' → ')+': '+[...events.slice(0,2),...events.slice(Math.max(2,events.length-2))].join(' | '):'';
  });
  const poses=!closing&&state.placeId===placeId?(state.poses||[]).filter(pose=>names.has(pose.id)&&(!pose.with||names.has(pose.with))).map(pose=>`${names.get(pose.id)}${pose.with?' ('+names.get(pose.with)+')':''}: ${pose.position}`):[];
  if(!poses.length&&!packs.some(pack=>pack.length))return '';
  return ['JELENETFOLYTONOSSÁG (korábbi történések és idézetek):',
    poses.length?'Legutóbb igazolt helyzet (ha az utolsó sorok vagy Palor narrációja ennél újabb helyzetet írnak le, az az érvényes): '+poses.join(' | '):'',
    ...packs.filter(Boolean)
  ].filter(Boolean).join('\n');
}

export function intimacyMemoryInput(state,lines,cast,label,recent){
  const full=()=>lines.map(line=>`${label(line)}: ${line.text}`).join('\n');
  const packs=state?.packs||[];
  // Compact only well-covered long scenes. Short, legacy and sparse records keep the full input.
  const covered=packs.length>=4&&packs.slice(0,-1).every(pack=>pack.filter(turn=>turn.events.length).length>=3);
  const start=packs[0]?.[0]?.firstLine;
  if(lines.length<=40||!covered||!Number.isInteger(start))return full();
  const chapterText=intimacyContinuityPrompt(state,cast,null,{closing:true});
  return [`A JELENET ELEJE:\n${lines.slice(0,Math.max(6,start)).map(line=>`${label(line)}: ${line.text}`).join('\n')}`,chapterText,
    `A LEGUTÓBBI KÖRÖK SZÓ SZERINT:\n${recent.map(line=>`${label(line)}: ${line.text}`).join('\n')}`].join('\n\n');
}

export const INTIMACY_CONTINUITY_RULE='Az előző kör végén felvett testhelyzetből indulj. Ha a szereplők kölcsönösen szexet akarnak, nyíltan írd meg, hogyan érinti az egyik a másikat és milyen választ kap. Maradhatnak így több körön át. Testhelyzetet, szerepet vagy partnert akkor váltsanak, ha az a helyszínen lehetséges és az érintettek is akarják. Ne ismételd a régi mondatot, igét és jelzőt, ha ugyanazt a fordulatot már elhasználtad. Csoportban legyen világos, konkrétan ki mit tesz és kivel, és ki figyel, vár vagy lép félre. Palor cselekvéséből csak a játékos által megtörténtként írt tényt vedd át. Egy kétértelmű kérésre reagálj a karakter hangján, hagyd nyitva, ami még nem eldöntött. Ha a kölcsönös közeledésből már következő tett lett, a kibontakozást akkor is jelöld buildingnek, ha a képhez tartozó beat még kiss. Ha van érdemi változás, az intimacy_arc objektumban adj legfeljebb három moments bejegyzést {"id":"a sor beszélőjének azonosítója","quote":"pontos rövid idézet a mostani sorából"}, és positions bejegyzéseket {"id":"a sor beszélőjének azonosítója","with":null,"position":"a megváltozott testhelyzet szó szerint a quote-ban","quote":"pontos idézet ugyanattól a beszélőtől"}. A with lehet a másik jelen lévő résztvevő azonosítója. Üres position törli az igazoltan befejezett testhelyzetet. Elég a változásokat megadni. A lényeges mondat, egyeztetés és fordulópont kerüljön a moments listába.';
