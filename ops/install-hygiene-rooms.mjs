import {DatabaseSync,backup} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {mkdtemp,copyFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createLocationTree} from '../app/location-tree.mjs';

const apply=process.argv.includes('--apply');
const config=JSON.parse(readFileSync(process.env.LU_MCP_CONFIG||path.join(process.env.LOCALAPPDATA,'LivingUniverse','mcp-config.json')));
const data=path.dirname(config.database),origin='http://127.0.0.1:4317';
const db=new DatabaseSync(config.database,{readOnly:!apply});
const all=(q,...a)=>db.prepare(q).all(...a),one=(q,...a)=>db.prepare(q).get(...a);
const api=async(route,method='GET',body,headers={})=>{const r=await fetch(origin+route,{method,headers:{...(body?{'content-type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw Error(route+': '+JSON.stringify(data));return data;};
try{
 const canvas=await api('/api/location-canvas');
 if(canvas.head!==canvas.approved_head)throw Error('Van egy még jóvá nem hagyott helyszínterv.');
 const tree=await createLocationTree(data).load();
 const find=path=>{const a=tree.nodes.filter(n=>n.path===path);if(a.length!==1)throw Error('Helyszín nem egyértelmű: '+path);return a[0];};
 const sanyi=find('Káloz › Cigánytelep › Sanyi háza');
 const hospital=find('Székesfehérvár › Kórház');
 const specs=[
  {key:'home',name:'Sanyi háza - Fürdőszoba',parent:sanyi.id,desc:'Egyszerű, használt családi fürdőszoba Sanyi házában. Praktikus mosdó, WC és zuhany, a ház meglévő hangulatához illő, hétköznapi berendezéssel.'},
  {key:'garden',name:'Sanyi háza - Kerti zuhanyzó',parent:sanyi.id,desc:'Egyszerű, részben takart kerti zuhany Sanyi házánál, a cigánytelepi udvar meglévő, hétköznapi hangulatához illő anyagokból. Jó időben használják.'},
  {key:'locker',name:'Székesfehérvár - Kórház - Dolgozói öltöző',parent:hospital.id,desc:'Kórházi dolgozói öltöző szekrényekkel és paddal, a folyosóról elérhető, a zuhanyzó az öltözőből nyílik.'},
  {key:'shower',name:'Székesfehérvár - Kórház - Dolgozói zuhanyzó',parent:'locker',desc:'A dolgozói öltözőből nyíló kórházi zuhanyzó, egyetlen zuhanytálcával, egyszerű, használatban lévő berendezéssel.'},
 ];
 const characters=all("SELECT c.id,c.name,c.race FROM characters c LEFT JOIN character_ui u ON u.character_id=c.id WHERE u.merged_into IS NULL AND NOT EXISTS(SELECT 1 FROM character_groups g WHERE g.character_id=c.id) ORDER BY c.name");
 const profiles=characters.map(c=>({...c,schedule:one('SELECT value FROM application_settings WHERE key=?','world:schedule:'+c.id)?.value,places:all('SELECT location_id,role FROM world_places WHERE character_id=?',c.id)}));
 if(profiles.some(c=>!c.schedule))throw Error('Nem minden szereplőnek van napirendje.');
 if(!apply){console.log(JSON.stringify({characters:profiles.length,rooms:specs.map(x=>x.name),head:canvas.head}));process.exit(0);}
 const dir=await mkdtemp(path.join(data,'hygiene-backup-')),copy=path.join(dir,'universe.sqlite');
 await backup(db,copy);const saved=new DatabaseSync(copy,{readOnly:true});try{if(saved.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('A biztonsági mentés hibás.');}finally{saved.close();}
 await copyFile(path.join(data,'location-canvas.json'),path.join(dir,'location-canvas.json'));
 const created={};
 for(const spec of specs){
   const existing=one('SELECT id FROM locations WHERE name=?',spec.name);
   const room=existing?await api('/api/location-editor/'+encodeURIComponent(existing.id)):await api('/api/location-editor','PUT',{name:spec.name});
   const parent=spec.parent==='locker'?created.locker.id:tree.byId.get(spec.parent)?.location_id||null;
   const updated=await api('/api/location-editor/'+encodeURIComponent(room.id),'PUT',{expected_version:room.version,fields:{description:spec.desc,...(parent?{parent_id:parent}:{})}});
   created[spec.key]=updated;
 }
 const fresh=await api('/api/location-canvas');
 if(fresh.head!==canvas.head)throw Error('A helyszínfa közben megváltozott.');
 const state=structuredClone(fresh.state);
 for(const spec of specs){
   const room=created[spec.key],parent=spec.parent==='locker'?created.locker.id:spec.parent;
   if(state.nodes.some(n=>n.source_id===room.id))throw Error('A szoba már szerepel a helyszínfában: '+spec.name);
   state.nodes.push({id:room.id,name:spec.name,parent_id:parent,kind:'place',source_id:room.id,type_ids:[],placed:true,archived:false,
     order:Math.max(-1,...state.nodes.filter(n=>n.parent_id===parent).map(n=>n.order))+1,note:spec.desc});
 }
 const result=await api('/api/location-canvas/approve','POST',{expected_head:fresh.head,catalogue_version:fresh.catalogue_version,request_key:randomUUID(),state,reason:'Tulajdonos kérésére Sanyi házának fürdője, kerti zuhanya és a kórházi dolgozói öltöző és zuhanyzó.'},{origin,'x-lu-location-csrf':fresh.csrf});
 const updatedTree=await createLocationTree(data).load();
 const bathrooms=updatedTree.nodes.filter(n=>n.location_id&&/fürdőszoba|zuhanyzó/i.test(n.short_name||n.name));
 const allHomes=all("SELECT character_id,location_id FROM world_places WHERE role='home'");
 const homeBath=c=>{
   const homes=new Set(allHomes.filter(x=>x.character_id===c.id).map(x=>x.location_id));
   if(/^palor$/i.test(c.name))homes.add(find('Székesfehérvár › Palor lakása › Fürdőszoba').location_id);
   const direct=bathrooms.find(n=>homes.has(n.location_id));if(direct)return direct;
   const anchors=new Set();
   for(const n of updatedTree.nodes){
     if(!homes.has(n.location_id))continue;
     if(/szob|nappali|háló/i.test(n.short_name||''))anchors.add(n.parent_id);else anchors.add(n.id);
   }
   return bathrooms.find(n=>anchors.has(n.parent_id))||null;
 };
 const hospitalSites=updatedTree.nodes.filter(n=>n.path.startsWith('Székesfehérvár › Kórház ›')&&n.location_id).map(n=>n.location_id);
 const journal=[];
 db.exec('BEGIN IMMEDIATE');
 try{
   const update=db.prepare('UPDATE application_settings SET value=? WHERE key=? AND value=?');
   for(const person of profiles){
     const schedule=JSON.parse(person.schedule),bath=homeBath(person);
     const workSites=person.places.filter(p=>p.role==='work').map(p=>p.location_id);
     const days={},wcDays={};
     for(let day=0;day<7;day++){
       days[day]=[20*60+10,18*60+10,8*60+10,6*60+10];
       wcDays[day]=7*60+35;
     }
     const hygiene={bath:{location_id:bath?.location_id||null,days,duration:20,activity:'Megmosakszik vagy lezuhanyozik, majd megtörölközik.'},
       toilet:{location_id:bath?.location_id||null,days:wcDays},work_sites:workSites};
     if(['Lakatos Sándor','Márkó'].includes(person.name))hygiene.bath.warm_location_id=created.garden.id;
     if(['Solti Márk','Szabó Zoli'].includes(person.name)){
       hygiene.work_sites=hospitalSites;
       hygiene.shift={sites:hospitalSites,locker_id:created.locker.id,shower_id:created.shower.id,offset:person.name==='Solti Márk'?0:25,duration:15};
     }
     if(person.name==='Pákozdi')hygiene.emergency={sites:hospitalSites,locker_id:created.locker.id,shower_id:created.shower.id,offset:50,duration:15,enabled:false,activity:'A rendkívüli helyzet miatt kelletlenül használja a kórházi zuhanyzót.'};
     const next=JSON.stringify({...schedule,hygiene});
     if(update.run(next,'world:schedule:'+person.id,person.schedule).changes!==1)throw Error('A napirend közben megváltozott: '+person.name);
     journal.push({id:person.id,name:person.name,bath:bath?.path||null,shift:!!hygiene.shift});
   }
   db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
 await writeFile(path.join(dir,'result.json'),JSON.stringify({created,canvas:result.head,journal},null,2));
 console.log(JSON.stringify({backup:dir,rooms:Object.values(created).map(x=>({id:x.id,name:x.name})),characters:journal.length,knownBathrooms:journal.filter(x=>x.bath).length,offMap:journal.filter(x=>!x.bath).length}));
}finally{db.close();}
