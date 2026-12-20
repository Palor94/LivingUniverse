import {referenceKey,sameCrop} from './reference-crop.mjs';

const match=v=>v==='matches'||v==='match';
const issues=[
  ['eyes',/szem|eye/iu],['face',/(?:^|[^\p{L}])(?:arc|face)/iu],['age',/korú|fiatal|idős|életkor|\bage\b/iu],
  ['belly',/pocak|has(?:a|át|án|méret)?(?:$|[^\p{L}])|abdomen|belly/iu],
  ['build',/arány|alkat|váll|test|proportion|build/iu]
];

// Only the latest human review of each output counts. An evidence group is
// specific to one man, active revision, model/settings and actual input order.
// Recommendations can be applied only by a user, never by a queue or session.
export function referenceHistory(one,all,cid,revision,provider,pool){
  if(!revision||!provider?.model||!one("SELECT 1 FROM sqlite_master WHERE name='identity_quality_reviews'"))return [];
  const rows=all(`WITH votes AS (
      SELECT f.media_id,f.face_verdict face,f.body_verdict body,f.notes note,f.created_at,f.run_id,NULL sha256,f.decision,f.rowid serial FROM generation_feedback f WHERE f.character_id=?
      UNION ALL SELECT media_id,face_verdict,body_verdict,note,created_at,NULL,target_sha256,NULL,rowid FROM identity_quality_reviews
        WHERE character_id=? AND canon_id=? AND crop_json IS NULL AND actor='local-creator'
    ), outputs AS (
      SELECT run_id,media_id,sha256 FROM image_generation_output_items WHERE media_id IN (SELECT media_id FROM votes)
      UNION SELECT run_id,media_id,sha256 FROM image_generation_outputs WHERE media_id IN (SELECT media_id FROM votes)
    ) SELECT v.*,r.id,r.manifest_json FROM votes v JOIN active_media m ON m.id=v.media_id
      JOIN outputs o ON o.media_id=v.media_id AND (v.run_id IS NULL OR v.run_id=o.run_id) AND (v.sha256 IS NULL OR v.sha256=o.sha256)
      JOIN image_generation_runs r ON r.id=o.run_id AND r.status='succeeded'
      WHERE v.run_id IS NOT NULL OR NOT EXISTS (SELECT 1 FROM outputs other WHERE other.media_id=v.media_id AND other.run_id<>o.run_id)
      ORDER BY v.created_at DESC,v.serial DESC LIMIT 120`,cid,cid,revision);
  const available=new Map(pool.filter(r=>r.available!==false).map(r=>[referenceKey(r),r])),groups=new Map(),seen=new Set();
  for(const row of rows){
    if(seen.has(row.media_id))continue;
    seen.add(row.media_id);
    let m;
    try{m=JSON.parse(row.manifest_json);}catch{continue;}
    if(!Array.isArray(m?.characters)||m.provider!=='sogni'||m.model!==provider.model||
      !['loras','lora_strengths'].every(k=>JSON.stringify(m[k]||[])===JSON.stringify(provider[k]||[])))continue;
    const person=m.characters.find(p=>p.character_id===cid&&p.revision_id===revision);
    if(!Array.isArray(person?.references))continue;
    const original=[...person.references,...(person.sprite_inputs||[])];
    const ids=original.map(r=>r.sprite_id?'sprite:'+r.sprite_id+':'+r.sha256:referenceKey(r));
    if(!ids.length||ids.length>provider.max_references||original.some((r,i)=>{
      const current=available.get(ids[i]);
      return !current||!r.sha256||current.sha256!==r.sha256||(r.sprite_id?current.sprite_id!==r.sprite_id||current.outfit!==r.outfit:
        current.role!==r.role||current.media_id!==r.media_id||!sameCrop(r.crop,current.crop));
    }))continue;
    const key=JSON.stringify(ids);
    const group=groups.get(key)||{ids,outputs:0,face:0,body:0,both:0,face_errors:0,body_errors:0,issues:[]};
    group.outputs++;
    if(match(row.face))group.face++;
    if(match(row.body))group.body++;
    if(match(row.face)&&match(row.body)&&row.decision!=='rejected')group.both++;
    if(row.face==='mismatch')group.face_errors++;
    if(row.body==='mismatch')group.body_errors++;
    if(row.face==='mismatch'||row.body==='mismatch'){
      for(const [issue,re] of issues)if(re.test(row.note)&&!group.issues.includes(issue))group.issues.push(issue);
    }
    groups.set(key,group);
  }
  return [...groups.values()].sort((a,b)=>b.both/b.outputs-a.both/a.outputs||b.both-a.both);
}
