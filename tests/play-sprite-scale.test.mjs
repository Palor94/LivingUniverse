import assert from 'node:assert/strict';
import test from 'node:test';
import {calibratedRoom,roomCamera,roomFigures,fitRoutePoint,floorSpriteBox,fullLengthCutout,stageHeightFraction,
  STANDING_TORSO_FRACTION,projectRoomPose} from '../app/public/play-scene.js';

const bedroom={
  node:{location_id:'cb476961-6100-4d91-bf2d-dced5344afd7'},
  image_id:'14c48873-1dc7-45e9-84f3-ed6e6b2ac200',
  image_sha256:'04877cc5c6c60e433a9e46e13cd1f4a269dfff5b47b9f018329e9d5987590f58'
};
function frame(W,H,iw=1672,ih=941){
  const s=Math.max(W/iw,H/ih);
  return {W,H,iw,ih,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);

test('bedroom floor stays in scale with the photographed doorway at laptop sizes and zoom',()=>{
  const room=calibratedRoom(bedroom);
  assert.equal(room.photoScale,true);
  assert.equal(calibratedRoom({...bedroom,image_sha256:'different'}),null);
  for(const view of [frame(1498,635),frame(1882,817),frame(1328,606),frame(986,571)]){
    const points=roomFigures(view,room,['a','b'],new Map([['a',180]]));
    const p=points.get('a'),doorHeight=531*view.s;
    const fitted=fitRoutePoint(p.y,p.height,view.H,28);
    // At this distance in front of the threshold a 180 cm figure looks
    // about as tall as the doorway. The previous rendering was around 66%.
    assert.ok(fitted.height>doorHeight*.94&&fitted.height<doorHeight*1.12);
    assert.ok(fitted.y<=view.H-68&&fitted.y-fitted.height>=60);
    for(const mark of points.values()){
      const x=(mark.x-view.dx)/(view.s*view.iw);
      assert.ok(x>.44&&x<.8,'clear of the bed and the exit');
    }
  }
});

test('older rooms use the photo transform once and preserve perspective, stature and saved custom scales',()=>{
  const room=calibratedRoom({node:{location_id:'be9e556e-37c9-4976-ab7f-d14cabfe7b7c'},image_id:'313b59bd-3748-4c2d-a4d0-012ea18f27d1'});
  const base=frame(1440,640),zoomed=roomCamera(base,[.5,.65]);
  const size=(view,cm)=>roomFigures(view,room,['a'],new Map([['a',cm]])).get('a').height;
  near(size(base,null),room.floor[0][2]*base.ih*base.s);
  near(size(zoomed,178),size(base,178)*zoomed.zoom);
  near(size(base,193)/size(base,178),193/178);
  const points=roomFigures(base,room,['a','b']);
  assert.ok(points.get('a').height>points.get('b').height);
  const saved={image_id:bedroom.image_id,image_sha256:bedroom.image_sha256,
    calibration:{floor:[[.5,.86,.43]],photoScale:false}};
  const custom=calibratedRoom({...bedroom,room_calibration:saved});
  assert.equal(custom.standingRange,undefined);
  near(roomFigures(base,custom,['a']).get('a').height,.43*base.H);
});

test('broad and narrow standing cutouts share their height, partial cuts keep their head or support',()=>{
  const point=fitRoutePoint(599,512,610,28);
  const fit=(ratio,extra)=>floorSpriteBox(point,{ratio,widthLimit:950,...extra});
  for(const ratio of [.27,.345,.45,.634]){
    const box=fit(ratio);
    near(box.height,point.height);
    near(box.y,point.y);
    near(box.width,point.height*ratio);
  }
  const torso=fit(.76,{waistUp:true});
  near(torso.y-torso.height,point.y-point.height);
  near(torso.height,point.height*STANDING_TORSO_FRACTION);
  const seated=fit(1.28,{poseScale:.55});
  near(seated.height,point.height*.55);
  near(seated.y,point.y);
  near(fit(.55,{widthLimit:120}).width,120);
  const pose=projectRoomPose(frame(1440,640),{x:.2,y:.4,width:.22},{width:800,height:400});
  near(pose.width,1440*.22);
  near(pose.height,pose.width/2);
});

test('only clearly full-length trimmed silhouettes override the default waist crop',()=>{
  assert.ok(fullLengthCutout(516,1496));
  assert.equal(fullLengthCutout(823,1500),false);
  assert.equal(fullLengthCutout(0,0),false);
});

test('a broad cutout near the edge moves into view without changing its height or moving a panorama',()=>{
  const point={x:915,y:590,height:480};
  const opts={widthLimit:900,ratio:.63};
  const fitted=floorSpriteBox(point,{...opts,screenWidth:930});
  near(fitted.x+fitted.width/2,922);
  near(fitted.height,480);
  near(floorSpriteBox(point,opts).x,915);
});

test('unmarked backdrops follow the photo where there is room, keeping taller figures in frame',()=>{
  near(stageHeightFraction(600,820,null),820*.65/600);
  near(stageHeightFraction(600,820,190)/stageHeightFraction(600,820,178),190/178);
  near(stageHeightFraction(600,0,180),.96*180/200);
  assert.ok(stageHeightFraction(480,845,193)<=1);
  assert.ok(stageHeightFraction(480,845,178)>stageHeightFraction(480,0,178));
});
