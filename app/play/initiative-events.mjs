import {scale} from '../intimate-portrait.mjs';
import {privateWish,wishStep} from './private-wishes.mjs';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {draw,scale01} from '../wants.mjs';
import {SLOTS,addDays} from '../world-common.mjs';
import {chooseAction,deriveWish} from './intentions.mjs';
import {venueChallenge} from './venue-life.mjs';
import {pairIntention,pairPaused,desireRefusal,desireTiming} from './pair-memory.mjs';
import {adultCastMember,desireDecision,desireExchange,resting} from './desire.mjs';
import {invitationStyle,personalFree,personalInterest,personalExchange,personalPlan} from './featured-invitations.mjs';
import {adaptInvitation,speechMode} from './invitation-language.mjs';

const gestures={
  offer_seat:['Odébb húzódik, és helyet mutat maga mellett.','Odaülök','Odaültél mellé.'],
  challenge:['Játékosan rád néz. „Van kedved egy kis versenyhez?”','Benne vagyok','Jelezted, hogy benne vagy a játékban.'],
  company:['A többiek felé int. „Csatlakozol hozzánk?”','Csatlakozom','Csatlakoztál a társasághoz.'],
  closeness:['Egy pillanatra elidőzik rajtad a tekintete. „Szeretnélek közelebbről is megismerni. Maradsz velem kettesben?”','Maradok','Jelezted, hogy szívesen maradsz vele.'],
  intimacy:[null,'Én is kívánlak','Jelezted, hogy te is kívánod. A következő lépésről külön dönthettek.'],
  lead:['A szemedbe néz. „Szeretném, ha most én vezetnék. Mit szólsz?”','Meghallgatom','Rábíztad a következő javaslatot.'],
  walk:['Az út felé biccent. „Sétálnál velem egyet?”','Egyeztessünk','Jelezted, hogy szívesen egyeztetnél az útról. Indulás előtt még válasszatok úti célt.'],
  date:['Találkozzunk itt újra?','Elfogadom','A találkozó bekerült a naptáradba.']
};
const free=r=>r&&!r.work&&!r.hygiene&&!r.localPause&&(!r.privacy||r.privacy==='public')&&
  (r.kind==='place'&&r.role!=='work'||r.kind==='schedule'&&(!r.timed||r.flexible)&&!r.cycle||
    r.kind==='intent_visit')&&
  !/alsz|alvás|zuhany|mosak|műszak|dolgozik|szolgálat|épp(?:en)? (?:el)?indul|indulásra készül|beszáll az autóba/iu.test(r.activity||'');
// A public venue still permits ordinary spontaneous meetings, but its
// generic availability must not undo a veto from the character's routine.
const availableHere=(actor,c)=>personalFree(actor,c)&&(actor.privateLeisure||actor.publicLeisure||free(actor.reason));

const direct={
  offer_seat:'Helyet csinál maga mellett, és a szemedbe néz. „Gyere, ülj ide mellém!”',
  challenge:'Elmosolyodik. „Fogadjunk, hogy legyőzlek! Kiállsz ellenem?”',
  lead:'„Most hadd kezdjem én. Kíváncsi vagyok, mit szólsz hozzá.”',
  closeness:'„Bejössz nekem. Most veled szeretnék kettesben maradni. Te is akarod?”',
  walk:'„Gyere, mutatnék valamit. Sétálunk egyet?”'
};
export function gestureText(kind,profile){
  if(direct[kind]&&scale01(profile,'autonomy')>=.8)return direct[kind];
  if(kind==='closeness'&&scale01(profile,'attachment')>=.8)return 'Kicsit közelebb hajol. „Jó veled. Most arra vágyom, hogy kettesben legyünk. Maradsz?”';
  return gestures[kind]?.[0];
}
const wishLabels={close:'közelség',again:'régi partner',game:'játék',rest:'pihenés',company:'társaság',lead:'kezdeményezés',pleasure:'testi közelség',desire:'kimondott vágy',finish:'saját teendő',activity:'közös program'};
const actionLabels={offer_seat:'helyet kínál',challenge:'versenyre hív',company:'társaságba hív',lead:'vezetni szeretne',closeness:'kettesben maradna',intimacy:'együttlétre hív',walk:'sétát ajánl',date:'időpontot ajánl',signal_partner:'egy ismerős felé fordul',continue:'folytatja a programját'};
const stateLabels={accepted:'elfogadva',declined:'elutasítva',observed:'megfigyelve',offered:'válaszra vár',expired:'lejárt',stopped:'megállítva',deferred:'elhalasztva'};

export function installInitiatives({db,one,all,run,transaction,fail,w,context,again,priorProposal,rules,answerInvitation}){
  db.exec(readFileSync(new URL('../migrations/056-play-initiatives.up.sql',import.meta.url),'utf8'));
  // Use the same present audience as the scene. A saved conversation
  // elsewhere must not silence an unrelated man at the destination.
  const stopped=c=>c.sceneBusy??!!one("SELECT 1 FROM play_conversations WHERE status='open' AND rewound_at IS NULL LIMIT 1");
  const proposal=(c,id)=>priorProposal?.(id,c.pid,addDays(c.day,-14),c.day);
  const evidenceOf=row=>JSON.parse(row?.evidence_json||'{}');
  function privateSource(row,c){
    if(row?.kind!=='intimacy')return true;
    const meta=evidenceOf(row);
    if(meta.moment){
      const current=proposal(c,row.actor_id);
      if(current?.line!==meta.moment.line||current?.kind!==meta.moment.kind)return false;
    }
    return [meta.wishLine,meta.answerLine,row.source_line_id].every(line=>!line||one("SELECT 1 FROM active_play_lines l JOIN play_conversations p ON l.conversation_id=p.id "+
      "WHERE l.id=? AND p.character_id=? AND p.rewound_at IS NULL AND p.channel='in_person' AND p.mode<>'group' "+
      "AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=p.id)",line,row.actor_id));
  }
  function canDesire(c,id,row,priorCheck){
    const actor=c.people.get(id);
    if(!actor||!availableHere(actor,c)||actor.returning||actor.resting||resting(actor.reason.activity)||c.rate==='off'||again(id)?.value==='one_time')return false;
    const meta=evidenceOf(row);
    if(meta.privateRoom&&!actor.privateLeisure||row&&meta.alone&&c.occupants!==1)return false;
    if(c.occupants!==1&&!meta.aside&&(row||!invitationStyle(id,actor.profile)?.register))return false;
    if(!privateSource(row,c))return false;
    if(!adultCastMember(id,actor.profile,c.day)||!adultCastMember(c.pid,w.profile(c.pid),c.day))return false;
    if(priorCheck?priorCheck.paused||priorCheck.memory?.limit:
      pairIntention(all,id,addDays(c.day,-3),c.day)?.limit||pairPaused(all,id,addDays(c.day,-1),c.day))return false;
    return !one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND target_id=? AND state IN ('declined','stopped') AND world_day BETWEEN ? AND ? LIMIT 1",id,c.pid,addDays(c.day,-2),c.day);
  }
  const active="(state IN ('offered','observed') OR (kind='intimacy' AND state='accepted' AND json_extract(evidence_json,'$.pending')=1))";
  const usable=(row,c)=>row&&c.pid&&c.location===row.location_id&&row.world_day===c.day&&row.slot===c.slot&&
    c.iso<row.expires_at&&row.created_at<=c.iso&&JSON.parse(row.audience_json).every(id=>id===c.pid||availableHere(c.people.get(id),c))&&
    (row.kind!=='intimacy'||canDesire(c,row.actor_id,row))&&
    (!row.source_line_id||one('SELECT 1 FROM active_play_lines WHERE id=?',row.source_line_id))&&
    (!row.appointment_id||one("SELECT 1 FROM play_appointments WHERE id=? AND status='invited'",row.appointment_id));
  const select=c=>one("SELECT * FROM play_initiatives WHERE location_id=? AND world_day=? AND slot=? AND "+active+" ORDER BY rowid DESC LIMIT 1",c.location,c.day,c.slot);
  function visible(node){
    if(!node?.location_id||!one("SELECT 1 FROM play_initiatives WHERE location_id=? AND "+active+" LIMIT 1",node.location_id))return null;
    const c=context(node);
    if(!c||stopped(c))return null;
    const row=select(c);
    if(!usable(row,c))return null;
    const actor=c.people.get(row.actor_id),target=c.people.get(row.target_id);
    const base={id:row.id,revision:row.revision,kind:row.kind,actor_id:actor.id,actor_name:actor.name};
    if(row.state==='observed')return target?{...base,target_id:target.id,text:'Odafordul, és elmosolyodik. '+target.name+' felé int.',actions:[]}:null;
    if(row.target_id!==c.pid)return null;
    if(row.kind==='intimacy'&&row.state==='accepted')return {...base,text:JSON.parse(row.evidence_json).followup,
      actions:[{action:'talk',label:'Megbeszéljük'},{action:'stop',label:'Álljunk meg'}]};
    const [,label]=gestures[row.kind];
    const gesture=JSON.parse(row.evidence_json).gesture||gestures[row.kind][0];
    const date=row.appointment_id&&one('SELECT * FROM play_appointments WHERE id=?',row.appointment_id);
    const text=date?((gesture===gestures.date[0]?'„Találkozzunk itt újra?”':gesture)+' '+date.world_day+' '+SLOTS.find(s=>s.id===date.slot)?.label):gesture;
    const later=date||JSON.parse(row.evidence_json).deferred?[]:[{action:'later',label:'Később'}];
    return {...base,text,actions:[{action:'accept',label},{action:'talk',label:'Beszélgetek vele'},...later,{action:'decline',label:'Most nem'}],...(date?{appointment_id:date.id}:{})};
  }

  function resolve(trigger,{offer=true}={}){
    return transaction(()=>{
      const c=context();
      for(const row of all('SELECT * FROM play_initiatives WHERE '+active)){
        if(c&&trigger!=='travel'&&usable(row,c))continue;
        if(row.state==='accepted')clearFollowup(row.id);
        else run("UPDATE play_initiatives SET state='expired',revision=revision+1 WHERE id=?",row.id);
      }
      if(!offer||!c||!c.pid||!c.people.size||stopped(c)||select(c))return;
      const {day,slot,location,pid}=c;
      const available=[...c.people.values()].filter(a=>availableHere(a,c));
      // On arrival, leave room for a pending rematch in the corridor. Its
      // private source is never shown to the other man. Waiting is a new turn.
      const rematch=trigger==='travel'&&available.length>1&&available.some(a=>a.keyReturn);
      const choices=[],checks=[];
      for(const actor of c.people.values())if(!availableHere(actor,c))checks.push({id:actor.id,reason:'Kötött vagy magánjellegű elfoglaltság.'});
      for(const a of available){
        const id=a.id,key=JSON.stringify([id,location,day,slot]);
        if(rematch){checks.push({id,reason:'A visszavágóé az elsőbbség.'});continue;}
        if(one('SELECT 1 FROM play_initiatives WHERE decision_key=?',key)){
          checks.push({id,reason:'Ebben a napszakban már kezdeményezett itt.'});continue;
        }
        const last=one("SELECT * FROM play_initiatives WHERE actor_id=? AND target_id=? AND world_day>=? AND created_at<=? ORDER BY rowid DESC LIMIT 1",id,pid,addDays(day,-7),c.iso);
        const prior=privateSource(last,c)?last:null,style=invitationStyle(id,a.profile);
        // A subsequent ordinary greeting is not a new answer to a private
        // invitation. Keep the latest actual decision by this pair.
        const answer=one("SELECT * FROM play_initiatives WHERE actor_id=? AND target_id=? AND kind='intimacy' AND state IN ('accepted','declined','deferred','stopped') AND world_day>=? AND created_at<=? ORDER BY rowid DESC LIMIT 1",id,pid,addDays(day,-7),c.iso);
        const response=answer&&privateSource(answer,c)?answer:null;
        const agreement=again(id),onlyOnce=agreement?.value==='one_time';
        const recentlyStopped=['declined','stopped'].includes(prior?.state)&&prior.world_day===day;
        const memory=pairIntention(all,id,addDays(day,-3),day);
        const postponed=response?.state==='deferred'&&response.location_id===location&&
          !one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND target_id=? AND json_extract(evidence_json,'$.deferred')=? LIMIT 1",id,pid,response.id)?response:prior;
        const deferred=postponed?.state==='deferred'&&postponed.location_id===location&&postponed.world_day>=addDays(day,-1)?postponed:null;
        const own=memory?.wish&&!one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND json_extract(evidence_json,'$.wishLine')=?",id,memory.line)?memory:null;
        const candidates=[],baseWish=deriveWish({...a,day,slot});
        let wish=baseWish;
        if(!recentlyStopped&&!onlyOnce&&!memory?.limit&&c.rate!=='off'){
          const positive=prior?.state==='accepted';
          // Don't replace a declined advance with "stay here alone with me".
          const paused=(['declined','stopped'].includes(response?.state)&&response.world_day>=addDays(day,-2)||
            pairPaused(all,id,addDays(day,-1),day));
          const add=(kind,need,fit)=>candidates.push({kind,targetId:pid,need,style:fit,prior:positive&&prior.kind===kind?1:0,repeat:prior?.kind===kind&&!deferred});
          if(c.shore||a.seated)add('offer_seat','close',scale01(a.profile,'attachment')>=.8);
          add('challenge','game',scale01(a.profile,'reward')>=.8);
          const returning=response?.state==='accepted';
          const previous=deferred?.kind==='intimacy'?evidenceOf(deferred):null;
          const moment=previous?.moment||(!own&&!deferred&&['pleasure','lead','game','again'].includes(baseWish)?proposal(c,id):null);
          const scores=w.experiences?.state(id,pid)?.scores||{};
          const wants=desireDecision({profile:a.profile,baseWish,own,deferred,activity:a.reason.activity,seed:key+pid,seeking:c.seeking,
            actorId:id,targetId:pid,moment,returning,attraction:scores.attraction})||
            personalInterest({actor:a,context:c,baseWish,own,deferred,seed:key+pid,returning,scores});
          if(wants&&canDesire(c,id,null,{paused,memory})&&(deferred?.kind==='intimacy'||!one("SELECT 1 FROM play_initiatives WHERE actor_id=? AND target_id=? AND world_day=? AND kind='intimacy'",id,pid,day))){
            const need=deferred?'pleasure':own?.wish==='desire'?'desire':baseWish;
            candidates.push({kind:'intimacy',need,targetId:pid,style:true,prior:moment?2:1+.45*scale(a.profile,'sexual_initiative')+.34*scale(a.profile,'libido')+(returning ? .2*scale(a.profile,'renewed_desire'):0),
              repeat:prior?.kind==='intimacy'&&!deferred&&!moment&&!returning,
              moment,returning,previous,scores,answerLine:returning?response?.source_line_id||undefined:undefined});
          }else if(!paused&&deferred?.kind!=='intimacy'&&own?.wish!=='desire')add('closeness','pleasure',scale01(a.profile,'reward')>=.8);
          add('lead','lead',scale01(a.profile,'autonomy')>=.8);
          if((!style.register||!candidates.some(x=>x.need===baseWish)&&(a.privateLeisure||a.publicLeisure))&&baseWish===style.wish&&!own&&!deferred&&!paused&&!a.resting&&!resting(a.reason.activity)&&
             !candidates.some(x=>x.kind==='intimacy')){
            candidates.push({kind:style.kind,targetId:pid,need:baseWish,style:true,prior:1,
              repeat:prior?.kind===style.kind,personal:style.ordinary});
          }
          if(c.walk)add('walk','activity',false);
          if(available.length>1)candidates.push({kind:'company',targetId:pid,need:'company',audienceIds:[...available.map(x=>x.id),pid]});
          if(a.returning)candidates.length=0;
          const preferred=candidates.find(x=>deferred?x.kind===deferred.kind:x.need===own?.wish);
          if(preferred){
            wish=preferred.need;
            if(deferred){
              preferred.deferred=deferred.id;
              if(deferred.source_line_id)preferred.source=deferred.source_line_id;
            }
            else preferred.source=own.line;
          }
          if((agreement?.value==='again'||positive&&['again','close'].includes(baseWish))&&w.canInvite(id,pid,day)){
            const date=rules.alternative(id,day,c.index,location,{shared:true});
            if(date){
              if(agreement?.value==='again')wish='again';
              candidates.push({kind:'date',need:'again',targetId:pid,prior:agreement?2:1,date,source:agreement?.line_id});
            }
          }
        }
        for(const other of available){
          if(id===other.id)continue;
          const level=w.levelOf(id,other.id)??0;
          const met=level>0?null:w.privateLife?.metAtShore?.(id,other.id,day);
          if(level>0||met)candidates.push({kind:'signal_partner',targetId:other.id,need:'again',prior:met?1:Math.min(level,2),met});
          // Only the initiator's own confirmed attraction can compete with his
          // other plans. The recipient has not responded. A bystander sees a
          // greeting and learns nothing of the pair's private history.
          if(wish==='pleasure'&&!a.resting&&!other.resting&&!resting(a.reason.activity)&&!resting(other.reason.activity)&&
            adultCastMember(id,a.profile,day)&&adultCastMember(other.id,other.profile,day)&&
            one("SELECT 1 FROM social_experiences s JOIN world_events e ON s.event_id=e.id "+
                "WHERE s.character_id=? AND s.target_id=? AND s.world_day<=? AND s.kind='attraction' "+
                "AND s.via_character_id='' AND s.rewound_at IS NULL AND e.rewound_at IS NULL AND e.status IN ('accepted','applied') LIMIT 1",id,other.id,day)){
            candidates.push({kind:'signal_partner',targetId:other.id,need:'pleasure',prior:2,style:true});
          }
        }
        const fixed=candidates.find(x=>x.kind==='date'&&x.source)||candidates.find(x=>x.deferred||x.source);
        const action=chooseAction({actorId:id,day,slot,wish,candidates:fixed?[fixed]:candidates});
        const reason=recentlyStopped?'Palor ma már megállította vagy elutasította.':onlyOnce?'Egyszeri alkalomban állapodtak meg.':
          memory?.limit?'Korábbi határjelzés.':c.rate==='off'?'A meghívások ki vannak kapcsolva.':a.returning?'Folyamatban lévő parti történet.':
          !candidates.length?'Nincs elérhető címzett vagy program.':action.kind==='continue'?'A saját programja legalább ilyen fontos.':null;
        checks.push({id,wish:wishLabels[wish],possible:[...new Set(candidates.map(x=>actionLabels[x.kind]))],
          decision:actionLabels[action.kind],score:action.score,reason,scales:['reward','security','attachment','recognition','autonomy'].some(k=>scale01(a.profile,k)!=null)});
        if(action.kind!=='continue'){
          let words={gesture:action.personal?'„'+action.personal+'”':gestureText(action.kind,a.profile)};
          if(action.kind==='challenge'&&!action.personal&&!action.source){
            const local=venueChallenge(a.privateLeisure?'home':c.venue,key+pid,prior&&evidenceOf(prior).gesture);
            if(local)words={gesture:local};
          }
          let recent=[];
          if(action.kind==='intimacy'){
            recent=all("SELECT evidence_json FROM play_initiatives WHERE actor_id=? AND target_id=? AND kind='intimacy' AND created_at<=? ORDER BY rowid DESC LIMIT 2",id,pid,c.iso).map(evidenceOf);
            const aside=c.occupants>1;
            // Confirmed exchanges and requests already have their own route.
            // Without one, consider only an ordinary, profile-backed taste.
            const idea=!aside&&a.privateLeisure&&!own&&!action.previous&&!action.moment?
              privateWish(a.profile,id,day):null;
            // In a crowd he can ask for a private word, never mention the
            // source of the invitation or quote a private conversation.
            words=desireExchange({profile:a.profile,actorId:id,targetId:pid,seed:key+pid,recent,
              planStep:aside?'privacy':wishStep(idea,personalPlan(a,c,baseWish,action.returning)),
              venue:a.privateLeisure?'home':c.venue,
              ...(!aside?{own,moment:action.moment,returning:action.returning,deferred:action.previous,scores:action.scores}:{}),
              shore:c.shore,walk:c.walk,seated:a.seated});
            words=personalExchange({actor:a,seed:key+pid,own,recent,moment:action.moment,
              returning:action.returning,deferred:action.previous,scores:action.scores},words);
            if(a.privateLeisure)words.privateRoom=true;
            if(aside)words.aside=true;else words.alone=true;
          }
          words=adaptInvitation({profile:a.profile,kind:action.kind,words,seed:key+pid,recent,aside:!!words.aside,
            privateLeisure:a.privateLeisure,returning:action.returning,deferred:action.previous});
          choices.push({...action,...words,id,key,wish,baseWish,rank:draw(key)});
        }
      }
      const a=choices.sort((a,b)=>b.score-a.score||b.rank-a.rank)[0];
      // One bounded creator-only snapshot. Reads and previews cannot roll a new choice.
      const eventId=a?randomUUID():null;
      run("INSERT INTO application_settings(key,value) VALUES('play:last-initiative-check',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        JSON.stringify({day,slot:SLOTS[c.index].label,location,trigger,eventId,actor:a?.id,target:a?.targetId,checks}));
      if(!a)return;
      const appointment=a.date?randomUUID():null;
      if(a.date){
        run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'invited',?)",appointment,a.id,location,a.date.day,a.date.slot.id,c.iso);
        run("INSERT INTO play_appointment_sources VALUES(?,'local_initiative',?)",appointment,c.iso);
      }
      const audience=[...new Set([a.id,a.targetId,pid,...a.audienceIds||[]])];
      run(`INSERT INTO play_initiatives(id,decision_key,actor_id,target_id,audience_json,location_id,world_day,slot,kind,state,evidence_json,created_at,expires_at,source_line_id,appointment_id)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,eventId,a.key,a.id,a.targetId,JSON.stringify(audience),location,day,slot,a.kind,a.targetId===pid?'offered':'observed',
        JSON.stringify({trigger,wish:a.wish,baseWish:a.baseWish,reasons:a.reasons,gesture:a.gesture,followup:a.followup,
          voice:a.voice,step:a.step,privateRoom:a.privateRoom,alone:a.alone,aside:a.aside,moment:a.moment||undefined,meeting:a.met||undefined,deferred:a.deferred,wishLine:a.source,answerLine:a.answerLine}),c.iso,new Date(Date.parse(c.iso)+60*60000).toISOString(),a.source||null,appointment);
    });
  }
  const clearFollowup=id=>run("UPDATE play_initiatives SET evidence_json=json_remove(evidence_json,'$.pending'),revision=revision+1 WHERE id=? AND json_extract(evidence_json,'$.pending')=1",id);
  function respond(id,body){
    if(!body||Object.keys(body).some(k=>!['action','expectedRevision'].includes(k))||!['accept','decline','later','stop'].includes(body.action)||!Number.isInteger(body.expectedRevision))throw fail('Érvénytelen válasz.',400);
    return transaction(()=>{
      const c=context(),row=one('SELECT * FROM play_initiatives WHERE id=? AND '+active,id);
      if(!c||!usable(row,c)||row.target_id!==c.pid||row.revision!==body.expectedRevision||stopped(c))throw fail('A helyzet már megváltozott.',409);
      if(body.action==='stop'&&row.kind==='intimacy'&&row.state==='accepted'){
        run("UPDATE play_initiatives SET state='stopped',evidence_json=json_remove(evidence_json,'$.pending'),revision=revision+1 WHERE id=?",id);
        return {id,state:'stopped',text:'Bólint, és teret hagy neked.'};
      }
      if(row.state!=='offered'||body.action==='stop')throw fail('Ez a válasz már nem aktuális.',409);
      if(body.action==='later'){
        if(row.appointment_id||JSON.parse(row.evidence_json).deferred)throw fail('Ez az ajánlat nem halasztható tovább.',409);
        run("UPDATE play_initiatives SET state='deferred',revision=revision+1 WHERE id=?",id);
        return {id,state:'deferred',text:'Később még visszatérhettek rá.'};
      }
      const accept=body.action==='accept',state=accept?'accepted':'declined';
      if(row.appointment_id)answerInvitation(row.appointment_id,accept);
      else if(accept&&row.kind==='intimacy')run("UPDATE play_initiatives SET state='accepted',evidence_json=json_set(evidence_json,'$.pending',1,'$.asked',1),revision=revision+1 WHERE id=?",id);
      else run('UPDATE play_initiatives SET state=?,revision=revision+1 WHERE id=? AND revision=?',state,id,row.revision);
      return {id,state,text:accept?gestures[row.kind][2]:'Jelezted, hogy most nem kéred.'};
    });
  }
  function answered(id,accept){
    run("UPDATE play_initiatives SET state=?,revision=revision+1 WHERE appointment_id=? AND state IN ('offered','expired')",accept?'accepted':'declined',id);
  }
  // Preview the exact same interpretation the saved turn will use. A model
  // failure or a cancelled turn must never register an answer on its own.
  function spokenAnswer(event,text){
    const accepted=event.kind==='intimacy'&&event.state==='accepted';
    if(!accepted&&event.state!=='offered'||event.kind==='date'||typeof text!=='string'||!text.trim())return null;
    const value=text.normalize('NFC').toLocaleLowerCase('hu').trim().replace(/[.! ]+$/u,'').replace(/\s+/gu,' ');
    const yes={offer_seat:['odaülök melléd','odaülök'],challenge:['benne vagyok a versenyben','benne vagyok','áll az alku','játszunk','mehet a játék','elfogadom a kihívást'],company:['csatlakozom hozzátok'],closeness:['maradok veled kettesben'],lead:['hallgatlak'],walk:['egyeztessünk az útról']};
    const timing=event.kind==='intimacy'&&desireTiming(value);
    if(timing==='deferred')return evidenceOf(one('SELECT evidence_json FROM play_initiatives WHERE id=?',event.id)).deferred?'declined':'deferred';
    if(timing)return timing;
    if(accepted)return null;
    return event.kind==='intimacy'&&desireRefusal(text)?'declined':
      event.kind==='intimacy'&&/^(?:igen[,.!]? )?(?:én is kívánlak|kívánlak én is|én is szeretnék veled (?:szeretkezni|lefeküdni)|én is szeretnék (?:szeretkezni|lefeküdni) veled|én is veled szeretnék (?:szeretkezni|lefeküdni))$/u.test(value)?'accepted':
      ['most nem','most nem kérem','nem kérem'].includes(value)?'declined':yes[event.kind]?.includes(value)?'accepted':null;
  }
  function recordLine(event,lineId,text,{stop=false}={}){
    if(!event?.current||event.kind==='date')return;
    if(event.kind==='intimacy'&&event.state==='accepted'){
      clearFollowup(event.id);
      if(stop||desireRefusal(text))run("UPDATE play_initiatives SET state='stopped',revision=revision+1 WHERE id=? AND state='accepted'",event.id);
      else if(lineId&&event.answeringNow&&['deferred','declined'].includes(event.answer)){
        run("UPDATE play_initiatives SET state=?,source_line_id=?,revision=revision+1 WHERE id=? AND state='accepted'",event.answer,lineId,event.id);
      }
      return;
    }
    if(!lineId||event.state!=='offered')return;
    const state=stop?'stopped':spokenAnswer(event,text);
    // Slow and uncertain affect the reply, not the persisted decision.
    if(!['accepted','deferred','declined','stopped'].includes(state)||event.interrupted&&state==='accepted')return;
    const c=context();
    if(c&&c.location===event.location)run(`UPDATE play_initiatives SET state=?,source_line_id=?,revision=revision+1
      WHERE id=? AND state='offered' AND expires_at>?`,state,lineId,event.id,c.iso);
  }
  function forTalk(cid,location,participants,previous,text=null){
    if(!location)return null;
    const row=one('SELECT * FROM play_initiatives WHERE actor_id=? AND target_id=? AND location_id=? ORDER BY rowid DESC LIMIT 1',cid,w.palor()?.id||null,location);
    if(!row||participants.some(id=>!JSON.parse(row.audience_json).includes(id))||row.source_line_id&&!one('SELECT 1 FROM active_play_lines WHERE id=?',row.source_line_id))return null;
    const c=context();
    const halted=row.kind==='intimacy'&&row.state==='stopped';
    if(!c||c.location!==location||row.created_at>c.iso||row.world_day<addDays(c.day,-7)||!halted&&!['offered','accepted','declined'].includes(row.state))return null;
    const current=row.world_day===c.day&&row.slot===c.slot&&row.expires_at>c.iso;
    if(!current&&row.state!=='accepted'||previous&&previous!==row.id)return null;
    const linked=row.state!=='accepted'||previous===row.id||evidenceOf(row).pending;
    const answer=(current&&linked&&participants.length===1&&spokenAnswer(row,text))||row.state;
    if(row.kind==='intimacy'){
      if(!current||participants.length!==1||participants[0]!==cid)return null;
      if(halted)return {id:row.id,hint:'Palor megállította a közeledést. Maradj a jelenlegi beszélgetésnél, hagyj neki teret.',kind:row.kind,state:row.state,actorId:cid,targetId:c.pid,current,location};
      const allowed=canDesire(c,cid,row),evidence=JSON.parse(row.evidence_json);
      if(!allowed&&row.state!=='declined'){
        // A passerby can arrive between two lines. Keep only the link to the
        // current pair's pending offer, so a pause is heard. Never quote it,
        // accept it or restart it in front of someone else.
        if(previous!==row.id||!evidence.alone||c.occupants<=1||!c.people.has(cid)||
          !privateSource(row,c)||!['offered','accepted'].includes(row.state))return null;
        const deferred=answer==='deferred',paused=deferred||answer==='declined';
        return {id:row.id,kind:row.kind,state:row.state,actorId:cid,targetId:c.pid,current,location,interrupted:true,
          answeringNow:paused,answer:paused?answer:null,
          hint:deferred?'Palor későbbre hagyná. Fogadd el röviden, a tárgyát ne nevezd meg.':
            'Más is van itt. Az előző négyszemközti témát hagyd köztetek, a mostani helyzetből indulj ki.'};
      }
      // Only offer the example on the turn where Palor accepts in words.
      // After that, it is the actual reply in the conversation that counts.
      let reply='';
      if(answer==='accepted'){
        reply='Palor is vágyat jelzett. Az eredeti meghívásodra már igent mondott, ugyanazt ne kérdezd meg más szavakkal sem. ';
        const silent=speechMode(c.people.get(cid)?.profile)==='gesture';
        if(evidence.asked||evidence.pending)reply+=(silent?'Már így jeleztél neki. ':'Te már ezt kérdezted utána: ')+evidence.followup+' Ne ismételd meg, adj neki időt.';
        else if(row.state==='offered')reply+='A következő lépés még nyitott. '+(silent?'Saját gesztussal jelezz, majd várj. ':'Ha illik, ezt ajánld saját szavaiddal, majd várj a válaszára. Egyszerre egy kérdés elég. ')+(evidence.followup||'');
        else reply+='A beszélgetésben ténylegesen elhangzottakból indulj ki.';
      }else if(answer==='offered')reply='Palor nem válaszolt a javaslatra. Beszélgetni szeretne. Hagyd nála a döntést.';
      const hint=answer==='declined'?'Palor most nem kérte a közeledést. Hagyd ennyiben.':
        answer==='deferred'?'Palor későbbre hagyná. Fogadd el, most ne térj vissza a javaslatra.':
        answer==='uncertain'?'Palor még nem döntött. Ha beszélgetni szeretne, beszélgess vele. Adj neki időt, ne kérj választ, ne lépj tovább.':
        answer==='slow'?'Palor lassítani szeretne. Tartsd a kért tempót, ne sürgesd és ne lépj tovább. Ez nem új beleegyezés.':
        'Az imént te kezdeményeztél. '+evidence.gesture+' '+reply+
        ' A beszélgetést innen folytasd, ismétlés nélkül. Sem érintés, sem helyváltoztatás, sem beleegyezés nem következik ebből.';
      return {id:row.id,hint,kind:row.kind,state:row.state,actorId:cid,targetId:c.pid,current,location,
        answer,answeringNow:answer!==row.state,awaitingAnswer:row.state==='accepted'&&!!evidence.pending,
        proposalText:answer==='accepted'?evidence.gesture:undefined};
    }
    const gesture=JSON.parse(row.evidence_json).gesture||gestures[row.kind][0];
    const reaction={offer_seat:'Odaült melléd.',challenge:'Palor jelezte, hogy benne van a játékban.',company:'Palor csatlakozott a társasághoz.',closeness:'Palor jelezte, hogy maradna veled.',lead:'Palor meghallgatja az ötletedet.',walk:'Az úti célról még egyeztetnetek kell.',date:'Palor elfogadta az időpontot. Ez önmagában még nem találkozás.'}[row.kind];
    const hint=(current?'Az imént te kezdeményeztél. ':'Korábban itt te kezdeményeztél. ')+gesture+' '+
      (answer==='accepted'?reaction+(current&&row.kind==='challenge'?' Nincs még győztes. Tartsd az eredeti tétet, tedd meg a saját első lépésedet, a másik válaszát hagyd nyitva.':''):
      answer==='declined'?'Palor most nem kérte. Hagyd ennyiben.':'Palor még nem adott választ. Ne vedd elfogadásnak.')+
      ' Ne ismételd meg a nyitást. Előbb a mostani mondatára reagálj. Közelségről, indulásról vagy továbblépésről külön döntötök.';
    return {id:row.id,hint,kind:row.kind,state:row.state,actorId:cid,targetId:c.pid,current,location};
  }
  function report(){
    const trace=JSON.parse(one("SELECT value FROM application_settings WHERE key='play:last-initiative-check'")?.value||'null');
    if(!trace)return null;
    const state=trace.eventId&&one('SELECT state FROM play_initiatives WHERE id=?',trace.eventId)?.state;
    const person=id=>one('SELECT name FROM characters WHERE id=?',id)?.name;
    return {...trace,place:one('SELECT name FROM locations WHERE id=?',trace.location)?.name,
      targetName:trace.target&&person(trace.target),answer:stateLabels[state],checks:trace.checks.map(x=>({...x,name:person(x.id)}))};
  }
  return {resolve,visible,respond,answered,forTalk,recordLine,report};
}
