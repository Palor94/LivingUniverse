// Prefer spatial guides. Legacy 2D examples cannot resolve crossing limbs.
import path from 'node:path';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {localDir} from './local-identity.mjs';
import {poses,posePair,compatible} from './pose-templates.mjs';
import {poseSVG} from './pose-render.mjs';
import {wantedPosition,guideFor} from './pose-library.mjs';
import {conversationGuide} from './pose-conversation.mjs';

export const positionLibraryFile=()=>path.join(process.env.LOCALAPPDATA||'','LivingUniverse','pose-library','positions-v1.json');
async function renderWithLocalSharp(svg){
  const dir=localDir();if(!fs.existsSync(path.join(dir,'node','node_modules','sharp')))return null;
  const sharp=createRequire(path.join(dir,'node','package.json'))('sharp');
  return sharp(Buffer.from(svg)).png().toBuffer();
}
export function createPoseGuides({dataDir,file=positionLibraryFile(),render=renderWithLocalSharp}){
  let cachedLibrary=null;
  // body: the talk's tracked body state; names: {characterId: display name}.
  async function guide(body,names,measures={}){
    const pair=posePair(body,Object.keys(names)),chosen=poses.find(p=>p.key===body?.template);
    if(!pair)return null;
    const want=chosen&&compatible(chosen,pair)?{key:chosen.key,giver:pair.ids[0],receiver:pair.ids[1],manual:true}:wantedPosition(body);
    if(!want){
      const observed=conversationGuide(body,pair.ids,names,measures);
      return observed?store(observed):null;
    }
    const spatial=poses.some(p=>p.key===want.key);
    let library;if(!spatial)try{const stat=await fs.promises.stat(file);
      const extraFile=file+'.guides.json',extraStat=await fs.promises.stat(extraFile).catch(()=>null);
      const stamp=[stat.size,stat.mtimeMs,extraStat?.size,extraStat?.mtimeMs].join(':');
      if(cachedLibrary?.stamp!==stamp){
        const bytes=await fs.promises.readFile(file),value=JSON.parse(bytes);
        if(extraStat)try{
          const extra=JSON.parse(await fs.promises.readFile(extraFile,'utf8'));
          if(extra.library_sha256===createHash('sha256').update(bytes).digest('hex')){
            for(const cluster of value.clusters){
              const example=extra.examples?.[cluster.id];
              if(example?.sketch)cluster.examples=[example,...(cluster.examples||[])];
            }
          }
        }catch{} // A partial optional index leaves the original examples available.
        cachedLibrary={stamp,value};
      }
      library=cachedLibrary.value;
    }catch{library=null;}
    let found=!spatial&&guideFor(want,library?.clusters,names);
    if(!found){
      const pose=poses.find(p=>p.key===want.key),labels=[names[want.giver],names[want.receiver]];
      if(!pose||labels.some(x=>!x))return null;
      found={position:{key:pose.key,group:null,name:pose.name,named:false,method:'articulated-cycle-v5',manual:!!want.manual,phase:want.manual?body.phase??null:null},labels,svg:poseSVG(pose.key,labels,[measures[want.giver]||{},measures[want.receiver]||{}],want.manual?body.phase??null:null)};
    }
    return store(found,library);
  }
  async function store(found,library){
    const png=await render(found.svg);if(!png?.length)return null;
    const sha256=createHash('sha256').update(png).digest('hex'),dir=path.join(dataDir,'pose-guides');
    fs.mkdirSync(dir,{recursive:true});
    try{fs.writeFileSync(path.join(dir,sha256+'.png'),png,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
    return {sha256,position:{...found.position,library:found.position.method?null:library?.created_at||null},labels:found.labels};
  }
  return {guide};
}
