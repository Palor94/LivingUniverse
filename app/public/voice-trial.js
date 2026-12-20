import {t} from './i18n.js';

const number=n=>n.toLocaleString('hu-HU',{maximumFractionDigits:1});

export function showVoiceTrial(box,{speakers,samples},esc){
  let index=0,correct=0,skipped=0;
  const rows=speakers.map(s=>`<tr><th scope="row">${esc(s.name)}</th><td>${s.answers}</td><td>${number(s.words/s.sentences)}</td>
    <td>${number(100*s.questions/s.sentences)}%</td><td>${number(100*s.exclamations/s.sentences)}%</td></tr>`).join('');
  const stats=!rows?'':`<details class="dev-more" data-voice-stats><summary>${t('voice.stats')}</summary>
    <p class="muted">${t('voice.metrics')}</p>
    <table class="dev-table"><thead><tr>${['name','answers','length','questions','exclamations'].map(key=>'<th scope="col">'+t('voice.'+key)+'</th>').join('')}</tr></thead>
    <tbody>${rows}</tbody></table></details>`;
  box.innerHTML=`<h3>${t('voice.heading')}</h3><p class="muted">${t('voice.lead')}</p><section data-voice-round aria-live="polite"></section>${stats}`;
  const round=box.querySelector('[data-voice-round]');
  const choices=speakers.map((s,i)=>s.candidate?`<button class="subtle" data-voice-guess="${i}">${esc(s.name)}</button>`:'').join('');
  function draw(guess=null){
    if(!samples.length){
      round.innerHTML='<p>'+t('voice.empty')+'</p>';
      return;
    }
    if(index>=samples.length){
      round.innerHTML='<h3>'+t('voice.score',{correct,count:samples.length,skipped})+'</h3><p>'+t('voice.repeat')+'</p>';
      box.querySelector('[data-voice-stats]').open=true;
      return;
    }
    const sample=samples[index],revealed=guess!==null;
    round.innerHTML=`<p class="muted">${index+1} / ${samples.length}${sample.shared?' · '+t('voice.shared'):''}</p>
      ${sample.question?'<p>'+t('voice.palor')+' „'+esc(sample.question)+'”</p>':''}
      <blockquote><strong>${esc(sample.quote)}</strong></blockquote>
      ${revealed?`<p>${t(guess<0?'voice.revealed':guess===sample.answer?'voice.correct':'voice.missed')} <b>${esc(speakers[sample.answer].name)}</b></p>
        <button class="primary" data-voice-next>${t(index+1===samples.length?'voice.done':'voice.next')}</button>`
        :`<div class="we-row">${choices}<button class="subtle" data-voice-guess="-1">${t('voice.reveal')}</button></div>`}`;
    if(revealed){
      round.querySelector('[data-voice-next]').onclick=()=>{index++;draw();};
    }else{
      for(const b of round.querySelectorAll('[data-voice-guess]'))b.onclick=()=>{
        const answer=Number(b.dataset.voiceGuess);
        if(answer===sample.answer)correct++;
        if(answer<0)skipped++;
        draw(answer);
      };
    }
  }
  draw();
}
