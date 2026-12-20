// Independently written read model. Records are scenes, never proof of a sexual act,
// consent, preferences, first-ever experiences or a permanent relationship state.
export function createSharedEncounters({one,all}){
  const base=`WITH shared AS (
    SELECT c.*, CASE WHEN c.channel='in_person' AND c.mode<>'group' AND
      (c.mode='intimate' OR f.intimate_at IS NOT NULL OR
       json_extract(CASE WHEN json_valid(c.summary_json) THEN c.summary_json ELSE '{}' END,'$.intimate')=1)
      THEN 1 ELSE 0 END intimate
    FROM play_conversations c LEFT JOIN play_conversation_flags f ON f.conversation_id=c.id
    WHERE c.status='closed' AND c.rewound_at IS NULL AND
      ((c.mode<>'group' AND c.character_id=?) OR
       (c.mode='group' AND EXISTS(SELECT 1 FROM json_each(
         CASE WHEN json_valid(c.participants_json) THEN c.participants_json ELSE '[]' END) WHERE value=?)))
  ) `;
  const view=r=>{if(!r)return null;let s={};try{s=JSON.parse(r.summary_json)||{};}catch{}
    return {id:r.id,world_day:r.world_day,slot:r.slot,channel:r.channel,group:r.mode==='group',intimate:r.intimate===1,
      title:typeof s.title==='string'?s.title:'',summary:typeof s.summary==='string'?s.summary:''};};
  return cid=>{
    const totals=one(base+`SELECT count(*) completed,
      coalesce(sum(channel='phone'),0) phone,
      coalesce(sum(channel='in_person' AND mode<>'group'),0) one_to_one,
      coalesce(sum(mode='group'),0) groups,
      coalesce(sum(intimate),0) intimate_one_to_one FROM shared`,cid,cid);
    const edge=(where,order)=>view(one(base+`SELECT * FROM shared ${where} ORDER BY world_day ${order},created_at ${order},id ${order} LIMIT 1`,cid,cid));
    return {totals,first:edge('','ASC'),latest:edge('','DESC'),
      first_intimate:edge('WHERE intimate=1','ASC'),latest_intimate:edge('WHERE intimate=1','DESC'),
      recent:all(base+'SELECT * FROM shared ORDER BY world_day DESC,created_at DESC,id DESC LIMIT 20',cid,cid).map(view)};
  };
}
