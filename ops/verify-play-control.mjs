// Real Play in desktop Edge, isolated SQLite and media, counting mock provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createMockProvider} from '../app/world-ai.mjs';
import {party} from '../tests/helpers/room-life.mjs';

for(const group of [false,true])test('Scene control in '+(group?'a group':'a pair'),async t=>{
  const w=await party(t);
  let speaker=w.b;
  if(group)w.opts.worldProvider.complete=createMockProvider(req=>{
    w.requests.push(req);
    return {replies:[{name:speaker.name,text:w.requests.length===1?'*Levetkőzöm.*':'*Közelebb lépek.*'}],beat:'undress'};
  }).complete;
  const chat=group?await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]})
    :await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'Közelebb?'});
  const initial=w.requests.length;
  assert.ok(group?chat.intimate_now:chat.mode==='intimate');
  const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(
    process.env.LU_PLAYWRIGHT_CORE||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  t.after(()=>browser.close());
  const errors=[],origin='http://127.0.0.1:'+w.app.server.address().port;
  const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
  const selector='[data-scene-control]',mode=page.locator(selector),input=page.locator('#play-input');
  const lead=page.locator('[data-initiative="lead"]');
  const pace=action=>page.locator('[data-'+(group?'group-':'')+'pace="'+action+'"]');
  const address=person=>page.locator('[data-group-address="'+person.id+'"]');
  const draft='Ezt még nem küldtem el.';
  const save=async(value,expected,person=null)=>{
    const result=page.waitForResponse(r=>r.url().endsWith('/conversations/'+chat.id+'/control'));
    await mode.selectOption(value);
    const r=await result;
    assert.equal(r.status(),200);
    assert.deepEqual(await r.json(),{control_mode:expected,control_leader_id:person?.id??null});
    await page.waitForSelector(selector+':enabled');
    assert.equal(await mode.inputValue(),expected);
    assert.equal(await input.inputValue(),draft);
  };
  try{
    await page.goto(origin+'/#/play');
    assert.equal(await mode.inputValue(),'mutual');
    await input.fill(draft);
    // Simulate another open window changing the mode, without a new line.
    await w.call('/api/play/conversations/'+chat.id+'/control',{mode:'player',expected_line_id:chat.lines.at(-1).id,
      expected_mode:'mutual',expected_leader_id:null});
    const stale=page.waitForResponse(r=>r.url().endsWith('/conversations/'+chat.id+'/control'));
    await mode.selectOption('partner');
    assert.equal((await stale).status(),409);
    await page.waitForSelector(selector+':enabled:has(option[value="player"]:checked)');
    assert.equal(await input.inputValue(),draft);
    await save('mutual','mutual');
    await save('player','player');
    assert.match(await lead.innerText(),/Egy körre/);
    await save('partner','partner');
    if(group){
      await address(w.a).click();
      await save('picked','partner',w.a);
      await address(w.b).click();
      await save('picked','partner',w.b);
      await save('all','partner');
      assert.equal(await lead.innerText(),'Ők folytatják');
      await address(w.b).click();
      await save('picked','partner',w.b);
    }
    await page.reload();
    assert.equal(await mode.inputValue(),'partner');
    assert.equal(await lead.innerText(),group?w.b.name+' folytatja':'Ő folytatja');
    assert.equal(w.requests.length,initial);
    for(const [width,height] of [[1440,900],[1366,768],[1024,576]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const visible=await page.locator('.vn-exchange').evaluate(node=>{
        const area=node.getBoundingClientRect(),line=node.querySelector('.vn-say').getBoundingClientRect();
        return line.top>=area.top-1&&line.bottom<=area.bottom+1;
      });
      assert.ok(visible,'short reply clipped at '+width+'×'+height);
      for(const node of [mode,lead,input,pace('slower'),pace('stop'),...(group?[address(w.b)]:[])]){
        const box=await node.boundingBox();
        assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,
          JSON.stringify({node:String(node),box,width,height}));
        await node.click({trial:true,timeout:1800});
      }
    }
    await input.fill(draft);
    const route=origin+'/api/play/'+(group?'group-talk':'talk');
    const step=page.waitForRequest(r=>r.method()==='POST'&&r.url()===route&&r.postDataJSON()?.initiative==='lead');
    await lead.click();
    const posted=(await step).postDataJSON();
    assert.equal(posted.leader_id,group?w.b.id:undefined);
    assert.equal(posted.text,undefined);
    await mode.waitFor();
    assert.equal(await input.inputValue(),draft);
    assert.equal(w.requests.length,initial+1);
    // The chosen speaker only gets the first step of a bounded sequence.
    // The second belongs to the saved partner, without changing the mode.
    const sequenceStep=number=>page.waitForRequest(r=>r.method()==='POST'&&r.url()===route&&
      r.postDataJSON()?.scene_step?.number===number);
    if(group){
      await address(w.a).click();
      assert.equal(await lead.innerText(),w.a.name+' folytatja');
      speaker=w.a;
    }
    await page.locator('.vn-sequence summary').filter({hasText:'Önálló folytatás'}).click();
    const first=sequenceStep(1);
    await page.locator('[data-count="3"]').click();
    assert.equal((await first).postDataJSON().leader_id,group?w.a.id:undefined);
    await mode.waitFor();
    if(group){
      speaker=w.b;
      const second=sequenceStep(2);
      assert.equal(await address(w.a).getAttribute('aria-pressed'),'false');
      assert.equal(await lead.innerText(),w.b.name+' folytatja');
      assert.equal((await second).postDataJSON().leader_id,w.b.id);
      await mode.waitFor();
    }
    // A manually requested sequence can be interrupted between steps.
    const expected=initial+(group?3:2);
    const pause=page.locator('.vn-break-sequence');
    assert.equal(await pause.isVisible(),true);
    await pause.click();
    await pause.waitFor({state:'detached'});
    assert.equal(w.requests.length,expected);
    assert.equal(await input.inputValue(),draft);
    await pace('slower').click();
    assert.equal(await mode.inputValue(),'partner');
    assert.equal(w.requests.length,expected+1);
    await pace('stop').click();
    await pace('stop').waitFor({state:'detached'});
    assert.equal(await mode.inputValue(),'mutual');
    assert.equal(w.requests.length,expected+1);
    assert.deepEqual(errors,[]);
  }catch(error){
    t.diagnostic(JSON.stringify({errors,screen:(await page.locator('body').innerText()).slice(-450)}));
    throw error;
  }
});
