import {deflateSync,crc32} from 'node:zlib';
import {spaces,project} from './pose-space.mjs';

const palette=[[29,112,175],[224,103,45]];
const cache=new Map();
import {cycleFrame} from './pose-cycle.mjs';
import {pairedModel} from './pose-physics.mjs';
const int=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
function chunk(tag,data){
  const body=Buffer.concat([Buffer.from(tag),data]);
  return Buffer.concat([int(data.length),body,int(crc32(body))]);
}
function png(w,h,rgb){
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([int(w),int(h),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(rgb)),chunk('IEND',Buffer.alloc(0))]);
}
import {poseSurface} from './pose-surface.mjs';
export {poseSurface} from './pose-surface.mjs';
// Rasterize both articulated figures into ONE depth buffer. Every pixel
// competes by distance to the camera, even within a single limb.
export function renderPose(key,width=720,height=460,only=null,view=project,model=null,bounds=null,ruler=false){
  const actors=spaces[key],balls=[];
  if(model){
    for(const group of model)for(const b of group.balls)balls.push([...view(key,b.c),b.r,b.id,b.cuts.map(([n,h])=>[...view(key,n),h])]);
  }else actors.forEach((m,i)=>{
    for(const group of Object.values(poseSurface(m)))for(const [x,y,z,r] of group)balls.push([...view(key,[x,y,z]),r,i]);
  });
  const lo=k=>bounds?.[0][k]??Math.min(...balls.map(b=>b[k]-b[3])),hi=k=>bounds?.[1][k]??Math.max(...balls.map(b=>b[k]+b[3]));
  const s=.9*Math.min(width/(hi(0)-lo(0)),height/(hi(1)-lo(1)));
  const ox=(width-(hi(0)+lo(0))*s)/2,oy=(height-(hi(1)+lo(1))*s)/2;
  const depth=new Float32Array(width*height).fill(-Infinity),owner=new Int8Array(depth.length).fill(-1);
  if(model)balls.sort((a,b)=>(b[2]+b[3])-(a[2]+a[3]));
  for(const [x,y,z,r,i,cuts] of balls){
    if(only!==null&&only!==i)continue;
    const cx=ox+s*x,cy=oy+s*y,rr=r*s,cz=z*s;
    for(let v=Math.max(0,Math.ceil(cy-rr));v<=Math.min(height-1,cy+rr);v++){
      const dy=v-cy,d=rr*rr-dy*dy,dx=Math.sqrt(d);
      for(let u=Math.max(0,Math.ceil(cx-dx));u<=Math.min(width-1,cx+dx);u++){
        const index=v*width+u,dz=Math.sqrt(Math.max(0,d-(u-cx)**2));
        let h=cz+dz,back=cz-dz;
        if(h<=depth[index])continue;
        if(cuts?.length){
          for(let k=0;k<cuts.length;k++){
            const plane=cuts[k],nz=plane[2],zLimit=plane[3]*s-plane[0]*(u-ox)-plane[1]*(v-oy);
            if(nz>1e-10)h=Math.min(h,zLimit/nz);
            else if(nz< -1e-10)back=Math.max(back,zLimit/nz);
            else if(zLimit<0){back=Infinity;break;}
            if(h<back||h<=depth[index])break;
          }
          if(h<back)continue;
        }
        if(h>depth[index]){depth[index]=h;owner[index]=i;}
      }
    }
  }
  const stride=width*3+1,rgb=Buffer.alloc(stride*height,255),step=Math.max(1,Math.round(Math.min(s,3)));
  for(let y=0;y<height;y++){
    rgb[y*stride]=0;
    for(let x=0;x<width;x++){
      const i=y*width+x,id=owner[i];if(id<0)continue;
      const z=depth[i],near=j=>owner[j]===id&&Math.abs(depth[j]-z)<step*5?depth[j]:z;
      const nx=(near(i-step)-near(i+step))/(2*step),ny=(near(i-step*width)-near(i+step*width))/(2*step);
      const light=Math.max(0,(-.38*nx-.58*ny+.72)/Math.hypot(nx,ny,1));
      const edge=[i-step,i+step,i-step*width,i+step*width].some(j=>owner[j]!==id||Math.abs(depth[j]-z)>s*7);
      for(let c=0;c<3;c++)rgb[y*stride+1+3*x+c]=Math.min(255,Math.round((palette[id][c]*(.61+.51*light)+24*light**5)*(edge ? .64 : 1)));
    }
  }
  if(ruler){
    const x0=14,x1=x0+Math.round(5*s),y0=height-10;
    for(let x=x0;x<=x1;x++)for(let y=y0-(x===x0||x===x1?6:1);y<=y0;y++)
      rgb.fill(54,y*stride+1+3*x,y*stride+4+3*x);
  }
  const result={bytes:png(width,height,rgb),owner,depth,width,height,screen:p=>{const [x,y]=view(key,p);return [Math.round(ox+x*s),Math.round(oy+y*s)];}};

  return result;
}
export function poseSVG(key,labels=[],measures=[{},{}],phase=null){
  const tag=JSON.stringify([key,measures,phase]);
  if(!cache.has(tag)){
    if(cache.size>=60)cache.delete(cache.keys().next().value);
    cache.set(tag,renderPose(key,720,460,null,project,phase==null?pairedModel(key,measures):cycleFrame(key,measures,phase).model).bytes.toString('base64'));
  }
  return labelledPoseSVG(cache.get(tag),labels);
}
export function labelledPoseSVG(image,labels){
  const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const caption=labels.map((s,i)=>'<text x="'+(180+i*360)+'" y="491" font-family="Segoe UI, sans-serif" font-size="25" font-weight="bold" text-anchor="middle" fill="'+(i?'#ae4519':'#185fa5')+'"'+(s.length>20?' textLength="325" lengthAdjust="spacingAndGlyphs"':'')+'>'+escape(s)+'</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="'+(caption?510:460)+'" viewBox="0 0 720 '+(caption?510:460)+'"><rect width="100%" height="100%" fill="white"/><image width="720" height="460" xlink:href="data:image/png;base64,'+image+'"/>'+caption+'</svg>';
}
