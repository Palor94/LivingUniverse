import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync} from 'node:fs';
import path from 'node:path';

const run=promisify(execFile),cache=new Map(),pending=new Map();
function binary(){
  const bundled=path.join(process.env.LOCALAPPDATA||'', 'LivingUniverse','tools','ffmpeg-9.1','ffmpeg-9.1-essentials_build','bin','ffmpeg.exe');
  return process.env.LU_FFMPEG||((process.env.LOCALAPPDATA&&existsSync(bundled))?bundled:'ffmpeg');
}

// The location collection includes HEVC phone clips. Keep only a few silent,
// browser-friendly excerpts in memory. The ordinary media URL always serves
// the original. A missing encoder or unreadable clip falls back to native playback.
export async function journeyPreview(file,stat){
  if(!/\.mov$/i.test(file))return null;
  const key=JSON.stringify([file,stat.size,stat.mtimeMs]);
  if(cache.has(key))return cache.get(key);
  if(pending.has(key))return pending.get(key);
  if(pending.size>=2)return null;
  const work=run(binary(),['-nostdin','-loglevel','error','-protocol_whitelist','file,pipe','-f','mov','-threads','2','-i',file,
    '-map','0:v:0','-an','-sn','-dn','-map_metadata','-1','-t','4','-vf','scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=24',
    '-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov+default_base_moof','-f','mp4','pipe:1'],
    {encoding:'buffer',windowsHide:true,maxBuffer:8*1024*1024,timeout:12000})
    .then(({stdout})=>{
      if(!stdout.length)return null;
      cache.set(key,stdout);
      if(cache.size>8)cache.delete(cache.keys().next().value);
      return stdout;
    }).catch(()=>null).finally(()=>pending.delete(key));
  pending.set(key,work);return work;
}
