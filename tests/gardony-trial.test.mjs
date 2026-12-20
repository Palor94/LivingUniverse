import test from 'node:test';import assert from 'node:assert/strict';
import {newTrial,begin,advance,resetBranch,feedback,scene} from '../app/gardony-trial.mjs';
test('both routes use the same immutable encounter and cannot leak choices',()=>{
 const s=newTrial({id:'synthetic-man',name:'Teszt férfi'});begin(s,'quiet');const base=JSON.stringify(s.base);
 assert.equal(s.branches.A.baseHash,s.branches.B.baseHash);assert.notEqual(scene(s,'A').text,scene(s,'B').text);
 advance(s,'A','leave');advance(s,'A','finish');assert.equal(s.branches.B.events.length,0);assert.equal(JSON.stringify(s.base),base);
 assert.throws(()=>advance(s,'A','same'));assert.throws(()=>advance(s,'B','invented'));assert.throws(()=>feedback(s,{choice:'A',moment:'a búcsú'}));
 advance(s,'B','same');advance(s,'B','warm');advance(s,'B','finish');feedback(s,{choice:'B',moment:'Saját ötletet is mondott.',next:'Visszafogottabb férfival.'});
 resetBranch(s,'B');assert.equal(s.feedback[0].branches.B.finished,true);assert.equal(s.branches.A.finished,true);assert.equal(JSON.stringify(s.base),base);
 assert.throws(()=>begin(s,'water'));assert.throws(()=>resetBranch(s,'constructor'));
});
