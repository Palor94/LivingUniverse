import {bodyLines} from './body-tracker.mjs';
import {motionPicture} from './scene-motion.mjs';

const straddle='A felül ülő két térde a társa csípőjének két oldalán van. Oldalnézetben a távolabbi láb részben takarásba kerülhet.';
const placement={
  riding:straddle,reverse_riding:straddle,seated_lap:straddle,
  standing_close:'Az ölelésben a karok két oldalról fogják körül a társ testét.',
  seated_close:'A két férfi térdei egymás mellett férnek el, az alkarjuk közöttük találkozik.',
  side_rest:'A két test egymás mellett, külön helyen fekszik.',
  missionary:'A fekvő férfi térdei a térdelő két oldalán vannak.',
  doggy:'A hátul térdelő karjai két oldalról érik el a társa csípőjét.',
  standing_behind:'A hátul álló karjai a társa két oldalán nyúlnak előre.',
  spooning:'A hátul fekvő felső karja a társa dereka fölött nyúlik át.',
  prone:'A felső férfi az alkarjával a társa két oldalán támaszkodik.',
  oral_standing:'A térdelő két karja az álló férfi két oldalához nyúlik.',
  oral_seated:'A térdelő felsőteste az ülő férfi térdei közé hajol.',
  oral_lying:'A föléhajoló két keze a fekvő férfi két oldalán támaszkodik.',
  sixty_nine:'A két férfi ellentétes irányban fekszik, a felső a társa két oldalán támaszkodik.'
};
const worn={worn:'viseli',open:'nyitva',displaced:'elmozdítva',damaged:'sérült',removed:'levéve'};
export const visualRule='A JSON visual mezőjébe írj egy tömör magyar képleírást a kör UTOLSÓ látható pillanatáról, nevekkel, jelen időben. Arc, tekintet, gesztus, elhelyezkedés, tárgyak. Csak ismert, látható tényeket írj, tervet, emléket, párbeszédet ne. Ha nincs ilyen, üres szöveget adj.';
export function currentPicture({place,cast,clothing,memo={}}){
  const ids=new Set(cast.map(c=>c.id)),b=memo.body;
  const visible=b&&{...b,people:b.people?.filter(p=>ids.has(p.id)),acts:b.acts?.filter(a=>ids.has(a.by)&&ids.has(a.to))};
  const correction=b?.owner?.text;
  // Some visible interactions (for example hugs) have no pose-template act.
  // Project them at capture time. Requests, phases and quotes are never visual evidence.
  const names=new Map(cast.map(c=>[c.id,c.name]));
  const gestures=correction?[]:(memo.scene_state?.actions||[])
    .filter(a=>a.act==='ölel'&&ids.has(a.by)&&ids.has(a.to))
    .map(a=>names.get(a.by)+' → '+names.get(a.to)+': ölel');
  const clothes=(clothing?.people||[]).filter(p=>ids.has(p.id)).map(p=>{
    if(p.sleeping)return p.name+' a derekáig érő takaró alatt alszik.';
    const parts=p.items.map(i=>[i.name,worn[i.state],i.where].filter(Boolean).join(' '));
    if(p.undressing)parts.unshift('éppen vetkőzik');
    const c=p.coverage||{};
    if(c.whole_body==='bare')parts.push('meztelen');
    else for(const [k,n] of [['upper_body','felsőteste'],['lower_body','alsóteste']]){
      if(['bare','covered'].includes(c[k]))parts.push(n+(c[k]==='bare'?' fedetlen':' fedett'));
    }
    return parts.length?p.name+' ruházata — '+parts.join(', '):'';
  });
  return [place,cast.map(c=>c.name).join(', '),correction||memo.visual||memo.scene_label,
    ...(correction?[]:bodyLines(visible)),!correction&&ids.size===2&&visible?.people?.length===2&&!visible.people.some(p=>p.legs||p.hands)&&Object.hasOwn(placement,visible.template)&&placement[visible.template],!correction&&visible?.people?.length===2&&Number.isFinite(visible.phase)&&
      (visible.phase===0?'A kiválasztott mozdulat kiinduló helyzete.':visible.phase<.29?'A két test távolodik a mozdulat során.':visible.phase<.79?'A két test közeledik a mozdulat során.':'A testek visszatérnek a kiinduló helyzet felé.'),
    ...gestures,!correction&&memo.scene_state&&motionPicture(memo.scene_state,cast),...clothes].filter(Boolean).join('\n');
}
