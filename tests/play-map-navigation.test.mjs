import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapViewport,clampMapViewport,installMapNavigation,clusterMapPresence,layoutMapPresence,mapCoverCrop,mapPersonEntry,overlaps} from '../app/public/play-map-layout.js';
import {mapSvg} from '../app/public/play-map.js';
import {townMapSvg} from '../app/public/play-town-map.js';
import {atlasDestination} from '../app/public/play-atlas.js';
import {livingWorld} from './helpers/living-world.mjs';

test('the atlas previews the same entrance as travel and counts people at the whole destination',()=>{
  const house={id:'house',origin_id:'door',image_id:'other'},door={id:'door',image_id:'entrance'};
  const lookup=id=>id==='door'?door:null,people=id=>id==='house'?[{name:'Béla'}]:[];
  assert.deepEqual(atlasDestination(house,lookup,people),{entry:door,imageId:'entrance',people:people('house')});
  assert.equal(atlasDestination(house,()=>null,people).imageId,null);
  assert.equal(atlasDestination({...door,image_busy:true},lookup,people).imageId,null);
});

test('the original night plate stays directly registered to its map with no invented scenery',()=>{
  const args={town:{id:'town',name:'Káloz'},pins:[],saved:{},slot:1,esc:String,ariaLabel:'Káloz'};
  const painted=townMapSvg({...args,image:'day',nightImage:'night',slot:3});
  assert.match(painted,/href="night"/);assert.doesNotMatch(painted,/atlas-car|atlas-flight/);
  assert.doesNotMatch(townMapSvg({...args,editing:true,image:'day'}),/atlas-sky/);
});

test('map zoom anchors the point beneath the cursor and stays inside the map',()=>{
  const base={x:0,y:0,width:1200,height:720};
  const zoomed=mapViewport(base,base,2,{x:.25,y:.75});
  assert.deepEqual(zoomed,{x:150,y:270,width:600,height:360});
  assert.deepEqual(mapViewport(base,zoomed,.1),base);
  assert.deepEqual(mapViewport(base,base,99,{x:0,y:0}),{x:0,y:0,width:240,height:144});
  assert.deepEqual(clampMapViewport(base,{x:-500,y:9999,width:600,height:360}),{x:0,y:360,width:600,height:360});
  const narrowHome={x:360,y:0,width:480,height:720};
  const overview=mapViewport(base,narrowHome,.1,{x:.5,y:.5},narrowHome);
  assert.equal(overview.width,base.width,'a narrow window can zoom out to the whole map');
  assert.ok(overview.height>=base.height);
});

test('nearby people group without swallowing a long chain of distinct places',()=>{
  const items=[{id:'a',x:0,y:0},{id:'b',x:55,y:0},{id:'c',x:110,y:0},{id:'d',x:400,y:0}];
  const groups=clusterMapPresence(items,72);
  assert.deepEqual(groups.map(g=>g.items.map(p=>p.id)),[['a','b'],['c'],['d']]);
  assert.equal(groups[0].x,27.5);
  assert.equal(clusterMapPresence([{id:'a',x:0,y:0},{id:'b',x:110,y:0}],72).length,2,'zooming apart separates the places');
});

test('portrait markers stay reachable around controls and retain their actual anchors',()=>{
  const groups=[{x:190,y:35,width:80,height:70,items:[{id:'a',x:190,y:35}]},{x:220,y:80,width:80,height:70,items:[{id:'b',x:220,y:80}]}];
  const reserved=[{x:150,y:0,width:150,height:50}],placed=layoutMapPresence(groups,390,600,reserved);
  const rect=g=>({x:g.placedX-g.width/2,y:g.placedY-g.height,width:g.width,height:g.height});
  for(const g of placed){assert.equal(overlaps(rect(g),reserved[0],4),false);assert.ok(g.placedY>=g.height);assert.ok(g.placedX>=g.width/2);}
  assert.equal(overlaps(rect(placed[0]),rect(placed[1]),4),false);
  assert.deepEqual(placed[0].items[0],{id:'a',x:190,y:35},'actual position is preserved for the leader line');
});

test('map portraits use only a valid crop for the currently selected cover',()=>{
  assert.deepEqual(mapCoverCrop(JSON.stringify({media_id:'a',x:.1,y:.2,w:.3,h:.4}),'a'),{x:.1,y:.2,w:.3,h:.4});
  assert.equal(mapCoverCrop({media_id:'other',x:0,y:0,w:1,h:1},'a'),null);
  assert.equal(mapCoverCrop({media_id:'a',x:.9,y:0,w:.5,h:1},'a'),null);
  assert.equal(mapCoverCrop('{bad','a'),null);
});

test('a person inside a room is approached through the mapped building entrance',()=>{
  const town={id:'town'},house={id:'house',parent_id:'town',origin_id:'living'},bedroom={id:'bedroom',parent_id:'house'},nodes=new Map([town,house,bedroom].map(n=>[n.id,n]));
  assert.equal(mapPersonEntry(bedroom,new Set(['house']),id=>nodes.get(id),()=>town),house);
  assert.equal(mapPersonEntry(bedroom,new Set(),id=>nodes.get(id),()=>town),town);
  assert.equal(mapPersonEntry({id:'bad',parent_id:'bad'},new Set(['house']),id=>({id,parent_id:id}),()=>town),null);
});

test('Play overview returns the selected cover crop and current video-frame metadata',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  db.prepare('INSERT INTO media(id,relative_path,folder,kind,size,modified_at,created_at) VALUES(?,?,?,?,?,?,?)').run('photo','photo.png','','image',1,'2026-01-01','2026-01-01');
  db.prepare('UPDATE characters SET cover_id=? WHERE id=?').run('photo',w.a.id);
  const crop={media_id:'photo',x:.1,y:.2,w:.3,h:.4};
  db.prepare('INSERT INTO character_ui(character_id,cover_crop) VALUES(?,?) ON CONFLICT(character_id) DO UPDATE SET cover_crop=excluded.cover_crop').run(w.a.id,JSON.stringify(crop));
  db.prepare('INSERT INTO media(id,relative_path,folder,kind,size,modified_at,created_at) VALUES(?,?,?,?,?,?,?)').run('video','video.mp4','','video',1,'2026-01-01','2026-01-01');
  db.prepare('UPDATE characters SET cover_id=? WHERE id=?').run('video',w.b.id);
  db.prepare('INSERT INTO character_cover_frames(character_id,media_id,time_seconds,data_url,source_crop_json,source_size,source_mtime,captured_at) VALUES(?,?,?,?,?,?,?,?)').run(w.b.id,'video',1,'synthetic','{}',1,'2026-01-01','2026-01-02');
  const people=(await w.call('/api/play')).people,photo=people.find(p=>p.id===w.a.id),video=people.find(p=>p.id===w.b.id);
  assert.equal(photo.cover_id,'photo');assert.deepEqual(JSON.parse(photo.cover_crop),crop);assert.equal(photo.cover_frame,null);
  assert.equal(video.cover_id,'video');assert.equal(video.cover_frame.captured_at,'2026-01-02');
});

test('presence is a separate keyboard control from entering a town or location',()=>{
  const esc=s=>String(s),town={id:'town',name:'Káloz'},people=[{name:'Aladár'},{name:'Béla'}];
  const world=mapSvg({towns:[town],region:{id:'outskirts',name:'Káloz határa'},label:n=>n.name,peopleIn:()=>people,palorTownId:null,slot:1,esc,ariaLabel:'Térkép'});
  assert.match(world,/href="\/atlas-valley\.jpg"/);
  assert.match(world,/data-play-region="outskirts" role="button" tabindex="0"/);
  assert.match(world,/data-map-people="town" role="button" tabindex="0"/);
  assert.match(world,/data-play-town="town"/);
  assert.match(world,/data-map-people="outskirts"/);
  assert.match(world,/class="lm-count"[\s\S]*?>2<\/text>/);
  assert.doesNotMatch(world,/lm-stem|map-presence-lines/);
  const args={town,pins:[{id:'cafe',name:'Kávézó',kind:'shop',count:2,people:people.map(p=>p.name),avatars:["private-portrait.jpg"],rooms:0}],saved:{cafe:[600,360]},slot:1,esc,ariaLabel:'Káloz'};
  const map=townMapSvg(args);
  assert.match(map,/data-town-pin="cafe"/);assert.match(map,/data-map-people="cafe" role="button" tabindex="0"/);
  assert.doesNotMatch(map,/private-portrait|map-presence-lines/);
  assert.doesNotMatch(townMapSvg({...args,editing:true}),/data-map-people=/,'editing keeps badges from intercepting pin dragging');
});

test('map controls, drag and pinch change only the viewport and do not turn a drag into a click',()=>{
  const handlers={},buttons=Object.fromEntries(['in','out','reset'].map(key=>[key,{}]));
  const svg={viewBox:{baseVal:{x:0,y:0,width:1200,height:720}},getBoundingClientRect:()=>({left:0,top:0,width:1200,height:720}),
    setAttribute(name,value){if(name==='viewBox')this.current=value;},setPointerCapture(){},addEventListener(name,fn){handlers[name]=fn;}};
  const controls={querySelector(selector){return buttons[selector.match(/"(.*?)"/)[1]];}};
  const updates=[];installMapNavigation(svg,controls,null,view=>updates.push(view));
  buttons.in.onclick();assert.ok(updates.at(-1).width<1200);
  const beforeKey=updates.at(-1).x;handlers.keydown({target:svg,key:'ArrowRight',preventDefault(){}});assert.ok(updates.at(-1).x>beforeKey,'keyboard pans the map');
  const event=(pointerId,x,y)=>({pointerId,pointerType:'touch',clientX:x,clientY:y,preventDefault(){},stopImmediatePropagation(){this.stopped=true;}});
  handlers.pointerdown(event(1,600,360));handlers.pointermove(event(1,700,360));handlers.pointerup(event(1,700,360));
  const click=event(1,700,360);handlers.click(click);assert.equal(click.stopped,true);
  const before=updates.at(-1).width;
  handlers.pointerdown(event(1,500,360));handlers.pointerdown(event(2,700,360));handlers.pointermove(event(2,800,360));
  assert.ok(updates.at(-1).width<before,'pinching apart zooms in');
  handlers.pointerup(event(1,500,360));handlers.pointerup(event(2,800,360));
  buttons.reset.onclick();assert.deepEqual(updates.at(-1),{x:0,y:0,width:1200,height:720});
});

function cameraFixture(){
  let now=0,frame=null,saved,current;
  const handlers={},buttons={in:{},out:{},reset:{}},pins=[];
  const win={performance:{now:()=>now},matchMedia:()=>({matches:false}),
    requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame:()=>{frame=null;}};
  const identity={inverse(){return this;}};
  const svg={viewBox:{baseVal:{x:0,y:0,width:1200,height:720}},ownerDocument:{defaultView:win},dataset:{},
    getBoundingClientRect:()=>({left:0,top:0,width:1200,height:720}),getScreenCTM:()=>identity,
    createSVGPoint:()=>({matrixTransform(m){return {x:m.x,y:m.y,matrixTransform(){return this;}};}}),
    querySelector:()=>null,querySelectorAll:()=>pins,setAttribute(){},addEventListener:(type,fn)=>{handlers[type]=fn;}};
  const controls={querySelector:s=>buttons[s.split('"')[1]]};
  installMapNavigation(svg,controls,null,(a,b)=>{saved=a;current=b;},{fill:true});
  const send=(type,x,y,extra={})=>handlers[type]({type,clientX:x,clientY:y,timeStamp:now,pointerId:1,pointerType:'touch',preventDefault(){},...extra});
  return {svg,buttons,send,get saved(){return saved;},get view(){return current;},
    tick(dt){now+=dt;const fn=frame;frame=null;fn?.(now);},
    pin(x,y){const pin={getScreenCTM:()=>({x,y}),getAttribute:()=>null};pins.push(pin);return pin;}};
}

test('the camera starts movable on both axes, keeps the wheel anchor throughout easing and coasts after drag',()=>{
  const c=cameraFixture(),home=c.view;
  assert.ok(home.x>0&&home.y>0);
  c.send('wheel',360,252,{deltaY:-120});c.tick(50);
  const mid=c.view;c.tick(200);
  assert.ok(home.width>mid.width&&mid.width>c.view.width);
  for(const v of [mid,c.view]){
    assert.ok(Math.abs(v.x+v.width*.3-home.x-home.width*.3)<1e-6);
    assert.ok(Math.abs(v.y+v.height*.35-home.y-home.height*.35)<1e-6);
  }
  c.send('pointerdown',500,330);c.tick(22);c.send('pointermove',540,330);
  const release=c.view.x;c.send('pointerup',540,330);c.tick(120);
  assert.ok(c.view.x<release);
  c.buttons.reset.onclick();c.tick(400);assert.deepEqual(c.view,home);
});

test('a pinch follows the moving midpoint and a double tap zooms without activating travel',()=>{
  const c=cameraFixture(),home=c.view;
  c.send('pointerdown',450,360);c.send('pointerdown',750,360,{pointerId:2});
  c.send('pointermove',850,390,{pointerId:2});
  assert.ok(Math.abs(c.view.x+c.view.width*650/1200-600)<1e-6);
  assert.ok(Math.abs(c.view.y+c.view.height*375/720-360)<1e-6);
  c.send('pointerup',850,390,{pointerId:2});c.send('pointerup',450,360);
  const pinched=c.view.width;assert.ok(pinched<home.width);
  for(let i=0;i<2;i++){c.tick(110);c.send('pointerdown',600,360);c.send('pointerup',600,360);}
  c.tick(350);assert.ok(c.view.width<pinched);
});

test('a destination flight is reversible, interruptible and never overwrites the saved framing',async()=>{
  const c=cameraFixture(),home=c.saved,pin=c.pin(730,420);
  const flight=c.svg.flyToPin(pin);c.tick(240);assert.ok(c.view.width<home.width);assert.deepEqual(c.saved,home);
  c.tick(400);assert.equal(await flight,true);assert.ok(Math.abs(c.view.x+c.view.width/2-730)<1e-6);
  const back=c.svg.restoreMapCamera();c.tick(100);assert.deepEqual(c.saved,home);
  c.tick(400);assert.equal(await back,true);assert.deepEqual(c.view,home);
  const cancelled=c.svg.flyToPin(pin);c.tick(100);c.send('pointerdown',400,200);
  assert.equal(await cancelled,false);
});

test('only intentional extra zoom near a visible ground point opens the optional photo',()=>{
  const c=cameraFixture(),near=c.pin(602,360);c.pin(650,360);
  const opened=[];c.svg.onMapDive=p=>opened.push(p);
  for(let i=0;i<5;i++){c.buttons.in.onclick();c.tick(300);}
  assert.deepEqual(opened,[]);
  c.send('wheel',40,40,{deltaY:-120});c.tick(220);assert.deepEqual(opened,[]);
  c.buttons.in.onclick();assert.deepEqual(opened,[near]);
  c.buttons.in.onclick();assert.equal(opened.length,1);
});

test('pulling out first fits the town, then a deliberate extra zoom returns to its parent once',()=>{
  const c=cameraFixture();let returns=0;
  c.svg.onMapRise=()=>returns++;
  c.buttons.out.onclick();c.tick(350);
  assert.equal(c.view.width,1200);
  assert.equal(returns,0);
  c.send('wheel',600,360,{deltaY:2});c.tick(40);
  assert.equal(returns,0);
  c.buttons.out.onclick();c.buttons.out.onclick();
  assert.equal(returns,1);
});
