// Only public, player-visible results. Neither the committed secret nor the
// motives used to choose an activity are present in a browser response.
export function encounterHTML(card,esc){
  if(!card)return '';
  const {game,activity,walk,joint}=card,actions=[],lines=[];
  const button=(key,label)=>actions.push(`<button type="button" class="subtle" data-encounter="${key}">${esc(label)}</button>`);
  if(game){
    lines.push('Mondd vagy mutasd · '+game.score.palor+' – '+game.score.partner+' (te – ő)');
    if(game.phase==='guess')lines.push('Már választott. 1. Elmondja, mi tetszik neki. 2. Megmutatja.');
    if(game.tell)lines.push(game.phase==='guess'?game.tell:'Ezt a jelet adta. '+game.tell);
    if(game.learning)lines.push(game.learning);
    if(game.phase==='pick'||game.phase==='reverse'){
      const byPalor=game.phase==='pick',won=byPalor===game.hit;
      const guess=game.guess===1?'Az elsőre':'A másodikra',answer=game.answer===1?'az elsőt':'a másodikat';
      lines.push(guess+(byPalor?' tippeltél, ő '+answer+' választotta.':' tippelt, te '+answer+' választottad.')+(won?' Te nyertél!':' Ő nyert!'));
      if(won&&game.rewards){
        button('word','Mondja el');
        button('sign','Mutassa meg');
      }
      if(won)button('stake','Saját tét');
    }
    if(game.keepsake){
      const {text}=game.keepsake;
      lines.push('A tét emléke · '+(text.length>160?text.slice(0,157)+'…':text));
    }
    else if(game.phase==='reward')lines.push('A tétet felajánlottad.');
    if(game.phase==='rematch'||game.phase==='reward')button('rematch',game.rematch?.includes('kulcs')?'Előveszem a kulcsot · visszavágó':'Visszavágót kérek');
  }
  if(walk)button('walk',(walk.invited?'Veled tartok':'Közös séta')+' · '+walk.label);
  if(activity)button('activity',(activity.invited?'Elfogadom · ':'')+(activity.breakfast?'Reggelizzünk együtt':activity.label)+' · '+activity.minutes+' perc');
  if(joint){
    if(joint.ask)button('ask','Megkérdezem, játszana-e hármasban');
    if(joint.waiting)lines.push('Ő beszállna. Kérdezz meg még valakit a folyosón!');
    if(joint.person){
      lines.push(joint.person.name+' is benne van egy közös körben.');
      button('group',joint.rematch?'Hármas visszavágó':'Hárman játszunk');
    }
    if(joint.stay)button('stay','Ketten maradunk');
    if(joint.later)button('later',joint.when?'Másik időpontot javaslok · '+joint.when:'Majd máskor');
  }
  return `<div class="vn-encounter">${lines.length?`<small role="status">${lines.map(esc).join(' · ')}</small>`:''}${actions.length?`<div class="vn-quick">${actions.join('')}</div>`:''}</div>`;
}

export function morningHTML(morning,place,esc){
  if(!morning)return '';
  const later=morning.later;
  return `<div class="phone-choices"><button type="button" data-phone-choice="${esc(morning.message)}">${esc(morning.message)}</button>${later&&place?`<button type="button" data-morning-invite>Meghívom · ma ${esc(later.slot)} · ${esc(place.short_name||place.name)}</button>`:''}</div>`;
}
