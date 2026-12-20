// Versioned, image-bound presentation data. No character identity/canon mutation.
export function cleanRoomCalibration(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Az illesztés objektum legyen.');
  const unit=n=>Number.isFinite(n)&&n>=0&&n<=1;
  const pair=p=>Array.isArray(p)&&p.length===2&&p.every(unit);
  const result={views:{},floor:[],actorPoses:{},foreground:[]};
  if(!Array.isArray(value.floor)||!value.floor.length||value.floor.length>20||value.floor.some(p=>!Array.isArray(p)||p.length!==3||!p.every(unit)||p[2]===0))throw Error('A padlópontok 0–1 közötti x, y, méret hármasok legyenek.');
  result.floor=value.floor.map(p=>[...p]);
  // Each band bounds the possible centres of standing feet in this photo.
  if(value.walkable!==undefined){
    if(!Array.isArray(value.walkable)||!value.walkable.length||value.walkable.length>12||
      value.walkable.some(p=>!Array.isArray(p)||p.length!==4||!p.every(unit)||p[0]>=p[1]||p[2]>=p[3]))
      throw Error('A járható sávokhoz bal és jobb szélt, valamint felső és alsó határt adj meg.');
    result.walkable=value.walkable.map(p=>[...p]);
  }
  for(const [key,p]of Object.entries(value.views||{})){if(!/^[a-z_]{1,30}$/.test(key)||!pair(p))throw Error('Hibás nézőpont.');result.views[key]=[...p];}
  const pose=(p,depth=0)=>{
    if(!p||depth>1||typeof p.expression!=='string'||!/^[-\w]{1,80}$/.test(p.expression)||!['x','y','width'].every(k=>unit(p[k]))||p.width===0||typeof p.kind!=='string'||p.kind.length>40)throw Error('Hibás figura-illesztés.');
    const out={expression:p.expression,kind:p.kind,x:p.x,y:p.y,width:p.width,frameFit:true,flip:p.flip===true};
    for(const key of ['sleep','rest','alternate'])if(p[key])out[key]=pose(p[key],depth+1);return out;
  };
  const actors=Object.entries(value.actorPoses||{});if(actors.length>50)throw Error('Túl sok figura.');
  for(const [id,p]of actors){if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Hibás szereplőazonosító.');result.actorPoses[id]=pose(p);}
  if(value.activityPoses!==undefined){
    const details=point=>{
      const fitted={};
      if(point.slot!=null){
        if(!Number.isInteger(point.slot)&&(typeof point.slot!=='string'||!point.slot.trim()||point.slot.length>64))throw Error('Hibás helyjelölés.');
        fitted.slot=point.slot;
      }
      if(point.occlusion){
        if(!Array.isArray(point.occlusion)||point.occlusion.length<3||point.occlusion.length>40||!point.occlusion.every(pair))throw Error('Hibás takarás a napi pózhoz.');
        fitted.occlusion=point.occlusion.map(p=>[...p]);
      }
      return fitted;
    };
    const actors=Object.entries(value.activityPoses);
    if(actors.length>50)throw Error('Túl sok szereplő a napi pózokhoz.');
    result.activityPoses={};
    for(const [id,entries] of actors){
      if(!/^[a-f0-9-]{36}$/i.test(id)||!Array.isArray(entries)||entries.length>24)throw Error('Hibás napi pózlista.');
      result.activityPoses[id]=entries.map(entry=>{
        const fitted=pose({...entry,kind:'scheduled'});
        if(!['dressed','shirtless','underwear','swimwear','natural'].includes(entry.outfit)||!Array.isArray(entry.markers)||!entry.markers.length||entry.markers.length>24||entry.markers.some(m=>typeof m!=='string'||!m.trim()||m.length>100))throw Error('Hibás tevékenység vagy öltözék.');
        if(entry.slots!==undefined){
          if(!Array.isArray(entry.slots)||entry.slots.length>20)throw Error('Hibás alternatív helylista.');
          fitted.slots=entry.slots.map(p=>{
            if(!p||!unit(p.x)||!unit(p.y)||p.y>=1||!unit(p.width)||!p.width||p.x+p.width>1.001||
              p.character_id&&p.character_id!==id||p.expression&&p.expression!==entry.expression||
              p.outfit&&p.outfit!==entry.outfit||p.contact===false||p.image_id||p.image_sha256||p.location_id||p.camera)
              throw Error('Hibás vagy másik képhez tartozó alternatív hely.');
            return {x:p.x,y:p.y,width:p.width,...(typeof p.flip==='boolean'?{flip:p.flip}:{}),...details(p)};
          });
        }
        return {...fitted,...details(entry),outfit:entry.outfit,markers:entry.markers.map(m=>m.trim())};
      });
    }
  }
  if(value.foreground!==undefined){if(!Array.isArray(value.foreground)||value.foreground.length>12||value.foreground.some(poly=>!Array.isArray(poly)||poly.length<3||poly.length>30||!poly.every(pair)))throw Error('Hibás előtértakarás.');result.foreground=value.foreground.map(poly=>poly.map(p=>[...p]));}
  result.photoScale=value.photoScale===true;
  if(value.panorama===true)result.panorama=true;
  return result;
}
