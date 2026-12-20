// Stable, creator-selected presentation assets. A replacement or rejection invalidates its binding.
export function wardrobeBases(one,characterId){
  const stored=one('SELECT value FROM application_settings WHERE key=?','play:wardrobe-bases:'+characterId);
  if(!stored)return null;
  const {natural=false,bases=[]}=JSON.parse(stored.value);
  const active=[];
  for(const ref of bases){
    const sprite=one(`SELECT s.id,s.sha256,s.outfit,s.expression,s.width,s.height,s.updated_at FROM character_sprites s
      WHERE s.id=? AND s.character_id=? AND s.sha256=? AND s.missing=0
      AND NOT EXISTS(SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)`,ref.sprite_id,characterId,ref.sha256);
    if(sprite&&sprite.outfit===ref.outfit)active.push({...sprite,role:ref.role});
  }
  return {natural,bases:active};
}
