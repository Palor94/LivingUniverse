import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareClothing,commitClothing,clothingPrompt,clothingView,clothingEvidence,clothingIssues} from '../app/clothing-continuity.mjs';
import {knownUpper,clothingPanelHTML} from '../app/public/clothing-continuity.js';
const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ádám'},{id:'b',name:'Teszt Béla'}];
const plan=(memo,text='',extra={})=>prepareClothing({memo,cast,playerId:'p',playerText:text,...extra});
const op=(actor_id,item,slot,state,quote,extra={})=>({actor_id,item_id:null,item,slot,state,quote,source:actor_id,...extra});
const saved=state=>({clothing:state});

test('beach clothes appear on arrival, follow taking off the only trunks, and stay local to the beach',()=>{
 const local=[{...cast[0],beachOutfit:'swimwear'},{...cast[1],beachOutfit:'intimate'}];
 const quote='Leveszem a fürdőnadrágomat.';
 const beachPlan=prepareClothing({cast:local,playerId:'p',playerText:'*'+quote+'*'});
 const initial=clothingView({},local).people;
 assert.equal(initial[0].items[0].name,'rövid fürdőnadrág');
 assert.equal(initial[1].coverage.whole_body,'bare');
 const quiet=saved(commitClothing(beachPlan,[]));
 assert.deepEqual(clothingView(quiet,cast).people,[]);
 const removed=saved(commitClothing(beachPlan,[op('p','rövid fürdőnadrág','bottom','removed',quote,{source:'player',item_id:initial[0].items[0].id})]));
 const current=clothingView(removed,local).people[0];
 assert.equal(current.coverage.whole_body,'bare');
 assert.equal(current.items[0].state,'removed');
 assert.equal(clothingView(removed,cast).people[0].coverage.whole_body,'unknown');
});

test('unknown stays unknown; everyday context is compact and phone has no clothing context',()=>{
 const p=plan({},'Szia!');assert.equal(p.active,false);assert.ok(clothingPrompt(p).length<180);assert.deepEqual(clothingView({},cast).people,[]);
 const phone=plan({},'*Kék inget viselek.*',{channel:'phone'});assert.equal(phone.active,false);assert.equal(clothingPrompt(phone),'');assert.deepEqual(commitClothing(phone,[]),phone.state);
});

test('wear, remove, remember its location, refuse implicit redressing, and explicitly put it back on',()=>{
 let p=plan({},'*Kék inget viselek.*');let state=commitClothing(p,[op('p','kék ing','top','worn','Kék inget viselek.',{source:'player'})]);
 let item=state.people[0].items[0];assert.ok(item);assert.equal(state.people[0].coverage.upper_body,'covered');
 p=plan(saved(state),'*Leveszem a kék ingemet és a székre teszem.*');state=commitClothing(p,[op('p','ing','top','removed','Leveszem a kék ingemet és a székre teszem.',{source:'player',item_id:item.id,where:'székre'})]);
 assert.equal(state.people[0].items[0].state,'removed');assert.equal(state.people[0].items[0].where,'székre');assert.equal(state.people[0].coverage.upper_body,'unknown','removing a shirt cannot establish unknown underwear');
 p=plan(saved(state),'*Kigombolom a kék ingemet.*');state=commitClothing(p,[op('p','ing','top','open','Kigombolom a kék ingemet.',{source:'player',item_id:item.id})]);assert.equal(state.people[0].items[0].state,'removed');
 p=plan(saved(state),'*Ismét felveszem a kék ingemet.*');state=commitClothing(p,[op('p','ing','top','worn','Ismét felveszem a kék ingemet.',{source:'player',item_id:item.id})]);assert.equal(state.people[0].items[0].state,'worn');assert.equal(state.people[0].items[0].where,'');assert.equal(state.people[0].items[0].id,item.id);
});

test('requests, quotes, negation, plans, imagined locations and cross-actor evidence abstain',()=>{
 for(const text of ['Vedd le az inged!','Leveszem az ingemet.','"Leveszem az ingemet."','*Nem veszem le az ingemet.*','*Majd leveszem az ingemet.*','*Ha leveszem az ingemet, fázni fogok.*']){
  const p=plan({},text),state=commitClothing(p,[op('p','ing','top','removed',text.replace(/^\*|\*$/g,''),{source:'player'})]);assert.equal(state.applied,0,text);
 }
 const p=plan({},'*Leveszem az ingemet.*');const r=commitClothing(p,[op('p','ing','top','removed','Leveszem az ingemet.',{source:'player',where:'székre'})]);assert.equal(r.people[0].items[0].where,'');
 assert.equal(commitClothing(p,[op('b','ing','top','removed','Leveszem az ingemet.',{source:'player'})]).applied,0);
 assert.equal(commitClothing(p,[op('b','ing','top','removed','Leveszem az ingemet.',{source:'a'})],[{id:'a',text:'*Leveszem az ingemet.*'}]).applied,0);
 assert.equal(clothingEvidence('"Leveszem az ingemet."','Leveszem az ingemet.'),false);
});

test('stable cast IDs and unique subject names prevent shared-name and guest mixing',()=>{
 const p=plan({},'*Teszt Ádám leveszi az ingét.*');
 const r=commitClothing(p,[op('a','ing','top','removed','Teszt Ádám leveszi az ingét.',{source:'player'}),op('b','ing','top','removed','Teszt Ádám leveszi az ingét.',{source:'player'})]);
 assert.equal(r.people[1].items.length,1);assert.equal(r.people[2].items.length,0);
 const reply='*Teszt Ádám leveszi az ingét.*';assert.equal(commitClothing(plan({}),[op('b','ing','top','removed','Teszt Ádám leveszi az ingét.')],[{id:'b',text:reply}]).applied,0);
});

test('explicit coverage survives turns; nakedness never removes accessories or invents clothing',()=>{
 let state=commitClothing(plan({},'*Kék inget viselek.*'),[op('p','kék ing','top','worn','Kék inget viselek.',{source:'player'})]);
 const before=structuredClone(state);state=commitClothing(plan(saved(state),'*Meztelenül állok.*'),[op('p','','whole_body','bare','Meztelenül állok.',{source:'player'})]);
 assert.equal(state.people[0].coverage.whole_body,'bare');assert.equal(state.people[0].items[0].state,'removed');assert.equal(before.people[0].items[0].state,'worn','reducer is immutable');
 const later=commitClothing(plan(saved(state),'Másról beszélgetünk.'),[]);assert.equal(later.people[0].coverage.whole_body,'bare');assert.equal(later.people[0].items[0].state,'removed');
});

test('only accepted text is evidence; invalid IDs, slots and oversized batches cannot change other people',()=>{
 const p=plan({},'*Leveszem az ingemet.*');
 assert.equal(commitClothing(p,[op('a','ing','top','removed','Leveszem az ingemet.')],[{id:'a',text:'*Leülök.*'}]).applied,0);
 assert.equal(commitClothing(p,[op('unknown','ing','top','removed','Leveszem az ingemet.')],[{id:'unknown',text:'*Leveszem az ingemet.*'}]).applied,0);
 assert.equal(commitClothing(p,[op('p','ing','top','removed','Leveszem az ingemet.',{source:'player',item_id:'forged'})]).applied,0);
 const state=commitClothing(p,Array(50).fill(op('p','ing','top','removed','Leveszem az ingemet.',{source:'player'})));assert.equal(state.people[0].items.length,1);assert.equal(state.applied,1);
});

test('the existing reply guard can detect reusing a removed garment, and UI uses observed coverage',()=>{
 const source='*Leveszem az ingemet.*';const state=commitClothing(plan({},source),[op('a','ing','top','removed','Leveszem az ingemet.')],[{id:'a',text:source}]);
 const p=plan(saved(state),'Beszéljünk másról.');assert.equal(clothingIssues(p,[],[{id:'a',text:'*Megigazítom az ingemet.*'}]).length,1);
 const talk={channel:'in_person',clothing:clothingView(saved(state),cast)};assert.equal(knownUpper(talk,'a'),null);
 talk.clothing.people[0].coverage.upper_body='bare';assert.equal(knownUpper(talk,'a'),'bare');
 const esc=s=>String(s).replaceAll('<','&lt;');talk.clothing.people[0].items[0].name='<script>';
 const html=clothingPanelHTML(talk,k=>k,esc);assert.ok(html.includes('&lt;script>'));assert.ok(!html.includes('<script>'));assert.equal(clothingPanelHTML({...talk,channel:'phone'},k=>k,esc),'');
});

test('a racing-brief figure has the matching removable swim garment',()=>{
 const local=[{id:'p',name:'Palor',beachOutfit:'swimwear',beachSwimCut:'racing_briefs'}];
 const item=clothingView({},local).people[0].items[0];
 assert.equal(item.name,'úszófecske');
 const quote='Leveszem az úszófecskét.';
 const plan=prepareClothing({cast:local,playerId:'p',playerText:'*'+quote+'*'});
 const removed=saved(commitClothing(plan,[op('p',item.name,'bottom','removed',quote,{source:'player',item_id:item.id})]));
 assert.equal(clothingView(removed,local).people[0].items[0].state,'removed');
});
