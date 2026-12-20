// Draws the learned position groups as stick figures (no pixels from any picture) for the owner to
// name. Reads %LOCALAPPDATA%\LivingUniverse\pose-library\positions-v1.json, writes positions-v1.png.
import path from 'node:path';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {LIMBS} from '../app/pose-library.mjs';
import {localDir} from '../app/local-identity.mjs';
const sharp=createRequire(path.join(localDir(),'node','package.json'))('sharp');
const dir=path.join(process.env.LOCALAPPDATA,'LivingUniverse','pose-library');
const lib=JSON.parse(fs.readFileSync(path.join(dir,'positions-v1.json'),'utf8'));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const CELL=200,PER=3,W=40+PER*(CELL+16),ROW=CELL+70,parts=[];
const COLORS=['#185fa5','#d85a30'];
function figure(sketch,x0,y0){
  const pts=sketch.flat().filter(Boolean);if(!pts.length)return;
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const s=(CELL-24)/Math.max(maxX-minX,maxY-minY,.5),ox=x0+12+((CELL-24)-(maxX-minX)*s)/2-minX*s,oy=y0+12+((CELL-24)-(maxY-minY)*s)/2-minY*s;
  parts.push(`<rect x="${x0}" y="${y0}" width="${CELL}" height="${CELL}" rx="12" fill="#ffffff" stroke="#d3d1c7"/>`);
  sketch.forEach((person,pi)=>{
    for(const [a,b] of LIMBS)if(person[a]&&person[b])parts.push(`<line x1="${ox+person[a][0]*s}" y1="${oy+person[a][1]*s}" x2="${ox+person[b][0]*s}" y2="${oy+person[b][1]*s}" stroke="${COLORS[pi]}" stroke-width="5" stroke-linecap="round"/>`);
    if(person[0])parts.push(`<circle cx="${ox+person[0][0]*s}" cy="${oy+person[0][1]*s}" r="9" fill="${COLORS[pi]}"/>`);
  });
}
let y=70;parts.push(`<text x="20" y="44" font-family="Segoe UI" font-size="30" font-weight="600" fill="#2c2c2a">Learned positions: ${lib.clusters.length} groups from ${lib.pairs} pairs</text>`);
for(const c of lib.clusters){
  parts.push(`<text x="20" y="${y+26}" font-family="Segoe UI" font-size="24" font-weight="600" fill="#2c2c2a">${c.id}. ${esc(c.owner_name||c.proposed_name)} · ${c.size}${Object.keys(c.owner_pose_tags||{}).length?' · tags: '+esc(Object.entries(c.owner_pose_tags).map(([t,n])=>t+' '+n).join(', ')):''}</text>`);
  c.examples.slice(0,PER).forEach((e,i)=>figure(e.sketch,20+i*(CELL+16),y+40));
  y+=ROW+16;
}
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}"><rect width="100%" height="100%" fill="#faf9f5"/>${parts.join('')}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(path.join(dir,'positions-v1.png'));console.log('sheet',path.join(dir,'positions-v1.png'),y);
