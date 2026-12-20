import {backgroundFingerprints,gardonyNudi} from './room-layout.js';
import {sexSceneState,upperForSprite} from './clothing-continuity.js';
import {MARKO_ID,markoRooms,markoRoomPose} from './marko-room-poses.js';
import {dezsoRooms} from './dezso-room-poses.js';
import {dormStage} from './play-dorm.js';
import {gardonyStages} from './gardony-staging.js';
import {visiblePosture,outfitRows,physicalActions,expressionKey,spriteAvailable,stillAsleep} from './play-seating.js';

// Keep the visible scene while its replacement image loads. No game actions here.
const versions=new WeakMap();
export const STANDING_TORSO_FRACTION=.42;
const sceneLevels=['non_intimate','shirtless','nudity','sexual_activity'];
const sceneBeatCeilings={talk:0,flirt:0,kiss:1,undress:2,sex:3,after:2};

export function conversationPreviewLine(lines,{movedAt=null}={}){
  const current=lines.findLast(l=>!l.pending)?.id;
  return current&&lines.findLast(l=>l.scene?.preview_for===current&&l.scene.scene_match&&
    l.scene.match_grade>=60&&l.scene.match_grade<75&&l.scene.output_review?.verdict!=='conflict'&&
    (!movedAt||l.created_at>movedAt))||null;
}

export function conversationSceneLine(lines,{movedAt=null}={}){
  const current=lines.findLast(l=>!l.pending)?.id;
  const shot=current&&lines.findLast(l=>l.scene?.current_for===current&&l.scene.scene_match&&
    (l.scene.match_grade??100)>=75&&!['conflict','partial'].includes(l.scene.output_review?.verdict)&&
    (!movedAt||l.created_at>movedAt));
  if(shot)return shot;
  let ceiling=sceneLevels.length-1;
  let laterTurns=0;
  for(let i=lines.length-1;i>=0;i--){
    const line=lines[i];
    if(movedAt&&line.created_at<=movedAt)break;
    if(line.scene?.match_grade!=null)return null; // Only the server's current_for may promote a graded picture.
    // A verified catalogue match belongs to this turn, including the clothing at that time.
    if(line.scene?.moment_level&&!line.scene.history_only){
      const level=sceneLevels.indexOf(line.scene.level);
      return !laterTurns&&line.scene.scene_match&&level>=0&&level<=sceneLevels.indexOf(line.scene.moment_level)?line:null;
    }
    if(Object.hasOwn(sceneBeatCeilings,line.beat))ceiling=Math.min(ceiling,sceneBeatCeilings[line.beat]);
    if(!line.scene||line.scene.history_only||['picture_order','native_order'].includes(line.scene.source)){
      if(line.beat&&++laterTurns===2)break;
      continue;
    }
    const level=sceneLevels.indexOf(line.scene.level);
    return level>=0&&level<=ceiling&&line.scene.scene_match?line:null;
  }
  return null;
}

// Camera and floor points are in the calibrated backdrop's coordinates. Keeping the
// backdrop ID here makes a different crop or replacement fall back to the normal stage.
const roomStages=new Map([
  [gardonyNudi.location,{
    ...gardonyNudi,gardony:gardonyNudi.location,photoScale:true,panorama:true,
    views:{left_path:[.14,.55],middle_path:[.50,.65],right_path:[.80,.65]},
    // Separate foot marks on dry ground, away from the lake and parked cars.
    floor:[[.36,.66],[.65,.68],[.53,.58],[.13,.61],[.48,.93],[.70,.93],
      [.81,.59],[.24,.93],[.59,.68],[.40,.78],[.62,.94],[.21,.84],
      [.73,.82],[.36,.61],[.55,.78],[.88,.88],[.12,.92],[.70,.62]]
      .map(([x,y])=>[x,y,(y-.33)*.92])
  }],
  ['f55bbe86-40cd-4230-b6ea-7d84ab054b02',{
    backdrop:'c8b091a2-45c4-473f-a1f5-1d1c59839375',fingerprint:'fc4485f8498ffa55ae5d5de37571378a30a440ed0cb95b496cd0728b3b737962',photoScale:true,panorama:true,
    views:{},floor:[[.70,.96,.62],[.83,.90,.55],[.62,.85,.50],[.76,.80,.43]],
    actorPoses:{
      '8b0376db-44d1-4f06-aab9-22b5c7ba5664':{expression:'flort-budapest-varosliget',kind:'standing_pair',x:.648,y:.34,width:.104},
      '656b4020-558d-4618-ba22-7aaa0730a5e7':{expression:'flort-budapest-varosliget',kind:'standing_pair',x:.787,y:.35,width:.085}
    }
  }],
  ['03b5be94-8a31-49ea-8db6-7ec5a25569d6',{
    backdrop:'14cfcb37-181b-451e-9d11-306030fdc134',fingerprint:'0b4a4fe6fc8c6aeb9232b36a5606d7807d8e96a920a135472b91e0ff7632819e',photoScale:true,
    views:{},floor:[[.625,.89,.66],[.43,.92,.69],[.76,.85,.59]],
    actorPoses:{'cfb8e8dc-80d0-4c39-a560-a0bed09255fe':{expression:'flort-norbiek-haza',kind:'standing_pair',x:.54,y:.22,width:.17,frameFit:true}}
  }],
  ['1f30f6d7-2ed1-4936-a6a7-74e7bc97ceca',{
    backdrop:'dae3e240-0bfc-42ce-bb9e-019de2f491cd',fingerprint:'eefb394a0e4a084457428f9ffccfdd17da331e5e1d00804c3d430cc243a4ecc3',photoScale:true,
    views:{},floor:[[.55,.85,.67],[.34,.77,.59],[.71,.81,.62],[.18,.88,.71]]
  }],
  ['ebc76974-661a-4192-ab02-11752ce4735d',{
    backdrop:'bbae898a-f77b-4626-b9e6-c58ecfbc8171',fingerprint:'5cc4abed7e5b60a7814957457302c935411b09b4548ce148bc6d622a4d1d509c',photoScale:true,
    views:{},floor:[[.51,.90,.71],[.28,.93,.75],[.68,.89,.68],[.50,.79,.59]]
  }],
  ['a36bd37f-84bb-4fb9-89cc-e3a445f23c90',{
    backdrop:'ff0810b8-1693-49c8-9eec-297599065213',fingerprint:'c1801691c7908d7d0ea54d5a94e3ec012a9c4768e9048e6ea2f0dab577f35f2e',photoScale:true,
    views:{},floor:[[.58,.91,.72],[.44,.85,.64],[.79,.88,.68],[.25,.86,.66]]
  }],
  ['1f9e35ef-3167-48ea-b442-28826062e525',{
    backdrop:'781342b4-b4aa-4034-b597-961d2ed961db',fingerprint:'f5902249339f3e626bccd72ee2412c9c6f914320e670b8aad61be110235e1cc7',photoScale:true,panorama:true,
    views:{},floor:[[.53,.87,.56],[.17,.94,.67],[.61,.82,.51],[.40,.92,.64],[.32,.78,.45]],
    actorPoses:{
      'a36145c4-add9-4a0e-8b88-874eaff29edc':{expression:'allo-rejtekhely',kind:'rest_stop',standingOutfits:true,x:.270,y:.325,width:.142},
      '52a242dc-7e2a-4039-9756-4cba0452fe5e':{expression:'ulo-rejtekhely',kind:'seated_rest',outfitPoses:{shirtless:'ulo-rejtekhely-felmeztelen',underwear:'ulo-rejtekhely-alsonemu',intimate:'ulo-rejtekhely-intim'},x:.744,y:.380,width:.241,
        pairPlacements:{'ulo-rejtekhely-felmeztelen':{x:.77,y:.38,width:.19},'ulo-rejtekhely-intim':{x:.674,y:.40,width:.15}}}
    }
  }],
  ['314c6b11-8d8d-42de-95b0-588b6fcfeb01',{
    backdrop:'7582019e-591a-43e5-a853-c53cde61cd69',fingerprint:'eac32500ccb01f11e365c7fa69ea1baac31f81fc4eff26bd8164bb470346d024',photoScale:true,panorama:true,
    views:{},floor:[[.48,.94,.59],[.35,.83,.47],[.72,.82,.46],[.22,.84,.48],[.81,.88,.52],[.54,.91,.56],[.44,.86,.50],[.68,.93,.58],[.12,.90,.55],[.90,.94,.59],[.30,.95,.60],[.60,.85,.49],[.76,.96,.61],[.38,.96,.61],[.50,.81,.45]],
    actorPoses:{'d3b56d6d-fbee-43ef-bb08-91a9659b61f5':{expression:'allo-kamion',kind:'rest_stop',standingOutfits:true,x:.541,y:.35,width:.092}}
  }],
  ['00512c0b-4bd1-4c73-a213-b02c275289ea',{
    backdrop:'e3a8fc8d-367a-4ed8-b9ee-3b9d2d10e9bd',
    fingerprint:'533c2883b28261b6d2c0a4478a4ec0599a5ca26165d4cc16ce282babf6d3415c',
    panorama:true,photoScale:true,
    views:{left_path:[.14,.45],middle_path:[.51,.49],right_path:[.86,.47]},
    // Foot positions on the photographed trails, starting with three different depths.
    // On level ground, apparent height is proportional to distance below the horizon.
    floor:[[.35,.77],[.77,.66],[.53,.43],[.10,.48],[.62,.89],[.91,.49],
      [.45,.57],[.22,.65],[.855,.395],[.143,.38],[.695,.615],[.515,.71],
      [.932,.445],[.40,.95],[.17,.56],[.494,.48],[.835,.58],[.55,.405]]
      .map(([x,y])=>[x,y,(y-.226)*.86])
  }],
  ['be9e556e-37c9-4976-ab7f-d14cabfe7b7c',{
    backdrop:'313b59bd-3748-4c2d-a4d0-012ea18f27d1',views:{entrance:[.52,.65]},
    floor:[[.48,.86,.37],[.27,.79,.28],[.70,.82,.32],[.36,.94,.47],[.78,.90,.42]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'seta-vasarlas',kind:'shopping',x:.50,y:.28,width:.15},'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'seta-vasarlas',kind:'shopping',x:.64,y:.29,width:.15}}
  }],
  ['2609fdc8-f9b6-4c5d-8073-00d59470eb51',{
    backdrop:'2a2ae6bf-f6d1-425c-9e2f-91848b8d2580',views:{path:[.54,.61]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'seta-park',kind:'park_walk',x:.45,y:.26,width:.15}}
  }],
  ['6cd7e027-3b88-4f8d-a4db-736794894b07',{
    backdrop:'8720653e-7daa-47c7-846e-e6d72cf46e85',views:{walk:[.54,.55]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'allo-kert',kind:'rest_stop',x:.54,y:.30,width:.12}}
  }],
  ['a8557c2e-d414-4fb3-b9c5-dcf0978856d2',{
    backdrop:'3053e6f9-8f49-46f4-8438-3e9970a783ef',views:{table:[.48,.6]},
    floor:[[.365,.91,.72],[.30,.84,.62],[.43,.86,.65],[.46,.96,.78],[.36,.77,.54]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'ulo-kavezo',kind:'coffee',x:.34,y:.39,width:.13},'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'ulo-kavezo',kind:'coffee',x:.61,y:.43,width:.14}}
  }],
  ['24fce352-484a-43a4-928a-cf82d5118da8',{
    backdrop:'b685a497-229a-4f10-bbbe-c93456100a13',views:{shop:[.35,.6]},
    floor:[[.49,.88,.67],[.30,.79,.54],[.65,.93,.72],[.17,.85,.62],[.38,.95,.76]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'seta-vasarlas',kind:'shopping',x:.24,y:.335,width:.20}}
  }],
  ['07563c95-c292-4da5-9811-6e887043371d',{
    backdrop:'2f6a4e77-7d53-4162-98f6-0061d85f47b9',views:{bench:[.26,.6]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'allo-barkacsol',kind:'tinkering',x:.25,y:.22,width:.18}}
  }],
  ['2ece4409-cc22-478a-ad99-6562b28427dc',{
    backdrop:'3850cacc-4a19-4d15-b660-fa928838e9c0',views:{garden:[.55,.60]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'allo-kert',kind:'garden',x:.45,y:.25,width:.18}}
  }],
  ['256886d9-3a26-48da-b051-b56edda9f148',{
    backdrop:'7e4ede42-acb0-40b1-9463-b905e6706a92',views:{desk:[.55,.58]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'allo-ugyeletes',kind:'duty',x:.56,y:.23,width:.18}}
  }],
  ['4332e020-e62f-4ff7-8c1a-3707c52cfe75',{
    backdrop:'f4a3612e-c77b-4fd1-9948-d941e9f9f661',views:{yard:[.5,.59]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'allo-haz-cigi',kind:'home_smoke',x:.42,y:.28,width:.14}}
  }],
  ['d92df313-183d-4094-883a-864d0cb3b483',{
    backdrop:'14a33b00-0753-4b05-a1f7-df004f252874',views:{meeting:[.64,.55]},
    floor:[[.70,.84,.58],[.2,.86,.58],[.85,.87,.6],[.43,.94,.68],[.83,.95,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'allo-referalo',kind:'meeting',x:.70,y:.20,width:.18},'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'seta-folyoso',kind:'meeting',x:.78,y:.24,width:.15}}
  }],
  ['aa206bee-b3b8-417b-a162-c014c6aa5031',{
    backdrop:'6f9ac9d9-919e-4105-b1fb-b05b82ddfb01',views:{corridor:[.60,.60]},
    floor:[[.63,.90,.65],[.30,.85,.58],[.77,.86,.6],[.42,.94,.68],[.83,.95,.7]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'seta-folyoso',kind:'hospital',x:.55,y:.20,width:.20}}
  }],
  ['3598fe57-8e91-4e76-be13-b22bea334381',{
    backdrop:'4a6c9a44-5ce5-40b2-9d8c-70b86d49ba05',views:{table:[.55,.61]},
    floor:[[.58,.9,.65],[.3,.86,.58],[.77,.86,.6],[.42,.94,.68],[.83,.95,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'ulo-kocsma',kind:'pub',x:.47,y:.31,width:.14}}
  }],
  ['badb866d-7903-4904-ae32-30db3d51f8aa',{
    backdrop:'2e3f0a30-112b-4978-b178-76c71df62ad4',views:{sofa:[.56,.62]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.75,.85,.6],[.42,.94,.7],[.83,.94,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'ulo-nappali',kind:'living',x:.43,y:.46,width:.22}}
  }],
  ['208c354a-cae1-4dda-a3be-cbd25e330b45',{
    backdrop:'da3895ac-17cb-4f48-bc97-f5047742bde9',views:{railing:[.25,.55]},
    floor:[[.4,.93,.7],[.6,.90,.65],[.25,.9,.62],[.7,.95,.7],[.82,.95,.7]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'allo-erkely',kind:'balcony',x:.16,y:.18,width:.22,flip:true}}
  }],
  ['b114d68a-eed3-412c-9c80-ffd885fe4c59',{
    backdrop:'8da49d55-e22e-40e0-bd29-3cc10ecc3afb',views:{work:[.7,.6]},
    floor:[[.6,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'allo-gyar',kind:'factory',x:.53,y:.20,width:.18}}
  }],
  ['aec5194d-9d86-4425-a882-356a40cbab07',{
    backdrop:'e0b2c6d7-d82a-497e-a1d7-e2440ebe37c6',views:{work:[.52,.55]},
    floor:[[.55,.88,.65],[.3,.86,.6],[.76,.86,.6],[.43,.94,.7],[.83,.94,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'allo-korhaz-admin',kind:'paperwork',x:.47,y:.19,width:.20}}
  }],
  ['961b82fd-56d1-4e89-9c10-d99a9347dd89',{
    backdrop:'e0f44a57-c469-454a-b1fe-c763fbbb90e6',views:{kitchen:[.62,.60]},
    floor:[[.56,.91,.68],[.3,.87,.6],[.76,.88,.6],[.43,.95,.7],[.83,.95,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'allo-konyha-kave',kind:'coffee',x:.54,y:.20,width:.20}}
  }],
  ['cb476961-6100-4d91-bf2d-dced5344afd7',{
    backdrop:'14c48873-1dc7-45e9-84f3-ed6e6b2ac200',views:{bed:[.24,.63]},
    // At the threshold (y=.72) the opening spans .57 of this photograph.
    // Keep feet on the clear side of the bed and grow towards the camera.
    standingRange:[.44,.925],
    floor:[[.55,.81,.595],[.70,.83,.62],[.47,.75,.53],[.79,.77,.55],[.62,.91,.70]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'fekvo-pihenes',kind:'bed',x:.19,y:.46,width:.13}}
  }],
  ['bac1320a-1f35-439a-b096-07647eed02f4',{
    backdrop:'1ad87254-4dfd-45dd-a6fb-37fcb7759357',views:{bed:[.7,.67]},
    floor:[[.53,.88,.63],[.23,.85,.6],[.77,.8,.55],[.42,.92,.7],[.83,.93,.75]],
    // Owner 2026-11-30: "Pákozdi meztelenül alszik" – his sleep pose is the nude variant.
    // Owner 2026-12-01: during sex his act pose lies on this bed spot (checked on the photo: 80% of the spot's width).
    // Owner 2026-12-01 ("Do generate it"): act pictures drawn into this room's own view (vision-trials/pakozdi-bed-plates-20261201).
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'fekvo-alsonemu',kind:'bed',x:.53,y:.545,width:.40,flip:true,frameFit:true,act:{scale:.8},
      // Owner 2026-12-01: "Oral, Palor sucking Pákozdi is okay, but Anal Palor on top is shitty" – that one is out.
      plates:{'oralis-palor-ad':{expression:'jelenet-oralis-palor-ad',focus:[.33,.38,.58,.48]},
        'anal-palor-kap':{expression:'jelenet-anal-palor-kap',focus:[.36,.28,.63,.46]},'oralis-palor-kap':{expression:'jelenet-oralis-palor-kap',focus:[.24,.36,.64,.60]}},sleep:{expression:'fekvo-agy-alvas',kind:'bedrest',x:.53,y:.55,width:.40,frameFit:true,nude:true}}}
  }],
  ['533080eb-49c3-44b2-baed-aacd0643d1cb',{
    backdrop:'48e4215c-a49c-4b6f-8e9f-57db8bbc3962',views:{sink:[.3,.6]},
    floor:[[.56,.94,.76],[.31,.88,.65],[.76,.88,.6],[.45,.96,.76],[.83,.95,.7]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'allo-torolkozo',kind:'towel',x:.45,y:.19,width:.30}}
  }],
  ['7eaf42d0-566e-4780-bf47-3eda6022b479',{
    backdrop:'191ac436-bab5-4ea9-839e-f157901fae08',views:{urinal:[.55,.65]},
    floor:[[.35,.94,.70],[.46,.87,.59],[.57,.95,.68],[.28,.96,.72],[.40,.82,.54]],
    actorPoses:{'1f3927c7-497f-45ae-8940-eb6bbf6785a7':{expression:'mosdo-hatul',kind:'urinal',x:.36,y:.15,width:.30}}
  }],
  ['9bd672e5-4b8c-4921-bc0b-98f04aacd975',{
    backdrop:'6591dffd-b428-4a6c-a639-4caafe761703',views:{bench:[.63,.65]},
    floor:[[.57,.89,.65],[.3,.88,.6],[.78,.88,.6],[.42,.94,.7],[.83,.94,.7]],
    actorPoses:{'aa0e83d9-5329-4b05-8b40-1418289641d0':{expression:'allo-muszak-torolkozo',kind:'towel',x:.41,y:.23,width:.22,frameFit:true},'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'ulo-oltozo',kind:'bench',x:.53,y:.46,width:.23}}
  }],
  ['3d5d18d7-a722-41fd-99df-9550ad047c09',{
    backdrop:'9da1eba5-56f0-499b-95c8-aa10b6d4f6e5',fingerprint:'f878f594f268e9d65b8fc562acdbdd53dd3e7780c5f905b7d2d69ec7d0cc2c57',views:{bed:[.3,.67]},
    floor:[[.55,.91,.7],[.25,.88,.6],[.76,.87,.6],[.41,.95,.7],[.83,.95,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'ulo-pihenes',kind:'bedseat',x:.233,y:.355,width:.210,frameFit:true,alternate:{expression:'allo-kek-torolkozo',kind:'towel',x:.537,y:.168,width:.235,frameFit:true},rest:{expression:'fekvo-ebren',kind:'bedrest',x:.16,y:.43,width:.27,frameFit:true},sleep:{expression:'fekvo-alvas',kind:'bedrest',x:.16,y:.43,width:.27,frameFit:true}}}
  }],
  ['bea81b7f-9573-4959-970f-31a45cbf5654',{
    backdrop:'23d2ed48-6dd1-4bbe-ab98-ea4d68c48c1c',views:{bath:[.76,.62]},
    floor:[[.55,.94,.7],[.3,.88,.6],[.75,.89,.62],[.42,.95,.7],[.83,.95,.7]],
    actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'allo-furdoszoba',kind:'towel',x:.55,y:.18,width:.28}}
  }],
  ['c2e97762-5d76-4bac-b944-dd4fef410176',{
    backdrop:'b3b92bf6-93ef-481c-8cf7-c4e97db055e5',views:{shower:[.75,.62]},
    floor:[[.58,.92,.7],[.31,.88,.6],[.78,.88,.6],[.42,.95,.7],[.83,.95,.7]],
    actorPoses:{'aa0e83d9-5329-4b05-8b40-1418289641d0':{expression:'allo-muszak-torolkozo',kind:'towel',x:.44,y:.19,width:.22,frameFit:true},'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'allo-zuhany',kind:'towel',x:.62,y:.17,width:.28}}
  }],
  ['3d66998d-8e9b-49bf-8480-af81ef879af5',{
    backdrop:'d5d8e4eb-95fa-43ec-a3fc-c0be309de545',
    views:{door:[.66,.59],table:[.31,.64],sofa:[.87,.68]},
    pose:{character_id:'a3959a61-2ec4-4ba9-853d-edb2d292496e',kind:'ulo',x:.678,y:.438,width:.245},
    floor:[[.67,.85,.63],[.11,.87,.65],[.77,.74,.46],[.82,.93,.74],[.52,.96,.78]]
  }],
  ['78ebeb99-d1ca-43a0-972f-722a46d926de',{
    backdrop:'913059be-c0aa-4b4d-b2a1-b1a7d2e8812f',
    views:{door:[.78,.62],window:[.47,.53],bed:[.37,.70]},
    pose:{character_id:'a3959a61-2ec4-4ba9-853d-edb2d292496e',kind:'fekvo',x:.067,y:.551,width:.428},
    // Scale against the doorway in the source photo. The clear floor in front of
    // the bed is nearer the camera than the threshold, so the standing scale grows.
    photoScale:true,
    floor:[[.63,.87,.53],[.79,.81,.49],[.91,.94,.57],[.54,.96,.58],[.90,.82,.50]]
  }],
  ['beada51d-8903-4bb6-b5d6-4eae820daf31',{
    backdrop:'5ff84238-cdb6-458f-aa7b-c2ae2b456bbd',
    views:{door:[.65,.49],window:[.15,.53],sofa:[.44,.63]},
    floor:[[.60,.85,.66],[.19,.84,.61],[.75,.80,.57],[.41,.91,.73],[.83,.93,.75]],
    actorPoses:{'9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23':{expression:'ulo-kanape',kind:'sofa',x:.36,y:.35,width:.14}}
  }],
  ['652ceadf-c96d-407d-b5b7-13c5c8daf5e3',{
    backdrop:'20d72476-40db-42f0-9239-7387ba3c3903',
    views:{door:[.79,.54],window:[.63,.52],sofa:[.37,.62]},
    floor:[[.64,.86,.67],[.23,.85,.61],[.77,.78,.55],[.42,.92,.76],[.87,.93,.75]]
  }]
]);

export function calibratedRoom(place){
  if(!place?.image_id)return null;
  const id=place?.node?.location_id,stage=gardonyStages.get(id)?.backdrop===place.image_id?{...gardonyStages.get(id),gardony:id}:roomStages.get(id)??dormStage(place),marko=markoRooms.get(id);
  const existing=id==='3d5d18d7-a722-41fd-99df-9550ad047c09'&&place.image_id==='4a00802f-1f85-4ef9-871d-8a3c19cd91a3'?{...stage,backdrop:place.image_id,fingerprint:null,actorPoses:{'c12f1678-d524-42b0-b165-f8634ae1d618':{expression:'ulo-pihenes',kind:'bedseat',x:.37,y:.41,width:.22,alternate:{expression:'allo-kek-torolkozo',kind:'towel',x:.52,y:.20,width:.25},rest:{expression:'fekvo-ebren',kind:'bedrest',x:.08,y:.49,width:.50},sleep:{expression:'fekvo-alvas',kind:'bedrest',x:.08,y:.49,width:.50}}}}:stage;
  const dezso=dezsoRooms.get(id),base=marko?{...existing,...marko,marko}:existing;
  const room=dezso?{...base,...dezso,floor:base?.floor||dezso.floor,views:{...base?.views,...dezso.views},actorPoses:{...base?.actorPoses,...dezso.actorPoses}}:base;
  if(place?.image_busy)return null;
  const custom=place?.room_calibration;
  const activity=place.activity_poses;
  const meta=place.room_scene;
  const featured=meta?.location_id===id&&meta?.image_id===place.image_id&&meta.image_sha256===place.image_sha256&&meta.floor?meta:null;
  const movement=place.people?.find(p=>p.routine_pose?.movement&&p.id===p.routine_pose.character_id&&
    p.routine_pose.location_id===id&&p.routine_pose.image_id===place.image_id&&p.routine_pose.image_sha256===place.image_sha256)?.routine_pose;
  // The third floor coordinate belongs to the same photograph as the feet.
  // Older built-in rooms predate the flag. Honour an explicit editor override.
  const withActivity=stage=>({views:{},photoScale:true,...stage,...(movement?{movement,photoScale:true}:{}),...(featured?{featured,photoScale:true}:{}),location_id:id,camera:place.camera||'wide',fingerprint:place.image_sha256||stage.fingerprint,
    ...(activity?.image_sha256&&activity.image_sha256===place.image_sha256&&activity.image_id===place.image_id?
      {activityPoses:{...stage.activityPoses,...activity.actors}}:{})});
  if(custom&&custom.image_id===place.image_id&&custom.image_sha256&&custom.image_sha256===place.image_sha256&&custom.calibration){
    const original=room?.backdrop===place.image_id&&(room.fingerprint||backgroundFingerprints.get(place.image_id))===place.image_sha256?room:null;
    const saved=custom.calibration;
    const actorPoses=Object.fromEntries(Object.entries(saved.actorPoses||{}).map(([id,pose])=>{
      const base=original?.actorPoses?.[id];
      return [id,base?.expression===pose.expression?{...base,...pose}:pose];
    }));
    return withActivity({...original,standingRange:undefined,...saved,actorPoses,backdrop:place.image_id});
  }
  if(movement&&!featured&&(!room||room.backdrop!==place.image_id||(room.fingerprint||backgroundFingerprints.get(place.image_id))!==place.image_sha256)){
    const left=movement.x+movement.width/2<.5;
    return withActivity({backdrop:place.image_id,photoScale:true,floor:[[left?.78:.23,.885,.65],[.5,.84,.59],[left?.25:.76,.91,.72]]});
  }
  const sleeper=place.people?.some(p=>p.sleep_pose&&p.sleep_pose.location_id===id&&p.sleep_pose.image_id===place.image_id&&p.sleep_pose.image_sha256===place.image_sha256);
  if(sleeper&&!featured&&(!room||room.backdrop!==place.image_id||(room.fingerprint||backgroundFingerprints.get(place.image_id))!==place.image_sha256))
    return withActivity({backdrop:place.image_id,photoScale:true,floor:[[.62,.88,.67],[.8,.87,.61],[.45,.89,.66]]});
  if(featured&&(!room||room.backdrop!==place.image_id||(room.fingerprint||backgroundFingerprints.get(place.image_id))!==place.image_sha256))
    return withActivity({backdrop:place.image_id,floor:[featured.floor,[featured.floor[0]>.5?.26:.74,.92,.72]]});
  if(room?.gardony&&!place.image_sha256)return null;
  if(place.image_sha256&&(room?.fingerprint||backgroundFingerprints.get(place.image_id))!==place.image_sha256)return null;
  return room&&room.backdrop===place.image_id?withActivity(room):null;
}

const poseSupport=expression=>({ 'ulo-hokedli':'stool','ulo-pad':'bench','ulo-kanape':'sofa','ulo-kavezo':'chair' })[expression];
const parkProps=new Map([['seta-park-vazlat','vazlatokat keszit'],['seta-park-szotar','szotarfuzettel']]);
export const parkPropPose=expression=>parkProps.has(expression);
const activityCuts=new Set(['ulo-hokedli','ulo-kavezo','seta-park',...parkProps.keys(),'seta-bekotout','piheno-erdoszel']);
function compatibleCut(person,sprite,mark,room,cue,outfit){
  if(!spriteAvailable(person,sprite)||sprite.torso_only&&mark?.kind!=='torso_cover'||sprite.face_only||sprite.scope==='face')return false;
  for(const item of [sprite,mark]){
    if(!item)continue;
    if(item.contact===false||item.character_id&&item.character_id!==person.id||
        item.location_id&&item.location_id!==room?.location_id||item.image_id&&item.image_id!==room?.backdrop||
        item.image_sha256&&item.image_sha256!==room?.fingerprint||item.camera&&item.camera!==room?.camera||
        item.pose_outfit&&outfit&&item.pose_outfit!==outfit||item.use_allowed===false)return false;
    if(cue?.support&&item.support&&cue.support!==item.support)return false;
    const support=poseSupport(item.expression);
    if(support&&cue?.support&&cue.support!==support&&!(support==='chair'&&cue.support==='table'))return false;
  }
  return true;
}

// Activity artwork belongs to one photographed place and follows the visible routine.
function scheduledSprite(person,talk,room,upper,outfit,cue){
  const variants=room?.activityPoses?.[person.id];
  if(!variants?.length||person.pose?.character_id===person.id&&person.pose.expression&&!cue?.live)return null;
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const live=talk?.status==='open'&&talk.channel==='in_person'&&(talk.mode==='group'?talk.participants?.some(p=>p.id===person.id):talk.character?.id===person.id);
  const clothing=live&&talk.clothing?.people?.find(p=>p.id===person.id);
  // A new physical action or a clothing change in dialogue takes precedence over the timetable.
  if(live&&!cue?.live&&talk.lines?.some(line=>!line.pending&&line.speaker==='character'&&(line.speaker_id?line.speaker_id===person.id:talk.mode!=='group')&&(!talk.moved_at||line.created_at>talk.moved_at)&&
    physicalActions(line.text).some(m=>/\b(?:feloltoz|levesz|megcsokol|atolel|eltesz|letesz)/u.test(m))))return null;
  const activity=cue?.live?cue.action:fold(person.activity);
  const visibleWardrobe=live&&(upper!=null||clothing?.coverage?.lower_body==='bare'||clothing?.items?.some(i=>['bottom','under_bottom','full_body','top','outer'].includes(i.slot)));
  const mood=expressionKey(talk?.expressions?.[person.id]||talk?.mood);
  const score=p=>{
    if(cue?.expression&&cue.outfit===outfit&&cue.expression===p.expression)return 10000;
    if(cue?.state==='seated'&&cue.support&&cue.support===poseSupport(p.expression))return 500;
    const hits=(p.markers||[]).map(fold).filter(m=>m&&activity.includes(m));
    const prop=parkProps.get(p.expression);
    if(prop)return hits.some(m=>m.includes(prop))?600:0;
    // Older generic poses often copy the entire routine as a marker. A
    // dedicated walk or coffee break should still win over that text match.
    if(hits.length&&(p.expression==='seta-park'&&/\bsetal/.test(activity)||
      p.expression==='ulo-kavezo'&&/\bleul\w* egy (?:kavera|italra)\b/.test(activity)))return 400;
    return Math.max(0,...hits.map(m=>m.length));
  };
  const options=variants.map(p=>({p,match:score(p),face:+!!(mood&&expressionKey(p.mood)===mood)}))
    .filter(x=>x.match).sort((a,b)=>b.match-a.match||b.face-a.face);
  for(const {p:placement} of options){
    if(placement.expression==='ulo-hokedli'&&!(cue?.state==='seated'&&cue.support==='stool'))continue;
    if(cue?.state&&poseState(placement.expression)&&poseState(placement.expression)!==cue.state)continue;
    if(clothing?.coverage?.lower_body==='bare'||clothing?.coverage?.whole_body==='bare'){
      const target=outfit??sceneSpriteOutfit(talk,person.id);
      if(target==='intimate'||target==='nude'){
        const state=target==='nude'?'erect':'flaccid';
        const fitted=person.room_poses?.find(s=>s.expression===placement.expression+'-nude-'+state);
        if(fitted&&compatibleCut(person,fitted,placement,room,cue,target))return {...fitted,placement};
      }
    }
    if((visibleWardrobe||activityCuts.has(placement.expression)&&outfit)&&placement.outfit&&placement.outfit!=='natural'&&placement.outfit!==outfit)continue;
    const sprite=person.room_poses?.find(s=>s.expression===placement.expression&&compatibleCut(person,s,placement,room,cue,outfit));
    // The existing floor-seated student is a tighter crop than the new
    // lecture chair. Match their scale only in this shared corridor view.
    if(sprite&&placement.expression==='napi-jegyzetel-az-egyetemen'&&placement.width===.28338&&
       (room.movement?.expression==='ritmus-eloadas'||room.movement?.expression==='ritmus-makett-szallitas')&&
       room.fingerprint==='58ae127beec3250e545921d2af774750f6649ddb70a9e341be69502665e20760'){
      return {...sprite,placement:{...placement,x:.235,y:.592,width:.182}};
    }
    if(sprite)return {...sprite,placement};
  }
  return null;
}

export function poseOcclusion(frame,box,polygon,flip=false){
  if(!polygon?.length)return '';
  const left=box.x-box.width/2;
  const hole=polygon.map(([x,y])=>{
    const u=(frame.dx+x*frame.iw*frame.s-left)*100/box.width;
    return (flip?100-u:u).toFixed(3)+'% '+((frame.dy+y*frame.ih*frame.s-box.y)*100/box.height).toFixed(3)+'%';
  });
  return 'polygon(evenodd,0% 0%,100% 0%,100% 100%,0% 100%,0% 0%,'+[...hole,hole[0]].join(',')+')';
}

// Read completed actions attributed to this person in the current scene. Dialogue
// (including invitations), other actors and hypothetical movement do not pose him.
export function roomPoseSprite(person,talk,room,upper,outfitAtPlace=null){
  if(person.sleep_outfit==='unclothed'&&person.posture==='sleep'){
    const placement=person.sleep_pose;
    if(stillAsleep(person,talk)){
      if(!room||!placement||!['napi-alvas-takaroval','napi-alvas-takaroval-ferden'].includes(placement.expression))return null;
      const sprite=person.room_poses?.find(s=>s.expression===placement.expression);
      return compatibleCut(person,sprite,placement,room,null,null)?{...sprite,placement}:null;
    }
    // A reply may wake him in the middle of his scheduled sleep block.
    person={...person,posture:null,sleep_pose:null,activity:''};
  }
  if(person.posture==='sleep'&&person.sleep_pose&&room){
    const placement=person.sleep_pose,cue=visiblePosture(person,talk,room);
    if(!cue?.live&&cue?.evidence!=='body'&&cue?.state==='lying'){
      const sprite=person.room_poses?.find(s=>s.expression===placement.expression);
      if(compatibleCut(person,sprite,placement,room,cue,outfitAtPlace))return {...sprite,placement};
    }
  }
  if(person.routine_outfit&&!person.posture){
    const placement=person.routine_pose,cue=visiblePosture(person,talk,room);
    const outfit=outfitAtPlace??visibleOutfit(person,room,talk);
    const active=talk?.status==='open'&&talk.channel==='in_person'&&
      (talk.mode==='group'?talk.participants?.some(p=>p.id===person.id):talk.character?.id===person.id);
    const moved=active&&(cue?.live||cue?.evidence==='body'||talk.lines?.some(line=>!line.pending&&line.speaker==='character'&&
      (line.speaker_id?line.speaker_id===person.id:talk.mode!=='group')&&(!talk.moved_at||line.created_at>talk.moved_at)&&
      physicalActions(line.text).some(m=>/\b(?:feloltoz|levesz|megcsokol|atolel|eltesz|letesz|letett|lerak|felall|atsetal)/u.test(m)||
        placement?.movement&&/\b(?:megall|megtorpan|abbahagy|megindul|elindul|leul|felkel|letes|elrak|zsebre|atad|lepakol|becsuk|osszecsuk|lelassit|setara valt)/u.test(m))));
    if(!moved&&room&&placement?.routine&&outfit===person.routine_outfit&&
        (placement.movement||room.featured?.owner===person.id)){
      const sprite=person.room_poses?.find(s=>s.expression===placement.expression);
      if(compatibleCut(person,sprite,placement,room,null,outfit))return {...sprite,placement};
    }
    // An explicitly standing pause must not fall through to the room's default work pose.
    if(!moved&&outfit===person.routine_outfit&&
        (person.routine_prop||!placement||room?.featured?.owner===person.id)){
      if(outfit==='shirtless'&&!person.routine_prop&&room?.featured?.owner!==person.id){
        const activity=scheduledSprite(person,talk,room,upper,outfit,cue);
        if(activity?.placement?.outfit===outfit)return activity;
      }
      return null;
    }
  }
  // Authored routines already resolve the latest action, including cues
  // such as a telephone call that displace an earlier sleeping posture.
  const marko=markoRoomPose(person,talk,room,upper,outfitAtPlace??sceneSpriteOutfit(talk,person.id));
  if(marko.handled)return marko.sprite?.missing?null:marko.sprite;
  const cue=visiblePosture(person,talk,room);
  const sprite=roomPoseCandidate(person,talk,room,upper,outfitAtPlace,cue);
  if(!compatibleCut(person,sprite,sprite?.placement||room?.pose,room,cue,outfitAtPlace))return null;
  const mark=sprite.placement||room?.pose;
  if(!cue||!mark||mark.scene)return sprite;
  // Standing still and walking are both upright, including on the older
  // fixed park marks. An actual stop must retire the stride cutout.
  if((cue.live||cue.evidence==='body')&&/^(?:seta-|napi-setal-)/.test(sprite.expression)&&
    /\b(?:megall\w*|megtorpan\w*|allok|all)\b/.test(cue.action))return null;
  const support=supportAt[mark.kind];
  if(cue.support&&support&&!support.includes(cue.support))return null;
  const state=poseState(sprite.expression)||poseState(mark.expression)||mark.state||
    (seatedKinds.has(mark.kind)?'seated':lyingKinds.has(mark.kind)?'lying':null);
  return state&&cue.state!==state?null:sprite;
}
function roomPoseCandidate(person,talk,room,upper,outfitAtPlace,cue){
  const routine=scheduledSprite(person,talk,room,upper,outfitAtPlace,cue);if(routine)return routine;
  let placement=room?.actorPoses?.[person?.id];
  if(placement?.kind==='torso_cover'&&(outfitAtPlace==='shirtless'||outfitAtPlace==='dressed'&&!person.sprites?.length)){
    const portrait=person.sprites_shirtless?.find(s=>s.expression===placement.expression&&s.torso_only);
    if(portrait)return {...portrait,placement};
  }
  if(placement&&person.room_poses?.length){
    const live=talk?.status==='open'&&talk.channel==='in_person';
    const participant=live&&(talk.mode==='group'?(talk.participants||[]).some(p=>p.id===person.id):talk.character?.id===person.id);
    const clothing=participant?talk.clothing?.people?.find(p=>p.id===person.id):null,items=clothing?.items||[];
    const lowerBare=clothing?.coverage?.lower_body==='bare'||clothing?.coverage?.whole_body==='bare';
    const targetOutfit=outfitAtPlace??(participant&&upper==='bare'?sceneSpriteOutfit(talk,person.id):null);
    const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    let activity=fold(person.activity);
    // Asleep by his own routine even when its text is private (server posture hint, 2026-11-30).
    if(person.posture==='sleep'&&!/alszik|alvas|alszom|elalsz/.test(activity))activity+=' alszik';
    if(participant)for(const line of talk.lines||[]){
      if(line.speaker!=='character'||(talk.moved_at&&line.created_at<=talk.moved_at)||(line.speaker_id?line.speaker_id!==person.id:talk.mode==='group'))continue;
      if(line.pending)continue;
      for(const action of physicalActions(line.text)){
        if(/\b(felall|felkel|felul|elindul|feloltoz|felvesz|leul|lehuppan|lefeksz|lefekud|elnyul|pihen|vizel|pisil|piszoar|torolkoz|zuhany|kave|kavez|isz|olvas|adminisztral|dokumental)/.test(action))activity=action;
      }
    }
    if(cue?.live&&(cue.support||placement.kind==='park_walk'))activity=cue.action;
    const standing=placement.alternate&&/\b(?:felall|felkel)/.test(activity);
    if(standing)placement=placement.alternate;
    else if(/\b(?:felall|felkel|feloltoz|felvesz|kimegy|elindul)/.test(activity)||
      /\b(?:felul|atul|atfeksz)/.test(activity)&&!cue?.support)return null;
    if(placement.sleep&&/alszik|alvas|alszom|elalsz/.test(activity))placement=placement.sleep;
    else if(placement.rest&&/lefeksz|lefekud|elnyul|agyban.*pihen|agy(?:on|a|ra).*feksz|feksz.*agy/.test(activity))placement=placement.rest;
    else if(placement.alternate&&/torolkoz|zuhanyzas utan|furdes utan/.test(activity))placement=placement.alternate;
    if(furnitureConflict(placement))return null;
    // A placement marked nude uses its fitted relaxed variant on the same mark when one exists.
    const sprite=(placement.nude&&person.room_poses.find(s=>s.expression===placement.expression+'-nude-flaccid'))||person.room_poses.find(s=>s.expression===placement.expression);
    const worn=items.filter(i=>i.state==='worn'),outer=worn.some(i=>['top','outer','full_body','bottom'].includes(i.slot));
    const matches={bed:/alszik|alvas|alszom|lefeksz|lefekud|elnyul|feksz|pihen/,
      bedrest:/alszik|alvas|alszom|lefeksz|lefekud|elnyul|agyban.*pihen|agy(?:on|a|ra).*feksz|feksz.*agy/,
      shower:/zuhany|mosaksz/,
      towel:/torolkoz|zuhanybol.*(?:kilep|kiszall|kilepett|kiszallt)|zuhanyzas utan|furdes utan/,
      urinal:/piszoar|vizel|pisil|vizeleturites/,
      bench:/padra.*(?:leul|lehuppan)|(?:leul|lehuppan|ul|pihen).*pad(?:on|ra)/,
      bedseat:/agy(?:a|on|ra|szelen|\s+szel(?:en|ere)).*(?:leul|ul|pihen)|(?:leul|ul|pihen).*agy(?:on|ra|a|szelen|\s+szel(?:en|ere))/,
      sofa:/kanape(?:n|ra|jan|jara).*(?:ul|leul|pihen)|(?:leul|lehuppan|ul|pihen).*kanape/,
      coffee:/kave|kavez|kavet iszik/,
      paperwork:/adminisztr|dokumental|karton|korlap|iratot olvas|iratokat olvas|papirmunka|osztalyos munka/,
      living:/nappali.*ul|kanape|pihen|tevez|kikapcsol/,
      balcony:/erkely|korlat|levegozik|kinez/,
      factory:/targonca|muszak|gyar|munkat vegez/,
      meeting:/referalo|megbeszeles|szakmai allaspont/,
      hospital:/muszak|osztaly|folyoso|apol|beteg|dokumental/,
      pub:/kocsma|asztalnal.*(?:ul|iszik)|(?:ul|iszik).*asztal|soroz/,
      garden:/kert|szabad ora/,
      duty:/ugyelet|eset|teendo|dokumental|muszak/,
      home_smoke:/dohany|cigaretta|cigi|ragyujt/,
      shopping:/vasarol|vasarlas|bevasar/,
      gym:/edz|sulyzo|sorozat|nyujt/,
      cafe_social:/kave|sor|beszelget|kollega|ital/,
      sauna_towel:/szauna|szaunaz/,
      tinkering:/barkacsol|szerel|javitas/,
      park_walk:/setal|seta|park|kiszel/,
      seated_rest:/uldogel|szeken.*pihen|szeken.*ul|szekre.*leul/,
      table_seat:/asztal(?:nal|hoz).*(?:ul|leul|lehuppan)|(?:ul|leul|lehuppan).*asztal(?:nal|hoz)/,
      sunbed:/napagy.*(?:elnyul|pihen|feksz|alsz)|(?:elnyul|pihen|feksz|alsz).*napagy/,
      sauna_bench:/szauna|padon|padra/,
      rest_stop:/pihen|talalkozohely|erre jart|eppen itt/};
    const assigned=person.pose?.character_id===person.id?person.pose.expression:null;
    const assignedPair=placement.pairPlacements?.[assigned];
    const arrival=cue?.evidence==='entry'&&cue.expression===placement.expression&&cue.outfit===outfitAtPlace;
    const atSupport=cue?.support&&supportAt[placement.kind]?.includes(cue.support)&&
      (cue.state==='seated'&&seatedKinds.has(placement.kind)||cue.state==='lying'&&lyingKinds.has(placement.kind));
    if(placement.kind!=='standing_pair'&&!standing&&!atSupport&&!arrival&&assigned!==placement.expression&&!assignedPair&&!matches[placement.kind]?.test(activity))return null;
    if(participant&&lowerBare&&['intimate','nude'].includes(targetOutfit)){
      const state=targetOutfit==='nude'?'erect':'flaccid';
      const expression=assignedPair?assigned:placement.expression;
      const fitted=person.room_poses.find(s=>s.expression===expression+'-nude-'+state);
      if(fitted)return {...fitted,placement:assignedPair?{...placement,...assignedPair,expression}:placement};
    }
    if(!sprite||placement.kind==='standing_pair')return null;
    if(targetOutfit&&targetOutfit!=='dressed'&&(placement.standingOutfits||placement.outfitPoses)){
      if(targetOutfit==='nude'&&person.sprites_nude?.length)return null;
      const outfit=targetOutfit==='nude'?'intimate':targetOutfit;
      const row={shirtless:person.sprites_shirtless,underwear:person.sprites_underwear,intimate:person.sprites_intimate,swimwear:person.sprites_swimwear}[outfit];
      const variant=placement.standingOutfits?row?.find(s=>s.expression==='alap'):person.room_poses.find(s=>s.expression===placement.outfitPoses[outfit]);
      if(!variant||!sprite.width||!sprite.height||!variant.width||!variant.height)return null;
      // Preserve the original actor's head height and horizontal centre in the photograph.
      const visible=variant.torso_only?STANDING_TORSO_FRACTION:outfit==='intimate'?(placement.standingOutfits ? STANDING_TORSO_FRACTION : .48):(variant.pose_scale||1);
      const width=placement.width*(sprite.height/sprite.width)*(variant.width/variant.height)*visible;
      const groundOffset=outfit==='swimwear'?placement.width*(sprite.height/sprite.width)*(1-visible):0;
      return {...variant,outfit,placement:{...placement,width,x:placement.x+(placement.width-width)/2,groundOffset}};
    }
    if(['towel','sauna_towel'].includes(placement.kind)&&(outer||lowerBare||upper==='covered'))return null;
    if(placement.kind==='bed'&&(outer||lowerBare))return null;
    if(placement.kind==='bedrest'&&(lowerBare||worn.some(i=>['top','outer','full_body'].includes(i.slot))))return null;
    if(['bench','bedseat','sofa','coffee','paperwork','living','balcony','factory','meeting','hospital','pub','garden','duty','home_smoke','shopping','gym','cafe_social','tinkering','park_walk','rest_stop','seated_rest','table_seat'].includes(placement.kind)&&(upper==='bare'||lowerBare||items.some(i=>['bottom','full_body'].includes(i.slot)&&i.state==='removed')))return null;
    return {...sprite,placement};
  }
  if(!room?.pose||room.pose.character_id!==person.id||!person.room_poses?.length||talk?.status!=='open'||talk.channel!=='in_person')return null;
  let posture=null,boxerShown=false;
  for(const line of talk.lines||[]){
    if(line.speaker!=='character'||(talk.moved_at&&line.created_at<=talk.moved_at)||
      (line.speaker_id?line.speaker_id!==person.id:talk.mode==='group'||talk.character?.id!==person.id))continue;
    for(const [_,action] of String(line.text).matchAll(/\*([^*]+)\*/gu)){
      const text=action.trim().toLocaleLowerCase('hu').replace(/^márkó\s+/u,'');
      if(/\?|\b(?:mintha|talán|tegnap|holnap|lehetne)\b/u.test(text))continue;
      if(/^(?:feláll(?:ok|tam|t)?|felkel(?:ek|tem|t)?|felül(?:ök|tem|t)?|elindul(?:ok|tam|t)?)\b/u.test(text)){posture=null;boxerShown=false;}
      const seated=/^(?:leül(?:ök|tem|t)?|lehuppan(?:ok|tam|t)?)\s+(?:a\s+)?kanapé(?:ra|jára)\b/u.test(text);
      const reclined=/^(?:lefekszem|lefeküdtem|lefekszik|lefeküdt|elnyúl(?:ok|tam|t)?)\s+az\s+ágy(?:ra|on|ába|ban)\b|^az\s+ágyra\s+feksz(?:em|ik)\b/u.test(text);
      if(seated||reclined){posture=seated?'ulo':'fekvo';boxerShown=/boxer(?:alsó)?ban/u.test(text);}
    }
  }
  if(posture!==room.pose.kind)return null;
  const clothing=talk.clothing?.people?.find(p=>p.id===person.id),items=clothing?.items||[];
  const outer=items.some(i=>['bottom','full_body'].includes(i.slot)&&i.state!=='removed');
  const underwear=items.find(i=>i.slot==='under_bottom'&&i.state==='worn');
  const boxer=!outer&&upper==='bare'&&((underwear&&/boxer/iu.test(underwear.name)&&items.some(i=>i.slot==='bottom'&&i.state==='removed'))||boxerShown)&&clothing?.coverage?.lower_body!=='bare';
  if(!outer&&!boxer&&(clothing?.coverage?.lower_body==='bare'||items.some(i=>i.slot==='bottom'&&i.state==='removed')))return null;
  const expression=posture+'-'+(boxer?'boxer':upper==='bare'?'felmeztelen':'ruhas');
  return person.room_poses.find(s=>s.expression===expression)||null;
}

const sexualHeatCue=/\b(?:szop|oral|anal|behatol|penetr|dug|merev|erekcio|blowjob|suck|fuck)\w*\b|\b(?:fark\w*\s+[^.!?*]{0,40}\s+szaj\w*|szaj\w*\s+[^.!?*]{0,40}\s+fark\w*)/;

// Nudity starts with the relaxed/flaccid figure set. Move to the erect set only
// once the current encounter has actually reached sex, or the live words/actions
// make oral, anal/penetrative sex or an erection explicit. This text fallback is
// intentional: it keeps the picture in step when a model's broad beat lags one turn.
export function sceneNudeState(talk,id=null){
  if(talk?.status!=='open'||talk.channel!=='in_person')return 'flaccid';
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const lines=(talk.lines||[]).filter(line=>!talk.moved_at||line.created_at>talk.moved_at);
  if(id&&talk.mode==='group'){
    let state='flaccid';
    for(const line of lines){
      if(line.sex_active===false||line.beat==='after'){state='flaccid';continue;}
      const own=line.speaker==='character'&&(line.speaker_id?line.speaker_id===id:talk.mode!=='group'&&talk.character?.id===id);
      if(!own)continue;
      const text=fold(line.text);
      if(/\b(?:nem|nincs|nem\s+lett|majd|ha|talan|mintha|tegnap|holnap)\b/.test(text))continue;
      if(/\b(?:lohad|lelohad|petyhud|ernyed|ellazul)\w*/.test(text)){state='flaccid';continue;}
      if(/\b(?:(?:meg)?mereved\w*|megmered\w*|erekcio\w*|felall\w*\s+(?:a\s+)?(?:fark\w*|fasz\w*|penisz\w*)|(?:fark\w*|fasz\w*|penisz\w*)\s+(?:mar\s+)?(?:merev\w*|felall\w*))\b/.test(text))state='erect';
    }
    return state;
  }
  const latestBeat=lines.findLast(line=>line.beat)?.beat;
  const active=sexSceneState(lines,talk.scene_label);
  if(active===true)return 'erect';
  if(['after','talk'].includes(latestBeat))return 'flaccid';
  const ended=lines.findLastIndex(line=>line.sex_active===false||line.beat==='after');
  return lines.slice(ended+1).some(line=>sexualHeatCue.test(fold(line.text)))?'erect':'flaccid';
}

export function sceneSpriteOutfit(talk,id,{beach=false,shirtlessVenue=false,beachOutfit=null,scheduledOutfit=null}={}){
  const usual=beachOutfit||scheduledOutfit||(beach?'swimwear':shirtlessVenue?'shirtless':'dressed');
  if(talk?.status!=='open'||talk.channel!=='in_person')return usual;
  const upper=upperForSprite(talk,id);
  if(upper!=='bare')return upper===null?usual:'dressed';
  const person=talk.clothing?.people?.find(p=>p.id===id),coverage=person?.coverage,items=person?.items||[];
  if(coverage?.whole_body==='bare'||coverage?.lower_body==='bare'){
    return sceneNudeState(talk,id)==='erect'?'nude':'intimate';
  }
  const worn=items.filter(i=>i.state==='worn'),swim=i=>/úszó|uszo|fürdőnadrág|furdonadrag|swim/iu.test(i.name||'')||beachOutfit&&/fecske/iu.test(i.name||'');
  if(worn.some(i=>['bottom','under_bottom'].includes(i.slot)&&swim(i)))return 'swimwear';
  const outer=worn.some(i=>['bottom','full_body'].includes(i.slot));
  if(!outer&&worn.some(i=>i.slot==='under_bottom'))return 'underwear';
  if(beach&&!items.some(i=>['bottom','full_body','under_bottom'].includes(i.slot)))return 'swimwear';
  return 'shirtless';
}

export function visibleOutfit(person,room,talk){
  if(stillAsleep(person,talk))return 'sleep';
  if(person.natural_form)return 'shirtless';
  const ambient=room?.meeting_outfit;
  const pose=person.scheduled_sprite;
  const scheduledOutfit=pose?.character_id===person.id&&pose?.location_id===room?.location_id&&
    ['dressed','shirtless','swimwear'].includes(pose?.outfit)?pose.outfit:null;
  return sceneSpriteOutfit(talk,person.id,{beachOutfit:person.beach_outfit,beach:room?.location_id==='8cb55449-9c4d-4062-bbdf-b96c2ef74878',
    scheduledOutfit,
    shirtlessVenue:person.routine_outfit==='shirtless'||ambient==='shirtless'||ambient==='if_shirtless_only'&&(!person.sprites?.length||person.venue_outfit==='shirtless')});
}

export function recliningConversationSprite(person,talk){
  if(talk?.status!=='open'||talk.channel!=='in_person')return null;
  const group=talk.mode==='group';
  if(group?!talk.participants?.some(p=>p.id===person?.id):talk.character?.id!==person?.id)return null;
  if(!group&&!talk.guests?.length&&person){
    const label=String(talk.scene_label||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const reply=(talk.lines||[]).findLast(line=>line.speaker==='character'&&(!talk.moved_at||line.created_at>talk.moved_at));
    const oral=/\b(?:oral(?:is(?:an)?|ly)?|szopas\w*|szopogatas\w*|leszopas\w*|blowjob\w*|fellacio\w*)\b/.test(label);
    const inactive=/\?|\b(?:nem|nincs|utan\w*|elott\w*|vege|stop|szunet|after\w*|before|tervez\w*|beszel\w*|befejez\w*|keres\w*|ajanl\w*)\b/.test(label);
    const action=String(reply?.text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const acting=reply?.beat==='sex'&&!/\?|\b(?:nem|majd|ha|tegnap|holnap|abbahagy\w*)\b/.test(action)&&/\b(?:leszoplak|szoplak|szopom|szopod|leszopsz|oralisan kenyeztet(?:lek|sz))\b/.test(action);
    if(reply&&reply.sex_active!==false&&reply.beat!=='after'&&(oral||acting)&&!inactive){
      if(person.oral_sprites?.length){
        // Stable within a conversation, including after reload or undo.
        let hash=0;
        for(const c of String(talk.id||''))hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
        return person.oral_sprites[hash%person.oral_sprites.length];
      }
      const pair=person.room_poses?.find(s=>s.expression==='palor-paros-oralis');
      if(pair)return pair;
    }
  }
  const sprite=person?.room_poses?.find(s=>s.expression==='fekvo-egyuttlet');
  if(!sprite)return null;
  const lines=(talk.lines||[]).filter(line=>!group||line.speaker_id===person.id||line.sex_active===false||line.beat==='after');
  return sexSceneState(lines,group?null:talk.scene_label,talk.moved_at)===true?sprite:null;
}

// Owner 2026-12-01: in a sex scene the man is front and centre AND lies on his own bed in the
// room photo. A bed spot fitted to his in-room lying figure carries the act pose when the room
// marks it (act:{scale}): the act figure keeps the spot's centre and mattress line. After the act,
// while the scene is still open, he stays naked on that spot until he gets up or dresses.
const BED_SPOT_KINDS=['bed','bedrest'];
function bedSpot(room,id){
  const actor=room?.actorPoses?.[id];
  return [actor,actor?.rest,actor?.sleep].find(p=>p&&BED_SPOT_KINDS.includes(p.kind))||null;
}
export function bedActPlacement(spot,spotSprite,act){
  if(!spot?.act||!spotSprite?.width||!spotSprite?.height||!act?.width||!act?.height)return null;
  const width=spot.width*(spot.act.scale||1);
  // groundOffset is in image widths (projectRoomPose): the act figure ends on the spot's mattress line.
  return {expression:act.expression,kind:'bed_act',scene:true,frameFit:true,flip:spot.act.flip??!!spot.flip,
    x:spot.x+(spot.width-width)/2,y:spot.y,width,groundOffset:spot.width*spotSprite.height/spotSprite.width-width*act.height/act.width};
}
// Owner 2026-12-01: during sex on the bed Palor has a figure of his own. He lies in front of his
// partner on the same mattress, both heads towards the pillows, a little nearer the camera
// (checked on Pákozdi's bed: facing each other put Palor's face under the reply bubbles).
export function palorBedPlacement(act,actSprite,palorSprite){
  if(act?.kind!=='bed_act'||!actSprite?.width||!actSprite?.height||!palorSprite?.width||!palorSprite?.height)return null;
  const width=act.width*1.06,drop=.07,side=act.flip?-1:1;
  return {kind:'bed_palor',scene:true,frameFit:true,flip:!!act.flip,x:act.x+side*act.width*.125,y:act.y+drop,width,
    groundOffset:(act.groundOffset||0)+act.width*actSprite.height/actSprite.width-width*palorSprite.height/palorSprite.width};
}
// Which act picture fits now: the tracked act first ("Pákozdi → Palor: behatol"), else the newest lines.
const PLATE_ACTS={behatol:'anal',szop:'oralis'};
export function bedPlateKey(talk,person){
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim(),me=fold(person?.name);
  for(const line of talk?.body?.acts||[]){const m=String(line).match(/^(.+?) → (.+?): (\S+)/u),kind=m&&PLATE_ACTS[m[3]];if(!kind)continue;
    if(fold(m[1])===me&&fold(m[2])==='palor')return kind+'-palor-kap';if(fold(m[1])==='palor'&&fold(m[2])===me)return kind+'-palor-ad';}
  const lines=(talk?.lines||[]).filter(l=>!talk.moved_at||l.created_at>talk.moved_at).slice(-2);
  const his=fold(lines.findLast(l=>l.speaker==='character')?.text),palor=fold(lines.findLast(l=>l.speaker==='palor')?.text);
  const inside=/beled|benned (?:vagyok|mozgok)|duglak|baszlak|kefellek/,received=/bennem vagy|bennem mozogsz|belem|melyen bennem/;
  if(/leszoplak|szoplak|szopom a farkad/.test(his))return 'oralis-palor-kap';if(/szopom|leszopom/.test(palor))return 'oralis-palor-ad';
  if(inside.test(his)||received.test(palor))return 'anal-palor-kap';if(inside.test(palor)||received.test(his))return 'anal-palor-ad';
  return null;
}
export function bedScenePose(person,talk,room){
  if(!person||talk?.status!=='open'||talk.channel!=='in_person'||talk.mode==='group'||talk.character?.id!==person.id)return null;
  const spot=bedSpot(room,person.id),spotSprite=spot&&person.room_poses?.find(s=>s.expression===spot.expression);
  if(!spotSprite)return null;
  const act=recliningConversationSprite(person,talk);
  // An act picture made in this room wins over any cut-out: the whole frame is the act (heads on the right-hand pillows).
  if(act&&spot.plates){const plate=spot.plates[bedPlateKey(talk,person)],sprite=plate&&person.room_poses?.find(s=>s.expression===plate.expression);
    if(sprite)return {...sprite,placement:{expression:plate.expression,kind:'bed_plate',scene:true,frameFit:true,headRight:true,x:0,y:0,width:1,focus:plate.focus}};}
  // The oral pair is a close shot cut at the thighs: it stays a close-up instead of lying on the bed.
  if(act){const placement=act.expression==='fekvo-egyuttlet'?bedActPlacement(spot,spotSprite,act):null;return placement?{...act,placement}:null;}
  if(talk.mode!=='intimate')return null;
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const lines=(talk.lines||[]).filter(l=>!talk.moved_at||l.created_at>talk.moved_at);
  const last=lines.findLastIndex(l=>l.sex_active===true||l.beat==='sex');
  if(last<0)return null;
  if(lines.slice(last+1).some(l=>l.speaker==='character'&&/\*[^*]*\b(?:felall|felkel|felul|feloltoz|felvesz|elindul|kimegy|kiszall)/.test(fold(l.text))))return null;
  const rest=person.room_poses.find(s=>s.expression===spot.expression+'-nude-flaccid');
  return rest?{...rest,placement:{...spot,scene:true,frameFit:true}}:null;
}

export function sceneOutfitSprite(person,outfit,mood,talk=null){
  if(outfit==='sleep')return null;
  const pick=rows=>{
    const usable=rows?.filter(s=>spriteAvailable(person,s)&&!s.face_only&&s.scope!=='face');
    return usable?.find(s=>expressionKey(s.expression)===expressionKey(mood))||usable?.find(s=>s.expression==='alap')||usable?.[0]||null;
  };
  const row={underwear:person.sprites_underwear,swimwear:person.sprites_swimwear,intimate:person.sprites_intimate,shirtless:person.sprites_shirtless};
  if(['intimate','nude'].includes(outfit)){
    const state=outfit==='nude'?'erect':'flaccid';
    // At the beach a fitted towel or seated cutout needs a matching posture
    // and a verified background. Never choose one by filename alone.
    const poses=person.beach_outfit?[]:(person.room_poses||[]).filter(s=>
      !/^(?:gardony-|fekvo-torolkozo-|napi-pihen-a-strandon-|nadas-mosoly-|uszas-utan-)/.test(s.expression));
    const bases=[...new Set(poses.map(s=>s.expression).filter(e=>/-nude-(?:flaccid|erect)$/.test(e)).map(e=>e.replace(/-nude-(?:flaccid|erect)$/,'')))];
    const words=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]+/g)||[];
    const context=new Set(words((person.activity||'')+' '+(talk?.scene_place_name||'')));
    const score=base=>words(base).filter(w=>w.length>3&&context.has(w)).length;
    const preference=base=>base.startsWith('flort-')?0:base.startsWith('allo-')?1:base.startsWith('napi-')?2:3;
    bases.sort((a,b)=>score(b)-score(a)||preference(a)-preference(b)||a.localeCompare(b));
    const fitted=poses.find(s=>s.expression===bases[0]+'-nude-'+state);
    if(fitted)return fitted;
    if(bases.length)return null;
  }
  if(outfit==='nude')return pick(person.sprites_nude)||pick(row.intimate)||null;
  if(outfit==='intimate')return pick(row.intimate)||null;
  if(outfit==='underwear'){
    const clothing=talk?.clothing?.people?.find(p=>p.id===person.id);
    if(clothing?.items?.some(i=>i.state==='worn'&&i.slot==='under_bottom'&&/boxer/iu.test(i.name||''))){
      const boxers=row.underwear?.find(s=>s.expression==='boxer');
      if(boxers)return boxers;
    }
  }
  if(person.routine_outdoor&&outfit==='dressed'&&(!mood||mood==='alap')){
    // The alternate in the outdoor outfit also has shoes. Keep the actual mood unchanged.
    const outdoor=outfitRows(person,outfit).find(s=>s.expression==='flortol'&&!s.face_only&&!s.torso_only);
    if(outdoor)return outdoor;
  }
  if(person.routine_prop&&outfit===(person.routine_outfit||'dressed')&&!person.posture){
    const live=talk?.status==='open'&&talk.channel==='in_person'&&(talk.mode==='group'?
      talk.participants?.some(p=>p.id===person.id):talk.character?.id===person.id);
    const holding=person.room_poses?.find(s=>s.expression===person.routine_prop&&spriteAvailable(person,s)&&!s.torso_only&&!s.face_only);
    if(holding&&(!live||!talk.lines?.some(l=>l.speaker==='character'&&!l.pending&&(!talk.moved_at||l.created_at>talk.moved_at)&&
      (l.speaker_id?l.speaker_id===person.id:talk.mode!=='group')&&physicalActions(l.text).length)))return holding;
  }
  const selected=pick(outfitRows(person,outfit));
  if(person.beach_outfit&&(outfit==='intimate'||outfit==='swimwear'))return selected;
  return selected||(Object.hasOwn(row,outfit)?pick(person.sprites_shirtless):null)||pick(person.sprites);
}

// The outfit selector can also pick a room pair between scheduled activities.
// Use the photographed mark for that exact actor and pose when one is available.
export function pairedRoomSprite(room,person,sprite,talk){
  const base=sprite?.expression?.match(/^(.+)-nude-(?:flaccid|erect)$/)?.[1];
  if(!base||!room||!talk)return null;
  const actor=room.actorPoses?.[person.id];
  const poses=[...(room.activityPoses?.[person.id]||[]),actor,actor?.alternate,actor?.sleep,actor?.rest];
  if(room.marko&&person.id===MARKO_ID)poses.push(...Object.values(room.marko.poses));
  let placement=poses.find(p=>p?.expression===base);
  if(!placement&&Object.values(actor?.outfitPoses||{}).includes(base))placement={...actor,...actor.pairPlacements?.[base],expression:base};
  if(!placement&&room.pose?.character_id===person.id&&['ruhas','boxer','felmeztelen'].some(s=>base===room.pose.kind+'-'+s))placement=room.pose;
  if(!placement)return null;
  const moved=(talk.lines||[]).some(l=>l.speaker==='character'&&(l.speaker_id?l.speaker_id===person.id:talk.character?.id===person.id)&&
    !l.pending&&(!talk.moved_at||l.created_at>talk.moved_at)&&physicalActions(l.text).some(a=>/^(?:felall|felkel|felul|elindul|kimegy|atul|atfeksz|leul|lefeksz|lefekud)/u.test(a)));
  return moved?null:{...sprite,placement};
}

// A seat, bed or bench belongs to the photo. The actor and the object under
// him must have the same camera transform even while he is speaking.
const poseState=expression=>/^(?:ulo|seated|sitting)(?:[-_]|$)/.test(expression)?'seated':
  /^(?:fekvo|lying)(?:[-_]|$)/.test(expression)?'lying':
  /^(?:allo|seta|standing|walking)(?:[-_]|$)/.test(expression)?'standing':null;
const supportedPose=expression=>['seated','lying'].includes(poseState(expression));
const seatedKinds=new Set(['bench','bedseat','sofa','seated_rest','ulo','table_seat','sauna_bench']);
const lyingKinds=new Set(['bed','bedrest','fekvo','sunbed']);
const supportAt={bench:['bench'],sauna_bench:['bench'],bedseat:['bed'],bed:['bed'],bedrest:['bed'],
  sofa:['sofa'],seated_rest:['chair'],table_seat:['table','chair'],sunbed:['sunbed']};
// Reject clear mismatches even in older saved calibrations. Unknown labels
// and authored paired poses are left to their own placement rules.
export function furnitureConflict({kind,expression}){
  const state=poseState(expression);
  return !!state&&(seatedKinds.has(kind)&&state!=='seated'||lyingKinds.has(kind)&&state!=='lying');
}
export function keepsRoomPose(pose){
  if(!pose||pose.outdoor||pose.placement?.scene)return false;
  return pose.placement?.routine===true||pose.placement?.kind==='model'||activityCuts.has(pose.expression)||supportedPose(pose.expression)||supportedPose(pose.placement?.expression)||
    seatedKinds.has(pose.placement?.kind)||lyingKinds.has(pose.placement?.kind);
}

// Only used when there is no compatible pose. This is a presentation choice,
// never a source of facts for the character or subsequent dialogue.
export function needsSeatedPortrait(person,talk,room){
  if(!person)return false;
  const cue=visiblePosture(person,talk,room);
  if(cue)return cue.state!=='standing';
  if(room?.gardony)return false;
  return person.pose?.character_id===person.id&&supportedPose(person.pose.expression);
}

export function projectRoomPose(frame,pose,sprite){
  const width=pose.width*frame.iw*frame.s;
  return {x:frame.dx+pose.x*frame.iw*frame.s+width/2,
    y:frame.dy+(pose.y*frame.ih+(pose.groundOffset||0)*frame.iw)*frame.s,width,height:width*sprite.height/sprite.width};
}

// Wide poses (sleeping, a man beside his car) need the photograph to zoom out
// with them on a phone. Keep the furniture alignment; letterbox when necessary.
// One box around several placed figures (image fractions), for a camera that frames them together.
export function unionPose(items,iw,ih){
  const boxes=items.filter(i=>i?.pose&&i.sprite?.width&&i.sprite?.height).map(({pose,sprite})=>{const left=pose.x*iw,width=pose.width*iw,top=pose.y*ih+(pose.groundOffset||0)*iw;return {left,right:left+width,top,bottom:top+width*sprite.height/sprite.width};});
  if(!boxes.length)return null;
  const left=Math.min(...boxes.map(b=>b.left)),right=Math.max(...boxes.map(b=>b.right)),top=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom));
  return {pose:{x:left/iw,y:top/ih,width:(right-left)/iw,scene:true,frameFit:true},sprite:{width:right-left,height:bottom-top}};
}

export function roomPoseCamera(frame,pose,sprite){
  const {W,H,iw,ih}=frame;
  const bottom=Math.max(0,Math.min(H*.4,frame.safeBottom||0));
  const top=Math.max(H*.08,Math.min(H*.3,frame.safeTop||0));
  const actorWidth=pose.width*iw,actorHeight=actorWidth*sprite.height/sprite.width;
  // The drawn top includes the ground offset (in image widths), as projectRoomPose draws it.
  const actorTop=pose.y*ih+(pose.groundOffset||0)*iw;
  // A sex-scene pose may zoom in past the cover scale (front and centre), at most 1.8×, so the photo stays sharp enough.
  // An act picture (fill) always covers the screen: it is the whole scene, never a letterboxed card.
  const fit=Math.min(frame.s*(pose.scene?1.8:1),W*.94/actorWidth,Math.min(H*.86,H*.96-bottom-top)/actorHeight);
  const s=pose.fill?Math.min(frame.s*1.8,Math.max(frame.s,fit)):fit;
  const imageWidth=iw*s,imageHeight=ih*s;
  let dx=W/2-(pose.x*iw+actorWidth/2)*s;
  dx=imageWidth>=W?Math.max(W-imageWidth,Math.min(0,dx)):(W-imageWidth)/2;
  let dy=(H-imageHeight)/2;
  dy=Math.max(top-actorTop*s,Math.min(H*.96-bottom-(actorTop+actorHeight)*s,dy));
  if(imageHeight>=H&&(!bottom||pose.fill))dy=Math.max(H-imageHeight,Math.min(0,dy));
  return {...frame,s,dx,dy,zoom:s/frame.s,offsetX:dx-frame.dx*s/frame.s,offsetY:dy-frame.dy*s/frame.s};
}

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// A closer view shares one transform between the photographed room, cutouts and doors.
export function roomCamera(frame,point,zoom=1.16){
  if(!point||!frame.W||!frame.H)return {...frame,zoom:1,offsetX:0,offsetY:0};
  const {W,H,s,iw,ih}=frame;
  const nextScale=s*zoom,imageWidth=iw*nextScale,imageHeight=ih*nextScale;
  const dx=clamp(W*.5-point[0]*imageWidth,W-imageWidth,0);
  const dy=clamp(H*.56-point[1]*imageHeight,H-imageHeight,0);
  return {...frame,s:nextScale,dx,dy,zoom,offsetX:dx-frame.dx*zoom,offsetY:dy-frame.dy*zoom};
}

// The overview includes both side paths on a phone. Branch views use the normal
// cover camera; the same transform projects the photograph and every pair of feet.
export function panoramaCamera(frame,point){
  if(point)return roomCamera(frame,point,1.28);
  // Landscape screens fill the scene like the door editor; only portrait letterboxes.
  if(frame.W>=frame.H)return {...frame,zoom:1,offsetX:0,offsetY:0};
  const {W,H,iw,ih}=frame,s=Math.min(W/iw,H/ih);
  return {...frame,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2,zoom:s/frame.s};
}

const floorSlots=new WeakMap();
export function soloRoomCamera(frame,room,id){
  const slot=floorSlots.get(room.floor)?.get(id)??0;
  const [x]=room.floor[slot%room.floor.length];
  return roomCamera(frame,[x,.56],1);
}

// Frame all visible partners around their original photo coordinates. A
// speaker change must not make the listener or his seat jump to another spot.
// Pairs with authored framing keep their own camera.
export function roomConversationCamera(frame,room,people,poseFor,reserved=0){
  if(!room?.floor?.length||room.gardony||!people?.length||!frame?.iw||!frame.ih||!frame.s)return null;
  const actors=people.map(person=>({person,sprite:poseFor(person)}));
  if(!actors.some(a=>keepsRoomPose(a.sprite))||actors.some(a=>a.sprite?.placement?.scene||a.sprite?.outdoor))return null;
  const {iw,ih,W,H}=frame;
  const points=roomFigures(frame,room,people.map(p=>p.id),new Map(people.map(p=>[p.id,p.height_cm])));
  const subjects=[];
  for(const {person,sprite} of actors){
    const pose=sprite?.placement||(room.pose?.character_id===person.id?room.pose:null);
    if(pose&&sprite?.width&&sprite.height){subjects.push({pose,sprite});continue;}
    // Include the heads of any standing listeners next to the seated actor.
    const point=points.get(person.id);
    if(!point)continue;
    const w=point.maxWidth/frame.s,h=point.height/frame.s;
    subjects.push({pose:{x:((point.x-frame.dx)/frame.s-w/2)/iw,y:((point.y-frame.dy)/frame.s-h)/ih,width:w/iw},sprite:{width:w,height:h*.72}});
  }
  const group=unionPose(subjects,iw,ih);
  if(!group)return null;
  const camera=roomPoseCamera({...frame,safeBottom:Math.max(reserved,H*.22)},group.pose,group.sprite);
  return {...camera,conversationFloor:points};
}

// Keep ordinary standing guests clear of fixed photographic cutouts.
// The same floor coordinates are used for framing and for rendering.
export function movementGuests(roster,poses){
  const occupied=[],guests=[];
  let daily=false;
  for(const person of roster){
    const pose=poses.get(person.id)?.placement;
    if(!pose){guests.push(person.id);continue;}
    if(pose.movement&&pose.expression?.startsWith('ritmus-'))daily=true;
    if(Number.isFinite(pose.x)&&pose.width>0)occupied.push([pose.x,pose.x+pose.width]);
  }
  if(!daily||!occupied.length||!guests.length)return null;
  const marks=new Map();
  for(const id of guests.sort()){
    let best,distance=-Infinity;
    for(const x of [.5,.31,.69,.26,.74,.4,.6]){
      const gap=Math.min(...occupied.map(([left,right])=>Math.max(left-x,x-right)));
      if(gap>distance){distance=gap;best=x;}
    }
    if(distance<.045)break;
    marks.set(id,[best,.861,.571]);
    occupied.push([best-.08,best+.08]);
  }
  return marks;
}

export function roomFigures(frame,room,ids,heights=new Map()){
  if(!frame.W||!frame.H||!ids.length||!room.floor?.length)return new Map();
  if(frame.conversationFloor&&ids.every(id=>frame.conversationFloor.has(id))){
    const {zoom,offsetX,offsetY}=frame;
    return new Map(ids.map(id=>{
      const p=frame.conversationFloor.get(id);
      return [id,{...p,x:p.x*zoom+offsetX,y:p.y*zoom+offsetY,height:p.height*zoom,maxWidth:p.maxWidth*zoom}];
    }));
  }
  const {W,H,s,iw,ih,dx,dy,zoom=1}=frame;
  let slots=floorSlots.get(room.floor);if(!slots){slots=new Map();floorSlots.set(room.floor,slots);}
  const present=new Set(ids);for(const id of slots.keys())if(!present.has(id))slots.delete(id);
  const taken=new Set(slots.values());let next=0;
  for(const id of [...present].sort())if(!slots.has(id)){while(taken.has(next))next++;slots.set(id,next);taken.add(next++);}
  return new Map(ids.map(id=>{
    const spot=room.activityFloor?.get(id);
    const i=spot?.index??slots.get(id),row=Math.floor(i/room.floor.length);
    const owner=room.featured?.owner;
    const partner=room.movement?.companion&&present.size===2&&present.has(room.movement.character_id)&&
      id!==room.movement.character_id&&!spot;
    const guest=!spot&&room.movementGuests?.get(id);
    const [x,y,depth]=guest||(partner?room.movement.companion:id===owner?room.featured.floor:owner&&present.has(owner)&&ids.length===2?
      [room.featured.floor[0]>.5?.26:.74,.91,.7]:room.floor[i%room.floor.length]);
    const raw=Number(heights.get(id)),cm=Number.isFinite(raw)&&raw>0?raw:178;
    if(room.panorama){
      let footX=x,footY=y,scale=depth;
      if(row){
        // Additional visitors occupy the broad sandy clearing in the foreground.
        const extra=i-room.floor.length;
        footX=.24+.51*((.5+extra*.61803398875)%1);
        footY=.72+.22*((.5+extra*.41421356237)%1);
        scale=(footY-.226)*.86;
      }
      const height=scale*ih*s*cm/178;
      return [id,{x:dx+footX*iw*s,y:dy+footY*ih*s,height,maxWidth:height*.60,depth:Math.round(footY*1000)}];
    }
    const photoScale=room.photoScale!==false,anchored=photoScale&&W>=760&&W>=H;
    const floorY=dy+(y-Math.min(row,3)*.06)*ih*s;
    const py=anchored?clamp(floorY/H,.12,.99):clamp(floorY/H,.66,.98),maxWidth=spot?Math.min(W*.24,spot.width*iw*s):W*.24;
    const height=depth*(photoScale?ih*s:H*zoom)*(cm/178)*(1-Math.min(row,3)*.08);
    return [id,{x:anchored?clamp(dx+x*iw*s,8,W-8):clamp(dx+x*iw*s,maxWidth/2+8,W-maxWidth/2-8),y:py*H,height:Math.min((py-.10)*H,height),maxWidth,depth:Math.round(py*100)}];
  }));
}

// A few legacy waist-up sets also contain full standing figures. Only the
// decoded, trimmed image has a meaningful aspect ratio. Explicit crops win.
export function fullLengthCutout(width,height){
  return width>0&&height>0&&width/height<.45;
}

// Make room for the name and exits before applying the crop, so changing
// clothes cannot move an actor's head. Fixed furniture uses projectRoomPose.
export function fitRoutePoint(y,height,stageHeight,nameHeight){
  const floor=stageHeight-68,foot=Math.min(y,floor),horizon=stageHeight*.35;
  const depth=y>floor?Math.max(.58,(floor-horizon)/Math.max(1,y-horizon)):1;
  return {y:foot,height:Math.max(1,Math.min(height*depth,foot-32-nameHeight))};
}

export function floorSpriteBox(point,{ratio,waistUp,poseScale,widthLimit,screenWidth}){
  const fraction=waistUp?STANDING_TORSO_FRACTION:poseScale||1;
  const height=Math.min(point.height*fraction,ratio>0?widthLimit/ratio:Infinity);
  const width=ratio>0?height*ratio:point.maxWidth;
  const x=screenWidth?clamp(point.x,width/2+8,screenWidth-width/2-8):point.x;
  return {x,height,width,
    y:waistUp?point.y-point.height+height:point.y};
}

// Unmarked backgrounds use the editor's default .65 photo height when
// possible. Leave headroom for taller men and keep the plain stage usable.
export function stageHeightFraction(stageHeight,photoHeight,cm){
  const base=178*.96/200;
  const fraction=stageHeight&&photoHeight?clamp(.65*photoHeight/stageHeight,base,.92):base;
  return Math.min(1,fraction*(cm>0?cm:178)/178);
}

export function memoizedRead(load,{now=Date.now,ttl=60000,max=24}={}){
  const entries=new Map();
  const read=key=>{
    const old=entries.get(key);if(old&&now()-old.at<ttl)return old.promise;
    const entry={at:now(),promise:null};entry.promise=Promise.resolve().then(()=>load(key)).catch(error=>{if(entries.get(key)===entry)entries.delete(key);throw error;});
    entries.delete(key);entries.set(key,entry);if(entries.size>max)entries.delete(entries.keys().next().value);return entry.promise;
  };
  read.invalidate=key=>entries.delete(key);return read;
}
export async function decodedImage(image,timeout=15000){
  let timer;
  try{return await Promise.race([image.decode().then(()=>true,()=>false),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),timeout);})]);}
  finally{clearTimeout(timer);}
}

export function syncStageFigures(stage,nextStage){
  const figures=new Map([...stage.children].map(el=>[el.dataset.playTalk,el]));
  for(const [i,next] of [...nextStage.children].entries()){
    let figure=figures.get(next.dataset.playTalk);figures.delete(next.dataset.playTalk);
    if(!figure||figure.dataset.rendered!==next.outerHTML){const signature=next.outerHTML;if(figure)figure.replaceWith(next);figure=next;figure.dataset.rendered=signature;}
    if(stage.children[i]!==figure)stage.insertBefore(figure,stage.children[i]||null);
  }
  for(const figure of figures.values())figure.remove();
}

export async function updateScene(host,html,{placeId,imageUrl,busy=false}){
  const template=host.ownerDocument.createElement('div');template.innerHTML=html;
  const fresh=template.firstElementChild;
  let scene=host.querySelector(':scope > .vn');
  const entered=!scene||scene.dataset.placeId!==placeId;
  if(!scene){scene=fresh;host.replaceChildren(scene);}
  const version=(versions.get(scene)||0)+1;versions.set(scene,version);
  let front=scene.querySelector(':scope > img.vn-bg-current'),buffer=scene.querySelector(':scope > img.vn-bg-buffer');
  if(!front||!buffer){
    const make=role=>{
      const img=host.ownerDocument.createElement('img');
      img.className='vn-bg play-bg vn-bg-'+role;img.alt='';img.hidden=true;
      return img;
    };
    if(!front){
      front=make('current');delete scene.dataset.background;
      const placeholder=scene.querySelector(':scope > .vn-bg-empty');
      if(placeholder)placeholder.after(front);else scene.prepend(front);
    }
    if(!buffer){buffer=make('buffer');front.after(buffer);}
  }
  if(scene.dataset.background!==imageUrl){
    if(imageUrl){buffer.src=imageUrl;buffer.hidden=false;buffer.classList.toggle('vn-bg-busy',busy);const ready=await decodedImage(buffer);
      if(versions.get(scene)!==version||!scene.isConnected)return false;
      if(ready){
        void buffer.offsetWidth;
        front.classList.replace('vn-bg-current','vn-bg-buffer');buffer.classList.replace('vn-bg-buffer','vn-bg-current');
        [front,buffer]=[buffer,front];scene.dataset.background=imageUrl;
      }else{front.hidden=buffer.hidden=true;scene.dataset.background='';}
    }else{front.hidden=buffer.hidden=true;scene.dataset.background='';}
  }else if(imageUrl){
    front.hidden=false;buffer.hidden=true;
  }
  if(versions.get(scene)!==version||!scene.isConnected)return false;
  front.classList.toggle('vn-bg-busy',busy);
  const placeholder=scene.querySelector(':scope > .vn-bg-empty'),nextPlaceholder=fresh.querySelector(':scope > .vn-bg-empty');
  if(placeholder&&nextPlaceholder){placeholder.className=nextPlaceholder.className;placeholder.innerHTML=nextPlaceholder.innerHTML;}
  scene.dataset.placeId=placeId;
  const nextSky=[...fresh.classList].find(c=>c.startsWith('vn-sky-'));
  for(const name of [...scene.classList])if(name.startsWith('vn-sky-')&&name!==nextSky)scene.classList.remove(name);
  if(nextSky)scene.classList.add(nextSky);
  scene.classList.toggle('vn-enter',entered);
  if(entered)setTimeout(()=>{if(versions.get(scene)===version)scene.classList.remove('vn-enter');},1000);
  const info=scene.querySelector(':scope > .vn-info'),nextInfo=fresh.querySelector(':scope > .vn-info');
  if(info&&nextInfo&&info.dataset.rendered!==nextInfo.innerHTML){info.innerHTML=nextInfo.innerHTML;info.dataset.rendered=nextInfo.innerHTML;}
  const stage=scene.querySelector(':scope > .vn-stage'),nextStage=fresh.querySelector(':scope > .vn-stage');
  if(stage&&nextStage){
    syncStageFigures(stage,nextStage);
    stage.classList.toggle('vn-settled',!entered);
  }
  if(entered){scene.querySelector('#vn-doors')?.replaceChildren();scene.querySelector('#vn-doors')?.removeAttribute('data-sig');}
  return true;
}

// Palor is the viewpoint. An approach to him changes apparent size. Turning
// to another visible speaker instead shifts the framing inside this column.
// Never mirror a face or assume a direction for an unaddressed group line.
function framing(scene,ids,index){
  if(!scene?.player_id||!ids?.[index]||!scene.spatial?.length)return null;
  const player=scene.player_id,id=ids[index],own=scene.spatial.find(p=>p.id===id);
  const other=scene.spatial.find(p=>p.id===player&&p.to===id);
  const distance=own?.to===player&&own.distance||other?.distance;
  const turned=own?.to===player&&own.orientation==='háttal';
  const looking=own?.gaze_id===player;
  const depth=distance==='közel'?1.13:distance==='távol'?.76:1;
  const focus=turned||own?.gaze==='félrenéz'?.94:looking?1.045:1;
  const toward=to=>to===player?Math.sign((ids.length-1)/2-index):
    to&&ids.includes(to)?Math.sign(ids.indexOf(to)-index):0;
  let shift=0;
  if(own?.to&&own.to!==player&&own.distance){
    shift=toward(own.to)*(own.distance==='közel'?.16:-.12);
  }else if(own?.gaze_id&&!turned)shift=toward(own.gaze_id)*.075;
  else if(own?.orientation)shift=toward(own.to)*(own.orientation==='háttal'?-.09:.09);
  return depth*focus===1&&!shift?null:{zoom:depth*focus,shift};
}

// Presentation only: use the actor's existing image, never synthesize an identity.
// A full standing figure is framed at the torso; wide/seated images keep their pose.
export function closeupFrame({width,height,imageWidth,imageHeight,count=1,index=0,portrait=false,scene,figureIds}){
  const n=Math.max(1,count),slot=Math.max(1,width/n),top=12;
  const iw=Math.max(1,imageWidth||400),ih=Math.max(1,imageHeight||800);
  const fraction=portrait?1:iw/ih<.72?.55:.82;
  // Owner audit 2026-12-01: a lying pose (wider than tall) floated high over the bed; it now lies
  // on the lower edge of the scene, at most 86% of the slot wide and 70% of the height tall.
  if(iw>ih*1.1){const s=Math.min(Math.max(1,height-top)*.7/ih,slot*.86/iw);return {x:slot*(index+.5),y:Math.max(top,height*.88-ih*s),width:iw*s,height:ih*s};}
  const scale=Math.min(Math.max(1,height-top)/(ih*fraction),slot*.96/iw);
  const center=slot*(index+.5);
  const cue=imageWidth>0&&imageHeight>0&&figureIds?.length===n&&framing(scene,figureIds,index);
  if(!cue)return {x:center,y:top,width:iw*scale,height:ih*scale};
  const s=Math.min(scale*cue.zoom,slot*.96/iw);
  const margin=(slot-iw*s)/2;
  const offset=Math.max(-margin,Math.min(margin,slot*cue.shift));
  // Keep the bottom of cropped sprites anchored as the camera draws back.
  const y=top+Math.max(0,Math.min(height-top,ih*scale)-ih*s);
  return {x:center+offset,y,width:iw*s,height:ih*s};
}

// Observe the actual controls, including growing drafts, streamed replies and open details.
// The observer is owned by this Play UI instance and is disconnected on navigation.
export function observeCloseup(onResize){
  let scene=null,dialog=null,observer=null,frame=0;
  const stop=()=>{observer?.disconnect();observer=null;scene=dialog=null;if(frame)cancelAnimationFrame(frame);frame=0;window.visualViewport?.removeEventListener('resize',onResize);};
  return {sync(next){
    const box=next?.querySelector('#vn-dialog');
    if(scene===next&&dialog===box)return;
    stop();if(!next||!box)return;
    scene=next;dialog=box;
    window.visualViewport?.addEventListener('resize',onResize);
    observer=new ResizeObserver(()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!scene?.isConnected){stop();return;}onResize();});});
    observer.observe(scene);observer.observe(dialog);
  },stop};
}
