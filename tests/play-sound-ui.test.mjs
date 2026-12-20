import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {livingWorld} from './helpers/living-world.mjs';
import {createPlaySound} from '../app/public/play-sound.js';

const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');

test('Play serves the locally generated ambience module',async t=>{
  const {app}=await livingWorld(t);
  const url='http://127.0.0.1:'+app.server.address().port;
  const res=await fetch(url+'/play-sound.js');
  assert.equal(res.status,200);
  assert.match(res.headers.get('content-type'),/javascript/);
  assert.match(await res.text(),/export function createPlaySound/);
});

test('sound remains local and starts only with trusted volume input',async()=>{
  const calls=[],elements={},$=id=>elements[id]??={};
  let contexts=0;
  const sound=createPlaySound({AudioContext:class{constructor(){contexts++;this.state='running';}}});
  const settings=source.slice(source.indexOf('  async function renderSettings('),source.indexOf('  // Pop-up stories:'));
  await runInNewContext(settings+'\nrenderSettings();',{
    $,sound,t:key=>key,wrap:f=>f,api:(...args)=>{calls.push(args);return {};},renderStories(){},
  });
  assert.match($('#play-body').innerHTML,/id="ps-ambience"[^>]*value="0"/);
  const change=$('#ps-ambience').oninput;
  change({target:{value:'68'},isTrusted:false});
  assert.equal(sound.level,0);
  assert.equal(contexts,0);
  change({target:{value:'37'},isTrusted:true});
  assert.equal(sound.level,37);
  assert.equal($('#ps-ambience-level').textContent,'37%');
  assert.equal(contexts,1);
  change({target:{value:'0'},isTrusted:true});
  assert.equal(sound.level,0);
  assert.match($('#ps-ambience-level').textContent,/kikapcsolva/i);
  assert.deepEqual(calls,[['/api/play/settings']]);
});

test('only active Play scenes use the current place sound and stop on exit',()=>{
  assert.ok(source.includes("from './play-sound.js'"));
  assert.ok(source.includes('studio?null:createPlaySound()'));
  assert.ok(source.includes("if(mode==='place'&&result&&(result.node?.id||nodeId)!==data?.node_id)sound?.scene(null)"));
  assert.ok(source.includes("if(mode!=='place'||!current)sound?.scene(null)"));
  assert.ok(source.includes('leave:()=>{sound?.scene(null)'));
  const show=source.slice(source.indexOf('  async function showPlace('),source.indexOf('    const street=',source.indexOf('  async function showPlace(')));
  const calls=[],p={node:{ambience:'shore',id:'beach',location_id:'loc'}};
  const state={sound:{scene:(...args)=>calls.push(args)},studio:false,synced:true,document:{body:{classList:{contains:()=>true}}},data:{node_id:'beach',clock:{slot_index:3}},p};
  runInNewContext(show+'}\nshowPlace(p);',state);
  state.data.node_id='elsewhere';
  runInNewContext(show+'}\nshowPlace(p);',state);
  state.studio=true;
  runInNewContext(show+'}\nshowPlace(p);',state);
  assert.deepEqual(calls,[['shore','loc',3],[null,'loc',3]]);
});

test('stored volume needs a trusted gesture in the active Play view',()=>{
  const keys=source.slice(source.indexOf('  function bindKeys('),source.indexOf('    setInterval(refreshLocalPresence,'));
  const events={},target={};
  let active=true,starts=0;
  const state={sound:{level:35,unlock:()=>starts++},root:{contains:t=>t===target},keysBound:false,studio:false,
    document:{body:{classList:{contains:()=>active}},addEventListener:(name,fn)=>{events[name]=fn;}}};
  runInNewContext(keys+'}\nbindKeys();',state);
  events.click({target,isTrusted:false});
  events.click({target:{},isTrusted:true});
  active=false;
  events.keydown({target,isTrusted:true});
  assert.equal(starts,0);
  active=true;
  events.click({target,isTrusted:true});
  events.keydown({target,isTrusted:true});
  assert.equal(starts,2);
});
