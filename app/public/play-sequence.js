export function canContinue(previous,now){
  if(!now||now.id!==previous.id||now.status!=='open'||now.dispersed||now.leaving||now.location_id!==previous.location_id||
     now.encounter?.activity?.invited||now.encounter?.walk?.invited||now.agreements?.pending?.length)return false;
  if(previous.control_mode!==now.control_mode||previous.control_leader_id!==now.control_leader_id)return false;
  const cast=t=>[...(t.participants||[t.character]),...(t.guests||[])].map(p=>p?.id).join('|');
  if(cast(now)!==cast(previous)||now.mode!==previous.mode||!!now.intimate_now!==!!previous.intimate_now)return false;
  const at=now.lines.findIndex(l=>l.id===previous.lines.at(-1)?.id);
  if(at<0||now.lines.length<=at+1)return false;
  return now.lines.slice(at+1).every(l=>l.speaker==='character'&&!/[?？]|(?:^|\s)(?:állj|megállok|hagyjuk abba|elég volt|elköszönök)(?!\p{L})/iu.test(l.text)&&l.beat!=='after');
}
export function sequenceMenu(group){
  return '<details class="vn-sequence"><summary>Önálló folytatás</summary><div>'+
    '<label>Mit szeretnél? <select data-direction><option value="lead">Folytasd magadtól</option>'+
    '<option value="evening">Rád bízom az estét</option><option value="surprise">Lepj meg</option>'+
    '<option value="observe">'+(group?'Figyelem őket':'Csendben figyelek')+'</option></select></label>'+
    '<p>A beszélgetés modelljét használja. Legfeljebb egy kérés körönként. A becsült díjkeret a gombokon látható. Kérdésnél megáll.</p>'+
    [1,3,5].map(n=>'<button type="button" class="subtle" data-count="'+n+'">'+n+' kör · '+(n*.10).toFixed(2).replace('.',',')+' USD</button>').join(' ')+
    '</div></details>';
}
let running=false;
export async function playSequence({total,direction,current,advance}){
  if(running)return;
  running=true;
  const control=document.createElement('button'),controller=new AbortController();
  const stop=()=>controller.abort(),{signal}=controller;
  control.type='button';control.className='vn-break-sequence';control.onclick=stop;
  document.body.append(control);
  document.addEventListener('keydown',stop,{signal});
  document.addEventListener('pointerdown',stop,{signal,capture:true});
  document.addEventListener('input',stop,{signal});
  document.addEventListener('visibilitychange',stop,{signal});
  const pause=()=>new Promise(resolve=>{
    const timer=setTimeout(resolve,3000);
    signal.addEventListener('abort',()=>{clearTimeout(timer);resolve();},{once:true});
  });
  const goal=['evening','surprise'].includes(direction)?direction:'continue';
  try{
    for(let n=1;n<=total&&!signal.aborted&&!document.hidden;n++){
      const before=current();
      if(!before?.lines?.at(-1)?.id)break;
      control.textContent='Közbeszólok · '+n+' / '+total;
      const after=await advance(direction==='observe'?'observe':'lead',{number:n,total,goal,anchor:before.lines.at(-1).id});
      if(signal.aborted||n===total||!canContinue(before,after))break;
      await pause();
      if(current()!==after)break;
    }
  }finally{stop();running=false;control.remove();}
}
