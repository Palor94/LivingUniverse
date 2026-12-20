// node ops/verify-expression-figures.mjs --synthetic
// node ops/verify-expression-figures.mjs --input=.../inputs.json [--out=.../screens] [--backdrop=...png] [--dressed-preview]
// Accepts the ordered generation list or a report's unseenVariants. Only the
// target files are read by default. The optional portrait preview uses the
// actor's fingerprinted dressed figure, never an intimate base. Screens and
// IDs belong outside the project.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {resolveDataDir} from '../app/server.mjs';
import {resourceRoot} from '../app/storage-layout.mjs';
import {OUTFIT_FOLDERS} from '../app/character-sprites.mjs';
import {livingWorld} from '../tests/helpers/living-world.mjs';

const {values:args}=parseArgs({options:{input:{type:'string'},out:{type:'string'},synthetic:{type:'boolean'},root:{type:'string'},db:{type:'string'},backdrop:{type:'string'},'dressed-preview':{type:'boolean'}}});
assert(Boolean(args.input)!==Boolean(args.synthetic),'Pass either --synthetic or --input=...');
const project=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const inside=(parent,child)=>{const rel=path.relative(parent,child);return rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);};
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const slash=s=>s.replaceAll('\\','/');
const viewport={width:1366,height:800};
const out=args.out&&path.resolve(args.out);
if(out){
  assert(!inside(project,out),'Private screenshots must stay outside the project');
  await mkdir(out,{recursive:true});
  assert(!inside(project,await realpath(out)),'Unsafe screenshot folder');
}

function entries(input){
  const rows=Array.isArray(input)?input:input.unseenVariants;
  assert(rows?.length,'Expected an ordered list or unseenVariants');
  const indices=new Set();
  return rows.map(({i,id,name,o,outfit,expr,expression,relative},n)=>{
    i??=n;outfit??=o;expression??=expr;
    assert(Number.isSafeInteger(i)&&i>=0&&!indices.has(i),'Invalid or duplicate index');
    indices.add(i);
    assert(/^[a-zA-Z0-9-]+$/.test(id)&&id,'Invalid character id at '+i);
    assert(['dressed','swimwear','shirtless','intimate'].includes(outfit),'Unexpected outfit at '+i);
    assert(['mosoly','flortol','figyel'].includes(expression),'Unexpected expression at '+i);
    const face_only=outfit==='intimate';
    return {i,id,name,outfit,expression,relative,face_only,key:expression+(face_only?'-arc':'')};
  });
}

// Keep the catalogue connection read-only and short-lived. Copy only the
// allowed records into the temporary game's sprite table for forCharacter().
async function catalogue(){
  const input=JSON.parse((await readFile(args.input,'utf8')).replace(/^\uFEFF/,''));
  const rows=entries(input);
  const root=await realpath(args.root||resourceRoot(project));
  const db=new DatabaseSync(args.db||path.join(resolveDataDir(),'universe.sqlite'),{readOnly:true});
  try{
    const select=db.prepare("SELECT s.*,c.name FROM character_sprites s JOIN characters c ON c.id=s.character_id WHERE s.character_id=? AND s.expression=? AND s.missing=0 AND NOT EXISTS(SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256) AND (s.outfit=? OR (?='swimwear' AND s.outfit='shirtless' AND EXISTS(SELECT 1 FROM json_each((SELECT value FROM application_settings WHERE key='play:verified-swimwear')) a WHERE a.key=s.id AND a.value=s.sha256))) ORDER BY (s.outfit=?) DESC,s.updated_at DESC,s.relative_path DESC");
    for(const row of rows){
      const s=select.get(row.id,row.key,row.outfit,row.outfit,row.outfit);
      assert(s,'Missing/unavailable indexed reaction at '+row.i);
      const rel=slash(s.relative_path);
      assert(!row.relative||slash(row.relative)===rel,'Unexpected indexed path at '+row.i);
      assert(path.posix.basename(rel)===row.key+'.png'&&!rel.split('/').includes('..'),'Unexpected reaction filename at '+row.i);
      const directories=rel.toLowerCase().split('/').slice(0,-1);
      assert(!directories.includes('meztelen')&&!directories.includes('nude'),'Unsafe reaction path at '+row.i);
      assert((OUTFIT_FOLDERS[directories.at(-1)]||'dressed')===s.outfit,'Wrong outfit folder at '+row.i);
      assert(row.face_only?rel.endsWith('/intim/'+row.key+'.png'):!directories.includes('intim'),'Unsafe reaction path at '+row.i);
      row.name=s.name;row.sprite=s;
      if(row.face_only&&args['dressed-preview']){
        const source=input.find(item=>item.i===row.i);
        assert(source?.ref&&source.refOutfit==='dressed'&&source.hash,'No dressed preview at '+row.i);
        const dressed=db.prepare(`SELECT * FROM character_sprites s WHERE s.id=? AND s.character_id=?
          AND s.sha256=? AND s.outfit='dressed' AND s.expression='alap' AND s.missing=0
          AND NOT EXISTS (SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)`)
          .get(source.ref,row.id,source.hash);
        assert(dressed&&slash(dressed.relative_path)===slash(source.src),'Incorrect preview binding at '+row.i);
        row.preview=dressed;
      }
    }
  }finally{db.close();}
  for(const row of rows){
    if(row.preview){
      const source=path.resolve(root,row.preview.relative_path);
      assert(inside(root,source)&&await realpath(source)===source&&path.extname(source)==='.png','Invalid preview path');
      row.standIn=async()=>{
        const data=await readFile(source);
        assert.equal(sha256(data),row.preview.sha256,'Dressed preview changed at '+row.i);
        return data;
      };
    }
    const file=path.resolve(root,row.sprite.relative_path);
    assert(inside(root,file)&&await realpath(file)===file,'Unsafe reaction file at '+row.i);
    row.bytes=async()=>{
      const bytes=await readFile(file);
      assert(sha256(bytes)===row.sprite.sha256,'Reaction fingerprint mismatch at '+row.i);
      return bytes;
    };
  }
  return rows;
}

// Neutral fully clothed stand-in. This also supplies every image used in
// --synthetic mode so development runs never touch the desktop catalogue.
async function samples(page){
  const png=await page.evaluate(()=>{
    const paint=(width,height,draw)=>{
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      draw(canvas.getContext('2d'));return canvas.toDataURL('image/png').split(',')[1];
    };
    const head=(c,smile)=>{
      c.fillStyle='#edbd92';c.beginPath();c.arc(80,68,55,0,Math.PI*2);c.fill();
      c.fillStyle='#283544';c.beginPath();c.arc(80,58,56,Math.PI,2*Math.PI);c.fill();
      c.fillRect(57,66,8,7);c.fillRect(95,66,8,7);
      c.strokeStyle='#7d4037';c.lineWidth=4;c.beginPath();c.moveTo(60,92);c.quadraticCurveTo(80,smile?112:92,100,92);c.stroke();
    };
    const figure=smile=>paint(240,680,c=>{
      c.fillStyle='#273448';c.fillRect(48,350,63,313);c.fillRect(129,350,63,313);
      c.fillStyle='#102236';c.fillRect(34,640,77,39);c.fillRect(129,640,77,39);
      c.fillStyle=smile?'#8f5d37':'#166974';c.beginPath();c.roundRect(11,114,218,258,41);c.fill();
      c.strokeStyle='#143952';c.lineWidth=3;c.strokeRect(44,175,152,196);
      c.translate(40,0);head(c,smile);
    });
    return {figure:figure(false),smile:figure(true),face:paint(160,136,c=>head(c,true)),background:paint(1366,800,c=>{
      const g=c.createLinearGradient(0,0,1366,800);g.addColorStop(0,'#50636b');g.addColorStop(1,'#abc7c0');
      c.fillStyle=g;c.fillRect(0,0,1366,800);c.fillStyle='#4d504d';c.fillRect(0,572,1366,228);
    })};
  });
  return Object.fromEntries(Object.entries(png).map(([k,v])=>[k,Buffer.from(v,'base64')]));
}

function examples(images){
  const id=randomUUID(),name='Teszt Márton';
  return entries(['dressed','swimwear','shirtless','intimate','intimate','intimate'].map((o,i)=>({i,id,name,o,expr:['mosoly','flortol','figyel'][i%3]}))).map(row=>{
    const b=row.face_only?images.face:images.smile;
    return {...row,bytes:async()=>b,sprite:{id:randomUUID(),outfit:row.outfit,expression:row.key,
      width:row.face_only?160:240,height:row.face_only?136:680,size:b.length,sha256:sha256(b),updated_at:'1'}};
  });
}

function indexReactions(app,rows){
  const character=app.db.prepare('INSERT OR IGNORE INTO characters(id,name,created_at) VALUES(?,?,?)');
  const index=app.db.prepare('INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES(?,?,?,?,?,?,?,?,?,?)');
  const alternates={};
  for(const row of rows){
    const s=row.sprite;
    character.run(row.id,row.name,'1');
    index.run(s.id,row.id,s.expression,s.id+'.png',s.sha256,s.size,s.width,s.height,s.updated_at,s.outfit);
    if(s.outfit!==row.outfit)alternates[s.id]=s.sha256;
  }
  app.db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run('play:verified-swimwear',JSON.stringify(alternates));
}

async function verify(){
  const cleanup=[],live=args.input&&await catalogue();
  const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(process.env.LU_PLAYWRIGHT_CORE||
    path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const w=await livingWorld({after:f=>cleanup.push(f)});
    const origin='http://127.0.0.1:'+w.app.server.address().port;
    const world=await w.call('/api/play'),place=await w.call('/api/play/place/n-cafe'),chat=await w.start('in_person');
    const page=await browser.newPage({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
    const images=await samples(page),rows=live||examples(images),results=[];
    if(args.backdrop){
      assert(live,'Synthetic runs use only the generated backdrop');
      const base=await realpath(args.root||resourceRoot(project)),file=await realpath(path.resolve(base,args.backdrop));
      assert(inside(base,file)&&path.extname(file).toLowerCase()==='.png','Expected a local PNG backdrop');
      const photo=await readFile(file);
      assert(photo.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),'Invalid backdrop');
      images.background=photo;
    }
    indexReactions(w.app,rows);
    const providerCalls=w.requests.length;
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7500);
    await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
    let active;
    await page.route('**/*',route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.origin!==origin||request.method()!=='GET')return route.abort();
      const p=u.pathname;
      if(p==='/api/play')return route.fulfill({json:active.overview});
      if(p==='/api/play/place/n-cafe')return route.fulfill({json:active.room});
      if(p==='/api/play/conversations/'+chat.id){active.opens++;return route.fulfill({json:active.talk});}
      if(p==='/api/play/settings')return route.fulfill({json:{auto_scene:false,text_speed:'instant'}});
      if(p.startsWith('/api/sprites/')){
        const id=p.split('/').at(-1),bytes=active.files.get(id);
        if(!bytes){errors.push('Unexpected sprite request');return route.abort();}
        active.seen.add(id);
        return route.fulfill({contentType:'image/png',body:bytes});
      }
      if(/^\/(thumb|media)\//.test(p))return route.fulfill({contentType:'image/png',body:images.background});
      return route.continue();
    });
    for(const row of rows){
      const {id,name,outfit,expression,face_only,i}=row,sprite_id=row.sprite.id;
      const figures=w.app.sprites.forCharacter(id,{outfit,beachAlternates:true});
      assert(figures.some(s=>s.id===sprite_id&&s.expression===expression&&!!s.face_only===face_only),'Incorrect sprite classification at '+i);
      const base={id:randomUUID(),character_id:id,outfit,expression:'alap',width:row.preview?.width??240,height:row.preview?.height??680,updated_at:'1'};
      const figure_id=face_only?base.id:sprite_id;
      const person={id,name,activity:'',beach_outfit:outfit,room_poses:[],sprites:[],
        [outfit==='dressed'?'sprites':'sprites_'+outfit]:[base,...figures]};
      const node={...place.node,parent_id:'town',name:'Próbahely',short_name:'Próbahely'};
      const room={...place,node,people:[person],image_id:'sample',image_busy:false};
      const overview={...world,node_id:node.id,nodes:[{id:'town',name:'Próba',kind:'place',placed:true},node],open_conversation:{id:chat.id,character_id:id}};
      const talk={...chat,character:person,channel:'in_person',status:'open',location_id:node.location_id,
        lines:[{speaker:'character',speaker_id:id,speaker_name:name,created_at:'1',text:'Szia!',beat:'talk'}],
        expressions:{[id]:expression},mood:null,body:null,clothing:{people:[]}};
      const expected={i,character_id:id,outfit,expression,sprite_id,figure_id,face_only};
      active={room,overview,talk,files:new Map([[base.id,row.standIn?await row.standIn():images.figure],[sprite_id,await row.bytes()]]),opens:0};
      for(const reload of [false,true]){
        active.seen=new Set();
        if(reload)await page.reload();
        else await page.goto(origin+'/?case='+i+'#/play');
        await page.waitForFunction(({character_id,sprite_id,figure_id,face_only})=>{
          const visible=img=>{
            if(!img?.complete||!img.naturalWidth||!img.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
            const r=img.getBoundingClientRect();
            return Math.min(r.right,innerWidth)-Math.max(r.left,0)>24&&Math.min(r.bottom,innerHeight)-Math.max(r.top,0)>24;
          };
          const body=document.querySelector('.vn-stage .vn-figure[data-play-talk="'+character_id+'"] img[data-sprite]');
          if(!document.querySelector('#play-input')||!visible(body)||body.dataset.sprite!==figure_id)return false;
          const faces=document.querySelectorAll('.vn-expression[data-speaker="'+character_id+'"]');
          if(!face_only)return !faces.length;
          const face=faces[0];
          return faces.length===1&&face.dataset.expression===sprite_id&&face.dataset.outfit==='intimate'&&face.dataset.faceOnly==='1'&&visible(face.querySelector('img'));
        },expected).catch(async err=>{
          const state=await page.evaluate(()=>[...document.querySelectorAll('.vn-figure img,.vn-expression img')].map(e=>[e.className,e.naturalWidth,e.getBoundingClientRect().width]));
          throw Error('Case '+i+' '+outfit+' '+expression+' reload='+reload+' opens='+active.opens+' received='+active.seen.size+' images='+JSON.stringify(state)+' errors='+errors.join(', '),{cause:err});
        });
        // On reload Play can retrieve its processed cutout from CacheStorage.
        // Compare what the browser actually decoded, including the stand-in.
        const displayed=await page.evaluate(async()=>{
          const imgs=document.querySelectorAll('.vn-stage .vn-figure img[data-sprite],.vn-expression img');
          return Promise.all([...imgs].map(async img=>{
            const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
            const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
            const pixels=ctx.getImageData(0,0,c.width,c.height).data;
            if(!pixels.some((v,j)=>j%4===3&&v>128))throw Error('Invisible cutout');
            return [c.width,c.height,...new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))];
          }));
        });
        if(reload)assert.deepEqual(displayed,active.displayed,'Changed reaction after reload at '+i);
        else{
          assert(active.seen.has(sprite_id)&&active.seen.has(figure_id),'Reaction was not fetched at '+i);
          active.displayed=displayed;
        }
        assert.equal(active.opens,1+Number(reload),'Conversation was not restored at '+i);
        assert.deepEqual(errors,[]);
      }
      const file=out&&path.join(out,String(i).padStart(3,'0')+'.png');
      if(file)await writeFile(file,await page.screenshot({animations:'disabled'}),{flag:'wx'});
      results.push({...expected,reload:true,standIn:face_only?(row.preview?'dressed':'synthetic'):null,...viewport,path:file??null});
      if(results.length%12===0)console.error('Edge '+results.length+'/'+rows.length);
    }
    assert.equal(w.requests.length,providerCalls);
    if(out)await writeFile(path.join(out,'screens.json'),JSON.stringify(results,null,2),{flag:'wx'});
    console.log(JSON.stringify({synthetic:!!args.synthetic,verified:results.length,reloaded:results.length,faceOnly:results.filter(x=>x.face_only).length,
      outfits:Object.fromEntries(Object.entries(Object.groupBy(results,x=>x.outfit)).map(([k,v])=>[k,v.length])),modelCalls:0,manifest:out?path.join(out,'screens.json'):null}));
  }finally{
    await browser.close();
    for(const close of cleanup.reverse())await close();
  }
}
await verify();
