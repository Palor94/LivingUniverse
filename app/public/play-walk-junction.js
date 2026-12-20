// 2026-12-07. Metres, Y up. Pixel coordinates refer to corner-street.jpg.
// The side walls and ground outside the photograph are inferred continuations.
export const junctionSight=[0,1.72,29];
export const pubDoor=[-5.75,16.7];
export const garageDoor=[7.6,19.6];

export function buildJunction(T,image,laneImage=null){
  const group=new T.Group();group.name='Utcasarok';
  const clamp=t=>Math.min(1,Math.max(0,t)),mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const fold=(x,n)=>n-Math.abs(((x%(2*n))+2*n)%(2*n)-n);
  const texture=src=>{
    const t=src===image?new T.Texture(src):new T.CanvasTexture(src);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;
  };
  const photo=texture(image);
  const batches=new Map();
  function surface(name,fn,nu=1,nv=1,map=photo,tone=1){
    const key=name+'-'+map.uuid;
    if(!batches.has(key))batches.set(key,{name,map,p:[],uv:[],c:[],ix:[]});
    const {p,uv,c,ix}=batches.get(key),base=p.length/3;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const [x,y,z,s,t,value=tone,alpha=1]=fn(i/nu,j/nv);
      p.push(x,y,z);uv.push(s/1536,1-t/1024);c.push(value,value,value,alpha);
      if(i<nu&&j<nv){
        const a=base+j*(nu+1)+i;
        ix.push(a,a+nu+1,a+1,a+1,a+nu+1,a+nu+2);
      }
    }
  }
  // Quads are ordered top left, top right, bottom right, bottom left.
  const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
  const bilerp=(q,u,v)=>lerp(lerp(q[0],q[1],u),lerp(q[3],q[2],u),v);
  function quad(name,q,pix,map=photo,tone=1){
    surface(name,(u,v)=>[...bilerp(q,u,v),...bilerp(pix,u,v)],2,2,map,tone);
  }
  function wall(name,x,z,X,Z,h,uv,map=photo,tone=1,base=0){
    quad(name,[[x,h,z],[X,h,Z],[X,base,Z],[x,base,z]],uv,map,tone);
  }
  const screen=(x,y,z)=>[705+855*x/(29-z),415+855*(1.72-y)/(29-z)];
  function projected(name,q,map=photo,tone=1){
    surface(name,(u,v)=>{const p=bilerp(q,u,v);return [...p,...screen(...p)];},14,12,map,tone);
  }
  // Project the baked shadows back onto the intersection. Fold only bare
  // asphalt beyond the lens so the buildings cannot repeat across the road.
  surface('Aszfalt',(u,v)=>{
    const x=mix(-36,36,u),z=mix(15.6,48,v);
    return [x,-.003,z,110+fold(x*84+700,1320),709+fold((z-26)*83,311)];
  },176,100);
  surface('Kereszteződés',(u,v)=>{
    const x=mix(-36,36,u),z=mix(15.6,48,v),d=Math.max(2.6,29-z);
    const sx=705+855*x/d,sy=415+1470/Math.max(2.41,29-z);
    const curb=x<0?525:mix(527,600,clamp((x-1.3)/9));
    const a=clamp(Math.max((sy-805)/205,(-sx-10)/125,(sx-1520)/115,(z-25.8)/.7));
    const X=fold(sx,1535),Y=Math.max(curb,Math.min(1023,sy));
    return [x,0,z,X,Y,1,1-a];
  },288,130);
  // The narrow street mouth gradually meets the wider lane section.
  const verge=z=>mix(2.5,1.38,z/15.6);
  surface('Bekötőút',(u,v)=>{
    const z=v*15.6,y=415+1470/(29-z),a=(y-442)/83;
    return [mix(-1,1,u)*verge(z),0,z,mix(705-90*a,725+66*a,u),y];
  },18,48);
  // Continue the same short grass across the join. The narrow photograph
  // sliver beside the original road would stretch when viewed from the side.
  const grass=document.createElement('canvas');grass.width=76;grass.height=32;
  const turf=grass.getContext('2d');
  if(laneImage)turf.drawImage(laneImage,920,564,76,32,0,0,76,32);
  else turf.drawImage(image,969,568,31,12,0,0,76,32);
  const grassMap=texture(grass);
  for(const side of [-1,1]){
    surface('Padka',(u,v)=>{
      const z=v*15.6,x=mix(verge(z),15,u);
      const tone=.61+.045*Math.sin(x*2.4+z*1.8)+.042*Math.sin(x*3.3-z*2.8);
      return [side*x,0,z,fold(u*10,1)*1536,fold(v*20,1)*1024,tone];
    },60,80,grassMap);
    for(let i=0;i<200;i++){
      const z=i*15.6/200,x=side*(verge(z)+.023+.08*(1+Math.sin(i*59)));
      const h=.03+.02*Math.sin(i*31.22);
      quad('Fű',[[x,h,z],[x+.006,h,z],[x+.045,.001,z+.025],[x-.04,.001,z-.025]],rect(80,160,1400,890),grassMap,.53);
    }
  }

  // Remove the lime trunk from the wall behind the independent tree.
  function plate(){
    const c=document.createElement('canvas');c.width=1536;c.height=1024;
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,1536,1024);return g;
  }
  const clean=plate();
  clean.drawImage(image,14*image.width/1536,315*image.height/1024,72*image.width/1536,211*image.height/1024,104,315,99,211);
  clean.drawImage(image,411,387,44,136,97,385,112,141);
  const plaster=texture(clean.canvas);
  // Keep the bicycle on the street façade. Continue just the ochre wall
  // and its dark plinth underneath each side window.
  const sideWall=(x,z,X,Z,tone)=>{
    wall('Oldalfal',x,z,X,Z,py(296),rect(431,311,552,454),photo,tone,py(454));
    wall('Oldalfal',x,z,X,Z,py(454),rect(421,452,447,483),photo,tone,py(484));
    wall('Oldalfal',x,z,X,Z,py(484),rect(398,488,440,519),photo,tone);
  };
  // Fine road grain remains visible at eye level near the mouth of the lane.
  for(let i=0;i<4;i++){
    const a=i*3.9,b=a+3.9;
    const l=i%2?896:381,r=i%2?381:896;
    surface('Útfelület',(u,v)=>{
      const z=mix(a,b,v);
      return [mix(-1,1,u)*verge(z),.001,z,mix(l,r,u),mix(i%2?1016:736,i%2?736:1016,v),1.15,clamp((15.6-z)/3)];
    },4,12);
  }
  // The pavement extends behind the chairs, which are already on the wall.
  for(let i=0;i<9;i++){
    const x=-12+i;
    quad('Járda',[[x,.014,15.61],[x+1,.014,15.61],[x+1,.014,17.07],[x,.014,17.07]],rect(306,540,387,554));
  }
  const P='Kocsma',G='Szerelőműhely',S='Oldalutcák';
  const pub=(a,b,c,d,z=15.6,map=plaster)=>{
    const x=s=>(s-705)*13.4/855,y=t=>1.72+(415-t)*13.4/855;
    wall(P,x(a),z,x(c),z,y(b),rect(a,b,c,d),map,1,y(d));
  };
  pub(0,296,282,526);pub(385,296,564,526);pub(282,296,385,351);
  // The pub entrance is recessed, with a visible threshold and timber reveals.
  const px=s=>(s-705)*13.4/855;
  const py=t=>1.72+(415-t)*13.4/855;
  const jamb=rect(379,363,385,502);
  for(const s of [282,385])wall(P,px(s),15.61,px(s),14.84,py(351),jamb,photo,.72);
  quad(P,[[px(282),py(351),15.6],[px(385),py(351),15.6],[px(385),py(351),14.84],[px(282),py(351),14.84]],jamb);
  quad(P,[[px(282),0,14.84],[px(385),0,14.84],[px(385),0,15.6],[px(282),0,15.6]],rect(365,541,421,554));
  pub(282,351,385,519,14.84,photo);
  wall(P,-14,15.6,px(0),15.6,py(296),rect(524,344,555,524));
  for(let i=0;i<3;i++){
    const z=15.6-3.2*i;
    sideWall(px(564),z,px(564),z-3.2,.84);
  }
  for(let i=0;i<4;i++)sideWall(px(564)-i*2.95,6,px(564)-(i+1)*2.95,6,.71);
  const tile=rect(1430,155,1533,198);
  quad(P,[[-14,5.9,10.8],[-2.12,5.9,10.8],[-2.12,py(296),15.72],[-14,py(296),15.72]],tile);
  quad(P,[[-14,5.9,10.8],[-2.12,5.9,10.8],[-2.12,py(296),5.88],[-14,py(296),5.88]],tile);
  quad(P,[[px(564),5.9,10.8],[px(564),5.9,10.8],[px(564),py(296),6],[px(564),py(296),15.6]],rect(412,384,453,461));
  wall(P,-14,15.74,-2.12,15.74,py(289),rect(283,283,400,296),photo,1,py(302));

  // The garage has an open bay, recessed car, folded doors and a pitched roof.
  const gx=s=>(s-705)*10.7/855,gy=t=>1.72+(415-t)*10.7/855;
  const front=18.3,left=gx(1111),right=gx(1456),eave=gy(315),ridge=gy(132);
  projected(G,[[left,eave,front],[right,eave,front],[right,gy(304),front],[left,gy(323),front]]);
  const high=gx(1320);
  for(const [a,b] of [[left,high],[high,14]]){
    const ya=a===high?ridge:eave,yb=b===high?ridge:eave;
    if(b===high)projected(G,[[a,ya,front],[b,yb,front],[b,eave,front],[a,eave,front]]);
    else quad(G,[[a,ya,front],[b,yb,front],[b,eave,front],[a,eave,front]],[[1320,132],[1111,315],[1111,315],[1320,315]]);
    quad(G,[[a,ya,6],[b,yb,6],[b,yb,front],[a,ya,front]],tile);
  }
  wall(G,right,front,14,front,eave,rect(1114,322,1210,550));
  wall(G,left,front,left,6,eave,rect(1049,375,1107,437),photo,.85);
  wall(G,left,6,14,6,eave,rect(1018,363,1103,462));
  const bay=gx(1218),back=17.8;
  wall(G,left,front,bay,front,eave,rect(1114,322,1211,549));
  wall(G,bay,front,bay,back,eave,rect(1220,321,1265,540),photo,.65);
  wall(G,right,front,right,back,eave,rect(1225,364,1266,527),photo,.6);
  quad(G,[[bay,eave,front],[right,eave,front],[right,eave,back],[bay,eave,back]],rect(1224,318,1449,348));
  quad(G,[[bay,.012,front],[right,.012,front],[right,.012,back],[bay,.012,back]],rect(1219,565,1452,598));
  wall(G,bay,back,right,back,eave,rect(1220,312,1454,555));
  wall(G,right,front,right+.69,front+.45,eave,[[1456,306],[1526,293],[1518,589],[1455,574]]);
  wall(G,bay,front+.01,bay-1.13,front+.12,eave,rect(1114,322,1211,549));
  wall(G,bay,front+.013,right,front+.013,eave+.12,rect(1212,297,1458,314),photo,1,eave-.04);
  // Service yard and the wire fence between the street and garage.
  wall(S,2.22,17.35,left,17.35,3.18,[[869,306],[1109,314],[1109,552],[869,536]]);
  wall(S,2.22,17.35,2.22,15.2,1.65,rect(879,408,992,535));
  for(const z of [2,5,8,11,14]){
    const x=2.82+Math.max(0,7.3-z)*2.76/7.3;
    wall(S,x,z+1.53,x+Math.max(0,Math.min(1.18,(8-z)*.38)),z-1.53,1.52,rect(897,305,1000,407),photo,.72);
  }
  wall(S,2.03,17.55,2.03,17.32,6.9,rect(847,30,859,525));
  wall(S,1.94,17.55,2.12,17.55,6.9,rect(846,30,861,528));
  // A run of individual uprights keeps the old fence legible at walking distance.
  for(const side of [-1,1]){
    const edge=z=>side*((side>0?2.16:2.10)+Math.max(0,7.3-z)*2.76/7.3);
    for(let i=0;i<61;i++){
      const z=i*.25,h=(side>0?1.65:1.25)+.03*Math.sin(i*2.7);
      wall(S,edge(z),z,edge(z+.237),z+.237,h,rect(1119+(i%5)*16,337,1134+(i%5)*16,526),photo,.33);
    }
    for(const y of [.22,1.02])for(const [z,Z] of [[0,7.3],[7.3,15.26]]){
      wall(S,edge(z)-side*.013,z,edge(Z)-side*.013,Z,y,rect(1130,436,1200,443),photo,.30,y-.05);
    }
  }
  for(const z of [2,5,8,11,14]){
    const x=2.22+Math.max(0,7.3-z)*2.76/7.3;
    wall(S,x-.035,z,x+.035,z,2.05,rect(981,413,991,533));
  }

  // Isolate the tree silhouette, preserving small sky holes between leaves.
  const cut=plate(),pixels=cut.getImageData(0,0,1536,1024),p=pixels.data;
  for(let y=0;y<1024;y++)for(let x=0;x<1536;x++){
    const i=(y*1536+x)*4,r=p[i],g=p[i+1],b=p[i+2];
    const trunk=y>185&&y<546&&Math.abs(x-(165+(y<320?(320-y)*.12:0)))<(y>511?28+(y-511)*.79:26);
    const leaf=y<369&&x<754&&y<335+27*Math.sin(x*.037)&&g>b*1.25&&g>r*.73&&!(r>140&&g<r*.87)
      &&(x<577||y<307)&&(y<286||g>r*.86);
    p[i+3]=trunk||leaf?255:0;
  }
  cut.putImageData(pixels,0,0);
  const tree=texture(cut.canvas);
  // A separate irregular crown mask prevents rectangular cards at grazing angles.
  const crown=plate(),canopy=crown.getImageData(0,0,1536,1024),q=canopy.data;
  for(let y=0;y<380;y++)for(let x=0;x<575;x++){
    const i=(1536*y+x)*4,r=q[i],g=q[i+1],b=q[i+2];
    const edge=.83+.066*Math.sin(x*.071+y*.021)+.052*Math.sin(y*.13-x*.02)+.045*(g-r*.65)/140;
    const inside=Math.hypot((x-286)/286,(y-140)/140)<edge+.025*Math.sin(x*.29)*Math.cos(y*.19)+.015*Math.sin(y*.58);
    q[i+3]=inside&&g>b*1.1&&g>r*.63?255:0;
  }
  crown.putImageData(canopy,0,0);
  const leaves=texture(crown.canvas);
  const tx=s=>(s-705)*11.4/855,ty=t=>1.72+(415-t)*11.4/855;
  wall('Lomb',tx(0),17.6,tx(754),17.6,ty(0),rect(0,0,754,546),tree,1,0);
  wall('Lomb',tx(754)+1,17.59,tx(0)-1,17.59,ty(0)*2,rect(572,280,0,0),leaves,.89,ty(0)-2.3);
  wall('Lomb',tx(167),15.42,tx(167),19.78,ty(0),rect(5,0,331,546),tree,.87,0);
  for(const [x,z,h,w] of [[1.1,13,4.1,4.5],[.8,9,4.8,4.3],[1.9,5,4.4,4.8]]){
    wall('Lomb',x+1.7,z-w/2,x+1.7,z+w/2,h,rect(0,0,572,280),leaves,.8,.2);
  }
  for(const [x,z,h,w] of [[4.6,12,6,6],[5.2,7,5.4,6],[-6.2,3,5.8,6],[-12,12,7,11],[12,11,7,9]]){
    wall('Fatörzs',x-.12,z,x+.12,z,h*.62,rect(153,294,177,526),photo,.72);
    for(const angle of [0,.99,2.06]){
      const a=w*Math.cos(angle)/2,b=w*Math.sin(angle)/2;
      wall('Lomb',x-a,z-b,x+a,z+b,h,rect(0,0,572,280),leaves,.86,.02);
      wall('Lomb',x-a,z-b,x+a,z+b,h*1.32,rect(572,280,0,0),leaves,.83,h*.4);
      wall('Lomb',x-a*.93,z-b*.93,x+a*.93,z+b*.93,h*.62,rect(572,260,0,0),leaves,.75,.15);
    }
  }
  for(const {name,map,p,uv,c,ix} of batches.values()){
    const geo=new T.BufferGeometry();
    for(const [key,data,n] of [['position',p,3],['uv',uv,2],['color',c,4]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
    geo.setIndex(ix);
    const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,toneMapped:false,alphaTest:map===tree||map===leaves ? .45 : 0,transparent:name==='Kereszteződés'||name==='Útfelület',depthWrite:name!=='Kereszteződés'&&name!=='Útfelület'});
    const mesh=new T.Mesh(geo,mat);mesh.name=name;group.add(mesh);
  }
  return group;
}
