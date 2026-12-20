import {encountersA} from './encounters-a.mjs';
import {encountersB} from './encounters-b.mjs';
import {encountersC} from './encounters-c.mjs';

// Each small scene belongs to the stable actor ID. Names, private profile
// values, motives and schedule text are never sent as part of an offer.
const byActor=new Map();
for(const [id,subject,topic,opening,line,cue,a,b] of [...encountersA,...encountersB,...encountersC]){
  if(byActor.has(id))throw new Error('Duplicate personal encounter');
  byActor.set(id,{lines:[line],opening,path:{subject,topic,cue,routes:[a,b]}});
}
export const encounterFor=id=>byActor.get(id);
