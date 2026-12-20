// Read-only presentation check: real cast/media, simulated night clock, no game writes.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
const origin='http://127.0.0.1:4317';
const get=async p=>{const r=await fetch(origin+p);assert.ok(r.ok);return r.json();};
const world=await get('/api/play');
const place=await get('/api/play/place/6f7d92ea-4a9c-457b-948b-d06f15288828');
if(process.argv.includes('--activities')){
 const db=new DatabaseSync(path.join(process.env.LOCALAPPDATA,'LivingUniverse/desktop-catalogue/universe.sqlite'),{readOnly:true});
 const actors=[['3a670664-ca93-4226-b091-2a1803596f22','Réti Soma','A törölközőn napozik és pihen.'],['8da1d0a9-0477-427e-a055-a054cfa0fceb','Deák Zoltán','Úszás után jön ki a vízből.']];
 place.people=[...place.people.slice(0,2),...actors.map(([id,name,activity])=>({id,name,activity,beach_outfit:'intimate',sprites:[],sprites_intimate:[],room_poses:db.prepare("SELECT id,expression,width,height,outfit,updated_at FROM character_sprites WHERE character_id=? AND missing=0 AND outfit='room_pose'").all(id)}))];db.close();
}
assert.equal(place.image_id,'52cd299b-290f-4e15-95d8-06e709dcb939');
const night='/api/play/night-art/'+place.image_sha256;
assert.ok((await fetch(origin+night)).ok);
const pw=await import(pathToFileURL(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs')));
const browser=await pw.chromium.launch({channel:'msedge',headless:true});
const out=path.join(process.env.LOCALAPPDATA,'LivingUniverse/ui-shots/gardony-background'+(process.argv.includes('--activities')?'-activities':''));
await mkdir(out,{recursive:true});
try{
 for(const [width,height] of [[1600,1000],[899,800]])for(const slot of [1,3]){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.origin!==origin||!['GET','HEAD'].includes(r.method()))return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="hu"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css"></head><body><main><div id="content"></div></main><dialog id="dialog"><div id="dialog-content"></div></dialog><div id="toast"></div></body></html>'});
   return route.continue();
  });
  await page.goto(origin);
  await page.evaluate(async({world,place,slot,night})=>{
   localStorage.setItem('lu-play-tour-v1','done');sessionStorage.removeItem('lu-play-conversation');
   const {installPlayUI}=await import('/play.js');
   const overview={...world,node_id:place.node.id,open_conversation:null,clock:{...world.clock,slot_index:slot}};
   const room={...place,night_image:slot===3?night:null};
   const ui=installPlayUI({$:s=>document.querySelector(s),$$:s=>[...document.querySelectorAll(s)],esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),toast(){},exit(){},api:async(route,body)=>{
    if(body)throw Error('Blocked write '+route);
    if(route.startsWith('/api/play?')||route==='/api/play')return overview;
    if(route.startsWith('/api/play/place/'))return room;
    if(route==='/api/play/settings')return {auto_scene:false,text_speed:'instant'};
    if(route.startsWith('/api/play/eta'))return {minutes:{}};
    return {};
   }});await ui.render(document.querySelector('#content'));
  },{world,place,slot,night});

  await page.waitForFunction(()=>document.querySelector('.vn-panorama .vn-bg-current')?.naturalWidth>0&&[...document.querySelectorAll('.vn-stage [data-sprite]')].length>0&&[...document.querySelectorAll('.vn-stage [data-sprite]')].every(i=>i.naturalWidth>0));
  const geometry=await page.locator('.vn-stage .vn-figure').evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().bottom,h:e.getBoundingClientRect().height})));
  assert.equal(new Set(geometry.map(p=>p.x.toFixed(1))).size,geometry.length);
  assert.deepEqual(errors,[]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:path.join(out,`${width}-${slot===3?'night':'day'}.png`),fullPage:true});
  console.log(JSON.stringify({width,slot,figures:geometry.length,out}));await page.close();
 }
}finally{await browser.close();}
