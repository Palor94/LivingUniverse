import {t} from './i18n.js';

// Addressing one man is a temporary choice. Only an explicit change of the
// selector makes him the preferred leader for subsequent turns.
function options(talk,address){
  const people=talk.mode==='group'?(talk.participants||[]).filter(p=>talk.scene_state?.individual?.[p.id]?.phase!=='left'):[];
  const picked=people.find(p=>p.id===address?.id);
  const saved=talk.control_mode==='partner'&&people.find(p=>p.id===talk.control_leader_id);
  const active=saved||talk.control_mode!=='partner'&&picked;
  const named=p=>t('play.controlNamed',{name:p.name});
  const list=[
    ['player',t('play.controlPlayer')],
    ['mutual',t('play.controlMutual')],
    ['partner',active?named(active):t(people.length?'play.controlGroup':'play.controlPartner'),active?.id]
  ];
  if(picked&&picked.id!==active?.id)list.push(['picked',named(picked),picked.id]);
  if(active)list.push(['all',t('play.controlGroup')]);
  return list;
}

export function controlOptions(talk,address,esc){
  return options(talk,address).map(([key,label])=>
    '<option value="'+key+'"'+(key===talk.control_mode?' selected':'')+'>'+esc(label)+'</option>').join('');
}

export function controlChange(talk,key,address){
  if(!talk.id||talk.status!=='open'||talk.channel!=='in_person'||!talk.control_mode)return null;
  const option=options(talk,address).find(([value])=>key===value);
  if(!option||key===talk.control_mode)return null;
  const mode=key==='picked'||key==='all'?'partner':key;
  return {mode,...(option[2]?{leader_id:option[2]}:{}),expected_mode:talk.control_mode,
    expected_leader_id:talk.control_leader_id??null,expected_line_id:talk.lines?.at(-1)?.id??null};
}
