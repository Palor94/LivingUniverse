// Read-only browser check using the current room's existing media and synthetic conversation.
// Every write/external browser request is intercepted. No live talk/model is invoked.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const origin='http://127.0.0.1:4317';
const get=async route=>{const r=await fetch(origin+route);assert.ok(r.ok,route);return r.json();};
const world=await get('/api/play');
let place=await get('/api/play/place/'+encodeURIComponent(world.node_id));
let person=place.people.find(p=>p.sprites?.length&&p.sprites_shirtless?.length);
if(!person){
 const actor=world.people.find(p=>p.name==='Solti Márk'&&p.location_id);
 const node=world.nodes.find(n=>n.location_id===actor?.location_id);
 if(node){const source=await get('/api/play/place/'+encodeURIComponent(node.id));person=source.people.find(p=>p.id===actor.id&&p.sprites?.length&&p.sprites_shirtless?.length);}
 const livingRoom=world.nodes.find(n=>n.name==='Székesfehérvár - Márk lakása - Nappali');
 if(livingRoom)place=await get('/api/play/place/'+encodeURIComponent(livingRoom.id));
 world.node_id=place.node.id;
}
assert.ok(person,'Current room needs an actor with dressed and shirtless rows for this media check.');
const pw=await import(pathToFileURL(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs')));
const browser=await pw.chromium.launch({channel:'msedge',headless:true});
const out=path.join(process.env.LOCALAPPDATA,'LivingUniverse','ui-shots','closeup-'+new Date().toISOString().replace(/[:.]/g,'-'));
await mkdir(out,{recursive:true});const report=[];
try{
 for(const [width,height] of [[1366,800],[899,800]]){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),errors=[],blocked=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.origin!==origin){blocked.push(u.pathname);return route.abort();}
   if(r.method()!=='GET'&&r.method()!=='HEAD'){blocked.push(u.pathname);return route.fulfill({status:409,json:{error:'Read-only browser check'}});}
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="hu"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css"></head><body><main><div id="content"></div></main><dialog id="dialog"><div id="dialog-content"></div></dialog><div id="toast"></div></body></html>'});
   if(!process.argv.includes('--served')&&/^\/[a-z0-9-]+\.(?:js|css)$/.test(u.pathname))return route.fulfill({path:fileURLToPath(new URL('../app/public'+u.pathname,import.meta.url))});
   return route.continue();
  });
  await page.goto(origin);
  await page.evaluate(async({world,place,person})=>{
   localStorage.setItem('lu-play-tour-v1','done');sessionStorage.removeItem('lu-play-conversation');
   const {installPlayUI}=await import('/play.js');
   const talk={id:'fixture-closeup',status:'open',mode:'chat',channel:'in_person',location_id:place.node.location_id,character:person,mood:'mosoly',lines:[{id:'one',speaker:'palor',text:'Hogy telt a napod?'},{id:'two',speaker:'character',speaker_id:person.id,text:'Jó, hogy benéztél. Ülj le, beszélgessünk egy kicsit.',beat:'talk'}],choices:['Leülök melléd.','Mesélj, mi történt ma?'],clothing:{people:[]}};
   const overview={...world,people:[person],open_conversation:{id:talk.id,character_id:person.id},items:[]};
   const room={...place,people:[{...person,activity:'Itt áll.'}],today:[],solo_activities:[]};
   const fixtureSettings={auto_scene:false,text_speed:'instant',talk_view:'chat'};
   let ui;const host=document.querySelector('#content');
   const mount=async()=>{ui?.leave();ui=installPlayUI({$:s=>document.querySelector(s),$$:s=>[...document.querySelectorAll(s)],esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),toast(){},exit(){},api:async(route,body)=>{
    if(body)throw Error('Fixture blocked write: '+route);
    if(route.startsWith('/api/play?')||route==='/api/play')return overview;
    if(route.startsWith('/api/play/place/'))return room;
    if(route.startsWith('/api/play/conversations/'))return talk;
    if(route==='/api/play/settings')return fixtureSettings;
    if(route.startsWith('/api/play/eta'))return {minutes:{}};
    return {};
   }});await ui.render(host);};
   window.closeupFixture={talk,person,room,overview,mount,settings:fixtureSettings,refresh:()=>ui.render(host,{reuse:true}),change:async bare=>{talk.clothing.people=[{id:person.id,name:person.name,coverage:{upper_body:bare?'bare':'covered'},items:[{id:'shirt',slot:'top',name:'póló',state:bare?'removed':'worn'}]}];await ui.render(host,{reuse:true});}};
   await mount();
  },{world,place,person});
  const loaded=()=>page.waitForFunction(()=>[...document.querySelectorAll('.vn-stage [data-sprite]')].length>0&&[...document.querySelectorAll('.vn-stage [data-sprite]')].every(i=>i.naturalWidth>0));
  const shot=async name=>{await loaded();await page.screenshot({animations:'disabled',path:path.join(out,name+'-'+width+'.png')});};
  await shot('dressed');
  const dressed=await page.locator('.vn-stage [data-sprite]').getAttribute('data-sprite');
  assert.equal(await page.locator('#vn-talk-view,.vn-chat-feed').count(),0);
  await page.evaluate(async()=>{const f=window.closeupFixture;f.talk.mood='alap';await f.refresh();});await loaded();
  assert.notEqual(await page.locator('.vn-stage [data-sprite]').getAttribute('data-sprite'),dressed,'expression follows the accepted response');
  await page.evaluate(async()=>{const f=window.closeupFixture;f.talk.mood='mosoly';await f.refresh();});await loaded();
  await page.locator('#play-input').fill('Megmaradó piszkozat.\nMásodik sor.');
  await page.evaluate(()=>window.closeupFixture.change(true));await shot('shirtless');
  const shirtless=await page.locator('.vn-stage [data-sprite]').getAttribute('data-sprite');assert.notEqual(dressed,shirtless);
  assert.equal(await page.locator('#play-input').inputValue(),'Megmaradó piszkozat.\nMásodik sor.');
  await page.evaluate(()=>window.closeupFixture.change(false));await loaded();assert.equal(await page.locator('.vn-stage [data-sprite]').getAttribute('data-sprite'),dressed);
  // Real saved pose selection, with only the fixture actor narrating his action.
  await page.evaluate(async()=>{const f=window.closeupFixture;f.talk.lines.push({speaker:'character',speaker_id:f.person.id,text:'*Leülök a kanapéra.*',beat:'talk'});await f.refresh();});
  await shot('seated');assert.ok(await page.locator('.vn-dialog').evaluate(e=>e.getBoundingClientRect().width>=e.closest('.vn').clientWidth-2));const pose=await page.locator('.vn-stage [data-sprite]').getAttribute('data-room-pose');
  // Matching photos retain one shared bubble/composer area, without a chat sidebar.
  await page.evaluate(async()=>{const f=window.closeupFixture;f.settings.auto_scene=true;f.talk.lines.at(-1).scene={media_id:f.room.image_id,kind:'image',level:'non_intimate',scene_match:true};await f.refresh();});
  await page.locator('.vn-photo-subject').waitFor();await page.waitForFunction(()=>document.querySelector('.vn-photo-subject')?.naturalWidth>0);
  assert.equal(await page.locator('.vn-chat,.vn-chat-feed').count(),0);assert.ok(await page.locator('.vn-say').isVisible());
  await page.screenshot({animations:'disabled',path:path.join(out,'photo-'+width+'.png')});
  await page.evaluate(()=>window.closeupFixture.change(true));assert.equal(await page.locator('.vn-photo').count(),0,'a stale photo cannot conceal the clothing change');
  await page.evaluate(async()=>{const f=window.closeupFixture;f.settings.auto_scene=false;delete f.talk.lines.at(-1).scene;await f.refresh();});
  // Long reply and a growing draft must leave the face area and all controls reachable.
  await page.evaluate(async()=>{const f=window.closeupFixture;f.talk.lines.at(-1).text='Hosszabb próbamondat a görgethető buborékhoz. '.repeat(65);await f.refresh();});
  await page.locator('#play-input').fill('Egy\nKettő\nHárom\nNégy\nÖt');await shot('long-reply');
  const geometry=await page.evaluate(()=>{
   const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};};
   return {scene:rect('.vn'),stage:rect('.vn-stage'),dialog:rect('.vn-dialog'),form:rect('.vn-form'),image:rect('.vn-stage [data-sprite]'),overflow:document.documentElement.scrollWidth-innerWidth};
  });
  assert.ok(geometry.scene.bottom<=height+1);assert.ok(Math.abs(geometry.stage.bottom-geometry.form.top)<=2,'avatar ends at the composer');assert.ok(geometry.stage.bottom>geometry.dialog.top+20,'avatar continues behind bubbles');assert.ok(geometry.stage.height>=100);assert.ok(geometry.form.bottom<=geometry.scene.bottom+1,'composer remains visible');assert.ok(geometry.image.top>=geometry.scene.top);assert.ok(geometry.overflow<=1);
  await page.keyboard.press('Escape');assert.equal(await page.locator('.vn-closeup').count(),0);await page.locator('#play-talk-back').click();assert.equal(await page.locator('.vn-closeup').count(),1);
  await page.locator('#vn-history').click();assert.ok(await page.locator('.vn-history').isVisible());await page.keyboard.press('Escape');
  await page.evaluate(async()=>{const f=window.closeupFixture;f.talk.status='closed';await f.refresh();});assert.equal(await page.locator('.vn-closeup').count(),0);
  // Synthetic second actor with the same fixture imagery: checks cast geometry, not identity.
  await page.evaluate(async()=>{const f=window.closeupFixture;const second={...f.person,id:'fixture-second',name:'Teszt résztvevő'};f.talk.status='open';f.talk.mode='group';f.talk.participants=[f.person,second];f.room.people.push(second);f.overview.people.push(second);f.talk.lines=[{speaker:'palor',text:'Hogy vagytok?'},{speaker:'character',speaker_id:second.id,speaker_name:second.name,text:'Örülünk, hogy itt vagy.'}];await f.mount();});
  await shot('group');assert.equal(await page.locator('.vn-stage [data-play-talk]').count(),2);
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  report.push({width,height,dressed,shirtless,pose,geometry,errors,blocked});await page.close();
 }
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log('Closeup checks passed: '+out);
}finally{await browser.close();}
