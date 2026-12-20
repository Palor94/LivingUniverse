import path from 'node:path';
import {BACKDROP_OK_SQL} from './play/backdrops.mjs';
export function backdropTime(filename){const name=String(filename).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();return /ejjel|ejszaka|night/.test(name)?'ejjel':/este|evening/.test(name)?'este':/nappal|daylight|daytime/.test(name)?'nappal':'unknown';}
export function scheduleLocationSuggestions(all){
  const grouped=new Map();
  const rows=all(`SELECT c.id,c.name,s.key,s.value FROM application_settings s
    JOIN characters c ON s.key IN ('world:schedule:'||c.id,'world:schedule-reserve:'||c.id)
    LEFT JOIN character_ui u ON u.character_id=c.id
    WHERE (s.key LIKE 'world:schedule:%' OR s.key LIKE 'world:schedule-reserve:%') AND u.merged_into IS NULL`);
  for(const row of rows){
    let hours;try{hours=JSON.parse(row.value)?.hours;}catch{continue;}
    for(const [slot,cell] of Object.entries(hours||{})){
      if(!cell||cell.location_id||typeof cell.proposed_place!=='string'||!cell.proposed_place.trim()||cell.suggest===false)continue;
      const name=cell.proposed_place.trim(),key=name.normalize('NFC').toLocaleLowerCase('hu');
      if(!grouped.has(key))grouped.set(key,{name,characters:new Map(),blocks:new Set(),active:false});
      const item=grouped.get(key);
      item.characters.set(row.id,row.name);
      item.blocks.add(row.id+'|'+slot);
      if(row.key.startsWith('world:schedule:'))item.active=true;
    }
  }
  return [...grouped.values()].map(({name,characters,blocks,active})=>({name,blocks:blocks.size,reserve_only:!active,count:characters.size,names:[...characters.values()].sort((a,b)=>a.localeCompare(b,'hu'))}))
    .sort((a,b)=>b.count-a.count||b.blocks-a.blocks||a.name.localeCompare(b.name,'hu'));
}
export function installLocationHub({all,editor,locationTree}){
  return {async snapshot(){
    const tree=await locationTree.load(),people=all('SELECT w.location_id,w.role,c.id,c.name FROM world_places w JOIN characters c ON c.id=w.character_id'),images=all(`SELECT DISTINCT l.id location_id,m.id media_id,m.relative_path FROM locations l JOIN active_media m ON m.kind='image' JOIN media_roles r ON r.media_id=m.id AND r.role='location' WHERE (EXISTS(SELECT 1 FROM media_tags t WHERE t.media_id=m.id AND t.tag_id=l.tag_id) OR EXISTS(SELECT 1 FROM media_locations ml WHERE ml.media_id=m.id AND ml.location_id=l.id)) AND ${BACKDROP_OK_SQL}`);
    return {suggestions:scheduleLocationSuggestions(all),places:editor.list().items.map(place=>({...place,node_id:tree.nodes.find(node=>node.location_id===place.id)?.id||null,path:tree.nodes.find(node=>node.location_id===place.id)?.path||place.name,people:people.filter(person=>person.location_id===place.id).map(({location_id,...person})=>person),backgrounds:images.filter(image=>image.location_id===place.id).map(image=>({media_id:image.media_id,time_of_day:backdropTime(path.basename(image.relative_path))}))})),nodes:tree.nodes};
  }};
}
