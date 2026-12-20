import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {discoveryHTML} from '../app/public/play-arrival.js';

test('a folded arrival shows a short optional invitation without trusting title markup or exposing the token',()=>{
  assert.equal(discoveryHTML(null,String),'');
  const html=discoveryHTML({title:'<b>Próba',token:'hidden-token'},s=>s.replace('<','&lt;'),true);
  assert.doesNotMatch(html,/<b>Próba|hidden-token/);
  assert.match(html,/&lt;b>Próba/);
  assert.match(html,/data-discovery="dismiss"/);
  assert.equal(html.match(/disabled/g)?.length,2);
});

test('a shore challenge is a concrete local wager and survives the first answer without inventing a winner',async t=>{
  const w=await arrivalWorld(t,{wish:'game'});
  await w.wait();
  const p=await w.place();
  assert.equal(p.node.ambience,'shore');
  const event=p.initiative;
  assert.equal(event?.kind,'challenge');
  assert.match(event.text,/víz|part/);
  await w.call('/api/play/initiatives/'+event.id+'/respond',{action:'accept',expectedRevision:event.revision});
  await w.start('in_person','Hogyan kezdjük?');
  assert.ok(w.requests.some(r=>JSON.stringify(r).includes('Nincs még győztes')));
});

test('a typed wager response shapes this very turn, but a question or a quotation leaves the offer open',async t=>{
  for(const [text,expected] of [['Benne vagyok!',true],['Áll az alku.',true],['Benne vagyok?',false],['Azt mondta, hogy „benne vagyok”.',false]]){
    const w=await arrivalWorld(t,{wish:'game'});
    await w.wait();
    const event=(await w.place()).initiative;
    await w.start('in_person',text);
    assert.equal(w.requests.at(-1).user.includes('Nincs még győztes'),expected);
    assert.equal(w.app.db.prepare('select state from play_initiatives where id=?').get(event.id).state,expected?'accepted':'offered');
  }
});

const choices=(a,b)=>[{key:'A',text:'Megállok.',to:a},{key:'B',text:'Továbbmegyek.',to:b}];
const story={id:'setan',title:'Váratlan kitérő',setting:'kaloz',transport:'foot',content:'everyday',start:'s1',nodes:{
  s1:{text:'A sétán valaki int neked.',choices:choices('s2','s3')},s2:{text:'Megállsz.',choices:choices('s4','s5')},s3:{text:'Továbbmész.',choices:choices('s4','s5')},
  s4:{text:'Beszélgettek.',choices:choices('s6','s7')},s5:{text:'Hallgattok.',choices:choices('s6','s7')},s6:{text:'Elbúcsúztok.',choices:choices('e1','e2')},s7:{text:'Kezet fogtok.',choices:choices('e1','e2')},
  e1:{text:'Jó volt.',ending:'good'},e2:{text:'Ennyi.',ending:'neutral'}}};
async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>0});
  const file=join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  const target=await w.call('/api/locations',{name:'Teszt söröző',kind:'tag'});
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Káloz',kind:'place',parent_id:null,placed:true,archived:false,order:0},
    {...nodes[0],id:'target',source_id:target.id,name:'Teszt söröző',order:1});
  await writeFile(file,JSON.stringify(canvas));
  await w.call('/api/play/stories/import',{text:JSON.stringify({stories:[story]})});
  w.trip=node_id=>w.call('/api/play/travel',{instant:true,node_id});
  w.runs=()=>w.app.db.prepare('SELECT count(*) n FROM play_story_runs').get().n;
  w.stale=async token=>assert.equal((await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/discovery',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token})})).status,409);
  return w;
}
test('instant travel only offers a story, reloading cannot reroll or double-start it',async t=>{
  const w=await setup(t),p=await w.trip('target');
  assert.ok(!p.trip.story);
  assert.equal(p.discovery?.title,story.title);
  assert.equal(p.node.ambience,'pub');
  assert.deepEqual(Object.keys(p.discovery).sort(),['title','token']);
  assert.ok(!(await w.call('/api/play/place/target?preview=1')).discovery);
  assert.deepEqual((await w.call('/api/play/place/target')).discovery,p.discovery);
  await w.stale('wrong');
  assert.equal(w.runs(),0);
  const r=await w.call('/api/play/discovery',{token:p.discovery.token});
  assert.equal(r.story.story.id,story.id);
  await w.stale(p.discovery.token);
  assert.equal(w.runs(),1);
  assert.equal(w.requests.length,0);
});
test('a passing story expires on departure, dismissal, editing, or switching stories off',async t=>{
  const w=await setup(t),first=(await w.trip('target')).discovery;
  assert.ok(first);
  const second=await w.trip('n-cafe');
  await w.stale(first.token);
  await w.call('/api/play/discovery',{token:second.discovery.token,dismiss:true});
  await w.stale(second.discovery.token);
  const edited=(await w.trip('target')).discovery;
  w.app.db.prepare("UPDATE play_stories SET story_json=json_set(story_json,'$.title','Más cím') WHERE id=?").run(story.id);
  await w.stale(edited.token);
  assert.ok(!(await w.call('/api/play/place/target')).discovery);
  const last=(await w.trip('n-cafe')).discovery;
  await w.call('/api/play/settings',{story_rate:'off'});
  await w.stale(last.token);
  assert.ok(!(await w.trip('target')).discovery);
  assert.equal(w.runs(),0);
  assert.equal(w.requests.length,0);
});
