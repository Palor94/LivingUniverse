import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeTalkScene,SCENE_DESCRIPTION_MAX} from '../app/scene-description.mjs';
import {scenePrompt} from '../app/figure-prompts.mjs';

const talk={memo:'Szintetikus összefoglaló.',lines:[{who:'One',text:'Szintetikus első sor.'},{who:'Two',text:'  Szintetikus   második sor. '}]};

test('the scene description is asked from the lines, faithfully, and returned cleaned',async()=>{
  const asked=[];const ask=async(system,user,max)=>{asked.push({system,user,max});return {scene:'  One stands by the window;\n Two shakes his head and steps back. ',refused:true};};
  const described=await describeTalkScene({ask,palor:'One',name:'Two',place:'Room',talk});
  assert.deepEqual(described,{scene:'One stands by the window; Two shakes his head and steps back.',refused:true});
  // The refusal is a separate yes/no answer: giving in or narrated surrender is not agreement.
  assert.match(asked[0].system,/"refused" is true when/);assert.match(asked[0].system,/the other man narrating that he stops resisting is not agreement/);
  // Owner 2026-11-30: a pace wish ("not so fast") inside a wanted scene is not a refusal.
  assert.match(asked[0].system,/A wish about pace or manner while the contact goes on \(slower, not so fast[^)]*\) is not a refusal/);
  assert.match(asked[0].system,/Only refusing or ending the contact itself, saying he does not want it, or resisting it does\./);
  assert.equal(asked.length,1);const sent=JSON.parse(asked[0].user);
  assert.deepEqual(sent.men,['One','Two']);assert.equal(sent.summary_so_far_hu,'Szintetikus összefoglaló.');assert.equal(sent.latest_lines_hu[1].text,'Szintetikus második sor.');
  // Faithfulness rules: refusals stay refusals, nothing is added or softened.
  assert.match(asked[0].system,/refuses, objects, resists, freezes or says no, state that plainly/);
  assert.match(asked[0].system,/do not add, escalate, soften, tone down or leave out any act/);
  // Owner 2026-11-30: lowered trousers are around the ankles or off, never half on.
  assert.match(asked[0].system,/down around his ankles, or that they are off/);
});

test('no usable description is an error, never a trimmed or empty one',async()=>{
  const with_=out=>describeTalkScene({ask:async()=>out,palor:'One',name:'Two',place:'Room',talk});
  for(const out of [null,{},{scene:'   ',refused:false},{scene:'No refusal answer.'},{scene:'Text answer.',refused:'no'},{__truncated:true,raw:'{"scene":"cut'},{scene:'x'.repeat(SCENE_DESCRIPTION_MAX+1),refused:false}])
    await assert.rejects(with_(out),{code:'SCENE_DESCRIPTION_INVALID'});
  let called=false;
  await assert.rejects(describeTalkScene({ask:async()=>{called=true;return {scene:'x'};},palor:'One',name:'Two',place:'Room',talk:{lines:[{who:'One',text:'  '}]}}),{code:'SCENE_DESCRIPTION_EMPTY'});
  assert.equal(called,false);
});

test('a described talk replaces the summary and the raw lines in the scene prompt',()=>{
  const at=(stage,beat,description)=>scenePrompt({palor:'One',name:'Two',place:'Room',path:'Town/Room',stage,folder:'synthetic',talk:{beat,...talk,description}}).prompt;
  const p=at('flirt','flirt','One leans on the counter beside Two.');
  assert.match(p,/Scene: One leans on the counter beside Two\./);
  assert.doesNotMatch(p,/Szintetikus|latest lines|What happened so far/);
  const explicit=at('intimate','sex','Synthetic description.');
  assert.match(explicit,/Moment: exactly the moment the scene description below shows/);assert.match(explicit,/exactly as the scene description below shows/);assert.doesNotMatch(explicit,/latest lines/);
  // Out of the allowed stage: neither the lines nor the description go in.
  const outside=at('none','sex','Synthetic description.');assert.doesNotMatch(outside,/Scene:|Szintetikus/);
  // Without a description the prompt is unchanged (raw lines, as before).
  assert.match(at('flirt','flirt',undefined),/Their latest lines \(Hungarian\)/);
});

test('group briefs retain each speaker and the native brief includes the last corrected body positions',async()=>{
  const men=['One','Two','Three','Four','Five'],lines=men.map(who=>({who,text:'Synthetic action.'}));
  let request;
  await describeTalkScene({ask:async(system,user,tokens)=>{request={system,user:JSON.parse(user),tokens};return {scene:'Everyone stands together.',refused:false};},men,palor:'One',name:'Two',talk:{lines},place:'Room'});
  assert.deepEqual(request.user.men,men);assert.equal(request.tokens,820);assert.match(request.system,/1400 characters/);assert.match(request.system,/name both participants/);
  const local=scenePrompt({palor:'One',name:'Two',stage:'intimate',companions:men.slice(2).map(name=>({name,useReferences:true})),place:'Room',path:'Room',folder:'test',talk:{beat:'sex',lines,body:['Javítás: One áll, Two térdel.']}});
  assert.match(local.prompt,/Javítás: One áll, Two térdel/);assert.match(local.prompt,/frame the whole group/);
});
