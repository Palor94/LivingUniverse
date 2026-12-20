// 2026-12-07: Hand measurements on 640-wide reference frames, independent of display crop.
// Interpolate inverse distance. A flat ground plane is linear in image height in this space.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const slope=(a,b,atA,atB)=>x=>atA+(atB-atA)*clamp((x-a)/(b-a));
const scenes=new Map();
function frame(key,height,horizon,foot){
  const ground=y=>Math.max(1/2.6,(y-horizon)/(foot-horizon));
  const layers=[];
  scenes.set(key,{height,ground,layers});
  // 2026-12-07: Feather occlusions so the texture stays connected during small camera moves.
  function poly(value,vertices,fade=12){
    const xs=[],ys=[],edges=[];
    for(let i=0;i<vertices.length;i+=2){
      const x=vertices[i],y=vertices[i+1],j=(i+2)%vertices.length;
      const dx=vertices[j]-x,dy=vertices[j+1]-y;
      xs.push(x);ys.push(y);edges.push({x,y,dx,dy,len:dx*dx+dy*dy});
    }
    layers.push({value,edges,fade,left:Math.min(...xs)-fade,right:Math.max(...xs)+fade,
      top:Math.min(...ys)-fade,bottom:Math.max(...ys)+fade});
  }
  function rect(value,l,t,r,b,fade){poly(value,[l,t,r,t,r,b,l,b],fade);}
  return {poly,rect,ground};
}
export function hasDepth(key){return scenes.has(key);}
export function photoDepth(key,u,v){
  const scene=scenes.get(key);
  if(!scene||!Number.isFinite(u)||!Number.isFinite(v))return 1;
  const x=clamp(u)*640,y=clamp(v)*scene.height;
  let z=scene.ground(y);
  for(const p of scene.layers){
    if(x<p.left||x>p.right||y<p.top||y>p.bottom)continue;
    let inside=false,distance=p.fade*p.fade;
    for(const e of p.edges){
      const a=x-e.x,b=y-e.y;
      if((b<0)!==(b<e.dy)&&a<b*e.dx/e.dy)inside=!inside;
      const t=clamp((a*e.dx+b*e.dy)/e.len);
      distance=Math.min(distance,(a-t*e.dx)**2+(b-t*e.dy)**2);
    }
    const weight=smooth(.5+(inside?1:-1)*Math.sqrt(distance)/(2*p.fade));
    const front=typeof p.value==='function'?p.value(x,y):p.value;
    z+=(front-z)*weight;
  }
  return 1/Math.max(1/2.6,Math.min(2.5,z));
}

// 2026-12-07: The front piers flank the path. Both open leaves recede into the garden.
{
  const {poly,rect}=frame('f4a3612e-c77b-4fd1-9948-d941e9f9f661',430,167,252);
  poly(1,[24,28,397,54,457,130,429,252,36,252]);
  rect(.94,326,134,430,246);
  rect(.83,238,156,284,242,9);
  poly(.9,[405,129,668,92,668,254,399,251],24);
  poly(1.42,[274,-32,680,-32,680,151,488,119],28);
  rect(2.20,-24,207,178,356);
  rect(2.28,507,205,664,364);
  rect(2.23,136,198,179,356,9);
  rect(2.31,509,198,553,363,9);
  poly(slope(178,216,2.2,1.91),[176,205,217,212,217,325,176,350],9);
  poly(slope(418,510,1.94,2.28),[418,210,510,205,510,355,418,333],10);
}
{
  const {poly,rect}=frame('/corner-lane.jpg',360,144,208);
  poly(1,[194,106,326,52,628,38,656,211,207,205]);
  rect(.79,381,126,421,204,10);
  poly(slope(102,286,.78,2.31),[102,164,288,178,288,297,102,198]);
  rect(2.32,264,179,295,297,9);
  rect(2.49,524,180,664,315);
  poly(slope(295,342,2.32,2.06),[294,182,342,181,342,276,294,295]);
  poly(slope(483,525,2.06,2.49),[483,180,525,183,525,310,483,282]);
  poly(2.06,[544,-22,674,-22,674,50,608,103,620,260,581,259,567,108],18);
  poly(1.88,[372,-27,670,-27,670,72,540,99,503,43,412,52],26);
  rect(.92,140,-16,152,185,8);
  poly(1.08,[-18,19,25,100,23,210,-18,224]);
}
{
  const {poly,rect}=frame('/corner-street.jpg',427,169,222);
  poly(slope(228,291,1,.4),[217,103,289,165,289,189,217,224]);
  poly(slope(299,470,.4,1.18),[299,160,472,101,472,236,299,188]);
  poly(1,[-20,31,172,65,238,123,238,219,-20,225]);
  rect(.8,119,146,161,217,9);
  poly(1.18,[461,132,550,53,662,97,662,246,461,234]);
  rect(.81,507,132,606,229);
  poly(1.12,[530,182,557,162,605,162,605,232,529,231]);
  rect(1.28,606,128,636,243,8);
  rect(1.05,349,-16,359,224,7);
  poly(1.2,[39,55,108,58,82,153,85,228,54,228,61,155],12);
  poly(1.16,[-22,-24,268,-24,315,92,240,143,153,110,-22,122],24);
}
{
  const {poly,rect}=frame('/corner-pub.jpg',427,156,280);
  rect(1,150,-22,664,280);
  rect(.74,381,73,483,270);
  poly(1.49,[106,33,184,34,154,214,151,342,90,349]);
  poly(1.37,[-25,-24,664,-24,664,89,420,61,280,79,118,52,-25,132],22);
  poly(1.45,[200,216,419,216,410,338,214,338],22);
}
{
  const {poly,rect}=frame('/corner-garage.jpg',427,139,325);
  poly(1,[82,65,193,-24,553,-24,662,42,662,357,89,335]);
  rect(.64,193,72,503,313,18);
  poly(.94,[286,223,312,141,413,136,458,216,457,309,288,309]);
  poly(slope(93,192,1.05,.97),[93,70,192,80,192,319,93,336]);
  poly(slope(503,595,1.1,1.28),[503,68,595,42,595,381,503,349]);
}

// 2026-12-07: Reverse views of the same yard and its street-facing living room.
{
  const {poly,rect}=frame('2f6a4e77-7d53-4162-98f6-0061d85f47b9',360,168,265);
  poly(slope(0,292,1.24,.72),[-24,-20,158,-20,292,116,292,237,-24,293]);
  rect(.97,48,108,104,257);
  rect(.81,285,174,544,243);
  rect(.82,607,171,664,255);
  poly(1.04,[394,29,465,29,433,182,434,264,406,264,412,173]);
  poly(1, [183,-24,660,-24,615,71,482,155,290,143],26);
}
{
  const {poly,rect}=frame('8c3dba45-fd20-4e4b-b202-1bfb24531c5a',430,168,271);
  rect(1,111,43,428,271);
  poly(slope(0,111,1.91,1),[-25,-25,112,44,112,270,-25,385]);
  poly(slope(428,640,1,1.97),[428,44,665,-25,665,386,428,269]);
  rect(.76,146,102,215,270);
  rect(.78,252,103,309,269);
  rect(.49,339,105,397,266);
  poly(1.36,[45,230,162,221,165,304,44,359]);
  poly(slope(381,612,1.09,2.18),[381,267,421,211,664,249,664,452,492,425]);
  poly(1.66,[324,313,378,293,474,368,397,424,341,393]);
}
{
  const {poly,rect}=frame('312fdfbb-f019-4385-a042-cb81373ab035',360,151,223);
  poly(1,[44,83,225,-16,515,66,500,225,44,222]);
  rect(.88,411,114,452,197);
  rect(.96,496,154,665,219);
  poly(1.54,[-24,-20,99,-20,37,112,38,264,8,264,9,108],16);
  poly(1.48,[-24,-24,310,-24,184,84,-24,108],28);
}
{
  const {poly,rect}=frame('8cc72589-96d1-4b34-bac0-35b855e4eeaa',430,179,258);
  poly(1,[121,163,179,97,460,75,461,259,134,259]);
  rect(.87,329,187,357,252);
  rect(2.23,-22,216,140,352);
  rect(2.5,465,213,663,385);
  poly(slope(139,198,2.21,1.96),[138,231,198,228,198,332,138,357]);
  poly(2.4,[449,229,468,227,468,379,449,348],8);
}

// 2026-12-07: Long street perspectives share a ground line with walls, trees and hedges.
{
  const {poly,rect}=frame('bebbab0c-f3ee-45cd-b716-5eef3bc1155b',304,139,177);
  poly(.45,[-20,96,151,110,406,70,455,151,-20,156],20);
  rect(.88,222,139,282,173,9);
  poly(slope(505,640,.52,1.53),[505,102,665,56,665,205,505,157]);
}
{
  const {poly,rect}=frame('f2c87f24-3999-48d8-967b-7f93a15ac7b8',430,249,319);
  poly(slope(0,430,2.31,.38),[-22,-24,362,-24,429,209,429,266,-22,424]);
  rect(.88,226,196,252,325,10);
  poly(slope(450,640,.38,.59),[450,242,665,56,665,292,450,264]);
  rect(.9,456,112,468,312,8);
  poly(2.15,[565,28,615,23,592,170,596,401,563,401,572,168]);
  poly(1.68,[400,-24,664,-24,664,135,564,119,454,159],22);
}
{
  const {poly,rect}=frame('f113e54b-f45d-4480-a5d8-6cea4e350a57',304,149,209);
  poly(slope(183,0,.4,1.32),[-18,53,180,152,180,165,-18,231],20);
  poly(slope(194,568,.4,1.15),[194,151,662,75,662,197,489,220,194,165],17);
  rect(.92,591,53,601,198,7);
}
{
  const {poly}=frame('a3ffbd20-2d4d-4528-bf8a-0d60bd5f10d8',430,211,272);
  poly(slope(251,640,.4,1.11),[251,199,664,134,664,282,251,228],17);
  poly(slope(250,0,.4,2.1),[0,338,251,223,251,230,0,430],18);
}
