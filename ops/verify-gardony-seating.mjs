// Isolated Play renderer check. The test server, people, floor and figures
// are synthetic. No real catalogue or provider is opened.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import {livingWorld} from '../tests/helpers/living-world.mjs';
import {gardonyNudi} from '../app/public/room-layout.js';
import {entryPose} from '../app/public/gardony-staging.js';
import {calibratedRoom,roomPoseSprite,visibleOutfit,sceneOutfitSprite} from '../app/public/play-scene.js';
import {gardonyActivitySprite} from '../app/public/gardony-staging.js';
import {assignActivitySlots} from '../app/public/play-seating.js';

// --continuity adds a sofa and a forest stool, switching from one-on-one
// dialogue to a group, then reopening the saved group before standing up.
const crowd=process.argv.includes('--crowd');
const continuity=crowd||process.argv.includes('--continuity');
const pw=await import(pathToFileURL(path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core/index.mjs')));
const output=await mkdtemp(path.join(os.tmpdir(),'lu-seat-'));
const styles=(await readFile(new URL('../app/public/index.html',import.meta.url),'utf8')).match(/<link rel="stylesheet"[^>]+>/g).join('');
const cleanup=[],browser=await pw.chromium.launch({channel:'msedge',headless:true});
try{
  const w=await livingWorld({after:f=>cleanup.push(f)});
  const origin='http://127.0.0.1:'+w.app.server.address().port;
  const world=await w.call('/api/play'),place=await w.call('/api/play/place/n-cafe');
  const chat=await w.start('in_person'),group=await w.start('group');
  const visitors=crowd?Array.from({length:10},(_,i)=>({id:'zz'+i,name:'Vendég '+(i+1)})):[];
  const beach=[w.a,w.b,...visitors].map((p,i)=>({id:p.id,name:p.name,activity:'Úszás után a törölközőjén üldögél.',
    sprites:[],beach_outfit:'intimate',room_poses:['gardony-ulo','gardony-allo','fekvo-torolkozo'].map((base,j)=>({
      id:'sample-'+i+'-'+j,expression:base+'-nude-flaccid',outfit:'room_pose',width:180,height:j===1?460:234}))}));
  const shore={...place,node:{...place.node,location_id:gardonyNudi.location,name:'Gárdony · próba',short_name:'Próbapart',dress_code:'naturist_beach'},
    image_id:gardonyNudi.backdrop,image_sha256:gardonyNudi.fingerprint,image_busy:false};
  const sample=await browser.newPage();
  const png=await sample.evaluate(crowd=>{
    const make=(w,h,paint)=>{
      const el=document.createElement('canvas');el.width=w;el.height=h;const c=el.getContext('2d');paint(c);
      return el.toDataURL('image/png').split(',')[1];
    };
    const images={};
    for(let i=0;i<(crowd?12:2);i++){
      if(i<2){
      images['bg-'+i]=make(1672,941,c=>{
        c.fillStyle=i?'#223650':'#99cbdb';c.fillRect(0,0,1672,941);
        c.fillStyle=i?'#385061':'#3e94ad';c.fillRect(0,300,1672,225);
        c.fillStyle=i?'#4b5345':'#e2cb94';c.fillRect(0,525,1672,416);
      });
      images['site-'+i]=make(1672,941,c=>{
        c.fillStyle=i?'#99b695':'#d7c8ac';c.fillRect(0,0,1672,941);
        c.fillStyle=i?'#726a55':'#bc997e';c.fillRect(0,525,1672,416);
        if(crowd)return;
        const seat=.31*941+.112*1672*227/180;
        if(!i){c.fillStyle='#748086';c.fillRect(418,391,760,seat-391);}
        for(const x of [.30,.60]){
          c.fillStyle=i?'#613d23':'#314d5b';c.fillRect(x*1672,seat,175,25);
          for(const d of [5,153])c.fillRect(x*1672+d,seat+24,14,100);
        }
      });
      }
      for(let j=0;j<4;j++)images['sample-'+i+'-'+j]=make(180,j===1||j===3?460:234,c=>{
        c.fillStyle=i>1?'hsl('+i*43+' 45% 28%)':i?'#342662':'#7d2f19';c.beginPath();c.arc(65,40,32,0,Math.PI*2);c.fill();
        c.fillRect(24,73,82,110);
        if(j===1||j===3){c.fillRect(30,178,28,270);c.fillRect(70,178,28,270);}
        else c.fillRect(24,174,148,53);
        if(j===3){c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.arc(65,42,18,0,Math.PI);c.stroke();}
      });
    }
    return images;
  },crowd);
  await sample.close();
  const results=[];
  const cases=continuity?(crowd?['cafe','park']:['sofa','forest','shore']).map(site=>({site,night:0,pair:true})):
    [0,1].flatMap(night=>[false,true].map(pair=>({site:'shore',night,pair})));
  for(const [width,height] of [[1366,800],[1040,740]])for(const {site,night,pair} of cases){
    const water=site==='shore',forest=site==='forest',location_id=water?gardonyNudi.location:site;
    const room=structuredClone(shore);
    const park=site==='park',count=crowd?(park?7:12):pair?2:1;
    const people=beach.slice(0,count).map((p,i)=>{
      const outfit=water?'intimate':forest?'shirtless':'dressed';
      const row=[{id:'sample-'+i+'-1',expression:'alap',outfit,width:180,height:460},{id:'sample-'+i+'-3',expression:'mosoly',outfit,width:180,height:460}];
      if(water)return {...p,sprites_intimate:row};
      if(crowd)return {...p,beach_outfit:null,sprites:row,
        activity:park?(i===0?'Sétál a parkban, és közben vázlatokat készít.':i===1?'A parkban sétál, szótárfüzettel a kezében.':'Sétál a parkban.'):
          i>=10?'Társaságot keres.':'Leül egy kávéra, és megáll egy kis időre.',
        room_poses:[{...p.room_poses[0],expression:park?(i===0?'seta-park-vazlat':i===1?'seta-park-szotar':'seta-park'):'ulo-kavezo',height:park?460:234}]};
      return {...p,beach_outfit:null,sprites:forest?[]:row,sprites_shirtless:forest?row:[],
        activity:forest?'A hokedlin ül a parkoló szélén.':'A kanapén üldögél.',
        room_poses:[{...p.room_poses[0],expression:forest?'ulo-hokedli':'ulo-kanape'}]};
    });
    if(!water){
      room.node={...room.node,location_id,dress_code:null,name:site,short_name:crowd?(park?'Park':'Kávézó'):forest?'Parkoló':'Kanapé',meeting_outfit:forest?'if_shirtless_only':null};
      room.image_id='photo-'+site;room.image_sha256='hash-'+site;
      const calibration={views:{},floor:[[.25,.78,.45],[.63,.8,.42]],actorPoses:{},activityPoses:{}};
      for(const [i,p] of people.entries()){
        const mark={kind:forest?'scheduled':'sofa',expression:p.room_poses[0].expression,x:i?.60:.30,y:.31,width:.112,frameFit:true};
        if(crowd){
          const point={x:.3,y:park?.33:.38,width:park?.075:.15};
          const cue=park?(i===0?'vázlatokat készít':i===1?'szótárfüzettel':'sétál'):'leül egy kávéra';
          calibration.activityPoses[p.id]=[{...mark,...point,kind:'scheduled',outfit:'dressed',markers:[cue],
            slots:[{...point,x:.60}]}];
        }else if(forest)calibration.activityPoses[p.id]=[{...mark,outfit:'shirtless',markers:['hokedlin ül']}];
        else calibration.actorPoses[p.id]=mark;
      }
      room.room_calibration={image_id:room.image_id,image_sha256:room.image_sha256,calibration};
    }
    room.node.parent_id='sample-town';
    world.nodes=[{id:'sample-town',kind:'place',name:'Próba',short_name:'Próba',placed:true},room.node];
    const layout=calibratedRoom(room),slots=assignActivitySlots(people,
      new Map(people.map(p=>[p.id,roomPoseSprite(p,null,layout,null,visibleOutfit(p,room.node,null))])),{room:layout});
    const entry_pose=entryPose({...room,location_id,people:people.map(p=>!crowd?p:{...p,visible_cut:{
      expression:p.room_poses[0].expression,outfit:'dressed',state:park?'standing':'seated',slot_index:slots.get(p.id)?.slot_index}})});
    const result={site,width,height,night,pair,states:{}};
    const states=continuity?['arrival','greeting','group','reload','stand',...(crowd?['overflow']:[])]:['arrival','greeting','silent','stand','return'];
    for(const state of states){
      const multiple=pair&&(!continuity||!['greeting','overflow'].includes(state));
      const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
      page.setDefaultTimeout(4500);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const request=route.request(),u=new URL(request.url());
        if(u.origin!==origin||request.method()!=='GET')return route.abort();
        if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="hu"><head><meta charset="utf-8">'+styles+'</head><body><main id="content"></main><dialog id="dialog"><div id="dialog-content"></div></dialog><div id="toast"></div></body></html>'});
        if(/^\/(api\/sprites|media|thumb|api\/play\/night-art)\//.test(u.pathname)){
          const key=u.pathname.startsWith('/api/sprites/')?u.pathname.split('/').at(-1):water?'bg-'+night:'site-'+Number(forest||park);
          return route.fulfill({contentType:'image/png',body:Buffer.from(png[park&&key.startsWith('sample-')?key.replace(/-0$/,'-1'):key],'base64')});
        }
        return route.continue();
      });
      const opened=!['arrival','return'].includes(state);
      const talk={...(multiple?group:chat),participants:multiple?people.slice(0,2):undefined,location_id,entry_pose,
        lines:[{speaker:'character',speaker_id:w.a.id,speaker_name:w.a.name,created_at:'1',text:'Szia!',beat:'talk'},
          ...(state==='silent'||state==='stand'?[{speaker:'character',speaker_id:w.a.id,speaker_name:w.a.name,created_at:'2',text:state==='stand'?'*Felállok.*':'*Rád mosolygok.*',beat:'talk',turn_start:true}]:[])],
        expressions:continuity&&opened&&state!=='stand'?{[w.a.id]:'mosoly'}:{},mood:null,body:null,clothing:{people:[]}};
      if(park&&state==='stand')talk.lines.at(-1).text='*Megállok a pad mellett.*';
      if(state==='overflow'){
        talk.character=people[2];talk.lines[0].speaker_id=people[2].id;talk.lines[0].speaker_name=people[2].name;
        talk.expressions={[people[2].id]:'mosoly'};
      }
      const overview={...world,node_id:room.node.id,clock:{...world.clock,slot_index:night?3:1},open_conversation:opened?{id:talk.id,character_id:talk.character.id}:null};
      const here={...room,night_image:night?'/api/play/night-art/fixture':null,people:opened?people.map(p=>({...p,activity:''})):people};
      await page.goto(origin);
      await page.evaluate(async({overview,here,talk})=>{
        localStorage.setItem('lu-play-tour-v1','done');
        const {installPlayUI}=await import('/play.js');
        const ui=installPlayUI({$:s=>document.querySelector(s),$$:s=>[...document.querySelectorAll(s)],esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),toast(){},exit(){},
          api:async(route,body)=>{
            if(body)throw Error('Unexpected request '+route);
            if(route.startsWith('/api/play?')||route==='/api/play')return overview;
            if(route.startsWith('/api/play/place/'))return here;
            if(route.startsWith('/api/play/conversations/'))return talk;
            if(route==='/api/play/settings')return {auto_scene:false,text_speed:'instant'};
            if(route.startsWith('/api/play/eta'))return {minutes:{}};
            return {};
          }});
        await ui.render(document.querySelector('#content'));
      },{overview,here,talk});
      const prefix=[width,...(continuity?[site]:[night?'night':'day',multiple?'pair':'solo']),state].join('-');
      try{
        const cast=state==='overflow'?[here.people[2]]:here.people.slice(0,multiple?2:1),roomView=calibratedRoom(here),active=opened?talk:null;
        const chosen=cast.map(p=>{
          const outfit=visibleOutfit(p,room.node,active);
          const pose=gardonyActivitySprite(p,active,roomView,outfit)||roomPoseSprite(p,active,roomView,null,outfit);
          return (pose||sceneOutfitSprite(p,outfit,active?.expressions[p.id],active))?.id;
        });
        await page.waitForFunction(count=>{
          const figs=[...document.querySelectorAll('.vn-stage img[data-sprite]')];
          return document.querySelector('.vn-bg-current')?.naturalWidth&&figs.length===count&&figs.every(f=>f.naturalWidth);
        },cast.length);
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const boxes=await page.locator('.vn-stage img[data-sprite]').evaluateAll(nodes=>nodes.map(el=>{
          const b=el.getBoundingClientRect();
          return [el.dataset.sprite,b.x,b.bottom,b.width,b.height];
        }));
        assert.deepEqual(errors,[]);
        assert.deepEqual(boxes.map(b=>b[0]),chosen);
        assert.equal(boxes[0][0],state==='overflow'?'sample-2-0':state==='stand'?'sample-0-1':'sample-0-0');
        if(crowd&&state==='arrival'){
          await page.waitForFunction(count=>{
            const cards=[...document.querySelectorAll('.vn-crowd-portrait [data-portrait-sprite]')];
            return cards.length===count&&cards.every(el=>el.naturalWidth);
          },count-2);
        }
        if(crowd){
          const obstacles=await page.locator('.vn-stage .vn-figure').evaluateAll(nodes=>nodes.map(el=>{
            const rect=(el.querySelector('[data-sprite]')||el).getBoundingClientRect();
            return [rect.left,rect.top,rect.right,rect.bottom];
          }));
          for(const [i,[l,t,r,b]] of obstacles.entries()){
            assert.ok(l>=0&&t>=0&&r<=width&&b<=height);
            for(const [x,y,z,h] of obstacles.slice(0,i))assert.ok(l>=z||r<=x||t>=h||b<=y,JSON.stringify(obstacles));
          }
        }
        if(opened)assert.equal(await page.locator('#play-input').count(),1);
        if(continuity&&opened&&state!=='stand'){
          await page.waitForFunction(()=>document.querySelector('.vn-expression img')?.naturalWidth);
          const faces=await page.locator('.vn-expression').evaluateAll(nodes=>nodes.map(el=>[el.dataset.speaker,el.dataset.expression]));
          assert.deepEqual(faces,state==='overflow'?[[people[2].id,'sample-2-3']]:[[w.a.id,'sample-0-3']]);
        }
        if(!['arrival','stand','overflow'].includes(state))assert.deepEqual(boxes,result.states.arrival.slice(0,cast.length));
        if(state==='stand'&&multiple)assert.deepEqual(boxes[1],result.states.arrival[1]);
        if(!water&&!crowd){
          const bg=await page.locator('.vn-bg-current').boundingBox();
          for(const [i,b] of boxes.entries()){
            if(state==='stand'&&!i)continue;
            const left=bg.x+bg.width*(i?.60:.30);
            const top=bg.y+bg.height*.31;
            const contact=top+bg.width*.112*227/180;
            assert.ok(Math.abs(b[1]-left)<1.5&&Math.abs(b[2]-b[4]*7/234-contact)<1.5,JSON.stringify({b,bg,left,contact}));
          }
          if(state==='reload')assert.deepEqual(boxes,result.states.group);
        }
        result.states[state]=boxes;
      }catch(e){console.error(output,prefix,errors);throw e;}
      finally{await page.screenshot({path:path.join(output,prefix+'.png'),animations:'disabled'});await page.close();}
    }
    results.push(result);
  }
  await writeFile(path.join(output,'measurements.json'),JSON.stringify(results,null,2));
  console.log({states:results.length*(crowd?6:5),output});
}finally{
  await browser.close();
  for(const f of cleanup.reverse())await f();
}
