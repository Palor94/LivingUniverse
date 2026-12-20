import {createHash} from 'node:crypto';
import {clip,localDay} from '../world-common.mjs';

// Separate owner view. Only the current action and its confirmed cast leave the
// resolver. No memory, creator note, raw event payload or player action is copied.
export function createObservation({read,fail}){
  async function resolve(id){
    const state=await read(id);
    if(!state)throw fail('Ez a szereplő most nem figyelhető meg.',404);
    const {at,time,slot,location_id,place,people,source,detail,eventId}=state;
    const action=clip(state.action,500);
    const privateFrame=detail?.personal||state.privateFrame||/fürd|zuhany|mosdó|vécé|\bwc\b|meztelen|vetkő|maszturb|szeretkez|szex|intim|önkielégít/iu.test(action);
    const day=localDay(at),from=detail?.from,until=detail?.until;
    const observation_id=createHash('sha256').update(JSON.stringify([day,slot,location_id,place,people,source,eventId,action,from,until,!!privateFrame])).digest('hex');
    const picture=!!(action&&place&&location_id&&people.length&&people.length<=2&&!state.unavailable);
    const view={character_id:id,observation_id,day,time,place,location_id,source,action,people,from,until,
      next:detail?.next.map(({from,until,text})=>({from,until,text}))||[],picture,closeup:!!privateFrame};
    return {view,slot};
  }
  async function brief({character_id,observation_id}){
    const {view:v,slot}=await resolve(character_id);
    if(!v.picture||v.observation_id!==observation_id)throw fail('Közben megváltozott a jelenet. Frissítsd a megfigyelést a karakterlapon.',409);
    const pair=v.people.length===2;
    const subject=pair?'Two adult men together':'One adult man alone';
    const scene=v.closeup?(pair?'Közeli kép a két férfi arcáról, egymás felé fordulva.':
      /fürd|zuhany/iu.test(v.action)?'Arcközeli a párás fürdőszobában, vízcseppek az arcán.':'Arcközeli, egy nyugodt, személyes pillanatban.'):v.action;
    const prompt=[subject+'. Cast in reference order: '+v.people.map(p=>p.name).join(', ')+'.',
      'Preserve each referenced face and build independently. Candid moment, natural lighting. No additional people, captions or lettering.',
      'Setting: '+v.place+', '+slot+'.',scene,
      v.closeup?'Faces only, tightly framed above the chin, no bodies or nudity.':'Fully clothed, everyday clothing, no nudity.'].join(' ');
    return {target:'observation',observation_id,character_id,character_ids:v.people.map(p=>p.id),location_id:v.location_id,
      content_expected:'non_intimate',outfit:'dressed',prompt,capture:{description:scene,place:v.place,day:v.day,time:v.time}};
  }
  return {view:async id=>(await resolve(id)).view,brief};
}
