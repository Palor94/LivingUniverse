import {test} from 'node:test';
import assert from 'node:assert/strict';
import {poseMeasures} from '../app/pose-measures.mjs';
import {visualProfile,visualInstructions} from '../app/visual-profile.mjs';
import {referenceHistory} from '../app/reference-history.mjs';
import {factsHtml,resultsHtml} from '../app/public/visual-profile.js';

test('stage and picture share confirmed dimensions, ignore guesses, and never expose the source prose',()=>{
  const creator=value=>({kind:'fact',visibility:'creator',value});
  const values={
    appearance_detail:creator('Magasság talán 203 cm. Nem fekete haj. Testalkata sportos. Vállszélesség 43 cm. Titok. [Javaslat] Zöld szem.'),
    eye_color:{...creator('barna'),kind:'hypothesis'},
    goals:creator('Kék szem. 191 cm magas.'),
    appearance_summary:{kind:'fact',visibility:'public',value:'175 cm magas. Szőke haj. Vállszélesség 41 cm.'}
  };
  const one=(sql,key)=>sql.includes('application_settings')?{value:JSON.stringify({values})}:
    sql.includes('FROM canon')?{appearance:'Magasság 180 cm. Testalkat vékony.'}:{appearance:'Magasság 183 cm.'};
  const result=visualProfile(one,'person-a');
  assert.equal(result.facts.height.value,180);
  assert.equal(poseMeasures(one,'person-a',{heightOnly:true}).height,180);
  assert.deepEqual(result.facts.shoulder,{value:43,source:'creator'});
  assert.equal(result.facts.build.value,'athletic');
  assert.equal(result.facts.hair.value,'blond');
  assert.equal(result.facts.eyes,undefined);
  const note=visualInstructions([{slot:2,visual_profile:result}]);
  assert.match(note,/Slot 2/);assert.doesNotMatch(note,/Titok|203|191|eyes|black/);
  const html=factsHtml(result,String);
  assert.match(html,/Alkotói adat/);assert.match(html,/Eltérő adat/);assert.doesNotMatch(html,/Titok/);
});

test('ratings remain per output, current character, model, LoRA, revision and approved crop',()=>{
  const ref={reference_id:'approved',media_id:'source',sha256:'hash',role:'body',crop:{x:0,y:0,w:.5,h:1}};
  const c={character_id:'man',revision_id:'r1',references:[ref]};
  const provider={provider:'sogni',model:'fixture',loras:['one'],lora_strengths:[.4],max_references:3};
  const run=(media_id,overrides={},person=c)=>({media_id,face:'match',body:'match',note:'',manifest_json:JSON.stringify({...provider,characters:[person],...overrides})});
  const rows=[
    {...run('updated'),face:'mismatch',note:'A szeme más. Titkos.'},run('updated'),
    {...run('rejected'),decision:'rejected'},
    run('wrong-man',{}, {...c,character_id:'other'}),run('old',{}, {...c,revision_id:'r0'}),
    run('different-model',{model:'different'}),run('different-weight',{lora_strengths:[.2]}),
    run('different-crop',{}, {...c,references:[{...ref,crop:null}]}),
    run('different-bytes',{}, {...c,references:[{...ref,sha256:'other'}]})
  ];
  const groups=referenceHistory(()=>true,()=>rows,'man','r1',provider,[ref]);
  assert.deepEqual(groups,[{ids:['approved'],outputs:2,face:1,body:2,both:0,face_errors:1,body_errors:0,issues:['eyes']}]);
  assert.match(resultsHtml(groups[0]),/szem/);assert.doesNotMatch(resultsHtml(groups[0]),/Titkos/);
  assert.deepEqual(referenceHistory(()=>true,()=>rows,'man','r1',provider,[{...ref,available:false}]),[]);
});
