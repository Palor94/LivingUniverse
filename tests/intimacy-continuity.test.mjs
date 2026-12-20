import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitIntimacyContinuity,intimacyContinuityPrompt,intimacyMemoryInput} from '../app/play/intimacy-continuity.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Ábel'}];
const extra={id:'b',name:'Béla'};
const lines=[{id:'p',text:'Leülök Ábel mellé.'},{id:'a',text:'Melléd ülök. Lassan haladjunk.'}];

test('positions and moments require the right speaker and an exact quote',()=>{
  const state=commitIntimacyContinuity(null,{positions:[
    {id:'a',with:'p',position:'Melléd ülök',quote:'Melléd ülök.'},
    {id:'p',with:'a',position:'Melléd ülök',quote:'Melléd ülök.'}
  ],moments:[{id:'a',quote:'Lassan haladjunk.'},{id:'a',quote:'Leülök Ábel mellé.'}]},{cast,lines,phase:'building',placeId:'room',firstLine:2});
  assert.deepEqual(state.poses,[{id:'a',with:'p',position:'Melléd ülök'}]);
  assert.deepEqual(state.packs[0][0].events,[{id:'a',quote:'Lassan haladjunk.'}]);
  assert.match(intimacyContinuityPrompt(state,cast,'room'),/Ábel \(Palor\): Melléd ülök/);
  assert.doesNotMatch(intimacyContinuityPrompt(state,[...cast,extra],'room'),/Lassan haladjunk/);
  assert.doesNotMatch(intimacyContinuityPrompt(state,cast,'outside'),/Legutóbb igazolt helyzet/);
  const group=commitIntimacyContinuity(null,{positions:[{id:'a',with:'b',position:'Melléd ülök',quote:'Melléd ülök.'}]},
    {cast:[...cast,extra],lines,phase:'building',placeId:'room',firstLine:2});
  assert.deepEqual(group.poses,[{id:'a',with:null,position:'Melléd ülök'}]);
  const moved=commitIntimacyContinuity(state,null,{cast,phase:'building',placeId:'room',firstLine:4,lines:[
    {id:'a',text:'*Oldalra fekszem a kanapén.* Itt jobb.'},
    {id:'p',text:'*Nem térdelek le.* *Ábel azt mondja: leülök.*'}
  ]});
  assert.deepEqual(moved.poses,[{id:'a',with:null,position:'Oldalra fekszem a kanapén.'}]);
});

// 2026-11-30: a colloquial "fekszek" was missed, so an old "felette térdelek" stayed the verified
// pose after the partner had laid Palor on his back, and the scene ran with the roles flipped.
test('a colloquial narrated pose replaces an old one; later lines win over the saved pose',()=>{
  let state=commitIntimacyContinuity(null,null,{cast,phase:'building',placeId:'room',firstLine:2,lines:[{id:'p',text:'*felette térdelek, és ráereszkedem* Lassan.'}]});
  assert.deepEqual(state.poses,[{id:'p',with:null,position:'felette térdelek, és ráereszkedem'}]);
  state=commitIntimacyContinuity(state,null,{cast,phase:'building',placeId:'room',firstLine:4,lines:[{id:'p',text:'*Ábel az ágyra dönt, háton fekszek, a lábam közé térdel* Igen!'}]});
  assert.deepEqual(state.poses,[{id:'p',with:null,position:'Ábel az ágyra dönt, háton fekszek, a lábam közé térdel'}]);
  assert.match(intimacyContinuityPrompt(state,cast,'room'),/Legutóbb igazolt helyzet \(ha az utolsó sorok vagy Palor narrációja ennél újabb helyzetet írnak le, az az érvényes\): Palor: Ábel az ágyra dönt, háton fekszek/);
});

test('long scene history rolls through 30 bounded turns and shortens a covered save point',()=>{
  let state;
  const history=[];
  for(let i=0;i<36;i++){
    const turn=[{id:'p',text:'Palor mondata a(z) '+i+'. körben. '+('Hosszabb rész. '.repeat(20))},
      {id:'a',text:'Ábel válasza a(z) '+i+'. körben.'}];
    state=commitIntimacyContinuity(state,null,{cast,lines:turn,phase:i<8?'opening':i<32?'building':'settling',placeId:'room',firstLine:history.length});
    history.push(...turn);
  }
  assert.equal(state.packs.length,5);
  assert.equal(state.packs.flat().length,30);
  const compact=intimacyMemoryInput(state,history,cast,line=>line.id,history.slice(-8));
  assert.match(compact,/JELENETFOLYTONOSSÁG/);
  assert.match(compact,/Palor mondata a\(z\) 0\./);
  assert.match(compact,/Ábel válasza a\(z\) 35\./);
  assert.ok(compact.length<history.map(line=>line.text).join('\n').length);
});
test('slower carries over to the next turn, a proposal does not enact a role change',async()=>{
  const {prepareIntimacyArc,commitIntimacyArc,intimacyArcPrompt}=await import('../app/play/intimacy-arc.mjs');
  const setup={cast,playerId:'p',enabled:true,active:true,history:[]};
  const p=prepareIntimacyArc({...setup,pace:'slower'});
  const slow=commitIntimacyArc(p,null,{beat:'talk'});
  const next=prepareIntimacyArc({...setup,memo:{intimacy_arc:slow}});
  assert.equal(next.slow,true);
  assert.match(intimacyArcPrompt(next),/lassabb tempónál/);
  const resume=prepareIntimacyArc({...setup,pace:'continue',memo:{intimacy_arc:slow}});
  assert.equal(resume.pace,'continue');
  const quote='Átvehetem a kezdeményezést?';
  const after=commitIntimacyArc(resume,{phase:'building',quote},{beat:'sex',direction:{id:'own_lead',actorId:'a',targetId:'p'},spoken:[{id:'a',text:quote}]});
  assert.equal(after.phase,'opening');
  assert.ok(!after.slow);
});
