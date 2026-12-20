import {livingWorld,entry} from './living-world.mjs';
import {addDays} from '../../app/world-common.mjs';
import {deriveWish} from '../../app/play/intentions.mjs';
export async function arrivalWorld(t,{wish='close',tomorrow=null,adults=false,voice,otherWish=null}={}){
  const w=await livingWorld(t,{playRandom:()=>0.99}),db=w.app.db;
  if(adults){
    for(const person of [w.a,w.palor]){
      const key='ghost:character:'+person.id;
      const record=JSON.parse(db.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value);
      record.values.birth_date={...entry('1989-02-14'),kind:'fact'};
      if(person===w.a)Object.assign(record.values,{directness:entry(9),reward:entry(9)});
      if(person===w.a&&voice)record.values.play_voice=entry(voice);
      db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(JSON.stringify(record),key);
    }
  }
  const cast=w.app.worldEngine.internals.meetable();
  const actor=cast.find(c=>c.id===w.a.id),other=cast.find(c=>c.id===w.b.id);
  let day='2026-11-13';
  for(let i=0;deriveWish({...actor,day,slot:'delutan'})!==wish||
      otherWish&&deriveWish({...other,day,slot:'delutan'})!==otherWish||
      tomorrow&&deriveWish({...actor,day:addDays(day,1),slot:'delutan'})!==tomorrow;i++){
    if(i>3000)throw Error('Missing fixture wish '+wish);
    day=addDays(day,1);
  }
  db.prepare('DELETE FROM world_places WHERE character_id IN (?,?)').run(w.b.id,w.c.id);
  db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  w.setNow(day+'T14:00:00');w.day=day;
  w.wait=()=>w.call('/api/play/wait',{until:'minutes',minutes:15});
  w.place=()=>w.call('/api/play/place/n-cafe');
  await w.call('/api/play/settings',{adult:true,invitation_rate:'normal'});
  return w;
}
