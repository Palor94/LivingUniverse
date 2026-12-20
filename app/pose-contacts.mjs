// A group means contact with the closest of its surfaces. Side numbers
// refer to the mannequin's own left/right. Hands may rest on a limb.
const core='hip waist chest',pelvis='hip thigh0 thigh1',legs='thigh0 thigh1',arms='arm0 arm1 chest';
const hands=(id,target)=>[0,1].map(i=>[id,'hand'+i,target]);
const hips=[[0,'hip','hip']];
export const contacts={
  standing_close:[[0,'chest','chest'],...hands(0,core),...hands(1,arms)],
  seated_close:[[0,'hand0','hand1'],[0,'hand1','hand0']],
  side_rest:[],
  missionary:[...hips,...hands(0,legs)],
  doggy:[...hips,...hands(0,core)],
  standing_behind:[...hips,...hands(0,core)],
  spooning:[...hips,[0,'hand1',core]],
  riding:[...hips,...hands(0,pelvis),...hands(1,'chest arm0 arm1')],
  reverse_riding:[...hips,...hands(0,pelvis),...hands(1,legs)],
  seated_lap:[[0,'thigh0','hip thigh1'],[0,'thigh1','hip thigh0'],...hands(0,core),...hands(1,arms)],
  prone:[...hips,[0,'chest','chest']],
  oral_standing:[[0,'mouth','hip'],...hands(0,legs),...hands(1,'head chest')],
  oral_seated:[[0,'mouth','hip'],...hands(0,legs),...hands(1,'head chest')],
  oral_lying:[[0,'mouth','hip']],
  sixty_nine:[[0,'mouth','hip'],[1,'mouth','hip']]
};
export const supports={
  standing_close:['feet','feet'],seated_close:['feet','feet'],side_rest:['side','side'],
  missionary:['kneel','back'],doggy:['kneel','kneel hands'],standing_behind:['feet','feet'],
  spooning:['side','side'],riding:['back hip','kneel'],reverse_riding:['back hip','kneel'],
  seated_lap:['feet',''],prone:['hands toes','back hip'],oral_standing:['kneel','feet'],
  oral_seated:['kneel','feet'],oral_lying:['kneel hands','back hip'],sixty_nine:['hands toes','back hip']
};
export function floorGroups(key,id){
  return supports[key][id].split(' ').flatMap(type=>({
    toes:['foot0','foot1'],feet:['foot0','foot1'],kneel:['knee0','knee1','foot0','foot1'],hands:['hand0','hand1'],
    side:['arm0','hip thigh0 thigh1'],back:['chest','head'],hip:['hip']
  })[type]||[]);
}
