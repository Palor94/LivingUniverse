// Called inside the save transaction. A scene belongs to a place without
// becoming a background. Identical bytes can occur in several conversations.
export function categorizeScene({one,run},mediaId,locationId,now){
  const place=locationId&&one('SELECT id,tag_id FROM locations WHERE id=?',locationId);
  if(!place)return false;
  const primary=one('SELECT location_id FROM media_locations WHERE media_id=?',mediaId);
  if(!primary)run('INSERT INTO media_locations(media_id,location_id) VALUES(?,?)',mediaId,place.id);
  else if(primary.location_id!==place.id)
    run('INSERT OR IGNORE INTO media_location_links(media_id,location_id) VALUES(?,?)',mediaId,place.id);
  if(place.tag_id)run('INSERT OR IGNORE INTO media_tags VALUES(?,?)',mediaId,place.tag_id);
  run('INSERT INTO media_categorization(media_id,complete,updated_at) VALUES(?,1,?) ON CONFLICT(media_id) DO UPDATE SET complete=1,updated_at=excluded.updated_at',mediaId,now);
  return true;
}
