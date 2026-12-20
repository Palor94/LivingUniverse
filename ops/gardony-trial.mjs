import {createServer} from 'node:http';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {copyCatalogue} from './sandbox.mjs';
import {resolveDataDir} from '../app/server.mjs';
import {newTrial,begin,advance,resetBranch,feedback,scene} from '../app/gardony-trial.mjs';
const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=process.env.LU_TRIAL_DATA||path.join(process.env.LOCALAPPDATA,'LivingUniverse','playtests','gardony-return-v1');
const port=Number(process.env.LU_TRIAL_PORT||4337),origin=`http://127.0.0.1:${port}`;
await fs.mkdir(dir,{recursive:true});
const stateFile=path.join(dir,'trial.json');
let state;
try{state=JSON.parse(await fs.readFile(stateFile,'utf8'));}catch(e){
 if(e.code!=='ENOENT')throw e;
 const source=path.join(dir,'source');
 try{await fs.access(path.join(source,'universe.sqlite'));}catch{await copyCatalogue({liveDir:resolveDataDir(),target:source});}
 const db=new DatabaseSync(path.join(source,'universe.sqlite'),{readOnly:true});
 try{const actor=db.prepare("SELECT id,name FROM characters WHERE name='Imre'").get();if(!actor)throw Error('Imre nem található a mentésben.');state=newTrial(actor);}finally{db.close();}
}
async function persist(value){const temp=stateFile+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify(value,null,2),'utf8');await fs.rename(temp,stateFile);}
await persist(state);
let queue=Promise.resolve();
const server=createServer(async(req,res)=>{
 const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
  if(req.headers.host!==`127.0.0.1:${port}`)return json({error:'Helyi próba.'},403);
  if(req.method==='GET'){
   if(req.url==='/api/state')return json({...state,scenes:state.base?{A:scene(state,'A'),B:scene(state,'B')}:{first:scene(state)}});
   const files={'/':'gardony-trial.html','/trial.js':'gardony-trial.js','/trial.css':'gardony-trial.css'};
   if(files[req.url]){res.writeHead(200,{'Content-Type':req.url==='/'?'text/html; charset=utf-8':req.url==='/trial.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"});return res.end(await fs.readFile(path.join(project,'app/public',files[req.url])));}
   return json({error:'Nincs ilyen oldal.'},404);
  }
  if(req.method!=='POST'||req.url!=='/api/action'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return json({error:'Nem engedélyezett kérés.'},403);
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>12000)throw Error('Túl hosszú kérés.');}const input=JSON.parse(raw);
  const work=queue.then(async()=>{const next=structuredClone(state);if(input.action==='begin')begin(next,input.choice);else if(input.action==='advance')advance(next,input.variant,input.choice);else if(input.action==='reset')resetBranch(next,input.variant);else if(input.action==='feedback')feedback(next,input);else throw Error('Ismeretlen művelet.');await persist(next);state=next;});queue=work.catch(()=>{});await work;json({ok:true});
 }catch(e){json({error:e.message},400);}
});
server.listen(port,'127.0.0.1',()=>console.log(`Gárdony próba: ${origin}\nMentés: ${stateFile}\nElőre megírt jelenet, modellhívás nélkül.`));
