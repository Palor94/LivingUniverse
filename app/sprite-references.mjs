// All versions, including non-default expressions. A rejection follows the bytes.
export function spriteReferences(all,cid){
  if(!all("SELECT 1 FROM sqlite_master WHERE type='table' AND name='character_sprites'").length)return [];
  return all(`SELECT s.id sprite_id,s.character_id,s.outfit,s.expression,s.sha256,s.width,s.height,s.size
    FROM character_sprites s WHERE s.character_id=? AND s.missing=0
    AND NOT EXISTS(SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)
    ORDER BY CASE s.outfit WHEN 'dressed' THEN 0 WHEN 'shirtless' THEN 1 WHEN 'swimwear' THEN 2
      WHEN 'underwear' THEN 3 WHEN 'police' THEN 4 WHEN 'intimate' THEN 5 ELSE 6 END,
      s.expression!='alap',s.expression,s.id`,cid).map(s=>({...s,source:'sprite',fetch_with:'get_character_visual_pack',canon_approved:false,
        reference_id:'sprite:'+s.sprite_id+':'+s.sha256,available:true,role:'sprite',
        name:s.outfit+' · '+s.expression,url:'/api/sprites/'+s.sprite_id+'?sha256='+s.sha256}));
}

export function spriteBinding(s){
  return {sprite_id:s.sprite_id,sha256:s.sha256,outfit:s.outfit,expression:s.expression,sprite_reference:true};
}
