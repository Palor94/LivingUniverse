// A shared room has a short history in game time. Only clock steps mutate it.
// Store IDs, not copied profiles or prepared dialogue. Never place a character.
import {randomUUID} from 'node:crypto';
import {draw} from '../offscreen-life.mjs';
import {adultCastMember} from './desire.mjs';
import {addDays} from '../world-common.mjs';

const minute=60_000;
const gathering=/kávézó|kávéház|söröző|kocsma|presszó|pub\b|(?:^|[\s-])bár(?:pult|terem|$|\s)|klub|társalgó|büfé|lounge|közös tér|játékterem|partihely|strand|nudi|pihenőtér|biliárd|kerthelyiség|terasz/iu;
export function socialRoom(node,kind){
  const name=node?.short_name||node?.name||'';
  return !!node?.location_id&&!node.archived&&node.placed!==false&&
    !['home','work','passage','street'].includes(kind)&&
    !/mosdó|öltöző|zuhany|mosak|vécé|háló|privát|folyosó|parkoló|\bwc\b/iu.test(name)&&
    (gathering.test(name)||kind==='leisure');
}
export function socialTime(reason,detail){
  if(!reason||reason.work||reason.role==='work'||reason.role==='home'||reason.privacy&&reason.privacy!=='public'||reason.hygiene||
    reason.fixed||reason.cycle||reason.localPause||reason.outingPartner||reason.street_walk||detail?.personal||
    /alvás|alszik|dolgozik|szolgálat|műszak|tanul|vizsgáz|edzést tart|indulásra készül/iu.test(reason.activity||''))return false;
  return reason.kind==='place'||reason.kind==='intent_visit'||reason.kind==='occasional_visit'||
    reason.kind==='schedule'&&reason.privacy==='public'&&(!reason.timed||reason.flexible);
}

const trait=(c,k)=>Number(c.profile.values?.[k]?.value??5);
const leadScore=c=>trait(c,'directness')+trait(c,'extraversion')+trait(c,'reward');
const pick=(seed,options)=>options[Math.floor(draw(seed)*options.length)];

// Pick a game before Palor comes back. A guess cannot affect the men's moves.
export function playRound(r,pair,action){
  const [a,b]=pair,seed=r.token;
  let won,guess,reveal;
  if(r.kind==='laugh'){
    const cracks=c=>trait(c,'expressiveness')-trait(c,'emotional_stability')+12*draw(seed+c.id);
    const first=cracks(a)>cracks(b)?a:b;
    won=first===(action==='first'?a:b);
    guess='Palor szerint '+(action==='first'?a:b).name+' nevet először.';
    reveal=first.name+pick(seed,[' alig két másodpercig bírja, aztán felröhög.',' félrenéz, de már rázza a vállát a nevetés.']);
  }else{
    const [x,y]=pair.map(c=>1+Math.floor(draw(seed+'|'+c.id)*5));
    won=((x+y)%2===0)===(action==='even');
    guess='Palor '+(action==='even'?'párosra':'páratlanra')+' tippelt.';
    reveal=a.name+' – '+x+', '+b.name+' – '+y+'. Összesen '+(x+y)+'.';
  }
  const loss=a.name+' nyert, ő kérdezhet.';
  return {text:reveal+' '+(won?'Eltaláltad! Te kérdezhetsz.':loss),
    story:guess+' '+reveal+' '+(won?'Palor eltalálta, ő kérdezhet.':loss)};
}

// At departure only people actually staying in this room are candidates.
// A later observation may remove people, but cannot retroactively add them.
export function installRoomLife({one,all,run,transaction,w,now,clock,read,save,where,room,positions,asleep,rate,fail}){
  const valid=(r,t,day)=>r.day===day&&t>=r.left&&t-r.left<=90*minute;
  const live=id=>id&&one("SELECT 1 FROM world_events WHERE id=? AND rewound_at IS NULL AND status IN ('applied','accepted')",id);
  function occupied(at,day){
    const ids=new Set();
    for(const r of read().room_visits||[]){
      if(r.closed||!valid(r,+at,day)||r.shown&&+at-r.shown>25*minute)continue;
      if(live(r.meeting))for(const id of r.pair)if(r.ids.includes(id))ids.add(id);
      if(live(r.search)&&r.ids.includes(r.seeker))ids.add(r.seeker);
    }
    return ids;
  }
  // Use actual conversations, so a failed opening or a rewind does not
  // consume the encounter. Seeing one man alone leaves the pair's game open.
  function joined(r,ids){
    return all("SELECT character_id,participants_json,mode FROM play_conversations WHERE location_id=? AND channel='in_person' AND created_at>=? AND rewound_at IS NULL",r.loc,new Date(r.shown).toISOString())
      .some(c=>ids.length===1?c.mode!=='group'&&c.character_id===ids[0]:
        c.mode==='group'&&ids.every(id=>(JSON.parse(c.participants_json||'[]')||[]).includes(id)));
  }
  function participants(loc,pos,day,exclude=[]){
    const busy=new Set(exclude);
    for(const c of all("SELECT character_id,participants_json FROM play_conversations WHERE status='open' AND rewound_at IS NULL")){
      busy.add(c.character_id);
      for(const id of JSON.parse(c.participants_json||'[]')||[])busy.add(id);
    }
    const homes=w.privateVisitRules();
    return w.meetable().filter(c=>pos.get(c.id)===loc&&!busy.has(c.id)&&socialTime(pos.why.get(c.id),pos.details?.get(c.id))&&
      !asleep(c.id,loc)&&!homes.homeFor(c.id,loc)&&adultCastMember(c.id,c.profile,day));
  }
  function depart(s,node,destination,pos,exclude){
    const loc=node?.location_id;
    if(!loc||loc===destination||!room(node))return s.room_visits;
    const t=+now(),{day}=clock(),list=(s.room_visits||[]).filter(r=>valid(r,t,day));
    const prior=list.find(r=>r.loc===loc);
    if(prior?.shown||prior?.closed)return list.map(r=>r===prior?{...r,closed:true}:r);
    const ids=participants(loc,pos,day,exclude).map(c=>c.id);
    if(!ids.length)return list.filter(r=>r.loc!==loc);
    const visit={loc,day,left:t,ids,token:randomUUID()};
    return [...list.filter(r=>r.loc!==loc).slice(-7),visit];
  }
  function remember(r,kind,actors,summary,memories){
    const id=randomUUID(),ids=actors.map(c=>c.id);
    const payload={private:true,offscreen:kind!=='played',character_ids:ids,room_life:{kind,location_id:r.loc,token:r.token},
      memories:actors.map((c,i)=>({character_id:c.id,text:memories[i]})),level_changes:[]};
    // No position-bearing location_id, slot or public news. The participants
    // alone have these memories. The room exposes only a visible moment.
    run("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,?,'meeting','applied',?,?,?,'room-life-v1',?)",
      id,r.day,'Társaság',summary,JSON.stringify(payload),now().toISOString());
    for(const m of payload.memories)w.remember(m.character_id,m.text,id,{importance:2});
    return id;
  }
  const link=(x,y)=>w.levelOf(x,y)!=null||!!one("SELECT 1 FROM relationships WHERE source_id=? AND target_id=? AND trim(description)<>''",x,y);
  const known=(x,y)=>link(x,y)||link(y,x);
  const welcome=(x,y)=>Math.min(w.levelOf(x,y)??0,w.levelOf(y,x)??0)>=0;
  function canInvite(id,pid,day){
    return rate()!=='off'&&welcome(id,pid)&&!one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND target_id=? AND state IN ('declined','stopped') AND world_day BETWEEN ? AND ? LIMIT 1",id,pid,addDays(day,-2),day);
  }
  function develop(r,guests,minutes,pid){
    const seed=r.day+'|'+r.loc;
    const ranked=guests.map(c=>({c,score:leadScore(c)+draw(seed+c.id)*8})).sort((a,b)=>b.score-a.score).map(o=>o.c);
    if(minutes>=2&&!r.pair){
      const pairs=[];
      for(let i=0;i<ranked.length;i++)for(const b of ranked.slice(i+1)){
        const a=ranked[i];
        if(welcome(a.id,b.id))pairs.push({a,b,newPair:!known(a.id,b.id)});
      }
      // One familiar face may be the only person who could actually miss Palor.
      const friend=ranked.length>2&&ranked.find(c=>known(c.id,pid)&&canInvite(c.id,pid,r.day));
      const others=pairs.filter(p=>p.a!==friend&&p.b!==friend);
      const choice=others.find(x=>x.newPair)||pairs.find(x=>x.newPair)||others[0]||pairs[0];
      if(choice){
        const {a,b,newPair}=choice;
        r.pair=[a.id,b.id];r.first=newPair;
        const line=newPair?'Bemutatkoztunk, aztán ott ragadtam mellette beszélgetni.':'Félrehúzódtunk beszélgetni.';
        r.meeting=remember(r,'together',[a,b],a.name+' és '+b.name+' beszélgetésbe merültek.',[b.name+' — '+line,a.name+' — '+line]);
        if(newPair)for(const [x,y] of [[a,b],[b,a]])w.setLevel(x.id,y.id,0,{reason:'Személyesen bemutatkoztak.',actor:'world_engine',eventId:r.meeting});
      }
    }
    if(minutes>=3&&!r.seeker){
      const c=ranked.find(c=>!r.pair?.includes(c.id)&&known(c.id,pid)&&canInvite(c.id,pid,r.day));
      if(c){
        r.seeker=c.id;
        r.search=remember(r,'looking',[c],c.name+' Palort kereste.',['Körülnéztem, hová tűnt Palor.']);
      }
    }
    if(minutes>=6&&r.pair&&!r.game&&live(r.meeting)){
      const players=r.pair.map(id=>ranked.find(c=>c.id===id));
      if(players.every(Boolean)){
        const [a,b]=players;
        const playful=trait(a,'sarcasm')+trait(a,'expressiveness')+draw(seed+a.id+'laugh')*8;
        r.kind=playful>=14?'laugh':'parity';
        const game=r.kind==='laugh'?'farkasszemet':'páros-páratlant';
        r.game=remember(r,'game',players,a.name+' és '+b.name+' játékot találtak ki.',[
          'Kitaláltam, hogy játsszunk '+game+'. '+b.name+' beszállt.',a.name+' javaslatára játszunk '+game+'.']);
      }
    }
  }
  function step(){
    if(!read().room_visits?.length)return;
    transaction(()=>{
      const s=read(),t=+now(),{day}=clock(),here=where(),pid=w.palor()?.id;
      if(!pid)return;
      const rooms=s.room_visits.filter(r=>valid(r,t,day)),before=JSON.stringify(s.room_visits);
      let pos;
      for(const r of rooms){
        if(r.closed||r.shown)continue;
        const guests=participants(r.loc,pos??=positions(),day).filter(c=>r.ids.includes(c.id));
        r.ids=guests.map(c=>c.id);
        if(!r.ids.length){r.closed=true;continue;}
        develop(r,guests,(t-r.left)/minute,pid);
        if(r.loc===here){
          if(r.meeting||r.search)r.shown=t;
          else r.closed=true;
        }
      }
      if(JSON.stringify(rooms)!==before)save({...s,room_visits:rooms});
    });
  }
  function moment(node){
    const s=read(),r=s.room_visits?.find(x=>x.loc===node?.location_id),t=+now();
    if(!r?.shown||r.closed||t<r.shown||t-r.shown>25*minute||s.node_id!==node.id||!room(node)||!valid(r,t,clock().day))return null;
    const pid=w.palor()?.id,guests=participants(r.loc,positions(),r.day),get=id=>guests.find(c=>c.id===id);
    const duo=r.pair?.map(get),pair=duo?.every(Boolean)&&live(r.meeting)&&!joined(r,r.pair)?duo:null;
    const seeker=live(r.search)&&get(r.seeker)&&canInvite(r.seeker,pid,r.day)&&!joined(r,[r.seeker])?get(r.seeker):null;
    if(!pair&&!seeker)return null;
    const text=[],seed=r.day+r.loc;
    let game=false,choices=[];
    if(pair){
      const [a,b]=pair;
      const near=r.first?pick(seed,['már egymás mellett ülnek. Az egyikük mond valamit, a másik a vállának dőlve nevet.',
        'most már kettesben nevetnek. Amikor odanézel, még mindig egymáshoz hajolnak.']):
        pick(seed,['félrehúzódtak. Nagyon belemerültek valamibe.','egymásra néznek, aztán egyszerre tör ki belőlük a nevetés.']);
      text.push(a.name+' és '+b.name+' '+near);
      game=!!live(r.game)&&pair.every(c=>canInvite(c.id,pid,r.day));
      if(game&&!r.result){
        if(r.kind==='laugh'){
          text.push(a.name+' int. „Fogadj velem! Melyikünk nevet előbb? Ha eltalálod, te kérdezel. Ha nem, én.”');
          choices=[['first',a.name],['second',b.name]];
        }else{
          text.push(a.name+' a háta mögé dugja a kezét. „Mindketten mutatunk pár ujjat. Szerinted együtt páros vagy páratlan lesz? Aki nyer, az kérdez.”');
          choices=[['even','Páros'],['odd','Páratlan']];
        }
      }
    }
    if(seeker)text.push(seeker.name+' '+(trait(seeker,'directness')>=7?'int. „Téged kerestelek. Gyere már ide!”':'meglát az ajtóban. „Na, végre. Már mindenütt kerestelek.”'));
    const result=pair&&live(r.result?.id)?r.result.text:null;
    return {token:r.token,text:text.join(' '),pair:pair?.map(c=>c.id)||[],seeker:seeker?.id||null,game:game&&!r.result,choices,result};
  }
  function answer(node,{token,action}){
    return transaction(()=>{
      const view=moment(node),s=read();
      if(!view||view.token!==token)throw fail('Közben megváltozott a társaság.',409);
      const r=s.room_visits.find(x=>x.token===token);
      if(action==='pass')r.closed=true;
      else if(view.game&&view.choices.some(([key])=>action===key)){
        const pair=r.pair.map(id=>w.meetable().find(c=>c.id===id));
        const {text,story}=playRound(r,pair,action);
        r.result={text,id:remember(r,'played',pair,story,[story,story])};
      }else throw fail('Ez a lehetőség már nem él.',409);
      save(s);
      return moment(node);
    });
  }
  function cues(loc,ids){
    const r=read().room_visits?.find(x=>x.loc===loc);
    if(!r?.shown||r.closed||where()!==loc||!valid(r,+now(),clock().day)||+now()<r.shown||+now()-r.shown>25*minute)return [];
    if(joined(r,ids))return [];
    if(ids.length===1&&r.seeker===ids[0]&&live(r.search))return ['Te kerested Palort, amíg távol volt. Most itt van. Mondd el röviden, miért kerested.'];
    if(ids.length!==2||!r.pair?.every(id=>ids.includes(id))||!live(r.meeting))return [];
    const result=live(r.result?.id)&&one('SELECT summary FROM world_events WHERE id=?',r.result.id);
    const game=r.kind==='laugh'?'Farkasszemet néztek, aki először nevet, veszít.':'Páros-páratlant kezdtetek.';
    return ['Amíg Palor máshol volt, ketten beszélgettetek. '+(result?result.summary+' A nyertes kérdezhet. Palor helyett ne beszéljetek.':live(r.game)?game+' Palor még nem tippelt.':'Most fordultok hozzá.')];
  }
  return {depart,step,moment,answer,cues,occupied};
}
