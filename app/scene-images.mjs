// Shared scene pictures: Palor together with one character at a place, used by photo
// scenes and the "Közös fotók" strip. Three ways in, all free: generated in the Grok app
// and saved to <media>/…/Közös jelenetek/<character>/<place> - <n>.png, uploaded in the
// game, or already in the catalogue. Every insertion is logged; files are never
// overwritten, moved or changed. Content can be marked by hand (hétköznapi / meztelen /
// szexuális); unmarked, unanalysed pictures count as intimate and stay behind the
// intimacy gate. Nothing here changes canon.
import {categorizeScene} from './scene-catalogue.mjs';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {organized} from './storage-layout.mjs';
import {validateMedia} from './media-imports.mjs';
import {LEVELS} from './content-levels.mjs';
import {backgroundPrompt,sceneContent,scenePrompt,talkInBounds} from './figure-prompts.mjs';
import {omitDressedSprites,visibleStaging} from './play/snapshot-staging.mjs';
import {bodyLines} from './play/body-tracker.mjs';
import {readLineFrame} from './play/line-frames.mjs';

export const SCENE_FOLDER='Közös jelenetek';
const MAX_BYTES=20*1024*1024;
const safeName=s=>String(s).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/[. ]+$/,'').trim().slice(0,80);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu').trim();
// Content from the file name: "… hetkoznapi.png", "… felmeztelen.png", "… meztelen.png", "… szex.png".
// "felmeztelen" is checked before "meztelen", which it contains.
const contentFromName=n=>/hetkoznapi|everyday/i.test(fold(n))?'non_intimate':/felmeztelen|shirtless/i.test(fold(n))?'shirtless':/meztelen|nude/i.test(fold(n))?'nudity':/szex|sex/i.test(fold(n))?'sexual_activity':null;

export function installSceneImages({db,root,one,all,run,transaction,fail,palor,locationTree,activityOf=()=>'',stageOf=()=>'none',mayUseReferences=()=>true,mayUseEverydayReferences=mayUseReferences,intimateAllowed=mayUseReferences,describeTalk=null,pictureFor=null}){
  db.exec(`CREATE TABLE IF NOT EXISTS play_content(media_id TEXT PRIMARY KEY,level TEXT NOT NULL,set_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS play_inserts(id TEXT PRIMARY KEY,media_id TEXT NOT NULL,kind TEXT NOT NULL,source TEXT NOT NULL,character_id TEXT,location_id TEXT,created_at TEXT NOT NULL);`);
  const base=()=>organized(root)?path.join('20_SHARED_MEDIA',SCENE_FOLDER):SCENE_FOLDER;
  async function safeDir(relative,create=true){
    const dir=path.resolve(root,relative);if(!dir.startsWith(path.resolve(root)+path.sep))throw fail('Invalid folder.',403);
    if(create)await fs.mkdir(dir,{recursive:true});
    let real;try{real=await fs.realpath(dir);}catch(e){if(e.code==='ENOENT')return null;throw e;}
    if(!real.startsWith((await fs.realpath(root))+path.sep))throw fail('The folder points outside your resource folder.',403);
    return real;
  }
  const iso=()=>new Date().toISOString();
  // A place from the start of a file name: "Sanyi háza - 2.png" → Sanyi háza.
  async function placeFromName(file){
    const head=fold(file.replace(/\.[^.]+$/,'').split(/\s+-\s+/)[0]);if(!head)return null;
    const t=await locationTree.load();
    const hit=t.nodes.find(n=>n.location_id&&(fold(n.short_name)===head||fold(n.name)===head));
    return hit?.location_id||one('SELECT id FROM locations WHERE lower(name)=lower(?)',head)?.id||null;
  }
  function register({cid,characterIds,locationId,relative,folder,size,mtime,content,source}){
    const pid=palor()?.id,now=iso();
    return transaction(()=>{
      const id=one('SELECT id FROM media WHERE relative_path=?',relative)?.id||randomUUID(),fresh=!one('SELECT 1 FROM media WHERE id=?',id);
      if(fresh)run('INSERT INTO media VALUES(?,?,?,?,?,?,?)',id,relative,folder,'image',size,mtime.toISOString(),now);
      if(one('SELECT 1 FROM media_hidden WHERE media_id=?',id))return null;
      for(const c of new Set([cid,pid,...(characterIds||[])].filter(Boolean)))run('INSERT OR IGNORE INTO depictions VALUES(?,?)',id,c);
      if(!(/^Sogni(?: · |$)/.test(source)&&categorizeScene({one,run},id,locationId,now))){
        const tag=locationId?one('SELECT tag_id FROM locations WHERE id=?',locationId)?.tag_id:null;
        if(tag)run('INSERT OR IGNORE INTO media_tags VALUES(?,?)',id,tag);
        run('INSERT INTO media_categorization(media_id,complete,updated_at) VALUES(?,1,?) ON CONFLICT(media_id) DO UPDATE SET complete=1,updated_at=excluded.updated_at',id,now);
      }
      if(content)run('INSERT INTO play_content VALUES(?,?,?) ON CONFLICT(media_id) DO UPDATE SET level=excluded.level,set_at=excluded.set_at',id,content,now);
      if(fresh)run('INSERT INTO play_inserts VALUES(?,?,?,?,?,?,?)',randomUUID(),id,'scene',source,cid,locationId,now);
      return id;
    });
  }
  // Watched folder: one sub-folder per character (created for the cast on first scan).
  let scanning=false;
  async function scan(castIds=[]){
    if(scanning)return {busy:true};scanning=true;const result={added:0,errors:[]};
    try{
      for(const id of castIds){const c=one('SELECT name FROM characters WHERE id=?',id);if(c)await safeDir(path.join(base(),safeName(c.name)));}
      const baseDir=await safeDir(base());
      const byName=new Map(all('SELECT id,name FROM characters').map(c=>[fold(safeName(c.name)),c.id]));
      for(const d of await fs.readdir(baseDir,{withFileTypes:true})){
        const cid=d.isDirectory()?byName.get(fold(d.name)):null;if(!cid)continue;
        for(const f of await fs.readdir(path.join(baseDir,d.name),{withFileTypes:true})){
          if(!f.isFile()||!/\.(png|jpe?g)$/i.test(f.name))continue;
          // Skip only when already linked to him (the catalogue scan may have found it first).
          const relative=path.join(base(),d.name,f.name);if(one('SELECT 1 FROM media m JOIN depictions x ON x.media_id=m.id AND x.character_id=? WHERE m.relative_path=?',cid,relative))continue;
          try{
            const file=path.join(baseDir,d.name,f.name),stat=await fs.lstat(file);
            if(stat.isSymbolicLink()||stat.size>MAX_BYTES)throw Error('Not a regular image up to 20 MiB.');
            if((await validateMedia(await fs.readFile(file))).kind!=='image')throw Error('Not a JPEG or PNG image.');
            if(register({cid,locationId:await placeFromName(f.name),relative,folder:path.join(base(),d.name),size:stat.size,mtime:stat.mtime,content:contentFromName(f.name),source:'folder'}))result.added++;
          }catch(e){result.errors.push({file:f.name,error:e.message});}
        }
      }
    }finally{scanning=false;}
    return result;
  }
  // Upload in the game: a friendly name "<place> - <date>-<n>.png"; identical bytes are reused.
  async function upload(body,{characterIds,source="upload"}={}){
    const c=one('SELECT id,name FROM characters WHERE id=?',body.character_id);if(!c)throw fail('Character not found',404);
    const m=typeof body.data_url==='string'&&body.data_url.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);if(!Buffer.isBuffer(body.bytes)&&!m)throw fail('Choose a JPEG or PNG image.');
    const bytes=Buffer.isBuffer(body.bytes)?body.bytes:Buffer.from(m[2],'base64');if(!bytes.length||bytes.length>MAX_BYTES)throw fail('Images must be at most 20 MiB.',413);
    const type=await validateMedia(bytes);if(type.kind!=='image')throw fail('Choose a JPEG or PNG image.');
    if(body.content!==undefined&&!LEVELS.includes(body.content))throw fail('Unknown content level.');
    const t=await locationTree.load(),node=body.location_id?t.byLocation.get(body.location_id):null;
    const folder=path.join(base(),safeName(c.name)),dir=await safeDir(folder),sha=createHash('sha256').update(bytes).digest('hex');
    // The same picture uploaded twice is the same media.
    for(const entry of await fs.readdir(dir,{withFileTypes:true})){if(!entry.isFile())continue;const f=entry.name,p=path.join(dir,f);if(/\.(png|jpe?g)$/i.test(f)&&(await fs.stat(p)).size===bytes.length&&createHash('sha256').update(await fs.readFile(p)).digest('hex')===sha){const existing=one('SELECT id FROM media WHERE relative_path=?',path.join(folder,f))?.id;if(existing&&one('SELECT 1 FROM active_media WHERE id=?',existing)){
        register({cid:c.id,characterIds,locationId:body.location_id||null,relative:path.join(folder,f),folder,size:bytes.length,mtime:(await fs.stat(p)).mtime,content:body.content||null,source});
        return {media_id:existing,file:f,duplicate:true};}}}
    const stem=safeName(`${node?.short_name||'Jelenet'} - ${new Date().toISOString().slice(0,10)}`);
    let name;
    for(let n=1;;n++){
      name=`${stem}-${n}.${type.extension}`;
      try{await fs.writeFile(path.join(dir,name),bytes,{flag:'wx'});break;}
      catch(error){if(error.code!=='EEXIST')throw error;}
    }
    const stat=await fs.stat(path.join(dir,name));
    const id=register({cid:c.id,characterIds,locationId:body.location_id||null,relative:path.join(folder,name),folder,size:stat.size,mtime:stat.mtime,content:body.content||null,source});
    return {media_id:id,file:name,duplicate:false};
  }
  function setContent(mediaId,level){
    if(level!==null&&!LEVELS.includes(level))throw fail('Unknown content level.');if(typeof mediaId!=='string'||!one('SELECT 1 FROM media WHERE id=?',mediaId))throw fail('Media not found',404);
    // null = undo the creator's label (the AI analysis or "unknown" applies again).
    if(level===null){run('DELETE FROM play_content WHERE media_id=?',mediaId);return {media_id:mediaId,level:null};}
    run('INSERT INTO play_content VALUES(?,?,?) ON CONFLICT(media_id) DO UPDATE SET level=excluded.level,set_at=excluded.set_at',mediaId,level,iso());return {media_id:mediaId,level};
  }
  // The open (or given) face-to-face talk with him: latest beat, running summary, last lines.
  // Only Palor's and his own words; nothing from the creator's private notes.
  // Owner 2026-12-01 (picture any earlier moment): with uptoLineId the talk ends at that line, and
  // the running summary and tracked body state (which describe the latest moment) are left out.
  function talkContext(characterId,conversationId,uptoLineId=null){
    const conv=conversationId?one("SELECT * FROM play_conversations WHERE id=? AND character_id=? AND rewound_at IS NULL",conversationId,characterId)
      :one("SELECT * FROM play_conversations WHERE character_id=? AND status='open' AND channel='in_person' AND rewound_at IS NULL ORDER BY rowid DESC LIMIT 1",characterId);
    if(!conv)return null;
    const p=palor(),c=one('SELECT name FROM characters WHERE id=?',characterId);
    let members=[characterId];
    if(conv.mode==='group'){
      try{members=JSON.parse(conv.participants_json);}catch{members=null;}
      if(!Array.isArray(members)||members.length<2||members.length>4||!members.includes(characterId)||members.includes(p?.id)||new Set(members).size!==members.length)throw fail('Érvénytelen a csoport szereplőlistája.',409);
    }
    const upto=uptoLineId?one('SELECT rowid r FROM active_play_lines WHERE id=? AND conversation_id=?',uptoLineId,conv.id):null;
    if(uptoLineId&&!upto)throw fail('That line is not part of this talk.',404);
    const latest=!upto||!one('SELECT 1 FROM active_play_lines WHERE conversation_id=? AND rowid>?',conv.id,upto.r);
    const frame=readLineFrame(one,uptoLineId);
    if(frame){
      if(frame.palor_id!==p?.id||!Array.isArray(frame.members)||!frame.members.length||!frame.members.every(id=>members.includes(id))||new Set(frame.members).size!==frame.members.length)throw fail('A mentett résztvevők nem egyeznek a beszélgetéssel.',409);
      members=frame.members;
    }
    const hasGuests=one("SELECT 1 FROM sqlite_master WHERE name='play_guests'");
    const speakerName=hasGuests?"COALESCE(c.name,(SELECT g.name FROM play_guests g WHERE 'guest:'||g.id=s.character_id AND g.conversation_id=l.conversation_id))":"c.name";
    const speaker=one("SELECT 1 FROM sqlite_master WHERE name='play_line_speaker'")?`(SELECT ${speakerName} FROM play_line_speaker s LEFT JOIN characters c ON c.id=s.character_id WHERE s.line_id=l.id)`:"NULL";
    const rows=all("SELECT l.speaker,l.text,"+speaker+" AS speaker_name,(SELECT beat FROM play_line_meta m WHERE m.line_id=l.id) beat FROM active_play_lines l WHERE l.conversation_id=? AND l.rowid<=? ORDER BY l.rowid DESC LIMIT 8",conv.id,upto?upto.r:Number.MAX_SAFE_INTEGER).reverse();
    const beat=[...rows].reverse().find(r=>r.speaker==='character'&&r.beat)?.beat||null;
    let memo=null,body=[],state=null;if(latest||frame)try{
      // The last spoken line can still predate a move or a change of time.
      const m=latest&&(!frame||frame.location_id===conv.location_id&&frame.slot===conv.slot)?JSON.parse(conv.memo_json||'null'):null;
      memo=m?.text||null;
      const pose=frame?frame.body:m?.body;
      body=pose?.owner?.text?['Javítás: '+pose.owner.text]:bodyLines(pose);
      // The structured acts feed the snapshot's English anatomy block; an owner correction not yet
      // taken over by the tracker makes them stale, so they are left out then.
      if(pose?.acts?.length&&!pose.owner?.text){
        const present=new Set([p?.id,...members]);
        const acts=pose.acts.filter(a=>present.has(a.by)&&present.has(a.to));
        if(acts.length)state={acts,people:(pose.people||[]).filter(person=>present.has(person.id)).map(({id,posture})=>({id,posture}))};
      }}catch{}
    // The tracked body position (2026-11-30) goes to the scene description, never raw into the prompt.
    return {beat,memo,members,latest,frame,conversation_location_id:conv.location_id,
      ...(pictureFor?{picture_description:latest&&!frame?pictureFor(conv):one('SELECT description FROM play_line_picture WHERE line_id=?',uptoLineId)?.description}:{}),
      location_id:frame?frame.location_id:conv.location_id,slot:fold((frame?frame.slot:conv.slot)||''),
      lines:rows.map(r=>({who:r.speaker==='palor'?(p?.name||'Palor'):r.speaker_name||(conv.mode==='group'?'':c?.name)||'',text:r.text})),...(body.length?{body}:{}),...(state?{body_state:state}:{})};
  }
  // describe_talk (Sogni snapshot orders only): the talk goes in as a Grok scene description,
  // never as raw lines; without a description the order stops (no fallback to the dialogue).
  async function prompts({character_id,location_id,conversation_id=null,describe_talk=false,line_id=null,onDescribe}){
    const t=await locationTree.load(),node=location_id?t.byLocation.get(location_id):null;
    const loc=location_id?one('SELECT id,name FROM locations WHERE id=?',location_id):null;
    const out={};
    if(loc)out.background=backgroundPrompt({name:node?.short_name||loc.name,path:node?.path||loc.name,folder:path.join(organized(root)?path.join('20_SHARED_MEDIA','Helyszín hátterek'):'Helyszín hátterek',safeName(loc.name))});
    if(character_id){let c=one('SELECT id,name FROM characters WHERE id=?',character_id);if(!c)throw fail('Character not found',404);
      const look=id=>one('SELECT appearance FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',id)?.appearance||'';
      // References remain explicitly approved and scoped to the owner's fictional-AI collection.
      // Origin eligibility does not replace the separate content, consent or provider gates.
      let talk=talkContext(c.id,conversation_id,line_id);
      if(line_id&&!talk)throw fail('Ez a megszólalás nem tartozik a beszélgetéshez.',404);
      if(conversation_id&&(!talk||location_id&&talk.location_id!==location_id&&talk.conversation_location_id!==location_id))throw fail('A beszélgetés és a helyszín nem egyezik.',409);
      const members=talk?.members||[c.id],group=members.length>1;
      if(!members.includes(c.id)){c=one('SELECT id,name FROM characters WHERE id=?',members[0]);if(!c)throw fail('Hiányzó szereplő.',409);}
      const allowed=members.every(intimateAllowed);
      const ranks=['none','flirt','intimate'];
      const stage=allowed?(group?ranks[Math.max(0,Math.min(...members.map(id=>ranks.indexOf(stageOf(id)))))]:stageOf(c.id)):'none',everyday=stage==='none',refsOk=everyday?mayUseEverydayReferences:mayUseReferences;
      const useReferences=refsOk(c.id),p=palor(),palorReferences=!!p&&refsOk(p.id);
      const frame=talk?.frame,place=frame?frame.place:node?.short_name||loc?.name||'';
      const companions=members.filter(id=>id!==c.id).map(id=>{const person=one('SELECT id,name FROM characters WHERE id=?',id);if(!person)throw fail('A csoport egyik szereplője hiányzik.',409);return {...person,appearance:look(id),useReferences:refsOk(id)};});
      if(describe_talk&&talkInBounds(talk,stage)&&talk.lines.some(l=>String(l.text||'').trim())){
        if(!describeTalk)throw fail('A jelenetleíráshoz nincs beállítva Grok; a kép nem indult el.',409);
        onDescribe?.(sceneContent(talk,stage));
        let described;try{described=await describeTalk({palor:p?.name||'Palor',name:c.name,men:[p?.name||'Palor',c.name,...companions.map(x=>x.name)],place,talk});}
        catch(e){throw fail('A jelenetleírás nem készült el (Grok: '+String(e?.message||e).slice(0,200)+'). A kép nem indult el, és a párbeszéd nem kerül a Sogni-promptba.',e?.status||502);}
        // A refusal in the talk stops a flirt/intimate snapshot here; no request goes to Sogni.
        if(described.refused&&stage!=='none')throw fail('Ebben a jelenetben elhangzott elutasítás vagy ellenállás, és azóta nem hangzott el saját szavas beleegyezés. Erről nem készül szexuális pillanatkép; nem ment ki kérés a Sognihoz.',409);
        const names=new Map([p,c,...companions].filter(Boolean).map(person=>[person.id,person.name]));
        if(talk.body_state)talk.body_state.acts=talk.body_state.acts.map(a=>({...a,by_name:names.get(a.by),to_name:names.get(a.to)}));
        talk={...talk,description:described.scene,staging:visibleStaging(frame,names),
          omit_dressed:omitDressedSprites(frame,names,described.scene)};
      }
      out.scene={...scenePrompt({palor:p?.name||'Palor',name:c.name,place,path:frame?frame.path:node?.path||loc?.name||'',stage,activity:location_id&&!line_id?activityOf(c.id,location_id):'',folder:path.join(base(),safeName(c.name)),useReferences,intimateAllowed:intimateAllowed(c.id),appearance:look(c.id),palorReferences,palorAppearance:p?look(p.id):'',talk,companions}),character_ids:[p?.id,...members].filter(Boolean),reference_policy:useReferences?(everyday?'approved_references_everyday':'approved_references'):intimateAllowed(c.id)?'text_only':'text_only_everyday',palor_reference_policy:palorReferences?'approved_references':'text_only',
        ...(line_id?{capture:{location_id:talk.location_id,character_id:c.id,place,day:frame?.day,time:frame?.time,slot:frame?.slot,
          note:!frame?'Korábbi mentés. A helyszín, idő, résztvevők, ruházat és testhelyzet csak részben ismert.':frame.partial?'A legutóbbi ismert állapot a megszólalás előtt.':'',
          description:talk.picture_description||''}}:{}),
        ...(talk?.omit_dressed?.length?{omit_dressed:talk.omit_dressed}:{})};}
    return out;
  }
  const recentInserts=(limit=12)=>all(`SELECT i.kind,i.source,i.created_at,COALESCE(m.relative_path,s.relative_path) relative_path,c.name character FROM play_inserts i LEFT JOIN media m ON m.id=i.media_id
    LEFT JOIN character_sprites s ON i.media_id='sprite:'||s.id LEFT JOIN characters c ON c.id=i.character_id WHERE m.id IS NOT NULL OR s.id IS NOT NULL ORDER BY i.created_at DESC LIMIT ?`,limit);
  return {scan,upload,setContent,prompts,recentInserts,base,register};
}
