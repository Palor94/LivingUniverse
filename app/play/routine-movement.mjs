import {spriteAvailable} from '../public/play-seating.js';
import {featuredKey} from '../public/play-featured-cast.js';
import {dailyPoses} from './daily-poses.mjs';

// One cutout per observed action. Coordinates are fractions of the original
// photograph. The chair or other support is already part of a seated PNG.
const actions=[
  ...dailyPoses,
  {actor:'pakozdi',expression:'napi-ebredo-kave',cue:/Lassan felkel, kávét készít/iu,visible:'A reggeli kávéját tartja a kezében.',
    location:'bac1320a-1f35-439a-b096-07647eed02f4',image:'1ad87254-4dfd-45dd-a6fb-37fcb7759357',
    hash:'2f397b8deafc9dafac6f3a341f79f0e03963e2206d63013c3abbd69d6728966e',center:0.318,feet:0.884,width:0.281,ratio:1.5},
  {actor:'attila',expression:'napi-teve-taviranyito',cue:/tévé, sör/iu,visible:'A tévét nézi, a távirányító az ölében.',
    location:'528fb460-2ab2-4e8e-823e-2b69f2feb570',image:'8c3dba45-fd20-4e4b-b202-1bfb24531c5a',
    hash:'93f01ce7b549348aa0d77fce8b7129fc852b162d027fe85d37c5bbdefa09c401',center:0.4,feet:0.933,width:0.219,ratio:1.5,seated:true,scheduled:'4332e020-e62f-4ff7-8c1a-3707c52cfe75',flip:true},
  {actor:'dani',expression:'napi-presszo-csesze',cue:/haverokkal kávézik/iu,visible:'Egy csésze kávéval a kezében ül.',
    location:'a8557c2e-d414-4fb3-b9c5-dcf0978856d2',image:'3053e6f9-8f49-46f4-8438-3e9970a783ef',
    hash:'80b2daf97b7df53a52d8b6c24cfc5cd4010330289a9d1e61accfe6c4bb8fe9b8',center:0.391,feet:0.936,width:0.209,ratio:1.5,seated:true},
  {actor:'dezso',expression:'napi-muszak-utan-mappa',cue:/utolsó papírokat/iu,visible:'A mappáját fogja, közben a tarkóját dörzsöli.',
    location:'aa206bee-b3b8-417b-a162-c014c6aa5031',image:'6f9ac9d9-919e-4105-b1fb-b05b82ddfb01',
    hash:'12fd19714c6d0affc41f4013cca8c14648a23df54ee7eef54df5e9f6f73e4b3c',center:0.56,feet:0.84,width:0.231,ratio:1.5,after:19},
  {actor:'marko',expression:'napi-uti-vasarlas',cue:/boltba a másnapi útra/iu,visible:'Bevásárlókosárral a kezében hátranéz.',
    location:'24fce352-484a-43a4-928a-cf82d5118da8',image:'b685a497-229a-4f10-bbbe-c93456100a13',
    hash:'8ebebab48cb43a3847c4e9c2c0ed7e59fbb27c4fe553f81a94dca8238e6c2574',center:0.47,feet:0.919,width:0.265,ratio:1.78},
  {actor:'norbi',expression:'napi-labdapumpa',cue:/labdapumpát/iu,visible:'Megnézi a labdapumpa szelepét.',
    location:'03b5be94-8a31-49ea-8db6-7ec5a25569d6',image:'14cfcb37-181b-451e-9d11-306030fdc134',
    hash:'0b4a4fe6fc8c6aeb9232b36a5606d7807d8e96a920a135472b91e0ff7632819e',center:0.696,feet:0.876,width:0.272,ratio:1.5},
  {actor:'nicolas',expression:'napi-puffon-telefon',cue:/képeit görgeti/iu,visible:'Egy puffon ül, felnéz a telefonjából.',
    location:'2ae26b2c-d8c2-4151-aa89-00a47812738c',image:'4e9cb329-bef3-4749-8830-5c287d925cb9',
    hash:'6ea896eeb54839bc9f44138935ec0b6d6adc0d29775db123674604208f463b1d',center:0.29,feet:0.934,width:0.24,ratio:1.5,seated:true,companion:[.428,.643,.45],outfit:'shirtless'},
  {actor:'peter',expression:'napi-teve-fotel',cue:/tévéznek/iu,visible:'A fotelból nézi a tévét.',
    location:'d72d29b8-3ea7-4546-9f2a-08db34b38697',image:'0b892962-831d-4f19-9f93-cb90da36c9fc',
    hash:'e3a2da56e31cf466e2788ba7a69fa64e7196462108c375ec092b8138805cc269',center:0.459,feet:0.936,width:0.236,ratio:1.5,seated:true},
  {actor:'domi',expression:'napi-vacsora-szek',cue:/vacsorázik a konyhában/iu,visible:'Egy tálból kanalazza a vacsoráját.',
    location:'e16b817b-7cf5-4c3a-ac62-dfb22db8598b',image:'9cca5dc7-efb1-426d-a976-eecfb18dfbe8',
    hash:'8561f668a9e2ff287c7e02043cf9632e7a0b987088992046abc27e50315bae0f',center:0.515,feet:0.903,width:0.218,ratio:1.5,seated:true,companion:[.827,.805,.579]},
  {actor:'mark',expression:'napi-orara-nez',cue:/bevásárol a haveroknak/iu,visible:'Menet közben az órájára pillant.',
    location:'24fce352-484a-43a4-928a-cf82d5118da8',image:'b685a497-229a-4f10-bbbe-c93456100a13',
    hash:'8ebebab48cb43a3847c4e9c2c0ed7e59fbb27c4fe553f81a94dca8238e6c2574',center:0.357,feet:0.889,width:0.239,ratio:1.78},
  {actor:'jiwan',expression:'napi-ligeti-futas',cue:/(?:fut egy kört|kört fut)/iu,visible:'Könnyű tempóban fut a sétányon.',
    location:'f55bbe86-40cd-4230-b6ea-7d84ab054b02',image:'c8b091a2-45c4-473f-a1f5-1d1c59839375',
    hash:'fc4485f8498ffa55ae5d5de37571378a30a440ed0cb95b496cd0728b3b737962',center:0.713,feet:0.916,width:0.194,ratio:2.1},
  {actor:'kornel',expression:'napi-ligeti-vazlat',cue:/padokról készít vázlatot/iu,visible:'Ceruzával a kezében felnéz a vázlatfüzetéből.',
    location:'f55bbe86-40cd-4230-b6ea-7d84ab054b02',image:'c8b091a2-45c4-473f-a1f5-1d1c59839375',
    hash:'fc4485f8498ffa55ae5d5de37571378a30a440ed0cb95b496cd0728b3b737962',center:0.616,feet:0.902,width:0.186,ratio:2.1,companion:[.798,.838,.514]},
  {actor:'zoli',expression:'napi-konzervet-olvas',cue:/Bevásárol a következő napokra/iu,visible:'A kosarát tartva egy konzerv címkéjét nézi.',
    location:'24fce352-484a-43a4-928a-cf82d5118da8',image:'b685a497-229a-4f10-bbbe-c93456100a13',
    hash:'8ebebab48cb43a3847c4e9c2c0ed7e59fbb27c4fe553f81a94dca8238e6c2574',center:0.44,feet:0.913,width:0.28,ratio:1.78},
  {actor:'barni',expression:'napi-var-a-vonatra',cue:/állomáson vár/iu,visible:'Táskával a vállán a vágány felé néz.',
    location:'035c4be3-13f1-4a9d-9090-e113eec65fc0',image:'08cd6b23-e2b3-486c-9827-65387e187039',
    hash:'f2d7d233c3b725d6e8f34817a2f202a51011c07873e428910661211554e3f58f',center:0.678,feet:0.916,width:0.226,ratio:1.77},
  {actor:'abel',expression:'napi-varakozas-telefon',cue:/Benedekre vár/iu,visible:'A telefonját leengedve az ajtó felé figyel.',
    location:'891196fa-71f0-4df4-880f-7354b908ad42',image:'bdfb43f2-e4b7-4887-9ff4-75a48a00192e',
    hash:'ebda5d711257c2ab98b562028a6e3b5d34a791572d8f03e84cb997051685220b',center:0.636,feet:0.884,width:0.225,ratio:1.77},
  {actor:'gabor',expression:'napi-vaszontaska',cue:/Bevásárol a következő napokra/iu,visible:'Teli vászontáskával jön a pláza felől.',
    location:'be9e556e-37c9-4976-ab7f-d14cabfe7b7c',image:'313b59bd-3748-4c2d-a4d0-012ea18f27d1',
    hash:'612b298f204fcfa4db75d3f687b8227c1efec7374005bdbd5e271d7f8796916e',center:0.392,feet:0.893,width:0.177,ratio:2.1,companion:[.638,.842,.419]},
  {actor:'norbi',expression:'napi-vizszunet',cue:/udvari munka közben a nappaliban rövid szünetet tart/iu,
    visible:'Leül, és iszik egy pohár vizet.',location:'03b5be94-8a31-49ea-8db6-7ec5a25569d6',image:'14cfcb37-181b-451e-9d11-306030fdc134',
    hash:'0b4a4fe6fc8c6aeb9232b36a5606d7807d8e96a920a135472b91e0ff7632819e',center:.687,feet:.921,width:.217,ratio:1.5,seated:true},
  {actor:'kornel',expression:'napi-vasarnapi-ujsag',cue:/leül a vasárnapi újsággal/iu,
    visible:'Ülve olvassa a vasárnapi újságot.',location:'8f14bf3a-84f2-4dce-893b-fff5554b2715',image:'467a29dc-0735-42b3-a29f-af8897dde662',
    hash:'64126bbc105ea67c64143594829f23299ae70cf33613699b719cefa9a1e6fdf8',center:.465,feet:.923,width:.196,ratio:1.777,seated:true}
];

// A character can describe the visible action he actually entered with.
export function movementOpening(id,arrival){
  const key=featuredKey(id),p=arrival?.people?.find(row=>row.id===id);
  const a=p&&actions.find(row=>row.actor===key&&row.expression===p.expression);
  if(!a||arrival.location_id!==a.location||arrival.image_id!==a.image||arrival.image_sha256!==a.hash)return '';
  return 'Amikor Palor megszólít, ez látszik rajtad: '+a.visible+' Ha változtatsz a testhelyzeteden vagy félreteszel valamit, a saját mozdulatodat írd le csillagok között.';
}

function matchesDetail(action,text){
  if(!text||action.cue.test(text))return true;
  if(action.detail==='work')return /^(?:A soron következő feladatán|Befejezi, amin|Elmélyül a munkájában|Átnézi, mi maradt)/iu.test(text);
  if(action.detail==='coffee')return /^Kávé mellett ül/iu.test(text);
  return (action.expression==='napi-ligeti-vazlat'&&/vázlat/iu.test(text))||
    (action.expression==='napi-puffon-telefon'&&/telefon/iu.test(text));
}

export function routineMovement(person,task,{location,image,hash,hour,minute=0,detail}){
  const key=featuredKey(person.id);
  if(!key||person.posture||person.beach_outfit||person.street_walk||task?.kind!=='schedule'||
     !['public','private'].includes(task.privacy)||task.hygiene)return null;
  const phase=hour%2*60+minute;
  // Keep the original pose available if a more specific picture is missing.
  const a=actions.find(row=>row.actor===key&&row.location===location&&row.image===image&&row.hash===hash&&
    task.location_id===(row.scheduled||row.location)&&(row.after==null||hour>=row.after)&&
    (!row.phase||(phase>=row.phase[0]&&phase<row.phase[1]))&&row.cue.test(task.activity||'')&&
    matchesDetail(row,detail?.text)&&person.room_poses?.some(s=>s.expression===row.expression&&
      spriteAvailable(person,s)&&!s.face_only&&!s.torso_only&&s.width>0&&s.width*3===s.height*2));
  if(!a)return null;
  const outfit=a.outfit||'dressed';
  const height=a.width*a.ratio*1.5;
  return {outfit,visible:a.visible,pose:{expression:a.expression,character_id:person.id,
    location_id:location,image_id:image,image_sha256:hash,pose_outfit:outfit,
    ...(a.companion?{companion:a.companion}:{}),
    x:a.center-a.width/2,y:a.feet-height,width:a.width,flip:!!a.flip,frameFit:true,
    kind:a.seated?'chair':'standing',state:a.seated?'seated':'standing',routine:true,movement:true}};
}
