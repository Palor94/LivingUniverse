// Every possible reading carries its own evidence. An LLM may rank them, but
// cannot supply new names, change a location into a person, or invent a motive.
export function observationPatterns(events){
  const groups=new Map(),patterns=[];
  function add(key,index,subject){
    if(!groups.has(key))groups.set(key,{subject,indices:[]});
    groups.get(key).indices.push(index);
  }
  events.forEach((e,i)=>{
    if(e.kind==='utazás'){
      if(e.to_id)add('út:'+e.to_id,i,e.to);
      if(e.with_id)add('útitárs:'+e.with_id,i,e.with_name||'az útitársa');
    }
    if(e.kind==='tevékenység')add('program:'+e.action,i,e.action);
    if(e.partner_id&&e.kind==='megszólalás')add('beszéd:'+e.partner_id,i,e.partner);
    if(e.offered?.includes(e.words)&&e.words)add('mondat:'+e.words,i,e.words);
  });
  function pattern(indices,readings,question){
    patterns.push({evidence:indices.map(i=>i+1),readings,question});
  }
  for(const [key,{subject,indices}] of groups){
    if(indices.length<2)continue;
    const last=indices.at(-1),first=indices[0],pair=[first,last];
    if(key.startsWith('út:'))pattern(pair,[
      'Palor többször ide érkezett: '+subject+'. Maga a helyszín is vonzerő lehet.',
      'A visszatéréseket az ott elérhető társaság vagy program is magyarázhatja.'
    ],'Ugyanoda térne vissza más társasággal is, ha egy másik helyen ugyanaz a program várná?');
    if(key.startsWith('útitárs:'))pattern(pair,[
      'Palor több utat is ugyanazzal az útitárssal tett meg ('+subject+'). Érdemes kipróbálni, más helyre is vele indulna-e.',
      'Az útitárs ismétlődése a közös útvonalból vagy az elérhető társaságból is következhet.'
    ],'Ha ugyanez a férfi új helyre hívja, míg az ismerős helyre mással mehetne, melyik utat választja?');
    if(key.startsWith('program:'))pattern(pair,[
      'Palor többször választotta ezt a programot: „'+subject+'”. Lehet benne valami, amiért újrakezdi.',
      'Lehetséges, hogy ezekben az időpontokban ez a program volt kézenfekvő.'
    ],'Mit választana Palor, ha ugyanott és ugyanakkor egy másik, hasonló időtartamú program is megjelenne?');
    if(key.startsWith('beszéd:')&&events[first].scene_id!==events[last].scene_id)pattern(pair,[
      'Palor külön alkalmak során is beszélt ugyanezzel a férfival ('+subject+'). Lehet, hogy hozzá akart visszatérni.',
      'A férfi rendszeres jelenléte önmagában is megmagyarázhatja az ismétlődést.'
    ],'Kit keres meg Palor, ha a következő látogatáskor két férfi egyformán könnyen megszólítható?');
    if(key.startsWith('mondat:'))pattern(pair,[
      'Palor szavai többször egyeztek ezzel a felajánlott mondattal: „'+subject+'”. Lehet, hogy a benne lévő lehetőség érdekli.',
      'A felajánlás megfogalmazása vagy a listában elfoglalt helye is befolyásolhatta a döntést.'
    ],'Ha más szavakkal és más sorrendben jelenik meg ugyanez a lehetőség, Palor újra választja?');
  }
  for(let i=events.length-1;i>=0;i--){
    const e=events[i];
    const later=e.move_accepted&&e.scene_id?events.slice(i+1).findIndex(next=>next.kind==='utazás'&&
      next.source_scene===e.scene_id&&next.with_id===e.partner_id&&next.from_id===e.from_node_id):-1;
    if(later>=0)pattern([i,i+1+later],[
      'A közös út javaslatát később tényleges közös indulás követte. Lehet, hogy a folytatásban az útitárs számított.',
      'Magának az úti célnak is lehetett vonzereje.'
    ],'Ugyanazzal a férfival másfelé, vagy ugyanoda egy másik férfival indulna el Palor?');
    if(e.player_note)pattern([i],[
      'Ehhez a beszélgetéshez játékosi jegyzet is tartozik. A megjelölt pillanatból érdemes új próbát kiindítani.',
      'Egy alkalom értékelése még függhet ettől a konkrét társaságtól vagy helyzettől.'
    ],'Ugyanaz a pillanat egy más természetű férfival is hasonló reakciót váltana ki?');
    if(e.kind==='történetválasztás'&&e.offered?.length>1)pattern([i],[
      'Palor a történetben ezt az ágat választotta: „'+e.action+'”. Érdemes kipróbálni más helyzetben is.',
      'A választás az adott jelenet többi felajánlott ágától is függhetett.'
    ],'Ha ugyanez a lehetőség más válaszok mellé kerül, a játékos ismét ezt választja?');
    if(e.kind==='meghívás')pattern([i],[
      e.action+' Lehet, hogy a meghívó személye számított.',
      'A felajánlott időpont vagy helyszín is indokolhatta a döntést.'
    ],'Ugyanattól a férfitól egy másik időpontra szóló meghívásra hogyan válaszolna Palor?');
    if(e.activity&&e.accepted)pattern([i],[
      'Palor közös programot ajánlott, a partnere elfogadta: „'+e.activity+'”. Lehet, hogy az együtt töltött idő adta a helyzet vonzerejét.',
      'Maga a program is lehetett elég érdekes ahhoz, hogy Palor ezt ajánlja.'
    ],'Ha ugyanaz a férfi két egészen különböző programhoz is csatlakozna, mit ajánlana neki Palor?');
    if(e.words&&/te (?:mit|mire|melyik|mondj)|neked mihez|mihez (?:lenne|volna) kedved/iu.test(e.words))pattern([i],[
      'Palor a partnere kívánságára kérdezett rá vagy átadta neki a kezdeményezést. Érdemes megvizsgálni, szeretne-e tőle önálló ajánlatot kapni.',
      'A kérdés célja egyszerű egyeztetés is lehetett.'
    ],'Melyik folytatást választaná: a férfi maga javasol valamit, vagy visszakérdez Palor elképzelésére?');
    if(e.words&&/kettesben|félrevonul|félrehúzód|négyszemközt/iu.test(e.words))pattern([i],[
      'Palor szóba hozta a kettesben maradást. Elképzelhető, hogy éppen ennek a társas helyzetnek a kereteit akarta tisztázni.',
      'A mondat szólhatott erről az egy partnerről vagy pillanatról is.'
    ],'Mi érdekli jobban Palort ugyanazzal a férfival: egy négyszemközti folytatás vagy egy közösen választott társas helyzet?');
    if(patterns.length>=12)break;
  }
  if(!patterns.length){
    const i=events.findLastIndex(e=>e.kind==='tevékenység');
    if(i>=0){const e=events[i];pattern([i],[
      'Palor időt szánt erre: „'+e.action+'” ('+e.minutes+' perc). Érdemes kipróbálni, keresné-e másik helyszínen is.',
      'Lehet, hogy ekkor éppen a helyszín vagy a rendelkezésre álló idő tette vonzóvá a programot.'
    ],'Ugyanezt a programot választja másik helyen, vagy itt marad, ha más elfoglaltságot is kap?');}
  }
  if(!patterns.length&&events.length){
    const last=events.at(-1);
    pattern([events.length-1],[
      'Ebből a mintából még nem különíthető el visszatérő döntési szokás.',
      'Az utolsó esemény egyszeri helyzeti választás is lehetett.'
    ],last.offered?.length?'Ha megváltozik a felajánlott lehetőségek sorrendje, ugyanazt választja Palor?':'Mit tesz Palor, amikor legközelebb hasonló helyzetbe kerül?');
  }
  return patterns;
}
