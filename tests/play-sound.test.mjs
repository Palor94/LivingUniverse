import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPlaySound} from '../app/public/play-sound.js';

function fixture(){
  const env=new EventTarget(),saved=new Map(),contexts=[];
  env.document=Object.assign(new EventTarget(),{hidden:false});
  env.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,String(v))};
  const parameter=()=>({value:0,changes:[],setTargetAtTime(...event){this.changes.push(event);}});
  const node=props=>Object.assign({connect(next){this.next=next;return next;},disconnect(){this.next=null;}},props);
  const source=()=>node({frequency:parameter(),start(at){this.started=at;},stop(at){this.stopped=at;}});
  env.AudioContext=class{
    constructor(){
      contexts.push(this);
      this.sampleRate=24000;this.currentTime=1;this.destination=node({});
      this.sources=[];this.filters=[];this.gains=[];this.tones=[];this.state='running';
    }
    createGain(){const g=node({gain:parameter()});this.gains.push(g);return g;}
    createBiquadFilter(){const f=node({frequency:parameter(),Q:parameter()});this.filters.push(f);return f;}
    createBuffer(_channels,length){const data=new Float32Array(length);return {getChannelData:()=>data};}
    createBufferSource(){const s=source();this.sources.push(s);return s;}
    createOscillator(){const s=source();this.tones.push(s);return s;}
    close(){this.state='closed';return Promise.resolve();}
    resume(){this.state='running';return Promise.resolve();}
  };
  return {env,saved,contexts};
}

test('sound is opt-in, local, bounded and starts only after unlocking',async()=>{
  const {env,contexts,saved}=fixture(),audio=createPlaySound(env);
  assert.equal(audio.available,true);
  assert.equal(audio.level,0);
  audio.scene('shore','private-location',1);
  await audio.unlock();
  assert.equal(contexts.length,0);
  audio.setLevel(140);
  assert.equal(audio.level,100);
  assert.equal(contexts.length,0);
  assert.equal(createPlaySound(env).level,100);
  assert.deepEqual([...saved.values()],['100']);
  await audio.unlock();
  const [ctx]=contexts;
  assert.equal(ctx.sources.length,1);
  assert.equal(ctx.sources[0].loop,true);
  const master=ctx.gains.find(g=>g.next===ctx.destination);
  assert.equal(master.gain.value,0);
  const [high,,fade]=master.gain.changes.at(-1);
  assert.ok(high>0&&high<.5&&fade>.05);
  audio.setLevel(27);
  assert.ok(master.gain.changes.at(-1)[0]<high);
  audio.setLevel(-7);
  assert.equal(audio.level,0);
  assert.equal(master.gain.changes.at(-1)[0],0);
  assert.ok(ctx.sources[0].stopped>ctx.currentTime);
  audio.setLevel(NaN);
  assert.equal(audio.level,0);
});

test('all seven places have different filtered ambience and brief, softly started cues',async()=>{
  const {env,contexts}=fixture(),audio=createPlaySound(env);
  audio.setLevel(35);
  const places=['shore','sauna','gym','pub','outdoors','truck','home'];
  for(const [i,kind] of places.entries()){
    audio.scene(kind,'room',0);
    await audio.unlock();
    const [ctx]=contexts,src=ctx.sources.at(-1);
    assert.equal(contexts.length,1);
    assert.equal(ctx.sources.length,i+1);
    if(i>0)assert.ok(ctx.sources[i-1].stopped>ctx.currentTime);
    const data=src.buffer.getChannelData(0);
    assert.ok(data.length>=ctx.sampleRate*4);
    assert.ok(data.some(v=>Math.abs(v)>.001));
    assert.ok(data.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
    assert.equal(ctx.filters.at(-1).type,'lowpass');
    assert.ok(ctx.tones.at(-1).stopped>ctx.tones.at(-1).started);
    assert.equal(ctx.tones.at(-1).next.gain.value,0);
  }
  const [ctx]=contexts;
  assert.equal(new Set(ctx.filters.map(f=>f.frequency.value)).size,places.length);
  const n=ctx.tones.length;
  audio.scene('home','room',0);
  audio.scene('home','room',3);
  await audio.unlock();
  assert.equal(ctx.tones.length,n,'no repeated arrival on refresh or clock change');
  assert.equal(ctx.sources.length,places.length);
  audio.scene('home','next-room',3);
  assert.ok(ctx.tones.length>n);
  audio.scene(null);
  assert.ok(ctx.sources.at(-1).stopped);
  await audio.unlock();
  assert.equal(ctx.sources.length,places.length+1);
});

test('hidden pages, stale resumes and missing or blocked browser APIs stay silent',async()=>{
  const {env,contexts}=fixture(),audio=createPlaySound(env);
  audio.setLevel(38);audio.scene('pub','x',1);
  await audio.unlock();
  env.document.hidden=true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(contexts[0].sources[0].stopped);
  await audio.unlock();
  assert.equal(contexts.length,1);
  env.document.hidden=false;
  await audio.unlock();
  const ctx=contexts.at(-1);
  env.dispatchEvent(new Event('pagehide'));
  assert.ok(ctx.sources.at(-1).stopped);
  const silent=createPlaySound({});
  assert.equal(silent.available,false);
  silent.setLevel(50);silent.scene('gym','x',1);await silent.unlock();
  const denied=fixture().env;
  Object.defineProperty(denied,'localStorage',{get(){throw Error('disabled');}});
  denied.AudioContext=class{constructor(){throw Error('blocked');}};
  const blocked=createPlaySound(denied);
  blocked.setLevel(50);blocked.scene('pub','x',0);await blocked.unlock();
  assert.equal(blocked.available,false);

  const slow=fixture(),base=slow.env.AudioContext;
  let finish;
  slow.env.AudioContext=class extends base{
    state='suspended';
    resume(){return new Promise(resolve=>{finish=()=>{this.state='running';resolve();};});}
  };
  const delayed=createPlaySound(slow.env);
  delayed.setLevel(20);delayed.scene('home','x',0);
  const pending=delayed.unlock();
  delayed.scene(null);
  finish();await pending;
  assert.equal(slow.contexts[0].sources.length,0);
});

test('a late rejection by a closed context does not silence a new visit',async()=>{
  const {env,contexts}=fixture(),base=env.AudioContext;
  let rejectOld;
  env.AudioContext=class extends base{
    state=contexts.length===1?'suspended':'running';
    resume(){return new Promise((resolve,reject)=>{rejectOld=reject;});}
  };
  const sound=createPlaySound(env);
  sound.setLevel(35);sound.scene('gym','a',0);
  const pending=sound.unlock();
  env.dispatchEvent(new Event('pagehide'));
  sound.scene('sauna','b',3);
  await sound.unlock();
  rejectOld(Error('closed'));await pending;
  assert.equal(sound.available,true);
  assert.equal(contexts.at(-1).sources[0].stopped,undefined);
  const gain=contexts.at(-1).gains[0].gain;
  const count=gain.changes.length;
  await sound.unlock();
  assert.equal(gain.changes.length,count,'ordinary clicks do not retrigger volume automation');
});
