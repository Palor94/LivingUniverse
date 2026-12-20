// node ops/verify-choice-memory.mjs [--when=immediate|next-day] [--out=LivingUniverse/choice-memory]
// One synthetic Play world, independent copies of its initial state, real Edge
// clicks. No conversation responses, saved lines or browser markup are patched.
import assert from 'node:assert/strict';
import path from 'node:path';
import {backup} from 'node:sqlite';
import {mkdir,mkdtemp,readFile,realpath,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {createApp} from '../app/server.mjs';
import {livingWorld} from '../tests/helpers/living-world.mjs';

const {values:args}=parseArgs({options:{when:{type:'string'},out:{type:'string',default:'LivingUniverse/choice-memory'}}});
const runs=['immediate','next-day'].filter(when=>!args.when||args.when===when);
assert(runs.length,'Use --when=immediate|next-day');
const local=await realpath(process.env.LOCALAPPDATA),folder=path.resolve(local,args.out);
const within=p=>{const r=path.relative(local,p);return r&&!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep);};
assert(within(folder),'Choose a subdirectory of LocalAppData');
await mkdir(folder,{recursive:true});
assert(within(await realpath(folder)),'Screenshots must stay in LocalAppData');
const out=await mkdtemp(path.join(folder,'memory-'));
const routes=[
  {name:'humor',choice:'A kávé csak ürügy, ugye?',tone:'A kávé csak ürügy, ugye?',cue:'kacsintok'},
  {name:'honest',choice:'Jó veled lenni.',tone:'Igen, jó veled lenni.',cue:'szemedbe nézek'},
  {name:'gesture',choice:'*Rád mosolygok.*',tone:'*Rád mosolygok.* Jöhet.',cue:'mosolygok'},
  {name:'observe',cue:'bólintok'}
];
const first='Meginnál velem egy kávét?',answer='Jólesik. Én is örülök neked.',neutral='Szia!';
const plain=text=>text.replaceAll('*','').replace(/\s+/gu,' ').trim();
const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(process.env.LU_PLAYWRIGHT_CORE||
  path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
const browser=await chromium.launch({channel:'msedge',headless:true});

async function check(seed,map,when,route){
  const label=when+'-'+route.name;
  // All branches start with the same character, location and history,
  // including their IDs. The livingWorld helper owns this temporary folder.
  const dir=await mkdtemp(path.join(path.dirname(seed.dataDir),'branch-'));
  const root=path.join(dir,'media'),dataDir=path.join(dir,'data');
  await mkdir(root);await mkdir(dataDir);
  await writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify(map));
  await backup(seed.app.db,path.join(dataDir,'universe.sqlite'));
  seed.setNow('2026-11-12T10:00:00');
  const app=await createApp({...seed.opts,root,dataDir});
  let page,step='starting';
  const shot=part=>page.screenshot({path:path.join(out,label+'-'+part+'.png'),animations:'disabled'});
  try{
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+app.server.address().port;
    const read=async p=>{
      const r=await fetch(origin+'/api/play'+p);
      assert(r.ok,'Failed to read '+p);
      return r.json();
    };
    const saved=id=>read('/conversations/'+id);
    const errors=[],turns=[];
    const tomorrow=when==='next-day',silent=route.name==='observe',useTone=tomorrow&&!silent;
    const viewport=tomorrow?{width:1366,height:768}:{width:1440,height:900};
    page=await browser.newPage({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
    await page.route('**/*',r=>{
      const request=r.request(),url=new URL(request.url());
      if(url.origin!==origin)return r.abort();
      if(request.method()==='POST'&&url.pathname==='/api/play/talk')turns.push(request.postDataJSON());
      return r.continue();
    });
    const clickPost=async(button,p)=>{
      const [r]=await Promise.all([
        page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/play'+p),
        button.click()
      ]);
      assert(r.ok(),p+' returned '+r.status());
      if(p!=='/talk')return r.json();
      const frames=(await r.text()).trim().split('\n').map(line=>JSON.parse(line));
      const result=frames.find(m=>m.done)?.done;
      assert(result,'Missing completed Play turn');
      assert.equal(result.character.id,seed.a.id);
      assert.equal(result.location_id,seed.cafe.id);
      await page.locator('[data-quick]:visible').first().waitFor();
      return result;
    };
    const greet=async()=>{
      await page.locator('[data-play-talk="'+seed.a.id+'"]:visible').first().click();
      const result=await clickPost(page.locator('[data-card-talk]'),'/talk');
      assert.equal(turns.at(-1).opener,true);
      assert.equal(turns.at(-1).character_id,seed.a.id);
      assert.equal(result.status,'open');
      assert(!result.lines.some(line=>line.speaker==='palor'),'An opener spoke for Palor');
      return result;
    };
    // Measure the actual latest bubble. innerText alone would include clipped
    // content, so also check that the rendered text is inside the scroll area.
    const bubble=async()=>{
      const say=page.locator('.vn-exchange .vn-reply-bubble:not(.vn-narration) .vn-say').last();
      await say.waitFor();
      const result=await say.evaluate(async el=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const bounds=el.closest('.vn-exchange').getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(el);
        const lines=Array.from(range.getClientRects()).filter(b=>b.height&&b.width);
        return {text:el.innerText,shown:lines.length>0&&lines.every(b=>
          b.left>=Math.max(0,bounds.left)-1&&b.right<=Math.min(innerWidth,bounds.right)+1&&
          b.top>=Math.max(0,bounds.top)-1&&b.bottom<=Math.min(innerHeight,bounds.bottom)+1)};
      });
      assert(result.shown,'The displayed reply is clipped '+result.text);
      return plain(result.text);
    };
    step='choosing';
    const base={beat:'talk',spark:0,choices:['Hogy telt a napod?','Ráérsz egy kicsit?','Örülök, hogy látlak.']};
    const choices=tomorrow?['Igen, jól jönne egy kávé.','Köszönöm, inkább teát kérek.','Most sietek.']
      :routes.flatMap(r=>r.choice?[r.choice]:[]);
    seed.control.reply={...base,reply:first,choices};
    await page.goto(origin+'/#/play');
    const opened=await greet();
    assert.equal(await bubble(),first);
    assert.deepEqual([...opened.choices].sort(),[...choices].sort());
    if(useTone){
      const count=seed.requests.length;
      const tone=page.locator('[data-reply-approaches]'),input=page.locator('#play-input');
      const buttons=page.locator('[data-quick][data-approach]:visible');
      if(route.name==='humor'){
        await shot('first');
        await input.fill('Ráérek délután ');
        await input.press('5');
        assert.equal(await input.inputValue(),'Ráérek délután 5');
        assert.equal(await tone.getAttribute('aria-pressed'),'false');
        await input.press('Alt+5');
        assert.equal(await tone.getAttribute('aria-pressed'),'true');
        assert((await tone.innerText()).includes('Vissza'));
        await tone.click();
        assert.equal(await buttons.count(),0);
        assert.deepEqual(await page.locator('[data-quick]:visible').evaluateAll(list=>list.map(b=>b.dataset.quick)),opened.choices);
        await tone.focus();
        await page.keyboard.press('5');
        assert.equal(await tone.getAttribute('aria-pressed'),'true');
        await page.keyboard.press('5');
        assert.equal(await tone.getAttribute('aria-pressed'),'false');
        assert.equal(await input.inputValue(),'Ráérek délután 5');
        await input.fill('');
      }
      await tone.click();
      await buttons.last().waitFor();
      assert.deepEqual(await buttons.evaluateAll(list=>list.map(b=>[b.dataset.approach,b.dataset.quick])),
        routes.filter(r=>r.tone).map(r=>[r.name,r.tone]));
      assert.deepEqual(await buttons.locator('.reply-tone').allInnerTexts(),['Játékosan','Őszintén','Gesztussal']);
      assert.equal(seed.requests.length,count,'Opening the tone menu called the provider');
      assert.equal(turns.length,1,'Opening the tone menu sent a message');
    }
    const choice=useTone?route.tone:route.choice;
    const selector=silent?'[data-initiative="observe"]':useTone?'[data-quick][data-approach="'+route.name+'"]':'[data-quick="'+choice+'"]';
    const button=page.locator(selector+':visible');
    assert(plain(await button.innerText()).includes(silent?'Csendben figyelek':plain(choice)));
    await shot('options');
    seed.control.reply={...base,reply:answer,spark:1};
    const chosen=await clickPost(button,'/talk');
    assert.equal(chosen.id,opened.id);
    if(silent){
      assert.equal(turns.at(-1).initiative,'observe');
      assert(!turns.at(-1).text,'Silent observation submitted a line for Palor');
      assert.equal(await page.locator('.vn-exchange .vn-player-bubble').count(),0);
    }else{
      assert.equal(turns.at(-1).selected_offer,true);
      assert.equal(turns.at(-1).text,choice);
      assert.equal(plain(await page.locator('.vn-exchange .vn-player-bubble').innerText()),plain(choice));
    }
    assert.equal(await bubble(),answer);
    await shot('chosen');
    step='closing';
    const closed=await clickPost(page.locator('#play-end'),'/conversations/'+opened.id+'/end');
    assert.equal(closed.status,'closed');
    const previous=await saved(opened.id);
    assert.equal(previous.status,'closed');
    assert.deepEqual(previous.lines.map(l=>l.text),silent?[first,answer]:[first,choice,answer]);
    assert.equal(previous.lines.at(-1).spark,silent?0:1);
    await page.locator('#play-close').click();
    step='meeting again';
    const before=(await read('')).clock.day;
    assert.equal(before,'2026-11-12');
    if(tomorrow)seed.setNow('2026-11-13T10:00:00');
    const state=await read('');
    assert(!state.open_conversation,'Still in the previous conversation');
    assert.equal(state.clock.day,tomorrow?'2026-11-13':before);
    await page.reload();
    seed.control.reply={...base,reply:neutral};
    const next=await greet();
    assert.notEqual(next.id,opened.id);
    assert.equal(turns.length,3,'Expected two openers and a single clicked choice');
    const shown=await bubble();
    console.log(label,shown);
    await shot('return');
    const reopened=await saved(next.id);
    assert.equal(reopened.character.id,seed.a.id);
    assert.equal(plain(reopened.lines.at(-1).text),shown);
    const action=await page.locator('.vn-exchange .vn-say .vn-act:visible').allInnerTexts();
    assert.equal(action.length,1,'Expected a rendered action before the neutral greeting');
    assert(action[0].toLocaleLowerCase('hu').includes(route.cue),'Unexpected return gesture '+action[0]);
    assert.equal(shown,plain(action[0]+' '+neutral));
    await page.reload();
    assert.equal(await bubble(),shown,'A reload dropped or changed the greeting');
    assert.equal(turns.length,3,'Reloading repeated the opener');
    assert.deepEqual(errors,[]);
    return {selected:choice||'Csendben figyelek',displayed:shown,day:state.clock.day};
  }catch(error){
    if(page)await shot('failure').catch(()=>{});
    throw new Error(label+' '+step+' '+error.message+' '+out,{cause:error});
  }finally{await page?.close();await app.close();}
}

const cleanup=[];
try{
  const seed=await livingWorld({after:f=>cleanup.push(f)},{playRandom:()=>.99});
  await seed.call('/api/play/settings',{quick_send:true,auto_scene:false,text_speed:'instant',palor_suggestions:'inline'});
  const map=JSON.parse(await readFile(path.join(seed.dataDir,'location-canvas.json'),'utf8'));
  const {nodes}=map.revisions.at(-1).state;
  nodes.find(n=>n.id==='n-cafe').parent_id='town';
  nodes.push({id:'town',name:'Próba',kind:'town',parent_id:null,placed:true,archived:false});
  const results={};
  for(const when of runs){
    const batch=results[when]=[];
    for(const route of routes)batch.push(await check(seed,map,when,route));
    assert.equal(new Set(batch.map(r=>r.displayed)).size,routes.length,'Different choices gave the same greeting. '+out);
  }
  console.log(JSON.stringify({results,out},null,2));
}finally{await browser.close();for(const clean of cleanup.reverse())await clean();}
