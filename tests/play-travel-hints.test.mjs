import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {doorArrival} from '../app/public/play-door.js';

const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('export function installTravelHints('),source.indexOf('export function chooseGroupParticipants('));
function fixture(preview){
  const handlers={},timers=new Map();let seq=0,hint=null;
  const doc={addEventListener:(type,fn)=>(handlers[type]??=[]).push(fn),defaultView:{innerWidth:1366,innerHeight:768,addEventListener(){}},
    body:{appendChild(el){hint=el;}},createElement:()=>({style:{},setAttribute(){},prepend(image){this.photo=image;},set src(url){this.url=url;this.onload();},getBoundingClientRect:()=>({width:300,height:80}),remove(){hint=null;}})};
  const attrs={'aria-describedby':'existing'},pin={isConnected:true,closest(){return this;},contains(el){return el===this;},getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k],getBoundingClientRect:()=>({left:1320,width:40,bottom:746})};
  const ctx={document:doc,Date,Math,MutationObserver:class{observe(){}disconnect(){}},setTimeout:f=>{timers.set(++seq,f);return seq;},clearTimeout:id=>timers.delete(id)};
  vm.createContext(ctx);vm.runInContext(fn.replace('export function','function')+';this.install=installTravelHints;',ctx);
  const ui=ctx.install({doc,preview,describe:()=> 'Teszt hely · 12 p · Teszt férfi'});
  const send=(type,extra={})=>{const e={target:pin,pointerType:'touch',clientX:20,clientY:20,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};for(const fn of handlers[type]||[])fn(e);return e;};
  return {send,pin,attrs,ui,tick:()=>{for(const [id,f] of [...timers]){timers.delete(id);f();}},hint:()=>hint};
}
test('A25 long press shows a clamped accessible hint and consumes only the following click',()=>{
  const f=fixture();f.send('pointerdown');assert.equal(f.hint(),null);f.tick();assert.ok(f.hint());
  assert.equal(f.hint().style.left,'1058px');assert.equal(f.hint().style.top,'680px');assert.match(f.attrs['aria-describedby'],/existing play-travel-hint/);
  f.send('pointerup');const click=f.send('click');assert.ok(click.prevented&&click.stopped);assert.ok(!f.send('click').prevented);
  f.ui.hide();assert.equal(f.hint(),null);assert.equal(f.attrs['aria-describedby'],'existing');
});
test('A25 short tap and scroll gestures do not show a hint or consume navigation',()=>{
  for(const finish of ['pointerup','pointercancel','scroll','pointermove']){
    const f=fixture();f.send('pointerdown');f.send(finish,{clientX:50});f.tick();assert.equal(f.hint(),null);assert.ok(!f.send('click').prevented);
  }
  const f=fixture();f.send('pointerover',{pointerType:'mouse'});assert.ok(f.hint());f.send('keydown',{key:'Escape'});assert.equal(f.hint(),null);
});
test('A doorway previews the entry from outside and the site itself on return',()=>{
  const site={id:'lake',origin_id:'shore'},shore={id:'shore',parent_id:'lake'},street={id:'street'};
  const node=id=>[site,shore,street].find(n=>n.id===id);
  assert.equal(doorArrival(street,site,node),shore);
  assert.equal(doorArrival(shore,site,node),site);
  assert.equal(doorArrival(site,street,node),street);
});
test('Keyboard focus and a touch hold reveal the photo in the existing accessible hint',async()=>{
  for(const type of ['focusin','pointerdown']){
    const f=fixture(()=>'/thumb/entry');f.pin.dataset={door:'house'};
    f.send(type);f.tick();f.tick();await Promise.resolve();
    assert.equal(f.hint().photo.url,'/thumb/entry');
    assert.equal(f.hint().photo.alt,'');
    assert.match(f.hint().textContent,/12 p/);
    assert.equal(!!f.send('click').prevented,type==='pointerdown');
  }
});
test('A slow preview cannot reappear after Escape or contaminate a different hint',async()=>{
  let finish;
  const f=fixture(()=>new Promise(resolve=>{finish=resolve;}));f.pin.dataset={door:'house'};
  f.send('focusin');f.tick();f.send('keydown',{key:'Escape'});
  f.pin.dataset={};f.send('focusin');finish('/thumb/stale');await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.hint().photo,undefined);
});
