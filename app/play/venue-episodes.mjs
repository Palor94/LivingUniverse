// A choice records what Palor said and who heard it. Movement and acceptance
// still happen through the normal Play actions.
import {BEACH_LINES,beachChoice,beachCallback,beachNext,beachDirection} from './beach-encounter.mjs';
import {draw,scale01} from '../wants.mjs';
import {spoken} from './encounters.mjs';
import {randomUUID} from 'node:crypto';
const leave='Ma itt búcsúzom. Jó volt látni benneteket.';
const bye='Én most indulok. Jó volt látni téged.';
const privateOffer='Én most kettesben lennék veled. Van hozzá kedved?';
const company='Nekem tetszik itt a társaság. Maradjunk még egy kicsit?';
const reverse='Most te mondj tétet. Kíváncsi vagyok, mit találsz ki.';
const dare='Mondj két lehetőséget. Kitalálom, melyiket választanád!';
const woods='Nekem volna kedvem egy sétához a fák között. Te jössz?';
const cars='Én még az autóknál maradnék. Beszélgetünk egy kicsit?';
const repeat='Van kedved megint elővenni a múltkori játékunk ötletét?';
const quiet='Szia. Hogy telt a napod?';
const parting='Máskor is szívesen találkoznék itt. Neked mikor volna jó?';
const coffee='Reggel ráérsz egy kávéra?';
const beach='Kiterítsem ide a törölközőmet? A nád felől pont ide süt a nap.';
const bystanders='Nekem jólesne, ha néznétek. Ki maradna szívesen?';
const outing='Van kedved újra beszélgetni arról az erdei sétáról?';
const pairReturn='Múltkor kettesben szerettem volna lenni veled. Most neked mihez van kedved?';
const companyReturn='Legutóbb én marasztaltam a társaságot. Ma milyen hangulatod van?';
const first='Az elsőre tippelek. Eltaláltam?';
const second='Szerintem a másodikat választanád. Igazam van?';
const myTurn='Akkor én jövök: összebújni a többiek előtt, vagy félrehúzódni kettesben. Tippelj!';
const won='Eltaláltad. Tiéd a következő tét, halljuk!';
const missed='Mellé! Most én találhatok ki valamit, benne vagy?';
const takeKey='*Elteszem a felém nyújtott régi öltözőkulcsot.* Legközelebb visszahozom.';
const showKey='*Előveszem a régi öltözőkulcsot.* Jöhet a visszavágó?';
const jointQuestion='Ha még valakinek van kedve egy körhöz, játszanál ma itt hármasban?';
const stayPair='Ma inkább kettesben játszanék veled.';
const later='Inkább máskor játszanék hármasban.';
const laterAt=when=>'Most inkább kihagyom. Mit szólnál egy közös körhöz '+when+'? Ha neked jó, vele is egyeztetünk.';
const defer=text=>text===later||['ma','holnap'].some(day=>['reggel','délután','este'].some(slot=>text===laterAt(day+' '+slot)));
const rematch='Jöhet a visszavágó? Most is te adj két lehetőséget, én tippelek.';
const rewards={
  word:'Nyertem. A tétem az, hogy mondd el, mi tetszik most bennem.',
  sign:'Nyertem. A tétem az, hogy egy mozdulattal mutasd meg, mi tetszik bennem.'
};
const cues={
  hideout:{a:'Egy pillanatra oldalra néz.',b:'Félrebillenti a fejét.'},
  sauna_corridor:{a:'Lassan felvonja a szemöldökét.',b:'Egy pillanatra lesüti a szemét.'}
};
const clean=s=>String(s||'').normalize('NFC').trim().toLocaleLowerCase('hu').replace(/\s+/gu,' ').replace(/[.!?]+$/u,'');
const uncertain=/(?:^|[^\p{L}])(?:ne|nem|talán|majd|ha|mégsem|mégse|inkább|csak akkor|vagy|lehet|lenne|volna|később|máskor|holnap|de|visszaadom|vicceltem)(?!\p{L})/iu;
function keyOffered(reply){
  if(uncertain.test(reply)||/[„”"«»]/u.test(reply))return false;
  const giving=/(?:odanyújtom|feléd nyújtom|átnyújtom|neked nyújtom|nyújtom feléd|nyújtom neked|odaadom|átadom) (?:neked )?(?:a |az )?(?:régi )?(?:öltöző)?kulcs(?:ot|omat)(?!\p{L})/iu;
  return [...reply.matchAll(/\*([^*]+)\*/gu)].some(([,act])=>!act.includes('?')&&giving.test(act))||
    !reply.includes('?')&&giving.test(reply);
}
function keyTaken(text){
  if(uncertain.test(text)||/[?„”"«»]/u.test(text))return false;
  const action=clean(text).replace(/\*/gu,'').replace(/[,!.]+/gu,' ').replace(/\s+/gu,' ').trim();
  return /^(?:(?:köszönöm|köszi|igen) )*(?:átveszem(?: és elteszem)?|elveszem|elteszem|elfogadom|zsebre teszem|zsebre vágom)(?: tőled)?(?: a (?:felém nyújtott )?(?:régi )?(?:öltöző)?kulcs(?:ot|odat)(?: tőled)?)?(?: (?:köszönöm|köszi|legközelebb visszahozom)){0,2}$/u.test(action);
}
function prizeRequest(text){
  if(typeof text!=='string'||text.length>220||/[?？]/u.test(text))return;
  const requested=clean(text).replace(/^(?:nyertem[.,!]? )?(?:a tét(?:em)?(?: az,? hogy|:)? )/u,'');
  if(/^(?:kérlek,? )?mondd el,? mi tetszik (?:most )?(?:bennem|rajtam)$/u.test(requested))return 'word';
  if(/^(?:kérlek,? )?(?:egy mozdulattal mutasd meg|mutasd meg egy mozdulattal),? mi tetszik (?:most )?(?:bennem|rajtam)$/u.test(requested))return 'sign';
}
function prizeDone(kind,reply){
  // A fulfilled stake can end in a playful question. A promise, conditional,
  // quote, unrelated action or question about a possible prize cannot pay it.
  const evidence=reply.trim().replace(/([.!*])\s+(?:és (?:neked|te)|így jó|most te jössz|tetszik)\?$/iu,'$1');
  if(uncertain.test(evidence.replace(/ vagy(?=[.!]*$)/iu,''))||/[?？„”"«»]/u.test(evidence))return false;
  if(kind==='word'){
    const words=spoken(evidence);
    return /(?:tetszik|imádom|szeretem|bejön|megfogott|megfog|izgat|elbűvöl|ellenállhatatlan|vonz)(?!\p{L})/iu.test(words)&&
      /(?:benned|rajtad|szemed|tekinteted|mosolyod|hangod|ahogy|nevetésed|ajkad|vállad|kezed|tested|szád|illatod|mellkasod|karod|stílusod|humorod|bátorságod|pimaszságod|hogy (?:ilyen |ennyire )?[\p{L}-]+ vagy)(?!\p{L})/iu.test(words);
  }
  return [...evidence.matchAll(/\*([^*]+)\*/gu)].some(([,action])=>
    /(?:rád kacsintok|rád mosolygok|közelebb hajolok hozzád|hozzád hajolok|a szemedbe nézek|megcsókollak|végignézek rajtad|(?:megérintem|végigsimítok|megsimítom|rámutatok) (?:a|az) (?:arcod|vállad|kezed|karod|szád|nyakad|mellkasod|ajkad|szemed|állad|hajad|hátad)(?:at|et|ot|on|en|ra|re)?)(?!\p{L})/iu.test(action));
}
const resultOf=move=>/^wager_(pick|reverse)_(?:([ab])_)?([12])_([12])_(win|miss)$/.exec(move?.kind||'');
const palorWon=result=>Boolean(result&&(result[1]==='pick')===(result[5]==='win'));

const rooms={
  shore:{family:'beach',solo:[beach,privateOffer,bye],group:[company,bystanders,leave]},
  reeds:{family:'beach',solo:[privateOffer,company,bye],group:[bystanders,company,leave]},
  hideout:{family:'hideout',solo:[dare,reverse,bye],group:[dare,company,leave]},
  forest_parking:{family:'parking',solo:[woods,cars,bye],group:[cars,woods,leave]},
  sauna_jacuzzi:{family:'sauna',solo:[company,dare,bye],group:[company,dare,leave]},
  sauna_corridor:{family:'sauna',solo:[dare,privateOffer,bye],group:[dare,company,leave]},
  sauna_cabin:{family:'sauna',solo:[privateOffer,parting,bye],group:[company,parting,leave]},
  sauna_lockers:{family:'sauna',solo:[parting,coffee,bye],group:[coffee,company,leave]}
};

const returns=new Map([
  [bye,quiet],[leave,quiet],[privateOffer,pairReturn],[woods,outing],[cars,'Folytassuk ott, ahol az autóknál abbahagytuk?'],
  [company,companyReturn],[bystanders,'Legutóbb elmondtam, hogy tetszik, ha néznek. Nektek most mihez van kedvetek?'],
  [dare,reverse],[reverse,repeat],[parting,'Örülök, hogy megint összefutottunk. Ráérsz?'],
  [coffee,'A múltkor kávézni hívtalak. Mit szólsz hozzá ma?'],[beach,'Megint hoztam törölközőt. Van melletted hely?']
]);
const gameLines=[first,second,myTurn,won,missed];
for(const line of gameLines)returns.set(line,repeat);

export function installVenueEpisodes({db,one,run}){
  db.exec(`CREATE TABLE IF NOT EXISTS play_venue_lines(
    line_id TEXT PRIMARY KEY REFERENCES play_lines(id), site TEXT NOT NULL, family TEXT NOT NULL,
    location_id TEXT NOT NULL, audience_json TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'choice', rewound_at TEXT);
    CREATE INDEX IF NOT EXISTS play_venue_site ON play_venue_lines(site,family);`);

  function context(style,site,location,venue,audience,group=false,profile=null){
    const room=rooms[style];
    if(!room||!site||!audience.length)return null;
    const routes=group?room.group:room.solo;
    const originals=group?(venue.groupOpeners||room.group):[venue.opener,...(venue.otherOpeners||[])];
    const houseGame=['hideout','sauna_corridor'].includes(style);
    const isBeach=room.family==='beach';
    const options=[...new Set([...originals,...routes,...(houseGame?gameLines:[])])];
    const witnesses=JSON.stringify(audience);
    const prior=(conversationId)=>one(`SELECT l.text,v.kind,(c.mode<>'group' AND v.location_id<>c.location_id AND json_extract(c.memo_json,'$.moved_at') IS NOT NULL) walked FROM play_venue_lines v
      JOIN active_play_lines l ON l.id=v.line_id JOIN play_conversations c ON c.id=l.conversation_id
      WHERE v.site=? AND v.family=? AND v.kind NOT IN ('key_offer','joint_yes','joint_no') AND v.rewound_at IS NULL AND c.rewound_at IS NULL
        AND (c.id<>? OR v.location_id<>?)
        AND NOT EXISTS (SELECT 1 FROM json_each(?) a WHERE a.value NOT IN (SELECT value FROM json_each(v.audience_json)))
      ORDER BY ${isBeach?"CASE WHEN v.kind LIKE 'beach_%' THEN 0 ELSE 1 END,":''} l.rowid DESC LIMIT 1`,site,room.family,conversationId||'',location,witnesses);
    const current=cid=>cid&&one(`SELECT l.text,v.kind FROM play_venue_lines v
      JOIN active_play_lines l ON l.id=v.line_id WHERE l.conversation_id=? AND v.site=?
      AND v.family='beach' AND v.kind LIKE 'beach_%' AND v.rewound_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM json_each(?) a WHERE a.value NOT IN (SELECT value FROM json_each(v.audience_json)))
      ORDER BY l.rowid DESC LIMIT 1`,cid,site,witnesses);
    function lastOffer(cid){
      if(!cid||group||room.family!=='sauna')return false;
      return !!one(`SELECT 1 FROM play_venue_lines v WHERE v.kind='key_offer' AND v.rewound_at IS NULL
        AND v.audience_json=? AND v.location_id=? AND v.line_id=(
          SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1)`,witnesses,location,cid);
    }
    function save(id,kind){
      run('INSERT INTO play_venue_lines(line_id,site,family,location_id,audience_json,kind) VALUES(?,?,?,?,?,?)',
        id,site,room.family,location,witnesses,kind);
    }
    // Both choices of the hidden answer and the scored turn live on the
    // existing speech ledger. A retracted / rewound line never counts.
    const pairGame=houseGame&&!group;
    const starts=text=>pairGame&&([originals[0],dare,repeat,rematch].includes(text)||text===showKey&&hasKey()||
      /^(?:jöhet (?:egy |a )?visszavágó|játsszunk (?:egy |még egy )?(?:kör )?mondd vagy mutasd(?:ot|at| játékot)?|mondj két lehetőséget,? én tippelek)$/u.test(clean(text)));
    // A rules clarification is still the same round. Any other unscored
    // player line, a different room or a different audience ends that offer.
    const lastMove=cid=>cid&&one(`SELECT v.kind,l.id,l.text FROM active_play_lines l
      LEFT JOIN play_venue_lines v ON v.line_id=l.id AND v.rewound_at IS NULL AND v.location_id=? AND v.audience_json=?
      WHERE l.conversation_id=? AND l.speaker='palor' AND coalesce(v.kind,'')<>'wager_clarify' ORDER BY l.rowid DESC LIMIT 1`,location,witnesses,cid);
    const guessFor=move=>draw('wager-palor|'+move.id+'|'+witnesses)<.5?1:2;
    const isGuess=text=>text===first?1:text===second?2:
      /^(?:(?:szerintem|én) )?az első(?:t|re)(?: tippelek| választanád| választom| szavazok| lesz)?$/u.test(clean(text))?1:
      /^(?:(?:szerintem|én) )?a második(?:at|ra)(?: tippelek| választanád| választom| szavazok| lesz)?$/u.test(clean(text))?2:0;
    const canReverse=move=>/^wager_(?:stake_)?pick_/.test(move?.kind||'');
    function gameResult(previous,text,secret){
      if(!pairGame)return;
      const hidden=/^wager_secret_(?:([ab])_)?([12])$/.exec(previous?.kind||'');
      if(isGuess(text)&&hidden)return {role:'pick',cue:hidden[1],answer:Number(hidden[2]),guess:isGuess(text)};
      if(text===myTurn&&canReverse(previous)&&[1,2].includes(secret))return {role:'reverse',answer:secret,guess:guessFor(previous)};
    }
    // The pair's habit is stable but occasionally misleading. Save the
    // gesture with the question. Only scored, active guesses teach the UI.
    function question(){
      const direct=scale01(profile,'directness')??.5;
      const key=randomUUID();
      const answer=draw('wager|'+witnesses+'|'+key)<.75-.5*direct?1:2;
      const usual=draw('tell|'+site+'|'+witnesses)<.5?1:2;
      const cue=(answer===usual)===(draw('bluff|'+key)<.82)?'a':'b';
      return {kind:'wager_secret_'+cue+'_'+answer,
        prompt:'MONDD VAGY MUTASD. A látható gesztusod már megjelenik a játékban. '+cues[style][cue]+
          ' Két lehetőséget adj pontosan ebben a sorrendben. Az elsőben elmondod, mi tetszik Palorban. A másodikban szavak nélkül megmutatod. Még ne áruld el, melyiket választanád. Palor tippjére vársz.'};
    }
    function tells(signal){
      if(!signal)return {};
      const {a1,a2,b1,b2}=one(`SELECT
          count(*) FILTER(WHERE v.kind GLOB 'wager_pick_a_1_*') a1,count(*) FILTER(WHERE v.kind GLOB 'wager_pick_a_2_*') a2,
          count(*) FILTER(WHERE v.kind GLOB 'wager_pick_b_1_*') b1,count(*) FILTER(WHERE v.kind GLOB 'wager_pick_b_2_*') b2
        FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id JOIN play_conversations c ON c.id=l.conversation_id
        WHERE v.site=? AND v.family=? AND v.audience_json=? AND v.kind GLOB 'wager_pick_[ab]_*'
          AND v.rewound_at IS NULL AND c.rewound_at IS NULL`,site,room.family,witnesses);
      const signs=cues[style],tell=signs[signal];
      const [said,shown]=signal==='a'?[a1,a2]:[b1,b2];
      const learning=said+shown?'Eddig ennél a jelnél az elsőt '+said+'×, a másodikat '+shown+'× választotta.':
        a1+a2+b1+b2?'Eddig csak a másik jelét láttad. Az elsőt '+(a1+b1)+'×, a másodikat '+(a2+b2)+'× választotta.':'';
      return {tell,...(learning?{learning}:{})};
    }
    const keepsake=()=>one(`SELECT substr(v.kind,14) kind,l.text FROM play_venue_lines v
      JOIN active_play_lines l ON l.id=v.line_id JOIN play_conversations c ON c.id=l.conversation_id
      WHERE v.site=? AND v.family=? AND v.audience_json=? AND v.kind IN ('wager_reward_word','wager_reward_sign')
        AND l.speaker='character' AND v.rewound_at IS NULL AND c.rewound_at IS NULL ORDER BY l.rowid DESC LIMIT 1`,site,room.family,witnesses);
    const tally=()=>one(`SELECT coalesce(sum(v.kind LIKE 'wager_pick_%_win' OR v.kind LIKE 'wager_reverse_%_miss'),0) palor,
        coalesce(sum(v.kind LIKE 'wager_pick_%_miss' OR v.kind LIKE 'wager_reverse_%_win'),0) partner
      FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id JOIN play_conversations c ON c.id=l.conversation_id
      WHERE v.site=? AND v.family=? AND v.audience_json=? AND v.kind LIKE 'wager_%' AND v.rewound_at IS NULL AND c.rewound_at IS NULL`,
      site,room.family,witnesses);
    const hasKey=(partnerId=audience[0])=>!group&&room.family==='sauna'&&!!one(`SELECT 1 FROM play_venue_lines v
      JOIN active_play_lines l ON l.id=v.line_id JOIN play_conversations c ON c.id=l.conversation_id
      WHERE v.kind='key_taken' AND v.audience_json=? AND v.site=? AND v.rewound_at IS NULL AND c.rewound_at IS NULL LIMIT 1`,JSON.stringify([partnerId]),site);
    return {
      isBeach,hasKey,
      // The key stays with Palor. Its priority on the next visit lasts
      // only until this pair actually makes another choice at this sauna.
      // Unlike prior(), count the answers to a joint invitation as well.
      keyReturn(){
        if(style!=='sauna_corridor'||group||audience.length!==1)return false;
        const last=one(`SELECT v.kind FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id
          JOIN play_conversations c ON c.id=l.conversation_id
          WHERE v.site=? AND v.family='sauna' AND v.audience_json=? AND c.character_id=?
            AND c.mode<>'group' AND c.channel='in_person' AND v.rewound_at IS NULL AND c.rewound_at IS NULL
            AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
          ORDER BY l.rowid DESC LIMIT 1`,site,witnesses,audience[0]);
        return last?.kind==='key_taken';
      },
      hasReturn(){return isBeach&&prior(null)?.kind?.startsWith('beach_');},
      walkReturn(cid){return isBeach&&!group&&prior(cid)?.kind==='beach_pair';},
      gameView(cid){
        if(!pairGame)return null;
        const move=lastMove(cid),score=tally();
        if(!move)return score.palor+score.partner?{phase:'rematch',score,rematch:hasKey()?showKey:rematch,keepsake:keepsake()}:null;
        if(move.kind?.startsWith('wager_secret_'))return {phase:'guess',score,...tells(/^wager_secret_([ab])_/.exec(move.kind)?.[1])};
        if(move.kind?.startsWith('wager_stake_')){
          const paid=one(`SELECT substr(v.kind,14) kind,l.text FROM active_play_lines l JOIN play_venue_lines v ON v.line_id=l.id
            WHERE l.conversation_id=? AND l.rowid>(SELECT rowid FROM active_play_lines WHERE id=?) AND v.rewound_at IS NULL
            AND v.kind IN ('wager_reward_word','wager_reward_sign') AND v.audience_json=? AND v.location_id=? LIMIT 1`,cid,move.id,witnesses,location);
          return {phase:'reward',score,rematch,...(paid?{keepsake:paid}:{}),...(canReverse(move)?{myTurn}:{})};
        }
        const result=resultOf(move);
        if(!result)return null;
        return {phase:result[1],answer:Number(result[3]),guess:Number(result[4]),hit:result[5]==='win',score,...tells(result[2]),
          ...(palorWon(result)?{rewards}:{}),
          ...(result[1]==='pick'?{myTurn}:{})};
      },
      gameTurn(cid,text,secret){
        const move=lastMove(cid),result=gameResult(move,text,secret);
        if(pairGame&&move?.kind?.startsWith('wager_secret_')&&
           /^(?:(?:mi|melyik) (?:is )?(?:volt )?(?:az első|a második|a két lehetőség)|(?:megismételnéd|ismételd meg|mondd el még egyszer) a két lehetőséget)$/u.test(clean(text)))
          return {kind:'wager_clarify',prompt:'MONDD VAGY MUTASD. A választásod változatlan. Röviden pontosítsd a két lehetőséget. Az elsőben elmondod, mi tetszik Palorban. A másodikban szavak nélkül megmutatod. Még ne áruld el, melyiket választanád.'};
        const prize=prizeRequest(text);
        const scored=resultOf(move);
        if(pairGame&&prize&&palorWon(scored))return {
          kind:'wager_stake_'+scored[1]+'_'+prize,prize,
          prompt:'MONDD VAGY MUTASD. Palor nyert és most kéri a tétet. Ha vállalod, most '+
            (prize==='word'?'a saját szavaiddal mondd el egy mondatban, mi tetszik benne.':'egyetlen saját, látható gesztust tegyél csillagok közé.')+
            ' Palor helyett ne reagálj.'};
        if(result){
          const hit=result.guess===result.answer;
          const guess=result.guess===1?'az elsőre':'a másodikra',answer=result.answer===1?'az elsőt':'a másodikat';
          const outcome=result.role==='pick'?`Palor ${guess} tippelt, te ${answer} választottad.`:`Te ${guess} tippelsz, Palor ${answer} választotta.`;
          const winner=(result.role==='pick')===hit?'Palor nyert. Várd meg, milyen tétet ajánl.':'Te nyertél. Ajánlhatsz egy új tétet.';
          return {kind:'wager_'+[result.role,result.cue,result.answer,result.guess,hit?'win':'miss'].filter(Boolean).join('_'),
            prompt:`MONDD VAGY MUTASD. ${outcome} ${winner} Röviden reagálj erre. A tét csak felvetés, nem végrehajtott cselekvés.`};
        }
        if(starts(text))return question();
        if(style==='sauna_corridor'&&!group&&text===jointQuestion)return {prompt:'Csak arról dönts, te magad szeretnél-e itt és most hármasban egy játékot. Ha igen, mondd ki egyenesen és a JSON-ba írd: "sauna_round":true. Más nevében ne válaszolj.'};
        return {};
      },
      jointQuestion,stayPair,later,laterAt,
      jointOpening(){
        return (hasKey()?'Ha most hármasban kérnél visszavágót Palortól, kérdezd meg tőle. A kulcs csak kettőtök emléke.':
          'Ha van hozzá kedved, hívd meg Palort egy játékra hármasban.')+
          ' A saját szavaiddal, kérdésként ajánld fel. Csak ekkor írj a JSON-ba "sauna_round":true mezőt. Más nevében ne válaszolj.';
      },
      jointAnswer(id,text,answer,reply){
        if(group||style!=='sauna_corridor')return;
        if(text===stayPair||defer(text)){save(id,'joint_no');return;}
        const words=spoken(reply),invites=!text&&/hárman|hármasban/iu.test(words)&&/játssz|játsz|kör|visszavág/iu.test(words)&&words.includes('?');
        if(text!==jointQuestion&&!invites)return;
        const yes=answer===true&&(invites||/(?:^|[\s,.!])(?:igen|benne vagyok|szívesen|jöhet|játszanék)(?:$|[\s,.!])/iu.test(words))&&!/(?:^|\s)(?:nem|ne|mégsem|talán|majd)(?:$|[\s,.!])/iu.test(words);
        if(invites&&!yes)return;
        save(id,yes?'joint_yes':'joint_no');
      },
      canOfferKey(cid){
        if(group||!['sauna_cabin','sauna_lockers'].includes(style))return false;
        if(one(`SELECT 1 FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id
          JOIN play_conversations c ON c.id=l.conversation_id WHERE v.site=? AND v.audience_json=?
          AND v.rewound_at IS NULL AND c.rewound_at IS NULL AND
          (v.kind='key_taken' OR (v.kind='key_offer' AND c.id=?)) LIMIT 1`,site,witnesses,cid||''))return false;
        const score=tally();
        return score.palor+score.partner>0;
      },
      offerKey(id,reply){if(keyOffered(reply))save(id,'key_offer');},
      takingKey(cid,text){return keyTaken(text)&&lastOffer(cid);},
      recordPrize(id,turn,reply){
        if(pairGame&&turn?.prize&&prizeDone(turn.prize,reply))save(id,'wager_reward_'+turn.prize);
      },
      record(id,text,conversationId,takingKey=false,turn=null){
        if(takingKey){save(id,'key_taken');return;}
        if(turn?.kind){save(id,turn.kind);return;}
        if(starts(text)){save(id,question().kind);return;}
        const branch=isBeach&&beachChoice(text);
        if(branch){save(id,'beach_'+branch[0]);return;}
        if(!options.includes(text)){
          // Remember a freely worded stake immediately after the invitation to set one.
          const previous=one(`SELECT l.text,v.location_id,v.audience_json,v.kind FROM active_play_lines l
            LEFT JOIN play_venue_lines v ON v.line_id=l.id AND v.rewound_at IS NULL
            WHERE l.conversation_id=? AND l.speaker='palor' AND l.id<>? ORDER BY l.rowid DESC LIMIT 1`,conversationId,id);
          const namedStake=/(?:^|\s)(?:tét|tétem|vesztes|nyertes|győztes)(?:$|[\s:,.!])/iu.test(text);
          if(!houseGame||previous?.location_id!==location||(![won,missed,reverse].includes(previous.text)&&!(namedStake&&(canReverse(previous)||previous.kind?.startsWith('wager_reverse_'))))||
              previous.audience_json!==JSON.stringify(audience))return;
        }
        save(id,'choice');
      },
      prompt(id,text='',directOpening=true){
        const last=prior(id);
        if(isBeach){
          const branch=beachChoice(text),now=branch?{kind:'beach_'+branch[0]}:current(id);
          return [directOpening?beachDirection({style,group,last,current:now}):'',last?
            'KORÁBBI HELYSZÍNI TALÁLKOZÁS. A jelenlévők hallották Palortól: '+JSON.stringify(last.text)+
            ' Csak az elhangzás biztos. A saját hangodon reagálj; a sima elköszönés nem törli az előző döntést.':''].filter(Boolean).join('\n');
        }
        const memory=pairGame&&keepsake();
        const detail=memory?' A legutóbbi teljesített tétedben ezt mondtad vagy tetted: '+JSON.stringify(memory.text)+' Csak kettőtök emléke.':'';
        if(hasKey())return 'KÖZÖS EMLÉK: Palor eltette a tőled kapott régi öltözőkulcsot. Ez volt a visszavágótok emléke. Csak négyszemközt említsd.'+detail;
        if(pairGame&&last?.kind?.startsWith('wager_')){
          const score=tally();
          const lead=score.palor>score.partner?'Palor vezet. Kérj játékosan visszavágót.':score.palor<score.partner?'Te vezetsz. Hagyj neki alkalmat visszavágni.':'Döntetlen az állás. Ha szeretnéd, kérj még egy kört.';
          if(score.palor+score.partner)return `MONDD VAGY MUTASD. Palor pontjai ${score.palor}, a tieid ${score.partner}. ${lead} A tét nem teljesült attól, hogy felvetettétek.`+detail;
        }
        return last?'KORÁBBI HELYSZÍNI TALÁLKOZÁS. A jelenlévők hallották Palortól: '+JSON.stringify(last.text)+
          ' Ez Palor akkori mondata. Csak az elhangzás biztos. A saját hangodon reagálj; búcsú után hagyd nála a kezdeményezést.':'';
      },
      choices(c,lastLine){
        if(lastOffer(c.id))return [takeKey,parting,bye];
        if(lastLine){
          const selected=one('SELECT location_id,kind FROM play_venue_lines WHERE line_id=? AND rewound_at IS NULL',lastLine.id);
          if(!selected)return [];
          if(selected.location_id===location){
            if(isBeach){
              const next=beachNext(lastLine.text,group?leave:bye);
              if(next)return next;
              if(beachChoice(lastLine.text))return [];
            }
            if([leave,bye,parting,coffee].includes(lastLine.text))return [];
            const goodbye=group?leave:bye;
            if(houseGame){
              if(selected.kind.startsWith('wager_secret_')||selected.kind==='wager_clarify'&&lastMove(c.id)?.kind?.startsWith('wager_secret_'))return [first,second,goodbye];
              if(canReverse(selected))return [myTurn,reverse,goodbye];
              if(selected.kind.startsWith('wager_stake_reverse_'))return [rematch,privateOffer,goodbye];
              if([originals[0],dare,repeat,rematch].includes(lastLine.text))return [first,second,goodbye];
              if([first,second].includes(lastLine.text))return [myTurn,reverse,goodbye];
              if(selected.kind.startsWith('wager_reverse_'))return [reverse,rematch,goodbye];
              if(lastLine.text===myTurn)return [won,missed,goodbye];
              if([won,missed,reverse].includes(lastLine.text))return [privateOffer,company,goodbye];
            }
            if(originals.includes(lastLine.text)&&!routes.includes(lastLine.text))return isBeach?[privateOffer,BEACH_LINES.challenge,BEACH_LINES.decline]:routes;
            return [];
          }
        }
        const last=prior(c.id);
        if(isBeach&&beachCallback(last?.kind)){
          const callback=beachCallback(last.kind);
          if(last.kind==='beach_company')return [callback,BEACH_LINES.round,group?leave:bye];
          if(last.kind==='beach_pair')return [callback,last.walked?BEACH_LINES.lead:BEACH_LINES.stroll,BEACH_LINES.decline];
          return ['beach_decline','beach_other'].includes(last.kind)?[callback,BEACH_LINES.challenge,group?leave:bye]:
            [callback,BEACH_LINES.other,BEACH_LINES.decline];
        }
        if(last&&[bye,leave].includes(last.text))return [quiet,'Csak köszönni akartam.',group?leave:bye];
        const callback=hasKey()?showKey:last&&(returns.get(last.text)||'Múltkor itt szóba elegyedtünk. Ma mihez volna kedved?');
        const opening=callback?[callback,...routes]:isBeach&&style==='shore'?[BEACH_LINES.challenge,beach,group?leave:bye]:[...originals,...routes];
        return [...new Set(opening)].slice(0,3);
      }
    };
  }
  return {context};
}
