// Project a relief surface beneath the accessible SVG destinations.
// The camera follows the SVG transform even in the middle of a pinch or flight.
import * as T from './three.module.min.js';
import {tracks} from './map-paths.js';

const vertexShader=`
varying vec2 v;
uniform vec2 lean;
varying vec2 ground;
void main(){
  v=uv;
  vec3 summit=position;
  summit.xy+=lean*position.z;
  ground=summit.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(summit,1.);
}
`;
const fragmentShader=`
uniform sampler2D plate;
uniform vec2 focus,drift;
uniform float reveal; uniform vec2 radius;
varying vec2 ground;
uniform vec2 pixel;
uniform float seconds,day,town;
varying vec2 v;
float hashCell(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 r=vec4(hashCell(a),hashCell(a+vec2(1.,0.)),hashCell(a+vec2(0.,1.)),hashCell(a+1.));
  return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
}
void main(){
  vec3 c=texture2D(plate,v).rgb;
  vec2 p=v/pixel;
  float t=seconds;
  // Keep roofs, roads and shore edges fixed. Only move textured foliage
  // highlights and low-contrast blue-green water by a fraction of a texel.
  float green=smoothstep(.012,.09,c.g-c.b)*smoothstep(-.04,.045,c.g-c.r);
  float blue=smoothstep(.012,.08,min(c.g,c.b)-c.r);
  float wind=sin(p.x*.036+p.y*.051+t*1.6)+.55*sin(p.x*.14-p.y*.09+t*2.2);
  float wave=sin(p.y*1.23+sin(p.x*.16+t)+t*1.8)+sin(p.y*.47-p.x*.07-t*1.4);
  vec2 d=vec2(.32,.13)*wind*green+vec2(.12,.21)*wave*blue;
  vec3 surface=texture2D(plate,v+pixel*d*day).rgb;
  float glint=pow(max(0.,wave*.5),7.)*blue*mix(.32,1.,day);
  vec2 q=v*vec2(6.,4.)+vec2(-.022,.009)*t;
  float sky=noise(q)*.74+noise(q*2.6)*.26;
  float shade=smoothstep(.27,.78,sky);
  surface*=mix(vec3(1.045,1.036,1.018),vec3(.82,.87,.94),shade*day);
  surface+=glint*.066;
  if(town<.5){
    // Wind moves high mist faster than the hills below. Keep the shoreline fixed.
    vec2 air=v*vec2(8.,4.5)+drift+vec2(-.035,.011)*t;
    float cloud=noise(air)*.54+noise(air*2.17)*.27+noise(air*5.23)*.13+noise(air*12.1)*.06;
    float mist=smoothstep(.63,.85,cloud)*(.055+.075*day);
    surface=mix(surface,mix(vec3(.09,.13,.19),vec3(.92,.93,.94),day),mist);
    if(reveal>.001){
      vec2 local=(ground-focus)/radius;
      float edge=length(local)+.32*(noise(local*4.)-.5)+.13*(noise(local*9.)-.5);
      float light=1.-smoothstep(.35,1.6,edge);
      surface*=mix(vec3(1.),mix(vec3(.84,.87,.9),vec3(1.32,1.2,1.05),light),reveal);
      surface+=vec3(.052,.031,.009)*light*reveal;
    }
  }
  gl_FragColor=vec4(surface,1.);
  #include <colorspace_fragment>
}`;

// Smooth tapered shells share geometry across the vehicles on a plate.
function shell(exponent,taper){
  const mesh=new T.SphereGeometry(1,48,24);
  const p=mesh.attributes.position,round=x=>Math.sign(x)*Math.pow(Math.abs(x),exponent);
  for(let i=0;i<p.count;i++){
    const x=round(p.getX(i)),y=round(p.getY(i)),z=round(p.getZ(i));
    p.setXYZ(i,x,y*(1-taper*Math.max(0,x)**2),z);
  }
  mesh.computeVertexNormals();
  return mesh;
}

function movingDetail(scene,track,index,scale,height,night,assets){
  const path=new T.CatmullRomCurve3(track.points.map(([x,y])=>new T.Vector3(x*scale,height-y*scale,0)),false,'centripetal');
  const length=path.getLength(),g=new T.Group(),body=new T.Group();
  g.add(body);scene.add(g);
  function part(shape,color,x,y,z,w,h,d,parent=body){
    const m=new T.Mesh(shape,color.isMaterial?color:assets.material(color));
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  const oval=(...a)=>part(assets.sphere,...a),panel=(...a)=>part(assets.panel,...a);
  const shadow=oval(assets.shadow,.7,-.85,.05,4.45,1.9,.012,g);
  if(track.kind==='boat'){
    shadow.visible=false;
    part(assets.hull,0xe5dfce,0,0,.35,5.25,1.64,.42);
    part(assets.hull,0xb79870,-.08,0,.68,4.87,1.43,.18);
    panel(0x214453,.05,0,.89,2.46,1.18,.34);
    panel(0xf4f1e7,-.36,0,1.17,1.65,1.03,.14);
    panel(0x758d93,.32,0,1.31,.39,.55,.035);
    panel(0x5e4637,-3.45,0,.89,.56,1,.07);
    for(const side of [-1,1]){
      const wake=oval(assets.wake,-9,side*2,.01,6,.27,.01);wake.rotation.z=-side*.19;
      oval(assets.wake,-5.6,side*.55,.02,2.5,.35,.01);
    }
  }else{
    const paint=[0x7e8989,0x833d31,0xc9c9bf,0x393e4a,0xd5d1c6][index%5];
    panel(0x25282a,0,0,.43,3.82,1.54,.26);
    panel(paint,0,0,.88,3.88,1.58,.66);
    panel(0x243640,-.25,0,1.35,2.67,1.42,.63);
    panel(0x405862,1.51,0,1.69,.58,1.19,.13).rotation.y=.31;
    panel(paint,-.39,0,1.87,1.44,1.22,.21);
    for(const side of [-1,1]){
      for(const x of [-2.46,2.46])oval(0x232220,x,side*1.5,.48,.61,.16,.5);
      oval(paint,1.07,side*1.59,1.14,.22,.21,.12);
      panel(paint,-.35,side*1.32,1.62,.06,.09,.18);
      oval(assets.light,3.54,side*1,1.14,.19,.41,.12).rotation.z=side*.44;
      oval(0xb3241b,-3.62,side*1,1.09,.15,.43,.14).rotation.z=-side*.36;
      if(night)oval(assets.beam,7,side*1,.02,4,1.3,.01);
    }
  }
  const speed=track.speed*scale,period=length/speed+6,point=new T.Vector3(),dir=new T.Vector3();
  return t=>{
    const phase=(t+period*(.19+index*.237))%period,u=phase*speed/length;
    g.visible=u<1;if(!g.visible)return;
    path.getPointAt(u,point);path.getTangentAt(u,dir);g.position.copy(point);
    g.position.z=3;g.scale.setScalar(scale*track.scale*Math.min(1,phase*2,(1-u)*period*2));
    const angle=Math.atan2(dir.y,dir.x);
    body.rotation.z=angle;shadow.rotation.z=angle;
  };
}

// Relief is illustrative. The lobes follow the wooded ridgelines in the two
// matching plates. The lakes, settlements and roads stay on the reference plane.
function landscape(w,h){
  const mesh=new T.PlaneGeometry(w,h,180,102),p=mesh.attributes.position;
  const ridges=[[155,221,174,105,33],[311,133,185,93,30],[465,227,128,73,20],
    [627,51,181,56,19],[547,552,65,44,15],[612,567,53,44,16],[1095,126,58,63,13]];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+w/2,y=h/2-p.getY(i);
    let z=0;
    for(const [cx,cy,rx,ry,height] of ridges){
      const r=((x-cx)/rx)**2+((y-cy)/ry)**2;
      z+=height*Math.max(0,1-r)**2;
    }
    const border=Math.max(0,Math.min(1,x/55,y/55,(w-x)/55,(h-y)/55));
    p.setZ(i,z*border*(1+.09*Math.sin(x*.075+y*.12)));
  }
  return mesh;
}

// Independent boat passages stop before the bridge decks. Coordinates are
// measured on the 1672-pixel wide daytime photograph.
const motorway=[[249,942],[310,868],[391,767],[457,664],[513,579],[553,541],[625,511],[706,483],[786,457],[867,419],[928,379],[962,345],[994,298],[1024,277],[1092,247],[1142,222]];
const valleyTraffic={width:1672,paths:[
  ...[0,1,2,3].map(i=>({kind:'car',scale:.58,speed:19+i*2,points:i%2?motorway:motorway.map(([x,y])=>[x-3,y-4]).reverse()})),
  {kind:'boat',scale:.85,speed:4,points:[[25,786],[114,709],[206,639],[260,562],[319,501]]},
  {kind:'boat',scale:.72,speed:3,points:[[540,426],[419,435],[306,478],[214,556],[71,637]]},
  {kind:'boat',scale:.78,speed:5,points:[[1518,314],[1468,358],[1439,401],[1457,445],[1510,490],[1532,573],[1550,654]]}
]};

export async function animateTerrain(box,svg,slot){
  const image=svg.querySelector(':scope > image'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(!image||motion.matches||navigator.connection?.saveData)return;
  const url=image.getAttribute('href'),town=svg.classList.contains('tm-map');
  const w=image.width.baseVal.value,h=image.height.baseVal.value;
  const response=await fetch(url);if(!response.ok)return;
  const blob=await response.blob();
  const hash=town&&crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join(''):'';
  const img=new Image(),src=URL.createObjectURL(blob);img.src=src;
  try{await img.decode();}finally{URL.revokeObjectURL(src);}
  if(!box.isConnected)return;
  if(!box.isConnected||box.classList.contains('world-spatial')||svg.stopTerrain)return;
  const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)return;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  canvas.className='map-terrain-motion';canvas.setAttribute('aria-hidden','true');
  box.insertBefore(canvas,svg);
  // Frame the z=0 plane exactly like the SVG, even on a narrow phone.
  // The camera descends on approach. A long lens keeps the photographed
  // ridges aligned with roads while the peaks move against the valley.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,1,20000);
  const extentOnGround=new T.Vector2();
  const texture=new T.Texture(img);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
  const uniforms={plate:{value:texture},pixel:{value:new T.Vector2(1/img.naturalWidth,1/img.naturalHeight)},seconds:{value:0},day:{value:slot===3?0:1},town:{value:town?1:0}};
  Object.assign(uniforms,{lean:{value:new T.Vector2()},drift:{value:new T.Vector2()},
    focus:{value:new T.Vector2()},radius:{value:new T.Vector2(1,1)},reveal:{value:0}});
  const ground=new T.Mesh(town?new T.PlaneGeometry(w,h):landscape(w,h),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
  ground.position.set(w/2,h/2,0);scene.add(ground);
  scene.add(new T.HemisphereLight(0xfff8ed,0xb2a588,slot===3?.48:1.6));
  const sun=new T.DirectionalLight(0xffebcd,slot===3?.23:1.8);sun.position.set(-4,5,7);scene.add(sun);
  const materials=new Map(),wash=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  const assets={sphere:new T.SphereGeometry(1,28,16),panel:shell(.48,.07),hull:shell(.73,.56),shadow:wash(0x15191c,.36),wake:wash(0xdceff1,.28),beam:wash(0xffedb3,.18),light:new T.MeshBasicMaterial({color:0xffecc5}),
    material(color){if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color,shininess:34,specular:0x493f35}));return materials.get(color);}};
  const {paths,width}=town?tracks(hash):valleyTraffic,vehicles=paths.map((p,i)=>movingDetail(scene,p,i,w/width,h,slot===3,assets));
  const backing=town&&image.previousElementSibling?.tagName==='rect'?image.previousElementSibling:null;
  let frame=0,last=0,t=0,dirty=true,dead=false,ready=false;
  const pointer=new T.Vector2(),aim=new T.Vector2();
  const look=e=>{
    if(town||e.pointerType==='touch')return;
    const r=svg.getBoundingClientRect();
    pointer.set((e.clientX-r.left)/r.width-.5,.5-(e.clientY-r.top)/r.height);
  };
  const rest=()=>pointer.set(0,0);
  let active=false;
  const center=new T.Vector2(),extent=new T.Vector2();
  function reveal(pin){
    const region=pin?.querySelector('.lm-territory');
    active=!!region;
    if(!region)return;
    center.set(region.cx.baseVal.value-w/2,h/2-region.cy.baseVal.value);
    extent.set(region.rx.baseVal.value,region.ry.baseVal.value);
    if(uniforms.reveal.value<.03){
      uniforms.focus.value.copy(center);uniforms.radius.value.copy(extent);
    }
  }
  if(!town){
    box.addEventListener('pointermove',look);box.addEventListener('pointerleave',rest);
    svg.revealLandscape=reveal;
  }
  function updateLandscape(dt){
    const width=extentOnGround.x,height=extentOnGround.y;
    const x=camera.position.x/w-.5,y=camera.position.y/h-.5;
    const smooth=1-Math.exp(-dt*6);
    aim.set((pointer.x*.48+x*.22)*width/w,(pointer.y*.38+y*.18)*height/h);
    uniforms.lean.value.lerp(aim,smooth);
    aim.set(x*.65+pointer.x*.15,y*.65+pointer.y*.15);
    uniforms.drift.value.lerp(aim,smooth);
    uniforms.reveal.value+=((active?1:0)-uniforms.reveal.value)*smooth;
    if(active){
      uniforms.focus.value.lerp(center,smooth);
      uniforms.radius.value.lerp(extent,smooth);
    }
  }
  function draw(now){
    if(dead)return;
    if(!box.isConnected){dispose();return;}

    if(document.hidden||motion.matches||(!dirty&&box.querySelector('.map-photo-layer:not([hidden])')))return;
    if(!dirty&&now-last<40)return;
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));t+=dt;last=now;
    if(dirty){
      const r=svg.getBoundingClientRect(),m=svg.getScreenCTM();if(!r.width||!r.height||!m?.a)return;
      const ratio=Math.min(devicePixelRatio||1,1.7,2048/r.width);
      const W=Math.round(r.width*ratio),H=Math.round(r.height*ratio);
      if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
      const width=r.width/m.a,height=r.height/m.d;
      const left=(r.left-m.e)/m.a,bottom=h-(r.bottom-m.f)/m.d;
      extentOnGround.set(width,height);
      const altitude=Math.max(400,Math.max(width,height)*1.55);
      camera.position.set(left+width/2,bottom+height/2,altitude);
      camera.aspect=width/height;
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*altitude)));
      camera.far=altitude+200;
      camera.updateProjectionMatrix();dirty=false;
    }
    if(!town)updateLandscape(dt);
    uniforms.seconds.value=t;for(const move of vehicles)move(t);renderer.render(scene,camera);
    if(!ready){ready=true;box.classList.add('terrain-ready');image.style.opacity='0';if(backing)backing.style.opacity='0';}
  }
  function loop(now){
    draw(now);
    if(!dead)frame=requestAnimationFrame(loop);
  }
  // Publish the artwork in the same paint as the moving SVG landmarks.
  const change=()=>{dirty=true;draw(performance.now());};
  const ro=new ResizeObserver(change),mo=new MutationObserver(change);
  ro.observe(svg);mo.observe(svg,{attributes:true,attributeFilter:['viewBox']});
  function dispose(){
    if(dead)return;dead=true;cancelAnimationFrame(frame);ro.disconnect();mo.disconnect();
    box.classList.remove('terrain-ready');delete svg.revealLandscape;delete svg.stopTerrain;
    box.removeEventListener('pointermove',look);box.removeEventListener('pointerleave',rest);

    image.style.removeProperty('opacity');backing?.style.removeProperty('opacity');canvas.remove();
    motion.removeEventListener('change',dispose);canvas.removeEventListener('webglcontextlost',dispose);
    for(const a of [texture,ground.geometry,ground.material,...Object.values(assets),...materials.values()])a.dispose?.();
    renderer.dispose();renderer.forceContextLoss();
  }
  svg.stopTerrain=dispose;
  motion.addEventListener('change',dispose);canvas.addEventListener('webglcontextlost',dispose);
  frame=requestAnimationFrame(loop);
}
