import {hasDirectIntimacy,playIntimacyText} from './intimacy-profile.mjs';
import {isIntimacyStop} from './intimacy-direction.mjs';

// Private dialogue about an absent person is not an instruction to enact it
// with Palor. No other character's profile, memories or plans enter this cue.
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const roommate=/\bszobatars\w*\b/;
const intimacy=/\b(?:izgat|izgul|felizgul|vagyod|kivan(?:od|nad|ja)|vonz|fantaz|szex|szeretkez|(?:meg|be)?dug|(?:meg)?kur|fasz|fark[a]|beled|belenyom|ranyit|csokol|kikezd|lefekud|csuszik|beindit|kivern|vered ki)\w*/;
const indirect=/\b(?:vele|tole|rola|ra gondol|o is|ot is|o lenne|o (?:meg)?dug|barat|gondolj|belenyomna|ranyitna|megdugna|megkur[nh]|dugasd|megdugasd|o csinalna|es ha o|belemennel|benne lennel)\w*/;
const followUp=/^(?:(?:es|de|na|hat)[ ,]+)*(?:miert (?:ne|nem)|megis miert|tenyleg|esetleg vele|vele|biztos vagy benne)\s*[?!.]*$/;
const boundary=/\b(?:ne beszelj|ne hozz|ne emleges|hagyjuk|nem szeretnem|nem akarom|ne folytasd|felejtsd el|ne is gondolj|ne gondolj|nem kivanom)\w*|\b(?:engem nem (?:erdekel|izgat)|nem (?:erdekel|izgat)(?: engem|[,]? hogy))\b/;
const willing=/\b(?:izgatja|vagyik|orulne|vonzodik|szereti|erdekli|szeretne|fantazial|kivanja|beinditja)\b/;
const unwilling=/\b(?:nem akar|nem szeret|nem izgat|nem vonz|nem erdekl|nem vagyik|kizar|tilos|keruli|elutasit)\w*/;
const indirectQuestion=/\b(?:es ha o|ha o is|benne lenne|belemennel|benne lennel|el tud(?:nad|od) kepzelni|szeretned|kiprobalnad|kivancsi lennel|mit szeretnel vele|mit ereznel|mit tennel)\b/;
const spoken=text=>fold(String(text||'').replace(/\*[^*]*\*/gu,' ').replace(/„[^”]*”|"[^"]*"/gu,' '));

export function intimateTopic(profile,{player,history=[],roommateName}){
  if(!hasDirectIntimacy(profile)||!player||isIntimacyStop(player))return '';
  const text=spoken(player);
  if(!text.trim()||boundary.test(text)||/\b(?:az en szobatars|szobatarsam|szobatarsom|lakotarsam)\w*/.test(text))return '';
  const clauses=fold(playIntimacyText(profile)).split(/[.!?;\n]/u).filter(s=>roommate.test(s));
  if(!clauses.some(s=>willing.test(s)&&intimacy.test(s)&&
    !/\b(?:nem|soha|tilos|keruli|utalja|fel tole|szobatarsa erdeklodik)\b/.test(s)))return '';
  if(clauses.some(s=>unwilling.test(s)))return '';
  const tail=history.slice(-6);
  const alias=tail.map(l=>l.speaker==='palor'&&l.text?.match(/(?:^|\s)(\p{Lu}\p{Ll}{2,}),? a szobatársad(?:[,.?! ]|$)/u)?.[1]).findLast(Boolean);
  const names=fold(roommateName||alias).split(/\s+/).filter(w=>/^[a-z]{3,}$/.test(w));
  const named=s=>names.some(w=>new RegExp('\\b'+w+'(?:ra|re|rol|tol|nak|nek|t|ot|et|[a-z]?[av]?[ae]l|hoz|hez|ban|ben)?\\b').test(s));
  const recent=tail.map(l=>spoken(l.text));
  const mentions=s=>roommate.test(s)||named(s);
  const subject=mentions(text);
  const related=recent.slice(-4).some(mentions);
  const justDiscussed=recent.slice(-2).some(mentions)&&recent.slice(-4).some(s=>intimacy.test(s));
  const follow=justDiscussed&&(followUp.test(text.trim())||subject&&/^(?:na |es |hat |de )+(?:a )?[a-z]+[!? .]*$/.test(text.trim())||
    (subject||indirect.test(text))&&indirectQuestion.test(text));
  if(!follow&&(!intimacy.test(text)||!subject&&!(related&&indirect.test(text))))return '';
  const denied=recent.some(s=>/csak barat|soha nem|nem izgultam|nem akarom ot/.test(s));
  const recall=/korabban|valaha|regen|volt mar|soha|izgultal|eddig/.test(text);
  return [
    'A SZOBATÁRSAD A TÉMA. Palor vele kapcsolatos vágyadról beszélget veled. A feltételes helyzetben „ő” a szobatársad. Te Palornak válaszolsz róla.',
    'A friss saját leírásodban van ilyen érdeklődés. Mondd ki a saját szavaiddal, konkrétan mi izgat a gondolatban és mire lennél kíváncsi vele, ha ő is szeretné. A barátság megfér ezzel a kíváncsisággal.',
    recall?'Először a múltra vonatkozó kérdésre felelj. Különítsd el a mostani fantáziát attól, ami ténylegesen megtörtént. Ismeretlen múltat ne állíts tényként.':'',
    denied?'A korábbi tartózkodásodat is vedd komolyan. Ha a most felvetett helyzet más érzést kelt, azt a változást mondd el őszintén, a múlt átírása nélkül.':'',
    'Maradj a beszélgetésnél. Palortól ne kérd ugyanezt, és ne ismételd a kettőtök aktuális testhelyzetét. Ez csak elképzelés. A szobatárs nincs bevonva, a válaszát, érzéseit és részvételét hagyd nyitva. A scene és visual csak a ténylegesen jelen lévőket mutassa.'
  ].filter(Boolean).join(' ');
}
