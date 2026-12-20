// Immutable descriptions are separate from the owner's reviewed figure bindings.
export const CAPTION_SQL=`CREATE TABLE IF NOT EXISTS media_scene_captions(
 id TEXT PRIMARY KEY,media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,source_sha256 TEXT NOT NULL,
 source_size INTEGER,source_modified_at TEXT,raw_json TEXT NOT NULL,provenance_json TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS media_scene_captions_media ON media_scene_captions(media_id);`;
export const CAPTION_COLUMNS=['id','media_id','source_sha256','source_size','source_modified_at','raw_json','provenance_json','created_at'];

export function captionUsable(raw){
  const c=raw?.world_details?.content;
  return typeof raw?.description?.hu==='string'&&raw.description.hu.trim().length>=10&&c?.uncertain===false&&['non_intimate','shirtless','nudity','sexual_activity'].includes(c.level);
}
export function captionDescription(raw){
  let text=raw?.description?.hu||'';
  // A cropped upper-body picture cannot establish a standing pose. Keep the
  // original response immutable; omit only this unsupported display claim.
  if(['face_close_up','head_shoulders','upper_body'].includes(raw?.world_details?.camera?.framing)){
    text=text.replace(/(?<!\p{L})álló (?:helyzetben|testtartásban)(?!\p{L})\s*/gu,'').replace(/(?<!\p{L})áll(?=\s|[,.;])/gu,'látható');
  }
  return text.replace(/\s{2,}/g,' ').trim();
}

const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function side(text){const s=fold(text),left=/\bbal|\bleft/.test(s),right=/\bjobb|\bjobbra|\bright/.test(s);return left!==right?(left?'left':'right'):null;}
function iou(a,b){if(!a||!b)return 0;const x=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)),y=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return x*y/(a.width*a.height+b.width*b.height-x*y||1);}

export function reviewedFigureLayout(db,mediaId,sourceHash){
  const row=db.prepare('SELECT s.id,s.source_sha256,d.document_json FROM world_review_sources s JOIN world_review_documents d ON d.source_id=s.id WHERE s.media_id=? ORDER BY s.rowid DESC LIMIT 1').get(mediaId);
  if(!row||row.source_sha256!==sourceHash)return [];
  const doc=JSON.parse(row.document_json);
  if(!doc.identity_reviewed)return [];
  const people=doc.participants.filter(p=>!p.ignored);
  if(people.some(p=>p.identity_state!=='reviewed'||!p.character_id||!/^p[1-8]$/.test(p.id)))return [];
  // Only anonymous geometry/position is sent. Character IDs and names stay local.
  return people.map(p=>({id:p.id,region:p.region,position:side(p.description)||(people.length===1?'sole_figure':'unknown')}));
}

// Reuse an owner's annotation on the SAME image bytes, never recognize a face.
// Refuse ambiguous geometry, duplicate owners, count differences and stale sources.
export function bindCaptionFigures(raw,sourceHash,reviewedSource,document){
  const figures=raw?.scene_details?.participants||[];
  if(!document?.identity_reviewed||!reviewedSource||reviewedSource.source_sha256!==sourceHash)return [];
  const all=document.participants||[],known=all.filter(p=>!p.ignored&&p.identity_state==='reviewed'&&p.character_id);
  if(!known.length||all.filter(p=>!p.ignored).length!==figures.length)return [];
  const candidates=figures.map(f=>{
    if(figures.length===1&&known.length===1)return [{p:known[0],method:'same_image_single_figure'}];
    const geometric=known.filter(p=>iou(f.region,p.region)>=0.6);
    if(geometric.length===1)return [{p:geometric[0],method:'same_image_reviewed_region'}];
    if(geometric.length>1)return [];
    const position=side(f.screen_position?.hu||f.screen_position?.en);
    return position?known.filter(p=>side(p.description)===position).map(p=>({p,method:'same_image_reviewed_position'})):[];
  });
  const result=[];
  for(let i=0;i<figures.length;i++){
    if(candidates[i].length!==1)continue;
    const {p,method}=candidates[i][0];
    if(candidates.filter(cs=>cs.some(c=>c.p.id===p.id)).length!==1)continue;
    result.push({participant_id:figures[i].id,character_id:p.character_id,reviewed_participant_id:p.id,basis:method});
  }
  return result;
}
export function captionRoles(raw,bindings){
  const out=[];
  for(const a of raw?.scene_details?.activities||[])if(!a.uncertain&&a.visibility==='visible')for(const r of a.roles||[]){
    const b=bindings.find(p=>p.participant_id===r.participant_id);
    if(b&&!r.uncertain&&!['undetermined','not_applicable','observer','other_visible'].includes(r.role))out.push({...b,activity_id:a.id,role:r.role,evidence:r.evidence,state:'model_observation'});
  }
  return out;
}
