import {overlaps} from './play-map-layout.js';
// Visual anchors on the compressed landscape. Travel times and physical
// connections always come from Play, including the rail connection to Pécs.
const W=1500,H=844;
export const PLACES={
  'budapest':{at:[1302,144],radius:[129,108]},
  'székesfehérvár':{at:[710,319],radius:[112,67]},
  'gárdony':{at:[1068,348],radius:[74,49]},
  'káloz':{at:[575,671],radius:[70,42]},
  'sárbogárd':{at:[971,666],radius:[77,45]},
  'balaton':{at:[270,701],radius:[84,61]},
  'm7-es autópálya':{at:[994,222],radius:[69,43]},
  'pécs':{at:[1337,752],radius:[124,75],offmap:'vonattal, Sárbogárdon át'}
};
const COUNTRYSIDE={at:[681,592],radius:[85,49]};
const TERRAIN_NAMES=[
  ['Bakony',210,179],['Vértes',665,95],['Velencei-tó',978,333],['Duna',1370,495,73]
];
const LANDMARKS=[['Tihany',364,447],['Erdő',572,555],['Tó',701,607]];
const TINT=['#ffcf890e','','#bd58211c',''];
const TERRAIN_IMAGE='/atlas-valley.jpg';
const NIGHT_TERRAIN_IMAGE='/atlas-valley-night.jpg';

function destination(point,{attr,name,here=false,region=false,esc}){
  const [x,y]=point.at,dx=point.dx||0,sub=point.offmap;
  const width=Math.max(74,name.length*9.5+26,(sub?.length||0)*6.5+22);
  const title=name,accessible=name+(sub?' · '+sub:'')+(here?' · Itt vagy':'');
  return `<g class="lm-pin${here?' lm-here':''}" ${attr} role="button" tabindex="0" aria-label="${esc(accessible)}">
    <title>${esc(accessible)}</title>
    <ellipse class="lm-territory" cx="${x}" cy="${y}" rx="${point.radius[0]}" ry="${point.radius[1]}" fill="transparent"/>
    <g transform="translate(${x} ${y})"><g class="lm-callout">

    <circle class="lm-halo" r="${here?15:11}" fill="none"/>
    <circle class="lm-hit" r="24" fill="transparent"/>
    <circle class="lm-ground" cx="0" cy="0" r="${here?6:4}"/>
    <g class="lm-label" data-dx="${dx}" transform="translate(${dx} 16)">
      <rect class="lm-plate" x="${-width/2}" width="${width}" height="${sub?45:29}" rx="7"/>
      <text class="lm-name" y="20" text-anchor="middle">${esc(title)}</text>
      ${sub?`<text class="lm-sub" y="36" text-anchor="middle">${esc(sub)}</text>`:''}
      <text class="lm-detail" y="${sub?62:41}" text-anchor="middle"></text>
    </g></g></g></g>`;
}

export function mapSvg({towns,label,peopleIn,palorTownId,slot,esc,ariaLabel,region=null}){
  const shown=towns.map(n=>({n,point:PLACES[n.name.toLocaleLowerCase('hu')]})).filter(({point})=>point);
  const here=region&&region.id===palorTownId?COUNTRYSIDE:shown.find(({n})=>n.id===palorTownId)?.point;
  const focus=here?` data-focus="${here.at[0]/W}" data-focus-y="${here.at[1]/H}"`:'';
  const labels=TERRAIN_NAMES.map(([name,x,y,angle=0])=>`<text class="lm-terrain-name" transform="translate(${x} ${y}) rotate(${angle})" text-anchor="middle">${name}</text>`).join('');
  const landmarks=LANDMARKS.map(([name,x,y])=>`<text class="lm-landmark" x="${x}" y="${y}" text-anchor="middle">${name}</text>`).join('');
  const markers=shown.map(({n,point})=>destination(point,{attr:`data-play-town="${esc(n.id)}"`,name:label(n),here:n.id===palorTownId,esc})).join('');
  const presence=[...shown.map(({n})=>n),...(region?[region]:[])].map(n=>{
    const count=peopleIn(n.id).length;
    if(!count)return '';
    const text=esc(label(n)+' · '+count+' ember · Ki hol van?');
    return `<g data-map-people="${esc(n.id)}" role="button" tabindex="0" class="lm-count" aria-label="${text}"><title>${text}</title><circle r="18" fill="transparent"/><circle r="13" class="lm-count-bg"/><text y="5" text-anchor="middle">${count}</text></g>`;
  }).join('');
  return `<svg class="play-svg lu-map" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(ariaLabel)}"${focus}>
    <image class="lm-terrain" href="${slot===3?NIGHT_TERRAIN_IMAGE:TERRAIN_IMAGE}" width="${W}" height="${H}" preserveAspectRatio="none"/>
    ${TINT[slot]?`<rect width="${W}" height="${H}" fill="${TINT[slot]}" pointer-events="none"/>`:''}
    <g aria-hidden="true" pointer-events="none">${labels}${landmarks}</g>
    ${region?destination(COUNTRYSIDE,{attr:`data-play-region="${esc(region.id)}"`,name:label(region),region:true,here:region.id===palorTownId,esc}):''}
    ${markers}${presence}</svg>`;
}

// Choose label positions in screen pixels so a pan, zoom or narrow viewport cannot
// leave half a destination name outside the view. Its ground point always stays put.
export function fitWorldLabels(svg,bounds,controls){
  const matrix=svg.getScreenCTM();
  if(!matrix?.a)return;
  const size=Math.min(1.08,Math.max(.77,1.45*matrix.a));
  svg.style.setProperty('--lm-label-scale',String(size/matrix.a));
  svg.classList.toggle('lm-detailed',matrix.a>=1.14);
  const occupied=controls.slice();
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
  // Read all transforms before moving any labels to avoid a layout flush per pin.
  const points=Array.from(svg.querySelectorAll('.lm-pin'),pin=>[pin,pin.querySelector('.lm-ground').getScreenCTM()]);
  const badges=new Map(Array.from(svg.querySelectorAll('[data-map-people]'),el=>[el.dataset.mapPeople,el]));
  for(const [pin,transform] of points){
    const badge=badges.get(pin.dataset.playTown||pin.dataset.playRegion);
    const x=transform.e-bounds.left,y=transform.f-bounds.top;
    const callout=pin.querySelector('.lm-callout');
    const visible=x>=0&&y>=0&&x<=bounds.width&&y<=bounds.height;
    callout.style.visibility=visible?'':'hidden';
    pin.setAttribute('tabindex',visible?'0':'-1');
    if(badge){
      badge.style.visibility=visible?'':'hidden';
      badge.setAttribute('tabindex',visible?'0':'-1');
    }
    if(!visible)continue;
    const label=pin.querySelector('.lm-label'),plate=label.querySelector('rect');
    const tag=plate.width.baseVal.value*size,w=tag+(badge?32*size:0),h=plate.height.baseVal.value*size;
    const dx=Number(label.dataset.dx)*size,gap=17*size;
    const candidates=[[dx-w/2,gap],[dx-w/2,-h-gap],[gap,-h/2],[-w-gap,-h/2],
      [gap,gap],[-w-gap,gap],[gap,-h-gap],[-w-gap,-h-gap]];
    for(const box of occupied){
      candidates.push([box.x+box.width+5-x,gap],[box.x-w-5-x,gap],
        [dx-w/2,box.y-h-5-y],[dx-w/2,box.y+box.height+5-y]);
    }
    let best=null;
    for(const [left,top] of candidates){
      const bx=clamp(x+left,4,bounds.width-w-4),by=clamp(y+top,4,bounds.height-h-4);
      const box={x:bx,y:by,width:w,height:h};
      const hits=occupied.filter(other=>overlaps(box,other,3)).length;
      const coversPoint=x>bx-10&&x<bx+w+10&&y>by-10&&y<by+h+10;
      const score=hits*1e5+(coversPoint?500:0)+Math.hypot(bx-(x+dx-w/2),by-(y+gap));
      if(!best||score<best.score)best={...box,score};
    }
    occupied.push(best);
    label.setAttribute('transform',`translate(${(best.x+tag/2-x)/size} ${(best.y-y)/size})`);
    if(badge){
      const bx=(bounds.left+best.x+tag+16*size-matrix.e)/matrix.a;
      const by=(bounds.top+best.y+h/2-matrix.f)/matrix.d;
      badge.setAttribute('transform',`translate(${bx} ${by}) scale(${size/matrix.a})`);
    }
  }
  for(const name of svg.querySelectorAll('.lm-terrain-name,.lm-landmark')){
    const r=name.getBoundingClientRect(),box={x:r.left-bounds.left,y:r.top-bounds.top,width:r.width,height:r.height};
    name.style.visibility=box.x<6||box.y<6||r.right>bounds.right-6||r.bottom>bounds.bottom-6||
      occupied.some(other=>overlaps(box,other,4))?'hidden':'';
  }
}
