import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalTime,createNeighborhood,neighborhoodResults,travelOverview} from '../app/public/play-neighborhood.js';
import {roomExitPositions} from '../app/public/play.js';
import {commandTargets} from '../app/public/command-palette.js';

test('a saved point under a figure or its name becomes an edge exit only while covered',()=>{
  const marks={gate:{x:.5,y:.5,dir:'left'},home:{x:.68,y:.5}};
  const box={W:1100,H:610,iw:1100,ih:610,dx:0,dy:0,s:1};
  const place=actors=>roomExitPositions([{id:'gate'},{id:'home'}],marks,box,true,actors);
  const rows=place([{left:520,top:330,right:610,bottom:400}]);
  assert.deepEqual(rows.map(r=>r.point),[false,true]);
  assert.equal(rows[0].side,'left');
  assert.equal(place()[0].point,true);
  assert.equal(marks.gate.x,.5);
});

test('the local directory includes current rooms and people, a typed search spans towns and paths',()=>{
  const here={id:'a',name:'Vendéglő',location_id:'loc'},park={id:'b',name:'Park'},
    far={id:'c',name:'Gárdony'},room={id:'d',name:'Szoba',path:'Gárdony › Szoba',location_id:'room'};
  const nodes=[here,park,far,room,...[{passage:true},{placed:false},{archived:true},{kind:'collection'},{place_kind:'vehicle'}]
    .map((fields,id)=>({id,name:'Gárdony',location_id:'other',...fields}))];
  const people=[{name:'Ákos',at:here},{name:'Dénes',at:room},{name:'Ismeretlen'}];
  const find=query=>neighborhoodResults({nodes,people,towns:[far],query,here:'a',locate:p=>p.at,edges:[{from:'a',to:'b'}]});
  assert.deepEqual(find('').map(r=>r.name),['Ákos','Vendéglő','Park']);
  assert.deepEqual(find('gardony').map(r=>r.name),['Gárdony','Dénes','Szoba']);
  assert.equal(find('  DENES ')[0].place,room);
  assert.equal(find('Ismeretlen').length,0);
});

test('a selected person keeps the exact street, while ambiguous locations never pick a first address',()=>{
  const places=[{id:'one',location_id:'duplicate',name:'Ház'},{id:'two',location_id:'duplicate',name:'Otthon'},{id:'town',name:'Város'}];
  const person={id:'p',name:'András',location_id:'duplicate'};
  const target=p=>commandTargets({places,people:[p],query:'andras'})[0].target;
  assert.equal(target({...person,play_node_id:'town'}),'town');
  assert.equal(target({...person,play_node_id:undefined}),null);
  assert.equal(target(person),'one'); // Compact layout
});

test('travel estimates use the game clock, showing next-day arrivals and escaping names',()=>{
  assert.equal(arrivalTime('9:03',1),'09:04');
  assert.equal(arrivalTime('23:59',1),'másnap 00:00');
  assert.equal(arrivalTime('17:58',null),'');
  const html=travelOverview({from:{name:'A'},to:{name:'<B>'},clock:'22:30',
    transport:[{mode:'car',minutes:100},{mode:'train',minutes:58}],esc:s=>s.replaceAll('<','&lt;')});
  assert.match(html,/&lt;B>/);assert.match(html,/másnap 00:10/);assert.match(html,/23:28/);
  assert.doesNotMatch(html,/<B>|Kerékpár/);
});

test('discovery works without a name and rejects moved or hidden suggestions',()=>{
  const people=['near','far','known','hidden','away'].map(id=>({id,name:id,location_id:id}));
  const faces=people.filter(p=>p.id!=='known').map(p=>({...p}));
  people[4].location_id='elsewhere';
  const find=(scope,query='')=>neighborhoodResults({nodes:[],people,faces,scope,query,here:'a',
    locate:p=>({id:p.location_id,archived:p.id==='hidden'}),edges:[{from:'a',to:'near'}]}).map(r=>r.name);
  assert.deepEqual(find('near'),['near']);
  assert.deepEqual(find('fresh'),['near','far']);
  assert.deepEqual(find('fresh','far'),['far']);
  assert.deepEqual(find('people'),['near','away','far','known']);
});

test('a disabled controller has no DOM, network or movement effects',async()=>{
  const controller=createNeighborhood({enabled:()=>false,view:()=>assert.fail(),api:()=>assert.fail(),move:()=>assert.fail()});
  controller.mount({});await controller.open('a');
  assert.equal(controller.visible,false);
});
