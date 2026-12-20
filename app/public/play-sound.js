// Only the volume survives the visit. No recording, speech, network or
// information about the people at a location is needed for these textures.
const storageKey='lu-play-sound-level';
const presets={
  // Filter cutoff, high-frequency air, swells per loop, depth, tonal accent.
  shore:   {cut:1350,air:.19,waves:2, depth:.76,cue:425, end:250},
  sauna:   {cut:2300,air:.21,waves:4, depth:.23,cue:580, end:840},
  gym:     {cut:640, air:.09,waves:12,depth:.17,cue:150, end:87},
  pub:     {cut:880, air:.15,waves:7, depth:.36,cue:1100,end:1060},
  outdoors:{cut:1650,air:.13,waves:3, depth:.60,cue:1350,end:1780},
  truck:   {cut:310, air:.04,waves:9, depth:.14,cue:94,  end:77},
  home:    {cut:490, air:.05,waves:1, depth:.10,cue:230, end:170}
};

function texture(context,preset){
  const rate=Math.min(24000,context.sampleRate),length=rate*10;
  const buffer=context.createBuffer(1,length,rate),data=buffer.getChannelData(0);
  let low=0;
  // Mix a low rustle with a little air. The two slow periodic envelopes
  // meet at the seam. The short taper prevents a click as the loop wraps.
  for(let base=0;base<length;base+=128){
    const phase=2*Math.PI*base/length;
    const swell=.5+.36*Math.sin(phase*preset.waves)+.14*Math.sin(phase*(preset.waves+1));
    const amp=1-preset.depth*swell;
    for(let i=base;i<Math.min(base+128,length);i++){
      const white=Math.random()*2-1;
      low+=.032*(white-low);
      data[i]=(low*.7+white*preset.air)*amp*Math.min(1,i/160,(length-1-i)/160);
    }
  }
  return buffer;
}

function start(context,preset){
  const now=context.currentTime,master=context.createGain();
  master.gain.value=0;
  master.connect(context.destination);
  const filter=context.createBiquadFilter(),bed=context.createBufferSource();
  filter.type='lowpass';filter.frequency.value=preset.cut;filter.Q.value=.3;
  bed.buffer=texture(context,preset);bed.loop=true;
  bed.connect(filter).connect(master);
  bed.onended=()=>{bed.disconnect();filter.disconnect();master.disconnect();};

  // One short arrival sound. Both the accent and the background fade in.
  const accent=context.createOscillator(),envelope=context.createGain();
  envelope.gain.value=0;
  accent.type='sine';accent.frequency.value=preset.cue;
  accent.frequency.setTargetAtTime(preset.end,now+.22,.15);
  envelope.gain.setTargetAtTime(.032,now+.14,.042);
  envelope.gain.setTargetAtTime(0,now+.29,.09);
  accent.connect(envelope).connect(master);
  accent.onended=()=>{accent.disconnect();envelope.disconnect();};
  bed.start(now);accent.start(now+.14);accent.stop(now+1);
  return {
    volume(level,slot){
      const dusk=slot===3 ? .55 : slot===2 ? .8 : 1;
      master.gain.setTargetAtTime(.27*(level/100)**1.2*dusk,context.currentTime,.16);
    },
    fade(){
      const t=context.currentTime;
      master.gain.setTargetAtTime(0,t,.024);
      bed.stop(t+.15);
    }
  };
}

// unlock is called directly from a trusted gesture in Play. A page refresh,
// a scene preview or a saved setting alone must not create an audio context.
export function createPlaySound(env=globalThis){
  const Context=env.AudioContext||env.webkitAudioContext;
  let level=0,available=typeof Context==='function',context=null,room=null,playing=null;
  try{
    const saved=Number(env.localStorage.getItem(storageKey));
    if(Number.isInteger(saved)&&saved>0&&saved<=100)level=saved;
  }catch{}
  const stop=()=>{const old=playing;playing=null;try{old?.fade();}catch{}};
  function release(){
    stop();
    const old=context;context=null;
    try{old?.close().catch(()=>{});}catch{}
  }
  function update(){
    if(!level||!room||env.document?.hidden){stop();return;}
    if(!available||context?.state!=='running')return;
    try{
      playing??=start(context,presets[room.kind]);
      playing.volume(level,room.slot);
    }catch{release();available=false;}
  }
  env.document?.addEventListener('visibilitychange',()=>{if(env.document.hidden)release();});
  env.addEventListener?.('pagehide',release);
  return {
    get level(){return level;},
    get available(){return available;},
    setLevel(value){
      level=Number.isFinite(value)?Math.min(100,Math.max(0,Math.round(value))):0;
      try{env.localStorage.setItem(storageKey,String(level));}catch{}
      update();
    },
    scene(kind,locationId,slotIndex){
      if(!kind||!Object.hasOwn(presets,kind)){room=null;stop();return;}
      if(room?.kind!==kind||room.locationId!==locationId)stop();
      room={kind,locationId,slot:slotIndex};
      update();
    },
    async unlock(){
      if(!available||!level||env.document?.hidden)return;
      if(context?.state==='running'&&playing)return;
      let current=context;
      try{
        if(!current||current.state==='closed')context=current=new Context();
        if(current.state!=='running')await current.resume();
        if(context===current)update();
      }catch{
        // A previous tab-hide may have closed this context during resume().
        if(context===current){release();available=false;}
      }
    }
  };
}
