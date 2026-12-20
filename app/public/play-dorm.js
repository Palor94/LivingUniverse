// All three exposures share the same furniture. An edited or replaced
// photograph needs a new measurement, even when its media id is unchanged.
export const ROOM='9f11844a-8bf2-4458-aed9-c19b66cbda2b';
export const JIWAN='fc62d28f-1506-4d37-9796-b0c90ea5f227',KORNEL='170264f0-7da7-4d9a-acbd-d3dfc13bdbdf';
export const CANOPY_LINE='*A makett fölé hajolok.* Mit szólnál egy piros előtetőhöz a bejárat fölé?';
const exposures=new Map([
  ['d7c00bba-168c-4af2-a533-a493a083fba7',['day','34f52c62983a3f2ab007a3891c97f68aa12f32353c24140c3d054e8a52528a79']],
  ['58794b6c-e5fe-4f1c-b33d-32bad5e83d02',['evening','12f4b06db1279b3d030b7c7b00e59cd15d2a0398e27d3d03b7e4c6ac15297c8c']],
  ['32af9e09-a2a3-4ea3-bc70-fed81a9b47f0',['night','5970a41151972e2bd08b2d1e60a258677ff32b80c1f21481c98a9e88cc00e428']]
]);
export function isDormRoom(place){
  const exposure=exposures.get(place?.image_id);
  return !!exposure&&!place.image_busy&&place.node?.location_id===ROOM&&place.image_sha256===exposure[1];
}

const floor=[[.529,.837,.686],[.41,.877,.705],[.69,.94,.735],[.33,.945,.738]];
const activityPoses={
  [JIWAN]:[{
    expression:'napi-magyar-szavakat-gyakorol',kind:'table_seat',state:'seated',pose_outfit:'dressed',
    markers:['átveszi a nehéz részt','szókárty','magyar szavakat gyakorol'],
    x:.311,y:.292,width:.16
  }],
  [KORNEL]:[{
    expression:'makett-munka',kind:'model',state:'standing',pose_outfit:'dressed',
    markers:['makett apró fáit','makett udvarát','makett egyik falát','makett mellé','kartonból próbálgatja','melyikből legyen makett','makett fölé hajol','maketten dolgozik','lámpát a rajzlapra fordítja'],
    x:.679,y:.222,width:.193,
    occlusion:[[.762,.628],[.781,.628],[.781,.66],[1,.67],[1,1],[.762,1]]
  }]
};
// Give the visitor only what is in plain sight. Never forward a private
// schedule sentence, feelings, intentions or an undiscovered secret.
export function dormObservation(id,routine){
  if(routine?.privacy!=='private'||routine.location_id!==ROOM)return null;
  const text=String(routine.activity||'').toLocaleLowerCase('hu');
  if(id===JIWAN&&text.includes('megnézi kornél makettjét'))return 'Kornél makettjét nézi.';
  if(!activityPoses[id]?.some(p=>p.markers.some(m=>text.includes(m))))return null;
  return id===JIWAN?'Az asztalánál ül, szókártyákkal gyakorol.':'A makett fölé hajol, ceruzával a kezében.';
}
export function dormStage(place){
  if(!isDormRoom(place))return null;
  return {dorm:exposures.get(place.image_id)[0],backdrop:place.image_id,fingerprint:place.image_sha256,
    views:{},floor,photoScale:true,activityPoses};
}

// Keep the room's own window and lamp light. Only the miniature changes.
export function syncDormProp(scene,place,enabled){
  let layer=scene?.querySelector(':scope > .vn-dorm-prop');
  const project=place?.room_project;
  if(!scene||!enabled||!isDormRoom(place)||project?.stage!=='canopy'||!project.url){layer?.remove();return;}
  if(layer?.getAttribute('src')===project.url)return;
  layer?.remove();
  layer=scene.ownerDocument.createElement('img');
  layer.alt='';
  layer.className='vn-dorm-prop';
  layer.onerror=()=>{layer.hidden=true;};
  layer.src=project.url;
  scene.querySelector(':scope > .vn-bg-current')?.after(layer);
}
