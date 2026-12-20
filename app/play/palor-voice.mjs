// Palor's voice for the suggested lines (2026-11-15). His Szellemprofil speech text is long
// (general style, then one section per person he talks to, then flirting, intimacy…). A talk
// prompt gets the general style, the section(s) about the people in the scene, and his flirting
// and attraction sections (owner, 2026-11-15: these may go in). The intimacy sections ("Intim
// kommunikáció", "Intimitás után") go in only inside an intimate scene, like the explicit profile
// fields. Nothing is invented; with no speech text the block is left out.

// A heading: a short line of its own, no quotes, no sentence end, not a bullet.
const isHeading=line=>{const t=line.trim();return t.length>0&&t.length<=60&&!/[“”"„.!?…]$/.test(t)&&!/[“”"„]/.test(t)&&!t.startsWith('*')&&!t.startsWith('-');};
const fold=s=>String(s||'').toLocaleLowerCase('hu');
// Does a heading word name this person? Hungarian adds a case ending ("Attilával", "Márkkal"),
// and a final a/e lengthens (Attila → Attilá-). "Márkóval" must not match "Márk".
// "-val/-vel" assimilates to a final consonant: Márk → Márkkal, Aladár → Aladárral.
const SUFFIX=/^(nak|nek|ról|ről|hoz|hez|höz)?$/;
function namesPerson(word,token){
  const w=fold(word).replace(/[^\p{L}]/gu,''),t=fold(token);if(t.length<3||!w)return false;
  for(const stem of [t,t.replace(/a$/,'á').replace(/e$/,'é')]){
    if(!w.startsWith(stem))continue;const rest=w.slice(stem.length),lastCh=stem.slice(-1);
    if(SUFFIX.test(rest))return true;
    if(['v'+'al','v'+'el',lastCh+'al',lastCh+'el'].includes(rest))return true;
  }
  return false;
}
const FLIRT=/flört|vonzalom|puhatolóz/i,INTIMATE=/intim/i;

function sections(text){
  const out=[];let cur={heading:'',lines:[]};
  for(const line of String(text).split(/\r?\n/)){
    if(isHeading(line)){if(cur.heading||cur.lines.some(l=>l.trim()))out.push(cur);cur={heading:line.trim(),lines:[]};}
    else cur.lines.push(line);
  }
  out.push(cur);
  return out.map(s=>({heading:s.heading,body:s.lines.map(l=>l.trim()).filter(Boolean).join('\n')}));
}

export function palorVoice(text,characterName,{intimate=false,max=intimate?4200:3400}={}){
  const src=String(text||'').trim();if(!src)return '';
  const tokens=String(characterName||'').split(/[\s-]+/).filter(t=>t.length>=3);
  const parts=sections(src),picked=[],used=new Set();
  // The general style, with the sub-headings right after it ("Gyakori fordulatai:").
  const gi=parts.findIndex(s=>/általános/i.test(s.heading));
  if(gi>=0){let body=parts[gi].body;used.add(gi);
    for(let i=gi+1;i<parts.length&&parts[i].heading.endsWith(':');i++){body+='\n'+parts[i].heading+'\n'+parts[i].body;used.add(i);}
    if(body.trim())picked.push(body.slice(0,1100));}
  let personal=0;const topics=[];
  parts.forEach((s,i)=>{
    if(!s.heading||used.has(i)||!s.body)return;
    const head=s.heading.replace(/:$/,'');
    if(INTIMATE.test(s.heading)){if(intimate)topics.push(head+':\n'+s.body.slice(0,700));return;}
    if(s.heading.split(/[\s:,]+/).some(w=>tokens.some(t=>namesPerson(w,t)))){picked.push(head+':\n'+s.body.slice(0,700));personal++;return;}
    if(FLIRT.test(s.heading))topics.push(head+':\n'+s.body.slice(0,700));
  });
  // Nobody named: his everyday talk instead.
  if(!personal){const daily=parts.find(s=>/hétköznapi/i.test(s.heading));if(daily?.body)picked.push(daily.heading+':\n'+daily.body.slice(0,500));}
  // The short per-person summary lines ("* Attila: Contempt, …").
  for(const line of src.split(/\r?\n/)){const m=line.match(/^\s*[*-]\s*([^:]{2,40}):\s*(.+)$/);
    if(m&&m[1].split(/\s+/).some(w=>tokens.some(t=>namesPerson(w,t))))picked.push(m[1].trim()+': '+m[2].trim());}
  // Flirting / attraction (and intimacy in an intimate scene) after the personal parts, so a
  // cut at the limit takes from these first.
  picked.push(...topics);
  if(!picked.length)return '';
  const joined=picked.join('\n\n');return joined.length>max?joined.slice(0,max)+'…':joined;
}

// Palor's character card (owner, 2026-11-21): his voice, rules and contradiction lead the guide
// for the suggested lines, so the suggestions sound like him (he overthinks an ambiguous remark,
// gets eager around a respected older man…). Used only for the "choices"; the player still
// decides, and no character prompt gets it.
export function palorCard(profile){
  const v=id=>{const x=profile?.values?.[id]?.value;return typeof x==='string'?x.trim():'';};
  const lines=[['Hangja',v('play_voice')],['Ahogy viselkedik',v('play_rules')],['Ellentmondása',v('play_contradiction')],['Jellemző mondatai',v('play_lines')]].filter(([,x])=>x).map(([k,x])=>`${k}: ${x.slice(0,500)}`);
  return lines.length?'Szerepkártya:\n'+lines.join('\n'):'';
}

export const PALOR_VOICE_HEAD='PALOR BESZÉDMÓDJA (ahhoz, hogy a "choices" Palor saját hangján szóljon):\n';

// The suggested lines (owner, 2026-11-24, replacing 2026-11-21's "no reply, only a step"): each
// one answers what was just said or done AND moves the story on, strictly in Palor's own words
// (the model writing them also plays the other man, so the perspective is spelled out: lines in
// his voice, about his age or wishes, or that walk away from the scene were the failures).
// Pose and sexual-mood examples only inside an intimate scene.
// Fixed slots (owner review 2026-11-24): the three suggestions were polite questions handing the
// decision to the partner (36 of 138 asked him what he wants). Now: a narrated move, a direct line,
// a bolder turn. `hot` is the scene's heat (an intimate mode, an intimate guest scene or a sexual beat).
// Owner 2026-11-30 (Pákozdi scene): Pákozdi was inside Palor, yet the suggestions read "*még
// erősebben nyomom a farkam beléd*" and "Érzed, hogy teljesen benned vagyok?" – the partner's own
// lines put into Palor's mouth, the roles silently swapped. In a hot scene the roles are kept as
// the lines show them; a swap comes only as a narrated move that says so.
export const ROLE_RULE='SZEREPEK: a szexben ki kibe hatol, ki van felül vagy alul, és ki mit csinál kivel, az maradjon pontosan úgy, ahogy az utolsó sorok és Palor narrációja mutatják. Ha Palor harmadik személyben a másik tettét írja le (például „*X keményen dugni kezd*”), az X tette, nem Palor-é. Palor minden javaslata a saját mostani szerepéből szól: akibe épp behatolnak, az nem beszél úgy, mintha ő hatolna a másikba, és fordítva. Minden javaslat Palor SAJÁT tette vagy szava, Palor az alanya: nem azt írja le, mit csinál a másik, és nem Palor csinálja azt, amit a jelenetben a másik csinál (ha a másik dugja Palort, Palor tette például a csípője megemelése, a lába szélesebbre tárása, a másik hátának megmarkolása vagy egy nyögés, nem a behatolás). Amit a másik csinál vele, azt Palor a saját oldaláról írja, a másikat te-nek szólítva („a farkad mélyebben csúszik belém”), és nem veszi át a másik saját mondatait („nyomom magam beléd”, „teljesen benned vagyok”). Szerepcsere csak LÉPÉS lehet, amely ki is mondja a váltást (például „*lefordulok rólad, és most én kerülök fölül*”).';
const phoneRule='Telefonon kizárólag üzenetben megtehető lépést ajánlj. Közös mozdulat helyett egyeztess találkozót vagy küldj személyes üzenetet.';
export const SIX_DIRECTIONS='Legfeljebb hat különböző, kivitelezhető irányt kínálj. A slot jelentése sorrendben folytatás (ami már tart), reakció (a legutóbbi tettre), szó (természetes megszólalás), változtatás (finom igazítás), kezdeményezés (új lépés), ötlet (személyes fordulat). Ami nem illik ide, hagyd ki. Ha kérdezték, közvetlenül válaszoljon a feltett kérdésre. A javaslatot Palor saját nézőpontjából írd, a partner reakcióját hagyd nyitva.';
export function SLOT_RULE(hot,{phone=false,role=null,six=false}={}){
  // Once the pair is known, do not prime the model with the opposite
  // perspective or offer a role swap as a routine way to vary the buttons.
  const roles=role?'SZEREPEK: kövesd a jelenetnél megadott aktív és passzív szerepet. Palor saját tettét vagy szavait írd. A másik férfi E/1-es mondatát ne másold át. Aki felül van vagy a tempót irányítja, attól még lehet passzív.':ROLE_RULE;
  if(six&&!phone)return SIX_DIRECTIONS+(hot?' '+(role?roles:'SZEREPEK: csak ismert szerepre támaszkodj. A kezdeményezés, a testhelyzet és a tempó önmagában nem határozza meg, ki az aktív fél. Ne feltételezz szerepcserét.'):'');
  const move=phone?'üzenet vagy konkrét meghívás':!hot?'hely, közelség, tevékenység':role?'pózváltás, tempó, érintés':'pózváltás, szerepcsere, tempó, ki mit csinál kivel';
  return `A három irány legyen különböző. (1) LÉPÉS *Palor saját tette* E/1-ben (${move}). (2) SZÓ Palor szájából, természetes élőbeszédben. Ha kérdezték, közvetlenül válaszoljon a feltett kérdésre. (3) CSAVAR a mostani helyzet egy konkrét részletéből kínáljon másik irányt. A választásnak más-más következménye legyen. Egyik se kérdezze meg a másikat, mit csináljon Palor. Kerüld a feltételes udvariaskodást, a sablonokat és a már megtörtént tetteket. Palor a saját nevét nem mondja ki.${phone?' '+phoneRule:''}${hot?' '+roles:''}`;
}
export function CHOICE_RULES(intimate,{group=false,phone=false,role=null,six=false}={}){
  if(six&&!phone)return '"choices": rövid magyar lehetőségek (max. 16 szó), csak Palor E/1-es szavai vagy *saját mozdulatai*. Közvetlenül kapcsolódjanak a válasz utáni helyzethez. '+SLOT_RULE(intimate,{role,six})+(group?' Nevezd meg a címzettet.':'');
  if(!intimate)return '"choices": 3 magyar sor (max. 16 szó), KIZÁRÓLAG Palor saját szava vagy tette E/1-ben. Mind érdemben reagáljon az utolsó részletre, másfelé vigye előre, kizárólag a történet továbbhaladását szolgálja. 1. '+(phone?'Telefonon kizárólag üzenetben tett ajánlat.':'*Tett* (hely, közelség, tevékenység).')+' 2. Vélemény vagy közvetlen válasz a feltett kérdésre. 3. Fordulat. Egyik se kérdezze meg a másikat, mit tegyen Palor. Ne ismételjen. Búcsú nélkül ne javasolja, hogy szétváljatok.'+(group?' Legyen világos, kihez szól.':'');
  const them=group?'a többiek':'te';
  return `"choices": három rövid javaslat Palor következő megszólalására vagy tettére${group?' a társaságban':''}, magyarul, legfeljebb 16 szó; lehet mondat, *cselekvés csillagok között*, vagy a kettő együtt. NÉZŐPONT: mindhárom KIZÁRÓLAG Palor saját szava vagy tette, az ő szájából, a saját beszédmódján (ha meg van adva); az „én” mindig Palor, a „te” ${group?'az, akihez Palor szól':'te vagy'}. Soha ne ${group?'a többiek':'a te'} mondatod, gondolatod, vágyad, életkorod vagy tulajdonságod kerüljön Palor szájába, és Palor ne beszéljen magáról úgy, mintha ${group?'valamelyikük':'te'} lenne. Mindhárom egyszerre két dolgot tegyen: (1) érdemben reagáljon arra, amit ${group?'az előbb mondtak vagy tettek':'te épp mondtál vagy tettél'}, és (2) vigye előre a történetet egy lépéssel, ami után másképp áll a jelenet – a közös jelenetet mélyítse, ne bontsa meg: ne javasolja, hogy szétváljatok, elmenjen vagy lezárja a találkozást, hacsak ${them} nem épp búcsúzik. Így mindhárom kizárólag a történet továbbhaladását szolgálja, de mindig ahhoz kapcsolódva, ami most történt. ${SLOT_RULE(intimate,{phone,role})} Ne ismételd a korábbi javaslatokat, és Palor korábbi mondatait se.`;
}

// The speech text of a Szellemprofil: the filled "speech" field, else the older speech text.
export function speechOf(profile){
  const v=profile?.values?.speech?.value;if(typeof v==='string'&&v.trim())return v;
  if(profile?.values&&Object.hasOwn(profile.values,'speech'))return '';
  return String(profile?.legacy?.speech_style||'');
}
