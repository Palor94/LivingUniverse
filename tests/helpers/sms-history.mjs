import {randomUUID} from 'node:crypto';

// Use the same tables and live-line view as Play, without asking the model
// for a conversation or advancing the fixture's clock.
export function smsHistory(db,characterId,day,{time='06:10',locationId=null,
  request='Írj, ha ráérsz a kávézóban.',reply='Rendben, jelentkezem.'}={}){
  const id=randomUUID(),start=new Date(day+'T'+time+':00').getTime();
  const at=n=>new Date(start+n*1000).toISOString();
  const playerLine=randomUUID(),partnerLine=randomUUID();
  db.prepare(`INSERT INTO play_conversations
    (id,character_id,location_id,channel,mode,world_day,slot,status,summary_json,created_at,closed_at)
    VALUES(?,?,?,?,'normal',?,?,'closed',?,?,?)`).run(id,characterId,locationId,locationId?'in_person':'phone',
    day,time<'12:00'?'reggel':'délután',JSON.stringify({summary:request+' '+reply}),at(0),at(2));
  const insert=db.prepare('INSERT INTO play_lines(id,conversation_id,speaker,text,created_at) VALUES(?,?,?,?,?)');
  insert.run(playerLine,id,'palor',request,at(0));
  insert.run(partnerLine,id,'character',reply,at(1));
  return {id,playerLine,partnerLine};
}
