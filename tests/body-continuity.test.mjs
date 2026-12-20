import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appearanceSummary,castProfileTexts} from '../app/profile-prompt.mjs';
import {scenePrompt,figurePrompt} from '../app/figure-prompts.mjs';
import {defaultTemplate} from '../app/ghost-profile.mjs';
import {BODY_CONTINUITY_EN} from '../app/body-continuity.mjs';
const entry=value=>({value});
const profile=(values={},legacy={})=>({template:defaultTemplate,values,legacy});

test('crowded groups retain distinct body summaries and respect explicit/empty fields',()=>{
  const a='A: older, stocky, soft abdomen. '+ 'Known appearance. '.repeat(22)+'END_A';
  const b='B: thin, long limbs, body hair.';
  const profiles=[profile({appearance_summary:entry(a),anatomy:entry('PRIVATE_ANATOMY'),origin:entry('ADMIN_ORIGIN')}),profile({}, {appearance:b})];
  const before=JSON.stringify(profiles);
  const result=castProfileTexts(profiles,{budget:1});
  assert.equal(result.level,4);
  assert.ok(result.texts[0].includes(a));
  assert.ok(result.texts[1].includes(b));
  assert.ok(!result.texts[0].includes(b));
  assert.doesNotMatch(result.texts.join(''),/PRIVATE_ANATOMY|ADMIN_ORIGIN/);
  assert.ok(castProfileTexts(profiles,{budget:1,explicit:true,intimate:true}).texts[0].includes('PRIVATE_ANATOMY'));
  assert.equal(JSON.stringify(profiles),before);
  assert.doesNotMatch(castProfileTexts([profile({appearance_summary:entry('')},{appearance:'REJECTED_FALLBACK'})],{budget:1}).texts[0],/REJECTED_FALLBACK/);
});

test('reference-based scene prompts retain separate approved body notes for both men',()=>{
  const {prompt}=scenePrompt({palor:'One',name:'Two',place:'Park',path:'Town/Park',stage:'none',folder:'synthetic',appearance:'Older, stocky.',palorAppearance:'Thin, tall.'});
  assert.ok(prompt.includes(BODY_CONTINUITY_EN));
  assert.ok(prompt.includes('Approved appearance notes for Two: Older, stocky.'));
  assert.ok(prompt.includes('Approved appearance notes for One: Thin, tall.'));
  assert.doesNotMatch(prompt,/having consensual sex/);
});

test('figure and notes-only scene prompts also preserve ordinary bodies',()=>{
  const result=figurePrompt({name:'Two',appearance:'Soft abdomen.',referenceCount:1,folder:'synthetic'});
  assert.ok(JSON.stringify(result).includes(BODY_CONTINUITY_EN));
  const {prompt}=scenePrompt({palor:'One',name:'Two',place:'Park',stage:'none',folder:'synthetic',useReferences:false,palorReferences:false,appearance:'Soft abdomen.',palorAppearance:'Thin.'});
  assert.ok(prompt.includes(BODY_CONTINUITY_EN));
  assert.ok(prompt.includes('Soft abdomen.'));
  assert.ok(prompt.includes('Thin.'));
});

test('Palor appearance context exposes only public summary and respects an empty override',()=>{
  assert.equal(appearanceSummary(profile({appearance_summary:entry('Tall.'),secrets:entry('SECRET'),anatomy:entry('EXPLICIT')})),'Tall.');
  assert.equal(appearanceSummary(profile({}, {appearance:'Older.'})),'Older.');
  assert.equal(appearanceSummary(profile({appearance_summary:entry('')},{appearance:'Old value'})),'');
  assert.equal(appearanceSummary(null),'');
});

test('intimate sex and after beats are pictured as the lines tell it, nude and uncensored',()=>{
  const at=(stage,beat,lines=[{who:'One',text:'synthetic'}])=>scenePrompt({palor:'One',name:'Two',place:'Room',path:'Town/Room',stage,folder:'synthetic',talk:{beat,lines}}).prompt;
  for(const beat of ['sex','after']){const p=at('intimate',beat);assert.match(p,/explicit, uncensored adult image/);assert.match(p,/Moment: exactly the moment their latest lines describe/);assert.doesNotMatch(p,/lying together afterwards/);}
  assert.doesNotMatch(at('intimate','kiss'),/uncensored/);
  assert.doesNotMatch(at('flirt','sex'),/uncensored/);
  assert.doesNotMatch(at('intimate','sex',[]),/uncensored/);
});
