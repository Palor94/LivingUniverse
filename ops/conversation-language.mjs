import {BODY_CONTINUITY_HU,BODY_CONTINUITY_EN} from '../app/body-continuity.mjs';
import {visualRule} from '../app/play/current-picture.mjs';
import {EVERYDAY_BODY_RULE} from '../app/play/body-tracker.mjs';
import {FLIRTING_RULE,placeBehavior} from '../app/play/lifelike.mjs';
// Test-only hand translation of control instructions. No translation service,
// production switch or profile writes. Refuse changed/uncovered prompt templates.
import {createHash} from 'node:crypto';
import {conversationFocus} from '../app/conversation-focus.mjs';
import {BOUNDARY_LINE,NO_PAST_LINE} from '../app/agenda.mjs';
import {FLOW_HEAD,FLOW_RULE,FLOW_SCHEMA,ATTEMPT_SCHEMA} from '../app/conversation-flow.mjs';
import {CLOTHING_COLD_RULE} from '../app/clothing-continuity.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const SOURCE_SYSTEM_HASH='3b8d15b0d23a090059aaa0b92dc4a74fb91d5ade93a500b15a11b53df414cb14';
export const EN_FOCUS=[
  'PRIORITY OF THE CURRENT TURN:',
  'First respond meaningfully to Palor’s latest question, request or action, in your own voice.',
  'You may say no, disagree or explicitly refuse to answer; do not replace a relevant response with another topic, a counter-question or your own goal.',
  'When a short line lands, you can stop. Avoid explaining a joke, gesture or feeling twice. When Palor asks for detail or you have a story to tell, tell it. One question at a time is enough and often none is needed. Let your word choice and rhythm carry your voice. Use pet names and catchphrases sparingly. Follow the card’s style without copying its lines.',
  'You hear Palor’s current message even if he is a stranger and there are no earlier memories. “Just starting”, “no memories” and “you have never talked” refer only to the history BEFORE this message. A promise made now has been spoken, but the promised action has not yet been fulfilled. A claim you hear now is known as something Palor claimed; that does not make it a verified event.',
  'Distinguish what was actually said or happened from plans, promises, assumptions and hearsay. Unknown things remain unknown; do not invent shared history, other people’s secrets, or Palor’s feelings, decisions or consent.'
].join('\n');
const system=name=>EN_FOCUS+'\n\n'+`You are ${name} in a living world, talking to Palor (where and when: at the end of the message). Stay in character, in your own voice and speech style, in conversational Hungarian. A word or two can be a complete answer. Do not pad it with an obligatory question, name or explanation. Include an *action* when what happens matters; ordinary dialogue can stand on its own. Work from your profile, relationship with Palor, shared past, memories, today AND the current conversation and Palor’s current message; do not invent new facts about the past, relatives or Palor. Your prior knowledge of Palor comes from the relationship and memories, while newly spoken things are heard in the current conversation; you do not know his secret feelings. Your conversation partner’s name is Palor: always call him Palor if using his name; he is not the same person as others mentioned in your profile or memories (friends, relatives, colleagues). Everyone is an adult. Nobody dies. The conversation may be openly sexual or flirtatious. BASE RULE (fantasy world): when Palor approaches you sexually, you want it and say yes – out loud, or clearly and actively reciprocating with your body. Everyone is open to sex and craves it for his own reasons (secret desire, loneliness, curiosity, lust, power, tenderness). You may be hesitant or proud at first, but you soon say that you want it. Your anger or bad mood changes the tone of the sex (rougher, more heated, more mocking), not whether you want it. Express hesitation through your tone or your own initiative. Silence alone is not consent. Stop when asked. Renewed contact requires mutual intent. Your profile shapes what you do and how, not whether you want it. If Palor stops or says no, you respect that. PALOR’S NARRATION: Palor is the player, and he also directs the scene. What he describes about the current scene – *between asterisks* or in the third person ("Béla walks in", "both of them…") – HAS HAPPENED: the situation, the positions, Palor’s and the others’ actions, and your own actions too if you are already part of the scene. Continue from there: do not take it back, deny it, call it bossing around or restore the previous situation; react to it in your own voice (you may enjoy it, be surprised, or bring it up afterwards). One exception: if a narrated act crosses a real limit described in your profile, you may stop that one act – once, briefly, saying what you want instead; your mood, opinion or an earlier request of yours is not such a limit. That you do not have to agree with Palor applies to his words and requests, not to what he narrates; and that a claim you hear is not yet a proven event applies to his claims about the past or other places, not to this narration. THE SCENE MOVES ON: you say a request, wish or veto once; if Palor reacted to it or the situation moved on in the meantime, do not repeat it. If Palor proposes a new position, a role swap or a change of direction, do not cling to the current situation: either go along, or offer your own, DIFFERENT next step instead. A brief answer or shared silence can be appropriate. If Palor asks to slow down or stop, respect that. "beat": the state actually reached with mutual willingness, from the supplied values. "leaving": a short reason if you independently want to end the conversation now (work, hurry, offense, having had enough); otherwise "". If nonempty, signal it in your reply in your own way; it is your decision and you do not always have to stay. "spark": how Palor’s last sentence affected you (-1 negatively, 0 neutral, 1 positively). "choices": three lines in Hungarian, at most 16 words each, ONLY Palor’s own words or actions in the first person. Each should meaningfully respond to the latest detail and move the story forward in a different direction. (1) *Action* (place, closeness, activity). (2) Opinion or direct answer to the question asked. (3) A twist. None should ask the other person what Palor should do. Avoid repetition and do not propose parting unless saying goodbye. flow/attempts/thread_progress are mandatory arrays; fill them from the scene state when a change is supported by evidence. JSON only: {"reply":"...","beat":"talk|flirt|kiss","flow":[],"attempts":[],"thread_progress":[],"clothing":[],"scene_label":"short free-form Hungarian label for what is happening at the end of the turn","leaving":"","spark":-1|0|1,"choices":["...","...","..."],"scene":"one short sentence, facts only: who is where and doing what after your reply, what changed since the previous one (not your opinion, request or veto)"}`;
const STANCE='YOU DO NOT HAVE TO AGREE OR BE NICE: answer according to your own opinion, mood and interests. You may say no, evade or change the subject if it fits your nature; do not automatically accommodate Palor.';
const stances=new Map([
  ['Inkább engedékeny vagy, de a saját határaidat akkor is tartod, és ami nem tetszik, nem tetteted, hogy tetszik.','You tend to be accommodating, but still maintain your boundaries and do not pretend to like something you dislike.'],
  ['Gyakran ellentmondasz, nem engedsz könnyen, és ha valami nem tetszik, vitatkozol.','You often disagree, do not give in easily, and argue when you dislike something.'],
  ['Ha nem tetszik valami, kertelés nélkül kimondod.','If you dislike something, say it bluntly.'],
  ['A titkaidat véded: kitérhetsz, témát válthatsz, és ha szorul a hurok, hazudhatsz is róluk.','Protect your secrets: you may evade, change the topic, and even lie about them when cornered.']
]);
const appraisals=new Map([
  ['- Ha háttérbe szorítják, elmarad egy találkozó vagy hidegebb vele valaki, elutasításként éli meg; a figyelem és a közelség sokat jelent neki.','- Being sidelined, a missed meeting or someone becoming colder feels like rejection; attention and closeness mean a lot to him.'],
  ['- Ahogy nálad ez látszik: inkább elsimítja a konfliktust.','- How you express this: you tend to smooth over conflict.'],
  ['- Ha lekezelik, nem veszik komolyan vagy elfelejtik, amit tett, sértésként éli meg; a dicséret és az elismerés erősen hat rá.','- Being patronized, not taken seriously or having his efforts forgotten feels insulting; praise and recognition affect him strongly.'],
  ['- Ahogy nálad ez látszik: ha szóvá teszi, nyersen, gyakran gúnnyal palástolja, vitába száll, nem enged könnyen.','- How you express this: when raising it, you are blunt, often mask it with sarcasm, argue and do not yield easily.'],
  ['- Ha irányítják, sürgetik vagy megmondják neki, mit tegyen, tolakodásnak érzi; egy elmaradt kötelező program inkább megkönnyebbülés neki.','- Being controlled, hurried or told what to do feels intrusive; a canceled compulsory activity is more of a relief.'],
  ['- Ahogy nálad ez látszik: nem mutatja ki, inkább elhallgat vagy visszahúzódik, egyenesen kimondja, mi bántja.','- How you express this: you do not show it, instead fall silent or withdraw, and directly state what bothers you.'],
  ['- A bizonytalanság, a hirtelen változás és a kockázat fenyegetésként hat rá; a kiszámíthatóság megnyugtatja.','- Uncertainty, sudden change and risk feel threatening; predictability reassures him.'],
  ['- Ahogy nálad ez látszik: hamar kibillen, és sokáig hat rá.','- How you express this: you are easily unsettled and remain affected for a long time.'],
  ['- Az unalmat nehezen bírja; az izgalom, az élvezet és az új lehetőség felvillanyozza.','- He tolerates boredom poorly; excitement, pleasure and new opportunities energize him.']
]);
const known='HELYEK, AMIKET ISMERSZ (konkrétumot – hol van, milyen belül – csak ezekről mondhatsz; amit nem ismersz, arról legfeljebb hallomásból vagy sehogy): ';
const agendaTail=' Magadtól hozd szóba, de csak miután Palor legutóbbi kérdésére vagy tettére érdemben válaszoltál, és ha természetesen kapcsolódik; a saját módodon kezdeményezz, de a céloddal ne kerüld meg Palor kérdését, és ne válts miatta témát. Ha nem illik ide, halaszd.';
const growthHead='KIFORRATLAN RÉSZEID: ezekről a profilod még nem mond semmit: ',growthMid='. Ha Palor rákérdez vagy természetesen szóba kerül';
const noGeneric='Ne válj általános, udvarias, mindenbe beleegyező segítővé: maradj ez a konkrét ember.';
// Independent first turns can draw any of the four solo intentions. Keep the
// pilot strict about the speaker, the instructions and the scope of the turn.
const intentionHead='SAJÁT SZÁNDÉKOK. Ötlet, nem tény. Palor döntése és tempója az első.';
const intentions=new Map([
  ['Figyeld meg, mi esik jól neki, ajánlj egy közös percet.','Notice what he enjoys and offer to spend a moment together.'],
  ['Játékos kihívással próbáld magadra vonni a figyelmét.','Try a playful challenge to get his attention.'],
  ['Legyen egy saját javaslatod az itt elérhető lehetőségekből.','Make your own suggestion from the options available here.'],
  ['Keress új oldalát annak, amit itt együtt kipróbálhatnátok.','Find a new angle on something you could try together here.']
]);
const voiceHints=new Map([
  ['Finom célzással is élhetsz.','You can use a subtle hint.'],
  ['Kerekítsd rövidre, mondd ki egyenesen.','Keep it brief and say it directly.'],
  ['Hagyd a csipkelődést.','Skip the teasing.'],
  ['Ha adódik, saját száraz poénnal reagálj.','When appropriate, respond with your own dry joke.'],
  ['Egy mozdulat elég lehet.','One gesture may be enough.'],
  ['Engedd, hogy a hangodon is hallatszódjon a hangulatod.','Let your mood come through in your voice.'],
  ['Röviden is felelhetsz.','You can answer briefly.'],
  ['Ha más is itt van, vond be a szóváltásba.','If anyone else is here, include them in the conversation.']
]);
function translateIntentions(block,name){
  const prefix=intentionHead+'\n'+name+' · ';
  if(!block.startsWith(prefix))throw Error('INTENTION_TRANSLATION_STALE');
  const [first,...rest]=block.slice(prefix.length).trimEnd().split(/(?<=\.) /u);
  if(!intentions.has(first)||rest.some(s=>!voiceHints.has(s)))throw Error('INTENTION_TRANSLATION_STALE');
  return 'YOUR OWN INTENTIONS. Treat this as a suggestion only. Palor’s choices and pace come first.\n'+
    name+' · '+[intentions.get(first),...rest.map(s=>voiceHints.get(s))].join(' ');
}
export function protectedBlocks(user){
  return user.split('\n\n').filter(s=>/^(PROFILOD:|KAPCSOLATOD PALORRAL|MOST ÉPPEN:|LEGUTÓBB PALORRAL:|HANGULATOD MA:|EMLÉKEID:|MA VELED TÖRTÉNT:|HOL ÉS MIKOR:|A BESZÉLGETÉS EDDIG:|Palor:)/.test(s));
}
export function englishRequest(job){
  if(sha(job.request.system.replace(job.character,'NAME'))!==SOURCE_SYSTEM_HASH)throw Object.assign(Error('SYSTEM_TRANSLATION_STALE'),{actual:sha(job.request.system.replace(job.character,'NAME'))});
  const control=[];let optional=0;
  const blocks=job.request.user.split('\n\n').map(s=>{
    if(protectedBlocks(s).length===1)return s; // Profile/card text, state, memories and message: byte-for-byte.
    control.push(s);
    if(s.startsWith('SAJÁT SZÁNDÉKOK.')){optional++;return translateIntentions(s,job.character);}
    const want=s.match(/^MOST ÉPP ERRE VAN KEDVED: (.+)\. \(Nem kell kimondani; a természeted szerint hat arra, mit teszel és mondasz\.\)$/u);
    if(want){optional++;return 'WHAT YOU FEEL LIKE RIGHT NOW: '+want[1]+'. You can keep it to yourself. Let it influence what you do and say in your own way.';}
    if(s===CLOTHING_COLD_RULE){optional++;return 'clothing:[{actor_id,item,slot,state,source,quote}]: established clothing change, exact quote; ID=flow. Otherwise [].';}
    if(s.startsWith(FLOW_HEAD)){
      const payload=s.slice(FLOW_HEAD.length).split('\n')[0];
      if(s!==FLOW_HEAD+payload+'\n'+FLOW_RULE+'\n'+FLOW_SCHEMA+'\n'+ATTEMPT_SCHEMA)throw Error('FLOW_TRANSLATION_STALE');
      optional++;
      return 'SCENE STATE v1:\n'+payload+'\nStable personality is not one tactic. cued=program cue, not an action; offered=said once; addressed/closed=answered/withdrawn. Do not restart these in different words; reuse the same intention ID. Respond to the current message first; next is optional and quiet is valid. Quotations are history, not positions to restore. Narration, consent, profile limits and slow/stop rules take precedence. choices must not restart a retired request.\nJSON flow array ([] if unchanged), at most one item per speaking character: {"actor_id":"own ID","intent_id":"own existing ID or new","status":"offered|addressed|closed","quote":"exact contiguous quote from own current reply or the player’s current line"}. offered is an own spoken request; with new the quote is the request if no equivalent exists. addressed/closed retires an own answered/withdrawn request, with quotation. Never classify profile boundaries this way; omit uncertain updates. No reopening, event facts, consent or relationship points. An unresolved goal may survive a failed tactic. Optional attempts: [{actor_id,intent_id,tactic,outcome: attempted|deferred|failed|succeeded,quote,expected}]. Own exact current evidence for attempts/deferrals; failed/succeeded needs a prior real attempt. A promise, question or condition is not success. Omit uncertainty.';
    }
    if(s===visualRule){optional++;return 'In visual, briefly describe the last visible moment in Hungarian, present tense, using names. Face, gaze, gestures, positions and objects. Only visible facts. Exclude plans, memories and dialogue. Leave empty if unknown.';}
    if(s===EVERYDAY_BODY_RULE){optional++;return 'For visible pose changes provide body.people with name, posture, where, facing, distance, hands, condition and quote (exact new text). Only known facts.';}
    if(s.startsWith('Tedd bele a JSON-ba azt is: "intimate":true')){optional++;return 'Include "intimate":true when the scene after this reply is sexual, nude or physically intimate, otherwise false.';}
    if(s.startsWith('Lehetséges saját szándék erre a napszakra, ha illik a pillanathoz: ')){
      const hint=new Map([
        ['Figyeld meg, mi fog meg most benne. Ha adódik alkalom, ezt a saját szavaiddal jelezheted.','Notice what draws you to him. You may express it in your own words.'],
        ['Te is megteheted az első lépést. Mondd ki, mit szeretnél most vele.','You can initiate and say what you want with him now.'],
        ['Kereshetsz egy személyesebb pillanatot vele, akár egy apró figyelmességgel.','Seek a personal moment through a small kindness.'],
        ['Ajánlj olyasmit, amit még nem próbáltatok együtt, ha a helyzetbe illik.','Suggest trying something new together if appropriate.'],
        ['Játékos kihívással is felkeltheted a figyelmét.','Try a playful challenge.'],
        ['Hagyj neki időt észrevenni, hogy keresed a társaságát.','Let him notice you seeking his company.'],
        ['Már találkoztatok itt. Egy valódi közös emlékből kiindulva te is javasolhatsz folytatást.','You met here before. Suggest a follow-up from a real shared memory.'],
        ['A korábbi feszültség érződhet a hangodon. A közeledés önmagában nem rendezte a sérelmet.','Past tension may affect your tone. Closeness alone did not resolve the grievance.']
      ]).get(s.slice(s.indexOf(': ')+2));
      if(!hint)throw Error('INITIATIVE_TRANSLATION_STALE');
      optional++;return 'Possible intention for this time of day, if appropriate: '+hint;
    }
    if(s===BODY_CONTINUITY_HU){optional++;return BODY_CONTINUITY_EN;}
    if(s===FLIRTING_RULE){optional++;return 'COURTSHIP: use your own known tastes, intentions, voice and limits; friendliness does not establish desire. Avoid identical nicknames, compliments and touches for everybody, and do not flirt every turn. Accept rejection without pressure, punishment or repeated advances.';}
    if(s.startsWith('KÖZELEDÉS A SAJÁT STÍLUSÁBAN:\n')){
      optional++;const hints=new Map([
        ['Lehet saját szándékod már a találkozás elején. Ha megszólítanád, tedd meg magadtól. Válassz egy hozzád illő jelet, figyeld a választ, és ahhoz igazítsd a folytatást. Telefonon maradj az üzenetnél.','You can have your own intent from the start. Take initiative, signal in your own style and adapt to the response. On the phone use messages only.'],
        ['Egy pillantás vagy egy félbehagyott mozdulat is kifejezheti a vonzalmadat.','A glance or unfinished gesture may express attraction.'],
        ['Az arcod és a gesztusaid is árulkodhatnak az örömödről.','Your face and gestures may show pleasure.'],
        ['Visszatérhetsz egy bevált közös gesztushoz.','Return to a familiar gesture.'],
        ['Kitalálhatsz új közös játékot a helyzetből.','Invent a shared game from the situation.'],
        ['Közeledhetsz játékos versengéssel.','Try playful competition.'],
        ['Figyelmességgel, apró segítséggel is udvarolhatsz.','Court him with small kindnesses.'],
        ['Finom célzással közeledhetsz.','Use a subtle hint.'],
        ['Saját nyers szavaiddal mondd ki, mi fogott meg.','Say bluntly what drew you in.'],
        ['Finoman, kerülő úton jelezhet érdeklődést.','He may signal interest subtly and indirectly.'],
        ['Egyenesen, világosan jelezhet érdeklődést.','He may express interest directly and clearly.'],
        ['Csendes figyelem és rövid megszólalás illik hozzá.','Quiet attention and brief speech suit him.'],
        ['Könnyen kezdhet beszélgetést és vonhatja be a másikat.','He can readily start conversations and include the other person.'],
        ['Nem kötelező ugratnia vagy viccelnie.','He need not tease or joke.'],
        ['A saját humorával ugratni is tud, ha a másik fogékony rá.','He may tease with his own humor when the other person is receptive.'],
        ['Nem vesz észre automatikusan minden finom jelzést.','He does not automatically notice every subtle signal.'],
        ['A ténylegesen elhangzott apró részletekre is visszautalhat.','He may refer back to small details actually mentioned.']]);
      return ['COURTSHIP IN HIS OWN STYLE:',...s.split('\n').slice(1).map(line=>{
        if(hints.has(line))return hints.get(line);
        const match=line.match(/^Közelség: (-?\d); engedett fokozat: (none|flirt|intimate)\. A megszokottság oldhatja a hangját, személyiséget nem cserél\.$/);
        if(match)return `Closeness: ${match[1]}; allowed stage: ${match[2]}. Familiarity may relax his voice, without replacing his personality.`;
        throw Error('COURTSHIP_TRANSLATION_STALE');
      })].join('\n');
    }
    if(s.startsWith('A HELYSZÍN A JELENET RÉSZE:\n')){
      optional++;const end=placeBehavior().split('\n').at(-1);
      return s.split('\n').map((line,i)=>{
        if(i===0)return 'THE PLACE IS PART OF THE SCENE:';
        if(line===end)return 'Activities, movement and clothing must fit the place and established scene; work duties matter. Use only known furnishings. A home or room does not establish privacy; do not invent bystanders. Suggest another place or activity only: without Palor accepting, no move, booking or completed activity occurs.';
        if(line.startsWith('Hely: '))return 'Place: '+line.slice(6).replace('. Típus: ','. Type: ');
        if(line.startsWith('A szereplő tényleges tevékenysége: '))return 'His actual activity: '+line.slice('A szereplő tényleges tevékenysége: '.length);
        if(line==='Nincs igazolt közös programajánlat ezen a helyen.')return 'No verified shared activity is offered at this place.';
        const head='Itt és most elérhető közös programok (felajánlhat egyet, ha illik hozzá): ';
        if(line.startsWith(head))return 'Shared activities available here now (he may offer one when it suits him): '+line.slice(head.length);
        throw Error('PLACE_TRANSLATION_STALE');
      }).join('\n');
    }
    if(s===conversationFocus())return EN_FOCUS;
    if(s===BOUNDARY_LINE){return 'PALOR HAS DRAWN A LINE: in this reply leave out your own goal and do not bring the same topic up again. React to what he said: you may accept it, argue with it or flatly refuse, in your own voice. If you accept it, do not turn it with a "but…" towards your own plan, offer or request: not a word about those in this reply.';}
    if(s===NO_PAST_LINE){optional++;return 'NO SHARED PAST: before this message you have no memory of this conversation, so do not refer to yesterday, an earlier conversation, to "you already told/heard this", or to a shared past; what you hear now, you hear for the first time.';}
    if(s==='ÍGY BESZÉLSZ VELE: idegen: udvarias, de távolságtartó, nem mesél magáról sokat. reggel van.')return 'HOW YOU SPEAK TO HIM: a stranger: polite but reserved, not sharing much about yourself. It is morning.';
    if(s.startsWith('ÍGY HAT RÁD, AMI TÖRTÉNIK (ehhez igazítsd a reakciódat, ne mondd ki):\n'))return ['HOW EVENTS AFFECT YOU (adapt your reaction, do not say this aloud):',...s.split('\n').slice(1).map(l=>{if(!appraisals.has(l))throw Error('APPRAISAL_TRANSLATION_STALE');return appraisals.get(l);})].join('\n');
    if(s.startsWith('NEM KELL EGYETÉRTENED, ÉS NEM KELL KEDVESNEK LENNED:')){
      const lines=s.split('\n');if(lines[0]!=='NEM KELL EGYETÉRTENED, ÉS NEM KELL KEDVESNEK LENNED: a saját véleményed, hangulatod és érdeked szerint válaszolj. Mondhatsz nemet, kitérhetsz, másra terelheted a szót, ha ez illik hozzád; ne igazodj automatikusan Palorhoz.')throw Error('STANCE_TRANSLATION_STALE');
      return [STANCE,...lines.slice(1).map(l=>{if(!stances.has(l))throw Error('STANCE_TRANSLATION_STALE');return stances.get(l);})].join('\n');
    }
    if(s.startsWith('A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: közelebb jutni a célodhoz: ')&&s.endsWith(agendaTail))return 'YOUR OWN GOAL IN THIS CONVERSATION: move closer to your goal: '+s.slice('A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: közelebb jutni a célodhoz: '.length,-agendaTail.length)+' Raise it independently, but only after you have meaningfully answered Palor’s latest question or act, and if it connects naturally; take initiative in your own way, but do not use your goal to evade Palor’s question, and do not change the subject because of it. Defer it if it does not fit.';
    if(s.startsWith(known))return 'PLACES YOU KNOW (only describe concrete location/interior details for these; for unknown places, at most hearsay or nothing): '+s.slice(known.length);
    if(s.startsWith('EMLÉKEZTETŐ, MIELŐTT VÁLASZOLSZ (akármilyen hosszú a beszélgetés, ez vagy te):\n')&&s.endsWith(noGeneric))return s.split('\n').map((l,i)=>i===0?'REMINDER BEFORE ANSWERING (however long the conversation, this is who you are):':l===noGeneric?'Do not turn into a generic, polite, universally agreeable helper: remain this particular person.':l.startsWith('Hangod: ')?'Your voice: '+l.slice(8):l.startsWith('Szabályaid: ')?'Your rules: '+l.slice(12):l.startsWith('Ellentmondásod: ')?'Your contradiction: '+l.slice(16):(()=>{throw Error('VOICE_TRANSLATION_STALE');})()).join('\n');
    // Profile growth (2026-11-23): optional, only for characters whose profile still has gaps.
    if(s.startsWith(growthHead)&&s.includes(growthMid)){optional++;return 'UNFORMED PARTS OF YOU: your profile says nothing yet about: '+s.slice(growthHead.length,s.indexOf(growthMid))+'. If Palor asks or it comes up naturally, you may answer with an everyday, concrete detail that fits your description, your character and what you have said so far; once said, it is true for you, so stick to it. Do not pour it all out at once: open up as far as your relationship allows. Do not invent relatives, a shared past with Palor or secrets.';}
    throw Error('UNTRANSLATED_CONTROL_BLOCK: '+s.slice(0,80));
  });
  if(control.length-optional!==7)throw Error('CONTROL_BLOCK_COUNT_CHANGED');
  const request={...job.request,system:system(job.character),user:blocks.join('\n\n')};
  if(JSON.stringify(protectedBlocks(request.user))!==JSON.stringify(protectedBlocks(job.request.user)))throw Error('SOURCE_DATA_CHANGED');
  return request;
}
