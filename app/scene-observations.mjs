// A local visual review supplements Play only. It never writes to the original caption,
// the owner's labels, the cast or a character's visual references.
import {LEVELS} from './content-levels.mjs';

export const OBSERVATION_COLUMNS=['media_id','batch_id','source_sha256','source_size','source_modified_at','observation_json','provenance_json','created_at'];
export const OBSERVATION_SQL=`CREATE TABLE IF NOT EXISTS play_scene_observations(
  media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,batch_id TEXT NOT NULL,source_sha256 TEXT NOT NULL,
  source_size INTEGER NOT NULL,source_modified_at TEXT NOT NULL,observation_json TEXT NOT NULL,
  provenance_json TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(media_id,batch_id))`;

// Check the catalogue signature and any known fingerprint. The director also checks
// the on-disk size and mtime of finalists. A rename keeps the stable media ID.
export function readSceneObservation(row){
  if(!row.observation_json||!row.observation_current)return null;
  let o;
  try{o=JSON.parse(row.observation_json);}catch{return null;}
  if(!o||o.version!==1||o.kind!==row.kind||o.hold||!LEVELS.includes(o.level)||
     typeof o.description!=='string'||!o.description.trim()||!Array.isArray(o.actions)||!o.actions.length||
     !o.actions.every(a=>typeof a==='string'&&/^[a-z_]{2,40}$/.test(a))||
     !Array.isArray(o.cast)||o.cast.length!==o.people||o.people<1||
     [...o.cast].sort().join(',')!==(row.cast_ids||'').split(',').sort().join(',')||
     (row.owner_level&&row.owner_level!==o.level))return null;
  if(o.kind==='video'&&(!Number.isFinite(o.start_at)||o.start_at<0))return null;
  return o;
}
