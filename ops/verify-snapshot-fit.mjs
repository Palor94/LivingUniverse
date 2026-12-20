// Replay one-reply delays on the laptop, without starting Play or ordering images.
// Only aggregate counts leave this read-only connection. No files are opened from the media tree.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import assert from 'node:assert/strict';
import {projectSceneMatch,frameKey} from '../app/play/snapshot-match.mjs';

const file=process.argv[2]||path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue','universe.sqlite');
const db=new DatabaseSync(file,{readOnly:true});
const counts={pairs:0,full:0,near:0,preview:0,history:0};
const rejected={place:0,cast:0,posture:0};
try{
  db.exec('PRAGMA query_only=ON;PRAGMA temp_store=MEMORY;PRAGMA busy_timeout=1000;BEGIN');
  const conversations=db.prepare(`SELECT DISTINCT l.conversation_id id FROM active_play_lines l
    JOIN play_line_frames f ON f.line_id=l.id JOIN play_conversations c ON c.id=l.conversation_id
    WHERE c.channel='in_person' AND c.rewound_at IS NULL`).all();
  const lines=db.prepare(`SELECT l.id,l.speaker,l.text,m.beat,m.sex_active,t.created_at committed,f.state_json state
    FROM active_play_lines l LEFT JOIN play_line_meta m ON m.line_id=l.id
    LEFT JOIN play_line_frames f ON f.line_id=l.id LEFT JOIN play_turn_states t ON t.reply_id=l.id
    WHERE l.conversation_id=? ORDER BY l.rowid`);
  for(const c of conversations){
    const rows=lines.all(c.id).map(({state,sex_active,...row})=>{
      const frame=JSON.parse(state);
      return {...row,sex_active:sex_active==null?undefined:!!sex_active,frame,turn_start:frame?.turn_start};
    });
    let previous;
    for(const [i,row] of rows.entries()){
      const f=row.frame;
      if(!f||f.partial||!row.beat||!row.committed)continue;
      const start=previous;
      previous=i;
      if(start===undefined)continue;
      const sample=rows.slice(0,i+1),origin=sample[start],frames=new Map(sample.map(l=>[l.id,l.frame]));
      sample[start]={...origin,scene:{scene_match:true,source:'picture_order',history_only:true,
        ordered_current:true,frame_key:frameKey(origin.frame)}};
      const ctx={locationId:f.location_id,palorId:f.palor_id,members:f.members,guests:f.guests||[],readFrame:id=>frames.get(id)};
      const scene=sample[start].scene;
      projectSceneMatch(sample,ctx);
      counts.pairs++;
      counts[scene.match_band]++;
      assert.equal(!!scene.current_for,['full','near'].includes(scene.match_band));
      assert.equal(!!scene.preview_for,scene.match_band==='preview');
      const veto=(test,context)=>{
        projectSceneMatch(sample,context);
        assert.equal(scene.match_band,'history',test);
        assert.ok(!scene.current_for&&!scene.preview_for);
        rejected[test]++;
      };
      veto('place',{...ctx,locationId:'different-room'});
      veto('cast',{...ctx,members:['different-participant']});
      // Force one standing-to-seated change, independent of the recorded pose.
      for(const [id,posture] of [[origin.id,'áll'],[row.id,'ül']]){
        const original=frames.get(id),spatial=original.spatial||{};
        frames.set(id,{...original,spatial:{...spatial,[f.palor_id]:{...spatial[f.palor_id],posture}}});
      }
      scene.frame_key=frameKey(frames.get(origin.id));
      veto('posture',ctx);
    }
  }
  console.log(JSON.stringify({counts,automatic:counts.full+counts.near,rejected}));
}finally{db.close();}
