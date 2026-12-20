// Schematic dimensions in cm. Defaults belong only to the drawing.
export const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),
  sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
  unit=a=>mul(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
export function pelvis(man,scale){
  const p=man.points,center=mix(p[11],p[12],.5),up=unit(sub(mix(p[5],p[6],.5),center)),
    lateral=unit(sub(p[12],p[11]));
  // Side-lying rigs rotate the shoulder axis. Orient the pelvic frame
  // towards the front of the body even when left/right order is reversed.
  const right=dot(cross(lateral,up),man.face)<-.5?mul(lateral,-1):lateral,front=unit(cross(right,up));
  return {root:mul(add(center,add(mul(front,10*(man.width?.hip??1)),mul(up,-5*(man.scale??1)))),scale),up,right,front};
}
export function contactTarget(pair,id,oral){
  const other=pair[1-id],p=other.points;
  if(oral){
    const scale=other.scale??1;
    return add(p[0],mul(other.face,14.3*scale));
  }
  // The perineal landmark stays on the sagittal midline, even if the
  // closest two outer hip spheres happen to lie on one side.
  const {up,front}=pelvis(other,1),center=mix(p[11],p[12],.5);
  return add(center,mul(unit(add(mul(up,-1),mul(front,-.45))),11.8*(other.width?.hip??1)));
}
export function links(key,pair,measures){
  if(['standing_close','seated_close','side_rest'].includes(key))return [];
  const oral=key.startsWith('oral_')||key==='sixty_nine';
  return (key==='sixty_nine'?[0,1]:[oral?1:0]).map(id=>{
    const root=pelvis(pair[id],1).root,target=contactTarget(pair,id,oral);
    const distance=Math.hypot(...sub(target,root)),length=measures[id].erect??14;
    return {id,oral,root,target,distance,length,estimated:measures[id].erect==null};
  });
}
export function anatomyModel(frame,m={},active=false,target=null,centerline=null,visibleLength=Infinity){
  const {root,up,right,front}=frame;
  const length=active?m.erect??14:m.resting??8;
  const radius=Math.min(length*.24,(active?(m.diameter??3.6):(m.restingDiameter??m.diameter??3))/2);
  const tip=Math.min(length*.25,(m.glans??radius*2.1)/2);
  const direction=target&&Math.hypot(...sub(target,root))>1?unit(sub(target,root)):
    unit(add(front,mul(up,active?.15:-1.8)));
  const curve=({balra:mul(right,-1),jobbra:right,felfele:up,lefele:mul(up,-1)})[m.curve]||[0,0,0];
  const bend=sub(curve,mul(direction,dot(curve,direction)));
  const path=centerline||((t)=>add(root,add(mul(direction,t),mul(bend,.32*t*(1-t/length)))));
  const shapes={shaft:[],glans:[],fold:[],scrotum:[],testes:[]};
  const end=length-tip,step=Math.min(.45,radius*.4);
  for(let d=0;d<=end;d+=step)if(d<=visibleLength)shapes.shaft.push([...path(d),radius*(1-.09*d/length)]);
  // A rounded tip tapers away from the wider rim.
  for(let j=0;j<=12;j++){
    const t=j/12;
    const d=Math.max(0,end+tip*(t*.82-.55));
    if(d<=visibleLength)shapes.glans.push([...path(d),tip*(1.08-.35*t)]);
  }
  if(m.cut===false){
    const stop=active?end-tip*.65:length-tip*.86;
    for(let d=Math.max(0,end-tip*1.6);d<=stop;d+=step)if(d<=visibleLength)shapes.fold.push([...path(d),Math.min(tip*1.09,length-d)]);
  }
  const size=m.testis??4.3,hang=m.scrotum??6;
  const down=unit(add(mul(up,-.8),[0,0,-.45]));
  for(const sign of [-1,1]){
    const base=add(root,mul(right,sign*size*.31));
    const lower=add(add(base,mul(down,Math.max(size*.5,hang-size*.5)+sign*.32)),mul(front,-.65));
    for(let j=0;j<=18;j++){
      const t=j/18,center=mix(mix(root,base,.45),lower,t);
      shapes.scrotum.push([...center,size*(.29+.15*t)]);
    }
    for(let j=-2;j<=2;j++)shapes.testes.push([...add(lower,mul(down,j*size*.075)),size*.34]);
  }
  return shapes;
}
