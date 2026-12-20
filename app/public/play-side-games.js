// The server supplies only player-visible clues, utterances and results.
export function wagerDateLine(node,slot){
  return 'Akkor a szkanderrandi legyen itt: '+(node.path||node.name)+', '+slot.day+' '+slot.label+'. Jó neked így?';
}

export function sideGameHTML(card,esc){
  if(!card?.actions?.length)return '';
  const active=card.stage!=='start';
  return `<details class="vn-side-game" data-game="${esc(card.venue)}">
    <summary>${esc(card.title)}${active&&card.rule?' · '+esc(card.rule):''}${card.score?' <b>'+esc(card.score)+'</b>':''}${card.date?' · Randi egyeztetése':card.booked?' · Randi rögzítve':''}</summary>
    <section>
      ${card.result?'<p role="status">'+esc(card.result)+'</p>':''}
      ${card.cue!==card.description?'<small>'+esc(card.description)+'</small>':''}
      <p>${esc(card.cue)}</p>
      ${card.guests?'<p>Meghívottak · '+esc(card.guests)+'</p>':''}
      ${card.date?.slots?.length?'<button type="button" class="primary" data-game-date>Hely és időpont egyeztetése</button>':''}
      ${card.pattern?'<button type="button" class="subtle" data-game-show>Megnézem a jeleket</button><strong data-game-pattern hidden>'+esc(card.pattern)+'</strong>':''}
      <div class="vn-side-options">${card.actions.map((a,i)=>`<button type="button" class="subtle" data-game-index="${i}" title="${esc(a.text)}"${card.pattern&&a.key!=='leave'?' hidden':''}>${esc(a.label)}</button>`).join('')}</div>
      <small data-game-warning hidden>A beírt üzeneted még a mezőben van. Küldd el vagy töröld a játék előtt.</small>
    </section>
  </details>`;
}

export function bindSideGame(box,card,send,travel){
  const root=box?.querySelector('.vn-side-game');
  if(!root||!card)return;
  const show=root.querySelector('[data-game-show]'),pattern=root.querySelector('[data-game-pattern]');
  const buttons=root.querySelectorAll('[data-game-index]');
  if(show)show.onclick=()=>{
    const reveal=pattern.hidden;
    pattern.hidden=!reveal;
    show.textContent=reveal?'Jöhet a próba':'Megnézem még egyszer';
    for(const button of buttons)if(card.actions[button.dataset.gameIndex].key!=='leave')button.hidden=reveal;
  };
  for(const button of buttons){
    const a=card.actions[button.dataset.gameIndex];
    if(a.destination&&!travel){button.hidden=true;continue;}
    button.onclick=()=>{
      if(!root.isConnected)return;
      if(document.querySelector('#play-input')?.value?.trim()){
        root.querySelector('[data-game-warning]').hidden=false;return;
      }
      if(a.destination)return travel(a.destination,a.text);
      send(a.text);
    };
  }
}
