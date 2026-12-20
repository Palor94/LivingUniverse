// Learn two-person positions from the owner's own explicit stills (owner 2026-12-01). Read-only on the
// catalogue; writes only skeleton numbers to %LOCALAPPDATA%\LivingUniverse\pose-library. Resumable:
// already read stills are skipped. Usage: node ops/learn-positions.mjs [--read] [--group] [--k 12]
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {aiLevelSql} from '../app/content-levels.mjs';
import {createPoseReader,pairOf,pairFeatures,pairFromSketch,kmeans,proposeName,positionKey,classifyVector,guideFor,POSE_METHOD} from '../app/pose-library.mjs';

const root=path.resolve(new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
const appData=path.join(process.env.LOCALAPPDATA,'LivingUniverse'),dataDir=path.join(appData,'desktop-catalogue');
const out=path.join(appData,'pose-library');fs.mkdirSync(out,{recursive:true});
const readsFile=path.join(out,'reads-v1.jsonl'),libraryFile=path.join(out,'positions-v1.json');
const db=new DatabaseSync(path.join(dataDir,'universe.sqlite'),{readOnly:true});
const args=process.argv.slice(2),k=Number(args[args.indexOf('--k')+1])||12;
// --threads N caps the CPU threads of both models (0 or missing: all cores).
const threads=args.includes('--threads')?Math.max(0,Number(args[args.indexOf('--threads')+1])||0):0;
// --pause MS rests after every read still. Owner 2026-12-03 ("do it locally"): the laptop crashed four
// times on 1–2 Dec under long full-CPU runs, so the folder run works in a lower duty cycle.
const pause=args.includes('--pause')?Math.max(0,Number(args[args.indexOf('--pause')+1])||0):0;
// A stopped run can leave a half-written last line: it is skipped and that still is read again.
const storedRows=()=>fs.existsSync(readsFile)?fs.readFileSync(readsFile,'utf8').split('\n').filter(Boolean).flatMap(l=>{try{return [JSON.parse(l.replace(/^\x00+/,''))];}catch{return [];}}):[];

// Explicit stills: pictures the owner or the AI tagging marked as sex, pictures with a pose tag, and
// analysed video frames marked as sex.
function sources(){
  const images=db.prepare(`SELECT m.id,m.relative_path FROM active_media m WHERE m.kind='image' AND (
      EXISTS(SELECT 1 FROM play_content pc WHERE pc.media_id=m.id AND pc.level='sexual_activity')
      OR EXISTS(SELECT 1 FROM media_scene_captions cc WHERE cc.media_id=m.id AND ${aiLevelSql('cc.raw_json')}='sexual_activity')
      OR EXISTS(SELECT 1 FROM media_tags t JOIN structured_tags st ON st.id=t.tag_id WHERE t.media_id=m.id AND st.group_id='group-pose'))`).all()
    .map(r=>({key:'image:'+r.id,media_id:r.id,kind:'image',file:path.join(root,r.relative_path)}));
  const frames=db.prepare("SELECT media_id,t,file FROM media_video_frames WHERE level='sexual_activity'").all()
    .map(r=>({key:'frame:'+r.media_id+':'+r.t,media_id:r.media_id,kind:'frame',t:r.t,file:path.join(dataDir,'video-frames',r.file)}));
  return [...images,...frames].filter(s=>fs.existsSync(s.file));
}
const tagsOf=mediaId=>!mediaId?[]:db.prepare("SELECT st.name FROM media_tags t JOIN structured_tags st ON st.id=t.tag_id WHERE t.media_id=? AND st.group_id='group-pose'").all(mediaId).map(r=>r.name);

if(args.includes('--read')){
  const done=new Set(storedRows().map(r=>r.key));
  const todo=sources().filter(s=>!done.has(s.key)),reader=await createPoseReader(undefined,{threads});let paired=0,i=0;
  console.log('stills',todo.length+done.size,'to read',todo.length);
  for(const s of todo){
    let row;
    try{const res=await reader.read(s.file,{minScore:.2,nms:.65}),pair=pairOf(res),f=pair&&pairFeatures(pair);
      row={key:s.key,media_id:s.media_id,kind:s.kind,...(s.t!==undefined?{t:s.t}:{}),people:res.people.length,...(f?{vector:f.vector,sketch:f.sketch,scores:pair.map(p=>+p.score.toFixed(2))}:{})};if(f)paired++;}
    catch(e){row={key:s.key,media_id:s.media_id,kind:s.kind,error:String(e.message).slice(0,120)};}
    fs.appendFileSync(readsFile,JSON.stringify(row)+'\n');
    if(++i%25===0)console.log('read',i,'/',todo.length,'pairs so far',paired);
  }
  console.log('read done; new pairs',paired);
}
// Owner 2026-12-02: "in Letöltések mappa and Zene/10_CHARACTERS mappa you can find a ton of training
// media". Every picture and sampled video frame first passes the local NudeNet check: kept only with
// exposed male genitals, anus or buttocks, and none of the female labels (the library is men only).
// Keys are content hashes, so no file names are stored and duplicates across folders are read once.
// Video frames go to a temporary folder and are deleted right after reading. Nothing is uploaded.
if(args.includes('--folders')){
  const {createHash}=await import('node:crypto');
  const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const exec=promisify(execFile);
  const {createAnatomyCheck}=await import('../app/anatomy-check.mjs');
  const folders=args.filter((a,i)=>args[i-1]==='--folder');if(!folders.length)throw Error('Name at least one --folder.');
  const bin=path.join(appData,'tools','ffmpeg-9.1','ffmpeg-9.1-essentials_build','bin'),tmp=path.join(out,'tmp-frames');fs.mkdirSync(tmp,{recursive:true});
  const IMAGES=/\.(jpe?g|png|webp)$/i,VIDEOS=/\.(mp4|mov|m4v|mkv|webm|avi)$/i,FRAMES_PER_VIDEO=12;
  const SEX=new Set(['MALE_GENITALIA_EXPOSED','ANUS_EXPOSED','BUTTOCKS_EXPOSED']),FEMALE=new Set(['FACE_FEMALE','FEMALE_BREAST_EXPOSED','FEMALE_GENITALIA_EXPOSED']);
  const log=path.join(out,'folders.log'),say=s=>{fs.appendFileSync(log,new Date().toISOString()+' '+s+'\n');console.log(s);};
  const done=new Set(storedRows().map(r=>r.key));
  const walk=function*(dir){let entries=[];try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
    for(const e of entries){if(e.name.startsWith('.')||e.isSymbolicLink())continue;const p=path.join(dir,e.name);if(e.isDirectory()){if(!/^(node_modules|__pycache__|site-packages)$/i.test(e.name))yield* walk(p);}else if(IMAGES.test(e.name)||VIDEOS.test(e.name))yield p;}};
  const nude=await createAnatomyCheck(undefined,{threads}),reader=await createPoseReader(undefined,{threads});
  const stats={seen:0,skipped:0,not_sex:0,pairs:0,errors:0};
  // One still: the sex check, then the two-person pose. Returns the row to store.
  async function still(file,key,kind,t){
    if(pause)await new Promise(r=>setTimeout(r,pause));
    const found=await nude.detect(file,{threshold:.35});
    const female=found.some(d=>FEMALE.has(d.label)&&d.score>=.5),sex=found.some(d=>SEX.has(d.label)&&d.score>=.4);
    if(female||!sex){stats.not_sex++;return {key,kind,filtered:female?'female':'not_sex'};}
    const res=await reader.read(file,{minScore:.2,nms:.65}),pair=pairOf(res),f=pair&&pairFeatures(pair);if(f)stats.pairs++;
    return {key,kind,...(t!==undefined?{t}:{}),people:res.people.length,...(f?{vector:f.vector,sketch:f.sketch,scores:pair.map(p=>+p.score.toFixed(2))}:{})};
  }
  for(const folder of folders){
    say('folder '+folder);
    for(const file of walk(folder)){
      stats.seen++;if(stats.seen%200===0)say(JSON.stringify(stats));
      try{
        if(IMAGES.test(file)){
          const key='sha:'+createHash('sha256').update(fs.readFileSync(file)).digest('hex');if(done.has(key)){stats.skipped++;continue;}
          const row=await still(file,key,'image');fs.appendFileSync(readsFile,JSON.stringify(row)+'\n');done.add(key);continue;
        }
        const st=fs.statSync(file),vid=createHash('sha256').update(file+'|'+st.size+'|'+st.mtimeMs).digest('hex').slice(0,24);
        if(done.has('video:'+vid+':done')){stats.skipped++;continue;}
        const {stdout}=await exec(path.join(bin,'ffprobe.exe'),['-v','error','-show_entries','format=duration','-of','csv=p=0',file],{windowsHide:true,timeout:60000});
        const duration=Number(stdout.trim());
        if(Number.isFinite(duration)&&duration>2)for(let i=0;i<FRAMES_PER_VIDEO;i++){
          const t=+(duration*(.05+.9*i/(FRAMES_PER_VIDEO-1))).toFixed(1),key='video:'+vid+':'+t;if(done.has(key))continue;
          const frame=path.join(tmp,vid+'-'+i+'.jpg');
          try{await exec(path.join(bin,'ffmpeg.exe'),['-v','error','-y','-threads','1','-ss',String(t),'-i',file,'-frames:v','1','-vf','scale=960:-2','-q:v','3',frame],{windowsHide:true,timeout:60000});
            if(fs.existsSync(frame)){const row=await still(frame,key,'video_frame',t);fs.appendFileSync(readsFile,JSON.stringify(row)+'\n');done.add(key);}}
          finally{fs.rmSync(frame,{force:true});}
        }
        fs.appendFileSync(readsFile,JSON.stringify({key:'video:'+vid+':done',kind:'video_done'})+'\n');done.add('video:'+vid+':done');
      }catch(e){stats.errors++;if(stats.errors<=20)say('error '+String(e.message).slice(0,160));}
    }
  }
  say('folders done '+JSON.stringify(stats));
}
if(args.includes('--group')){
  // The description is recomputed from the stored stick figures, so feature changes need no new read.
  const rows=storedRows().filter(r=>r.sketch)
    .map(r=>{const p=pairFromSketch(r.sketch);return p?{...r,vector:pairFeatures(p).vector}:null;}).filter(Boolean);
  const groups=Math.max(2,Math.min(k,Math.floor(rows.length/6)));
  const {labels,centers}=kmeans(rows.map(r=>r.vector),groups,{restarts:16});
  const d2=(a,b)=>a.reduce((t,x,i)=>t+(x-b[i])**2,0);
  // Examples from different videos or pictures (frames of one video look alike), closest to the centre first.
  const sourceOf=key=>/^(frame|video):/.test(key)?key.split(':').slice(0,2).join(':'):key;
  const diverse=members=>{const seen=new Set(),out=[];for(const m of members){const s=sourceOf(m.r.key);if(seen.has(s))continue;seen.add(s);out.push(m);if(out.length===6)break;}return out;};
  // The owner's names survive regrouping: a new group takes the name of the nearest named old group
  // when their centres are close (the same arrangement); anything else stays a proposal.
  const named=(fs.existsSync(libraryFile)?JSON.parse(fs.readFileSync(libraryFile,'utf8')).clusters:[]).filter(c=>c.owner_name&&c.center?.length===centers[0].length);
  const nameFor=c=>{let best=null;for(const o of named){const d=d2(c,o.center);if(d<1&&(!best||d<best.d))best={d,name:o.owner_name};}return best?.name||null;};
  const clusters=centers.map((c,id)=>{const members=rows.map((r,i)=>({r,i})).filter(x=>labels[x.i]===id).sort((a,b)=>d2(a.r.vector,c)-d2(b.r.vector,c));
    const tags={};for(const m of members)for(const t of tagsOf(m.r.media_id))tags[t]=(tags[t]||0)+1;
    return {id:id+1,size:members.length,proposed_name:proposeName(c),owner_name:nameFor(c),center:c.map(x=>+x.toFixed(4)),owner_pose_tags:tags,
      examples:diverse(members).map(m=>({key:m.r.key,sketch:m.r.sketch}))};}).filter(c=>c.size).sort((a,b)=>b.size-a.size).map((c,i)=>({...c,id:i+1}));
  fs.writeFileSync(libraryFile,JSON.stringify({version:1,method:POSE_METHOD,created_at:new Date().toISOString(),stills_read:storedRows().length,pairs:rows.length,
    note:'Skeleton numbers only (no pixels). Group names are proposals until the owner names them.',clusters},null,1));
  console.log('groups',clusters.length,'pairs',rows.length);for(const c of clusters)console.log(c.id,c.size,c.proposed_name,JSON.stringify(c.owner_pose_tags));
}
// The owner names groups from the sheet: node ops/learn-positions.mjs --name 3=kutyapóz --name 5=lovaglás
if(args.includes('--name')){
  const lib=JSON.parse(fs.readFileSync(libraryFile,'utf8'));
  for(const value of args.filter((a,i)=>args[i-1]==='--name')){const [id,...rest]=value.split('=');const c=lib.clusters.find(c=>String(c.id)===id.trim());const name=rest.join('=').trim();
    if(!c||!name)throw Error('Unknown group or empty name: '+value);c.owner_name=name.slice(0,60);}
  lib.named_at=new Date().toISOString();fs.writeFileSync(libraryFile,JSON.stringify(lib,null,1));
  console.log(lib.clusters.map(c=>c.id+' '+(c.owner_name||'('+c.proposed_name+')')).join('\n'));
}
// Position check of pictures: node ops/learn-positions.mjs --check a.png --check b.png
// Select one geometry-checked example per group from all already-read, exactly-two-person
// observations. A short list of representative examples can miss a good standing pose.
if(['--guide-examples','--group','--name'].some(option=>args.includes(option))){
  const bytes=fs.readFileSync(libraryFile),library=JSON.parse(bytes),groups=new Map(library.clusters.map(c=>[c.id,c]));
  const choices=new Map();
  for(const row of storedRows()){
    if(row.people!==2||!row.sketch)continue;
    const pair=pairFromSketch(row.sketch);if(!pair)continue;
    const closest=classifyVector(pairFeatures(pair).vector,library.clusters);if(!closest)continue;
    const group=groups.get(closest.id),key=positionKey(group.owner_name||group.reviewed_name||group.proposed_name);
    if(!key||closest.distance>=(choices.get(group.id)?.distance??Infinity))continue;
    const example={key:row.key,sketch:row.sketch};
    const want={key,kind:key.startsWith('oral')||key==='sixty_nine'?'oral':'penetration',giver:'a',receiver:'b'};
    if(guideFor(want,[{...group,examples:[example]}],{a:'A',b:'B'}))choices.set(group.id,{distance:closest.distance,example});
  }
  const index={library_sha256:createHash('sha256').update(bytes).digest('hex'),examples:Object.fromEntries([...choices].map(([id,c])=>[id,c.example]))};
  const target=libraryFile+'.guides.json',temp=target+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(index),{flag:'wx'});
  try{fs.renameSync(temp,target);}catch(error){fs.rmSync(temp,{force:true});throw error;}
  console.log('Geometry-checked example groups:',choices.size);
}

if(args.includes('--check')){
  const {positionOf}=await import('../app/pose-library.mjs');
  const lib=JSON.parse(fs.readFileSync(libraryFile,'utf8')),reader=await createPoseReader();
  for(const file of args.filter((a,i)=>args[i-1]==='--check')){const r=await positionOf(reader,file,lib.clusters);
    console.log(path.basename(file),'|',r.position?`${r.position.id}. ${r.position.name}${r.position.named?'':' (guess)'} · distance ${r.position.distance}`:'no two-person pair found ('+r.people+' people)');}
}
