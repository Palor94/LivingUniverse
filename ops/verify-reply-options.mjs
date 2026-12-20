// node ops/verify-reply-options.mjs [--out=LivingUniverse/reply-qa] [--channel=phone] [--width=1366]
// Every run uses a temporary Play server and its mock provider. No desktop
// catalogue, real contacts or external images are loaded.
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,mkdtemp,readFile,realpath,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {livingWorld} from '../tests/helpers/living-world.mjs';

const {values:args}=parseArgs({options:{out:{type:'string'},channel:{type:'string'},width:{type:'string'}}});
const channels=['in_person','group','phone','street'].filter(c=>!args.channel||args.channel===c);
const screens=[{width:1440,height:900},{width:1366,height:768}].filter(s=>!args.width||s.width===Number(args.width));
assert(channels.length&&screens.length,'Use --channel=in_person|group|phone|street and --width=1440|1366');
const inside=(dir,file)=>{const s=path.relative(dir,file);return s&&s!=='..'&&!s.startsWith('..'+path.sep)&&!path.isAbsolute(s);};
let out;
if(args.out){
  const local=await realpath(process.env.LOCALAPPDATA);
  const folder=path.resolve(local,args.out);
  assert(inside(local,folder),'Choose a subdirectory of LocalAppData');
  await mkdir(folder,{recursive:true});
  assert(inside(local,await realpath(folder)),'Screenshots must stay in LocalAppData');
  out=await mkdtemp(path.join(folder,'reply-'));
}

// Each turn has its own six replies, so reusing the previous turn cannot pass.
const cafe=[
  {line:'Meginnál velem egy kávét?',group:['Én egy tejeskávét kérek.','Nekem egy presszót.','Te is kérsz egy kávét, Palor?'],
    choices:['Igen, jól jönne egy kávé.','Egy tejeskávét kérek.','Köszönöm, most inkább teát.'],
    more_choices:['Persze, de most én fizetek.','Van itt koffeinmentes is?','Csak ha süti is jár hozzá.']},
  {line:'Akkor legközelebb én hívlak meg. Kiüljünk a teraszra?',group:['Legközelebb én fizetek.','Kint szép az idő.','Kiüljünk a teraszra?'],
    choices:['Igen, kint csendesebb.','Inkább maradnék bent.','Kint nincs túl meleg?'],
    more_choices:['Megnézem, van-e hely.','A napernyő alatt jó lesz.','Várjuk meg előbb a kávét.']},
  {line:'Mit kérsz a kávédba?',group:['Ott van egy üres asztal.','Én hozom a cukrot.','Mit kérsz a kávédba?'],
    choices:['Feketén kérem, köszi.','Csak egy kis tejet.','Egy cukrot, ha van.'],
    more_choices:['Mandulatej van?','Egy csipet fahéjat kérnék.','Mindjárt eldöntöm.']}
];
const messages=[
  {line:'Van kedved délután meginni velem egy kávét?',
    choices:['Persze. Hol találkozunk?','Három körül ráérek.','Ma nem érek rá.'],
    more_choices:['Kipróbáljuk az új kávézót?','Legyen inkább holnap?','Kettesben gondoltad?']},
  {line:'Jó ötlet! Mikor legyen?',
    choices:['Háromkor ráérek.','Kettőkor megfelel?','Jó volna neked este is?'],
    more_choices:['Még megnézem a naptáram.','Négykor ott leszek.','Munka után hívlak.']},
  {line:'A bejáratnál várjalak?',
    choices:['Igen, ott találkozunk.','Inkább foglalj egy asztalt.','Írok, amikor odaérek.'],
    more_choices:['Jó, négykor a bejáratnál.','Találkozzunk a teraszon.','Menj be nyugodtan.']}
];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
const {chromium}=await import('playwright-core').catch(()=>import(pathToFileURL(process.env.LU_PLAYWRIGHT_CORE||
  path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs'))));
const browser=await chromium.launch({channel:'msedge',headless:true});

async function check(channel,viewport){
  const cleanup=[],phone=channel==='phone',group=channel==='group',street=channel==='street',label=channel+'-'+viewport.width;
  const page=await browser.newPage({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
  const shot=async state=>{if(out)await page.screenshot({path:path.join(out,label+'-'+state+'.png'),animations:'disabled'});};
  const errors=[],posts=[],turns=[];
  const script=phone?messages:cafe;
  const assertPages=(turn,n)=>{
    assert.deepEqual(turn.choices,script[n].choices,'Unexpected first page from Play');
    assert.deepEqual(turn.more_choices,script[n].more_choices,'Unexpected second page from Play');
  };
  let step='opening',round=phone?-1:0;
  try{
    const w=await livingWorld({after:f=>cleanup.push(f)});
    const origin='http://127.0.0.1:'+w.app.server.address().port;
    // Nest the temporary cafe inside a town so the real Play bootstrap
    // opens a venue conversation, not the street's compact sidebar.
    if(!street){
      const file=path.join(w.dataDir,'location-canvas.json'),map=JSON.parse(await readFile(file,'utf8'));
      const {nodes}=map.revisions.at(-1).state;
      const town=await w.call('/api/locations',{name:'Próba',kind:'tag'});
      nodes.find(n=>n.id==='n-cafe').parent_id='town';
      nodes.unshift({id:'town',name:town.name,kind:'place',parent_id:null,source_id:town.id,placed:true,archived:false,order:0});
      await writeFile(file,JSON.stringify(map));
    }
    await w.call('/api/play/settings',{quick_send:false,auto_scene:false,text_speed:'instant'});
    const base=w.control.reply;
    const prepare=n=>{
      if(n<0){w.control.reply={...base,reply:'Szia! Hogy vagy?'};return;}
      // The mock group provider reads the reply once for each speaker.
      const {choices,more_choices,line,group:groupLines}=script[n];
      const lines=group?groupLines:[line];
      let i=0;
      w.control.reply={...base,choices:[...choices,...more_choices],get reply(){return lines[i++%lines.length];}};
    };
    prepare(round);
    const first=await w.start(street?'in_person':channel,group?'Sziasztok!':'Szia!');
    if(!phone)assertPages(first,round);
    let active=first.id;
    page.setDefaultTimeout(5500);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',r=>{if(r.status()>=400&&r.request().resourceType()==='script')errors.push('Module '+new URL(r.url()).pathname+' '+r.status());});
    await page.addInitScript(()=>localStorage.setItem('lu-play-tour-v1','done'));
    // Both the stored conversation and the live stream reach Play unmodified.
    const talkPath=group?'/api/play/group-talk':'/api/play/talk';
    await page.route('**/*',async route=>{
      const request=route.request(),u=new URL(request.url()),p=u.pathname;
      if(u.origin!==origin)return route.abort();
      if(request.method()==='GET')return route.continue();
      posts.push(p);
      if(p==='/api/play/settings')return route.continue();
      if(p!==talkPath){
        errors.push('Unexpected request '+p);return route.abort();
      }
      turns.push(request.postDataJSON());
      return route.continue();
    });
    const submit=async(index,method)=>{
      prepare(round+1);
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===talkPath),
        pick.nth(index)[method]()
      ]);
      assert(response.ok(),'Play returned '+response.status());
      const frames=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
      const result=frames.find(m=>m.done)?.done;
      assert(result,'Missing completed turn');
      active=result.id;
      assertPages(result,++round);
      assertPages(await w.call('/api/play/conversations/'+active),round);
    };

    const attr=phone?'data-phone-choice':'data-quick';
    const pick=page.locator('['+attr+']:visible'),input=page.locator(phone?'#phone-input':'#play-input');
    const more=page.locator('[data-reply-more]:visible'),mode=page.locator('[data-reply-mode]:visible');
    const visible=async which=>{
      const expected=script[round][which];
      await page.waitForFunction(({attr,expected})=>{
        const nodes=[...document.querySelectorAll('['+attr+']')].filter(el=>el.getClientRects().length);
        return nodes.length===3&&nodes.every((el,i)=>el.getAttribute(attr)===expected[i]);
      },{attr,expected});
      await settle(page);
      assert.equal(await more.count(),1,'Expected a reply paging button');
      assert.equal(await mode.count(),1,'Expected an inline mode switch');
      const boxes=await page.locator('['+attr+']:visible,[data-reply-more]:visible,[data-reply-mode]:visible').evaluateAll(nodes=>nodes.map(el=>{
        const {left,right,top,bottom}=el.getBoundingClientRect();
        return {left,right,top,bottom,text:el.textContent.trim(),clipped:el.scrollWidth>el.clientWidth+2,
          clickable:el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))};
      }));
      for(const [i,b] of boxes.entries()){
        if(i<3)assert(b.text.includes(expected[i]),'The visible label differs from the submitted text');
        if(street&&i<3)assert(b.right-b.left>=200,'Cramped street reply '+JSON.stringify(b));
        assert(b.text&&!b.clipped&&b.clickable&&b.left>=-1&&b.right<=viewport.width+1&&b.bottom<=viewport.height+1&&b.top>=-1,JSON.stringify(b));
        for(const a of boxes.slice(0,i))assert(b.right<=a.left+1||b.left>=a.right-1||b.bottom<=a.top+1||b.top>=a.bottom-1,'Overlapping reply buttons');
      }
      // The response must leave at least its final line readable. A visible
      // button alone does not mean the user can see what he is answering.
      const last=page.locator(phone?'#phone-thread .phone-them > span':street?'#play-log .play-them':group?'.vn-exchange .vn-group-line':'.vn-exchange .vn-reply-bubble .vn-say').last();
      const view=await last.evaluate(el=>{
        let top=0,bottom=innerHeight,clip;
        for(let container=el.parentElement;container;container=container.parentElement){
          if(getComputedStyle(container).overflowY==='visible')continue;
          const box=container.getBoundingClientRect();
          if(box.top>top)clip=container.id||container.className;
          top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom);
        }
        const range=document.createRange();range.selectNodeContents(el);
        const line=Array.from(range.getClientRects()).filter(r=>r.height>0).at(-1);
        return {top,bottom,lineTop:line?.top,lineBottom:line?.bottom,clip};
      });
      assert(view.lineTop>=view.top-1&&view.lineBottom<=view.bottom+1,'Last reply is clipped '+JSON.stringify(view));
    };
    const count=()=>({turns:turns.length,posts:posts.length,provider:w.requests.length});
    const assertDraft=async value=>assert.equal(await input.inputValue(),value,'Unexpected draft change');
    const checkGuard=async draft=>{
      const before=count();
      await pick.first().click();await settle(page);await assertDraft(draft);
      assert.deepEqual(count(),before,'A manual draft was sent or overwritten');
      await page.locator('#toast .toast-close').first().click();
    };
    const flip=async(which,draft)=>{
      const before=count();
      await more.click();await visible(which);await assertDraft(draft);
      assert.deepEqual(count(),before,'Paging made a request');
    };
    const changeMode=async(quick,draft)=>{
      const before=count();
      const [response]=await Promise.all([
        page.waitForResponse(r=>new URL(r.url()).pathname==='/api/play/settings'&&r.request().method()==='POST'),
        mode.click()
      ]);
      assert.equal((await response.json()).quick_send,quick);
      await page.locator('[data-reply-mode][aria-checked="'+quick+'"]:visible').waitFor();
      await settle(page);await assertDraft(draft);
      assert.deepEqual(count(),{...before,posts:before.posts+1},'Changing mode sent a message');
    };
    const send=async(index,method)=>{
      const expected=script[round].more_choices[index],before=turns.length;
      const saved=await w.call('/api/play/conversations/'+active);
      const palor=chat=>chat.lines.filter(l=>l.speaker==='palor').map(l=>l.text);
      await submit(index,method);
      await visible('choices');
      assert.equal(turns.length,before+1,'Expected exactly one submitted turn');
      assert.equal(turns.at(-1).conversation_id,saved.id);
      assert.equal(turns.at(-1).text,expected);
      assert.equal(turns.at(-1).selected_offer,true,'Offer identity was lost');
      assert.deepEqual(palor(await w.call('/api/play/conversations/'+active)),[...palor(saved),expected]);
      await assertDraft('');
    };

    await page.goto(origin+'/#/play');
    if(phone){
      const messages=page.locator('[data-play-mode="messages"]');
      await page.locator('.play-menu').filter({has:messages}).locator('summary').first().click();
      await messages.click();await input.waitFor();
      // The phone opens on the archive. One synthetic greeting establishes
      // the active contact and its live offers without a remote model.
      await submit(0,'dblclick');
    }
    step='first three';await visible('choices');await shot('first');
    const before=count(),draft=phone?'Délután 2-kor ráérek.':'Épp egy kávéra gondoltam.';
    await input.fill('Délután ');await input.press('2');await assertDraft('Délután 2');
    await input.fill(draft);
    step='paging with an existing draft';
    await flip('more_choices',draft);await shot('more');
    await flip('choices',draft);
    await input.focus();await page.keyboard.press('Alt+4');await visible('more_choices');await assertDraft(draft);
    await more.focus();await page.keyboard.press('4');await visible('choices');await assertDraft(draft);
    await checkGuard(draft);
    await input.fill('');
    for(const which of ['choices','more_choices']){
      if(which==='more_choices')await flip(which,'');
      for(const i of [0,1,2]){
        step=which+' key '+(i+1);
        await more.focus();await page.keyboard.press(String(i+1));
        await assertDraft(script[round][which][i]);await input.fill('');
      }
    }
    step='single-click edit';
    await pick.nth(1).click();
    await assertDraft(script[round].more_choices[1]);
    await input.press('End');await input.press('!');
    await assertDraft(script[round].more_choices[1]+'!');
    assert.deepEqual(count(),before,'Editing called Play');
    await input.fill('');
    step='double-click send';await send(0,'dblclick');
    step='enabling quick send';
    const nextDraft=phone?'Fél négyre odaérek.':'Üljünk ki, jólesne egy kis napfény.';
    await input.fill(nextDraft);await changeMode(true,nextDraft);
    await visible('choices');await flip('more_choices',nextDraft);await shot('quick');
    await checkGuard(nextDraft);
    await input.fill('');
    step='one-click quick send';await send(1,'click');
    step='returning to edit mode';
    await changeMode(false,'');await visible('choices');
    const last=count();await pick.first().click();
    await assertDraft(script[round].choices[0]);assert.deepEqual(count(),last);
    assert.deepEqual(errors,[]);
    return {channel,width:viewport.width,keys:6,submitted:2,pagingRequests:0};
  }catch(error){
    await shot('failure');
    throw new Error(label+' '+step+' '+error.message+' '+errors.join(', ')+' '+(out||''),{cause:error});
  }finally{await page.close();for(const f of cleanup.reverse())await f();}
}

try{
  const results=[];
  for(const viewport of screens)for(const channel of channels)results.push(await check(channel,viewport));
  console.log(JSON.stringify({results,out},null,2));
}finally{await browser.close();}
