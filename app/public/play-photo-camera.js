// 2026-12-07: Back-project the original pixels. At rest every vertex projects to its source pixel.
import {hasDepth,photoDepth} from './play-photo-depth.js';

export function photoSurface(sample,aspect,cols=192,rows=128){
  const xyz=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,d=sample(u,v),a=j*(cols+1)+i;
    xyz.push((u-.5)*aspect*d,(.5-v)*d,-d);uv.push(u,1-v);
    if(i<cols&&j<rows)indices.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);
  }
  return {xyz,uv,indices};
}

// setViewOffset also resets camera.aspect. Preserve the source frame dimensions.
export function positionPhotoCamera(camera,aspect,x,y,z){
  camera.position.set(x,y,-z);
  camera.setViewOffset(aspect,1,-x,y,aspect,1);
  camera.updateMatrixWorld();
}

export function attachPhotoCamera(view,plane,img,key){
  if(!hasDepth(key)||matchMedia('(prefers-reduced-motion: reduce)').matches)return ()=>{};
  let dead=false,renderer,geometry,texture,material,raf=0;
  const events=new AbortController(),canvas=document.createElement('canvas');
  canvas.className='walk-depth';canvas.setAttribute('aria-hidden','true');
  function release(){
    if(dead)return;dead=true;events.abort();cancelAnimationFrame(raf);
    canvas.remove();geometry?.dispose();texture?.dispose();material?.dispose();
    renderer?.dispose();renderer?.forceContextLoss();
    delete plane.depthZoom;delete plane.depthApproach;
    for(const el of plane.querySelectorAll('.walk-door'))el.style.translate='';
  }
  async function mount(){
    const T=await import('./vendor/three/three.module.min.js');
    if(dead||!plane.isConnected)return;
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!context)return;
    canvas.addEventListener('webglcontextlost',release,{signal:events.signal});
    renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    const aspect=img.naturalWidth/img.naturalHeight,depth=(u,v)=>photoDepth(key,u,v);
    const h=Math.min(img.naturalHeight,1440,2400/aspect);
    renderer.setSize(Math.round(h*aspect),Math.round(h),false);
    const mesh=photoSurface(depth,aspect);
    geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(mesh.xyz,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(mesh.uv,2));geometry.setIndex(mesh.indices);
    texture=new T.Texture(img);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
    material=new T.MeshBasicMaterial({map:texture,toneMapped:false});
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(.5)*180/Math.PI,aspect,.04,10);
    scene.add(new T.Mesh(geometry,material));
    const doorPoint=new T.Vector3();
    const current=[0,0,0],goal=[0,0,0];let last=0,approaching=false;
    function draw(now){
      raf=0;if(dead||!plane.isConnected)return;
      const k=1-Math.exp(-Math.min(64,now-last)/105);last=now;
      let more=false;
      for(let i=0;i<3;i++){
        current[i]+=(goal[i]-current[i])*k;
        if(Math.abs(goal[i]-current[i])>.00005)more=true;
      }
      const [x,y,z]=current;
      positionPhotoCamera(camera,aspect,x,y,z);
      renderer.render(scene,camera);
      for(const el of plane.querySelectorAll('.walk-door')){
        const u=parseFloat(el.style.left)/100,v=parseFloat(el.style.top)/100,d=depth(u,v);
        // Project the doorway with the very same camera as the photographed wall.
        doorPoint.set((u-.5)*aspect*d,(.5-v)*d,-d).project(camera);
        const du=(doorPoint.x+1)/2-u,dv=(1-doorPoint.y)/2-v;
        el.style.translate=(du*plane.clientWidth)+'px '+(dv*plane.clientHeight)+'px';
      }
      if(more)schedule();
    }
    function schedule(){if(!dead&&!raf)raf=requestAnimationFrame(draw);}
    view.addEventListener('pointermove',e=>{
      if(approaching||e.pointerType!=='mouse')return;
      const r=view.getBoundingClientRect();
      goal[0]=((e.clientX-r.left)/r.width-.5)*.024;
      goal[1]=(.5-(e.clientY-r.top)/r.height)*.012;schedule();
    },{signal:events.signal,passive:true});
    view.addEventListener('pointerleave',()=>{if(!approaching){goal[0]=goal[1]=0;schedule();}},{signal:events.signal});
    plane.depthZoom=z=>{if(!approaching){goal[2]=Math.min(.065,(z-1)*.033);schedule();}};
    plane.depthApproach=point=>{
      approaching=true;
      const [u,v]=point.split(' ').map(n=>parseFloat(n)/100);
      goal[2]=.085;goal[0]=(u-.5)*aspect*.045;goal[1]=(.5-v)*.045;schedule();
    };
    img.after(canvas);schedule();
  }
  mount().catch(release);
  return release;
}
