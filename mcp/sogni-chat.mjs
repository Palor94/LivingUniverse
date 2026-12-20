import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';

const runtime=path.join(process.env.LOCALAPPDATA,'LivingUniverse','sogni-connector');
const require=createRequire(path.join(runtime,'package.json'));
const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
const client=new Client({name:'living-universe-sogni-chat',version:'1'});
const terminal=createInterface({input:stdin,output:stdout});
const context=[];
try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./server.mjs',import.meta.url))],env:{LOCALAPPDATA:process.env.LOCALAPPDATA,SystemRoot:process.env.SystemRoot,USERPROFILE:process.env.USERPROFILE,PATH:process.env.PATH}}));
  const {tools}=await client.listTools();
  if(!tools.some(t=>t.name==='sogni_work'))throw Error('A Sogni kapcsolat vagy a helyi írási hozzáférés nem elérhető.');
  console.log('Sogni · Living Universe\nÍrd be a feladatot magyarul. A Sogni a saját fiókod keretét használja. Kilépés: /exit');
  while(true){
    let task;
    try{task=(await terminal.question('\nTe › ')).trim();}catch{break;}
    if(!task||task==='/exit')break;
    const prior=context.length?'Korábbi beszélgetés (háttér): '+JSON.stringify(context)+'\n':'';
    const result=await client.callTool({name:'sogni_work',arguments:{task:prior+'Jelenlegi kérés: '+task}},undefined,{timeout:1800000});
    if(result.isError){console.error(result.content[0]?.text);continue;}
    const data=result.structuredContent;
    console.log('\nSogni › '+(data.reply||JSON.stringify(data)));
    context.push({task:task.slice(0,900),reply:(data.reply||data.status).slice(0,1300)});
    if(context.length>3)context.shift();
  }
}catch(e){console.error(e.message);process.exitCode=1;}
finally{terminal.close();await client.close();}
