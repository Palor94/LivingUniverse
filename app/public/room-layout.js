// Explicit physical doors override the generic sibling-room navigation.
export const hospitalLocker='9bd672e5-4b8c-4921-bc0b-98f04aacd975';
export const hospitalCorridor='aa206bee-b3b8-417b-a162-c014c6aa5031';
export const hospitalShower='c2e97762-5d76-4bac-b944-dd4fef410176';
// Owner-selected shoreline, with the reed path left and parking right (2026-11-29).
export const gardonyNudi={
  location:'6f7d92ea-4a9c-457b-948b-d06f15288828',
  backdrop:'52cd299b-290f-4e15-95d8-06e709dcb939',
  fingerprint:'b087689faab208f92bd7a7cd03847e788e65f7644b1b0f47a0dbc28914be9f6e'
};
// The parked vehicles are part of this photograph. Cab hit areas are fractions
// of the original image, starting with the cab visible in the portrait crop.
export const pakozdParking={
  location:'314c6b11-8d8d-42de-95b0-588b6fcfeb01',
  backdrop:'7582019e-591a-43e5-a853-c53cde61cd69',
  fingerprint:'eac32500ccb01f11e365c7fa69ea1baac31f81fc4eff26bd8164bb470346d024',
  cabs:[[.520,.366,.074,.207],[.207,.357,.089,.231],
    [.064,.371,.083,.199],[.160,.377,.042,.184]]
};

export function directRoomExits(id){
  if(id===hospitalLocker)return [hospitalCorridor,hospitalShower];
  if(id===hospitalShower)return [hospitalLocker];
  return null;
}
const overlap=(a,b)=>a.x<b.x+b.w+6&&a.x+a.w+6>b.x&&a.y<b.y+b.h+6&&a.y+a.h+6>b.y;
// Real measured button sizes, independent of translation and font size. A label
// may move; its photograph/furniture must not. Crowded rooms get a scrollable list.
export function arrangeRoomLabels(W,H,labels,reserved=[]){
  const placed=[],result=[];
  for(const label of labels){
    const w=Math.min(label.w,W-16),h=label.h;
    const clamp=(x,y)=>({x:Math.max(8,Math.min(W-w-8,x-w/2)),y:Math.max(8,Math.min(H-h-8,y-h/2)),w,h});
    const free=p=>!reserved.some(r=>overlap(p,r))&&!placed.some(r=>overlap(p,r));
    let selected=clamp(label.x,label.y);
    if(!free(selected)){
      selected=null;
      for(let radius=24;!selected&&radius<Math.max(W,H);radius+=24){
        for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
          const candidate=clamp(label.x+dx*radius,label.y+dy*radius);
          if(free(candidate)){selected=candidate;break;}
        }
      }
    }
    if(!selected)return {dock:true,positions:[]};
    placed.push(selected);result.push({...label,x:selected.x+w/2,y:selected.y+h/2});
  }
  return {dock:false,positions:result};
}

// Fingerprints of the inspected source photographs (2026-11-27).
export const backgroundFingerprints=new Map([["313b59bd-3748-4c2d-a4d0-012ea18f27d1","612b298f204fcfa4db75d3f687b8227c1efec7374005bdbd5e271d7f8796916e"],["2a2ae6bf-f6d1-425c-9e2f-91848b8d2580","7d949664a6f3eeb2a50bbc00851f1a29fccf8011b86cc6f52769cc86e916676a"],["8720653e-7daa-47c7-846e-e6d72cf46e85","ebd42cb893a57937cda376b7379edc69b0d3e14d9f3abf571c3ae12576a4d903"],["3053e6f9-8f49-46f4-8438-3e9970a783ef","80b2daf97b7df53a52d8b6c24cfc5cd4010330289a9d1e61accfe6c4bb8fe9b8"],["b685a497-229a-4f10-bbbe-c93456100a13","8ebebab48cb43a3847c4e9c2c0ed7e59fbb27c4fe553f81a94dca8238e6c2574"],["2f6a4e77-7d53-4162-98f6-0061d85f47b9","1e9a8fb24145930146d234f26ccf2fedbde98a69c226839f8fa454239a92f09a"],["3850cacc-4a19-4d15-b660-fa928838e9c0","c0fb26b848741f04422750515156b786f54a179e17a5aec4ebf85b4c55cc3290"],["7e4ede42-acb0-40b1-9463-b905e6706a92","36609dbb519f683e0625830b21057c71f9eb9824273b0f28fbcd430ca0b2bfec"],["f4a3612e-c77b-4fd1-9948-d941e9f9f661","d40bc785d6307e4e860e0a4e8d69f3683b90931c719f9567d2a478488741ffed"],["14a33b00-0753-4b05-a1f7-df004f252874","97c3acac1310a1e0c12c4ed290a913cdb47aeaef7554161c16c79cba897a89ba"],["6f9ac9d9-919e-4105-b1fb-b05b82ddfb01","12fd19714c6d0affc41f4013cca8c14648a23df54ee7eef54df5e9f6f73e4b3c"],["4a6c9a44-5ce5-40b2-9d8c-70b86d49ba05","e634bb696663656d5fe983addd197e46dabb991a528ddbe5834342424d4f6204"],["2e3f0a30-112b-4978-b178-76c71df62ad4","6e4169468d32b3d911d1e0b749953c8d9ea3061eccde2c5668c243548ad81083"],["da3895ac-17cb-4f48-bc97-f5047742bde9","3a827ec7018dbd0aa1e20f1a053d27705bb329a442f651d13063b2e8f14b859b"],["8da49d55-e22e-40e0-bd29-3cc10ecc3afb","d3a783a1a7ce0564e29e416c06a7da116ab65874693fc369b7bfbf610b88148c"],["e0b2c6d7-d82a-497e-a1d7-e2440ebe37c6","b70614167dc7e71257f8cefd61cc5456474628db3b745b0e89a6f29375949e1a"],["e0f44a57-c469-454a-b1fe-c763fbbb90e6","b729f6771d8700970d9719de3e014d33948de6f908b61b49898f3adb7438cc90"],["14c48873-1dc7-45e9-84f3-ed6e6b2ac200","04877cc5c6c60e433a9e46e13cd1f4a269dfff5b47b9f018329e9d5987590f58"],["1ad87254-4dfd-45dd-a6fb-37fcb7759357","2f397b8deafc9dafac6f3a341f79f0e03963e2206d63013c3abbd69d6728966e"],["48e4215c-a49c-4b6f-8e9f-57db8bbc3962","4eb191ed3d2ce8db89ca07bdbafed9c2ae22f584aaec317b84c481296e6eab64"],["191ac436-bab5-4ea9-839e-f157901fae08","eac2de206c20d79adce73b2c2aa15e6d8217fba5c6a133a0ad7720ba25b7e617"],["6591dffd-b428-4a6c-a639-4caafe761703","8ecd649e9022ad2c741f099e8b8b0f78a735ccd2edff8c424b00379264b65498"],["4a00802f-1f85-4ef9-871d-8a3c19cd91a3","35fd562073c6a048c9e4cc9077bce2a08e7ca3678219130dc02415cd7cf56bc5"],["23d2ed48-6dd1-4bbe-ab98-ea4d68c48c1c","5a48806f023b57aa298fc3a53ed5eab545b1d04579f56bdeb78ff734ec42285f"],["b3b92bf6-93ef-481c-8cf7-c4e97db055e5","4a61ec9a9c4df0317ca9072ba6aa77a7bb513d40be63196fea0cba7cf16b5c3a"],["d5d8e4eb-95fa-43ec-a3fc-c0be309de545","f959c40941271771fef871bf13d3ecb5b14e72dc349bd17d99eeefdac303f19a"],["913059be-c0aa-4b4d-b2a1-b1a7d2e8812f","010664134a2e87e8f1869565ec8b5612b30197055e6c06827ef0c630b5a9da53"],["5ff84238-cdb6-458f-aa7b-c2ae2b456bbd","b9951af805fa22f423bde540261fd4a16a8bbddd46fd1d22ab4954c3cbd0b419"],["20d72476-40db-42f0-9239-7387ba3c3903","a422bd1ec106143e74da5042d36b1bd2468d30a259f99dbccdac18d300aece66"],["53c8d404-53aa-42d0-ab01-d5893d66b0f9","dde8a2bd2b8092ef20a312529e83864f2b3424205ce6609dcbe22ca23a76a5c3"],["3254f8d6-2674-42d1-af7a-8fe924ede63b","567a002dfc7cfb2ff4925fab15f78861cac86ef7d8ce4e0842a9bddc63bf5d71"],["a3eca098-6572-468b-b0f8-cfd41db6e52c","64951881c625a3f0641635e2c4c120d31022e83006bb0b768ad7fd8859260a14"],["7b53796f-9e49-4c1b-9614-e8316d9533dc","4f13ef96400e31d24fe1b64fc468205f1c08130709658e06f9ccebcc227e7e76"],["0ad3758b-b8ad-4580-862d-8a914aa19218","5618e1cbb153b52a9fb0c2bbdaf3d08f03f0fc712e8e045d34d4863eb533cf70"],["533e9454-cbcf-4a3a-9cac-3e52cefa67d2","59a3d72c16c80d742f74a5fc260ddd76e914723e4c8637d026b95476ac8b4666"],["682a15d8-9a5d-4c43-a1c0-5bd6b756ee1d","586920f4fc946aa016ad5fa8a6cc47f86de0495e9a4ff377ab71b2d341f959e2"],["b28aebb6-ccab-42ca-a046-e683348d8fa8","99360051d44eeac2124b4aa9da73fa1fd1f824886f90632ea467aa2492dba6df"],["c915e1db-2a4a-4ec7-944d-899d488b2b95","a1c102d9403c54b0d004f7e87863c08f78ac7eea4283cace7161a1b69bcd013c"]]);
