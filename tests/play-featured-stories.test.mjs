import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';
import {ROOM} from '../app/public/play-dorm.js';
import {projects} from '../app/play/featured-projects.mjs';
import {projectMoments,projectHint,putAside} from '../app/play/featured-stories.mjs';
import {projectPlace,leisurePlace} from '../app/play/featured-places.mjs';
import {personalFree} from '../app/play/featured-invitations.mjs';
import {leisureMoment} from '../app/play/featured-leisure.mjs';
import {personalChoice,personalCardHtml} from '../app/public/play-dialog.js';
import {roomObjects} from '../app/public/play-room-objects.js';

const cafe='a8557c2e-d414-4fb3-b9c5-dcf0978856d2';
const locations=[
  'badb866d-7903-4904-ae32-30db3d51f8aa','3d5d18d7-a722-41fd-99df-9550ad047c09',
  'e640cc93-d649-4d62-ad19-179f8d4e219f','3f2ed988-de34-447f-b664-d5731edcefd6',
  '78ebeb99-d1ca-43a0-972f-722a46d926de','03b5be94-8a31-49ea-8db6-7ec5a25569d6',
  '7420b803-8fe6-4192-ab08-472f34c53144','db2f7ad8-0f91-4cff-b87d-5b64399a076c',
  'e16b817b-7cf5-4c3a-ac62-dfb22db8598b','beada51d-8903-4bb6-b5d6-4eae820daf31',
  ROOM,ROOM,cafe,'9f7d13d4-ea46-453f-9923-61be1575d96a','891196fa-71f0-4df4-880f-7354b908ad42',cafe
];
const at=d=>new Date(2026,9,23+d,14,30);
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("CREATE TABLE play_conversations(id,character_id,channel,mode,rewound_at);"+
    "CREATE TABLE active_play_lines(id,conversation_id,speaker,text,created_at);"+
    "CREATE TABLE play_line_frames(line_id,state_json)");
  const all=(q,...a)=>db.prepare(q).all(...a);
  let num=0;
  function line(i,day,text,{channel='in_person',mode='normal',speaker='palor',guests=[],members=[featuredIds[i]],location_id=locations[i]}={}){
    const id=String(++num);
    db.prepare('INSERT INTO play_conversations VALUES(?,?,?,?,NULL)').run(id,featuredIds[i],channel,mode);
    db.prepare('INSERT INTO active_play_lines VALUES(?,?,?,?,?)').run(id,id,speaker,text,at(day).toISOString());
    db.prepare('INSERT INTO play_line_frames VALUES(?,?)').run(id,JSON.stringify({guests,members,location_id}));
    return id;
  }
  const get=(i,day,location=locations[i])=>projectMoments(all,featuredIds,location,at(day)).get(featuredIds[i]);
  return {db,get,line};
}

test('16 distinct projects advance without visits or a Palor line across local calendar days',t=>{
  const {db,get}=fixture(t);
  const titles=new Set(),words=new Set();
  for(const [i,id] of featuredIds.entries()){
    const name=featuredKey(id),p=projects[name];
    assert.ok(projectPlace(id,locations[i]));
    const weeks=Array.from({length:8},(_,n)=>get(i,n));
    assert.deepEqual(new Set(weeks.map(m=>m.story.detail)),new Set(p.steps));
    assert.equal(new Set(weeks.map(m=>m.story.phase)).size,4);
    for(const m of weeks){
      assert.equal(m.story.variant,'own');
      assert.equal(m.story.key,name);
      assert.equal(m.story.detail,p.steps[m.story.phase]);
      assert.equal(m.stage,1);
      assert.equal(m.lines[2],putAside);
      assert.ok(projectHint(m)[0].includes(m.story.detail));
    }
    titles.add(p.title);
    for(const route of [p.together,p.play])for(const field of ['offer','follow','finish'])words.add(route[field]);
    assert.deepEqual(get(i,8),weeks[0]);
    assert.equal(get(i,0,'elsewhere'),undefined);
  }
  assert.equal(titles.size,16);
  assert.equal(words.size,96);
  assert.equal(db.prepare('SELECT count(*) n FROM active_play_lines').get().n,0);
});

for(const variant of ['together','play'])test('all 16 actors remember the '+variant+' path only after a real choice, with two distinct returns',t=>{
  const {get,line}=fixture(t);
  for(const [i,id] of featuredIds.entries()){
    const p=projects[featuredKey(id)][variant];
    line(i,0,p.offer.toLocaleUpperCase('hu'));
    assert.equal(get(i,0),undefined);
    const next=get(i,1);
    assert.equal(next.stage,2);
    assert.equal(next.story.detail,p.change);
    assert.equal(next.lines[0],p.follow);
    assert.equal(next.story.variant,variant);
    assert.ok(projectHint(next)[0].includes(p.offer));
    line(i,1,p.follow);
    assert.equal(get(i,1),undefined);
    const outcome=get(i,2);
    assert.equal(outcome.story.detail,p.result);
    assert.equal(outcome.stage,3);
    assert.deepEqual(outcome.lines,[p.finish,putAside]);
    line(i,2,p.finish);
    assert.equal(get(i,4),undefined);
    assert.equal(get(i,5).story.variant,'own');
  }
});

test('wrong sources, an unrelated line, an orphaned reply or an undone choice cannot establish a shared past',t=>{
  const {db,get,line}=fixture(t),p=projects.jiwan;
  for(const opts of [{mode:'group'},{channel:'message'},{speaker:'actor'},{guests:['other']},{members:[featuredIds[11]]},
    {members:[featuredIds[10],featuredIds[11]]},{location_id:'wrong'}])line(10,0,p.play.offer,opts);
  line(10,0,p.play.follow);
  line(10,0,'A másik beszélgetés titkos tartalma.');
  const fresh=get(10,1);
  assert.equal(fresh.story.variant,'own');
  assert.ok(!projectHint(fresh)[0].includes('titkos'));
  const picked=line(10,1,p.play.offer);
  line(10,1,p.play.follow);
  line(10,2,p.together.follow);
  assert.equal(get(10,3).stage,2);
  assert.equal(get(11,3).stage,1);
  line(10,3,p.play.follow);
  assert.equal(get(10,4).stage,3);
  db.prepare('UPDATE play_conversations SET rewound_at=1 WHERE id=?').run(picked);
  assert.equal(get(10,4).stage,1);
});

test('a later switch of conversation mode or a refusal of touch leaves the separate shared plan intact',t=>{
  const {db,get,line}=fixture(t),id=line(10,0,projects.jiwan.play.offer);
  db.prepare("UPDATE play_conversations SET mode='intimate' WHERE id=?").run(id);
  assert.equal(get(10,1).stage,2);
  line(10,1,'Ne érj hozzám.');
  assert.equal(get(10,2).story.detail,projects.jiwan.play.change);
});

test('a public park walk can be free time, a patrol at the same place cannot',()=>{
  const id=featuredIds[15],location='2609fdc8-f9b6-4c5d-8073-00d59470eb51';
  const reason={kind:'schedule',flexible:true,location_id:location,privacy:'public',activity:'Reggeli járőr a parkban.'};
  assert.equal(leisurePlace(id,location,reason),null);
  assert.equal(personalFree({id,reason},{location,occupants:1}),false);
  assert.equal(leisurePlace(id,location,{...reason,activity:'Sétál egyet, kiszellőzteti a fejét.'}),'out');
});

test('the two dorm projects follow the visible owner and never replace the original object choices',t=>{
  const {get}=fixture(t),box={iw:2000,ih:1200,s:.5,dx:0,dy:0,W:1000,H:600};
  const items=actors=>roomObjects({here:ROOM,place:{node:{id:ROOM,location_id:ROOM},
    people:actors.map(i=>({id:featuredIds[i],personal_decision:get(i,0)}))}},box);
  const both=items([10,11]);
  assert.equal(both.find(x=>x.id==='model').project.key,'kornel');
  assert.equal(both.find(x=>x.id==='notebook').project.key,'jiwan');
  assert.equal(both.filter(x=>x.project&&x.lines.length>=2).length,2);
  assert.equal(items([11]).find(x=>x.id==='notebook').project,undefined);
  assert.equal(items([10]).find(x=>x.id==='model').project,undefined);
  assert.ok(items([]).every(x=>!x.project));
});

test('a change of plan, postponement, inactivity and the longest valid pair of gaps',t=>{
  const {get,line}=fixture(t);
  line(0,0,projects.pakozdi.play.offer);
  line(0,1,projects.pakozdi.together.offer);
  assert.equal(get(0,2).story.variant,'together');
  line(0,2,putAside);
  assert.equal(get(0,5),undefined);
  assert.equal(get(0,6).stage,1);
  line(1,0,projects.attila.play.offer);
  assert.equal(get(1,7).story.variant,'own');
  line(1,6,projects.attila.play.follow);
  line(1,12,projects.attila.play.finish);
  assert.equal(get(1,14),undefined);
  assert.equal(get(1,15).stage,1);
});

test('a timed listening session on the right sofa allows leisure but never overrides a shift or travel',()=>{
  const id=featuredIds[9],location=locations[9],entry={kind:'schedule',location_id:location,short_visit:true,timed:true,
    privacy:'private',activity:'Félmeztelenül a kanapén ül. Fejhallgatóval zenét hallgat.'};
  const actor={id,privateLeisure:true},context={location,occupants:1};
  assert.equal(leisurePlace(id,location,entry),'home');
  assert.equal(personalFree({...actor,reason:entry},context),true);
  assert.equal(leisureMoment({actor,entry,location,at:at(0)}).leisure,true);
  for(const change of [{privacy:'secret'},{activity:'Fürdik.'},{activity:'Alszik.'},{activity:'Vásárol.'},{timed:false},
    {location_id:locations[1]},{cycle:true},{hygiene:true},{work:true},{fixed:true},{street_walk:true}]){
    const reason={...entry,...change};
    assert.equal(leisurePlace(id,location,reason),null);
    assert.equal(personalFree({...actor,reason},context),false);
    assert.equal(leisureMoment({actor,entry:reason,location,at:at(0)}),null);
  }
  assert.equal(personalFree({...actor,reason:entry},{...context,occupants:2}),false);
  assert.equal(leisurePlace(id,location,entry,{kind:'rest'}),null);
});

test('stale buttons cannot cross actors, story phases or variants, and note text is escaped',t=>{
  const {get}=fixture(t),d=get(0,0),id=featuredIds[0],actor={id,personal_decision:d},place={people:[actor]};
  assert.equal(personalChoice(place,id,d,d.lines[0]),actor);
  assert.equal(personalChoice(place,featuredIds[1],d,d.lines[0]),null);
  for(const change of [{phase:9},{key:'jiwan'},{variant:'play'}])
    assert.equal(personalChoice(place,id,{...d,story:{...d.story,...change}},d.lines[0]),null);
  const html=personalCardHtml({personal_decision:{...d,story:{...d.story,title:'<private>',detail:'<bad>'}}},
    s=>String(s).replaceAll('<','&lt;'),false);
  assert.match(html,/&lt;private>/);
  assert.ok(!html.includes('<bad>'));
  assert.equal((html.match(/data-personal-line=/g)||[]).length,3);
});
