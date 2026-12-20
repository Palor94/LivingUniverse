import {spoken,preserveEvidence} from './dialogue-style.mjs';
import {featuredKey} from '../public/play-featured-cast.js';

// A possessive ending alone is ambiguous (e.g. "táskám"). It may cue
// the speaker but only known, detached vocatives qualify for a local edit.
const familiar=/^(?:doki(?:kám)?|doktorkám|doktor úr|főnök(?:öm)?|mesterem|kapitányom|kollégám|tesó(?:m)?|öcsi|öcsém|bátyám|haver(?:om)?|öregem|komám|pajtás|szívem|drágám|kedvesem|édesem|kicsim|szépfiú|bébi|aranyom|kincsem|szépségem|cimbora|barátom)$/u;
const detached=/(^|,\s+|[.!?…]\s+)(\p{L}+(?: úr)?)(?=[,.!?…]|$)/giu;
const intro=/^(?:(?:na|hát) )?(?:ba(?:sz|z)d? ?meg|bassza meg|basszus|na|hát|hé|hű|hú)(?=, )/u;
const protectedSpeech=/(?:^|[^\p{L}])(?:ne|nem|no|please|stop|lassíts|lassabban|elég|állj|álljunk|várj|kérlek|hagyd|vigyázz|szólíts\p{L}*|hívj\p{L}*|becéz\p{L}*|nevez\p{L}*)(?!\p{L})/u;
const uppercase=s=>s.replace(/^\p{Ll}/u,c=>c.toLocaleUpperCase('hu'));

// This is an owner preference for one speaker addressing Palor. It is not
// a global rename, nor a change to the catalogue or an old conversation.
const doctor=/^(?:doki(?:kám)?|doktor(?:kám|om| úr)?|fődoki|főorvos úr|professzor úr|profikám)$/iu;
const vocative=/(^|[,.!?…]\s*|^(?:[Nn]a|[Hh]é|[Ss]zia|[Ff]igyelj|[Hh]át|[Ss]zevasz) )(\p{L}+(?: úr)?)(?=[,.!?…]|$)/giu;
const nick=s=>familiar.test(s)||/^(?:tesókám|öreg|fiam|palorka|palorkám|kisöreg|apukám|bogaram|cukim|szivi)$/u.test(s);
const mentionsAddress=text=>[...spoken(text).matchAll(vocative)].some(([, ,name])=>doctor.test(name));
const protectedSpan=/(\*[^*]*\*|„[^”]*”|“[^”]*”|"[^"]*"|«[^»]*»|»[^«]*«)/gu;

// Palor's style guide can also quote the other speaker in a dialogue.
// Drop obsolete examples there, never player input or actual history.
export function currentExamples(text,people){
  const actor=people.find(c=>featuredKey(c.id)==='marko');
  if(!actor)return text;
  return text.split('\n').filter(line=>!line.trimStart().startsWith(actor.name+':')||
    !/doktorkám|dokikám|professzor úr/iu.test(line)).join('\n');
}

// Omit the old nickname examples in the speaker's card, while keeping
// the original profile, same-field provenance and dialogue history intact.
export function dialogueProfile(profile){
  if(featuredKey(profile?.character_id)!=='marko')return profile;
  const omit=s=>typeof s!=='string'?s:s
    .replace(/\s*\(„doktorkám”(?:,\s*„[^”]+”)*\)/giu,'')
    .replace(/„doktorkám”,?\s*„professzor úr”/giu,'„Doki” (ritkán)')
    .replace(/(?<!\p{L})(?:doktorkám|dokikám)(?!\p{L})/giu,'Doki');
  const values={...profile.values};
  for(const key of ['speech','relationship_speech','play_voice']){
    if(values[key])values[key]={...values[key],value:omit(values[key].value)};
  }
  return {...profile,values,legacy:{...profile.legacy,speech_style:omit(profile.legacy?.speech_style)}};
}

export function palorAddress(id,own=[],{company=false}={}){
  if(featuredKey(id)!=='marko')return null;
  const recent=own.slice(-7).some(mentionsAddress);
  const hint='Palorhoz általában megszólítás nélkül beszélj. A profil beceneves példáit hagyd ki. '+
    (recent?'Most semmilyen becézést vagy titulust ne használj.':'Egyedül a „Doki” fér bele, az is csak ritkán, ha külön oka van.');
  function clean(line){
    if(!line||typeof line!=='string')return line;
    let used=recent;
    const result=line.split(protectedSpan).map((part,i)=>{
      if(i%2||!part.trim())return part;
      const text=part.trim();
      if(/(?:szólít|hívj|becéz|nevezz|azt mondta|úgy hív)/iu.test(text))return part;
      const edits=[];
      for(const m of text.matchAll(vocative)){
        const [full,sep,word]=m,isDoctor=doctor.test(word);
        if(!isDoctor&&(company||!nick(word.toLocaleLowerCase('hu'))))continue;
        const start=m.index+sep.length,end=m.index+full.length;
        if(isDoctor&&!used){
          edits.push({start,end,value:'Doki'});used=true;continue;
        }
        if(sep[0]===',')edits.push({start:m.index,end,value:''});
        else if(sep.endsWith(' ')&&!/[.!?…]/u.test(sep))edits.push({start:start-1,end,value:''});
        else{
          const rest=text.slice(end),gap=rest.match(/^[,.!?…]+\s*/u)?.[0]||'';
          edits.push({start,end:end+gap.length,value:'',capital:true});
        }
      }
      let out=text;
      for(const {start,end,value,capital} of edits.reverse()){
        const rest=out.slice(end);
        out=out.slice(0,start)+value+(capital?uppercase(rest):rest);
      }
      return part.replace(text,()=>out);
    }).join('').trim();
    return result||'Palor'+(line.match(/[!?…\.]+$/u)?.[0]||'');
  }
  return {hint,clean};
}

// Keep exact evidence tied to the same words after an address change.
// Never touch another turn, a different speaker's words or a stored event.
export function addressDraft(draft,address){
  if(!address||!draft?.reply)return draft;
  const reply=address.clean(draft.reply);
  if(reply===draft.reply)return draft;
  const next=structuredClone(draft);
  function align(o){
    if(!o||typeof o!=='object')return;
    for(const [key,value] of Object.entries(o)){
      if(key==='quote'&&typeof value==='string'&&draft.reply.includes(value)&&!reply.includes(value)){
        const revised=address.clean(value);
        if(revised&&reply.includes(revised))o[key]=revised;
      }else if(typeof value==='object')align(value);
    }
  }
  align(next);
  return {...next,reply};
}

// Only touch a draft in a private conversation. Keep the speaker's action
// verbatim and use the exact same evidence check as the other local edits.
function revise(draft,names,lastIntro){
  const line=draft?.reply;
  if(typeof line!=='string'||draft.__truncated||/["„”«»“]/u.test(line)||
     protectedSpeech.test(spoken(line))||line.split('*').length%2===0)return draft;
  const parts=line.split(/(\*[^*]*\*)/u);
  for(let i=0;i<parts.length;i+=2){
    const text=parts[i].trim();
    for(const match of text.matchAll(detached)){
      if(!names.has(spoken(match[2])))continue;
      const before=text.slice(0,match.index),after=text.slice(match.index+match[0].length);
      const left=before.split(/[.!?…]/u).at(-1),right=after.split(/[.!?…]/u)[0];
      if(((left+' '+right).match(/\p{L}+/gu)||[]).length<2)continue;
      let edited;
      if(match[1].startsWith(',')){
        // An identical exclamation + nickname often repeats as one unit.
        // Never drop an agreement ("Jó", "Rendben") or other meaningful word.
        edited=lastIntro&&spoken(before)===lastIntro&&/^, \p{Ll}/u.test(after)&&
          (right.match(/\p{L}+/gu)||[]).length>=2?uppercase(after.slice(2)):before+after;
      }else if(/^, \p{Ll}/u.test(after)){
        edited=before+match[1]+uppercase(after.slice(2));
      }else continue;
      parts[i]=parts[i].replace(text,()=>edited);
      return preserveEvidence(draft,parts.join(''));
    }
  }
  return draft;
}

// Use only the speaker's own recent turns. A gesture counts as a turn
// without supplying words. Do not feed the old nickname back to the model.
export function voiceVariety(own=[],{playerText=''}={}){
  const recent=own.slice(-3).map(spoken),names=new Set();
  let cue=false;
  if(!/(?:^|[^\p{L}])(?:szólít|hív(?:j|nál|sz|hat)|becéz|nevezz|mondd újra|ismételd)/u.test(spoken(playerText))){
    for(const line of recent)for(const [,,word] of line.matchAll(detached)){
      if(familiar.test(word))names.add(word);
      else if(/(?:kám|kém)$/u.test(word))cue=true;
    }
  }
  const lastIntro=intro.exec(recent.at(-1)||'')?.[0];
  const hint=names.size||cue?'A reply most végig megszólítás és becézés nélkül szóljon. Hagyd ki a bejáratott felkiáltást is. A saját ritmusod és a mostani reakciód tegye felismerhetővé a hangodat.':'';
  return {hint,trim:names.size>0,revise:draft=>revise(draft,names,lastIntro)};
}
