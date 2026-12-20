import {featuredKey} from './play-featured-cast.js';
import {t} from './i18n.js';

const endpoint='/api/play/featured-photos';
let availability;
async function available(key){
  // Fetch only the requested still. Opening a card must never require
  // a complete photo set or block the current dialogue.
  try{
    availability??=fetch(endpoint).then(res=>res.ok?res.json():null).then(data=>new Set(data?.keys||[]));
    return (await availability).has(key);
  }catch{availability=null;return false;}
}
export function storyPhotoKey(person){
  const key=featuredKey(person?.id);
  return key&&key===person.personal_decision?.story?.key?key:null;
}

function view(button,img,label){
  const dialog=document.createElement('dialog');
  dialog.className='play-photo-view';
  dialog.setAttribute('aria-label',label);
  const close=document.createElement('button');
  close.type='button';close.textContent='×';close.setAttribute('aria-label',t('common.closeDialog'));
  const caption=document.createElement('span');caption.textContent=label;
  const full=document.createElement('img');full.src=img.src;full.alt=label;
  dialog.append(full,caption,close);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.onclick=e=>{if(e.target===dialog||e.target===close)dialog.close();};
  dialog.onclose=()=>{dialog.remove();if(button.isConnected)button.focus({preventScroll:true});};
  document.body.append(dialog);dialog.showModal();
}

export async function showStoryPhoto(card,person){
  const key=storyPhotoKey(person);
  if(!key)return;
  const note=card.querySelector('.play-project-note');
  if(!note||!await available(key)||!note.isConnected)return;
  const label=person.name+' · '+person.personal_decision.story.title;
  const img=new Image();
  img.decoding='async';img.alt=label;
  img.src=endpoint+'/'+key;
  try{await img.decode();}catch{return;}
  if(!note.isConnected||note.querySelector('.play-story-photo')||storyPhotoKey(person)!==key)return;
  const button=document.createElement('button');
  button.className='play-story-photo';button.type='button';button.title=label;
  button.setAttribute('aria-haspopup','dialog');
  const expand=document.createElement('span');expand.textContent='⤢';expand.setAttribute('aria-hidden','true');
  button.append(img,expand);
  button.onclick=()=>view(button,img,label);
  // Keep the changing illustration at the room object and arrival cue.
  note.querySelector('svg')?.replaceWith(button);
}
