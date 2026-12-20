import {approvedReferenceUrl} from './character-reference-crops.js';

const fields={height:'Magasság',weight:'Testsúly',shoulder:'Vállszélesség',chest:'Mellbőség',waist:'Derék',hip:'Csípő',arm:'Felkar',thigh:'Comb',eyes:'Szemszín',hair:'Hajszín',build:'Testalkat'};
const words={brown:'barna','dark brown':'sötétbarna','light brown':'világosbarna',blue:'kék',green:'zöld',grey:'szürke',black:'fekete',hazel:'mogyoróbarna',red:'vörös',blond:'szőke',white:'fehér',thin:'sovány',slim:'karcsú',athletic:'sportos',muscular:'izmos',stocky:'zömök','prominent belly':'pocakos',heavyset:'testes'};
const sources={creator:'Alkotói adat',canon:'Kánon',profile:'Karakterlap',legacy:'Korábbi leírás'};
const roles={face:'Arc',body:'Testalkat',general:'Megjelenés',detail:'Részlet'};
const issues={eyes:'szem',face:'arc',age:'életkor',belly:'has',build:'testalkat'};
Object.assign(fields,{face:'Arcforma',jaw:'Állkapocs',nose:'Orr',brows:'Szemöldök',eyeShape:'Szemforma',
  hairLength:'Hajhossz',hairTexture:'Hajtípus',hairline:'Hajvonal',beard:'Szakáll',moustache:'Bajusz',
  abdomen:'Has',chestHair:'Mellkasszőrzet',bodyHair:'Testszőrzet',armHair:'Karszőrzet',legHair:'Lábszőrzet',
  tattoo:'Tetoválás',scar:'Heg',mole:'Anyajegy'});
Object.assign(words,{wide:'széles',narrow:'keskeny',short:'rövid',long:'hosszú',medium:'közepes',sparse:'ritka',dense:'sűrű',hairy:'szőrös',
  wavy:'hullámos',curly:'göndör',straight:'egyenes',round:'kerek',oval:'ovális',angular:'szögletes',oblong:'hosszúkás',full:'telt',
  square:'szögletes',thick:'vastag',strong:'erős',defined:'határozott',aquiline:'sasorr',upturned:'pisze',arched:'ívelt',almond:'mandulavágású',
  'deep-set':'mélyen ülő',high:'magas',low:'alacsony',receding:'hátrahúzódó',thinning:'ritkuló',trimmed:'nyírt',projecting:'előreugró',
  rounded:'domború',flat:'lapos',large:'nagy',soft:'puha',bald:'kopasz',stubble:'borostás','clean-shaven':'simára borotvált'});
const parts={forearm:'alkar','upper arm':'felkar',shoulder:'váll',face:'arc',cheek:'orca',eyebrow:'szemöldök',chest:'mellkas',neck:'nyak',back:'hát',hand:'kéz'};
function translated(key,value){
  if(['tattoo','mole','scar'].includes(key)){
    const side=value.startsWith('left ')?'bal ':value.startsWith('right ')?'jobb ':'';
    return side+parts[value.replace(/^(left|right) /,'')];
  }
  if(key==='beard'&&value==='full')return 'teljes';
  return value==='thin'&&key!=='build'?'vékony':words[value]||value;
}

export function factsHtml(profile,esc){
  if(!profile)return '<p>Ehhez a rendeléshez nincs külön mentett adatforrás.</p>';
  const rows=Object.entries(profile.facts).map(([key,{value,source}])=>{
    const text=typeof value==='number'?value.toLocaleString('hu-HU')+(key==='weight'?' kg':' cm'):translated(key,value);
    return '<li>'+esc(fields[key])+' · '+esc(text)+' <small>('+esc(sources[source])+')</small>'+
      (profile.conflicts.includes(key)?' <strong>Eltérő adat is van, ez élvez elsőbbséget.</strong>':'')+'</li>';
  });
  const missing=['eyes','hair','height','build'].filter(k=>!profile.facts[k]).map(k=>fields[k].toLowerCase());
  return (rows.length?'<ul>'+rows.join('')+'</ul>':'')+(missing.length?'<p class="muted">Külön nem azonosítható · '+missing.join(', ')+'</p>':'');
}
export function resultsHtml(group){
  if(!group)return '';
  return '<p>'+group.outputs+' értékelt változat · Egyező arc '+group.face+', egyező testalkat '+group.body+
    ', mindkettő '+group.both+'.<br>Eltérő arc '+group.face_errors+', eltérő testalkat '+group.body_errors+'.'+
    (group.issues.length?' Megjelölt részletek · '+group.issues.map(key=>issues[key]).filter(Boolean).join(', ')+'.':'')+'</p>';
}
function faceGuidanceHtml(g){
  if(!g)return '';
  const {state,sprite,body,available,checked}=g;
  const labels={
    supported:sprite==='matched'?'Az alapfigura arca is hasonló.':'Az arcvonások másik képen is hasonlóak.',
    single:'Csak egy portréra lehet támaszkodni.',
    uncertain:'Az arc nehezen megítélhető.',
    ambiguous:'Nem egyértelmű, melyik arc tartozik hozzá.',
    missing:'Nincs külön arcreferencia.',
    unmeasured:'Nincs helyi értékelés az arcról.'
  };
  if(!Object.hasOwn(labels,state))return '';
  const count=!['missing','unmeasured'].includes(state)&&Number.isInteger(available)&&available>0&&
    Number.isInteger(checked)&&checked>=0&&checked<=available;
  const omitted=sprite==='omitted'?(body==='omitted'?'Az alapfigura és a testreferencia':'Az alapfigura'):
    body==='omitted'?'A testreferencia':'';
  const consistency=state!=='missing'?'':sprite==='consistent'?'A figura arca más arckifejezéseknél is hasonló.':
    sprite==='varies'?'A figura arca eltér a többi arckifejezésnél látottól.':'';
  const changes=[g.changed===true?'A program másik portrét választott.':'',
    g.omitted_face===true?'A több arcot mutató portré kimarad.':'',
    g.figure_change===true?'Ugyanahhoz az öltözethez és arckifejezéshez másik figurát választott.':'',
    consistency,omitted?omitted+' kimarad.':''].filter(Boolean);
  return '<div class="picture-face-guidance"><b>'+labels[state]+'</b>'+
    (count?'<span>Összevethető portrék · '+checked+'/'+available+'</span>':'')+
    (changes.length?'<span>'+changes.join(' ')+'</span>':'')+'</div>';
}
export function evidenceHtml(people,esc,{preview=false}={}){
  if(!people?.length)return '';
  const items=people.map((p,i)=>{
    const pictures=refs=>(refs||[]).map(r=>'<figure class="picture-order-input"><img class="picture-order-reference" loading="lazy" src="'+
      esc(approvedReferenceUrl(p.character_id,r,p.revision_id))+'" alt="'+esc(roles[r.role])+'"><figcaption>'+esc(roles[r.role])+(r.crop?' · kivágás':'')+'</figcaption></figure>').join('');
    const sprites=(p.sprite_inputs||[]).map(s=>'<img alt="Alakreferencia" class="picture-order-reference" loading="lazy" src="/api/sprites/'+encodeURIComponent(s.sprite_id)+'?sha256='+encodeURIComponent(s.sha256)+'">').join('');
    const alt=p.alternative,guidance=preview?faceGuidanceHtml(p.face_guidance):'';
    return '<section><h4>'+esc(p.name)+'</h4>'+guidance+factsHtml(p.visual_profile,esc)+pictures(p.references)+sprites+
      (p.identity_only?'<p class="muted">A ruhás alapfigura csak a szereplő azonosítását segíti. Az öltözet és a testtartás a jelenetet követi.</p>':'')+
      (!p.references?.some(r=>r.role==='body')&&!(guidance&&p.face_guidance.body==='omitted')?'<p class="muted">Nincs külön testreferencia ebben az összeállításban.</p>':'')+
      resultsHtml(p.track)+(alt?'<div class="note"><b>Korábban együtt bevált arc és testalkat</b>'+resultsHtml(alt)+pictures(alt.references)+
        '<label><input type="checkbox" data-alternative="'+i+'"> Ezt használom a fenti helyett ennél a képnél</label></div>':'')+'</section>';
  });
  return '<details><summary>'+(preview?'Külső jegyek és referenciák a Sogni-képhez':'Miből készült a képleírás?')+'</summary>'+
    '<small>Az alkotói mezőkből csak felismert külső jegyek és méretek használhatók. A kiválasztás nem módosítja a kánont.</small>'+items.join('')+'</details>';
}
