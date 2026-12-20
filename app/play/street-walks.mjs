// A short outing inside a longer routine. Each man's clock is independent, so
// starting a conversation cannot reshuffle everyone else on the street.
function seed(text){
  let n=2166136261;
  for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);
  return n>>>0;
}

// A scheduled public walk can name a real town even when the particular
// trail has no catalogue record. Never guess the town from a home or a bio.
export function scheduledWalkTown(r){
  if(r?.kind!=='off_map'||r.privacy!=='public'||!r.flexible||!/sétál|kirándul/iu.test(r.activity||''))return null;
  const match=/^(.+?)\s+[–—-]\s+(.+)$/u.exec(r.proposed_place||'');
  return match&&/tanösvény|sétaút|sétány|park\b/iu.test(match[2])?match[1].trim():null;
}

export function walkType(r,{repeated=false,workshop=false}={}){
  if(r?.kind==='place')return ['home','routine'].includes(r.role)?'walk':null;
  if(r?.kind!=='schedule'||r.privacy!=='public'||r.cycle)return null;
  const a=r.activity||'';
  // A long construction day can include lunch just outside the site. Do
  // not pull someone off a specific task, a delivery or a timed shift.
  if(repeated&&/^Munka a [\p{L} -]*építkezésen(?:, [\p{L} -]+ vezeti)?\.?$/iu.test(a))return 'site_lunch';
  if(/alsz|alvás|ágy|fürd|zuhany|mosdó|vécé|ügyelet|műszak(?!i)|szolgálat|találkoz|időpont|indul|vezet|telefonál|edz|család|feleség|vendég|előadás|órán ül|tanít|rendelés|tárgyal|gyakorlaton|őrjárat|járőr|fogda|otthon marad/iu.test(a))return null;
  // The authored two-hour cells can describe one continuous, many-hour
  // routine. Only ordinary workshop or desk tasks get a short work break.
  if((repeated||r.flexible)&&((workshop&&/műhely|autót szerel/iu.test(a))||/számítógépes.*dolgozik/iu.test(a)))return 'break';
  if(r.work)return null;
  if(repeated&&/kávé|tévé|rádiót hallgat|kocsmá|barkácsol|levegőzik|ücsörög|otthon van, intézi|nappaliban ül/iu.test(a))return 'walk';
  return r.flexible?'walk':null;
}

export function streetWalks(at,day,people,{rural=false,weather}={}){
  const minute=at.getHours()*60+at.getMinutes(),out=[];
  if(minute<480||minute>=1320)return out;
  for(const {id,name,type,scheduledActivity,state} of people){
    const site=type==='site_lunch',work=type==='break'||site;
    if(site&&(minute<720||minute>=840))continue;
    const anchor=work?(minute<720?540:minute<900?720:900):Math.floor(minute/120)*120;
    const lunch=work&&anchor===720;
    if(!work&&(state?.fatigue>=80||state?.sleepDebt>=55||state?.hunger>=85))continue;
    const span=weather?.rain?10:weather?.temperature>=32||state?.fatigue>=65?15:work&&!lunch?20:30;
    const n=seed(day+'/'+anchor+'/'+id),start=anchor+5*(1+n%(work?16:17));
    if(minute<start||minute>=start+span)continue;
    const time=m=>{const d=new Date(at);d.setHours(0,m,0,0);return d.toISOString();};
    const progress=(minute-start)/span;
    const activity=scheduledActivity||(site?'Ebédszünetben sétál egyet az építkezés közelében.':lunch?'Ebédszünetben sétál egyet.':work?'Pár percre kijött levegőzni munka közben.':
      progress>.75?'Lassan visszaindul a sétájáról.':['Kinyújtóztatja a lábát egy rövid sétán.','Kisétált levegőzni.',rural?'Komótosan sétál a környéken.':'Komótosan sétál, nézelődik az utcán.'][n%3]);
    out.push({id,name,activity,street_walk:{progress,direction:n&256?1:-1,partner_id:null,started_at:time(start),ends_at:time(start+span)}});
  }
  out.sort((a,b)=>a.id.localeCompare(b.id));
  for(let i=1;i<out.length;i+=2){
    const a=out[i-1],b=out[i];
    // Pause together briefly where their walks overlap.
    const since=Math.max(Date.parse(a.street_walk.started_at),Date.parse(b.street_walk.started_at));
    if(at.getTime()-since>=10*60000)continue;
    for(const [p,q] of [[a,b],[b,a]]){
      p.street_walk.partner_id=q.id;
      p.activity+=' '+a.name+' és '+b.name+' megállnak pár szóra.';
    }
  }
  return out;
}
