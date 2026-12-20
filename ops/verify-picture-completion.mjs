// node ops/verify-picture-completion.mjs
// A disposable loopback Play instance. Exercise the real order form, SSE and
// scene display with synthetic files and no external model or image requests.
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,realpath,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {databaseIdentity} from '../app/character-edit.mjs';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {syntheticReferencePng} from '../tests/generation-reference-fixture.mjs';

const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(process.env.LU_PLAYWRIGHT_CORE||
  path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
const browser=await chromium.launch({channel:'msedge',headless:true});

async function check(mode,viewport){
  const tmp=await realpath(os.tmpdir()),base=await mkdtemp(path.join(tmp,'lu-photo-qa-'));
  const root=path.join(base,'media'),dataDir=path.join(base,'data'),gate=Promise.withResolvers();
  const calls={quote:0,generate:0},errors=[],posts=[],events=[];
  let page,app,origin,step='bootstrap',lostReads=0;
  try{
    await mkdir(root);await mkdir(dataDir);
    const output=syntheticReferencePng(17);
    app=await createApp({root,dataDir,privateAccess:null,grokConfig:null,anatomyCheck:false,anatomyRepair:false,sceneReview:false,
      mcpWrites:{enabled:true,token:randomBytes(32).toString('hex'),origin:'https://synthetic.example.ts.net',
        login:'fixture@example.test',approval_mode:'trusted',database_id:databaseIdentity(path.join(dataDir,'universe.sqlite'))},
      imageGeneration:{providers:{sogni:{enabled:true,model:'seedream-5-5-uncensored'}}},
      worldProvider:createMockProvider(()=>({
        reply:'Szia! Melyik könyvet választottad?',beat:'talk',spark:0,choices:['Mutatom.','A regényt.','Még nézelődöm.'],
        scene:'Two adult men discuss a book at a café.',refused:false
      })),
      worldClock:()=>new Date('2026-11-12T10:00:00'),
      generationTestOptions:{env:{SOGNI_API_KEY:'synthetic'},availability:async()=>'local',saveRetryMs:[],resumeDelayMs:null,
        estimate:async()=>{calls.quote++;return {source:'sogni',capacity_units:1,spark:1,usd:.01};},
        generate:async({manifest,references})=>{
          calls.generate++;
          assert.equal(manifest.n,1);assert.equal(manifest.play_target.target,'snapshot');
          assert.ok(references.length>=2);
          await gate.promise;return {bytes:output,request_id:'fixture'};
        }}});
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    origin='http://127.0.0.1:'+app.server.address().port;
    const one=(sql,...args)=>app.db.prepare(sql).get(...args),run=(sql,...args)=>app.db.prepare(sql).run(...args);
    const call=async(route,body)=>{
      const response=await fetch(origin+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
      const data=await response.json();assert.ok(response.ok,route+' '+JSON.stringify(data));return data;
    };
    const person=async(name,seed)=>{
      const c=await call('/api/characters',{name,gender:'férfi'}),id=randomUUID(),file=seed+'.png';
      run('INSERT INTO application_settings(key,value) VALUES(?,?)','ghost:character:'+c.id,JSON.stringify({
        version:1,history:[],proposals:[],values:{speech:{value:'Halkan beszél.',kind:'fact',source:'fixture',visibility:'public'}}}));
      const bytes=syntheticReferencePng(seed),sha256=createHash('sha256').update(bytes).digest('hex'),at=new Date().toISOString();
      await writeFile(path.join(root,file),bytes);
      run("INSERT INTO media VALUES(?,?,'','image',?,?,?)",id,file,bytes.length,at,at);
      run('INSERT INTO depictions VALUES(?,?)',id,c.id);
      run('INSERT INTO canon VALUES(?,?,NULL,?,?,?,?)',randomUUID(),c.id,'',JSON.stringify([{media_id:id,sha256,role:'face'}]),'Test fixture',at);
      return c.id;
    };
    await person('Palor',1);const cid=await person('Teszt Péter',2);
    const town=await call('/api/locations',{name:'Próba',kind:'tag'});
    const cafe=await call('/api/locations',{name:'Teszt kávézó',kind:'tag'});
    await call('/api/world-engine/places',{character_id:cid,location_id:cafe.id,role:'home'});
    const nodes=[town,cafe].map((loc,i)=>({id:i?'cafe':'town',name:loc.name,kind:'place',
      parent_id:i?'town':null,source_id:loc.id,placed:true,archived:false,order:i}));
    await writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',
      revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes}}]}));
    await call('/api/play/travel',{node_id:'cafe'});
    await call('/api/play/settings',{quick_send:false,auto_scene:true,text_speed:'instant'});
    const talk=await call('/api/play/talk',{character_id:cid,channel:'in_person',text:'Szia! Beszélgessünk a könyvről.'});
    const lineId=talk.lines.at(-1).id;
    assert.equal(talk.status,'open');assert.ok(lineId);
    const enter=async()=>{
      page=await browser.newPage({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
      page.setDefaultTimeout(12000);
      page.on('pageerror',e=>errors.push(e.message));
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      cdp.on('Network.eventSourceMessageReceived',e=>events.push(e.data));
      await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
      await page.route('**/*',route=>{
        const request=route.request(),url=new URL(request.url());
        if(url.origin!==origin)return route.abort();
        if(mode==='poll'&&url.pathname.endsWith('/events'))return route.abort('connectionfailed');
        // Lose the first completed status response after the one-shot notification,
        // or the first regular poll when the event stream is unavailable.
        const status=url.pathname.match(/^\/api\/play\/picture-orders\/([a-f0-9-]{36})$/);
        if(request.method()==='GET'&&status&&!lostReads&&(mode==='poll'||
            mode==='sse'&&app.playImageWorker.view(status[1]).status==='placed')){
          lostReads++;return route.abort('connectionfailed');
        }
        if(request.method()==='POST'&&url.pathname.startsWith('/api/play/picture-orders'))posts.push(url.pathname.split('/').at(-1));
        return route.continue();
      });
      page.on('response',response=>{
        if(response.status()>=400&&response.url().includes('/api/play/picture-orders'))errors.push([response.status(),response.url()]);
      });
      await page.goto(origin+'/#/play');
      await page.locator('#vn-snapshot').waitFor();
    };
    step='enter Play';
    await enter();
    const draft='A következő gondolatom';
    await page.locator('#play-input').fill(draft);
    step='submit snapshot';
    await page.locator('#vn-snapshot').click();
    const form=page.locator('dialog[open] [data-form]');
    assert.equal(await form.locator('[data-count]').inputValue(),'1');
    const [execute,stream]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/execute')),
      mode==='poll'?page.waitForRequest(r=>r.url().endsWith('/events')):page.waitForResponse(r=>r.url().endsWith('/events')),
      form.locator('button.primary').click()
    ]);
    assert.ok(execute.ok());const order=await execute.json();
    assert.equal(order.finishing,true);assert.equal(order.brief.line_id,lineId);
    if(mode!=='poll')assert.match(stream.headers()['content-type'],/^text\/event-stream/);
    assert.equal(calls.generate,1);
    step='minimize and leave pending';
    const tray=page.locator('.picture-mini-open');
    await tray.waitFor();await tray.click();
    await page.locator('dialog[open] [data-close]').click();
    await tray.waitFor();
    assert.equal(await page.locator('dialog.asset-generation-dialog[open]').count(),0);
    if(mode==='reopen')await page.close();
    step='server completion';
    const start=performance.now();
    gate.resolve();await app.playImageWorker.settle();
    const saved=app.playImageWorker.view(order.run_id);
    assert.equal(saved.status,'placed',JSON.stringify({code:saved.error_code,plan:saved.plan.status,error:saved.plan.error_detail}));
    const linked=one('SELECT media_id,display_json FROM play_line_scene WHERE line_id=?',lineId);
    assert.equal(JSON.parse(linked.display_json).run_id,order.run_id);
    assert.equal(one("SELECT count(*) n FROM play_inserts WHERE kind='scene'").n,1);
    assert.equal(one('SELECT count(*) n FROM play_line_scene WHERE media_id=?',linked.media_id).n,1);
    step='decode and display';
    if(mode==='reopen')await enter();
    await page.waitForFunction(mid=>{
      const img=document.querySelector('.vn-photo-subject');
      return img?.naturalWidth>0&&img.getBoundingClientRect().width>0&&img.currentSrc.includes(mid);
    },linked.media_id);
    const displayMs=Math.round(performance.now()-start);
    if(mode!=='reopen'){
      assert.equal(await page.locator('#play-input').inputValue(),draft);
      await page.keyboard.press('F9');
      const visible=page.locator('.pdbg-table tr').filter({hasText:'Kattintástól az első látható képig'});
      await visible.waitFor({state:'visible'});
      assert.match(await visible.locator('td').innerText(),/^\d+,\d{2} s$/);
      await page.keyboard.press('F9');
    }
    await page.locator('.picture-mini-open').waitFor({state:'detached'});
    assert.deepEqual(posts,['picture-orders','estimate','approve','execute']);
    assert.deepEqual(calls,{quote:1,generate:1});
    assert.deepEqual(events,mode==='sse'?['ready']:[]);
    assert.equal(lostReads,mode==='reopen'?0:1);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({mode,viewport,displayMs,calls,events,lostReads,attached:1,visible:true}));
  }catch(error){
    console.error({mode,step,calls,posts,events,errors,dialog:page&&!page.isClosed()?await page.locator('[data-error]').allTextContents():[]});
    throw error;
  }finally{
    gate.resolve();await page?.close();await app?.close();
    assert.equal(path.dirname(await realpath(base)),tmp);
    assert.ok(path.basename(base).startsWith('lu-photo-qa-'));
    await rm(base,{recursive:true,force:true,maxRetries:3});
  }
}

try{
  await check('sse',{width:1366,height:768});
  await check('reopen',{width:1440,height:900});
  await check('poll',{width:1200,height:760});
}finally{await browser.close();}
