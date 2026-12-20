// 2026-12-07 — Projection and landmarks from the original Play atlas (8b9c8b5).
export const bounds={width:1500,height:880};
const P=(lon,lat)=>[Math.round((lon-17.15)*560+40),Math.round((47.62-lat)*830+40)];
const project=points=>points.map(([lon,lat])=>P(lon,lat));
export const anchors={
  budapest:P(18.997,47.476),'székesfehérvár':P(18.410,47.190),'gárdony':P(18.620,47.200),
  'káloz':P(18.485,46.955),'sárbogárd':P(18.620,46.887),balaton:P(17.900,46.840),
  'm7-es autópálya':P(18.880,47.378),'pécs':[1380,690],region:P(18.25,46.80)
};
// 2026-12-07: Paint and animate the same three direct corridors. Pécs is an inset.
export const railLines=[
  [anchors.budapest,...project([[18.97,47.43],[18.86,47.37],[18.70,47.205]]),anchors['gárdony'],P(18.55,47.19),anchors['székesfehérvár'],
    ...project([[18.30,47.10],[18.24,46.99],[18.12,46.915],[18.05,46.89],[17.97,46.855]]),anchors.balaton],
  [anchors.budapest,...project([[18.98,47.44],[18.93,47.38],[18.89,47.29],[18.76,47.14],[18.70,47.04],[18.64,46.95]]),
    anchors['sárbogárd'],[873,666],[938,677],[1010,690],[1060,690],[1170,698],anchors['pécs']],
  [anchors['székesfehérvár'],P(18.51,47.10),P(18.58,46.99),anchors['sárbogárd']]
];
export const paper=slot=>['#d8d9cf','#cedce0','#c6a58b','#25374a'][slot]||'#cedce0';
const lake=P(18.30,46.862),parking=P(18.375,46.838),peak=P(18.10,46.735);
// 2026-12-07 — Illustrated sites share their coordinates with the approach camera.
const places={
  region:{'Tó':lake,'Tópart':[682,693],'Erdei parkoló':[734,694],'Erdő':[650,732],'Hegy':[560,771],'Feri viskója':[627,744]},
  'káloz':{'Szőlőhegy':[742,565],'Szerelőműhely':[821,579]},
  budapest:{Stadion:[1156,127],Egyetem:[1048,158]},
  'székesfehérvár':{'Gyár':[796,423],'Park':[713,375]},
  'gárdony':{Nudi:[849,387],'Nádas':[833,378]},
  'sárbogárd':{'Gimnázium':[890,628]},
  balaton:{Strand:[445,683],'Szállodaépítkezés':[507,700]},
  'm7-es autópálya':{'M7 Kamion-pihenő':[969,234],'M7 Motel':[998,236]},
  'pécs':{'Kollégium':[1348,710]}
};
export const landmarks=Object.entries(places).flatMap(([key,list])=>
  Object.entries(list).map(([name,[x,z]])=>({key,name,x,z})));
const balaton=project([[18.16,47.03],[18.03,47.03],[17.95,46.99],[17.89,46.955],[17.90,46.92],[17.85,46.91],[17.74,46.87],[17.60,46.82],[17.46,46.78],[17.34,46.76],[17.25,46.73],[17.24,46.70],[17.30,46.70],[17.45,46.73],[17.58,46.76],[17.70,46.79],[17.85,46.84],[17.98,46.88],[18.07,46.92],[18.13,46.97]]);
const velence=project([[18.53,47.235],[18.58,47.245],[18.64,47.235],[18.69,47.222],[18.67,47.205],[18.61,47.205],[18.55,47.215]]);
const danube=project([[19.12,48.2],[19.07,47.66],[19.06,47.58],[19.05,47.50],[19.02,47.42],[18.97,47.32],[18.94,47.20],[18.93,47.06],[18.94,46.96],[18.91,46.84],[18.87,46.70],[18.86,46.6],[18.93,46.05]]);
export const roads=[
  [anchors.budapest,P(18.93,47.40),anchors['m7-es autópálya'],...project([[18.80,47.32],[18.66,47.27],[18.52,47.26],[18.36,47.13],[18.20,47.015],[18.06,46.87]]),anchors.balaton,P(17.72,46.78),P(17.55,46.74)],
  [anchors['székesfehérvár'],P(18.44,47.08),anchors['káloz'],P(18.56,46.92),anchors['sárbogárd']],
  [anchors['káloz'],[770,624],parking,[690,713],anchors.region],
  [anchors['székesfehérvár'],[790,407],anchors['gárdony'],[911,394],[950,325],anchors['m7-es autópálya']],
  [anchors['sárbogárd'],[966,705],[1000,711],[1055,711],[1080,715],[1240,695],anchors['pécs']],
  [[250,462],P(17.91,47.093),[580,443],anchors['székesfehérvár']],
  [anchors.balaton,[527,702],[588,645],anchors['káloz']],
  [anchors.budapest,P(18.95,47.44),anchors['m7-es autópálya']],
  [anchors.budapest,P(18.96,47.41),P(18.91,47.26),P(18.84,47.16),P(18.75,46.99),anchors['sárbogárd']]
];
const TAU=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const X=-400,Z=-360,W=2300,H=1600;
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function hash(i,j){
  let n=Math.imul(i,374761393)+Math.imul(j,668265263);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/2147483648-1;
}
function noise(x,z,s){
  x/=s;z/=s;const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
function ellipse(x,z,c,a,b,angle=0){
  const dx=x-c[0],dz=z-c[1],co=Math.cos(angle),si=Math.sin(angle);
  return Math.hypot((dx*co+dz*si)/a,(dz*co-dx*si)/b);
}
export function curve(points,closed=false){
  const out=[],n=points.length,at=i=>points[closed?(i+n)%n:Math.max(0,Math.min(n-1,i))];
  for(let i=0;i<n-(closed?0:1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    for(let j=0;j<4;j++){
      const t=j/4;
      out.push([0,1].map(k=>b[k]+.5*t*((c[k]-a[k])+t*((2*a[k]-5*b[k]+4*c[k]-d[k])+t*(-a[k]+3*b[k]-3*c[k]+d[k])))));
    }
  }
  if(!closed)out.push(points.at(-1));return out;
}
function segments(points,closed){
  const p=curve(points,closed);
  return p.slice(closed?0:1).map(([x,z],i)=>{
    const [a,b]=p[closed?(i+1)%p.length:i],u=a-x,v=b-z;
    return {x,z,u,v,inv:1/(u*u+v*v||1)};
  });
}
function distance(x,z,path,closed=false){
  let d=Infinity,inside=false;
  for(const e of path){
    const a=x-e.x,b=z-e.z;
    if(closed&&(b>0)!==(b>e.v)&&a<b*e.u/e.v)inside=!inside;
    const t=clamp((a*e.u+b*e.v)*e.inv),dx=a-e.u*t,dz=b-e.v*t;
    d=Math.min(d,dx*dx+dz*dz);
  }
  return (inside?-1:1)*Math.sqrt(d);
}
const shores=[segments(balaton,true),segments(velence,true)],river=segments(danube,false);
const hills=[[P(18.35,47.40),120,55,-25,73],[P(17.75,47.20),150,85,-20,88],
  [P(18.60,47.285),46,15,-10,30],[peak,59,43,-28,74],[[742,565],25,17,-12,9],[[994,104],75,71,-36,52],
  [[235,618],132,36,-27,38],[[1327,625],95,38,8,39]];
const sites=Object.values(anchors).slice(0,-1);
function relief(x,z){
  const n=noise(x,z,47),fine=noise(x,z,13),warp=noise(x,z,79);
  let shore=(ellipse(x,z,lake,38,19)-1)*21+1.8*noise(x,z,10)+.8*noise(x,z,4);
  if(x<715&&z>410)shore=Math.min(shore,distance(x,z,shores[0],true));
  if(x>705&&x<1000&&z>210&&z<530)shore=Math.min(shore,distance(x,z,shores[1],true));
  if(x>845&&x<1250)shore=Math.min(shore,distance(x,z,river)-10-2.5*n);
  shore+=1.5*fine+.65*noise(x,z,6);
  let mass=0;
  for(const [c,a,b,rot,h] of hills){
    if(Math.abs(x-c[0])>a*2+50||Math.abs(z-c[1])>a*2+50)continue;
    const r=ellipse(x+warp*18,z+n*12,c,a,b,rot*Math.PI/180);
    mass+=h*Math.exp(-1.35*r*r)*(1+.32*n+.20*fine+.10*noise(x,z,7));
  }
  let near=1;
  for(const [a,b] of sites)near=Math.min(near,((x-a)**2+(z-b)**2)/2100);
  const woodland=Math.max(1-ellipse(x,z,anchors.region,161,88,-.244)+n*.19,mass/75-.14);
  let y=(8+4*warp+2*n+.65*fine+mass*mix(.16,1,smooth(near)))*smooth(shore/32);
  if(Math.abs(x-565)<90&&Math.abs(z-770)<75){
    const ridges=1-Math.abs(noise(x+warp*13,z+x*.43,14));
    y+=smooth(1-ellipse(x,z,[565,770],89,60,-.31))*(19*ridges*ridges+9*noise(x,z,6));
  }
  for(const [cx,cz,rx,rz,level] of [[734,694,17,13,2.4],[969,234,18,13,10],[627,750,11,15,20],[1156,127,19,14,7],[1048,158,15,10,14],[713,375,9,9,8]]){
    if(Math.abs(x-cx)<rx+10&&Math.abs(z-cz)<rz+10)
      y=mix(y,level,smooth(1-Math.max(Math.abs(x-cx)-rx,Math.abs(z-cz)-rz)/9));
  }
  return [shore<0?Math.max(-8,shore*.38):y,shore,woodland];
}

// 2026-12-07 — Low sun, aerial perspective and small surface variations.
const common=`
uniform float slot,seconds;
uniform vec3 sky;
float hash2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y);
}
vec3 sun(){return normalize(vec3(-.81,slot>1.5?.44:.81,.37));}
vec3 light(vec3 c,float k){
  if(slot>2.5)return c*vec3(.29,.39,.57)*(.72+.46*k)+vec3(.026,.043,.077);
  vec3 direct=slot>1.5?vec3(1.,.54,.25):slot<.5?vec3(1.,.87,.66):vec3(.98,.96,.84);
  return c*(vec3(.33,.40,.52)+direct*k);
}
float cloud(vec2 p){
  vec2 q=p*vec2(.0042,.0061)-seconds*vec2(.008,.003);
  return noise2(q)*.69+noise2(q*2.8+5.)*.23+noise2(q*7.1)*.08;
}
vec3 air(vec3 c,vec3 p){
  float d=distance(cameraPosition,p);
  float angle=1.-abs(normalize(cameraPosition-p).y);
  float mist=clamp((d-150.)*.000057+angle*angle*.27,0.,.66);
  float shade=smoothstep(.45,.77,cloud(p.xz));
  c*=mix(1.,slot>2.5?.93:.76,shade);
  vec3 ray=cameraPosition-p;
  vec2 q=p.xz+ray.xz*clamp((51.-p.y)/max(ray.y,1.),0.,1.);
  q=q*vec2(.006,.017)-vec2(seconds*.011,seconds*.004);
  float veil=noise2(q)*.58+noise2(q*2.4)*.29+noise2(q*6.)*.13;
  mist+=(slot<.5?.19:.105)*smoothstep(.58,.82,veil)*(1.-smoothstep(35.,55.,p.y));
  float edge=max(abs((p.x-750.)/1150.),abs((p.z-440.)/800.));
  return mix(c,sky,mix(mist,1.,smoothstep(.81,.995,edge)));
}`;
const terrainVertex=`
attribute float shore;
attribute float grove;
varying vec3 pos,n;
varying float bank,wood;
void main(){
  pos=position;n=normal;bank=shore;wood=grove;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const terrainFragment=common+`
uniform sampler2D ground,lanterns;
varying vec3 pos,n;
varying float bank,wood;
void main(){
  vec2 p=pos.xz;
  vec2 uv=(p-vec2(-400.,-360.))/vec2(2300.,1600.);
  float small=noise2(p*1.17),tuft=noise2(p*.29),patches=noise2(p*.055);
  float cover=.78+.30*smoothstep(.21,.74,noise2(p*.006+vec2(13.,.7))+.15*patches);
  vec3 N=normalize(n);
  vec3 c=texture2D(ground,uv).rgb;
  float forest=smoothstep(-.045,.22,wood+.22*(patches-.5)+.11*(tuft-.5));
  float road=smoothstep(.60,.79,c.r)*smoothstep(.54,.72,c.g);
  vec3 leaves=mix(vec3(.094,.164,.083),vec3(.34,.42,.15),tuft*.60+small*.33+patches*.14);
  c=mix(c,leaves,forest*(1.-road)*.89);
  float rock=smoothstep(.48,.83,1.-N.y+.21*(small-.5)+.23*(patches-.5));
  c=mix(c,vec3(.46,.425,.365)*(.63+tuft*.57),rock);
  float clumps=noise2(p*4.3);
  c*=.76+.21*small+.15*tuft+.14*clumps+.11*patches;
  c+=vec3(.035,.028,.002)*(clumps-.5);
  float relief=clamp(.94+N.x*-.22+N.z*.12,.55,1.12);
  c*=relief;
  float edge=bank+tuft*.62-.35;
  c=mix(c,vec3(.71,.647,.429)*(.88+.22*small),1.-smoothstep(.2,2.7,edge));
  float beach=min(length((p-vec2(682.,692.))/vec2(19.,8.)),length((p-vec2(849.,387.))/vec2(13.,6.)));
  vec2 shore=p-vec2(445.,683.);
  beach=min(beach,length(vec2(dot(shore,vec2(.90,-.44))/18.,dot(shore,vec2(.44,.90))/6.)));
  float sand=1.-smoothstep(.68,1.10,beach+.19*(tuft-.5)+.12*(small-.5));
  vec3 strand=mix(vec3(.62,.53,.36),vec3(.93,.83,.62),smoothstep(.1,2.2,edge));
  c=mix(c,strand*(.82+.14*small+.13*clumps),sand);
  float ridge=smoothstep(65.,95.,pos.y+24.*(patches-.5)+10.*(tuft-.5)+10.*rock);
  vec2 strata=vec2(p.x-.6*p.y,pos.y*.75+p.x*.32+tuft*.7);
  float stone=noise2(strata*vec2(.44,2.2))*.43+noise2(strata*.47)*.57;
  vec3 crag=mix(vec3(.19,.19,.155),vec3(.65,.59,.48),smoothstep(.19,.71,stone));
  c=mix(c,crag*(.65+.23*tuft+.32*clumps)*relief,ridge);
  c=light(c,clamp(dot(N,sun())+.08,0.,1.))*cover;
  if(bank<0.){
    float deep=smoothstep(0.,17.,-edge+patches*2.);
    vec2 drift=seconds*vec2(.21,.38);
    vec2 wave=vec2(noise2(p*vec2(.63,3.4)+drift),noise2(p*vec2(.37,2.1)+12.-drift.yx))-.5;
    vec3 view=normalize(cameraPosition-pos);
    vec3 waterN=normalize(vec3(wave.x*.18,1.,wave.y*.21));
    float fresnel=pow(1.-max(dot(view,waterN),0.),3.);
    vec3 base=mix(vec3(.23,.48,.39),vec3(.055,.285,.335),deep);
    base=mix(base,vec3(.45,.65,.48),sand*(1.-smoothstep(0.,5.,-edge)));
    base+=vec3(.10,.12,.11)*(1.-smoothstep(0.,.57,abs(edge+.35+wave.y*.4)));
    base+=.047*(patches-.5)+.09*wave.y;
    float glint=pow(max(dot(reflect(-sun(),waterN),view),0.),125.);
    c=mix(light(base,.62),sky,.12+fresnel*.6)+glint*vec3(1.,.94,.76)*(slot>2.5?.14:.94);
  }
  if(slot>1.5&&bank>=0.)c+=texture2D(lanterns,uv).r*vec3(.61,.31,.045)*(slot>2.5?1.:.57);
  gl_FragColor=vec4(air(c,pos)+(hash2(gl_FragCoord.xy)-.5)*.009,1.);
}`;
const objectVertex=`
attribute vec3 dye;
varying vec3 col,pos,n;
void main(){
  col=dye;n=normal;pos=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const objectFragment=common+`
varying vec3 col,pos,n;
void main(){
  vec3 N=normalize(n),c=col;
  vec2 p=vec2(pos.x+.73*pos.z,pos.y+.42*pos.z);
  float a=noise2(p*2.6),b=noise2(p*6.4),sunlight=max(0.,dot(N,sun()));
  if(c.r>1.5)c=slot>1.5?vec3(1.42,.96,.40):vec3(.11,.16,.18)+.065*a;
  else{
    c*=.78+.16*a+.14*b+.09*noise2(p*.65);
    if(N.y>.24&&N.y<.99){
      float course=pos.y*3.7;
      float tile=dot(pos.xz,normalize(vec2(N.z,-N.x)))*3.1+.5*mod(floor(course),2.);
      c*=1.-.28*smoothstep(.30,.49,abs(fract(course)-.5))*(1.-smoothstep(.2,1.,fwidth(course)));
      c*=1.+.11*sin(tile*6.283)*(1.-smoothstep(.2,1.,fwidth(tile)));
    }
    c=light(c,sunlight);
  }
  gl_FragColor=vec4(air(c,pos),1.);
}`;

// 2026-12-07 — Four seeded crowns. Individual leaf sprays shade one another.
function foliage(T,rng){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  for(let variant=0;variant<4;variant++){
    c.save();c.translate(128+256*(variant%2),114+256*Math.floor(variant/2));
    c.strokeStyle=['#4d412e','#655140','#463c30','#80765b'][variant];c.lineWidth=5+variant;c.beginPath();c.moveTo(0,132);c.lineTo(0,40);c.stroke();
    const sprays=[];
    for(let i=0;i<160;i++){
      const angle=rng()*TAU,rad=Math.sqrt(rng()),x=Math.cos(angle)*rad,y=Math.sin(angle)*rad;
      const edge=.86+.1*Math.sin(angle*5+variant)+.065*Math.cos(angle*7-variant);
      const z=Math.sqrt(1-rad*rad);
      sprays.push({x:x*98*edge,y:y*94*edge,z:z+rng()*.35,
        value:clamp(.18-.32*x-.39*y+.23*z+rng()*.38),r:7+rng()*17});
    }
    sprays.sort((a,b)=>a.z-b.z);
    for(const s of sprays){
      for(let j=0;j<110;j++){
        const t=rng()*TAU,d=Math.sqrt(rng()),a=d*Math.cos(t),b=d*Math.sin(t);
        const l=clamp(s.value+.32*rng()-.19*a-.24*b-.23*d);
        c.fillStyle='rgb('+Math.round(22+124*l*l)+','+Math.round(36+109*l)+','+Math.round(19+53*l)+')';
        c.beginPath();c.ellipse(s.x+a*s.r,s.y+b*s.r,1+rng()*3.1,1+rng()*1.8,t,0,TAU);c.fill();
      }
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(canvas);tex.premultiplyAlpha=true;return tex;
}
const crownVertex=`
varying vec2 leaf;
varying vec3 tone,world;
void main(){
  world=instanceMatrix[3].xyz;
  vec4 center=modelViewMatrix*vec4(world,1.);
  vec2 scale=vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
  float pitch=abs(normalize(cameraPosition-world).y);
  scale.y=mix(scale.y,scale.x,pitch*pitch*.74);
  center.xy+=position.xy*scale;
  int variant=gl_InstanceID%4;
  leaf=(uv+vec2(float(variant%2),float(variant/2)))*.5;
  tone=instanceColor;
  gl_Position=projectionMatrix*center;
}`;
const crownFragment=common+`
uniform sampler2D crowns;
varying vec2 leaf;
varying vec3 tone,world;
void main(){
  vec4 t=texture2D(crowns,leaf);
  if(t.a<.39)discard;
  vec3 c=t.rgb/max(t.a,.01)*tone*vec3(.83,.76,.96);
  gl_FragColor=vec4(air(light(c,.77),world),1.);
}`;

// 2026-12-07 — Irregular strips of pasture and grain, with local aerial crop detail.
function farmland(atlas,rng){
  const canvas=document.createElement('canvas');canvas.width=3220;canvas.height=2240;
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/W,canvas.height/H);c.translate(-X,-Z);
  c.fillStyle='#526231';c.fillRect(X,Z,W,H);
  const crops=['#8a9242','#657632','#ad994e','#839541','#a69061','#5b7832','#b89b55','#6b813c','#998954','#526729','#829148','#bbab6d'];
  const samples=[[774,755,105,37],[924,832,107,26],[1061,592,85,21],[889,663,114,32],[760,809,54,29],[969,880,74,42],[1100,428,44,17]];
  const warp=(x,z)=>[x+22*noise(x,z,150)+6*noise(x,z,38),z+25*noise(x+77,z,145)+4*noise(x,z,44)];
  function field(x,z,w,h,depth){
    if(depth<4&&(w>53||h>44)&&rng()>.07){
      const t=.24+.5*rng();
      if(w>h*(.54+rng())){field(x,z,w*t,h,depth+1);field(x+w*t,z,w*(1-t),h,depth+1);}
      else{field(x,z,w,h*t,depth+1);field(x,z+h*t,w,h*(1-t),depth+1);}
      return;
    }
    c.beginPath();
    for(const [a,b,u,v] of [[x,z,w,0],[x+w,z,0,h],[x+w,z+h,-w,0],[x,z+h,0,-h]]){
      const steps=Math.ceil((Math.abs(u)+Math.abs(v))/12);
      for(let i=0;i<steps;i++)c.lineTo(...warp(a+u*i/steps,b+v*i/steps));
    }
    c.closePath();c.fillStyle=crops[Math.floor(rng()*crops.length)];c.fill();
    c.strokeStyle=rng()<.22?'#394b28':'#778043';c.lineWidth=.55+rng()*1.7;c.stroke();
    c.save();c.clip();c.translate(x+w/2,z+h/2);c.rotate((w<h?Math.PI/2:0)+rng()*.38-.19);
    const size=Math.max(w,h)+70,sample=samples[Math.floor(rng()*samples.length)];
    if(atlas?.naturalWidth){
      const sx=atlas.naturalWidth/1672,sy=atlas.naturalHeight/941;
      c.globalAlpha=.47;c.drawImage(atlas,sample[0]*sx,sample[1]*sy,sample[2]*sx,sample[3]*sy,-size,-size/2,size*2,size);
    }
    c.globalAlpha=.22;c.strokeStyle=rng()<.5?'#302e12':'#e0cf76';c.lineWidth=.47;
    c.beginPath();const step=1.6+rng()*2.5;
    for(let y=-size;y<size;y+=step){c.moveTo(-size,y);c.lineTo(size,y+1.5);}
    c.stroke();c.restore();
  }
  c.save();c.translate(750,440);c.rotate(-.31);
  for(let x=-1550;x<1550;x+=155)for(let z=-1300;z<1300;z+=130)field(x,z,155,130,0);
  c.restore();
  return {canvas,c};
}
const rgb=hex=>[16,8,0].map(s=>((hex>>s)&255)/255);
const lit=[2,1,0],glass=rgb(0x20272a),stone=rgb(0xc5b595),ivory=rgb(0xe8ddbe),slate=rgb(0x53636a),wood=rgb(0x62432c);
const roofs=[0x9d4930,0x773821,0xb96d44,0x8c4433,0x6d4d3a,0x595353,0x68453c,0xa6694a,0x766a60,0x833f27].map(rgb);

// 2026-12-07 — One batch of pitched roofs, masonry, windows, steeples and boats.
function architecture(T,c,height,shore,rng){
  const verts=[],dyes=[],occupied=[];
  let base=[0,0,0],co=1,si=0;
  function origin(x,z,angle=0,y=height(x,z)){
    base=[x,y,z];co=Math.cos(angle);si=Math.sin(angle);
  }
  function tri(a,b,d,color){
    for(const [x,y,z] of [a,b,d]){
      verts.push(base[0]+co*x-si*z,base[1]+y,base[2]+si*x+co*z);dyes.push(...color);
    }
  }
  function quad(a,b,d,e,color){tri(a,b,d,color);tri(a,d,e,color);}
  function box(x,y,z,w,h,d,color){
    const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,t=y+h;
    quad([l,y,f],[r,y,f],[r,t,f],[l,t,f],color);
    quad([r,y,b],[l,y,b],[l,t,b],[r,t,b],color);
    quad([r,y,f],[r,y,b],[r,t,b],[r,t,f],color);
    quad([l,y,b],[l,y,f],[l,t,f],[l,t,b],color);
    quad([l,t,f],[r,t,f],[r,t,b],[l,t,b],color);
  }
  function drum(x,y,z,r,s,h,color,count=12){
    for(let i=0;i<count;i++){
      const p=i*TAU/count,q=(i+1)*TAU/count;
      const at=(t,a,b)=>[x+a*Math.cos(t),y+b,z+a*Math.sin(t)];
      quad(at(q,r,0),at(p,r,0),at(p,s,h),at(q,s,h),color);
      if(s)tri([x,y+h,z],at(q,s,h),at(p,s,h),color);
    }
  }
  function shadow(x,z,w,d,h,angle){
    c.save();c.translate(x,z);c.rotate(angle);
    const dx=h*(Math.cos(angle)-.45*Math.sin(angle)),dz=h*(-.45*Math.cos(angle)-Math.sin(angle));
    c.fillStyle='rgba(24,28,20,.16)';
    for(let i=1;i<=6;i++)c.fillRect(-w/2+dx*i/6,-d/2+dz*i/6,w,d);
    c.restore();
  }
  function house(x,z,w,d,h,angle=0,wall=ivory,roof=roofs[0],floors=1){
    origin(x,z,angle);occupied.push([x,z,Math.hypot(w,d)/2]);shadow(x,z,w,d,h+d*.32,angle);
    c.save();c.translate(x,z);c.rotate(angle);
    c.fillStyle='rgba(127,110,76,.52)';c.fillRect(-w*.60,-d*.66,w*1.20,d*1.37);
    c.strokeStyle='rgba(50,62,29,.78)';c.lineWidth=.5;
    c.beginPath();c.moveTo(-w*.66,-d);c.lineTo(w*.65,-d);c.lineTo(w*.65,d*.75);c.stroke();c.restore();
    box(0,-1.5,0,w,h+1.5,d,wall);
    const a=w*.55,b=d*.56,t=h+d*(.28+rng()*.27),l=Math.max(0,a-d*(rng()<.49?.035:.43));
    quad([-a,h,b],[a,h,b],[l,t,0],[-l,t,0],roof);
    quad([a,h,-b],[-a,h,-b],[-l,t,0],[l,t,0],roof);
    tri([a,h,b],[a,h,-b],[l,t,0],roof);tri([-a,h,-b],[-a,h,b],[-l,t,0],roof);
    box(0,h-.14,0,w*1.06,.16,d*1.06,wood);
    box(w*.27,t-.65,0,.44,1.32,.49,stone);
    box(w*.27,t+.63,0,.52,.13,.56,wood);
    if(l>a*.85){
      for(const side of [-1,1])tri([side*w/2,h,-d/2],[side*w/2,h,d/2],[side*w/2,t-.03,0],wall);
    }
    if(w>5.2&&rng()<.55){
      const aw=w*.43;
      box(-w*.18,-.4,d*.54,aw,h*.67+.4,d*.36,wall);
      box(-w*.18,h*.67,d*.54,aw+.23,.18,d*.41,roof);
      box(-w*.18,h*.27,d*.73,aw*.54,h*.21,.07,glass);
    }
    if(rng()<.44){
      box(-w*.22,h+.08,d*.31,1.04,.78,.85,wall);box(-w*.22,h+.86,d*.31,1.16,.14,.96,slate);
      box(-w*.22,h+.24,d*.75*.5,.53,.45,.40,glass);
    }
    const count=Math.max(2,Math.floor(w/1.8)),rows=Math.max(1,floors);
    for(let k=0;k<rows;k++){
      const y=(k+.43)*h/rows;
      for(const sign of [-1,1])for(const z of [-d*.23,d*.23]){
        const x=sign*(w/2+.025);
        quad([x,y-.36,z-.24],[x,y-.36,z+.24],[x,y+.48,z+.24],[x,y+.48,z-.24],rng()<.39?lit:glass);
      }
      if(k)box(0,k*h/rows-.08,0,w+.16,.12,d+.16,stone);
    }
    for(let k=0;k<rows;k++)for(let i=0;i<count;i++){
      const xx=w*((i+.5)/count-.5),y=(k+.43)*h/rows;
      const door=k===0&&i===Math.floor(count/2),pane=rng()<.53?lit:glass;
      for(const side of [-1,1]){
        const front=(d/2+.018)*side;
        if(side===1&&!door){
          const sill=front+.04;
          quad([xx-.42,y-.48,sill],[xx+.42,y-.48,sill],[xx+.42,y-.37,sill],[xx-.42,y-.37,sill],stone);
        }
        quad([xx-.33,door?0:y-.39,front],[xx+.33,door?0:y-.39,front],[xx+.33,y+.48,front],[xx-.33,y+.48,front],door?wood:pane);
      }
    }
  }
  function tower(x,z,r,h,color=slate){
    origin(x,z);shadow(x,z,2*r,2*r,h,0);
    box(0,-1,0,r*2,h+1,r*2,ivory);
    for(const y of [h*.60,h*.93])box(0,y,0,r*2.18,.32,r*2.18,stone);
    for(const s of [-1,1]){
      box(0,h*.68,s*r,r*.55,h*.17,.09,glass);
      box(s*r,h*.68,0,.09,h*.17,r*.55,glass);
    }
    box(0,.92,r,r*.66,2.2,.12,wood);
    box(0,h*.45,r,r*.38,h*.14,.10,lit);
    for(const x of [-.83,.83])for(const z of [-.83,.83])box(x*r,0,z*r,r*.19,h*.95,r*.19,stone);
    drum(0,h,0,r*1.53,r*.58,r*1.25,color,8);
    drum(0,h+r*1.25,0,r*.58,.06,r*2.8,color,8);
    box(0,h+r*4,0,.14,1.5,.14,wood);box(0,h+r*4+1,0,1,.12,.12,wood);
  }
  function church(x,z,twin=false){
    house(x,z-4,10,17,7,Math.PI/2,ivory,roofs[1],2);
    if(twin){tower(x-4,z+4,2.25,15);tower(x+4,z+4,2.25,15);}
    else tower(x,z+1,2.15,13);
  }
  function dome(x,z,r,h,color){
    origin(x,z);drum(0,-1,0,r,r,h+1,stone,20);
    for(let i=0;i<7;i++){
      const a=i*Math.PI/14,b=(i+1)*Math.PI/14;
      drum(0,h+r*Math.sin(a),0,r*Math.cos(a),r*Math.cos(b),r*(Math.sin(b)-Math.sin(a)),color,20);
    }
    for(let j=0;j<20;j++){
      const a=j*TAU/20;
      box(r*Math.cos(a),h-3.4,r*Math.sin(a),.36,2.45,.36,j%3?lit:glass);
    }
    drum(0,h+r,0,r*.13,r*.13,r*.28,stone,8);
    drum(0,h+r*1.28,0,r*.18,0,r*.65,color,8);
  }
  function boat(x,z,s){
    origin(x,z,.42,0);box(0,.12,0,s*1.5,s*.16,s*.42,ivory);
    box(0,.2,0,.06,s*1.6,.06,wood);
    tri([.09,s*.35,0],[s*.6,s*.4,0],[.09,s*1.56,0],ivory);
    tri([-.09,s*.32,0],[-s*.52,s*.42,0],[-.09,s*1.24,0],stone);
  }
  const streets=[];
  const clearings=[
    [734,694,16],[682,693,15],[627,752,17],[742,565,16],[821,579,9],
    [1156,127,19],[1048,158,15],[796,423,14],[713,375,13],[849,387,10],
    [890,628,14],[445,683,11],[507,700,12],[969,234,17],[1348,710,13]
  ];
  const reserved=(x,z,margin=0)=>clearings.some(([a,b,r])=>(a-x)**2+(b-z)**2<(r+margin)**2);
  function village(x,z,r,angle,dense=false,clear=12){
    const cs=Math.cos(angle),sn=Math.sin(angle),point=(a,b)=>[x+cs*a-sn*b,z+sn*a+cs*b];
    for(let j=-Math.floor(r/14);j<=Math.floor(r/14);j++){
      const row=j*14,limit=Math.sqrt(r*r-row*row)*(.78+rng()*.47),bend=a=>Math.sin(a*.053+j*.6)*3.2;
      streets.push([-1,-.5,0,.5,1].map(t=>point(t*limit,row+bend(t*limit))));
      for(let i=-limit+2;i<limit;i+=5.8+rng()*3.5)for(const side of [-1,1]){
        if(rng()>(dense?.94:.67))continue;
        const [a,b]=point(i+side*.8,row+bend(i)+side*(3.4+rng()*.6));
        if(Math.hypot(a-x,b-z)<clear||shore(a,b)<4.1||reserved(a,b,2)||occupied.some(([u,v,d])=>(u-a)**2+(v-b)**2<(d+2.1)**2))continue;
        const w=3.4+rng()*3.6,d=2.7+rng()*1.7,f=dense?1+Math.floor(rng()*3):rng()<.13?2:1;
        const wall=[ivory,stone,rgb(0xd3a369),rgb(0xb48067),rgb(0xeee5cc),rgb(0xaaa698),rgb(0xd2c7a4),rgb(0xefcea0)][Math.floor(rng()*8)];
        house(a,b,w,d,(2.1+rng()*.58)*f,angle+.15*Math.cos(i*.053+j)+(rng()-.5)*.24+(rng()<.26?Math.PI/2:0),wall,roofs[Math.floor(rng()*roofs.length)],f);
      }
    }
    streets.push([point(-3,-r),point(0,0),point(3,r)]);
  }
  // 2026-12-07: The route starts on the Buda bank. Parliament stays across the river.
  const [bx,bz]=P(19.040,47.497);
  house(bx+27,bz-8,36,9,9,Math.PI/2,ivory,roofs[1],3);dome(bx+27,bz-8,5.6,15,roofs[1]);
  for(const side of [-1,1])for(const d of [8,16])tower(bx+24,bz-8+side*d,1.25,d===16?13:10,roofs[1]);
  origin(bx+27,bz-8);
  for(const side of [-1,1])for(let i=-17;i<=17;i+=2){
    if(Math.abs(i)<5)continue;
    const x=side*4.56;
    box(x,0,i,.45,10,.45,ivory);drum(x,10,i,.42,0,2.45,slate,6);
  }
  origin(bx,bz+21,0,0);box(3,3,0,58,.75,3.1,stone);
  for(const x of [-9,13]){
    box(x,0,0,2.1,3,3.3,stone);
    for(const z of [-1.5,1.5])box(x,3,z,1.3,5,.75,stone);
    box(x,8,0,1.7,.65,3.8,stone);
  }
  for(let i=0;i<44;i++){
    const x=-20+i,y=4.3+4*Math.cos((x+9)*Math.PI/22)**2;
    for(const z of [-1.5,1.5]){box(x,y,z,1.1,.16,.14,slate);if(i%2===0)box(x,3.6,z,.08,y-3.6,.08,slate);}
  }
  village(bx,bz,72,-.24,true,24);
  const [fx,fz]=anchors['székesfehérvár'];church(fx,fz,true);village(fx,fz,48,.24,true);
  const [kx,kz]=anchors['káloz'];church(kx,kz);village(kx,kz,34,-.38);
  const [sx,sz]=anchors['sárbogárd'];
  origin(sx,sz);for(const x of [-7,-2]){drum(x,-1,0,2.3,2.3,12,stone);drum(x,11,0,2.5,.1,2,slate);}
  drum(6,0,0,1.3,.85,12,stone);drum(6,12,0,1.1,3.7,2.3,stone);drum(6,14.3,0,3.7,3.6,2.9,slate);drum(6,17.2,0,3.6,0,1.1,slate);
  village(sx,sz,38,.34);
  const [gx,gz]=anchors['gárdony'];village(gx,gz+6,35,.12,false,3);
  origin(gx,gz,0,.55);box(0,0,-10,1.5,.43,23,wood);
  for(const [x,z] of [[gx-7,gz-15],[gx+9,gz-19],[gx+21,gz-12]])if(shore(x,z)<0)boat(x,z,2.4);
  const [lx,lz]=anchors.balaton;village(lx+14,lz+10,34,-.38,false,8);
  origin(lx,lz);drum(0,-1,0,2.4,1.45,12,ivory);drum(0,11,0,1.8,1.8,1.6,lit);drum(0,12.6,0,2,0,1.4,roofs[0]);
  for(let i=0;i<38;i++){const x=110+rng()*447,z=490+rng()*301;if(shore(x,z)<-5)boat(x,z,1.6+rng()*2.1);}
  const [mx,mz]=anchors['m7-es autópálya'];
  house(mx-11,mz-5,22,7,5,-.56,stone,slate,2);origin(mx+5,mz,.55);
  box(0,4,0,15,.65,7,roofs[0]);
  for(const x of [-5,0,5]){box(x,0,0,.42,4,.42,stone);box(x,0,0,1.3,1.8,.9,ivory);}
  origin(1022,711,0,.65);box(0,0,0,46,.7,2.7,slate);
  for(const x of [-8,8])box(x,-2,0,1,2,2.4,stone);
  // 2026-12-07: Carry the inset railway across the river beside the road bridge.
  origin(1030,690,0,.65);box(0,0,0,46,.65,3,stone);
  for(const z of [-.68,.68])box(0,.65,z,46,.15,.27,slate);
  const [px,pz]=anchors['pécs'];
  house(px,pz,21,12,9,0,stone,slate,2);
  for(const a of [-9,9])for(const b of [-5,5])tower(px+a,pz+b,1.8,15,slate);
  dome(px+17,pz+10,4.1,6,rgb(0x48645b));village(px,pz,45,.22,true,18);
  origin(px-17,pz+19);box(0,0,0,.4,8,.4,wood);box(0,6,0,10,1.8,.26,wood);
  tri([5,5.5,.13],[6.8,6.9,.13],[5,8.3,.13],wood);
  for(const [lon,lat] of [[17.91,47.093],[18.05,46.905],[18.93,46.96],[18.24,46.93],[17.89,46.915]]){
    const [x,z]=P(lon,lat);village(x,z,17,rng()-.5,false,1);
  }
  // 2026-12-07 — Streets, clearings and shore details are scenery, never additional people.
  const rand=random(418),paint=[0xa02d20,0x344968,0xc6c4ad,0x42484a,0x295447,0xd3b795].map(rgb);
  const tire=rgb(0x17191b),steel=rgb(0x849094),sand=rgb(0xbda985),red=rgb(0xb14b31);
  function car(x,z,angle,color,y=height(x,z)+.06){
    origin(x,z,angle,y);shadow(x,z,3.45,1.54,1.16,angle);
    box(0,.19,0,3.55,.57,1.52,color);
    for(const s of [-1,1]){
      box(1.17*s,.14,0,.53,.41,1.59,tire);
      for(const k of [-1,1]){
        box(1.17*s,.25,.80*k,.24,.20,.025,steel);
        box(1.79*s,.48,.48*k,.04,.16,.35,s===1?ivory:red);
      }
      quad([-1.13,.76,.70*s],[1.01,.76,.70*s],[.55,1.27,.57*s],[-.77,1.27,.57*s],glass);
      box(-.16,.76,.65*s,.09,.53,.11,color);
      const a=s===1?1.01:-1.13,b=s===1?.55:-.77;
      quad([a,.76,-.70],[a,.76,.70],[b,1.27,.57],[b,1.27,-.57],glass);
    }
    box(-.11,1.27,0,1.35,.09,1.16,color);
  }
  function lot(x,z,w,d,y,color){
    origin(x,z,0,y);box(0,-.55,0,w,.54,d,color);
    for(let i=0;i<220;i++)box((rand()-.5)*w,0,(rand()-.5)*d,.08+rand()*.31,.015,.10,rand()<.55?sand:slate);
  }
  lot(734,694,20,13,2.46,rgb(0x967e5c));
  for(const [i,[x,z,a]] of [[728,698,-1.4],[732,698,-1.63],[740,698,-1.5],[735,690,1.68],[739,690,1.36]].entries())
    car(x,z,a,paint[i],2.48);
  origin(734,694,0,2.46);
  for(const z of [-6.2,6.2]){
    for(let x=-9;x<=9;x+=3)box(x,0,z,.18,1,.18,wood);
    box(0,.62,z,18,.13,.14,wood);
  }
  box(8,0,2,.17,3,.17,steel);box(8,2,2,1.36,1.36,.12,paint[1]);
  box(7.80,2.2,2.08,.12,.91,.04,ivory);box(8,3,2.08,.47,.12,.04,ivory);
  box(8,2.66,2.08,.47,.12,.04,ivory);box(8.22,2.68,2.08,.12,.36,.04,ivory);
  streets.push([[723,693],[711,696],[700,697],[684,697]],[[656,721],[649,730],[638,732],[627,744]],
    [[627,744],[614,750],[608,762],[592,762],[580,774],[571,766],[560,771]]);
  house(627,744,6,4,2.45,.27,rgb(0x75573c),rgb(0x473e35));
  origin(627,744,.27);
  for(let i=-3;i<=3;i++)box(i,-.10,2.02,.09,2.55,.09,wood);
  box(0,0,3.15,6,.27,2,wood);box(0,2.35,3.15,6,.16,2,slate);
  for(const x of [-2.8,2.8])box(x,0,4,.15,2.4,.15,wood);
  // 2026-12-07 — Reeds follow the sampled waterline. Piers end in the water.
  function pier(x,z,angle,length){
    origin(x,z,angle,.40);
    for(let i=0;i<length*2;i++)box(0,0,-i*.5,1.8,.16,.48,i%4?wood:sand);
    for(let i=0;i<length;i+=3)for(const s of [-1,1])box(s*.78,-1,-i,.14,1.42,.14,wood);
    box(0,0,-length,5,.17,1.55,wood);
  }
  pier(679,691,0,12);pier(443,685,-.41,15);
  for(const [cx,cz,angle,n] of [[682,692,0,6],[445,683,-.45,8],[849,386,.04,5]]){
    for(let i=0;i<n;i++){
      const a=(i-n/2)*2.7,x=cx+a*Math.cos(angle),z=cz+a*Math.sin(angle)+1+rand()*1.4;
      if(shore(x,z)<.55||Math.abs(a+3)<1.7)continue;
      origin(x,z,angle+rand()*.35);box(0,.035,0,1.05,.05,1.8,paint[i%6]);
      if(cx!==682||i%3===0){
        box(.62,0,.34,.06,1.92,.06,wood);
        for(let j=0;j<12;j++){
          const pt=k=>[.62+1.10*Math.cos(k*Math.PI/6),1.63,.34+1.10*Math.sin(k*Math.PI/6)];
          tri(pt(j+1),pt(j),[.62,2.11,.34],j%2?ivory:paint[i%6]);
        }
      }
    }
  }
  for(const [cx,cz,rx,rz] of [[684,669,43,23],[835,378,12,7],[875,384,8,3]]){
    for(let i=0;i<1800;i++){
      const x=cx+(rand()*2-1)*rx,z=cz+(rand()*2-1)*rz,d=shore(x,z);
      if(d<-.94||d>.92||reserved(x,z,-1))continue;
      origin(x,z,rand()*TAU);
      for(let j=0;j<11;j++){
        const a=rand()-.5,h=.39+rand()*1.19;
        tri([a-.10,-.13,0],[a+.10,-.13,0],[a*1.52,h,rand()*.44],j%3?rgb(0x718537):rgb(0xada34e));
      }
    }
  }
  // 2026-12-07 — The rest stop has parked articulated trucks beside the fuel canopy.
  lot(969,234,27,16,10.06,slate);
  for(let i=0;i<6;i++){
    const x=959+i*4;
    origin(x,234,0,10.08);
    box(-1.7,0,0,.09,.04,13,ivory);
    if(i===2)continue;
    box(0,.50,-1,2.35,2.48,8, i%2?ivory:steel);box(0,.29,4.45,2.32,2.49,2.30,paint[i]);
    box(0,1.65,5.61,2.12,.71,.07,glass);box(0,.63,5.61,1.3,.56,.06,tire);
    for(const z of [-4,-3,2,5])box(0,0,z,2.43,.70,.57,tire);
    shadow(x,234,2.35,11,3,0);
  }
  streets.push([[970,241],[987,245],[1000,251]]);
  // 2026-12-07 — Vineyard rows drape over the slope above the village workshop.
  for(let i=-7;i<=7;i++)for(let j=-10;j<=10;j++){
    const x=742+i*1.8+j*.27,z=565+j*.93;
    origin(x,z,-.27);box(0,-.32,0,.61,.91+rand()*.57,1.02,rgb(i%3?0x485721:0x718133));
    if(j%5===0)box(.22,-.16,0,.13,1.67,.13,wood);
  }
  house(758,569,7,4,2.6,.25,ivory,red);streets.push([[758,570],[765,581],[783,593]]);
  house(821,579,12,6,4,0,stone,slate);
  origin(821,579);for(const x of [-3,2])for(let i=0;i<9;i++)box(x,.32*i,3.14,3.7,.31,.11,i===7?glass:steel);
  car(818,585,.2,paint[0]);car(824,585,-.6,paint[2]);
  // 2026-12-07 — The stadium has a recessed pitch, open stands and floodlights.
  origin(1156,127,.18);box(0,-2,0,24,2.4,15,rgb(0x488344));
  for(let j=0;j<40;j++){
    const at=k=>[14*Math.cos(k*TAU/40),.39,9*Math.sin(k*TAU/40)];
    tri([0,.39,0],at(j+1),at(j),rgb(0x488344));
  }
  for(const x of [-11,0,11])box(x,.41,0,.14,.03,13,ivory);
  for(const z of [-6.5,6.5])box(0,.41,z,22,.03,.14,ivory);
  for(let j=0;j<40;j++){
    const at=(k,r,y)=>[r*17*Math.cos(k*TAU/40),y,r*11*Math.sin(k*TAU/40)];
    const band=(r,y,s,h,col)=>quad(at(j,r,y),at(j+1,r,y),at(j+1,s,h),at(j,s,h),col);
    band(1,-2,1,5,stone);band(1,5,.89,5.32,ivory);band(.77,.37,.94,4.6,j%4?paint[1]:steel);
  }
  for(const x of [-13,13])for(const z of [-9,9]){
    box(x,-1,z,.20,10,.20,steel);box(x,8,z,2.4,1,.3,lit);
  }
  for(const [x,z,floors,wall,roof] of [[1048,158,3,ivory,red],[890,628,2,rgb(0xe4bc78),roofs[1]],[1348,710,5,stone,slate]]){
    house(x,z,20,6,2.64*floors,0,wall,roof,floors);
    for(const s of [-1,1])house(x+8*s,z+5,8,4,2.64*floors,Math.PI/2,wall,roof,floors);
    origin(x,z);box(0,3,4,5,.39,3,ivory);
    for(const a of [-2,-.8,.8,2])box(a,-.4,5,.18,3.4,.18,stone);
    if(floors===5){
      for(const side of [-1,1])for(let j=1;j<5;j++){
        box(8*side,j*2.64,9.5,4,.17,1.1,steel);
        box(8*side,j*2.64+.16,10,4,.7,.10,j%2?red:stone);
      }
    }else if(floors===3){
      for(const a of [-2,-.8,.8,2])box(a,3.4,5,.23,4.37,.23,ivory);
      tri([-3,7.68,5.21],[3,7.68,5.21],[0,9.25,5.21],stone);
    }else{
      box(0,5,2.75,3.6,2.3,1.5,wall);
      drum(0,7.3,2.75,2.14,.1,1.85,slate,8);
      for(let j=0;j<16;j++){
        const at=k=>[.74*Math.cos(k*TAU/16),6.18+.74*Math.sin(k*TAU/16),3.52];
        tri([0,6.18,3.52],at(j),at(j+1),ivory);
      }
      box(0,6.16,3.54,.08,.52,.04,glass);box(.18,6.16,3.54,.38,.08,.04,glass);
    }
  }
  for(let i=0;i<3;i++)house(796,417+5*i,19,4.7,4.3,0,steel,slate);
  origin(796,423);
  for(const x of [-6,0]){
    drum(x,-1,-10,1.26,.70,16,red);
    for(const y of [11,13,15])drum(x,y,-10,.91,.90,.61,ivory);
  }
  origin(713,375);drum(0,-.7,0,4.1,4.1,1.22,stone,24);drum(0,.52,0,3.78,3.78,.04,rgb(0x63919c),24);
  c.fillStyle='#658442';c.beginPath();c.ellipse(713,375,13,11,0,0,TAU);c.fill();
  streets.push(Array.from({length:17},(_,i)=>[713+7*Math.cos(i*TAU/16),375+7*Math.sin(i*TAU/16)]),
    [[797,431],[789,431],[780,425]],[[1348,717],[1359,720],[1372,716]]);
  drum(0,.52,0,.38,.22,2,stone);drum(0,2.48,0,1.1,1.2,.2,stone);
  for(const s of [-1,1])for(const x of [-5,5]){
    box(x,.48,5*s,2.7,.19,.59,wood);box(x,.54,5.28*s,2.7,.56,.10,wood);
    for(const dx of [-1,1])box(x+dx,0,5*s,.14,.51,.44,slate);
  }
  // 2026-12-07 — An unfinished hotel and lattice crane on the Balaton shore.
  origin(507,700);box(0,-2,0,15,2.1,9,steel);
  for(let i=0;i<4;i++){
    box(0,i*2.8,0,15,.30,9,stone);
    for(const x of [-7,-3,1,4,7])for(const z of [-4,4])box(x,i*2.8,z,.30,2.8,.30,steel);
  }
  const ochre=rgb(0xe4a623);
  for(const x of [-.5,.5])for(const z of [5.5,6.5])box(x,-1,z,.14,20,.14,ochre);
  for(let i=0;i<=18;i++)box(0,i,6,1.12,.10,1.12,ochre);
  for(const y of [18,19])box(4,y,6,24,.17,.53,ochre);
  for(let x=-8;x<=16;x++)box(x,18,6,.11,1,.21,ochre);
  box(-7,17,6,2,1,1.4,steel);box(1,17,6,1.4,1,1,glass);box(12,10,6,.05,8,.05,tire);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('dye',new T.Float32BufferAttribute(dyes,3));
  geo.computeVertexNormals();
  return {geo,occupied,streets,reserved};
}

// 2026-12-07 — Sample the same triangles for the camera and all ground contacts.
function surface(T){
  const cols=345,rows=240,stride=cols+1,count=stride*(rows+1);
  const xyz=new Float32Array(count*3),banks=new Float32Array(count),woods=new Float32Array(count);
  const triangles=[],wet=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*stride+i,x=X+i*W/cols,z=Z+j*H/rows;
    const [y,d,g]=relief(x,z);
    xyz[k*3]=x;xyz[k*3+1]=y;xyz[k*3+2]=z;banks[k]=d;woods[k]=g;
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*stride+i;
    triangles.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
    if(Math.min(banks[k],banks[k+1],banks[k+stride],banks[k+stride+1])<0)
      wet.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
  }
  function sample(data,x,z,step=1,offset=0){
    const u=clamp((x-X)/W)*cols,v=clamp((z-Z)/H)*rows;
    const i=Math.min(cols-1,Math.floor(u)),j=Math.min(rows-1,Math.floor(v));
    const a=u-i,b=v-j,k=(j*stride+i)*step+offset;
    return a+b<1?data[k]*(1-a-b)+data[k+step]*a+data[k+stride*step]*b:
      data[k+(stride+1)*step]*(a+b-1)+data[k+step]*(1-b)+data[k+stride*step]*(1-a);
  }
  function mesh(vertices,indices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(vertices,3));
    g.setAttribute('shore',new T.BufferAttribute(banks,1));g.setAttribute('grove',new T.BufferAttribute(woods,1));
    g.setIndex(indices);g.computeVertexNormals();return g;
  }
  const water=xyz.slice();for(let i=1;i<water.length;i+=3)water[i]=0;
  return {land:mesh(xyz,triangles),water:mesh(water,wet),
    height:(x,z)=>Math.max(0,sample(xyz,x,z,3,1)),shore:(x,z)=>sample(banks,x,z),grove:(x,z)=>sample(woods,x,z)};
}
function paths(c,streets){
  const all=[];
  c.lineJoin='round';c.lineCap='round';
  function stroke(points,width,tone){
    c.beginPath();for(const [x,z] of points)c.lineTo(x,z);
    c.strokeStyle=tone;c.lineWidth=width;c.stroke();
  }
  for(const [i,list] of [...roads,...streets].entries()){
    const path=curve(list),width=i===0?4.3:i<roads.length?2.3:1.55;
    all.push(path);
    stroke(path,width+1.7,'#565139');stroke(path,width+.65,'#b6a983');stroke(path,width,i===0?'#686b68':'#c7b68f');
    if(i===0){stroke(path,.42,'#c0b88e');}
  }
  // 2026-12-07: Dark sleepers and pale ballast stay readable at map scale.
  c.save();
  for(const line of railLines){
    const path=curve(line);all.push(path);
    stroke(path,3.1,'#585348');stroke(path,2.4,'#d1bd99');
    c.setLineDash([.8,2.3]);stroke(path,2.6,'#493e35');c.setLineDash([]);
    stroke(path,1.55,'#524c43');stroke(path,.75,'#d1bd99');
  }
  c.restore();
  return all;
}
function trees(T,c,terrain,occupied,paths,rng,material,reserved){
  const shade=document.createElement('canvas');shade.width=shade.height=48;
  const brush=shade.getContext('2d'),gradient=brush.createRadialGradient(24,24,1,24,24,24);
  gradient.addColorStop(0,'rgba(13,21,15,.75)');gradient.addColorStop(.58,'rgba(22,29,17,.49)');gradient.addColorStop(1,'rgba(22,29,17,0)');
  brush.fillStyle=gradient;brush.fillRect(0,0,48,48);
  const items=[],blocked=new Set(),key=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*2048;
  for(const [x,z,r] of occupied)for(let a=-r;a<=r;a+=3)for(let b=-r;b<=r;b+=3)blocked.add(key(x+a,z+b));
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],n=Math.ceil(Math.hypot(a-x,b-z)/2);
    const trail=x>540&&x<775&&z>665&&z<790;
    for(let j=0;j<n;j++){
      const u=mix(x,a,j/n),v=mix(z,b,j/n);
      blocked.add(key(u,v));
      if(trail)for(const dx of [-4,0,4])for(const dz of [-4,0,4])blocked.add(key(u+dx,v+dz));
    }
  }
  function plant(x,z,r,planted=false){
    if(terrain.shore(x,z)<1||(!planted&&(blocked.has(key(x,z))||reserved(x,z)))||terrain.height(x,z)>81+21*noise(x,z,7))return;
    const y=terrain.height(x,z),h=r*(.92+rng()*.93);
    const tint=rng(),species=noise(x,z,33),exposure=clamp(.8+(terrain.height(x+6,z-3)-terrain.height(x-6,z+3))*.043);
    const color=new T.Color(.71+.57*tint+.12*species,.77+.34*tint-.05*species,.71+.34*rng());
    color.multiplyScalar(.52+.53*exposure);
    items.push({x,z,y:y+h*.82,r,h,color});
    c.save();c.translate(x,z);c.rotate(-.42);
    c.drawImage(shade,-r*.96,-r*1.29,r*4.3,r*2.58);c.restore();
  }
  for(let i=0;i<16;i++){
    if(i%4===0)continue;
    plant(713+10.5*Math.cos(i*TAU/16),375+10*Math.sin(i*TAU/16),1.7+rng()*.75,true);
  }
  for(let i=0;i<210000;i++){
    const x=rng()*1900-200,z=rng()*1150-135;
    const g=terrain.grove(x,z),v=noise(x,z,28)+.45*noise(x,z,8);
    const density=g+v*.23;
    if(rng()<(density>.02?.91:density>-.09?.15:.007))plant(x,z,.91+rng()*2.81);
  }
  for(let i=0;i<5100;i++){
    const x=644+(rng()-.5)*266,z=723+(rng()-.5)*149;
    if(terrain.grove(x,z)>.16)plant(x,z,1.15+rng()*2.37);
  }
  for(const [x,z,r] of occupied){
    plant(x+r+1,z-1,1.25+rng()*1.8);
    plant(x-r,z+2,1+rng()*1.6);
    plant(x+r*.7,z+4,.8+rng());
  }
  for(const path of paths.slice(0,roads.length))for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],n=Math.hypot(a-x,b-z),side=rng()<.5?-1:1;
    for(let j=0;j<n;j+=5+rng()*5)if(rng()<.67){
      const s=side*(4+rng()*2);plant(x+((a-x)*j-(b-z)*s)/n,z+((b-z)*j+(a-x)*s)/n,1.3+rng()*1.5);
    }
  }
  const geo=new T.PlaneGeometry(2,2),mesh=new T.InstancedMesh(geo,material,items.length),matrix=new T.Matrix4();
  items.forEach(({x,y,z,r,h,color},i)=>{
    matrix.makeScale(r*1.32,h*1.17,r);matrix.setPosition(x,y,z);
    mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);
  });
  mesh.computeBoundingSphere();return mesh;
}

// 2026-12-07 — Warm pools follow built sites, never the lake surface.
function lighting(T,sites){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d',{alpha:false});c.translate(-X,-Z);
  const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
  const g=stamp.getContext('2d'),halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'rgba(255,255,255,.95)');halo.addColorStop(.16,'rgba(255,255,255,.55)');
  halo.addColorStop(.52,'rgba(255,255,255,.13)');halo.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=halo;g.fillRect(0,0,64,64);
  for(const [x,z,r] of sites){
    const radius=Math.min(13,r*1.8);
    c.drawImage(stamp,x-radius,z+2-radius,radius*2,radius*2);
  }
  const texture=new T.CanvasTexture(canvas);texture.flipY=false;
  return texture;
}
function streetLights(T,sites,height,uniforms){
  const points=[];
  for(const [x,z,r] of sites){
    points.push(x,height(x,z)+2.1,z+Math.min(4,r));
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(2900./max(1.,-v.z),3.,28.);
    }`,
    fragmentShader:`uniform float slot;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float glow=pow(max(0.,1.-r),2.)*.32+exp(-r*r*31.);
      gl_FragColor=vec4(1.,.61,.19,glow*(slot>2.5?1.:.54));
    }`});
  return new T.Points(geo,mat);
}

// 2026-12-07 — The southern destination is beyond the regional frame.
function directionSign(T,height){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const c=canvas.getContext('2d');c.fillStyle='#62442a';c.fillRect(0,0,512,96);
  c.fillStyle='#fff2cb';c.font='bold 75px Georgia';c.textAlign='center';c.fillText('PÉCS  →',256,74);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(10,1.8),new T.MeshBasicMaterial({map:texture}));
  const [x,z]=anchors['pécs'];sign.position.set(x-17,height(x-17,z+19)+6.9,z+19.14);
  return sign;
}

export function buildLandscape(T,slot=1,atlas=null){
  const group=new T.Group(),rng=random(20261207),terrain=surface(T);
  const {canvas,c}=farmland(atlas,rng);
  const towns=architecture(T,c,terrain.height,terrain.shore,rng);
  const ground=new T.CanvasTexture(canvas);ground.flipY=false;ground.anisotropy=4;
  const lamps=lighting(T,towns.occupied);
  const uniforms={slot:{value:slot},seconds:{value:0},sky:{value:new T.Vector3()},ground:{value:ground},lanterns:{value:lamps}};
  const land=new T.ShaderMaterial({uniforms,vertexShader:terrainVertex,fragmentShader:terrainFragment});
  const detail=new T.ShaderMaterial({uniforms,vertexShader:objectVertex,fragmentShader:objectFragment,side:T.DoubleSide});
  const crowns=foliage(T,random(742));
  const green=new T.ShaderMaterial({uniforms:{...uniforms,crowns:{value:crowns}},vertexShader:crownVertex,fragmentShader:crownFragment});
  const lanes=paths(c,towns.streets);
  const forest=trees(T,c,terrain,towns.occupied,lanes,rng,green,towns.reserved);
  const lights=streetLights(T,towns.occupied,terrain.height,uniforms);
  const sign=directionSign(T,terrain.height);
  group.add(new T.Mesh(terrain.land,land),new T.Mesh(terrain.water,land),new T.Mesh(towns.geo,detail),forest,lights,sign);
  function setSlot(next){
    uniforms.slot.value=next;uniforms.sky.value.set(...rgb(parseInt(paper(next).slice(1),16)));
    lights.visible=next>=2;sign.material.color.set(next===3?0x929fba:0xffffff);
  }
  function setTime(seconds){uniforms.seconds.value=Number.isFinite(seconds)?seconds:0;}
  setSlot(slot);
  let disposed=false;
  return {group,height:terrain.height,setSlot,setTime,dispose(){
    if(disposed)return;disposed=true;
    for(const mesh of group.children)mesh.geometry.dispose();
    sign.material.map.dispose();sign.material.dispose();forest.dispose();lights.material.dispose();lamps.dispose();land.dispose();detail.dispose();green.dispose();crowns.dispose();ground.dispose();group.clear();
    canvas.width=canvas.height=1;
  }};
}
