import test from 'node:test';
import assert from 'node:assert/strict';
import {castFrame,placeCast,placementFor,saunaPhoto} from '../app/public/sprite-plan.js';
import {reserveSeats} from '../app/public/play-seating.js';
import {scheduledSprite} from '../app/play/scheduled-sprite.mjs';

const bench=placementFor('sit',{x:.24,seat:.69,foot:.93,hip:.61});
const stand={kind:'stand',x:.55,top:.17,foot:.9};
const photo={iw:1536,ih:1024};
const group=Array.from({length:5},(_,i)=>({id:'person-'+i,aspect:[.55,.37,.45,.58,.41][i],placement:i?stand:bench}));
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} != ${y}`);

function check(boxes,count,W,H,bottom){
  assert.equal(boxes.size,count);
  let end=0;
  for(const p of [...boxes.values()].sort((a,b)=>a.actorX-b.actorX)){
    assert.ok(p.height>0&&p.width>0);
    assert.ok(p.actorX-p.width/2>=end-1e-6);
    end=p.actorX+p.width/2;
    assert.ok(end<=W&&p.actorY>=0&&p.actorY+p.height<=H-bottom+1e-6);
  }
}

test('a guest no longer cancels another actor’s verified schedule binding',()=>{
  const task={kind:'schedule',location_id:'room',activity:'A padon nyújt.',privacy:'public'};
  const person={id:'a',room_poses:[{id:'p',character_id:'a',expression:'stretch',outfit:'room_pose'}]};
  const item={...task,character_id:'a',sprite_id:'p',expression:'stretch',outfit:'shirtless',
    placement:bench,image_id:'photo',image_sha256:'correct'};
  const resolve=hash=>scheduledSprite(person,task,'room',[item],group,{image:'photo',hash});
  assert.deepEqual(resolve('correct').placement,bench);
  assert.equal(resolve('changed'),null);
});

test('one camera keeps five people apart while preserving both bench contacts at every size',()=>{
  const floor=[[.63,.88,.68],[.79,.82,.59]];
  const layout=cast=>placeCast(cast,floor,photo.iw,photo.ih);
  const placed=layout(group);
  assert.deepEqual(placed,layout([...group].reverse()));
  for(const [W,H,bottom] of [[1440,810,72],[1100,530,126],[1536,760,310],[960,620,72]]){
    const f=castFrame({...photo,W,H,bottom,placed});
    check(f.boxes,5,W,H,bottom);
    const seat=f.boxes.get(group[0].id);
    near((seat.actorX-f.dx)/(f.iw*f.s),bench.x);
    near((seat.actorY+seat.height*seat.hip-f.dy)/(f.ih*f.s),bench.seat);
    near((seat.actorY+seat.height-f.dy)/(f.ih*f.s),bench.foot);
  }
});

test('different actors cannot claim one chair, the long sauna bench has separate places',()=>{
  const roster=group.slice(0,2).map(({id})=>({id,scheduled_sprite:{sprite_id:id,placement:bench}}));
  const poses=new Map(roster.map(({id})=>[id,{id,width:400,height:900,portable:true,expression:'seat'}]));
  const seats=reserveSeats(roster,poses,'cafe','h');
  assert.equal(seats.get(roster[1].id),null);
  for(const p of roster){
    delete p.scheduled_sprite.placement;
    poses.get(p.id).expression='mozdulat-szaunapad';
  }
  const sauna=[...reserveSeats(roster,poses,saunaPhoto,undefined).values()];
  assert.ok(sauna.every(s=>s?.seat===.358));
  assert.notEqual(sauna[0].x,sauna[1].x);
});

test('mixed heights and widths fit independently of the cast list, including a narrow shoreline',()=>{
  const shore='daaedb69c802e42de1e33c4411c5afd6ad02e85f8e9b18f15e7648a58d7e9bcb';
  let seed=5731;
  const draw=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<500;i++){
    const cast=group.map(a=>({...a,aspect:.25+draw()*.47,placement:{...stand,top:.12+draw()*.19}}));
    const hash=i%2?shore:'unknown';
    const placed=placeCast(cast,[],photo.iw,photo.ih,hash);
    assert.ok(placed);
    if(hash===shore)assert.ok(placed.every(p=>p.x>=.04&&p.x<=.331));
    const f=castFrame({...photo,W:1180,H:610,bottom:112,placed});
    check(f.boxes,5,1180,610,112);
  }
  assert.equal(placeCast([group[0],group[0]],[],1200,768),null);
  assert.equal(castFrame({...photo,placed:[],W:800,H:600}),null);
});
