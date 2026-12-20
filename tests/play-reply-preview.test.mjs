import test from 'node:test';
import assert from 'node:assert/strict';
import {draftReplies,previewDrafts,confirmedDraft} from '../app/public/play-replies.js';
import {replyPages} from '../app/public/play-reply-options.js';

const request={actor:'one',conversation:'c'};
const pending={speaker:'palor',text:'Fáradt vagyok.',pending:true};
const chat={id:'c',mode:'normal',channel:'in_person',status:'open',character:{id:'one'},
  choices:['Egy régi gomb.'],lines:[pending]};
const msg={reply:'Kérsz még egy kávét?',reply_complete:true};
const result={...chat,lines:[{...pending,pending:false},{speaker:'character',text:msg.reply,speaker_id:'one'}]};

test('only the complete visible one-on-one reply yields the local first page',()=>{
  assert.deepEqual(draftReplies(chat,msg),replyPages({lines:result.lines})[0]);
  assert.match(draftReplies(chat,msg)[0],/kávé/);
  assert.equal(draftReplies(chat,msg).includes(chat.choices[0]),false);
  assert.equal(pending.pending,true);
  for(const extra of [{mode:'group'},{mode:'intimate'},{guests:[{}]},{status:'closed'},{channel:'phone'},{leaving:true}]){
    assert.deepEqual(draftReplies({...chat,...extra},msg),[]);
  }
  for(const next of [{reply:msg.reply},{...msg,reply:''},{...msg,speaker:'Más'}])assert.deepEqual(draftReplies(chat,next),[]);
});

test('the draft belongs to this actor, turn and confirmed final text',()=>{
  const draft={...request,reply:msg.reply};
  assert.ok(confirmedDraft(result,draft));
  for(const state of [null,{...result,id:'other'},{...result,character:{id:'other'}},
    {...result,lines:[{speaker:'character',text:msg.reply,speaker_id:'other'}]},
    {...result,lines:[{speaker:'character',text:'Másként döntöttem.'}]}]){
    assert.ok(!confirmedDraft(state,draft));
  }
});

function fixture(){
  const buttons=[{},{},{}],calls=[],frames=[];
  const host={dataset:{},isConnected:true,remove(){this.isConnected=false;},querySelectorAll:()=>buttons};
  const input={value:'',dataset:{},form:{before:()=>calls.push('show'),requestSubmit:()=>assert.fail('never send')},
    ownerDocument:{createElement:()=>host},focus(){},setSelectionRange(){},dispatchEvent:e=>calls.push(e.type)};
  const state={current:true};
  const preview=previewDrafts({...request,esc:s=>s,t:s=>s,readInput:()=>input,isCurrent:()=>state.current,
    frame:f=>frames.push(f),resize:()=>{},ready:()=>calls.push('ready'),notify:key=>calls.push(key)});
  preview.offer(chat,msg);preview.offer(chat,msg);
  assert.equal(frames.length,1);
  return {input,buttons,host,calls,state,preview,paint:frames[0]};
}

test('no flicker on a single chunk, cancelled turn or pre-existing manual draft',()=>{
  for(const act of [f=>f.preview.finish(result),f=>{f.state.current=false;},f=>{f.input.value='Saját szöveg.';}]){
    const f=fixture();act(f);f.paint();assert.deepEqual(f.calls,[]);
  }
});

test('the preview is always editable, even in quick-send mode, and a detached click does nothing',()=>{
  const f=fixture();f.paint();f.buttons[0].onclick();
  assert.deepEqual(f.calls,['show','ready','input']);
  const chosen=f.input.value;
  assert.match(chosen,/kávé/);
  assert.equal(f.input.dataset.offered,undefined);
  f.preview.finish(result);
  assert.equal(f.input.dataset.offered,chosen);
  f.buttons[1].onclick();
  assert.equal(f.input.value,chosen);
  assert.equal(f.host.isConnected,false);
});

test('a rewrite or failure withdraws untouched suggestions but preserves edits, including while clicking again',()=>{
  for(const actual of [null,{...result,lines:[{speaker:'character',text:'Akkor mást választunk.'}]}]){
    for(const edited of [true,false]){
      const f=fixture();f.paint();f.buttons[0].onclick();
      if(edited){f.input.value='Saját szöveg.';f.buttons[1].onclick();assert.ok(f.calls.includes('play.replyDraft'));}
      f.preview.finish(actual);
      assert.equal(f.input.value,edited?'Saját szöveg.':'');
      assert.equal(f.input.dataset.offered,undefined);
    }
  }
});
