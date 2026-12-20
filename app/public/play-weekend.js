export function weekendJournal(card,esc){
  if(!card)return '';
  return '<details class="jr-weekend"'+(card.finished?'':' open')+'><summary>Három nap a parton · '+esc(card.day)+'</summary>'+
    '<small>'+esc(card.people.join(' · '))+'</small><ol>'+card.steps.map(s=>'<li><b>'+esc(s.heading)+'</b> · '+esc(s.person)+' · '+esc(s.answer)+'<br>'+esc(s.text)+'</li>').join('')+
    '</ol><p>'+esc(card.tip)+'</p></details>';
}
export function attachWeekend(form,card,esc,choose){
  if(!card||!form)return;
  const panel=document.createElement('details');
  panel.className='vn-sequence vn-weekend';
  panel.innerHTML='<summary>Három nap a parton · '+esc(card.heading)+'</summary><div>'+
    (card.tip?'<p>'+esc(card.tip)+'</p>':'')+card.actions.map((a,index)=>'<button type="button" class="subtle" data-chapter="'+index+'"><b>'+esc(a.label)+'</b><br>'+esc(a.text)+'</button>').join('')+'</div>';
  for(const button of panel.querySelectorAll('[data-chapter]')){
    const index=Number(button.dataset.chapter),{anchor,day,previous,chapter}=card;
    button.onclick=()=>choose(card.actions[index],{anchor,day,previous,chapter,index});
  }
  form.before(panel);
}
