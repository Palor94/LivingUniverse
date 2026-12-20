import {promises as fs} from 'node:fs';
import path from 'node:path';
import {agreedRoomProject} from './play/home-scenes.mjs';
import {ROOM,KORNEL,CANOPY_LINE} from './public/play-dorm.js';

export const CANOPY_ART='/api/play/room-art/makett-teto.png';

// The same rules apply to the model and the other photographed room projects.
export function roomProject(one,location,at){
  if(location!==ROOM)return undefined;
  const built=agreedRoomProject(one,KORNEL,ROOM,at,'canopy',CANOPY_LINE);
  return built?{stage:'canopy',url:CANOPY_ART}:{stage:'base',url:null};
}

// Anyone present sees the model. The line that led to it is private.
export function roomProjectContext(one,location,at){
  const project=roomProject(one,location,at);
  if(!project)return [];
  return [project.stage==='canopy'
    ?'A jobb oldali asztalon álló törtfehér épületmakett bejárata fölött piros előtető látszik, körülötte apró fák.'
    :'A jobb oldali asztalon a sárga lámpa alatt egy törtfehér épületmakett áll.'];
}

// No request parameter is ever interpreted as a filesystem path. Reject links
// even if they point to another private image inside the same collection.
export async function canopyArt(root,one){
  if(!root)return null;
  const pose=one("SELECT relative_path FROM character_sprites WHERE character_id=? AND outfit='room_pose' AND expression='makett-munka' AND missing=0",KORNEL);
  if(!pose?.relative_path)return null;
  const [media,figures,owner,poses,file,...rest]=pose.relative_path.split(/[\\/]/);
  if(media!=='20_SHARED_MEDIA'||figures!=='Szereplő-alakok'||!owner||/^\.{1,2}$|:/.test(owner)||
     poses!=='pózok'||file!=='makett-munka.png'||rest.length)return null;
  const base=await fs.realpath(root).catch(()=>null);
  if(!base)return null;
  const expected=path.join(base,media,figures,owner,poses,'díszlet','makett-teto.png');
  if(await fs.realpath(expected).catch(()=>null)!==expected)return null;
  const bytes=await fs.readFile(expected).catch(()=>null);
  return bytes?.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?bytes:null;
}
