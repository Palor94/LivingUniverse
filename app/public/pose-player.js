// Local preview only. The caller commits a single phase on explicit selection.
const fmt=x=>x.toLocaleString('hu-HU',{maximumFractionDigits:1,minimumFractionDigits:1});
const colour=['#17699e','#ac461a'];
function node(tag,text,parent){
  const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;
}
function curved(d){
  const pts=d.section;
  const edges=pts.map(([x,y],i)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    return r=>[x-r*dy/l,y+r*dx/l];
  });
  const outline=(radius)=>edges.map((f,i)=>f(radius(i))).concat(edges.map((f,i)=>f(-radius(i))).reverse());
  const outer=outline(i=>d.wall[i][1]+.22),rest=outline(i=>d.wall[i][2]);
  const fill=outline(i=>d.wall[i][0]<d.depth?d.wall[i][1]-.05:0);
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),pad=Math.max(3,...d.wall.map(p=>p[1]+.5));
  const view=[Math.min(...xs)-pad,Math.min(...ys)-pad,Math.max(...xs)-Math.min(...xs)+2*pad,Math.max(...ys)-Math.min(...ys)+2*pad];
  let i=d.wall.findIndex(p=>p[0]>=d.depth);if(i<1)i=1;
  const f=(d.depth-d.wall[i-1][0])/(d.wall[i][0]-d.wall[i-1][0]);
  const tip=pts[i].map((x,j)=>pts[i-1][j]+f*(x-pts[i-1][j]));
  return '<svg class="pose-section-view" viewBox="'+view.join(' ')+'" role="img" aria-label="A belső pálya oldalnézete">'+
    '<polygon points="'+outer.join(' ')+'" fill="#dce5ec"/><polygon points="'+fill.join(' ')+'" fill="'+colour[d.id]+'"/>'+
    '<polygon points="'+rest.join(' ')+'" fill="none" stroke="#60758a" stroke-width=".07" stroke-dasharray=".2 .16"/>'+
    (d.gap>0?'':'<circle cx="'+tip[0]+'" cy="'+tip[1]+'" r=".19" fill="#14273c"/>')+'</svg>';
}
function section(d,names,parent,range){
  const panel=node('section',null,parent);
  node('strong',names[d.id]+' → '+names[1-d.id],panel).style.color=colour[d.id];
  node('p','Becsült mélység '+fmt(d.depth)+' cm'+(d.region?' · '+d.region:''),panel);
  node('small','A ciklusban '+fmt(range[0])+'–'+fmt(range[1])+' cm',panel);
  const x=s=>14+312*s/d.total;
  const edge=(i,sign)=>d.wall.map(p=>x(p[0])+','+(42+sign*5*p[i])).join(' ');
  const bar=d.wall.filter(p=>p[0]<d.depth).map(p=>[x(p[0]),5*p[1]]);
  bar.push([x(d.depth),0]);
  // Unrolled arc length, so the scale and the measured depth agree even
  // where the centreline bends in the three-dimensional model.
  const g=node('div',null,panel);
  g.innerHTML=curved(d)+'<svg viewBox="0 0 340 82" role="img" aria-label="Kiterített hosszmetszet, a függőleges jel a végpont">'+
    '<polygon fill="#dce5ec" points="'+edge(1,-1)+' '+edge(1,1).split(' ').reverse().join(' ')+'"/>'+
    (d.depth>0?'<polygon fill="'+colour[d.id]+'" points="'+bar.map(([a,b])=>a+','+(42-b)).concat([...bar].reverse().map(([a,b])=>a+','+(42+b))).join(' ')+'"/>':'')+
    '<path d="M'+x(d.regions[0].end)+' 12v55" stroke="#546980" stroke-dasharray="4 3"/>'+
    '<path d="M'+x(d.depth)+' 6v66" stroke="#202e41" stroke-width="2"/>'+
    '<g font-size="11" fill="#314256"><text x="14" y="81">0</text><text x="'+x(d.regions[0].end)+'" y="81">'+fmt(d.regions[0].end)+'</text><text x="326" y="81" text-anchor="end">'+fmt(d.total)+' cm</text></g></svg>';
  node('small',d.regions.map(r=>r.name).join(' → ')+' · Kiterített hosszmetszet',panel);
  node('p','Modellezett hossz '+fmt(d.length)+' cm'+(d.estimated?' (alapérték)':'')+' · A belépésig '+fmt(d.external)+' cm',panel);
  node('small',d.estimatedPath?'A belső szakaszhosszak részben vagy egészben alapértékek.':'A szakaszhosszak a profilból származnak. A görbület becslés.',panel);
  if(d.gap>.001)node('p','A modellben '+fmt(d.gap)+' cm hiányzik az érintkezéshez.',panel);
  if(d.excess>.001)node('p','A modellezett szakasz véget ér. További '+fmt(d.excess)+' cm helyzete nem határozható meg.',panel);
}
export function loadPanel(weights,names,parent){
  for(const [i,w] of weights.entries()){
    const panel=node('section',null,parent);
    node('strong',names[i],panel).style.color=colour[i];
    node('p',fmt(w.mass)+' kg'+(w.estimated?' (alapérték)':'')+(w.total>w.mass+.05?' · Átvett terhelés '+fmt(w.total-w.mass)+' kg':''),panel);
    for(const [name,kg] of Object.entries(w.distribution).sort((a,b)=>b[1]-a[1])){
      if(kg<.05)continue;
      const row=node('div',null,panel);row.className='load-row';
      node('span',name,row);node('span',Math.round(100*kg/w.total)+'% · '+fmt(kg)+' kg',row);
      const meter=node('meter',null,panel);meter.value=kg/w.total;meter.setAttribute('aria-label',name);
    }
    if(w.error==null||w.error>1)node('p',w.error==null?'Nincs azonosított támasz.':'Bizonytalan egyensúly. A súlypont vetülete '+fmt(w.error)+' cm-rel eltér a számított alátámasztástól.',panel).className='load-warning';
  }
}
export function showCycle({parent,name,names,result,phase,apply}){
  const dialog=node('dialog',null,parent);dialog.className='pose-player';dialog.setAttribute('aria-label',name);
  const button=(label,host,fn)=>{const b=node('button',label,host);b.type='button';b.onclick=fn;return b;};
  const close=button('Bezárás',dialog,()=>dialog.close());close.style.float='right';
  node('h2',name,dialog);
  const layout=node('div',null,dialog);layout.className='cycle-layout';
  const stage=node('div',null,layout),image=node('img',null,stage);image.alt='A kiválasztott mozgásfázis';
  const controls=node('div',null,stage);controls.className='cycle-controls';
  let index=Math.max(0,result.samples.findIndex(s=>s.phase===phase)),timer=null;
  const play=button('Lejátszás',controls,()=>timer?stop():start());
  const rate=node('select',null,controls);rate.setAttribute('aria-label','Lejátszási sebesség');
  for(const value of [.5,1,1.5,2])rate.add(new Option(value+'×',value,false,value===1));
  rate.onchange=()=>{if(timer)start();};
  const counter=node('output',null,controls),slider=node('input',null,stage);
  slider.type='range';slider.min=0;slider.max=result.frames.length-1;slider.setAttribute('aria-label','Mozgásfázis');
  slider.oninput=()=>{stop();index=+slider.value;draw();};
  const status=node('p',null,stage);
  if(apply)button('Ezt a fázist alkalmazom',stage,async()=>{
    stop();const chosen=result.samples[index].phase;
    try{await apply(chosen);dialog.close();}catch(e){status.textContent=e.message;}
  });
  else status.textContent='Előnézet. Ez a póz nem illik a jelenleg rögzített érintkezéshez.';
  node('p','A csúszkával megállíthatod a mozgást. A mélység a belépéstől a végpontig mért ívhossz a vázlaton. A felső ábra a görbült pályát mutatja, a fal tágulása szemléltető. A szaggatott körvonal a terheletlen fal, a pont a véghelyzet. Az alsó ábrán ugyanez a pálya kiterítve látható.',stage);
  const cross=node('div',null,layout);
  node('h3','Támaszok és súlyeloszlás',dialog);
  node('p','Pillanatnyi egyensúlyi becslés. A százalék az adott testre jutó teljes terhelés aránya. A partnernek átadott terhelés a másik oldalon is megjelenik.',dialog);
  const weights=node('div',null,dialog);weights.className='cycle-layout';
  function draw(){
    const sample=result.samples[index];image.src=result.frames[index];slider.value=index;counter.textContent=(index+1)+' / '+result.frames.length;
    cross.replaceChildren();weights.replaceChildren();
    sample.depth.forEach((d,j)=>{
      const values=result.samples.map(s=>s.depth[j].depth);
      section(d,names,cross,[Math.min(...values),Math.max(...values)]);
    });loadPanel(sample.loads,names,weights);
  }
  function stop(){clearInterval(timer);timer=null;play.textContent='Lejátszás';}
  function start(){
    stop();play.textContent='Szünet';
    timer=setInterval(()=>{if(!dialog.isConnected||!dialog.open)return stop();index=(index+1)%result.frames.length;draw();},100/Number(rate.value));
  }
  dialog.onclose=()=>{stop();dialog.remove();};
  draw();dialog.showModal();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)start();
  return dialog;
}
