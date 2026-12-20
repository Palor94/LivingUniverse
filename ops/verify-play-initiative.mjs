// Run with `node ops/verify-play-initiative.mjs`. Real desktop Play, isolated
// SQLite and media, empty browser profile and a counting mock provider.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {arrivalWorld} from '../tests/helpers/arrival-initiative.mjs';
import {addDays} from '../app/world-common.mjs';
import {deriveWish} from '../app/play/intentions.mjs';
import {personalInterest} from '../app/play/featured-invitations.mjs';

const mainWindow={width:1440,height:900};
const secondWindow={width:1366,height:768};

async function openEdge(){
  const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(
    process.env.LU_PLAYWRIGHT_CORE||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
  return chromium.launch({channel:'msedge',headless:true});
}

for(const [wish,kind,voice,active] of [['close','offer_seat'],['pleasure','closeness'],['pleasure','intimacy'],
  ['pleasure','intimacy','Játékos, sokat tréfál.'],['pleasure','intimacy','Gyengéd, meghitt hangon beszél.'],
  ['pleasure','intimacy',null,true]])
test(active?'a stale Play window refreshes a stopped or closed talk and keeps an unsent draft':
  [kind,voice].filter(Boolean).join(' ')+' precedes conversation, survives reload and can be answered only once across two Play windows',async t=>{
  const w=await arrivalWorld(t,{wish,adults:kind==='intimacy',voice,tomorrow:voice?'again':null}),origin='http://127.0.0.1:'+w.app.server.address().port;
  // Sparse profiles can now initiate too. Select a real shore afternoon
  // where this man wants closeness but doesn't initiate an intimate exchange.
  if(kind==='closeness'){
    const actor=w.app.worldEngine.internals.meetable().find(p=>p.id===w.a.id);
    const slot='delutan',context={rate:'normal',occupants:1};
    for(let i=0;;i++){
      assert.ok(i<3000,'No afternoon with a simple invitation');
      const day=addDays(w.day,i),seed=JSON.stringify([actor.id,w.cafe.id,day,slot])+w.palor.id;
      if(deriveWish({...actor,day,slot})!==wish||personalInterest({actor,context,baseWish:wish,seed}))continue;
      w.setNow(day+'T14:00:00');break;
    }
  }
  // A root node is displayed as a town on reload. Put this synthetic shore
  // inside a settlement so Play restores the scene itself.
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes.find(n=>n.id==='n-cafe').parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  await writeFile(file,JSON.stringify(canvas));
  const place=w.place;
  const initialRequests=w.requests.length;
  const palorLines=()=>w.app.db.prepare("SELECT count(*) n FROM active_play_lines WHERE speaker='palor'").get().n;
  const initialLines=palorLines();
  const browser=await openEdge(),errors=[],responses=[];
  try{
    const windowAt=async(viewport,inTalk=false)=>{
      const page=await browser.newPage({viewport,serviceWorkers:'block'});
      page.setDefaultTimeout(10000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      if(kind==='intimacy'){
        // A missing backdrop used to leave a persisted invitation invisible:
        // the general gallery error handler removed Play's reusable buffer.
        await page.route(origin+'/api/play/place/n-cafe*',async route=>{
          const response=await route.fetch();
          await route.fulfill({response,json:{...await response.json(),image_id:'missing-shore-photo'}});
        });
        await page.route(origin+'/**/missing-shore-photo*',route=>route.abort());
      }
      await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
      await page.goto(origin+'/#/play');
      try{await page.locator(inTalk?'[data-initiative="lead"]':'#vn-dialog .vn-arrival-min').waitFor({state:'attached'});}
      catch(error){
        t.diagnostic(JSON.stringify({errors,screen:(await page.locator('body').innerText()).slice(0,350)}));
        throw error;
      }
      return page;
    };
    const first=await windowAt(mainWindow);
    assert.equal(await first.locator('.vn-arrival-gesture').count(),0);
    if(kind==='intimacy'){
      const buffer=first.locator('.vn > img.vn-bg-buffer');
      assert.match(await buffer.getAttribute('src'),/missing-shore-photo/);
      // Also exercise a previously damaged stage on the next clock step.
      await buffer.evaluate(image=>image.remove());
    }
    await first.locator('.play-wait-menu summary').click();
    await first.locator('[data-play-wait="minutes"][data-minutes="15"]').click();
    const card='.vn-arrival-gesture';
    await first.locator(card).waitFor();
    if(kind==='intimacy')assert.equal(await first.locator('.vn > img.vn-bg-buffer').count(),1);
    const {initiative}=await place();
    assert.equal(initiative.kind,kind);
    if(kind==='closeness')assert.match(initiative.text,/kettesben/);
    assert.equal(initiative.actor_id,w.a.id);
    const check=async page=>{
      const gesture=page.locator(card);
      await gesture.waitFor();
      assert.equal(await gesture.count(),1);
      assert.ok((await gesture.innerText()).includes(initiative.text));
      assert.equal(await gesture.locator('strong').innerText(),w.a.name);
      assert.notEqual(await gesture.evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0)');
      assert.equal(await page.locator('#play-input').count(),0);
      for(const {action,label} of initiative.actions){
        const button=gesture.locator('[data-arrival-action="'+action+'"]');
        assert.equal(await button.innerText(),label);
        await button.click({trial:true});
        const rect=await button.boundingBox();
        assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=page.viewportSize().width&&rect.y+rect.height<=page.viewportSize().height);
      }
      assert.equal((await place()).initiative.id,initiative.id);
    };
    await check(first);
    await first.reload();
    await check(first);
    assert.equal(w.requests.length,initialRequests);
    assert.equal(palorLines(),initialLines);
    if(active){
      const lead='[data-initiative="lead"]',send='#play-form button.primary';
      const turn=async(page,selector,status=200)=>{
        const [response]=await Promise.all([
          page.waitForResponse(r=>r.url()===origin+'/api/play/talk'&&r.request().method()==='POST'),
          page.locator(selector).click()
        ]);
        assert.equal(response.status(),status);
        if(status===409)assert.equal((await response.json()).code,'STALE_PLAY_LINE');
        else await response.finished();
        return response.request().postDataJSON();
      };
      const last=()=>w.app.db.prepare('SELECT id FROM active_play_lines ORDER BY rowid DESC LIMIT 1').get().id;
      const usable=async(page,selector)=>{
        await page.locator(selector).waitFor();
        assert.ok(await page.locator(selector).evaluate(el=>{
          const r=el.getBoundingClientRect();
          return r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }),selector+' should be in view and uncovered');
      };
      w.control.reply.reply='Még nem döntöttem el.';
      await turn(first,'[data-arrival-action="talk"]');
      await first.locator(lead).waitFor();
      const previous=last(),other=await windowAt(secondWindow,true);
      await usable(first,lead);await usable(first,send);
      await usable(other,lead);await usable(other,send);
      w.control.reply.reply='Leülök ide egy percre.';
      assert.equal((await turn(first,lead)).expected_line_id,previous);
      await first.locator('.vn-say').filter({hasText:w.control.reply.reply}).waitFor();
      assert.equal(palorLines(),initialLines);
      const count=w.requests.length;
      await first.locator('#play-input').fill('Köszönöm, de most nem.');
      await turn(first,send);
      await first.locator('.vn-say').filter({hasText:'Megállok.'}).waitFor();
      const stopped=last(),draft='Ezt még átgondolom.';
      await other.locator('#play-input').fill(draft);
      assert.equal((await turn(other,lead,409)).expected_line_id,previous);
      await other.locator('.vn-say').filter({hasText:'Megállok.'}).waitFor();
      assert.equal(await other.locator('#play-input').inputValue(),draft);
      assert.equal(w.requests.length,count);
      await usable(other,send);
      await first.locator('#play-end').click();
      await first.locator('#play-close').waitFor();
      const closedCount=w.requests.length;
      assert.equal((await turn(other,send,409)).expected_line_id,stopped);
      assert.equal(await other.locator('.vn-unsent textarea').inputValue(),draft);
      assert.equal(w.requests.length,closedCount);
      assert.equal(palorLines(),initialLines+1);
      assert.deepEqual(errors,[]);
      return;
    }
    if(kind==='intimacy'){
      const other=await windowAt(secondWindow);
      await check(other);
      const answer=async(page,action,expectedRevision)=>{
        const [response]=await Promise.all([
          page.waitForResponse(r=>r.url()===origin+'/api/play/initiatives/'+initiative.id+'/respond'),
          page.locator('[data-arrival-action="'+action+'"]').click()
        ]);
        assert.deepEqual(response.request().postDataJSON(),{action,expectedRevision});
        responses.push(response.status());
        return response.json();
      };
      assert.match(initiative.text,/szeretkez|lefeküd|feküdni/iu);
      assert.equal((await answer(first,'accept',initiative.revision)).state,'accepted');
      const next=(await place()).initiative;
      assert.equal(next.id,initiative.id);
      const step=voice?.startsWith('Játékos')?/játék|nevetés|nevetné|súghatnánk|fogadjunk|fogadást/iu:
        voice?/ölel|odabúj|karomban/iu:/csók/iu;
      const saved=w.app.db.prepare("SELECT json_extract(evidence_json,'$.step') step FROM play_initiatives WHERE id=?").get(initiative.id);
      assert.equal(saved.step,voice?.startsWith('Játékos')?'play':voice?'hold':'kiss');
      assert.match(next.text,step);
      assert.match(next.text,/\?/u);
      const followup=first.locator(card).getByText(next.text,{exact:false});
      await followup.waitFor();
      await first.reload();
      await followup.waitFor();
      assert.equal(w.requests.length,initialRequests);
      await answer(other,'decline',initiative.revision);
      await other.locator('[data-arrival-action="stop"]').waitFor();
      if(voice){
        w.setNow(addDays(w.day,1)+'T14:00:00');
        w.app.db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
        await first.reload();
        await first.locator('.play-wait-menu summary').click();
        await first.locator('[data-play-wait="minutes"][data-minutes="15"]').click();
        await first.locator(card).getByText(/legutóbb|múltkor/iu).waitFor();
        const renewed=(await place()).initiative;
        assert.equal(renewed.kind,'intimacy');
        assert.notEqual(renewed.id,initiative.id);
        assert.equal(renewed.actor_id,initiative.actor_id);
        assert.ok(renewed.actions.some(a=>a.action==='decline'));
        assert.deepEqual(responses,[200,409]);
        assert.equal(w.requests.length,initialRequests);
        assert.equal(palorLines(),initialLines);
        assert.deepEqual(errors,[]);
        return;
      }
      assert.equal((await answer(other,'stop',next.revision)).state,'stopped');
      await other.locator(card).waitFor({state:'detached'});
      // The first window still shows the old question. Its talk shortcut
      // must recheck the revision before asking for a (potentially paid) line.
      await first.locator('[data-arrival-action="talk"]').click();
      await first.locator(card).waitFor({state:'detached'});
      assert.equal(await first.locator('#play-input').count(),0);
      assert.equal(w.requests.length,initialRequests);
      await first.reload();
      await first.locator('#vn-dialog .vn-arrival-min').waitFor({state:'attached'});
      assert.equal(await first.locator(card).count(),0);
      assert.deepEqual(responses,[200,409,200]);
      assert.equal(w.requests.length,initialRequests);
      assert.equal(palorLines(),initialLines);
      assert.deepEqual(errors,[]);
      return;
    }
    // Opening a conversation is a separate, explicit action. Closing just
    // the opener must restore the unanswered invitation from the server.
    const [opening]=await Promise.all([
      first.waitForResponse(r=>r.url()===origin+'/api/play/talk'&&r.request().method()==='POST'),
      first.locator('[data-arrival-action="talk"]').click()
    ]);
    assert.equal(opening.request().postDataJSON().opener,true);
    assert.equal(opening.request().postDataJSON().character_id,w.a.id);
    await first.locator('#play-input').waitFor();
    assert.equal(await first.locator(card).count(),0);
    await first.locator('#play-close').click();
    await check(first);
    const afterTalk=w.requests.length;
    assert.ok(afterTalk>initialRequests);
    const other=await windowAt(secondWindow);
    await check(other);
    const respond=async(page,action)=>{
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url()===origin+'/api/play/initiatives/'+initiative.id+'/respond'),
        page.locator('[data-arrival-action="'+action+'"]').click()
      ]);
      assert.deepEqual(response.request().postDataJSON(),{action,expectedRevision:initiative.revision});
      responses.push(response.status());
      return response.json();
    };
    const answer=await respond(first,'accept');
    assert.equal(answer.state,'accepted');
    assert.ok(answer.text);
    await first.locator('#toast').getByText(answer.text,{exact:true}).waitFor();
    await first.locator('[data-arrival-action="accept"]').waitFor({state:'detached'});
    await respond(other,'decline');
    await other.locator('[data-arrival-action="decline"]').waitFor({state:'detached'});
    assert.deepEqual(responses,[200,409]);
    assert.equal(w.requests.length,afterTalk);
    assert.equal(palorLines(),initialLines);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
