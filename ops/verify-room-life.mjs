// Standalone laptop check. The fixture has a mock provider and its own catalogue.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {party} from '../tests/helpers/room-life.mjs';

test('Play: arrive, play a round, resize and open the witnessed group scene',async t=>{
  const w=await party(t);
  await w.travel('hall');
  await w.wait();
  const {room_life:r}=await w.travel('n-cafe');
  const guesses=r.choices.map(([key])=>key);
  const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(
    process.env.LU_PLAYWRIGHT_CORE||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  t.after(()=>browser.close());
  const errors=[],origin='http://127.0.0.1:'+w.app.server.address().port;
  const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
  await page.goto(origin+'/#/play');
  const button=action=>page.locator('[data-room-life="'+action+'"]');
  try{
    await button(guesses[0]).waitFor();
    assert.equal(await page.locator('[data-room-life]').count(),5);
    // A browser zoom of 125% on 1280x720 leaves a 1024x576 CSS viewport.
    for(const [width,height] of [[1440,900],[1280,720],[1024,576]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      for(const action of [...guesses,'pair','seek','pass']){
        const box=await button(action).boundingBox();
        assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,action+JSON.stringify({box,width,height}));
        await button(action).click({trial:true,timeout:1800});
      }
    }
    await button(guesses[1]).click();
    await page.locator('.vn-arrival-gesture strong').filter({hasText:'kérdezhet'}).waitFor();
    assert.equal(await button(guesses[0]).count(),0);
    assert.equal(w.requests.length,0);
    await page.reload();
    await button('pair').waitFor();
    assert.equal(await button(guesses[1]).count(),0);
    const group=page.waitForResponse(r=>r.url().endsWith('/api/play/group-talk'));
    await button('pair').click();
    assert.ok((await group).ok());
    await page.locator('#play-input').waitFor();
    assert.match(JSON.stringify(w.requests),/A nyertes kérdezhet/);
    assert.deepEqual(errors,[]);
  }catch(err){
    t.diagnostic(JSON.stringify({errors,screen:(await page.locator('body').innerText()).slice(0,200),boxes:await page.locator('.vn, #vn-dialog, .vn-arrival-gesture').evaluateAll(nodes=>nodes.map(n=>[n.className,n.getBoundingClientRect().toJSON()]))}));
    throw err;
  }
});
