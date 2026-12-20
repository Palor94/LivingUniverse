// Repetition is never permission.
const fold=text=>String(text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

// Stop words and "this is a mistake" lines, accent-folded. Checked only inside a physical scene.
// A negated stop ("ne hagyd abba", "ne vedd ki", "nem akarom, hogy abbahagyd") is the opposite.
const NOT_NE=String.raw`(?<!\bne )`;
const REFUSAL=new RegExp([
  String.raw`${NOT_NE}\bvedd (?:ki|le|el)\b`,
  String.raw`${NOT_NE}\bszallj (?:le|el)\b`,
  String.raw`${NOT_NE}\bhagyd (?:abba|ezt|bekem)\b`,
  String.raw`\bne (?:csinald|folytasd|nyulj|erj)\b`,
  String.raw`\bnem akarom\b(?!,? hogy (?:abba|vege|leall|megall))`,
  String.raw`\bnem (?:folytatjuk|folytatunk|csinaljuk|ismeteljuk)\b`,
  String.raw`(?:^|[.!*…]\s*)(?:most )?(?:nem vagyok ra kaphato|erre nem vagyok kaphato)(?=[.!…]|$)`,
  String.raw`\bnem (?:ma|most|itt|oda)\b`,
  String.raw`(?:^|[.!?*]\s*)eleg\s*[.!,]`,
  String.raw`${NOT_NE}\ball(?:j|jon|junk) (?:le|meg)\b`,
  String.raw`\b(?:ez|az) (?:csak )?(?:egy )?hiba\b`,
  String.raw`\bhiba (?:volt|marad)\b`,
  String.raw`\bnem jo otlet\b`,
  String.raw`\btolakodas\b`,
  String.raw`${NOT_NE}\bmenj (?:el|haza|innen)\b`,
  String.raw`${NOT_NE}\bengedj el\b`,
  // Denying his own desire keeps the same fight going ("csak reflex", "nem rólam szól").
  String.raw`\bnem jelenti,? hogy akarn`,
  String.raw`\b(?:az|ez) csak (?:egy )?(?:reflex|a tested|verkeringes|reakcio)`,
  String.raw`\bnem (?:rolam|arrol) szol\b`,
  String.raw`\bnem adom fel\b`,
  String.raw`\bnem a tied\b`
].join('|'),'u');

export function isRefusal(text){return REFUSAL.test(fold(text));}

export function resistanceState(ownReplies){
  return {phase:(ownReplies||[]).slice(-3).some(isRefusal)?'clarify':'none'};
}

export function yieldingNote(state){
  if(!state||state.phase==='none')return '';
  return 'A korábbi tiltást tartsd tiszteletben. Ha még nem tisztázódott, álljatok meg. Csak új, egyértelmű kölcsönös szándékkal folytassátok. Ha már tisztázódott, a mostani helyzetre reagálj a saját hangodon. A büszkeséget ugratással vagy saját kezdeményezéssel is kifejezheted.';
}
