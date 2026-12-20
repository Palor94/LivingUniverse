// A field describes a possible reaction, never an event or a relationship.
// Keep IDs identical to the shared template, including on fresh installations.
export const depthFields=[
  ['desire_spark','Vágy és kíváncsiság','Milyen apró gesztus vagy helyzet kelti fel az érdeklődését? A saját ízléséből indulj ki.'],
  ['moral_identity','Erkölcsi önkép','Miben szeretne tisztességes maradni a saját szemében? Fogalmazz a gondolkodásához illően.'],
  ['loyalty_duty','Kötelességtudat és lojalitás','Mit vagy kit érez kötelességének előnyben részesíteni, ha kevés az ideje? Csak ismert kötelezettségre építs.'],
  ['exposure_fear','Félelem a lebukástól','Mit vehetne észre valaki, és mi forogna kockán? Ha nyílt, azt is tükrözd.'],
  ['self_justification','Bűntudat és önigazolás','Hogyan értelmezi utólag saját döntését? Egy jellegzetes gondolat vagy apró jóvátétel elég.'],
  ['risk_taking','Gátlások és kockázatvállalás','Mely helyzetben merne többet vállalni, hol maradna óvatos? Mutasd meg egy konkrét döntéssel.'],
  ['palor_attachment','A Palorhoz kötődés jelei','Milyen személyes gesztusból látszana, ha közelebb kerülne Palorhoz? Ne feltételezz megtörtént találkozást vagy kölcsönösséget.'],
  ['values_shift','Az értékrend lehetséges változása','Hogyan változhatna egy későbbi döntése az ismétlődő tapasztalatok hatására? Lehetőséget írj, a tényleges múltat a játék őrzi.']
].map(([id,label,guidance])=>({id,label,guidance,type:'text',group:'Vágy, kötelesség és változás'}));

// Only a character playing himself receives these cues. Don't copy this material
// to the speaker's description of another character or to the public roster.
export function depthCue(profile,{text='',intimate=false,familiar=false,group=false,turn=0,focus=null}={}){
  const value=k=>String(profile?.values?.[k]?.value??'').trim();
  let options;
  if(/elkés|ígér|dolgoz|munk|vizsg|tanul|idő|haza|menn(ed|em)|indul|várnak/iu.test(text))
    options=['loyalty_duty','moral_identity'];
  else if(/lebuk|titok|titk|észre|meglát|hallja|csend|kiderül|belép|ránk nyit/iu.test(text))
    options=['exposure_fear','risk_taking'];
  else if(/bánod|megbán|bűn|lelkiismeret|szégy|helyes|hibá|család|hűség/iu.test(text))
    options=['moral_identity','self_justification'];
  else if(familiar&&/változ|régen|azóta|megint|legutóbb|szokás/iu.test(text))
    options=['palor_attachment'];
  else if(familiar&&/hiány|fontos|szeret|ragaszk|kettesben/iu.test(text))
    options=['palor_attachment'];
  else if(['desire_spark','palor_attachment','risk_taking','loyalty_duty','exposure_fear','self_justification'].includes(focus))
    options=[focus];
  else if(turn>0&&turn%4!==0)return [];
  else options=group?['risk_taking','moral_identity']:intimate?['desire_spark','risk_taking']:
    familiar?['palor_attachment','loyalty_duty','desire_spark']:['desire_spark','moral_identity','risk_taking'];
  const ids=options.filter(key=>value(key));
  if(!ids.length)return [];
  const key=ids[Math.floor(turn/4)%ids.length],heading=profile.template?.fields?.find(f=>f.id===key)?.label||
    depthFields.find(f=>f.id===key).label;
  return ['BELSŐ INDÍTÉK (csak a sajátod, lehetőség, nem megtörtént esemény). '+heading+' — '+value(key).slice(0,240)+
    ' Ha ideillik, a döntésedben vagy egy mozdulatban érződjön. Ne idézd, ne magyarázd, ne találj ki közös múltat.'];
}
