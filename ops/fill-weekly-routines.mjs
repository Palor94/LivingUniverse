import {DatabaseSync,backup} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {mkdtemp,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createLocationTree} from '../app/location-tree.mjs';
import {buildWeeklyRoutine,raiseMappedCoverage} from '../app/play/weekly-routine.mjs';
import {scheduleLocationSuggestions} from '../app/location-hub.mjs';

const apply=process.argv.includes('--apply');
const coverageOnly=process.argv.includes('--coverage-only');
const revisionFlag=process.argv.indexOf('--revise-from');
const revision=revisionFlag>=0?new Map(JSON.parse(readFileSync(process.argv[revisionFlag+1],'utf8')).plan.map(row=>[row.key,row])):null;
const config=JSON.parse(readFileSync(process.env.LU_MCP_CONFIG||path.join(process.env.LOCALAPPDATA,'LivingUniverse','mcp-config.json'),'utf8'));
const dataDir=path.dirname(config.database);
const database=new DatabaseSync(config.database,{readOnly:!apply});
try{
  database.exec('PRAGMA busy_timeout=5000');
  const all=(sql,...args)=>database.prepare(sql).all(...args);
  const one=(sql,...args)=>database.prepare(sql).get(...args);
  const read=key=>one('SELECT value FROM application_settings WHERE key=?',key)?.value??null;
  const tree=await createLocationTree(dataDir).load();
  if(!tree.nodes.length)throw Error('Az elfogadott helyszínfa üres.');
  const cast=all(`SELECT c.id,c.name,c.race,c.biography,c.personality FROM characters c
    LEFT JOIN character_ui u ON u.character_id=c.id
    WHERE u.merged_into IS NULL AND NOT EXISTS(SELECT 1 FROM character_groups g WHERE g.character_id=c.id)
    ORDER BY c.name`);
  const locations=new Set(all('SELECT id FROM locations').map(row=>row.id));
  const changedAt=new Date().toISOString();
  const plan=cast.map(c=>{
    const key='world:schedule:'+c.id,prior=read(key),original=revision?.get(key);
    if(revision&&(!original||prior!==JSON.stringify(original.value)))throw Error('A korábbi napirend időközben megváltozott: '+c.name);
    const previous=JSON.parse((original?original.prior:prior)||'{}');
    const ghost=JSON.parse(read('ghost:character:'+c.id)||'{}').values||{};
    const profile={biography:c.biography,personality:c.personality};
    for(const [k,e] of Object.entries(ghost))if(e&&typeof e==='object'&&e.value)profile[k]=e.value;
    const linked=all('SELECT location_id,role FROM world_places WHERE character_id=? ORDER BY role,location_id',c.id);
    const initial=coverageOnly?previous.hours:buildWeeklyRoutine({...c,profile,linked,current:previous,tree});
    if(!initial||Object.keys(initial).length!==84)throw Error('Hiányos heti napirend: '+c.name);
    const hours=raiseMappedCoverage({...c,profile,linked,tree,hours:initial,allowed_location_ids:previous.allowed_location_ids});
    const blocks=Object.values(hours),mapped=blocks.filter(cell=>cell.location_id).length;
    if(blocks.length!==84||!blocks.every(cell=>cell.activity?.trim()&&(cell.location_id?locations.has(cell.location_id)&&tree.byLocation.get(cell.location_id)?.placed!==false&&tree.byLocation.has(cell.location_id):cell.proposed_place?.trim()))||mapped<42)
      throw Error(`Nem teljes vagy nincs elég kihelyezett blokk: ${c.name} (${mapped}/84)`);
    const changed=JSON.stringify(hours)!==JSON.stringify(previous.hours);
    const reserveKey='world:schedule-reserve:'+c.id;
    return {key,prevKey:'world:schedule-prev:'+c.id,reserveKey,priorReserve:read(reserveKey),prior,priorUndo:read('world:schedule-prev:'+c.id),name:c.name,mapped,changed,
      value:{...previous,entries:previous.entries||[],hours,updated_at:changedAt,actor:'owner-requested-weekly-fill',
        ...(/^palor$/i.test(c.name)?{advisory:true}:{play_roster:true})}};
  });
  if(apply){
    const dir=await mkdtemp(path.join(dataDir,'weekly-routine-backup-'));
    const copyPath=path.join(dir,'universe.sqlite');
    await backup(database,copyPath);
    const copy=new DatabaseSync(copyPath,{readOnly:true});
    try{if(copy.prepare('PRAGMA quick_check').get()?.quick_check!=='ok')throw Error('A mentés ellenőrzése sikertelen.');}finally{copy.close();}
    await writeFile(path.join(dir,'journal.json'),JSON.stringify({changedAt,plan},null,2),{flag:'wx'});
    database.exec('BEGIN IMMEDIATE');
    try{
      const write=database.prepare('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
      for(const item of plan){
        if(read(item.key)!==item.prior||read(item.prevKey)!==item.priorUndo||read(item.reserveKey)!==item.priorReserve)throw Error('A napirend időközben megváltozott: '+item.name);
        if(coverageOnly){
          if(!item.priorReserve&&item.prior)write.run(item.reserveKey,item.prior);
          if(!item.changed)continue;
        }
        if(item.prior&&!revision)write.run(item.prevKey,item.prior);
        write.run(item.key,JSON.stringify(item.value));
      }
      for(const item of plan)if(Object.keys(JSON.parse(read(item.key)).hours).length!==84)throw Error('A visszaolvasás hibás: '+item.name);
      database.exec('COMMIT');
      console.log(JSON.stringify({backup:copyPath,suggestions:scheduleLocationSuggestions(all).slice(0,8).map(({name,count,blocks})=>({name,count,blocks}))}));
    }catch(error){database.exec('ROLLBACK');throw error;}
  }
  console.log(JSON.stringify({applied:apply,characters:plan.length,blocks:plan.length*84,
    mapped:plan.reduce((sum,row)=>sum+row.mapped,0),minimum:Math.min(...plan.map(row=>row.mapped)),
    changed:plan.filter(row=>row.changed).length,low:plan.filter(row=>row.mapped===42).map(({name,mapped})=>({name,mapped}))}));
}finally{database.close();}
