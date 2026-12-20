import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './living-world.mjs';

export async function party(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db;
  const hall=await w.call('/api/locations',{name:'Előtér',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Tesztváros',parent_id:null,kind:'place',placed:true,archived:false,order:0},
    {...nodes[0],id:'hall',source_id:hall.id,name:hall.name});
  await fs.writeFile(file,JSON.stringify(tree));
  const set=(key,v)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(v));
  db.prepare('DELETE FROM world_places').run();
  for(const c of [w.a,w.b,w.c]){
    set('world:schedule:'+c.id,{entries:[],hours:{'4|h10':{location_id:w.cafe.id,privacy:'public',flexible:true,activity:'A kávézóban üldögél.'}}});
  }
  await w.call('/api/play/settings',{adult:true,invitation_rate:'normal'});
  for(const c of [w.a,w.b,w.c])await w.call('/api/world-engine/levels',{source_id:c.id,target_id:w.palor.id,level:2});
  const travel=node_id=>w.call('/api/play/travel',{node_id,instant:true});
  const events=()=>db.prepare("SELECT payload_json FROM world_events WHERE model='room-life-v1' AND rewound_at IS NULL").all().map(row=>JSON.parse(row.payload_json));
  const read=()=>w.call('/api/play/place/n-cafe?preview=1');
  const tip=(token,action)=>fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/room-life',
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action})});
  const wait=()=>w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal((await read()).people.length,3);
  return {...w,read,db,wait,travel,events,tip,set};
}
