// 2026-12-07 — Relief traced on the nine 600 × 400 previews. Heights are map units.
// The original photograph supplies every visible surface, including the façades.
const plates={
  kalozhatara:{
    hills:[[74,39,114,78,119],[104,99,131,104,33],[291,69,97,70,49],[368,34,88,55,28],[530,143,123,80,13]],
    water:[[43,302,79,273,92,244,156,229,223,255,289,275,303,290,230,344,184,356,130,348,83,318,48,312]]
  },
  budapest:{
    hills:[[25,102,120,124,38],[106,220,78,54,12],[548,321,130,90,10]],
    water:[[153,0,202,0,198,58,206,91,163,98],[166,110,218,102,233,158,268,241,202,253,175,168],
      [205,266,272,255,285,310,242,400,155,400,213,354,222,311]],
    roofs:[
      [21,419,19,493,16,511,36,457,48,424,40],[19,378,102,482,102,492,113,382,114],
      [30,302,141,338,127,372,143,371,156,306,159],[31,332,47,336,81,329,91],
      [15,345,65,363,72,366,85,341,82],[16,496,175,516,155,562,151,594,167,598,185,571,194,505,185],
      [20,497,138,541,129,545,139,493,146],[15,409,175,434,163,464,169,430,184],
      [14,441,206,467,191,490,199,471,209],[21,379,255,426,251,429,266,379,270],
      [20,444,264,468,255,482,268,453,277],[14,503,302,524,295,558,308,541,316],
      [14,61,266,130,282,146,295,104,302,78,284],[11,16,330,49,318,85,335,48,349],
      [13,360,344,409,344,423,360,368,362],[13,274,18,307,21,318,34,289,39],
      [10,72,132,102,127,117,141,80,146],[7,159,97,223,89,224,97,161,105],
      [8,183,255,280,237,284,245,184,264]
    ]
  },
  m7esautopalya:{
    hills:[[15,21,111,71,11],[554,364,114,73,9]],
    roofs:[[25,422,42,556,41,569,93,430,94],[10,274,66,308,66,309,80,274,80],
      [11,58,92,85,80,96,95,70,102],[19,457,260,545,260,553,289,463,290],
      [12,337,274,379,274,382,292,336,292],[10,226,290,269,290,269,303,226,303],
      [13,34,266,119,266,118,281,54,280,43,313,25,312]]
  },
  pecs:{
    hills:[[107,32,212,132,47],[375,24,127,117,26],[534,327,149,99,13]],
    roofs:[[32,270,157,385,141,400,153,278,172],[23,162,130,197,121,208,131,172,144],
      [24,188,201,227,188,241,196,202,210],[22,363,102,397,95,412,102,375,115]]
  },
  sarbogard:{
    hills:[[87,28,183,80,15],[500,307,177,160,18]],
    roofs:[[22,93,117,119,106,135,136,229,123,204,107,226,101,256,138,117,161],
      [13,269,128,302,105,321,114,287,143],[11,365,172,391,154,419,159,391,184]]
  },
  balaton:{
    hills:[[80,11,165,68,26],[469,8,161,69,17]],
    water:[[0,167,38,193,60,226,89,242,91,201,116,181,152,183,166,207,151,251,185,281,243,304,
      295,313,327,294,376,290,428,303,463,331,558,339,600,348,600,400,0,400]],
    roofs:[[16,86,109,123,57,197,53,241,78,238,118,212,134,199,117,208,82,161,78,142,116],
      [23,418,94,509,91,520,119,419,122],[31,495,76,500,75,506,125,500,129],
      [10,350,242,397,242,397,257,350,257],[14,289,88,318,84,332,103,285,108],
      [11,473,216,489,204,503,219,484,223],[10,293,246,308,234,321,246,306,253]]
  },
  szekesfehervar:{
    hills:[[108,14,197,94,20],[554,18,159,86,15]],
    roofs:[[19,344,165,380,140,449,138,466,172,351,181],[23,409,44,473,38,523,54,514,79,479,83,459,58,414,67],
      [29,285,95,294,81,307,92,306,112,286,112],[17,143,209,168,196,190,205,186,217,145,218],
      [16,216,234,257,229,270,238,219,247],[17,137,53,195,43,203,55,139,65],
      [12,247,316,364,314,364,329,250,330],[13,481,300,525,295,539,317,492,323],
      [14,461,228,521,229,518,253,459,251],[15,371,242,419,235,424,247,378,255],
      [16,496,177,552,187,547,199,495,187],[13,21,349,89,350,83,383,19,376]]
  },
  gardony:{
    hills:[[55,26,125,109,28],[432,6,222,86,11]],
    water:[[101,400,231,366,198,329,176,285,301,225,345,209,407,244,463,210,475,202,544,181,
      600,141,600,400]],
    roofs:[[18,96,132,165,111,181,125,108,146],[22,136,19,179,2,210,16,211,40,162,53,133,43],
      [17,4,85,12,43,52,39,73,76,52,99],[16,137,210,149,173,174,172,182,196,163,215],
      [13,320,180,339,140,373,147,388,180,364,197]]
  },
  kaloz:{
    hills:[[65,55,115,93,51],[269,19,140,76,15],[503,41,135,74,22],[516,318,147,162,14]],
    water:[[8,345,65,321,114,320,168,346,211,400,67,400,7,373]],
    roofs:[[15,223,200,244,185,287,185,297,205,228,209],[13,341,129,373,119,403,134,344,142],
      [12,206,123,252,111,272,124,219,136],[12,341,205,383,203,407,233,386,236,381,219,341,218]]
  }
};

const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const key=name=>String(name).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
const width=600,rows=400,stride=width+1,count=stride*(rows+1);

function canvas(){
  const el=document.createElement('canvas');el.width=stride;el.height=rows+1;
  return el.getContext('2d',{willReadFrequently:true});
}
function paint(ctx,coords,tone){
  ctx.fillStyle=tone;ctx.beginPath();
  for(let i=0;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
  ctx.closePath();ctx.fill();
}
function soften(src,r){
  const temp=new Float32Array(count),out=new Float32Array(count);
  function pass(input,output,n,lines,step,skip){
    for(let j=0;j<lines;j++){
      const start=j*skip,at=i=>input[start+Math.max(0,Math.min(n-1,i))*step];
      let sum=0;
      for(let i=-r;i<=r;i++)sum+=at(i);
      for(let i=0;i<n;i++){
        output[start+i*step]=sum/(2*r+1);sum+=at(i+r+1)-at(i-r);
      }
    }
  }
  pass(src,temp,stride,rows+1,1,stride);pass(temp,out,rows+1,stride,stride,1);
  return out;
}

// 2026-12-07 — Restrict gradients so pitched views retain the photographed façades.
function slopes(a,limit){
  for(let i=0;i<count;i++){
    if(i%stride)a[i]=Math.max(a[i],a[i-1]-limit);
    if(i>=stride)a[i]=Math.max(a[i],a[i-stride]-limit);
  }
  for(let i=count-1;i>=0;i--){
    if(i%stride<width)a[i]=Math.max(a[i],a[i+1]-limit);
    if(i<count-stride)a[i]=Math.max(a[i],a[i+stride]-limit);
  }
}
function elevation(image,plate){
  const c=canvas(),read=()=>c.getImageData(0,0,stride,rows+1).data;
  c.drawImage(image,0,0,stride,rows+1);
  const pixels=read(),luma=new Float32Array(count);
  for(let i=0;i<count;i++)luma[i]=(pixels[i*4]+2*pixels[i*4+1]+pixels[i*4+2])/4;
  const mean=soften(luma,4),rough=soften(luma.map((v,i)=>Math.abs(v-mean[i])),4);
  c.clearRect(0,0,stride,rows+1);
  for(const [h,...poly] of plate.roofs||[])paint(c,poly,'rgb('+h+',0,0)');
  const roofs=read();
  c.clearRect(0,0,stride,rows+1);
  for(const poly of plate.water||[])paint(c,poly,'white');
  const water=read(),wet=soften(Float32Array.from({length:count},(_,i)=>water[i*4+3]/255),4);
  const form=new Float32Array(count),ground=new Float32Array(count);
  for(let i=0;i<count;i++){
    const x=i%stride,y=(i/stride)|0,j=i*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2];
    const texture=smooth((rough[i]-4)/15);
    const leaf=smooth((g-r+13)/24)*smooth((g-b-4)/26)*(1-smooth((mean[i]-83)/53));
    const tile=smooth((r-g-10)/28)*smooth((g-b-1)/18)*smooth((r-64)/62);
    const canopy=leaf*(3+texture*9+clamp((luma[i]-mean[i]+36)/72)*3);
    const house=tile*(6+texture*5);
    form[i]=Math.max(canopy,house,roofs[j]*roofs[j+3]/255)*(1-wet[i]);
    let h=0;
    for(const [cx,cy,rx,ry,scale] of plate.hills||[]){
      const u=(x-cx)/rx,v=(y-cy)/ry;
      h+=scale*Math.exp(-1.45*(u*u+v*v));
    }
    ground[i]=h*(1-wet[i]);
  }
  slopes(form,1.04);
  const detail=soften(form,2);
  for(let i=0;i<count;i++)ground[i]=(ground[i]+detail[i])*(1-wet[i]);
  slopes(ground,1.58);
  c.canvas.width=c.canvas.height=1;
  return soften(ground,1);
}

// 2026-12-07 — Beyond the plate, soften the reflected colour into a distant backdrop.
const vertexShader=`
varying vec2 plateUV;
void main(){
  plateUV=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform sampler2D photo;
uniform vec2 size;
varying vec2 plateUV;
void main(){
  vec2 p=plateUV*size;
  float d=length(max(max(-p,p-size),vec2(0.)));
  float edge=smoothstep(0.,96.,d);
  vec2 drift=vec2(sin(p.y*.016+p.x*.008),cos(p.x*.009-p.y*.011));
  vec2 coord=plateUV+drift*edge*.015;
  float blur=smoothstep(0.,40.,d)*4.1+edge*1.45;
  vec3 c=texture2D(photo,coord,blur).rgb;
  float farField=smoothstep(65.,650.,d);
  float luma=dot(c,vec3(.22,.68,.10));
  c=mix(c,vec3(luma),edge*.16+farField*.28);
  c*=1.-edge*.20-farField*.52;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export function buildRelief(T,image,townName,points,height,dayImage=image){
  const name=key(townName),plate=plates[name==='region'?'kalozhatara':name]||{},values=elevation(dayImage||image,plate);
  const h=height||800;
  // Pin heights interpolate the exact triangle under the saved point.
  function heightAt(x,y){
    const u=clamp(x/1200)*width,v=clamp(y/h)*rows;
    const a=Math.min(width-1,Math.floor(u)),b=Math.min(rows-1,Math.floor(v));
    const i=b*stride+a,s=u-a,t=v-b;
    return s+t<=1?values[i]*(1-s-t)+values[i+1]*s+values[i+stride]*t:
      values[i+stride+1]*(s+t-1)+values[i+1]*(1-t)+values[i+stride]*(1-s);
  }
  // Widen successive cells outside the original rectangle without a seam at the boundary.
  const apron=18,cols=width+2*apron+1,lines=rows+2*apron+1;
  const xyz=new Float32Array(cols*lines*3),uv=new Float32Array(cols*lines*2);
  const indices=new Uint32Array((cols-1)*(lines-1)*6);
  const extend=n=>2*n+n*n*n*1.12;
  const axis=(i,n,size)=>i<0?-extend(-i):i>n?size+extend(i-n):i*size/n;
  let k=0;
  for(let j=0;j<lines;j++)for(let i=0;i<cols;i++){
    const x=axis(i-apron,width,1200),y=axis(j-apron,rows,h),v=j*cols+i;
    const outside=Math.hypot(Math.max(0,-x,x-1200),Math.max(0,-y,y-h));
    xyz[3*v]=x;xyz[3*v+1]=heightAt(x,y)*(1-smooth(outside/320));xyz[3*v+2]=y;
    uv[2*v]=x/1200;uv[2*v+1]=1-y/h;
    if(i===cols-1||j===lines-1)continue;
    indices[k++]=v;indices[k++]=v+cols;indices[k++]=v+1;
    indices[k++]=v+1;indices[k++]=v+cols;indices[k++]=v+cols+1;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  const photo=new T.Texture(image);photo.colorSpace=T.SRGBColorSpace;
  photo.wrapS=photo.wrapT=T.MirroredRepeatWrapping;photo.anisotropy=4;photo.needsUpdate=true;
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,toneMapped:false,fog:false,
    uniforms:{photo:{value:photo},size:{value:new T.Vector2(1200,h)}}});
  const group=new T.Group();group.add(new T.Mesh(geometry,material));
  let disposed=false;
  return {group,heightAt,dispose(){
    if(disposed)return;
    disposed=true;group.clear();geometry.dispose();material.dispose();photo.dispose();
  }};
}
