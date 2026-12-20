// Three-tier wants (2026-12-02, owner: "living" characters who are always after something).
// After NarrativeEngine-P's NPC wants (short / medium / long term with a heartbeat roll),
// rewritten for this project:
// - short term: what he is in the mood for right now. Drawn from his motive scales and the
//   part of the day, seeded per character, day and day part. No model call, nothing stored.
// - medium term: a goal of a few weeks ("amin mostanában ügyködik"). Named by the model only
//   where a call already happens (the world agent turn, the save-point summary), from his
//   profile or from what he said; then it moves by seeded dice rolls in every world round
//   (or per missed day at a save point): advance, setback, done after GOAL_STEPS, given up
//   after MAX_SETBACKS. Done and given up become a rules event and his own memory.
// - long term: the profile's "Tudatos célok" field (goals). Not generated here: profile facts
//   are never invented (AGENTS.md); profile growth fills it from his own words.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {clip,addDays} from './world-common.mjs';

export const GOAL_STEPS=4,MAX_SETBACKS=3,RECENT_DAYS=3,CATCH_UP_DAYS=7;
// FNV-1a plus a final mix, so keys that differ only at the end still spread evenly.
const hash=s=>{let h=2166136261;for(const ch of s){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0;}h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16;return h>>>0;};
export const draw=key=>hash(key)/4294967296;
// A scale as 0..1 by its template maximum (10 when the template is not at hand); unknown → null.
export function scale01(profile,id){
  const v=profile?.values?.[id]?.value;if(!Number.isFinite(v))return null;
  const max=profile?.template?.fields?.find(f=>f.id===id)?.max||10;return Math.max(0,Math.min(1,v/max));
}

// ---- short term ---------------------------------------------------------------------------
// Phrases fit both "arra van kedved: …" and "arra van kedve: …".
const SHORT_CHOICES={
  security:[{key:'security_rest_0',wish:'rest',text:'nyugalomra, és hogy ma semmi ne boruljon fel'},{key:'security_finish_1',wish:'finish',text:'hogy rendben legyenek a dolgai, mielőtt bármi újba belekezd'},{key:'security_again_2',wish:'again',text:'egy ismerős arcra, akire számíthat'}],
  attachment:[{key:'attachment_close_0',wish:'close',text:'hogy valaki tényleg odafigyeljen rá'},{key:'attachment_close_1',wish:'close',text:'egy kis közelségre, akár egy érintésre'},{key:'attachment_company_2',wish:'company',text:'társaságra, nem akar egyedül lenni'}],
  reward:[{key:'reward_activity_0',wish:'activity',text:'valami jóra: egy finom falatra, egy italra vagy egy nagy nevetésre'},{key:'reward_game_1',wish:'game',text:'egy kis izgalomra, valamire, ami kizökkenti a megszokottból'},{key:'reward_pleasure_2',wish:'pleasure',text:'testi örömre, egy kis kényeztetésre'}],
  autonomy:[{key:'autonomy_lead_0',wish:'lead',text:'hogy ma ő döntsön, és senki ne mondja meg neki, mit csináljon'},{key:'autonomy_finish_1',wish:'finish',text:'hogy végre befejezzen valamit, amibe belekezdett'},{key:'autonomy_rest_2',wish:'rest',text:'egy kis egyedüllétre, a saját tempójára'}],
  recognition:[{key:'recognition_lead_0',wish:'lead',text:'hogy valaki észrevegye és elismerje, amit csinál'},{key:'recognition_close_1',wish:'close',text:'hogy jól nézzen ki mások szemében'},{key:'recognition_game_2',wish:'game',text:'hogy ő legyen a társaság közepe'}]
};
export const SHORT_POOLS=Object.fromEntries(Object.entries(SHORT_CHOICES).map(([m,items])=>[m,items.map(x=>x.text)]));
export const SLOT_WANTS={reggel:'egy kávéra és egy lassú indulásra',delutan:'egy kis szünetre a napközbeni hajtás után',este:'kikapcsolódásra a nap után',ejszaka:'pihenésre, vagy ha még fent van, valami titkosabbra',nap:''};
const MOTIVES=Object.keys(SHORT_POOLS);
export const shortWant=input=>shortWantDetail(input).text;
export function shortWantDetail({id,profile,day,slot}){
  const key=`${id}|${day}|${slot}`;
  if(SLOT_WANTS[slot]&&draw(key+'|body')<0.2)return {source:'slot',motive:null,variant:slot,wish:({reggel:'activity',este:'company'})[slot]||'rest',text:SLOT_WANTS[slot]};
  // Stronger motives are drawn more often; an unknown one counts as middling.
  const weights=MOTIVES.map(m=>0.1+(scale01(profile,m)??0.5)**2),total=weights.reduce((a,b)=>a+b,0);
  let r=draw(key+'|motive')*total,motive=MOTIVES[MOTIVES.length-1];
  for(let i=0;i<MOTIVES.length;i++){if(r<weights[i]){motive=MOTIVES[i];break;}r-=weights[i];}
  const pool=SHORT_CHOICES[motive],item=pool[Math.floor(draw(key+'|item')*pool.length)];
  return {source:'motive',motive,variant:item.key,wish:item.wish,text:item.text};
}

// ---- medium term --------------------------------------------------------------------------
// Diligent, self-directed people move faster; shaky ones get stuck more, more so when upset.
export function chances(profile,{daily=false,mood=0}={}){
  const c=scale01(profile,'conscientiousness')??0.5,a=scale01(profile,'autonomy')??0.5,s=scale01(profile,'emotional_stability')??0.5;
  let advance=0.08+0.1*c+0.05*a,setback=0.04+0.06*(1-s)+(mood>=2?0.04:0);
  if(daily){advance=Math.min(0.6,advance*3);setback=Math.min(0.35,setback*3);}
  return {advance,setback};
}
export function heartbeat({profile,key,daily=false,mood=0}){
  const {advance,setback}=chances(profile,{daily,mood}),r=draw(key);
  return r<advance?'advance':r<advance+setback?'setback':null;
}
const EMPTY=/^(null|nincs|semmi|üres|-|—|n\/a|none)$/i;
export function cleanGoal(text){
  const t=clip(String(text??'').replace(/\s+/g,' ').trim().replace(/^["„”']+|["„”']+$/g,''),200);
  return t.length>=6&&!EMPTY.test(t)?t.replace(/[.!…\s]+$/,''):'';
}
const STAGE=(p,you)=>p<=0?(you?'még csak az elején tartasz':'még csak az elején tart'):p>=GOAL_STEPS-1?'már majdnem kész':'halad, de még nincs kész';
export function goalState(g,{person='te'}={}){
  const you=person==='te';let s=STAGE(g.progress,you);
  if(g.setbacks)s+=`; közben ${g.setbacks===1?'egyszer':'már '+g.setbacks+'-szer'} elakadt, ez ${you?'bosszant':'bosszantja'}`;
  return s;
}
// The rules event and his own memory for a finished or abandoned goal.
export function outcomeRecord(name,goal,kind){
  return kind==='done'
    ?{title:`${name} elérte, amin dolgozott`,summary:`${name} célja teljesült: ${goal}.`,memory:`Sikerült, amin mostanában dolgoztam: ${goal}.`}
    :{title:`${name} feladta, amin dolgozott`,summary:`${name} nem jutott előre, és feladta: ${goal}.`,memory:`Feladtam, nem jött össze: ${goal}.`};
}

export function installWants({db,one,all,run,now=()=>new Date()}){
  db.exec(readFileSync(new URL('./migrations/054-character-wants.up.sql',import.meta.url),'utf8'));
  const iso=()=>now().toISOString();
  const add=(wantId,cid,kind,{text='',source='',day,slot='',eventId=null})=>run('INSERT INTO character_want_steps(id,want_id,character_id,kind,text,source,world_day,slot,event_id,created_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,?,NULL)',randomUUID(),wantId,cid,kind,text,source,day,slot,eventId,iso());
  function current(cid){
    const set=one("SELECT * FROM character_want_steps WHERE character_id=? AND kind='set' AND rewound_at IS NULL ORDER BY created_at DESC,rowid DESC LIMIT 1",cid);if(!set)return null;
    const steps=all('SELECT kind,world_day FROM character_want_steps WHERE want_id=? AND rewound_at IS NULL',set.want_id),n=k=>steps.filter(s=>s.kind===k).length;
    return {id:set.want_id,character_id:cid,text:set.text,source:set.source,since:set.world_day,progress:n('advance'),setbacks:n('setback'),
      status:n('done')?'done':n('dropped')?'dropped':'active',last_day:steps.reduce((m,s)=>s.world_day>m?s.world_day:m,set.world_day)};
  }
  const active=cid=>{const g=current(cid);return g?.status==='active'?g:null;};
  // A new goal only when he has none running.
  function setGoal(cid,text,{day,source='agent'}={}){
    const t=cleanGoal(text);if(!t||!day||active(cid))return null;
    add(randomUUID(),cid,'set',{text:t,source,day});return active(cid);
  }
  // One roll. Returns the step, plus the finished goal on done/dropped (the caller records it).
  function step(cid,{profile,day,slot,daily=false,mood=0}){
    const g=active(cid);if(!g||!day)return null;
    const r=heartbeat({profile,key:`${g.id}|${day}|${slot}`,daily,mood});if(!r)return null;
    add(g.id,cid,r,{day,slot});
    if(r==='advance'&&g.progress+1>=GOAL_STEPS)return {kind:'done',goal:g};
    if(r==='setback'&&g.setbacks+1>=MAX_SETBACKS)return {kind:'dropped',goal:g};
    return {kind:r,goal:g};
  }
  const close=(g,kind,{day,slot='',eventId=null})=>add(g.id,g.character_id,kind,{day,slot,eventId});
  // Missed days (no world round ran) between his last step and today, one daily roll each.
  // Seeded per goal and day, so asking twice gives the same answer.
  function catchUpDays(cid,today,hasRound=()=>false){
    const g=active(cid);if(!g||!today)return [];const days=[];
    for(let d=addDays(g.last_day,1);d<today;d=addDays(d,1))if(!hasRound(d))days.push(d);
    return days.slice(-CATCH_UP_DAYS);
  }
  function promptLines(cid,{profile,day,slot,person='te'}={}){
    const you=person==='te',out=[];
    if(day&&slot)out.push(`${you?'MOST ÉPP ERRE VAN KEDVED':'MOST ÉPP ERRE VAN KEDVE'}: ${shortWant({id:cid,profile,day,slot})}. (Nem kell kimondani; a természete${you?'d':''} szerint hat arra, mit tesz${you?'el':''} és mond${you?'asz':''}.)`);
    const g=current(cid);
    if(g?.status==='active')out.push(`${you?'AMIN MOSTANÁBAN ÜGYKÖDSZ':'AMIN MOSTANÁBAN ÜGYKÖDIK'} (néhány hetes cél): ${g.text} – ${goalState(g,{person})}. Szóba hozhat${you?'od':'ja'}, ha illik, vagy épp hallgat${you?'sz':''} róla.`);
    else if(g&&day&&g.last_day>=addDays(day,-RECENT_DAYS))out.push(g.status==='done'
      ?`${you?'NEMRÉG ELÉRTED':'NEMRÉG ELÉRTE'}: ${g.text}. Ez jólesik ${you?'neked':'neki'}.`
      :`${you?'NEMRÉG FELADTAD':'NEMRÉG FELADTA'}: ${g.text}. Nem jött össze; ez még ${you?'benned':'benne'} van.`);
    return out;
  }
  // For his world turn: pursue the goal, or name one when he has none.
  function agentLine(cid){
    const g=active(cid);
    if(g)return `AMIN MOSTANÁBAN ÜGYKÖDSZ (néhány hetes célod): ${g.text} – ${goalState(g)}. A mai terved szolgálhatja, de nem kötelező. A new_goal mező legyen null.`;
    return 'MOST NINCS KÉZZELFOGHATÓ, NÉHÁNY HETES CÉLOD. A new_goal mezőben nevezz meg egyet egy mondatban (amin a következő hetekben ügyködnél: munka, pénz, kapcsolat, vágy, szokás), a profilodból, a céljaidból és az emlékeidből levezetve; új szereplőt, rokont vagy életrajzi tényt ne találj ki.';
  }
  const aim=cid=>active(cid)?.text||'';
  const history=(cid,limit=40)=>all('SELECT * FROM character_want_steps WHERE character_id=? ORDER BY created_at DESC,rowid DESC LIMIT ?',cid,limit);
  return {current,active,setGoal,step,close,catchUpDays,promptLines,agentLine,aim,history};
}
