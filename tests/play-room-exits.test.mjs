import test from 'node:test';
import assert from 'node:assert/strict';
import {roomExitPositions} from '../app/public/play.js';

const frame={W:1200,H:700,iw:1200,ih:800,s:1,dx:0,dy:-50};
const exits=[{id:'room'},{id:'yard'},{id:'kitchen'},{id:'town',relation:'street'}];

test('a visible room door keeps its point and unmarked routes keep only authored directions',()=>{
  const marks={room:{x:.4,y:.5},yard:{dir:'left'}};
  const [room,yard,kitchen,town]=roomExitPositions(exits,marks,frame,true);
  assert.ok(room.point);
  assert.deepEqual([room.x,room.y],[480,350]);
  assert.deepEqual([yard.side,yard.arrow],['left','←']);
  assert.equal(kitchen.arrow,'');
  assert.deepEqual([town.side,town.arrow],['back','↩']);
  assert.ok([yard,kitchen,town].every(row=>!row.point));
});

test('cropping, missing photos and overlapping marks retain one accessible action per physical exit',()=>{
  const marks={room:{x:.5,y:.5},yard:{x:.501,y:.5},kitchen:{x:.3,y:.02},town:{x:.95,y:.5}};
  const rows=roomExitPositions(exits,marks,frame,true);
  assert.deepEqual(rows.map(row=>row.point),[true,false,false,false]);
  assert.equal(rows[3].side,'back');
  assert.ok(roomExitPositions(exits,marks,frame,false).every(row=>!row.point));
  assert.deepEqual(roomExitPositions([],marks,frame,true),[]);
});
