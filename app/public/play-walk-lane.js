// 2026-12-07: Measured patches of corner-lane.jpg (1672 × 941).
// Metres, Y up. The separate house occupies the opening on the east side.
const rect=(l,t,r,b)=>[[l,b],[r,b],[r,t],[l,t]];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const bilinear=([a,b,c,d],u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
const white=[1,1,1],shade=k=>[k,k,k];
const plaster=rect(839,351,971,425),roof=rect(741,193,971,268);
const stone=rect(699,488,750,695),wood=rect(838,530,853,591);
const bark=rect(1528,275,1573,410),grass=rect(920,564,996,596);
const paving=[[948,781],[1128,781],[1067,591],[1017,591]];
const road=[[42,693],[394,693],[248,574],[86,574]];
const sill=rect(727,334,834,452),pane=rect(1226,328,1346,450);
const door=rect(997,331,1100,533),brick=rect(1004,83,1039,131);

// Rectify a ground patch. Interpolate inverse distance from the horizon
// to preserve the size of the stones as the player approaches them.
function groundUV(q,u,v){
  const near=q[0][1]-473,far=q[3][1]-473;
  return bilinear(q,u,v*near/(far+(near-far)*v));
}

function surface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  return c.getContext('2d',{willReadFrequently:true});
}

// Restore fine stone grain lost when the narrow road is rectified. Fold at
// the tile boundaries so both the aggregate and the photographic tones join.
function asphalt(image,random){
  const src=surface(1672,941);src.drawImage(image,0,0);
  const pixels=src.getImageData(0,0,450,700).data;
  const n=768,c=surface(n,n),out=c.createImageData(n,n);
  for(let y=0;y<n;y++){
    const [l,v]=groundUV(road,0,1-y/n),[r]=groundUV(road,1,1-y/n);
    for(let x=0;x<n;x++){
      const i=4*(y*n+x),u=l+(r-l)*x/n;
      const k=4*(450*Math.floor(v)+Math.floor(u));
      const grit=(random()+random()+random()-1.5)*29+(random()<.023?(random()-.5)*105:0);
      for(let j=0;j<3;j++)out.data[i+j]=pixels[k+j]*.91+grit;
      out.data[i+3]=255;
    }
  }
  c.putImageData(out,0,0);
  for(let j=0;j<23;j++){
    let x=random()*n,y=random()*n;
    c.beginPath();c.moveTo(x,y);
    for(let i=0;i<29;i++){x+=random()*5-2;y+=random()*6-1;c.lineTo(x,y);}
    c.strokeStyle='rgba(60,51,52,.26)';c.lineWidth=.6+random();c.stroke();
  }
  return c.canvas;
}

// Isolate actual branches against the blue sky. Irregular soft boundaries
// let neighbouring sprays overlap without showing the edges of the crop.
function crown(image,random){
  const c=surface(384,384);
  c.drawImage(image,423,0,335,263,0,0,384,384);
  const p=c.getImageData(0,0,384,384);
  for(let y=0;y<384;y++)for(let x=0;x<384;x++){
    const i=(y*384+x)*4,[r,g,b]=[p.data[i],p.data[i+1],p.data[i+2]];
    const edge=Math.hypot((x-192)/189,(y-192)/188)+.055*Math.sin(x*.17+y*.07)+.04*Math.sin(y*.11);
    if(b>g*1.03||g<r*.94||edge>.72+random()*.27)p.data[i+3]=0;
  }
  c.putImageData(p,0,0);return c.canvas;
}

// Ground light is baked once. The stencil comes from the same leaf clusters
// as the trees, with penumbra and a denser shadow beside the walls.
function shadows(leaf,random){
  const c=surface(640,2048);
  c.fillStyle='#131d29';c.fillRect(0,0,640,2048);
  c.globalCompositeOperation='destination-in';
  const mask=surface(640,2048);
  // 2026-12-07: Blur the combined mask once, after stamping all leaf clusters.
  for(const [x,z,r] of [[-4,4,3.3],[4,8,4],[-4,15,3.7],[4,21,5],[-4,29,4]]){
    for(let j=0;j<87;j++){
      const a=random()*6.283,d=Math.sqrt(random())*r,s=(.35+random()*1.38)*64;
      mask.save();mask.translate(320+(x+Math.cos(a)*d)*64,2048-(z+Math.sin(a)*d)*64);
      mask.rotate(a);mask.globalAlpha=.24+random()*.35;
      mask.drawImage(leaf,-s/2,-s/2,s,s);mask.restore();
    }
  }
  mask.filter='none';mask.globalAlpha=.29;mask.fillStyle='black';
  for(let j=0;j<9500;j++){
    const x=random()*640,y=random()*2048;
    if(Math.sin(y*.037+x*.011)+Math.cos(x*.021-y*.014)<.62)continue;
    mask.beginPath();mask.ellipse(x,y,2+random()*4,1+random()*2,random()*3.14,0,6.284);mask.fill();
  }
  mask.filter='none';mask.globalAlpha=1;
  for(const x of [0,640]){
    const fade=mask.createLinearGradient(x,0,x===0?135:505,0);
    fade.addColorStop(0,'#0009');fade.addColorStop(1,'#0000');
    mask.fillStyle=fade;mask.fillRect(0,0,640,2048);
  }
  c.filter='blur(1px)';c.drawImage(mask.canvas,0,0);return c.canvas;
}

export function buildLane(T,image){
  const group=new T.Group();group.name='Lakóutca';
  let seed=17791;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const leaf=crown(image,random);
  const texture=source=>{
    const map=new T.Texture(source);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;map.needsUpdate=true;return map;
  };
  const photo=texture(image);
  // Batch all masonry, roofs, posts, ground and wires in one draw.
  function batch(map,options={},size=[1672,941]){
    const xyz=[],uv=[],rgb=[],indices=[];
    const face=(points,patch,tint=white)=>{
      const i=xyz.length/3;
      for(let k=0;k<4;k++){
        xyz.push(...points[k]);uv.push(patch[k][0]/size[0],1-patch[k][1]/size[1]);
        rgb.push(...(Array.isArray(tint[0])?tint[k]:tint));
      }
      indices.push(i,i+1,i+2,i,i+2,i+3);
    };
    face.finish=()=>{
      const geo=new T.BufferGeometry();geo.setIndex(indices);
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,rgb.length*3/xyz.length));
      group.add(new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,toneMapped:false,...options})));
    };
    return face;
  }
  const face=batch(photo),leaves=batch(texture(leaf),{alphaTest:.36},[1,1]);
  const flat=(l,r,a,b,y)=>[[l,y,a],[r,y,a],[r,y,b],[l,y,b]];
  const wall=(x,a,b,y,h)=>[[x,y,a],[x,y,b],[x,h,b],[x,h,a]];
  const cross=(z,a,b,y,h)=>[[a,y,z],[b,y,z],[b,h,z],[a,h,z]];
  function box(x,y,z,w,h,d,patch,tint=white){
    const l=x-w/2,r=x+w/2,a=z+d/2,b=z-d/2;
    face(wall(l,a,b,y,y+h),patch,tint);
    face(wall(r,a,b,y,y+h),patch,tint);
    face(cross(a,l,r,y,y+h),patch,tint.map(v=>v*.84));
    face(cross(b,l,r,y,y+h),patch,tint.map(v=>v*.65));
    face(flat(l,r,a,b,y+h),patch,tint);
  }
  function tube(a,b,r,s,patch,tint,n=8){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const axis=end.clone().sub(start).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const v=axis.clone().cross(u);
    const at=(p,d,k)=>p.clone().addScaledVector(u,d*Math.cos(k)).addScaledVector(v,d*Math.sin(k)).toArray();
    for(let j=0;j<n;j++){
      const t=j*2*Math.PI/n,q=(j+1)*2*Math.PI/n;
      face([at(start,r,t),at(start,r,q),at(end,s,q),at(end,s,t)],patch,tint.map(x=>x*(.84+.15*Math.cos(t))));
    }
  }
  function tiled(points,patch,n,m,tint=white){
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      face(corners.map(([x,y])=>bilinear(points,x/n,y/m)),corners.map(([x,y])=>bilinear(patch,x%2,y%2)),tint);
    }
  }
  function spray(x,y,z,w,h){
    for(let j=0;j<3;j++){
      const a=random()*Math.PI/2+j*Math.PI/3,d=Math.cos(a)*w/2,e=Math.sin(a)*w/2;
      const rise=(random()-.5)*h*.38,tilt=(random()-.5)*w*.65;
      const patch=rect(0,0,1,1);if(random()<.5)patch.reverse();
      leaves([[x-d,y-h/2,z-e],[x+d,y-h/2+rise,z+e],[x+d+tilt,y+h/2+rise,z+e],[x-d+tilt,y+h/2,z-e]],patch,shade(.65+random()*.52));
    }
  }
  function tree(x,z,h){
    const elbow=[x+.18,h*.47,z-.16];
    tube([x,-.05,z],elbow,h*.026,h*.016,bark,white);
    for(let j=0;j<9;j++){
      const a=j*2.4,d=h*(.13+random()*.16);
      const p=[x+d*Math.cos(a),h*(.62+random()*.29),z+d*Math.sin(a)];
      tube(elbow,p,h*.011,.025,bark,white,6);
      spray(...p,h*.37,h*.34);
      for(let k=0;k<11;k++){
        const t=random()*6.283,r=h*(.05+random()*.2);
        const tip=[p[0]+r*Math.cos(t),p[1]+h*(random()-.5)*.4,p[2]+r*Math.sin(t)];
        tube(p,tip,.034,.005,bark,shade(.82),4);
        spray(...tip,h*(.09+random()*.18),h*(.12+random()*.16));
      }
    }
  }

  // Alternate the rectified patch at shared edges. No windows, gates or
  // pedestrians from the source are projected onto the carriageway.
  const asphaltMap=texture(asphalt(image,random)),roadFace=batch(asphaltMap,{},[1,1]);
  for(let i=0;i<8;i++){
    const a=-i*4,b=a-4;
    const uv=i%2?rect(0,1,1,0):rect(0,0,1,1);
    const tone=z=>shade(.67+.16*Math.min(1,-z/5)+.04*Math.sin(z*1.5));
    roadFace(flat(-2.5,2.5,a,b,.005),uv,[tone(a),tone(a),tone(b),tone(b)]);
  }
  roadFace.finish();
  const blend=batch(asphaltMap,{transparent:true,depthWrite:false},[1,1]);
  blend([[-2.25,.006,4],[2.25,.006,4],[2.5,.006,0],[-2.5,.006,0]],
    rect(0,1,1,0),[[.67,.67,.67,0],[.67,.67,.67,0],[.67,.67,.67,1],[.67,.67,.67,1]]);
  blend.finish();
  for(const side of [-1,1]){
    tiled(flat(side*2.5,side*5,0,-32,0),grass,2,40,[.57,.62,.66]);
    for(let i=0;i<128;i++){
      const z=-i/4,w=.055+random()*.14;
      face(flat(side*2.5,side*(2.5+w),z,z-.25,.009),stone,shade(.36+random()*.22));
      if(side===1&&Math.abs(z+18)<1.45)continue;
      for(let j=0;j<13;j++){
        const x=side*(j<6?2.51+random()*.27:2.75+random()*2.15),b=z-random()*.25;
        const h=.018+random()**2*.087,w=.002+random()*.005;
        const lean=.038*Math.sin(j*13+z);
        face([[x-w,.001,b],[x+w,.001,b+.008],[x+lean,h,b],[x+lean-.001,h,b]],grass,shade(.19+random()*.47));
      }
    }
  }
  // A short paved apron aligns with the opening in the separate garden.
  for(let j=0;j<5;j++){
    const a=-16.48-j*.61;
    const uv=j%2?rect(0,1,1,0):rect(0,0,1,1);
    const slab=flat(2.49,5,a,a-.602,.014);
    face(slab,uv.map(([u,v])=>bilinear(road,v,u)),shade(.86));
  }
  for(const side of [-1,1])for(let i=0;i<100;i++){
    const x=2.52+random()*2.47,z=-18+side*(1.51+random()*.10),r=random()*.077;
    face(flat(x-r,x+r,z-r,z+r,.015),grass,shade(.53));
  }
  const shadeLayer=batch(texture(shadows(leaf,random)),{transparent:true,depthWrite:false,opacity:.72},[1,1]);
  shadeLayer(flat(-5,5,0,-32,.019),rect(0,0,1,1));shadeLayer.finish();

  function fence(x,a,b,tint){
    const side=Math.sign(x),n=Math.ceil((a-b)/2.22),step=(a-b)/n;
    for(let i=0;i<=n;i++){
      const z=a-i*step;
      const middle=side<0&&z< -10&&z> -23;
      const iron=side<0&&z>=-10;
      const gate=side<0?[2,8,12].includes(i):i===3;
      const height=middle?1.16:iron?1.28:1.54;
      const post=middle?brick:stone;
      const paint=middle?[.91,.57,.37]:iron?[.21,.19,.17]:tint;
      const panel=middle?bark:wood;
      box(x,0,z,.23,height,.23,post);
      box(x,height,z,.30,.075,.30,stone,shade(.72));
      if(i===n)break;
      if(!gate)tiled(wall(x,a-i*step,z-step,0,.32),post,4,1,shade(.77));
      const base=gate?.06:.31;
      for(const y of [base+.13,height-.25])box(x+side*.045,y,z-step/2,.055,.074,step,panel,paint);
      for(let j=1;j<15;j++){
        const h=height-.14+random()*.029+(gate?.17*Math.sin(j*Math.PI/15):0),p=z-j*step/15;
        box(x,base,p,.03,h-base,iron?.022:step/(middle?21:19),panel,paint.map(v=>v*(.8+random()*.22)));
      }
      if(gate){
        const mid=z-step/2;
        tiled(flat(x-side*2.5,x+side*1.2,mid+.8,mid-.8,.012),road,3,1,shade(.74));
        box(x-side*.045,.1,mid,.065,height-.1,.06,panel,paint);
        box(x-side*.092,.86,mid,.06,.05,.23,stone,shade(.25));
        box(x-side*.14,.91,z,.18,.29,.43,wood,shade(.58));
        box(x-side*.14,1.2,z,.22,.04,.47,bark,shade(.37));
        box(x-side*.238,1.11,z,.013,.028,.32,bark,shade(.09));
      }else if(middle||iron){
        for(let j=0;j<5;j++){
          const h=(iron?2.2:1.12)*(.8+.45*Math.sin(z*.5)+random()*.3);
          spray(x+side*.73,h*.46,z-(j+.5)*step/5,1.1,h);
        }
      }else spray(x+side*1.04,.98,z-step/2,1.85,2.1+random()*.9);
    }
  }
  function house(side,z,length,h,setback,tint,variant){
    const x=side*setback,back=x+side*6.6,a=z+length/2,b=z-length/2;
    const front=x-side*.26,rear=back+side*.26,ridge=(x+back)/2;
    const dim=tint.map(v=>v*.51),mid=tint.map(v=>v*.91);
    face(wall(x,a,b,0,.79),plaster,[dim,dim,mid,mid]);
    tiled(wall(x,a,b,.79,h-.41),plaster,5,2,mid);
    face(wall(x,a,b,h-.41,h),plaster,[mid,mid,dim,dim]);
    tiled(wall(x-side*.01,a,b,0,.35),stone,6,1,shade(.71));
    for(const [end,k] of [[a,.85],[b,.68]]){
      tiled(cross(end,x,back,0,h),plaster,4,3,tint.map(v=>v*k));
      if(!(side<0&&variant))face([[x,h,end],[back,h,end],[ridge,h+1.92,end],[ridge,h+1.92,end]],plaster,tint.map(v=>v*k));
      for(const d of [1.65,4.8])face(cross(end+(end===a?.012:-.012),x+side*d-.53,x+side*d+.53,1.03,2.51),pane,shade(k));
    }
    const hip=side<0&&variant?2.9:0;
    for(const edge of [front,rear]){
      const points=[[edge,h,a+.36],[edge,h,b-.36],[ridge,h+1.96,b-.36+hip],[ridge,h+1.96,a+.36-hip]];
      tiled(points,roof,4,5,variant?[.87,.65,.55]:[.7,.69,.66]);
      box(edge,h-.09,z,.11,.12,length+.74,stone,shade(.5));
    }
    if(hip)for(const sign of [-1,1]){
      const end=z+sign*(length/2+.36),tip=[ridge,h+1.96,end-sign*hip];
      tiled([[front,h,end],[rear,h,end],tip,tip],roof,4,4,shade(.59));
    }
    const chimney=ridge+side*.55;
    box(chimney,h+1,z+1,.56,1.79,.54,brick);box(chimney,h+2.79,z+1,.61,.09,.61,stone,shade(.39));
    for(const [i,d] of [-.32,0,.32].entries()){
      const at=z+d*length,entry=i===(variant?0:1),base=entry?.12:.95;
      const w=entry?.54:.62;
      box(x,base-.05,at,.14,2.57-base,w*2+.1,plaster,tint.map(v=>v*.72));
      face(wall(x-side*.076,at+w,at-w,base,2.49),entry?door:i?pane:sill,shade(side===1?.9:.75));
      box(x-side*.11,base-.07,at,.28,.075,w*2+.12,stone);
      if(!entry&&hip){
        for(const sign of [-1,1]){
          const shutter=at+sign*(w+.33);
          box(x+.087,base,shutter,.057,1.54,.59,wood,shade(.92));
          for(let j=0;j<16;j++)box(x+.121,base+.08+j*.089,shutter,.026,.022,.51,bark,shade(.35));
        }
        box(x+.19,base-.22,at,.25,.18,1.07,brick,shade(.79));
        for(let j=0;j<8;j++)spray(x+.22,base+.015,at-.43+j*.12,.34,.28);
      }
      if(entry&&hip){
        const l=at+1.18,r=at-1.18;
        tiled([[x+1.47,2.39,l],[x+1.47,2.39,r],[x,2.94,r],[x,2.94,l]],roof,1,2,shade(.88));
        box(x+1.42,2.26,at,.13,.13,2.38,bark);
        for(const p of [l-.12,r+.12]){
          box(x+1.39,0,p,.105,2.34,.105,bark);
          box(x+1.39,0,p,.23,.45,.23,brick);
        }
        box(x+.78,0,at,1.55,.095,2.36,stone);
        box(x+.13,1.93,at-.82,.21,.31,.15,bark,shade(.5));
      }
    }
    const down=x-side*.12;
    tube([down,.05,a-.18],[down,h,a-.18],.045,.045,stone,shade(.43));
  }
  for(const [side,a,b] of [[-1,0,-32],[1,0,-9],[1,-27,-32]]){
    tiled(flat(side*5,side*19,a,b,-.012),grass,8,Math.ceil(a-b),shade(.58));
    fence(side*5,a,b,side<0?[1.06,.78,.66]:[.96,1,.94]);
  }
  house(-1,-4.6,8,3.25,6.4,[1,.72,.42],false);
  house(-1,-16,9.6,3.55,7.8,[.87,.94,.94],true);
  house(-1,-27.6,7.5,2.89,6.1,[.96,.67,.51],false);
  house(1,-4.6,7.8,3.31,7.2,[.92,.92,.84],true);
  for(const [x,z,h] of [[-4.35,-9.7,8.4],[4.21,-7.1,8.9],[-4.41,-22.4,8.5],[5.8,-29.7,9.8]])tree(x,z,h);
  // A concrete utility pole and sagging cables give a continuous distance cue.
  for(const z of [-2,-30]){
    tube([-3.71,0,z],[-3.71,7.2,z],.14,.098,stone,shade(.86));
    box(-3.71,6.85,z,1.17,.071,.08,bark);
    for(const x of [-4.15,-3.27])box(x,6.91,z,.08,.16,.08,stone,shade(.43));
  }
  for(const x of [-4.15,-3.27]){
    const wire=t=>[x,7.04-.56*4*t*(1-t),-2-28*t];
    for(let i=0;i<16;i++)tube(wire(i/16),wire((i+1)/16),.011,.011,bark,shade(.21),4);
  }
  face.finish();leaves.finish();return group;
}
