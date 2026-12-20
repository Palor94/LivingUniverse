import {poseNames,placementFor,planFrame} from './sprite-plan.js';

const outfits={dressed:'Ruhában',shirtless:'Félmeztelenül',swimwear:'Úszónadrágban'};
const sources={photo:'Bemért háttér',floor:'Padlópont',saved:'Korábbi illesztés',manual:'Kézi beállítás',adjusted:'Saját illesztés'};
export function spriteWorkshop(panel,{api,esc,toast}){
  const send=body=>api('/api/play/sprite-plan',body);
  const el=id=>panel.querySelector('[data-sp="'+id+'"]');
  const options=obj=>Object.entries(obj).map(([v,name])=>`<option value="${esc(v)}">${esc(name)}</option>`).join('');
  let serial=0,current,loaded=false;
  async function load(task){
    const token=++serial;
    el('status').textContent='Előkészítés…';
    el('result').hidden=true;
    current=null;
    try{await task(token);}
    catch(e){if(token===serial)el('status').textContent=e.message;}
  }
  const route=()=>({character_id:el('actor').value,key:el('action').value});
  function render(value){
    current=value;
    const {plan,source,warning,output,active}=value,p=plan.placement;
    el('status').textContent=warning||sources[source]+' · '+value.references.length+' saját kép'+(active?' · Játékban használható':'');
    el('result').hidden=false;
    el('kind').value=p.kind;
    el('outfit').value=plan.outfit;
    const fields=p.kind==='sit'?{x:'Közép',seat:'Ülőfelület',foot:'Lábtámasz',hip:'Csípő a képen'}:{x:'Közép',top:'Felső szél',foot:'Alsó támasz'};
    el('fields').innerHTML=Object.entries(fields).map(([k,label])=>`<label>${label} (%) <input type="number" step="0.1" min="0.1" max="99.9" data-coord="${k}" value="${+(100*p[k]).toFixed(3)}"></label>`).join('');
    el('help').textContent=p.kind==='sit'?'Kattints az ülőfelületre. A lábtámaszt és a csípő helyét külön állíthatod.':'Kattints a talajra, majd a felső széllel állítsd be a méretet.';
    el('photo').src='/media/'+encodeURIComponent(plan.image_id)+'?v='+plan.image_sha256;
    el('prompt').value=value.prompt||'';
    el('copy').disabled=!value.prompt;
    el('path').textContent=value.save_as;
    const ref=value.references.find(r=>r.sprite_id&&r.url);
    el('reference').hidden=!ref;
    if(ref){
      el('reference').href=ref.url;
      el('reference').download=value.name+'-'+ref.outfit+'.png';
      el('reference').textContent='Saját referenciakép letöltése · '+outfits[ref.outfit];
    }
    el('order').hidden=!value.prompt;
    el('review').hidden=!output||!value.prompt;
    el('review').querySelectorAll('input[type=checkbox]').forEach(node=>node.checked=false);
    el('reuse').hidden=p.kind!=='sit';
    el('reuse').value=value.reusable===false?'single':'photo';
    el('apply').disabled=true;
    el('actorImg').hidden=!output;
    if(output)el('actorImg').src=output.url;
    draw();
  }
  function coords(){
    return Object.fromEntries([...panel.querySelectorAll('[data-coord]')].map(n=>[n.dataset.coord,Number(n.value)/100]));
  }
  function draw(){
    const photo=el('photo'),stage=el('stage'),kind=el('kind').value;
    const p=placementFor(kind,coords());
    el('frame').hidden=!p;el('stage').hidden=!p;
    el('update').disabled=!p;
    if(!p||!photo.naturalWidth)return;
    const {output}=current||{},aspect=output?output.width/output.height:kind==='lie'?1.5:2/3;
    const iw=photo.naturalWidth,ih=photo.naturalHeight;
    const w=100*(p.foot-p.top)*aspect*ih/iw;
    Object.assign(el('frame').style,{left:p.x*100+'%',top:p.top*100+'%',width:w+'%',height:(p.foot-p.top)*100+'%'});
    el('seat').hidden=kind!=='sit';
    el('seat').style.top=100*(p.hip||0)+'%';
    const f=planFrame({W:1440,H:810,iw,ih,placement:p,aspect});
    if(!f)return;
    stage.style.backgroundImage='url("'+photo.src+'")';
    stage.style.backgroundSize=100*iw*f.s/f.W+'% '+100*ih*f.s/f.H+'%';
    const pos=(n,d)=>d?100*n/d:0;
    stage.style.backgroundPosition=pos(f.dx,f.W-iw*f.s)+'% '+pos(f.dy,f.H-ih*f.s)+'%';
    Object.assign(el('cut').style,{left:100*f.actorX/f.W+'%',top:100*f.actorY/f.H+'%',width:100*f.height*aspect/f.W+'%',height:100*f.height/f.H+'%'});
    el('cut').classList.toggle('empty',!output);
    el('line').hidden=!!output||kind!=='sit';
    el('line').style.top=100*(p.hip||0)+'%';
  }
  function edit(){
    el('order').hidden=true;el('review').hidden=true;
    draw();
    el('status').textContent=el('update').disabled?'Hibás támasz vagy méret.':'A beállítást a Terv frissítése gombbal fogadhatod el.';
  }
  const request=(args={})=>load(async token=>{
    const value=await send({...route(),...args});
    if(token===serial)render(value);
  });
  const choose=()=>load(async token=>{
    el('action').innerHTML='';
    const {actions}=await send({character_id:el('actor').value});
    if(token!==serial)return;
    el('action').innerHTML=options(Object.fromEntries(actions.map(a=>[a.key,a.time+' · '+a.location+' · '+a.activity])));
    if(actions.length)return request();
    el('status').textContent='Nincs nyilvános tevékenység ezen a héten.';
  });
  panel.ontoggle=async()=>{
    if(!panel.open||loaded)return;
    loaded=true;
    panel.querySelector('div').innerHTML=`<div class="sp-controls">
      <label>Szereplő <select data-sp="actor"></select></label>
      <label>Napirend <select data-sp="action"></select></label></div>
      <p data-sp="status" role="status"></p><div data-sp="result" hidden>
      <div class="sp-controls"><label>Testhelyzet <select data-sp="kind">${options(poseNames)}</select></label>
      <label>Öltözet <select data-sp="outfit">${options(outfits)}</select></label></div>
      <p data-sp="help"></p>
      <div class="sp-preview"><div class="sp-photo"><img data-sp="photo" alt="Eredeti háttér"><div data-sp="frame" class="sp-frame"><i data-sp="seat"></i></div></div>
      <div data-sp="stage" class="sp-stage"><div data-sp="cut" class="sp-cut"><img data-sp="actorImg" alt="Az elkészült figura" hidden><i data-sp="line"></i></div></div></div>
      <div data-sp="fields" class="sp-controls"></div>
      <button data-sp="update">Terv frissítése</button>
      <div data-sp="order"><p>Átlátszó PNG mentési helye</p><code data-sp="path"></code>
      <p><a data-sp="reference" hidden></a></p>
      <textarea data-sp="prompt" readonly rows="6" aria-label="Képkérés"></textarea>
      <button data-sp="copy">Képkérés másolása</button> <button data-sp="scan">Mentett képek újraolvasása</button></div>
      <div data-sp="review" hidden><p>Ellenőrizd a figurát az előnézetben. Ez csak a megjelenést állítja be.</p>
      <select data-sp="reuse" aria-label="Ülőhely újrahasználata"><option value="photo">A háttérben lévő ülőhely más képekhez is használható</option><option value="single">Saját széket hoz, csak ehhez a képhez</option></select>
      <div class="sp-controls"><label><input type="checkbox"> Az arc illik</label><label><input type="checkbox"> A testarányok illenek</label><label><input type="checkbox"> A támasz és méret megfelelő</label>
      <button data-sp="apply" class="primary">Használat a játékban</button></div></div></div>`;
    el('actor').onchange=choose;
    el('action').onchange=()=>request();
    el('kind').onchange=()=>request({kind:el('kind').value,outfit:el('outfit').value});
    const adjusted=()=>({kind:el('kind').value,outfit:el('outfit').value,placement:coords()});
    el('outfit').onchange=()=>request({...adjusted(),...(current?.needsPoint?{placement:undefined}:{})});
    el('fields').oninput=edit;
    el('photo').onload=draw;
    el('photo').onclick=e=>{
      const r=e.target.getBoundingClientRect();
      const set=(k,v)=>panel.querySelector('[data-coord="'+k+'"]').value=(100*v).toFixed(2);
      set('x',(e.clientX-r.left)/r.width);
      set(el('kind').value==='sit'?'seat':'foot',(e.clientY-r.top)/r.height);
      edit();
    };
    el('update').onclick=()=>request(adjusted());
    el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(current.prompt);toast('Képkérés másolva.');}catch{el('prompt').select();}};
    el('scan').onclick=()=>load(async token=>{
      const args=adjusted();
      await api('/api/sprites/scan',{});
      if(token===serial)return request(args);
    });
    const check=()=>el('apply').disabled=!!el('review').querySelector('input:not(:checked)')||!el('actorImg').naturalWidth;
    el('review').onchange=check;el('actorImg').onload=check;
    el('apply').onclick=()=>request({kind:current.plan.placement.kind,outfit:current.plan.outfit,placement:current.plan.placement,
      apply:true,reusable:el('reuse').value==='photo',revision:current.revision,sprite_id:current.output.sprite_id,sha256:current.output.sha256,face_ok:true,body_ok:true,contact_ok:true});
    await load(async token=>{
      const {people}=await send({});
      if(token!==serial)return;
      el('actor').innerHTML=options(Object.fromEntries(people.sort((a,b)=>a.name.localeCompare(b.name,'hu')).map(c=>[c.id,c.name])));
      if(people.length)return choose();
      el('status').textContent='Nincs választható szereplő.';
    });
  };
}
