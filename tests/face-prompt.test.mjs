import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProviderPrompt} from '../app/provider-prompt.mjs';
import {scenePrompt} from '../app/figure-prompts.mjs';

const bindings=[
  {slot:1,name:'Teszt Ábel',references:[{input_index:1,role:'body'},{input_index:2,role:'face'}],sprite_inputs:[{input_index:3,outfit:'dressed'}]},
  {slot:2,name:'Teszt Béla',references:[{input_index:4,role:'face'},{input_index:5,role:'body'}]}
];
const scene='Scene: Teszt Ábel and Teszt Béla converse over coffee.\nVisible details at this instant: Teszt Ábel — facing Teszt Béla, left hand on table.';
const make=(details={})=>buildProviderPrompt({bindings,scene,snapshotFaces:true,limit:5800,...details});

test('full-length clothing and room furnishings do not force a full-body camera',()=>{
  for(const detail of ['dark full-length trousers','full length pants','a full-length mirror','full-length jeans','a full-length coat']){
    const request=scene+' He has '+detail+'.';
    const actual=make({scene:request});
    assert.match(actual,/three-quarter/,detail);
    assert.ok(actual.includes(detail));
  }
  for(const detail of ['Show the men full length.','a full-length photograph','a full body shot','full-length portrait']){
    assert.doesNotMatch(make({scene:scene+' '+detail}),/three-quarter/);
  }
});

test('default body continuity and eye-level boilerplate do not suppress a conversational camera',()=>{
  const prompt=scenePrompt({palor:'Teszt Ábel',name:'Teszt Béla',stage:'flirt',place:'Cafe',path:'Cafe',folder:'fixture',
    talk:{beat:'talk',lines:[{text:'Speech.'}],description:'Two men face one another over coffee.'}}).prompt;
  assert.match(make({scene:prompt}),/three-quarter.*eye contact/);
});

test('Play snapshot gives each name its actual numbered face, body and optional clothing input, independent of order',()=>{
  const prompt=make();
  assert.match(prompt,/Teszt Ábel[^\n]*face[^\n]*Image 2[^\n]*proportions[^\n]*Image 1[^\n]*clothing[^\n]*Image 3/);
  assert.match(prompt,/Teszt Béla[^\n]*face[^\n]*Image 4[^\n]*proportions[^\n]*Image 5/);
  for(const re of [/age/,/blend/,/three-quarter/,/waist-up/,/mid-thigh/,/both faces/i,/eye contact/,/props/])assert.match(prompt,re);
  assert.ok(prompt.endsWith(scene));
  const other=buildProviderPrompt({bindings,scene});
  assert.match(other,/"reference_inputs"/);
  assert.doesNotMatch(other,/three-quarter/);
});

test('a specific viewpoint, action, crop, closed eyes or a pose guide takes precedence over default camera directions',()=>{
  for(const fact of ['full-body shot','walking away with his back to the camera','strict side profile','eyes closed',
    'over-the-shoulder view','tightly cropped close-up','wide shot','Output asset: one isolated group sprite',
    'Body positions: image 6 is a stick-figure guide of the two men’s poses.']){
    const prompted=scene+'\n'+fact;
    const prompt=make({scene:prompted});
    assert.ok(prompt.endsWith(prompted));
    assert.doesNotMatch(prompt,/three-quarter|waist-up|eye contact/,fact);
  }
  assert.doesNotMatch(make({scene:scene+' He looks down at his cup.'}),/eye contact/);
});

test('identity-only fallback never supplies clothes and missing reference roles stay unknown',()=>{
  const prompt=make({bindings:[bindings[0],{slot:2,name:'Elek',references:[],sprite_inputs:[{input_index:4,outfit:'dressed'}]}],
    scene:scene+'\nSlot 2 — use the dressed figure for identity only. Follow the scene for clothing, posture and expression.'});
  const line=prompt.split('\n').find(l=>l.includes('Elek'));
  assert.match(line,/identity only.*Image 4/);
  assert.doesNotMatch(line,/clothing|face|proportions/);
});

test('long approved prose may shrink but names, policy, visible facts and the scene stay',()=>{
  const prompt=make({policyPrompt:'Policy.\n',bindings:bindings.map(b=>({...b,appearance:'x'.repeat(6500)})),
    scene:scene+'\nSlot 1 — jaw wide, height 184 cm.'});
  assert.ok(prompt.length<=5800&&prompt.startsWith('Policy.\n')&&prompt.includes(scene));
  assert.match(prompt,/Slot 1 — jaw wide, height 184 cm/);
  assert.match(prompt,/three-quarter/);
});

test('named assignments keep face, proportions and clothing separate with uneven 2–5 man reference packs',()=>{
  const cast=[
    {...bindings[0],private_note:'NEVER INCLUDE'},
    {slot:2,name:'Béla',references:[{input_index:4,role:'body'}],sprite_inputs:[{input_index:5,outfit:'dressed'}]},
    {slot:3,name:'Cecil',references:[{input_index:6,role:'body'}]},
    {slot:4,name:'Dénes',references:[],sprite_inputs:[{input_index:7,outfit:'shirtless'}]},
    {slot:5,name:'Elek',references:[{input_index:8,role:'face'},{input_index:9,role:'detail'}],sprite_inputs:[{input_index:10,outfit:'dressed'}]}
  ];
  for(let n=2;n<=5;n++){
    const assigned=cast.slice(0,n),request='Scene: The men talk. Béla wears his sweater.\nSlot 2 — torso covered, height 170 cm.';
    const prompt=make({bindings:assigned,scene:request});
    assert.ok(prompt.endsWith(request));
    assert.doesNotMatch(prompt,/NEVER INCLUDE/);
    assert.match(prompt,/scene.*clothing.*own/i);
    assert.match(prompt,/never copy.*(?:undress|bare skin).*body/i);
    const lines=prompt.split('\n').filter(l=>l.startsWith('Character slot '));
    assert.equal(lines.length,n);
    for(let i=0;i<n;i++){
      const b=assigned[i],line=lines[i];
      assert.ok(line.includes(JSON.stringify(b.name)));
      const images=[...line.matchAll(/\bImage (\d+)\b/g)].map(m=>+m[1]).sort((a,b)=>a-b);
      assert.deepEqual(images,[...b.references,...(b.sprite_inputs||[])].map(r=>r.input_index));
      if(!b.references.some(r=>r.role==='face'))assert.doesNotMatch(line,/face/);
      if(!b.sprite_inputs)assert.doesNotMatch(line,/clothing/);
    }
    assert.match(lines[0],/face.*Image 2.*proportions only.*Image 1.*clothing.*Image 3.*dressed/);
    assert.match(lines[1],/proportions only.*Image 4.*identity.*clothing.*Image 5.*dressed/);
    assert.doesNotMatch(prompt,/30 degrees|[Aa]ngle the heads/);
  }
});

test('the camera makes faces readable without forcing a turn, exposing a hidden face or changing attention',()=>{
  const normal=make();
  assert.match(normal,/both eyes.*far cheek/i);
  assert.match(normal,/camera.*keep.*head/i);
  for(const detail of ['Composition: extreme close-up of just the cups.','One man turns away from the viewer.',
    'They stand back to back.','His face is partly hidden by a pillar.','A silhouette against the window.',
    'A low-angle shot.','They are seen from above.','He closes his eyes.','Only the back of his head is visible.']){
    const request=scene+'\n'+detail,prompt=make({scene:request});
    assert.ok(prompt.endsWith(request));
    assert.doesNotMatch(prompt,/three-quarter|waist-up|eye contact/,detail);
  }
  const focus=make({scene:scene+' His attention stays on the book.'});
  assert.doesNotMatch(focus,/eye contact/);
  assert.doesNotMatch(make({scene:'Scene: They sit facing the window.'}),/eye contact/);
  assert.doesNotMatch(make({scene:'Scene: They converse in a chest-up shot.'}),/waist-up|mid-thigh/);
});

test('standard identity boilerplate only claims the roles actually provided, without touching story content',()=>{
  const story='Both men sit on a bench. Béla wears a shirt and holds a cup.';
  const scene=scenePrompt({palor:'Teszt Ábel',name:'Teszt Béla',stage:'flirt',place:'Cafe',path:'Cafe',folder:'fixture',
    talk:{beat:'talk',lines:[{text:'Speech.'}],description:story}}).prompt;
  assert.match(scene,/Teszt Béla matches his attached approved reference photos exactly/);
  const prompt=make({bindings:[bindings[0],{...bindings[1],references:[bindings[1].references[1]]}],scene});
  assert.doesNotMatch(prompt,/Teszt Béla matches his attached approved reference photos exactly/);
  assert.match(prompt,/Teszt Ábel matches his attached approved reference photos exactly/);
  assert.equal(prompt.slice(prompt.indexOf('Moment:')),scene.slice(scene.indexOf('Moment:')));
  const untouched=buildProviderPrompt({bindings,scene});
  assert.ok(untouched.endsWith(scene));
});
