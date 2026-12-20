// 2026-12-07: Measurements on the 1280 × 859 family-house photograph.
// Metres from the open gate. Hidden surfaces use samples from the same house.
export const houseWidth=18,houseDoor=[-1.55,-7.5],houseSight=[-.2,1.62,4.8];
export const houseImage='f4a3612e-c77b-4fd1-9948-d941e9f9f661';

export function buildHouse(T,image,room){
  const group=new T.Group();group.name='Családi ház';
  let seed=437;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const solid=[],leaves=[];
  // Baked light in the source. Multiply only where surfaces turn or meet.
  function face(points,rect,light=1,batch=solid){
    const [l,t,r,b]=rect,uv=Array.isArray(l)?rect:[[l,t],[r,t],[r,b],[l,b]];
    for(const i of [0,1,2,0,2,3]){
      const k=Array.isArray(light)?light[i]:light;
      batch.push(...points[i],uv[i][0]/1280,1-uv[i][1]/859,k,k,k);
    }
  }
  function wall(x,X,y,Y,z,uv,tone){
    face([[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]],uv,tone);
  }
  function floor(x,X,z,Z,y,uv,tone){
    face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],uv,tone);
  }
  function side(x,z,Z,y,Y,uv,tone){
    face([[x,Y,z],[x,Y,Z],[x,y,Z],[x,y,z]],uv,tone);
  }
  function block(x,X,y,Y,z,Z,uv,k=1){
    wall(x,X,y,Y,Z,uv,k);wall(x,X,y,Y,z,uv,k*.67);
    side(x,z,Z,y,Y,uv,k*.78);side(X,z,Z,y,Y,uv,k*.62);
    floor(x,X,z,Z,Y,uv,k*1.08);
  }
  const plaster=[368,327,464,400],stone=[279,423,335,660],cap=[280,401,353,411],
    timber=[484,329,506,448],brick=[12,631,251,683],
    green=[47,474,55,576],dark=[529,339,550,453];
  const bushes=[[-3,-6.75,1.32,1],[-3.94,-6.96,1.72,0],[.18,-6.79,1.22,0],
    [1.27,-7.13,1.36,0],[2.85,-6.87,1.84,0],[4.8,-6.95,2.21,0],
    [-6.7,-6.24,2.1,0],[-5.4,-6.97,.99,1],[6.55,-5.9,1.6,0]];
  for(let i=0;i<20;i++)bushes.push([i%2?8:-8,-1.1-i*.95,1.9+random()*1.3,0]);
  const shade=(x,z)=>{
    let k=.98+.09*Math.sin(x*1.8+z)*Math.cos(z*2.1);
    k*=1-.45*Math.exp(-((z+7.5)**2)/.52);
    k*=1-.38*Math.exp(-Math.max(0,-z)*3)*(Math.abs(x)>1.4?1:0);
    for(const [bx,bz,h] of bushes)k*=1-.72*Math.exp(-((x-bx)**2+(z-bz)**2)/(h*h*.31));
    k*=1-.62*Math.exp(-((Math.abs(x)-1.48-z*.18)**2)/.11)*Math.min(1,Math.max(0,z+2)*2);
    const canopy=Math.exp(-((x-3)**2+(z+1)**2)/12);
    k*=1-canopy*(.29+.17*Math.sin(x*7+z*3)*Math.cos(z*11));
    return k*(1-.34*Math.exp(-((x-6)**2+(z+2)**2)/11));
  };
  // Mirror adjacent grass patches so the edges join without a visible grid.
  const lawn=[753,520,828,557];
  for(let i=0;i<48;i++)for(let j=0;j<100;j++){
    const x=-9+i*.375,z=-20+j*.2,X=x+.375,Z=z+.2;
    const [l,t,r,b]=lawn;
    const mirror=n=>1-Math.abs((n%8)/4-1);
    const u=i=>l+(r-l)*mirror(i),v=j=>t+(b-t)*mirror(j);
    floor(x,X,z,Z,.012,[u(i),v(j),u(i+1),v(j+1)],
      [shade(x,z),shade(X,z),shade(X,Z),shade(x,Z)]);
  }
  // A gently curving strip of weathered slabs, ending at the raised landing.
  const path=t=>.47+1.05*Math.sin(Math.PI*t)*.57-2.02*(t*t*(3-2*t));
  for(let i=0;i<15;i++){
    const t=i/15,u=(i+1)/15,x=path(t),X=path(u),z=-6.68*t,Z=-6.68*u;
    const a=.53+.20*(1-t)**4,b=.53+.20*(1-u)**4;
    const points=(l,r,L,R,h)=>[[X+L,h,Z],[X+R,h,Z],[x+r,h,z],[x+l,h,z]];
    face(points(-a-.012,a+.012,-b-.012,b+.012,.019),[505,631,571,669],.56);
    for(const s of [-1,1]){
      const p=points(s<0?-a:.009,s<0?-.009:a,s<0?-b:.009,s<0?-.009:b,.026);
      p[0][2]+=.009;p[1][2]+=.009;
      const v=729+Math.floor(random()*14),q=426+Math.floor(random()*117);
      face(p,[q,v,q+28,v+21],(.71+random()*.19)*(.55+.45*shade(x,z)));
    }
  }
  // Small grass tufts break the hard edges of the paving.
  for(let i=0;i<1800;i++){
    const t=random(),z=-6.65*t,x=path(t)+(i%2?1:-1)*(.51+.20*(1-t)**4+random()**3*.55);
    const h=.018+random()*.075,lean=(random()-.5)*.06;
    face([[x+lean,h,z],[x+lean,h,z],[x+.012,.013,z],[x-.012,.013,z]],
      [731,530,744,551],[1.3,1.3,.42,.42]);
  }
  for(let i=0;i<3;i++)block(-2.34,-.76,.01,.095*(i+1),-7.64,-6.63-.28*i,[522,489,565,501],.84+i*.06);
  // Split at openings. The door and windows sit behind the plaster reveals.
  const z=-7.5,back=-14.6;
  const openings=[
    [-5.42,-4.22,1.15,2.6,[[210,289],[310,292],[310,412],[210,411]]],
    [-2.12,-.98,.27,2.43,[[474,308],[570,311],[569,485],[475,483]]],
    [.59,1.62,1.14,2.45,[[704,308],[782,311],[782,414],[705,412]]]
  ];
  const panel=(l,r,y,Y)=>{
    if(Y<=y)return;
    const k=l>=-.05 ? .56 : 1;
    const light=h=>k*(h<.48 ? .70 : h<=2.78 ? 1 : h<=2.98 ? 1-(h-2.78)*1.9 : .62-(h-2.98)*1.9);
    const cuts=[y,...[.46,.59,2.78,2.98].filter(a=>a>y&&a<Y),Y];
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      wall(l,r,a,b,z,b<=.46?[811,476,833,490]:plaster,[light(b),light(b),light(a),light(a)]);
    }
  };
  let start=-7.12;
  for(const [l,r,y,Y,uv] of openings){
    if(start<-.05&&l>-.05){panel(start,-.05,0,3.16);start=-.05;}
    panel(start,l,0,3.16);panel(l,r,0,y);panel(l,r,Y,3.16);
    const inset=y<1 ? .18 : .09;
    side(l,z-inset,z,y,Y,plaster,.62);side(r,z-inset,z,y,Y,plaster,.35);
    floor(l,r,z-inset,z,Y,plaster,.29);floor(l,r,z-inset,z,y,stone,.82);
    if(y<1){
      // The open leaf is in front of a dark vestibule.
      if(room){
        // 2026-12-07: The real entry room is visible through the recessed opening.
        const map=new T.Texture(room);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
        map.repeat.set(.38,.88);map.offset.set(.62,.015);
        const panel=new T.Mesh(new T.PlaneGeometry(3.6,3.6),new T.MeshBasicMaterial({map,color:0xb1a18b}));
        panel.position.set(-1.30,1.39,z-1.45);group.add(panel);
      }else wall(l,r,y,Y,z-.63,dark);
      side(l,z-.63,z-inset,y,Y,timber,.32);side(r,z-.63,z-inset,y,Y,timber,.28);
      floor(l,r,z-.63,z-inset,y,[538,445,555,477],.83);
      floor(l,r,z-.63,z-inset,Y,dark);
      wall(l,l+.59,y,Y,z-inset,[[474,308],[522,310],[522,483],[475,483]]);
      // Recess the panels and model a small latch at hand height.
      for(const [a,b,t,bottom] of [[1.81,2.21,326,357],[1.32,1.67,370,398],[.83,1.18,411,440],[.40,.68,452,473]]){
        const x=l+.077,X=l+.505,Z=z-inset+.016;
        wall(x,X,a,b,Z,[483,t,515,bottom],.93);
        floor(x,X,z-inset,Z,b,timber,1.6);
        floor(x,X,z-inset,Z,a,timber,.48);
        side(x,z-inset,Z,a,b,timber,1.32);
        side(X,z-inset,Z,a,b,timber,.47);
      }
      block(l+.508,l+.55,1.17,1.31,z-inset,z-inset+.015,cap,.59);
      block(l+.423,l+.536,1.267,1.292,z-inset+.012,z-inset+.062,cap,1.17);
      wall(r-.082,r,y,Y,z-inset,[562,317,569,477]);
      wall(l+.59,r-.082,Y-.09,Y,z-inset,[524,310,561,319]);
      side(l+.59,z-inset-.045,z-inset,y,Y,timber,.7);
    }else{
      wall(l,r,y,Y,z-inset,uv);
      block(l-.04,r+.04,y-.045,y,z-.1,z+.065,[217,405,265,411]);
    }
    start=r;
  }
  panel(start,3.18,0,3.16);
  for(const x of [-7.12,3.18]){
    side(x,back,z,0,3.16,plaster,x<0 ? .58 : .76);
    side(x,back,z,0,.42,brick,.6);
  }
  wall(-7.12,3.18,0,3.16,back,plaster,.63);
  // Pitched tile roof, timber soffits, gutter and a brick stack.
  const eave=3.17,ridge=5.95,L=-7.46,R=3.52,mid=-11.05;
  for(const edge of [-7.12,-14.98]){
    for(let i=0;i<3;i++){
      const l=L+(R-L)*i/3,r=L+(R-L)*(i+1)/3;
      face([[l,ridge,mid],[r,ridge,mid],[r,eave,edge],[l,eave,edge]],
        [[392,98],[691,122],[691,245],[392,232]],edge>mid?1:.72);
    }
    wall(L,R,eave-.12,eave,edge,[[71,224],[649,248],[649,260],[71,237]]);
    floor(L,R,Math.min(edge,mid),Math.max(edge,mid),eave-.1,timber,.32);
  }
  for(const x of [L,R]){
    face([[x,ridge,mid],[x,ridge,mid],[x,eave-.1,-7.12],[x,eave-.1,-14.98]],plaster,.62);
    side(x,-14.98,-7.12,eave-.11,eave,timber,.55);
  }
  block(L,R,ridge-.04,ridge+.035,mid-.055,mid+.055,[125,64,205,77]);
  block(-5.02,-4.47,4.5,6.51,-10.83,-10.37,[312,45,341,99]);
  block(-5.09,-4.40,6.51,6.64,-10.89,-10.31,cap,.55);
  // Open picket gates rotate into the garden around their stone piers.
  function rail(origin,axis,length,gate){
    const at=(u,h,v=0)=>[origin[0]+axis[0]*u-axis[1]*v,h,origin[1]+axis[1]*u+axis[0]*v];
    function bar(a,b,h,H,d,k){
      for(const v of [-d,d])face([at(a,H,v),at(b,H,v),at(b,h,v),at(a,h,v)],green,k);
      for(const u of [a,b])face([at(u,H,-d),at(u,H,d),at(u,h,d),at(u,h,-d)],green,k*.69);
      face([at(a,H,-d),at(b,H,-d),at(b,H,d),at(a,H,d)],green,k*1.7);
    }
    const n=Math.round(length/.106);
    for(let i=0;i<n;i++){
      const x=length*(i+.5)/n,k=.73+.46*random();
      bar(x-.024,x+.024,gate ? .10 : .39,1.42,.018,k);
      if(!gate)face([at(x,1.46,.019),at(x,1.46,.019),at(x+.024,1.42,.019),at(x-.024,1.42,.019)],green,k);
    }
    for(const h of gate?[.09,1.39]:[.54,1.22])bar(0,length,h,h+.054,.03,1);
    if(gate)for(const u of [0,length])bar(u-.023,u+.023,.08,1.45,.035,.88);
  }
  for(const s of [-1,1]){
    const x=s*1.76;
    block(x-.202,x+.202,0,1.51,-.38,0,[274,415,347,706]);
    block(x-.247,x+.247,1.51,1.58,-.425,.045,cap);
    const corners=[[x-.247,1.58,-.425],[x+.247,1.58,-.425],[x+.247,1.58,.045],[x-.247,1.58,.045]];
    for(let i=0;i<4;i++)face([[x,1.63,-.19],[x,1.63,-.19],corners[(i+1)%4],corners[i]],cap);
    rail([s*1.49,-.08],[-s*.18,-.984],1.46,true);
    rail([s*1.94,-.16],[s,0],7.06,false);
    for(let i=0;i<6;i++){
      const a=s*(1.94+i*7.06/6),b=a+s*7.06/6;
      block(Math.min(a,b),Math.max(a,b),0,.40,-.31,-.015,brick,.90);
    }
  }
  // Crossed clusters retain the photograph's leaf silhouettes from oblique views.
  function crown(x,y,z,w,h,flowers=false){
    for(let j=0;j<5;j++){
      const a=j*Math.PI/5+random()*.48,dx=Math.cos(a)*w*.52,dz=Math.sin(a)*w*.52;
      const u=x+(random()-.5)*w*.18,v=z+(random()-.5)*w*.18;
      const top=y+h*(.94+.12*random()),lean=(random()-.5)*w*.22;
      const rect=flowers?[425,429,519,543]:j%2?[800,211,1008,419]:[901,0,1109,208];
      face([[u-dx+lean,top,v-dz],[u+dx+lean,top,v+dz],[u+dx,y,v+dz],[u-dx,y,v-dz]],
        rect,[1.06,1.06,.61,.61],leaves);
    }
  }
  for(const [x,z,h,flower] of bushes){
    crown(x,.015,z,h*1.16,h*.92);
    if(flower)crown(x+.18,.02,z+.35,h*.92,h*.77,true);
  }
  for(const [x,z,h] of [[4.9,-6,4.1],[7.66,-2.44,7.7],[-7.92,-4,5.3],[-6,-17,9],[-2,-18,8],[3,-18,10],[7,-16,7]]){
    const r=h*.024;
    block(x-r,x+r,.01,h*.64,z-r,z+r,[1227,149,1249,197],.55);
    for(let i=0;i<9;i++){
      const a=i*2.4,d=i===8?0:h*(.12+.08*random());
      crown(x+Math.cos(a)*d,h*(i===8 ? .63 : .36+.19*random()),z+Math.sin(a)*d,h*.50,h*.48);
    }
  }
  function foliageAtlas(){
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=859;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,1280,859);
    const data=ctx.getImageData(0,0,1280,859),p=data.data;
    for(let i=3;i<p.length;i+=4)p[i]=0;
    for(const [l,t,r,b,flowers] of [[425,429,519,543,true],[800,211,1008,419,false],[901,0,1109,208,false]]){
      for(let y=t;y<b;y++)for(let x=l;x<r;x++){
        const i=(y*1280+x)*4,R=p[i],G=p[i+1],B=p[i+2];
        const u=(x-l)/(r-l)*2-1,v=(y-t)/(b-t)*2-1;
        const radius=u*u+v*v+.12*Math.sin(x*.38)*Math.cos(y*.28)+.14*Math.sin(x*.13+y*.2)+.08*Math.sin(x*.69+y*.26)*Math.cos(y*.83)+.09*Math.sin(x*.21-y*.75)*Math.cos(x*.42);
        const leaf=G>B*1.09&&G>R*.92||G<35&&B<37;
        const bloom=flowers&&R>186&&G>185&&B>168&&y>463&&y<523&&x<493;
        p[i+3]=radius<.81&&(leaf||bloom)?255:0;
      }
    }
    ctx.putImageData(data,0,0);return canvas;
  }
  function mesh(vertices,source,foliage){
    const texture=new T.Texture(source);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;
    const geometry=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(vertices),8);
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
    geometry.setAttribute('uv',new T.InterleavedBufferAttribute(data,2,3));
    geometry.setAttribute('color',new T.InterleavedBufferAttribute(data,3,5));
    const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,vertexColors:true,
      alphaTest:foliage ? .36 : 0,toneMapped:false});
    const object=new T.Mesh(geometry,material);object.name=foliage?'Kert':'Ház és kapu';group.add(object);
  }
  mesh(solid,image,false);
  if(typeof document!=='undefined')mesh(leaves,foliageAtlas(),true);
  return group;
}
