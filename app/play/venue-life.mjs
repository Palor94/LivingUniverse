import {visitVenue} from './intent-visits.mjs';
import {draw} from '../wants.mjs';

// Use the room's own binding. A flat above a pub isn't the pub.
export function venueKind(node,style,kind){
  if(style?.startsWith('sauna_'))return 'sauna';
  if(style?.startsWith('truck_'))return 'truck';
  if(['shore','reeds','hideout'].includes(style))return 'shore';
  if(style==='forest_parking')return 'outdoors';
  if(kind==='home')return 'home';
  const label=node.short_name||node.name||'',place=visitVenue(label,style);
  if(place==='pub')return 'pub';
  if(!style&&/(?:^|\s)(?:edzőterem|konditerem|fitness)$/iu.test(label))return 'gym';
  return kind==='nature'||place==='park'?'outdoors':null;
}

const wagers={
  shore:[
    'Fogadjunk, hogy hamarabb észreveszek valamit a vízen, mint te. Aki veszít, elárulja, mi tetszett meg neki a másikban. Játszol?',
    'Válassz ki valamit a parton. Három kérdésből kitalálom. Ha melléfogok, te kérdezhetsz tőlem valami személyeset. Állod?'],
  sauna:[
    'Tartsuk a szemkontaktust egy kicsit ebben a melegben. Aki előbb elneveti magát, a pihenőben elmond egy titkot. Benne vagy?',
    'A következő pihenőre van egy játékom. Mindketten mondunk két igazat és egy füllentést. Aki kiszúrja, kérhet egy őszinte bókot. Mit szólsz?'],
  gym:[
    'Mutatok egy mozdulatot súly nélkül. Ha elsőre kitalálod, mit edzek vele, én mondom el, mit néztem meg rajtad. Mehet?',
    'A következő szünetben mutatok két gyakorlatot. Ha kitalálod, melyiket szeretem jobban, te kérdezhetsz először. Áll az alku?'],
  pub:[
    'Tippelj, mit rendelnék a pultnál. Ha eltalálod, elárulom, mivel tudnál zavarba hozni. Megpróbálod?',
    'Játszunk egy kört? Leírom három szóval, milyen lenne veled egy jó este. Ha kitalálod, hová vinnélek, te választod a következő kérdést.'],
  truck:[
    'Gondolok egy úti célra. Három kérdésed van. Ha eltalálod, elmesélem, miért pont veled mennék oda. Mehet?',
    'Találj ki egy útvonalat, én próbálom kitalálni, hol állnál meg. Ha nem sikerül, te kérdezhetsz valami személyeset. Játszol?'],
  outdoors:[
    'Figyeljük egy kicsit a hangokat. Ha kitalálod, mit hallottam meg először, te választod a következő témát. Benne vagy?',
    'Kinézek egy pontot a tájban. Három kérdésből találd ki, hová sétálnék veled. Ha eltalálod, elmondom, miért. Játszunk?'],
  home:[
    'Körülnézel nálam? Ha eltalálod, hol szeretek a legjobban üldögélni, elmesélem, miért. Mehet?',
    'Válassz ki valamit a szobában. Ha három kérdésből sem találom ki, elárulom, mivel lehet levenni a lábamról. Játszol?'],
};

// The terms are frozen in the invitation. No score, win or touch is inferred.
export function venueChallenge(venue,seed,previous){
  if(!Object.hasOwn(wagers,venue))return null;
  const options=wagers[venue].map(text=>'„'+text+'”').filter(text=>text!==previous);
  return options[Math.floor(draw(seed+'|venue-game')*options.length)];
}
