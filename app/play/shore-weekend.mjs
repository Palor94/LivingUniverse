import {addDays} from '../world-common.mjs';
import {positiveAnswer} from './intimate-choices.mjs';
import {beachChoice} from './beach-encounter.mjs';

// A chapter is an actual Palor line in a regular conversation. The log does
// not book dates, move actors, skip time or turn a proposal into an event.
const chapters=['Kinek a törölközője?','Kié az este?','Üzenet másnap','A visszavágó','Mit viszünk haza?'];
const next=['Ma este keress meg valakit a társaságból.','Holnap délelőtt írj vagy szólj valamelyiküknek.',
  'A második délutánon keress visszavágót a parton.','A harmadik napon kérdezz rá, ki mit szeretne még.','A három nap véget ért.'];
// Keep the existing portable ledger. The original affirmative entry is
// also used by pre-existing saves. A second fact requires a successful trip.
const yes='Igent mondott az ajánlatra',later='Későbbre halasztotta',no='Elutasította az ajánlatot';
const trip=' · Együtt továbbmentetek',both='Mindketten igent mondtak a játékra';
const movedTogether=row=>Boolean(row?.answer.endsWith(trip));
const pending=row=>[later,no].includes(row?.answer);
const normalized=text=>text.normalize('NFC').trim().toLocaleLowerCase('hu').replace(/\s+/gu,' ').replace(/[.!?]+$/u,'');

function answerTo(text){
  if(typeof text!=='string')return 'Nem hangzott el külön válasz';
  // An answer may be followed by a concrete question about the next step.
  // Keep rhetorical questions, quoted replies and mixed answers undecided.
  const reply=text.trim().replace(/([.!])\s+(?:induljunk|menjünk|hov[aá] (?:menjünk|mennénk)|hol kezdjük|mivel kezdjük|ki kezd|kezdhetjük)\?$/iu,'$1');
  if(/[?？]/u.test(reply))return 'Válaszolt';
  const spoken=normalized(reply.replace(/\*[^*]*(?:\*|$)/gu,' '));
  if(/^(?:(?:(?:most|ma) nem|igen|szívesen|persze)[,.!]? )?(?:de )?(?:(?:talán|inkább|majd) )?(?:később|máskor|holnap)(?: jó lesz)?$/u.test(spoken))return later;
  if(/^(?:nem|most nem|ma nem|mégsem|inkább nem|hagyjuk)(?:,? (?:most )?(?:inkább )?(?:köszönöm|köszi|maradnék itt|itt maradok|maradnék a többiekkel))?$/u.test(spoken))return no;
  if(!/^jó (?:kérdés|reggelt|napot|estét|vicc|lenne)/u.test(spoken)&&
      !/(?:^|[^\p{L}])(?:később|máskor|egyelőre|vicceltem|halasszuk|visszavonom)(?!\p{L})/u.test(spoken)&&positiveAnswer(reply))return yes;
  return 'Válaszolt';
}
function outcome(action,replies,audience){
  const personal=id=>replies.filter(r=>r.id===id);
  if(action.choice==='duet'){
    if(audience.every(id=>personal(id).length===1&&answerTo(personal(id)[0].text)===yes))return both;
    return 'A közös játékra nem érkezett két igen';
  }
  const [reply,another]=personal(action.partner_id);
  if(!reply)return 'Elhangzott a társaságban';
  if(action.choice==='bye')return 'Búcsú';
  return !another&&['invite','host','meet','wager'].includes(action.choice)?answerTo(reply.text):'Válaszolt';
}

// Only an unambiguous complete sentence can substitute for a current
// choice. Ordinary greetings and other beach activities do not start a run.
const phrases={
  pair:/^(?:megsúgod|elmondod),? mi a terved (?:ma )?estére$/u,
  company:/^(?:én )?(?:este|estére|ma este) (?:maradjunk együtt|maradnék veletek|maradjunk a többiekkel)$/u,
  invite:/^(?:van kedved|szeretnél) (?:velem )?félrevonulni(?: velem)?(?: egy kicsit)?$/u,
  host:/^(?:ma |most )?te (?:mondd|mondod) az első tétet$/u,
  check:/^(?:jó reggelt[!,]? )?mi maradt meg benned (?:a )?tegnap(?:ból| estéről)$/u,
  meet:/^(?:ma )?délután (?:játszunk|játsszunk|egy játék) (?:egyet )?a parton$/u,
  wager:/^nézzünk egymás szemébe[!,]? aki előbb (?:nevet|elneveti magát),? elárulja,? kire gondolt$/u,
  space:/^rád bízom,? (?:hogy )?mihez van kedved(?: délután)?(?:[.!] mit szólsz a mai társasághoz)?$/u,
  reverse:/^(?:(?:most |ma )?te (?:diktálsz|mondod a tétet)|milyen tétért játszanál velem)$/u,
  duet:/^ti ketten (?:játszanátok|játszotok) egymással$/u,
  again:/^mit (?:ismételnél meg|csinálnál újra) velem legközelebb$/u,
  bye:/^(?:most )?búcsúzzunk el[.!,]? (?:te )?mit viszel haza (?:ebből|belőle)$/u
};
function matchLine(card,body,name){
  const line=normalized(body.text);
  const matches=card.actions.filter(a=>{
    if(body.address_id&&a.partner_id!==body.address_id)return false;
    const original=normalized(a.text);
    if(line===original||line.replace(/[.!?]* (?:köszönöm|köszi)$/u,'')===original)return true;
    const prefix=a.partner_id&&normalized(name(a.partner_id))+', ';
    const named=prefix&&line.startsWith(prefix);
    if(a.partner_id&&card.audience.length>1&&!named&&!body.address_id)return false;
    const sentence=named?line.slice(prefix.length):line;
    // In a pair the recipient is already known. In a group the check above
    // requires an actual addressee even if the rest matches the button.
    if(prefix&&original.startsWith(prefix)&&sentence===original.slice(prefix.length))return true;
    return phrases[a.choice]?.test(sentence)||a.choice==='invite'&&beachChoice(sentence)?.[0]==='pair';
  });
  return matches.length===1?matches[0]:null;
}

// A public invitation can lead to a private walk. Only the two travellers
// may allude to the trip on a later turn.
function shared(steps,audience){
  return steps.filter(r=>audience.every(id=>JSON.parse(r.audience_json).includes(id))).map(r=>
    movedTogether(r)&&(audience.length!==1||audience[0]!==r.partner_id)?{...r,answer:r.answer.slice(0,-trip.length)}:r);
}
function morning(evening,start){
  if(movedTogether(evening))return 'Tegnap együtt továbbmentünk. Ma te mutatnál nekem egy helyet a parton?';
  if(evening?.answer===later)return 'Rád bízom, mikor szólsz. Hogy indult a reggeled?';
  if(evening?.answer===no)return 'Melyik volt a legjobb pillanatod a társaságban?';
  if(evening?.choice==='host')return 'Tegnap rád bíztam az első tétet. Mivel hoznál ma zavarba?';
  if(evening?.answer===yes)return 'Tegnap igent mondtál, amikor elhívtalak. Ma is volna kedved hozzá?';
  if(start.choice==='company')return 'Mi maradt meg benned a tegnapi társaságból?';
  return 'Mi maradt meg benned a tegnapból?';
}
function ending(steps){
  const last=steps.at(-1),person=last.partner_id;
  if(last.choice==='bye')return 'Elbúcsúztál. A parti történet itt véget ért.';
  if(last.choice!=='again')return 'Véget ért a harmadik nap. A közös emlékek megmaradnak.';
  const facts=shared(steps,[person]);
  if(facts.some(movedTogether))return 'A közös utatok emléke megmarad. Egy újabb indulásról majd ott döntötök.';
  if(facts.some(r=>r.answer===both))return 'Mindketten vállalták a játékot. A következő kört majd együtt találhatjátok ki.';
  if(facts.some(r=>r.partner_id===person&&r.answer===yes&&r.choice==='wager'))return 'A kihívást elfogadta. A tétet legközelebb megfordíthatjátok.';
  if(steps[0].choice==='company')return 'A társasággal kezdődött a hétvége. Az utolsó kérdésedet megőrizted a naplódban.';
  return 'Véget ért a harmadik nap. A folytatásról ti döntötök.';
}
export function installShoreWeekend({db,one,all,run,clock,fail,style,participants}){
  db.exec('CREATE TABLE IF NOT EXISTS play_weekend_steps(line_id TEXT PRIMARY KEY,root TEXT NOT NULL,previous TEXT,day TEXT NOT NULL,chapter INTEGER NOT NULL,choice TEXT NOT NULL,partner_id TEXT,audience_json TEXT NOT NULL,answer TEXT NOT NULL)');
  db.exec('CREATE INDEX IF NOT EXISTS play_weekend_parent ON play_weekend_steps(previous)');
  const rows=()=>all(`WITH RECURSIVE visible AS (
    SELECT s.*,l.text,l.conversation_id FROM play_weekend_steps s JOIN active_play_lines l ON l.id=s.line_id
      JOIN play_conversations c ON c.id=l.conversation_id WHERE c.rewound_at IS NULL
  ), chain AS (
    SELECT * FROM visible WHERE previous IS NULL AND root=line_id AND chapter=0
    UNION ALL SELECT v.* FROM visible v JOIN chain p ON v.previous=p.line_id AND v.root=p.root AND v.chapter>p.chapter
  ) SELECT chain.* FROM chain JOIN play_weekend_steps step ON step.line_id=chain.line_id ORDER BY step.rowid DESC LIMIT 30`);
  const name=id=>one('SELECT name FROM characters WHERE id=?',id)?.name;
  function read(){
    const latest=rows();
    const steps=[];
    for(const row of latest)if(!steps.length||row.line_id===steps[0].previous)steps.unshift(row);
    if(!steps.length||steps[0].line_id!==steps[0].root)return null;
    const start=steps[0],last=steps.at(-1),k=clock();
    const cast=JSON.parse(start.audience_json);
    const day=k.day===start.day?0:k.day===addDays(start.day,1)?1:k.day===addDays(start.day,2)?2:3;
    const finished=last.chapter===4||day>2;
    const available=day===0?(k.slot_index>=2?1:0):day===1?(k.slot_index>=1?3:2):4;
    return {start,last,steps,cast,finished,available,day};
  }
  function moved(conversationId,companions){
    if(companions.length!==1)return;
    const s=read(),row=s?.last;
    if(s?.day!==0||row.choice!=='invite'||row.conversation_id!==conversationId||
        row.partner_id!==companions[0]||movedTogether(row))return;
    run('UPDATE play_weekend_steps SET answer=answer||? WHERE line_id=?',trip,row.line_id);
  }
  function journal(){
    const s=read();
    if(!s)return null;
    const {steps,cast,last,finished,available}=s;
    return {day:s.start.day,finished,people:cast.map(name).filter(Boolean),
      tip:finished?ending(steps):available>last.chapter?
        chapters[available]+(available===3?' · Keresd fel a partot vagy a nádast.':' · Nyiss beszélgetést az egyik résztvevővel.'):next[last.chapter],
      steps:steps.map(r=>({heading:chapters[r.chapter],day:r.day,person:r.partner_id?name(r.partner_id):'Társaság',text:r.text,answer:r.answer}))};
  }
  function options(c){
    if(!c||c.status!=='open'||c.rewound_at)return null;
    const audience=participants(c);
    if(!audience.length)return null;
    const k=clock(),s=read(),start=!s||s.finished;
    const shore=c.channel==='in_person'&&['shore','reeds'].includes(style(c.location_id));
    if(start&&(!shore||audience.length<2||k.slot_index!==1||s?.last.day===k.day))return null;
    if(!start&&!audience.every(id=>s.cast.includes(id)))return null;
    const chapter=start?0:s.available;
    const card={anchor:one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',c.id)?.id,
      previous:s?.last.line_id||null,day:k.day,chapter,heading:chapters[chapter],actions:[],audience};
    if(!start&&chapter<=s.last.chapter)return {...card,heading:chapters[s.last.chapter+1],tip:next[s.last.chapter]};
    if(!start&&(chapter===3&&!shore||chapter===1&&c.channel==='phone'))
      return {...card,tip:chapter===3?'A visszavágóhoz találkozzatok személyesen a parton.':'Keress fel valakit a nyitó társaságból.'};
    const add=(choice,label,text,partner_id=null)=>card.actions.push({choice,label,text,partner_id});
    if(start){
      card.tip='A választás háromnapos történetet indít. A folytatást a Naplóban is látod.';
      add('company','Maradjon együtt a csapat','Ki tudja a legjobb játékot estére? Én maradnék veletek.');
    }
    const history=start?[]:shared(s.steps,audience);
    const previous=history.findLast(r=>r.partner_id);
    const pairGame=history.find(r=>r.choice==='duet'&&r.answer===both);
    for(const id of audience){
      const who=name(id);
      if(!who)continue;
      const chosen=previous?.partner_id===id;
      const evening=history.find(r=>r.chapter===1&&r.partner_id===id);
      const proposal=history.find(r=>r.chapter===2&&r.partner_id===id&&r.choice==='meet');
      const game=history.find(r=>r.chapter===3&&r.partner_id===id);
      if(start)add('pair','Őt választom · '+who,who+', ha melléd telepszem, megsúgod, mi a terved estére?',id);
      if(chapter===1){
        const label=chosen?'Folytatom vele':previous?'Most vele':'Kettesben';
        add('invite',label+' · '+who,who+(chosen?', most már megsúgod, mire gondoltál? Van kedved félrevonulni velem?':', van kedved félrevonulni velem egy kicsit?'),id);
        if(audience.length>1)add('host','Ő vezeti a játékot · '+who,who+', játsszunk együtt? Te mondod az első tétet.',id);
      }
      if(chapter===2){
        add('check','Reggeli üzenet · '+who,'Jó reggelt, '+who+'! '+morning(evening,s.start),id);
        add('meet','Délutáni kihívás · '+who,who+', délután a parton egy játék? A vesztes elárul egy vágyat.',id);
      }
      if(chapter===3){
        if(proposal?.answer===yes)
          add('wager','A reggeli kihívás · '+who,who+', reggel igent mondtál a játékra. Aki előbb elneveti magát, elárul egy vágyat. Kezdhetjük?',id);
        else if(pending(proposal))
          add('space','Nála hagyom a döntést · '+who,who+', rád bízom, mihez van kedved délután. Mit szólsz a mai társasághoz?',id);
        else add('wager',(chosen?'Kihívom':'Új ellenfél')+' · '+who,who+', nézzünk egymás szemébe! Aki előbb elneveti magát, elárulja, kire gondolt. Állod?',id);
        if(!pending(proposal))add('reverse','Ő mondja a tétet · '+who,who+', milyen tétért játszanál velem? Most te diktálsz.',id);
      }
      if(chapter===4){
        const question=pairGame?'Kettőtök játékára mondtatok igent. Legközelebb engem hívnál ki, vagy újra őt?':
          game?.answer===yes?'A tétet vállaltad. Mit kérnél tőlem egy újabb körben?':
          game?.choice==='space'||pending(game||proposal||evening)?'Mire emlékszel majd szívesen a partról?':
          movedTogether(evening)?'Legközelebb is ketten induljunk tovább, vagy maradjunk a többiekkel?':
          evening?.choice==='host'?'Ha újra összejövünk, te kezdenéd a játékot, vagy átadnád nekem?':
          s.start.choice==='company'?'Ha megint összeáll a csapat, mivel lepnéd meg a többieket?':
          'Ha legközelebb megint itt leszünk, mit ismételnél meg velem?';
        add('again','Folytatást kérek · '+who,who+', '+question[0].toLocaleLowerCase('hu')+question.slice(1),id);
        add('bye','Elbúcsúzom · '+who,'Jó volt ez a pár nap, '+who+'. Most búcsúzzunk el. Te mit viszel haza belőle?',id);
      }
    }
    if(chapter===3&&audience.length===2&&c.mode==='group')
      add('duet','Ők ketten játszanak','Most ti ketten jöttök. Ki mer a másik szemébe nézni és elmondani, mire vágyik?');
    return card;
  }
  function prepare(body,c){
    const explicit=body.weekend!==undefined;
    if(!explicit&&(!c||!body.conversation_id||typeof body.text!=='string'||body.text.length>300||
      Object.keys(body).some(k=>!['conversation_id','text','address_id','stream','defer_choices','selected_offer','edited_offer'].includes(k))))return null;
    const reject=()=>{throw fail('Ez a parti választás már nem aktuális. Nyisd meg újra a beszélgetést.',409);};
    const b=body.weekend,card=options(c);
    if(explicit&&(!card||!b||b.previous!==card.previous||b.anchor!==card.anchor||b.day!==card.day||b.chapter!==card.chapter||
       !Number.isInteger(b.index)||!card.actions[b.index]))reject();
    if(!card?.actions.length)return null;
    const selected=explicit?card.actions[b.index]:null;
    const action=selected&&body.text===selected.text?selected:matchLine(card,body,name);
    if(explicit&&(selected!==action||c.mode==='group'&&(body.address_id??null)!==selected.partner_id))reject();
    if(!action)return null;
    const earlier=card.chapter?shared(read().steps,card.audience):[];
    const prompt=['HÁROM NAP A PARTON. '+card.heading+'. A megnevezett ember saját hangján feleljen. A többiek csak arra reagálhatnak, amit hallottak.',
      'Az alábbiak korábban hallott mondatok. A kért program és a fogadás még nem teljesítés. Ne döntsd el Palor cselekedetét vagy a játék eredményét.',
      ...(action.choice==='duet'?['Most egymásnak válaszoljatok. Mindketten a saját nevetekben döntsetek, Palor csak felvetette a játékot.']:[]),
      ...earlier.map(r=>'Palor mondta '+JSON.stringify(r.text)+' · '+(r.partner_id?name(r.partner_id)+' · ':'')+r.answer)].join('\n');
    return {prompt,commit(lineId,replies){
      const current=read();
      if((current?.last.line_id||null)!==card.previous||!lineId)reject();
      const answer=outcome(action,replies,card.audience);
      run('INSERT INTO play_weekend_steps VALUES(?,?,?,?,?,?,?,?,?)',lineId,card.chapter===0?lineId:current.start.line_id,
        card.chapter===0?null:card.previous,card.day,card.chapter,action.choice,action.partner_id,JSON.stringify(card.audience),answer);
    }};
  }
  return {options,prepare,journal,moved};
}
