import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evidenceHtml} from '../app/public/visual-profile.js';

const guidance={state:'supported',reason:'consensus',checked:2,available:3,changed:false,sprite:'none',body:'unchanged'};
const person=(name,values)=>({name,visual_profile:{facts:{},conflicts:[]},references:[],
  ...(values?{face_guidance:{...guidance,...values}}:{})});
const preview=(...people)=>evidenceHtml(people,String,{preview:true});

test('face guidance is local to each preview actor and scoped to the default inputs',()=>{
  const first=person('Ákos',{changed:true});
  first.alternative={outputs:1,face:1,body:1,both:1,face_errors:0,body_errors:0,issues:[],references:[]};
  const html=preview(first,person('Béla',{state:'single',reason:'single',checked:1,available:1}),person('Csaba'));
  const [,a,b,c]=html.split('<section>');
  assert.match(a,/Ákos.*másik képen.*2\/3.*másik portré.*data-alternative="0"/is);
  assert.match(b,/Béla.*egy portré.*1\/1/is);
  assert.doesNotMatch(b,/2\/3|másik portré/);
  assert.doesNotMatch(c,/picture-face-guidance/);
  assert.doesNotMatch(html,/%|garantált|igazolt|biztos egyezés|consensus|supported/);
});

test('insufficient, conflicting, absent and unmeasured sources have different explanations',()=>{
  const [,weak,ambiguous,missing,unmeasured]=preview(
    person('Ákos',{state:'uncertain',reason:'weak',checked:0}),
    person('Béla',{state:'ambiguous',reason:'conflict'}),
    person('Csaba',{state:'missing',reason:'missing',checked:0,available:0}),
    person('Dénes',{state:'unmeasured',reason:'unmeasured',checked:0})).split('<section>');
  assert.match(weak,/nehezen megítélhető.*0\/3/is);
  assert.match(ambiguous,/nem egyértelmű.*2\/3/is);
  assert.match(missing,/nincs külön arcreferencia/i);
  assert.match(unmeasured,/nincs helyi értékelés/i);
  assert.doesNotMatch(missing+unmeasured,/\d\/\d|eltérés|hiba|nem használható/);
});

test('omitted references are distinguished from absent ones without duplicate warnings',()=>{
  const html=preview(person('Ákos',{sprite:'omitted',body:'omitted'}));
  assert.match(html,/alapfigura.*testreferencia.*kimarad/i);
  assert.doesNotMatch(html,/nincs külön testreferencia/i);
  const matched=preview(person('Béla',{sprite:'matched',reason:'portrait',available:1,checked:1}));
  assert.match(matched,/alapfigura.*hasonló/i);
  assert.match(matched,/nincs külön testreferencia/i);
});

test('consistency without a portrait never presents the figure as an approved likeness',()=>{
  const html=preview(person('Ákos',{state:'missing',sprite:'consistent',figure_change:true}));
  assert.match(html,/nincs külön arcreferencia.*másik figurát.*más arckifejezéseknél is hasonló/is);
  assert.doesNotMatch(html,/igazolt|jóváhagyott|egyezés/i);
});

test('saved orders and older previews retain their existing content and unknown input is not echoed',()=>{
  const prior=person('Dénes');
  assert.equal(evidenceHtml([person('Dénes',{})],String),evidenceHtml([prior],String));
  assert.equal(preview(person('Dénes',{state:'future'})),preview(prior));
  assert.doesNotMatch(preview(person('Dénes',{reason:'<img>',available:'<img>',checked:NaN})),/<img>|NaN/);
});
