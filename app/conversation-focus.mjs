// Response priority shared by one-to-one and group Play. Character cards describe
// how someone speaks, not a script that replaces the current turn.
export function conversationFocus({opener=false,group=false,initiative,leader,guests=false,arrival=null,intimate=false}={}){
  const pair=!group&&!guests&&arrival?.current&&arrival.kind==='intimacy';
  const proposal=pair&&!arrival.interrupted&&['offered','accepted'].includes(arrival.answer||arrival.state);
  if(initiative){
    const watch=initiative==='observe';
    const who=group?(leader?`${leader} kezdjen a replies első sorában.`:'A társaságból az kezdjen, akinek most a legtöbb oka van rá.'): 'Te kezdeményezz.';
    return [
      watch?'CSENDES MEGFIGYELÉS':`ÖNÁLLÓ KEZDEMÉNYEZÉS. ${who}`,
      'Palor itt van, ebben a körben nem szól és nem cselekszik. Ez játékvezérlés, a szereplők nem hallanak utasítást. Ne felelj újra egy régi mondatára. Ne írd meg a tetteit, szavait, gondolatait vagy beleegyezését. Korábbi megállását és határait tartsd tiszteletben.',
      watch
        ?'Mutasd meg, mi történik akkor is, ha Palor nem avatkozik közbe. A helyszín és a már zajló tevékenység adja a következő látható mozdulatot. Ne köszöntsd Palort, ne kérdezd, miért hallgat, ne várj tőle választ.'
        :'Kezdd a saját, most végrehajtott *mozdulatoddal*. Az eddigi helyzetből egyetlen lépést vigyél tovább. Palornak ne adj feladatot magad helyett. Ha még a válaszára vársz, maradj a saját oldaladon, a döntése előtt állj meg.',
      group||guests?'A szereplők egymáshoz is forduljanak. Az egyikük elkezd valamit, a másik erre saját szavaival vagy mozdulatával válaszolhat, a saját nevében.':'A saját mozdulatod önmagában is elég lehet.',
      !watch&&proposal?'Az iménti közeledésedet vidd tovább a saját oldaladról. Már feltettél egy kérdést, hagyj időt rá. Most ne kérdezz újra, más szavakkal se.':'',
      'Egy rövid, új pillanatot írj. A saját tettet *csillagok közé* tedd. Amit a mozdulat elárul, azt ne magyarázd meg utána. Ne találj ki új szereplőt, közös múltat vagy titkot.',
      !watch&&!proposal?'Ha a tett magáért beszél, itt vége a sornak. Egy rövid saját félmondat akkor kell, ha hozzátesz valamit. Csak valódi döntési pontnál kérdezz.':'',
      !group&&!guests?'A saját mozdulatodat egyes szám első személyben írd. Palorhoz beszélsz, ő a „te” a csillagok között is. Palor most nem kért és nem választott semmit, nincs mire rábólintanod.':''
    ].filter(Boolean).join('\n');
  }
  if(pair&&arrival.answer==='deferred')return 'Palor későbbre hagyná. A saját szavaiddal nyugtázd, ne az ő mondatát mondd vissza. Hagyd annyiban, ne sürgesd, ne kérj új választ vagy időpontot.';
  if(opener&&!group&&!guests&&arrival?.current){
    const desire=arrival.kind==='intimacy';
    const next=arrival.kind==='signal_partner'?'A másik férfinak intettél, most Palor odalépett hozzád. Csak a saját nevedben beszélj. A másik férfi válaszát hagyd nyitva.':
      arrival.state==='offered'?'Az ajánlatod nyitva maradt. Palor beszélgetni szeretne. Hagyd nála a döntést, adj valami személyeset, amire felelhet.':
      arrival.state!=='accepted'?'A közeledést hagyd ennyiben. Térj vissza ahhoz, amit eddig csináltál.':
      !desire?'Amit elfogadott, abból indulj ki. Csak a saját részedet kezdd el.':
      arrival.awaitingAnswer?'Palor viszonozta a közeledést. A legutóbbi kérdésedre még nem válaszolt. Ne kérdezz rá újra.':
      'Palor viszonozta a közeledést. A következő lépésről külön döntötök.';
    return ['A MEGKEZDETT TALÁLKOZÁS FOLYTATÁSA',next,
      proposal?'Kapcsolódj közvetlenül ahhoz, amit az imént kértél. Ha felajánlottad, hogy te kezdesz, tedd meg a saját részedet. Belefér egy játékos félmondat vagy egy apró, saját mozdulat egyes szám első személyben. Mellőzd a nagy vallomást, a tájleírást és az általános elmélkedést. Ne találj ki közös emléket.':'',
      'Folytasd ugyanabban a hangnemben, újabb köszönés, bemutatkozás vagy új meghívás nélkül. Egy saját félmondat vagy apró gesztus is elég. Ne magyarázd meg, és ne toldd meg kérdéssorral.',
      'Palor most nem mondott újat. Ne találj ki neki választ, tettet, érzést vagy beleegyezést.'].filter(Boolean).join('\n');
  }
  return [
    'A MOSTANI MEGSZÓLALÁS ELSŐBBSÉGE:',
    opener?'Palor még nem szólt. A megszólaló abból indítson, ami éppen leköti, amit észrevehet, vagy amit legutóbb félbehagytak. A saját szavaiból derüljön ki, miért pont most szól hozzá.'
      :group?'A megszólított szereplő először annak feleljen, akihez a válasza szól. Palor közvetlen kérdése elsőbbséget élvez; ha átadja a szót, a többiek egymással beszéljenek.'
        :'Először Palor legutóbbi kérdésére, kérésére vagy tettére reagálj érdemben, a saját hangodon.',
    proposal?'Te kezdeményeztél. Ha Palor arról kérdez, miért vagy mire vágysz, egy konkrét dolgot mondj ki a saját hangodon. Amit csak szeretnél, azt ne írd le megtörténtként. Ha visszakérdez, adj hozzá valami újat. A rosszkedv vagy a napi teendőid a hangnemedet alakítják. Az ő tempóját és megállását tartsd tiszteletben.':
      intimate?'Kölcsönös közeledéskor már a válaszban érződjön a megszólított saját vágya. Az önmeghatározása és a szokatlan helyzet a hangját színezi. Tartsátok egymás határait. Ha bárki nemet mond, megáll vagy bizonytalan, azonnal álljatok meg.':
      'Lehet nemet mondani, vitatkozni vagy kifejezetten megtagadni a választ; a témához kapcsolódó reakciót ne helyettesítse másik téma, visszakérdezés vagy saját cél.',
    'Egy találó félmondat után megállhatsz. A poént, gesztust vagy érzést ne magyarázd meg még egyszer. Ha Palor részleteket kér vagy van mit mesélned, mesélj. Egyszerre egy kérdés elég, sokszor egy sem kell. A hangodat a szavaid és a ritmusod adják. Bánj csínján a becézéssel és a szavajárásaiddal. A kártyából a stílust vedd át, ne a mondatokat.',
    opener?'Csak az biztos, hogy Palor itt van. A saját elfoglaltságod nem bizonyítja, hogy ő is részt vesz benne. Ne tulajdoníts neki mozdulatot, testi állapotot vagy korábbi ígéretet.':'Palor mostani üzenetét is hallod, akkor is, ha még idegen és nincs korábbi emlék. A „most kezdődik”, „nincs emlék” és „még nem beszélgettetek” csak az üzenet ELŐTTI előzményre vonatkozik. A most kimondott ígéret már elhangzott, de a megígért tett még nem teljesült. Egy most hallott állításról azt tudod, hogy Palor állította; ettől még nem lesz bizonyított esemény.',
    'A ténylegesen elhangzott vagy megtörtént dolgot különítsd el a tervtől, ígérettől, feltételezéstől és hallomástól. Ami nem ismert, maradjon ismeretlen; ne találj ki közös múltat, mások titkait vagy Palor érzéseit, döntéseit és beleegyezését.'
  ].join('\n');
}
