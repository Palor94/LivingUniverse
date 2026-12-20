// A repeatable day on the game clock. These inclinations are neither profile
// edits nor statements of ownership, income, health or personality.
import {draw} from '../offscreen-life.mjs';
import {bikeAllowed,walkOnly} from '../place-network.mjs';

export function weatherAt(at){
  const month=at.getMonth()+1,day=at.getDate(),year=at.getFullYear();
  const rain=(day*13+month*7+year)%11<3;
  const normal=[2,5,11,16,21,25,28,27,21,15,8,3][month-1];
  const temperature=normal+Math.round(8*draw(year+'/'+month+'/'+day+'/air'))-4-(rain?3:0);
  return {temperature,rain,label:rain?(temperature<=0?'Havazás':'Eső'):temperature>=30?'Hőség':temperature<=3?'Hideg':'Száraz idő'};
}

export const lostSleep=state=>state?.lateMinutes>=150||state?.sleepDebt>=40;
// Only the speaker's own sensation is available in dialogue. A plan, its
// trigger, money, the other participant and the numeric scores stay private.
export function lifeCue(state){
  if(state.sleepDebt>=40&&state.lateMinutes>=120)return 'Keveset aludtál. Néha elkalandozik a figyelmed, lassabban reagálsz.';
  if(state.stress>=78&&state.workMinutes>=240)return 'Feszes volt a munkatempó, időbe telik, amíg feloldódsz.';
  if(state.fatigue>=80)return 'Fáradt vagy, most jól esne egy kis nyugalom.';
  if(state.hunger>=82)return 'Éhes vagy, egy közös étkezés most jólesne.';
  if(state.socialNeed>=75)return 'Hiányzott a társaság, szívesen mesélsz és kérdezel.';
  return '';
}
export function createDailyPolicy({id,traits={},preferences={},state={},hasCar=false,homeAt}){
  const rule=key=>preferences[key]||'auto';
  const care=traits.conscientiousness?.value;
  const regular=Number.isFinite(care)?care/10:draw(id+'/reliable');
  const pace=rule('pace')==='auto'?(regular>=.73?'early':regular<=.29?'late':'punctual'):rule('pace');
  const pref=rule('transport'),ride=draw(id+'/ride');
  function mode(a,b,time){
    const local=a.town.id===b.town.id;
    if(local&&walkOnly(a.town))return 'foot';
    if(local&&(a.outside.street_node_id!==a.town.id||b.outside.street_node_id!==b.town.id))return 'foot';
    const rain=weatherAt(new Date(time)).rain;
    if(pref==='car'||pref==='auto'&&hasCar&&(state.budget??50)>=28&&(!local||rain||ride<.68))return 'car';
    if(bikeAllowed(a.town,b.town)&&!rain&&(pref==='bike'||pref==='auto'&&local&&ride<.31))return 'bike';
    if(!local||pref==='bus'||pref!=='foot'&&(rain||ride>.72)&&(state.budget??50)>=20)return 'bus';
    return 'foot';
  }
  function timing(from,to){
    if(from.locked||to.locked||from.short_visit||to.short_visit||from.work===to.work)return 0;
    const date=new Date(to.time),hour=date.getHours(),seed=id+'/'+to.time;
    const n=draw(seed+'/time');
    if(to.work){
      if(hour>=8&&hour<=11&&lostSleep(state))return 8+Math.floor(n*18);
      if(pace==='early')return -8-Math.floor(n*8);
      if(pace==='late'&&n>.24)return 3+Math.floor(n*13);
      return -Math.floor(n*4);
    }
    // A fixed locker/shower sequence and the handover after a night shift
    // are not movable. Do not book extra work on top of a short errand.
    if(hour<8||from.hold||from.inferred&&rule('overtime')==='auto'||rule('overtime')==='never'||to.time-from.time<90*60000)return 0;
    const chance=rule('overtime')==='often'?.8:.13+(state.stress||0)/500;
    if(draw(seed+'/extra')>=chance)return 0;
    return Math.min((state.obligations||0)>0?15:60,15+5*Math.floor(10*n));
  }
  function cancel(stop,extra){
    if(!stop.optional||stop.work||stop.locked||!homeAt||stop.short_visit)return null;
    const at=new Date(stop.time),home=homeAt(at);
    if(!home||home===stop.location_id)return null;
    const reason=extra>=25?'overtime':lostSleep(state)||state.fatigue>=75?'tired':
      stop.outside&&weatherAt(at).rain?'rain':stop.expense&&state.budget<25?'budget':null;
    return reason?{reason,location_id:home}:null;
  }
  return {mode,timing,cancel,pace};
}

export const adjustmentText={
  early:'Korábban érkezett, készül a munkára.',
  late:'Késésben van, sietve készülődik.',
  overtime:'Tovább maradt dolgozni, még befejez egy feladatot.',
  tired:'A mai program helyett inkább otthon pihen.',
  rain:'A rossz idő miatt otthon marad.',
  budget:'Ma inkább spórol, otthon tölti a szabadidejét.',
  afterWork:'A túlóra után egyenesen hazament pihenni.'
};
