import {draw,shortWantDetail} from '../wants.mjs';

export const deriveWish=input=>(input.detail||shortWantDetail(input)).wish;
const secondary={close:['again'],game:['again'],again:['close'],pleasure:['close'],lead:['game'],company:['activity']};

// Callers supply feasible actions only, including the exact audience of group actions.
export function chooseAction({wish,actorId,day,slot,candidates=[],busy,presentIds}){
  if(busy)return {kind:'keep_commitment',reasons:[busy]};
  let best={kind:'continue',score:4,reasons:['own_program']};
  const present=presentIds&&new Set(presentIds);
  for(const c of candidates){
    if(c.blocked||c.targetId===actorId||present&&[c.targetId,...c.audienceIds||[]].some(id=>!present.has(id)))continue;
    const match=c.need===wish?6:secondary[wish]?.includes(c.need)?3:0;
    const prior=Math.min(2,Math.max(0,c.prior||0)),style=c.style?1:0,repeat=c.repeat?3:0;
    const score=match+prior+style-repeat;
    if(score<=4||score<best.score)continue;
    const tie=draw([actorId,day,slot,c.kind,c.targetId].join('|'));
    if(score===best.score&&((c.freshness||0)<(best.freshness||0)||((c.freshness||0)===(best.freshness||0)&&tie<=best.tie)))continue;
    best={...c,score,tie,reasons:{match,prior,style,repeat}};
  }
  return best;
}
