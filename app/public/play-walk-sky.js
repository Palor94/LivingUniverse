// 2026-12-07: Extend the distant tree line with pixels from the local crossroads.
export function surroundings(T,street,cross){
  const group=new T.Group();
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');}
  function texture(ctx){
    const map=new T.CanvasTexture(ctx.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  function crop(img,x,y,w,h){
    const ctx=canvas(768,Math.max(1,Math.round(768*h*img.height/(w*img.width))));
    ctx.drawImage(img,x*img.width,y*img.height,w*img.width,h*img.height,0,0,ctx.canvas.width,ctx.canvas.height);
    return ctx;
  }
  const sky=canvas(2048,1024),grad=sky.createLinearGradient(0,0,0,540);
  grad.addColorStop(0,'#527eb2');grad.addColorStop(.67,'#90bee7');grad.addColorStop(1,'#fff4df');
  sky.fillStyle=grad;sky.fillRect(0,0,2048,1024);
  if(cross){
    const clouds=crop(cross,.8,.005,.198,.222),ctx=clouds;
    ctx.globalCompositeOperation='destination-in';
    const mask=ctx.createRadialGradient(384,175,0,384,175,220);
    mask.addColorStop(0,'white');mask.addColorStop(1,'transparent');ctx.fillStyle=mask;ctx.fillRect(0,0,768,ctx.canvas.height);
    for(let i=0;i<7;i++){
      sky.globalAlpha=.56;sky.drawImage(ctx.canvas,295*i-120,270+55*Math.sin(i*3),470,190);
    }
  }
  const dome=new T.Mesh(new T.SphereGeometry(180,48,24),new T.MeshBasicMaterial({map:texture(sky),side:T.BackSide,fog:false}));
  group.add(dome);
  function plane(map,w,h,x,y,z,angle,opts={}){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide,...opts}));
    mesh.rotation.y=angle;mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  const asphalt=texture(crop(street,.31,.76,.34,.2));
  asphalt.wrapS=asphalt.wrapT=T.MirroredRepeatWrapping;asphalt.repeat.set(20,30);
  plane(asphalt,170,170,0,-.09,0,0).rotation.x=-Math.PI/2;
  if(!cross)return group;
  // The photographed skyline supplies irregular leaf silhouettes and gaps.
  function cut(x,y,w,h){
    const ctx=crop(cross,x,y,w,h),pixels=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height),a=pixels.data;
    for(let i=0;i<a.length;i+=4){
      const row=i/4/ctx.canvas.width/ctx.canvas.height,u=(i/4%ctx.canvas.width)/ctx.canvas.width;
      const edge=Math.min(u,1-u),ripple=.012*Math.sin(u*131)+.01*Math.cos(u*351);
      if(edge<.035+.21*Math.pow(1-row,2)+ripple)a[i+3]=0;
      if(row<.78&&(a[i+2]>a[i+1]-4||Math.min(a[i],a[i+1],a[i+2])>178))a[i+3]=0;
      if(row<.14+ripple)a[i+3]=0;
    }
    ctx.putImageData(pixels,0,0);return texture(ctx);
  }
  const trees=[cut(.003,.155,.30,.35),cut(.78,.145,.219,.465)];
  const alk={alphaTest:.41};
  for(let i=0;i<34;i++){
    const a=i*2*Math.PI/34,h=14+6*Math.sin(i*4.91);
    plane(trees[i%2],27,h,69*Math.sin(a),h/2-.35,69*Math.cos(a),a,alk);
  }
  for(const [x,z,h,angle] of [[-13,-29,14,1],[-15,-12,16,1.7],[17,-34,12,-1],[29,-18,18,-1.5],[24,-8,14,-1.7],[25,4,18,-1.4],[-22,10,19,1.6],[-16,36,12,.6],[18,39,15,-.6],[-18,-42,12,0],[19,-43,10,-.5]]){
    plane(trees[h%2],h*1.8,h,x,h/2-.18,z,angle,alk);
  }
  // The far end of the cross street uses the actual village street photograph.
  const far=crop(cross,0,0,1,.60),pixels=far.getImageData(0,0,far.canvas.width,far.canvas.height);
  const data=pixels.data;
  for(let x=0;x<far.canvas.width;x++){
    let top=far.canvas.height*.75;
    for(let y=0;y<top;y++){
      const i=(y*far.canvas.width+x)*4;
      if(data[i+1]>data[i+2]+12&&data[i+1]>data[i]+3)top=y;
    }
    for(let y=0;y<far.canvas.height;y++){
      const i=(y*far.canvas.width+x)*4;
      if(y<top||y<far.canvas.height*.68&&data[i+2]>data[i+1]+4)data[i+3]=0;
    }
  }
  far.putImageData(pixels,0,0);
  const horizon=texture(far);
  plane(horizon,76,21.65,0,7.05,52,Math.PI,alk);
  plane(horizon,51,14.53,0,4.84,-47,0,alk);
  return group;
}

// 2026-12-07: One projected canopy shadow continues across the verge, gate and walls.
export function gardenLight(T,roots){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024);
  let seed=9871;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  ctx.fillStyle='rgba(0,0,0,.46)';
  for(const [x,z,r] of [[4,-23,5],[7,-14,3.5],[13,-24,4.7],[-6,-16,4],[-4,-4,3],[2,-29,4],[1,1,3]]){
    for(let i=0;i<92;i++){
      const a=rand()*6.28,d=Math.sqrt(rand())*r,u=x+d*Math.cos(a),v=z+d*Math.sin(a);
      for(let j=0;j<38;j++){
        const b=rand()*6.28,s=rand()*.85;
        ctx.beginPath();ctx.ellipse((u+16+s*Math.cos(b))*25.6,(v+32+s*Math.sin(b))*25.6,1+rand()*5,1+rand()*2,b,0,6.29);ctx.fill();
      }
    }
  }
  const soft=document.createElement('canvas');soft.width=soft.height=1024;
  const blur=soft.getContext('2d');blur.filter='blur(1.8px)';blur.drawImage(c,0,0);
  const shade=new T.CanvasTexture(soft);
  for(const root of roots)root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const m=mesh.material;
    m.canopy=shade;
    m.onBeforeCompile=shader=>{
      shader.uniforms.canopy={value:shade};
      shader.vertexShader='varying vec3 gardenPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ngardenPos=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='uniform sampler2D canopy; varying vec3 gardenPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvGarden=(gardenPos.xz+vec2(16.,32.)+gardenPos.y*vec2(.65,.32))/40.;
        float shadeGarden=texture2D(canopy,vec2(uvGarden.x,1.-uvGarden.y)).r;
        float lightGarden=mix(shadeGarden,1.,smoothstep(3.,7.,gardenPos.y));
        diffuseColor.rgb*=mix(vec3(.43,.52,.65),vec3(1.06,1.02,.96),lightGarden);
        float verge=abs(abs(gardenPos.x)-5.);
        float gate=smoothstep(.95,1.65,abs(gardenPos.z+18.));
        float wall=abs(gardenPos.x-12.5);
        float contact=exp(-verge*3.)*gate+exp(-wall*3.)*step(-24.,gardenPos.z)*step(gardenPos.z,-12.);
        diffuseColor.rgb*=1.-.42*contact*exp(-max(0.,gardenPos.y)*4.);
      `);
    };
  });
}
