import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultTemplate,installGhostProfiles,validateEntry} from '../app/ghost-profile.mjs';
import {intimateFieldLimits,MANUAL_SOURCE} from '../app/public/ghost-import.js';
import {buildProfileOverview,buildProfileGenerationPackage} from '../app/public/ghost-profile.js';
import {readProfileTemplate} from '../app/profile-template.mjs';
import {profileGaps} from '../app/character-orders.mjs';
import {GROWABLE} from '../app/profile-growth.mjs';

const fields={sexual_role:'váltós',fetishes:'bőr, csizma',turn_offs:'nyilvános hely',penis_size:'mereven 16 cm',pubic_hair:'sötét, rövidre nyírt'};
const entry=value=>({value,kind:'fact',source:'Fiktív teszt',visibility:'creator',interpretation:''});
const cid='fixture',key='ghost:character:'+cid;
function setup(store=new Map()){
  return installGhostProfiles({
    one:(sql,k)=>sql.includes('FROM characters')?{id:cid,name:'Teszt',sexuality:'Eredeti szöveg.'}:store.has(k)?{value:store.get(k)}:undefined,
    run:(sql,k,v)=>{assert.match(sql,/INSERT INTO application_settings/);store.set(k,v);},
    transaction:fn=>fn()
  });
}

test('five short fields appear empty, carry review guidance and never become compulsory guesses',()=>{
  const g=setup().get(cid),pkg=buildProfileGenerationPackage({id:cid},g);
  assert.deepEqual(g.values,{});
  assert.deepEqual(pkg.optional_short_fields,{sexual_role:100,fetishes:300,turn_offs:300,penis_size:120,pubic_hair:160});
  const definitions=g.template.fields.filter(f=>Object.hasOwn(fields,f.id));
  assert.equal(definitions.length,5);
  assert.ok(profileGaps({},definitions).complete);
  for(const f of definitions){
    const limit=intimateFieldLimits[f.id];
    assert.equal(f.type,'text');assert.equal(f.source,undefined);assert.equal(GROWABLE[f.id],undefined);
    assert.match(f.guidance,new RegExp(limit+' karakter'));assert.ok(pkg.questions[f.id].question);
    assert.doesNotThrow(()=>validateEntry(entry('a'.repeat(limit)),f));
    assert.throws(()=>validateEntry(entry('a'.repeat(limit+1)),f),new RegExp(limit+' karakter'));
  }
});

test('saved and custom templates gain missing fields once without changing records or clipping previous text',()=>{
  const custom={id:'sexual_role',type:'text',group:'Egyéni',label:'Korábbi címke'};
  const old={version:9,fields:[...defaultTemplate.fields.filter(f=>!Object.hasOwn(fields,f.id)),custom]};
  const record={version:2,history:[],proposals:[{status:'pending',template_version:9}],values:{sexual_role:entry('a'.repeat(500)),anatomy:entry('Eredeti anatómia.')}};
  const store=new Map([['ghost:template',JSON.stringify(old)],[key,JSON.stringify(record)]]);
  const profiles=setup(store),g=profiles.get(cid);
  assert.equal(g.template.version,10);
  assert.deepEqual(g.template.fields.slice(0,old.fields.length),old.fields);
  for(const id in fields)assert.equal(g.template.fields.filter(f=>f.id===id).length,1);
  assert.deepEqual(g.values,record.values);
  assert.equal(store.get(key),JSON.stringify(record));
  assert.equal(JSON.parse(store.get('ghost:template-history:10')).actor,'code:short-intimate-fields');
  assert.equal(setup(store).template().version,10);
  assert.throws(()=>profiles.saveManual(cid,{expected_version:2,template_version:9,values:{fetishes:entry('x')}}),{status:409});
});

test('a full 100-field template keeps its custom definitions and can still be paged and reordered after upgrade',()=>{
  const old={version:9,fields:defaultTemplate.fields.filter(f=>!Object.hasOwn(fields,f.id))};
  while(old.fields.length<100)old.fields.push({id:'extra_'+old.fields.length,type:'text',label:'Más',group:'Egyéni'});
  const profiles=setup(new Map([['ghost:template',JSON.stringify(old)]])),t=profiles.template();
  assert.equal(t.fields.length,105);assert.deepEqual(t.fields.slice(0,100),old.fields);
  assert.equal(readProfileTemplate(t,{offset:104,limit:1}).fields[0].id,t.fields.at(-1).id);
  const result=profiles.updateTemplate({request_key:'fixture_order',expected_version:t.version,field_order:t.fields.map(f=>f.id).reverse()});
  assert.ok(result.reordered);
});

test('manual fields stay private, round-trip separately from anatomy and reject oversized writes atomically',()=>{
  const profiles=setup(),g=profiles.get(cid);
  const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,entry(v)]));
  const expected={expected_version:g.version,template_version:g.template.version};
  const invalid={...values,turn_offs:entry('a'.repeat(301))};
  assert.throws(()=>profiles.saveManual(cid,{...expected,values:invalid}),/Tiltólista.*300 karakter/);
  assert.throws(()=>profiles.propose(cid,{...expected,profile_version:g.profile_version,model:'fixture',values:invalid}),/Tiltólista.*300 karakter/);
  assert.deepEqual(profiles.get(cid),g);
  const saved=profiles.saveManual(cid,{...expected,values});
  const entries=buildProfileOverview({},saved).flatMap(s=>s.entries);
  for(const [id,value] of Object.entries(fields)){
    assert.equal(saved.manual[id],1);
    assert.deepEqual(saved.values[id],{...entry(value),source:MANUAL_SOURCE});
    assert.equal(entries.find(e=>e.id===id).fullText,value);
  }
  assert.equal(saved.values.anatomy,undefined);
  assert.deepEqual(saved.legacy,g.legacy);
  const cleared=profiles.saveManual(cid,{...expected,expected_version:1,values:{turn_offs:entry('')}});
  assert.equal(cleared.values.turn_offs.value,'');
  assert.equal(cleared.history.at(-1).values.turn_offs.value,fields.turn_offs);
});
