import {test} from 'node:test';
import assert from 'node:assert/strict';
import {featuredIds} from '../app/public/play-featured-cast.js';
import {personalPlan,personalExchange} from '../app/play/featured-invitations.mjs';
import {desireExchange,desireVoice} from '../app/play/desire.mjs';

const profile=fields=>({values:Object.fromEntries(Object.entries({age:37,secrets:'SECRET',...fields}).map(([k,value])=>[k,{value}]))});
const men=['attachment','directness','bluntness','sarcasm','autonomy','openness','attentiveness','expressiveness','security','recognition']
  .map(k=>profile({[k]:9})).concat(profile({play_voice:'Szűkszavú.'}),profile({speech:'Halkan beszél.'}));
const actors=men.map((profile,i)=>({id:'synth-'+i,profile}));
// Real authored lines, with no names or profiles taken from the catalogue.
const authors=featuredIds.map((id,i)=>({id,profile:men[i%men.length]}));

function visits(person,venue,details={}){
  const actor={...person,privateLeisure:venue==='home'},recent=[];
  return Array.from({length:16},(_,i)=>{
    const context={pid:'p',day:'2026-12-'+(i+10)};
    const args={targetId:context.pid,profile:person.profile,actorId:actor.id,seed:actor.id+context.day,venue,
      planStep:personalPlan(actor,context,'pleasure',details.returning),...details,recent};
    const exchange=()=>personalExchange({...args,actor},desireExchange(args));
    const result=exchange();
    assert.deepEqual(result,exchange());
    assert.doesNotMatch(result.gesture+result.followup,/SECRET|lefeküdtünk|szeretkeztünk|engedted|megígérted/iu);
    assert.match(result.followup,/\?/u);
    recent.unshift(result);
    recent.length=Math.min(2,recent.length);
    return result;
  });
}

test('a specific way of speaking takes priority over incidental adjectives in a biography',()=>{
  for(const [play_voice,personality,expected] of [
    ['Halkan beszél.','Szereti a játékos ötleteket.','quiet'],
    ['Figyelmesen visszakérdez.','A tömören megírt dolgok érdeklik.','attentive'],
    ['Gyengéden beszél.','Szűkszavú.','tender'],
    ['Játékos a hangja.','Röviden szól.','playful']
  ])assert.equal(desireVoice(profile({play_voice,personality})),expected);
  assert.equal(desireVoice(profile({play_voice:'Soha nem tréfál.',speech:'Gyengéd.',intimacy:'Röviden beszél.'})),'tender');
});

for(const [kind,cast] of [['generated style',actors],['authored style',authors]]){
  test('a returning pair does not fall into a two-line loop – '+kind,()=>{
    for(const man of cast){
      const history=visits(man,'home',{returning:true});
      for(const field of ['gesture','followup'])for(let i=2;i<history.length;i++){
        assert.ok(!history.slice(i-2,i).some(other=>other[field]===history[i][field]),field);
      }
      assert.ok(new Set(history.map(row=>row.gesture)).size>=4);
      for(const [i,row] of history.entries()){
        const previous=history.slice(Math.max(0,i-2),i);
        for(const field of ['gesture','followup']){
          const intro=row[field].match(/„([^.!?…]+[.!…])/u)?.[0];
          if(intro&&intro.split(' ').length>=3)assert.ok(!previous.some(other=>other[field].includes(intro)),intro);
        }
      }
    }
  });

  test('a private visit at home does not send the pair away to find each other – '+kind,()=>{
    for(const man of cast)for(const detail of [{},{returning:true},{deferred:{step:'slow'}},{own:{wish:'desire',step:'privacy'}}]){
      for(const row of visits(man,'home',detail)){
        assert.doesNotMatch(row.followup,/keressünk|ha (?:már )?kettesben (?:lesz|lennénk)|félrevonul|találunk egy|hol tudnánk|hová menjünk/iu);
        assert.doesNotMatch(row.followup,/Halkan, csak neked mondja/iu);
        if(detail.deferred)assert.match(row.followup,/lassan|siet|ráérősen/iu);
      }
    }
  });
}

test('dropping a repeated lead-in cannot disguise a repeated question',()=>{
  const person=actors[1];
  const history=visits(person,'home',{own:{wish:'desire',step:'hold'}});
  const questions=history.map(row=>row.followup.replace('Pontosan tudom, mire vágyom. ',''));
  for(let i=2;i<questions.length;i++)assert.ok(!questions.slice(i-2,i).includes(questions[i]));
});

test('in a shared place each authored voice has its own next question without revealing the prior answer',()=>{
  const second=new Set(),firstVisit=new Set(),firstQuestion=new Set();
  for(const man of authors){
    const history=visits(man,'pub',{returning:true,own:{wish:'desire',step:'kiss'},scores:{boundaries:1}});
    firstVisit.add(history[0].gesture);
    firstQuestion.add(history[0].followup);
    for(const [i,row] of history.entries()){
      assert.equal(row.step,'privacy');
      assert.match(row.gesture,/Kívánlak/u);
      assert.doesNotMatch(row.gesture+row.followup,/legutóbb|múltkor|szeretkez|lefeküd|csók/iu);
      if(i>=2)for(const field of ['gesture','followup'])assert.ok(!history.slice(i-2,i).some(prev=>prev[field]===row[field]),field);
      second.add(row.followup);
    }
  }
  assert.ok(second.size>=authors.length);
  assert.equal(firstVisit.size,authors.length);
  assert.equal(firstQuestion.size,authors.length);
});

test('the narrator varies the delivery without disguising an identical spoken opening',()=>{
  const directions=new Set();
  for(const man of [...actors,...authors]){
    const history=visits(man,'home',{returning:true});
    for(const [i,row] of history.entries()){
      const [delivery,words]=row.gesture.split('„');
      directions.add(delivery);
      assert.ok(words);
      assert.ok(!history.slice(Math.max(0,i-2),i).some(old=>old.gesture.endsWith('„'+words)));
      assert.doesNotMatch(row.followup,/egy kicsit.*egy kicsit/iu);
    }
  }
  assert.ok(directions.size>=4);
});

test('a change of narrator formatting must not repeat the same question from an older save',()=>{
  for(const man of [...actors,...authors]){
    const actor={...man,privateLeisure:true};
    const visit=recent=>{
      const request={actorId:actor.id,profile:actor.profile,targetId:'p',seed:actor.id,venue:'home',recent};
      return personalExchange({...request,actor},desireExchange(request));
    };
    const first=visit([]);
    const previous={...first,followup:'Halkan, csak neked mondja. '+first.followup};
    assert.notEqual(visit([previous]).followup,first.followup);
  }
});

test('a man of few words stays brief when invited to lead, wait, play or follow',()=>{
  for(const step of ['lead','follow','ask','slow','touch','kiss','hold','play','privacy']){
    const history=visits(actors[10],'home',{own:{wish:'desire',step}});
    for(const row of history){
      assert.equal(row.step,step);
      assert.ok(row.followup.split(/\s+/u).length<=10);
    }
  }
});
