#!/usr/bin/env node
// Click-through journeys (2026-11-23, owner: fewer UI bugs). Real player paths in Edge on the
// SANDBOX (a copy of the world, mock AI, never the live server), at two desktop window widths.
// After every step: the consistency checks (/api/play/invariants), browser console errors and page
// errors. Ideas after Covel's e2e rules (MIT): isolated test server, no real model by default,
// refresh / double-click / retry must not submit a turn twice, in wide and narrow windows.
//
//   npm run journeys            (or: node ops/ui-journeys.mjs [--headed] [--only talk])
//
// A step whose button cannot be found is reported as SKIPPED with the selector, not as a pass:
// then the selector here needs updating, or the button really disappeared.
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const origin='http://127.0.0.1:4327';
const argv=process.argv.slice(2),only=argv.includes('--only')?argv[argv.indexOf('--only')+1]:null;
async function sandboxStatus(){try{const r=await fetch(origin+'/api/dev/sandbox-status',{signal:AbortSignal.timeout(2000)});if(!r.ok)return false;const status=await r.json();return status.sandbox===true&&status.ai==='mock';}catch{return false;}}
const api=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json().catch(()=>null)};};
const inputSelector='#play-input';
const sendSelector='#play-form button.primary';
const openTalk=async()=>{
  const {status,data}=await api('/api/play');
  if(status!==200||!data.open_conversation?.id)throw Error('No open scene conversation (HTTP '+status+')');
  return data.open_conversation.id;
};
async function savedTalk(id){
  const {status,data}=await api('/api/play/talk-log/talk/'+id);
  if(status!==200||data?.id!==id||!Array.isArray(data.lines))throw Error('Cannot read saved conversation '+id+' (HTTP '+status+')');
  return data;
}
const playerLines=lines=>lines.filter(line=>line.speaker==='palor');

async function sendOnce(page,text,send){
  const id=await openTalk(),before=playerLines((await savedTalk(id)).lines);
  await page.locator(sendSelector+':enabled').waitFor({timeout:15000});
  await page.locator(inputSelector).fill(text);
  const [response]=await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname==='/api/play/talk'&&r.request().method()==='POST'
      &&r.request().postDataJSON()?.text===text,{timeout:15000}),
    send()
  ]);
  // The streamed response may start while the mock reply and its database transaction are pending.
  const connectionError=await response.finished();
  if(connectionError||!response.ok())throw Error('Send did not finish successfully (HTTP '+response.status()+')');
  await page.locator(sendSelector+':enabled').waitFor({timeout:15000});
  await page.waitForLoadState('networkidle');
  const saved=await savedTalk(id),after=playerLines(saved.lines);
  if(after.length!==before.length+1||after.at(-1)?.text!==text)
    throw Error('Expected one saved Palor line with the submitted text, got '+(after.length-before.length));
  return saved;
}

async function assertTalkResumes(page,saved,text){
  const [response]=await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname===`/api/play/conversations/${saved.id}`
      &&r.request().method()==='GET',{timeout:15000}),
    page.reload()
  ]);
  if(!response.ok()||(await response.json()).id!==saved.id||await openTalk()!==saved.id)
    throw Error('A different conversation opened after refresh');
  await page.locator(sendSelector+':enabled').waitFor({timeout:15000});
  await page.locator('#vn-history').click();
  await page.locator('.vn-history p').filter({hasText:text}).first().waitFor({timeout:5000});
  const reload=await savedTalk(saved.id);
  if(JSON.stringify(reload.lines)!==JSON.stringify(saved.lines))throw Error('The saved transcript changed on refresh');
}

const playReady=async page=>{
  await page.goto(origin+'/#/play');
  await page.locator('#play-input:visible,.vn-stage:visible,.lu-map-wrap:visible,.tm-wrap:visible,.walk-scene:visible').first().waitFor({timeout:20000});
  await page.waitForLoadState('networkidle');
};
async function reachConversation(page){
  // Only an occupied room can host this test. Entrances may redirect into
  // another room and a walker belongs to the street, even with a location ID.
  const tried=new Set();
  for(let attempt=0;attempt<3;attempt++){
    const {status,data}=await api('/api/play');
    if(status!==200)throw Error('Cannot read Play overview (HTTP '+status+')');
    const present=new Set(data.people.filter(p=>!p.street_node_id).map(p=>p.location_id));
    const candidates=data.nodes.filter(n=>n.location_id&&present.has(n.location_id)&&n.placed!==false&&
      !n.passage&&!n.follows&&!n.region&&(!n.origin_id||n.origin_id===n.id)&&!tried.has(n.id)&&
      !(data.open_conversation&&n.id===data.node_id));
    // An arbitrary first room can be an hour away and empty by morning.
    // Ask for the same route as Play and prefer the closest occupied room.
    const minutes={};
    for(let i=0;i<candidates.length;i+=60){
      const to=candidates.slice(i,i+60).map(n=>encodeURIComponent(n.id)).join(',');
      const eta=await api('/api/play/eta?preview=1&neighborhood=1&'+new URLSearchParams({to}));
      if(eta.status!==200)throw Error('Cannot estimate travel time (HTTP '+eta.status+')');
      Object.assign(minutes,eta.data.minutes);
    }
    const target=candidates.filter(n=>Number.isFinite(minutes[n.id])).sort((a,b)=>minutes[a.id]-minutes[b.id])[0];
    if(!target)throw Error('No occupied destination for the conversation test');
    tried.add(target.id);
    const trip=await api('/api/play/travel',{node_id:target.id,neighborhood:true});
    if(trip.status!==200)throw Error('Could not travel to the conversation (HTTP '+trip.status+')');
    // A scheduled departure or street encounter may have changed the scene
    // during travel. Only retry fixture selection, never a click or message.
    if(!trip.data.node?.location_id||!trip.data.people?.length)continue;
    await playReady(page);
    return;
  }
  throw Error('Could not reach an occupied room after three trips');
}
export const JOURNEYS=[
  {id:'open-play',steps:[
    {name:'open or resume Play',run:playReady}]},
  {id:'travel',steps:[
    {name:'open Play',run:playReady},
    {name:'open world map from current screen',run:async page=>{
      if(await page.locator('#play-input').isVisible())await page.keyboard.press('Escape');
      await page.locator('.play-top [data-play-mode=map]').click({timeout:6000});
      await page.locator('.lu-map-wrap').waitFor({timeout:7000});
    }},
    {name:'open a real town marker without travel',run:async page=>{
      const start=(await api('/api/play/map-presence')).data;
      let departures=0;
      page.on('request',r=>{if(new URL(r.url()).pathname==='/api/play/travel'&&r.method()==='POST')departures++;});
      const pin=page.locator('.lu-map [data-play-town]:visible,.world-ribbon:visible').first();
      await pin.press('Enter',{timeout:6000});
      await page.locator('.map-looking .map-photo-layer:visible').first().waitFor({timeout:12000});
      if(departures||start.node_id!==(await api('/api/play/map-presence')).data.node_id)throw Error('Preview moved Palor');
    }}]},
  {id:'talk',steps:[
    {name:'go where someone is',run:reachConversation},
    {name:'open a talk',run:async page=>{
      if(!await page.locator(inputSelector).isVisible()){
        await page.locator('[data-play-talk]:visible,[data-arrival-talk]:visible').first().click({timeout:10000});
        const [opened]=await Promise.all([
          page.waitForResponse(r=>new URL(r.url()).pathname==='/api/play/talk'&&r.request().method()==='POST'
            &&r.request().postDataJSON()?.opener===true,{timeout:15000}),
          page.locator('[data-card-talk]:enabled').click({timeout:5000})
        ]);
        if(await opened.finished()||!opened.ok())throw Error('Opening talk did not finish (HTTP '+opened.status()+')');
        const final=(await opened.text()).trim().split('\n').map(line=>JSON.parse(line)).find(line=>line.done||line.error);
        if(final?.error)throw Error('Opening talk failed (status '+final.status+')');
        if(final?.done&&final.done.status!=='open')throw Error('New conversation status '+final.done.status);
      }
      await page.locator(sendSelector+':enabled').waitFor({timeout:15000});
      await openTalk();
    }},
    {name:'say something',selector:inputSelector,run:async(page,el)=>{
      await sendOnce(page,'Szia, mi újság?',()=>el.press('Enter'));
    }},
    {name:'refresh mid-talk: the talk resumes, nothing is sent twice',run:async page=>{
      await assertTalkResumes(page,await savedTalk(await openTalk()),'Szia, mi újság?');
    }},
    {name:'double-click send: one saved player line survives refresh',selector:inputSelector,run:async page=>{
      const text='Egyszer mondom.';
      const saved=await sendOnce(page,text,async()=>{
        const button=page.locator(sendSelector);
        await button.scrollIntoViewIfNeeded();
        const box=await button.boundingBox();
        if(!box)throw Error('Send button is not visible');
        await page.mouse.dblclick(box.x+box.width/2,box.y+box.height/2);
      });
      await assertTalkResumes(page,saved,text);
    }},
    {name:'end the talk',run:async page=>{
      const id=await openTalk();
      const [response]=await Promise.all([
        page.waitForResponse(r=>new URL(r.url()).pathname===`/api/play/conversations/${id}/end`&&r.request().method()==='POST'),
        page.locator('#play-end').click()
      ]);
      if(!response.ok()||await response.finished()||(await savedTalk(id)).status!=='closed')throw Error('The conversation was not saved as closed');
    }}]},
  {id:'wait',steps:[
    {name:'open Play',run:async page=>{await page.goto(origin+'/#/play');await page.waitForLoadState('networkidle');}},
    {name:'wait one day part',selector:'[data-play-wait=next_slot]',open:'.play-wait-menu summary',run:async(page,el)=>{await el.click();await page.waitForLoadState('networkidle');}}]}
];

async function main(){
  const journeys=argv.includes('--only')?JOURNEYS.filter(j=>j.id===only):JOURNEYS;
  if(!journeys.length)throw Error('Choose a journey with --only '+JOURNEYS.map(j=>j.id).join(' | '));
  let sandbox,browser;const report={started:new Date().toISOString(),results:[]};
  try{
    if(!await sandboxStatus()){
      if(await fetch(origin,{signal:AbortSignal.timeout(2000)}).then(()=>true).catch(()=>false))throw Error('Port 4327 is occupied by an unverified process. Stop it first.');
      sandbox=spawn(process.execPath,[fileURLToPath(new URL('./sandbox.mjs',import.meta.url)),'--seed','42'],{stdio:['ignore','inherit','inherit','ipc'],windowsHide:true});
      for(let n=0;n<120&&!await sandboxStatus();n++){if(sandbox.exitCode!==null)throw Error('Sandbox startup failed.');await new Promise(r=>setTimeout(r,500));}
      if(!await sandboxStatus())throw Error('Sandbox did not become ready within 60 seconds.');
    }
    let pw;try{pw=await import('playwright-core');}catch{pw=await import(pathToFileURL(process.env.LU_PLAYWRIGHT_CORE||path.join(process.env.USERPROFILE||'','.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs')).href);}
    browser=await pw.chromium.launch({channel:'msedge',headless:!argv.includes('--headed')});
    const out=path.join(process.env.LOCALAPPDATA||'.', 'LivingUniverse','ui-journeys',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(out,{recursive:true});
    for(const [width,height,label] of [[1366,800,'desktop'],[899,800,'narrow']])for(const j of journeys){
      const page=await browser.newPage({viewport:{width,height}});const errors=[];
      await page.addInitScript(()=>{try{localStorage.setItem('lu-play-tour-v1','done');}catch{}});
      page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,300));});
      page.on('response',r=>{if(r.status()===404)errors.push('404: '+r.url().slice(0,160));});page.on('pageerror',e=>errors.push('page: '+String(e.message).slice(0,300)));
      const res={journey:j.id,screen:label,steps:[]};
      for(const step of j.steps){
        let outcome='ok';
        try{
          let el=null;if(step.selector){el=page.locator(step.selector).first();if(step.open)await page.locator(step.open).first().click().catch(()=>{});if(!await el.count()||!await el.isVisible().catch(()=>false)){res.steps.push({step:step.name,outcome:'SKIPPED: not found '+step.selector});continue;}}
          const r=await step.run(page,el);if(typeof r==='string')outcome=r;
        }catch(e){outcome='FAIL: '+String(e.message).split('\n')[0].slice(0,300);}
        const inv=(await api('/api/play/invariants')).data;
        if(inv&&!inv.ok)outcome=(outcome==='ok'?'FAIL':outcome)+' | rule breaks: '+inv.errors.map(e=>e.code+' '+e.text).join('; ');
        if(errors.length){outcome=(outcome==='ok'?'FAIL':outcome)+' | browser errors: '+errors.join(' / ');errors.length=0;}
        if(outcome.startsWith('FAIL'))await page.screenshot({path:path.join(out,`${label}-${j.id}-${res.steps.length+1}.png`)}).catch(()=>{});
        res.steps.push({step:step.name,outcome});
        if(outcome.startsWith('FAIL'))break;
      }
      report.results.push(res);await page.close();
      console.log(`${label} ${j.id}: ${res.steps.map(s=>s.outcome==='ok'?'✓':s.outcome.startsWith('SKIPPED')?'–':'✗').join('')}`);
    }
    await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1));
    const fails=report.results.flatMap(r=>r.steps.filter(s=>s.outcome.startsWith('FAIL')).map(s=>`${r.screen} ${r.journey} / ${s.step}: ${s.outcome}`));
    const skips=report.results.flatMap(r=>r.steps.filter(s=>s.outcome.startsWith('SKIPPED')).map(s=>`${r.screen} ${r.journey} / ${s.step}: ${s.outcome}`));
    console.log(`\n${fails.length} failed, ${skips.length} skipped.\n${[...fails,...skips].join('\n')}\nReport and failure screenshots: ${out}`);
    if(fails.length)process.exitCode=1;
  }finally{await browser?.close().catch(()=>{});if(sandbox?.connected)sandbox.send('sandbox-stop');}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error('Journeys stopped: '+e.message);process.exitCode=1;});
