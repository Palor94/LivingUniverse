// Tiny still lifes for the objects in featured-projects.mjs. Only the closed
// set of drawings below supplies markup. Never interpolate narrative or IDs.
const ink='#263738', dark='#122527', paper='#e5cda0', cream='#ffedbf', shade='#b99b71';
const gold='#ffc16a', copper='#c57745', rust='#8c452e', teal='#54978e', mint='#9ad7be', red='#ef7657';
const line=(d,stroke=ink,w=1.5,fill='none')=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="${fill}"/>`;
const shape=(d,fill,stroke=ink,w=1.35)=>line(d,stroke,w,fill);
const oval=(x,y,rx,ry,fill,stroke='none',w=1.2)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const box=(x,y,width,height,fill,stroke='none',r=1)=>`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const group=(transform,art)=>`<g transform="${transform}">${art}</g>`;
const turn=(angle,art)=>group(`rotate(${angle} 48 38)`,art);
const at=(x,y,art)=>group(`translate(${x} ${y})`,art);
const shadow=(x=48,y=64,w=34)=>`<g opacity=".32">${oval(x,y,w,4,'#000')}${oval(x,y,w*.78,2,'#000')}</g>`;
const star=(x,y,c=gold)=>at(x,y,shape('M0-6 2-2 6-1 3 2 4 6 0 4-4 6-3 2-6-1-2-2Z',c));
const smile=(x,y)=>at(x,y,oval(0,0,6,6,gold,rust)+line('M-2-2v1m4-1v1M-3 1q3 5 6 0',rust,1.2));
const bench=(x,y)=>at(x,y,box(-8,-5,16,5,copper,ink)+line('M-9 2H9M-6 2v4M6 2v4',ink,2));
const tree=(x,y)=>at(x,y,line('M0 0v-8')+shape('M0-16-6-4H6Z',teal)+line('M0-14-4-6',mint,1));
const clock=(x,y,hand)=>at(x,y,oval(0,0,6,6,cream,rust)+line('M0-4V0'+hand,rust,1.4));
const pencil=at(0,0,shape('M0 0 5-6H42V0H5Z',gold)+line('M6-5v4M37-5v4M40-5v4',rust)+line('M7-4h28',cream,1));
const phone=screen=>box(26,5,46,68,dark,copper,7)+box(24,3,46,68,ink,gold,7)+
  box(27,6,40,61,dark,mint,5)+screen+line('M42 8h10',ink,2.7)+line('M43 64h8',paper,1);
const drawings={
  pakozdi(s,pair,play){
    return shadow(46,66,29)+
      (s===3?line('M66 64 79 32M72 64 86 41',paper,2)+shape('M71 41 77 25 84 28 78 44Z',gold)+shape('M79 49 85 35 91 38 85 52Z',teal):'')+
      shape('M24 33 28 61Q45 71 62 61L66 33Z',ink,mint)+oval(45,33,21,5,dark,mint)+
      shape('M26 44Q45 50 64 44L62 60Q45 70 28 60Z','#356460',teal)+oval(45,44,19,3,teal,mint)+
      line('M42 51Q41 29 55 14',mint,2.7)+shape('M48 27Q44 8 24 11Q29 28 48 27Z',teal,mint)+
      shape('M50 24Q52 4 75 6Q70 23 50 24Z',mint,teal)+line('M34 16 47 26M52 22 67 11',ink,1)+
      line('M28 37 30 55M31 58l1 2',cream,1.2)+
      (s?line('M49 40h14',gold,2.4):'')+(s>=2?line('M42 50q-6 3-4 10m2-8q6 2 5 5m-6-2-4 2',cream,1.5):'')+
      (pair?box(48,48,13,13,paper)+line('M50 51h8m-8 7h6',rust,1)+ (s===3?shape('M52 56q0-5 6-3-1 4-6 3Z',teal):''):'')+
      (play?line('M14 30Q4 19 21 17l-4-3m4 3-3 4',gold,2)+(s===3?line('M9 49h6v5H9Zm6 1q5 2 0 3M15 57h6v5h-6Zm6 1q5 2 0 3',gold):''):'');
  },
  attila(s,pair,play){
    return shadow()+turn(-17,
      shape('M11 21H83V51L78 56H8V27Z',rust,gold)+shape('M11 21H83V50H11Z',copper,gold)+
      line('M12 24h48q6 0 13 3h8M12 45q23-7 32-3t37 4M14 28q8 5 31 1t30 2',gold,1)+
      oval(49,36,9,3,'none',rust)+oval(50,36,4,1.6,rust)+
      line('M19 36h10m-5-5v10M63 36h10m-5-5v10',dark,2)+
      (s?shape('M14 28 33 25 34 39 15 43Z',mint,teal)+line('M19 36h10m-5-5v10',teal):'')+
      (s>=2?line('M12 49h69M21 47l3-2m4 2 3-2m4 2 3-2',cream,1.2):'')+
      (s===3?line('M62 36h12m-6-5v10',copper,2.5):'')+
      (pair?box(37,18,19,35,paper,rust)+line('M38 21h17M38 50h17M42 22v8m8-8v4',rust)+(s===3?line('M38 34h17M46 30v8',rust):''):'')+
      (play?line('M40 20v12m9-12v12',ink,2)+(s===3?line('M44 19v15',cream,2):''):''))+
      at(36,61,group('rotate(7)',pencil));
  },
  dani(s,pair,play){
    return shadow(48,70,23)+turn(8,phone(
      box(29,12,36,49,'#365655')+line('M36 13v13l14 7v26M29 36l34-12M59 13v22L31 51M30 19h33M32 55h31',teal,2.5)+
      line('M34 54V38L53 30V20H59',gold,2.5)+oval(53,30,6,6,'none',cream)+oval(34,54,3,3,gold,dark)+
      (s?line('M34 54 57 47V36L53 30',mint,2.4):'')+(s>=2?line('M32 33h4v-3h4v-3h4',cream):'')+(s===3?star(56,47):'')+
      (pair?line('M41 54l2-1m1-3 2-1m1-3 2-1M38 51l2-1m1-3 2-1m1-3 2-1',cream,2)+(s===3?bench(40,20):''):'')+
      (play?line('M33 25v-6a5 5 0 0 1 10 0v6',cream,2)+(s===3?oval(38,22,2,2,red):''):'')));
  },
  dezso(s,pair,play){
    return shadow()+turn(-7,box(15,18,68,44,shade,rust,3)+shape('M14 14H81V48L70 59H14Z',paper,cream)+
      shape('M70 59V48H81Z',shade,rust)+line('M19 33h57M19 47h47',shade,1)+
      (s===3?line('M20 31C28 4 40 56 52 31S69 38 75 28',rust,2.4):line('M24 23l-2 7m11-7-2 7m11-7-2 7m11-7-2 7',rust,2.6))+
      (s>0&&s<3?line('M57 24v6h16v-6',teal,2.2):'')+
      (s===2?line('M22 43q10-12 20-3t17 0',teal,2.3):'')+
      (pair?line(s===3?'M22 50Q47 64 75 28':'M22 52h18m4 0h8',ink,1.8):'')+
      (play?smile(68,40)+(s===3?smile(55,49):''):''));
  },
  marko(s,pair,play){
    const wall=(mono,straight)=>box(0,0,30,35,mono?'#aab0a9':paper)+
      shape(straight?'M0 10H30V35H0Z':'M0 15 30 7V35H0Z',mono?'#696f6e':copper,'none')+
      shape('M8 35 19 10 22 9 15 35Z',ink,'none')+line('M0 31h29',mono?'#eee':gold,1);
    return shadow(48,62,38)+turn(play&&s<3?-12:0,
      box(8,14,81,48,dark,copper,6)+box(7,12,81,48,ink,gold,6)+line('M11 32v9',paper,2)+
      (s>=2?at(15,18,wall(false,play&&s===3))+at(47,18,wall(s===3,play&&s===3)):group('translate(15 18) scale(2 1)',wall(false,false)))+
      (s===1?line('M40 16V55',cream,1.5):'')+
      (pair?shape('M27 52 33 35q4-6 6 1L35 52Z',ink)+oval(37,31,3,3,ink):'')+
      (play?line('M19 28v-6h6M67 49h6v-6',cream,2):'')+oval(82,36,2.5,2.5,teal,mint));
  },
  norbi(s,pair,play){
    const cap=(x,y,c)=>at(x,y,oval(0,3,10,7,dark,gold)+oval(0,0,10,6,c,cream)+oval(0,0,7,4,'none',ink)+line('M-6 6v2m4-1v2m4-2v2m4-3v2',paper,1));
    return shadow()+(s?turn(-4,box(9,17,78,40,paper,shade,2)+
      (s>=2?line('M28 35V20H67V35',teal,2.5):'')+(s===3||play?line('M48 24v14',rust):'')+
      (s===3?line('M34 26l-1 8m5-8-1 8m5-8-1 8m12-8-1 8m5-8-1 8',ink,2):'')):'')+
      cap(20,pair?24:35,copper)+cap(75,pair?24:35,teal)+
      (pair?line('M25 29 47 54 69 29',rust,2):'')+(play?line('M44 45l4-5 4 5',red,2):'')+
      at(pair&&s===3?48:play?48:41,pair&&s===3?42:53,oval(0,7,11,4,ink)+
      shape('M-10-2-5-9 5-8 10-1 7 7-3 9-10 5Z',cream,rust)+line('M-9-2-2 2 5-8M-5-9-2 2-4 8M-2 2 8 6',shade,1.2));
  },
  nicolas(s,pair,play){
    const strand=['M11 49Q32 61 47 28C65-5 94 44 66 44S28 9 20 24Q14 44 82 56',
      'M11 49C45 60 58 9 77 25S56 57 34 31 11 24 20 41L82 56',
      'M11 49C65 32 23 3 19 28S73 54 78 28 41 22 58 43L82 56',
      'M11 49C80 80 98 18 53 15S7 46 41 50L82 56'][s];
    const knot=(x,y)=>at(x,y,oval(0,0,6,6,copper,cream)+line('M-3-4 3 4M-5-1 0 5',rust,2));
    return shadow()+line(strand,dark,8)+line(strand,copper,6)+line(strand,cream,2.1)+
      (s===1||play?knot(24,52)+knot(71,54):'')+(play?oval(71,54,10,9,'none',mint):'')+
      (pair?line('M57 50 56 56M78 52 77 58',mint,4):'')+
      (pair&&s===3?'':line('M11 49l5 2',red,6));
  },
  peter(s,pair,play){
    return shadow(48,66,40)+shape('M9 35 74 28 90 61 23 69Z',paper,cream)+
      line('M24 64 85 57M46 32 59 64',shade,1)+oval(68,45,14,10,'none',copper,2)+
      (s?clock(68,45,'l4 2'):'')+(s>=2?clock(56,37,'l-4 2')+clock(79,35,'h4'):'')+
      (s===3?box(59,36,18,18,'none',rust,3):'')+
      (pair?box(55,56,8,7,cream,ink)+box(66,55,8,7,cream,ink)+(s===3?line('M68 58l2 2 3-4',teal,2):''):'')+
      (play?shape(s===3?'M33 53 45 64 48 53Z':'M33 53 45 64 59 51Z',gold,rust):'')+
      line('M19 27C-2 17 7 47 22 43',mint,5)+shape('M16 21 20 47Q35 58 49 47L53 21Z',teal,mint)+
      line('M22 30l2 14M29 49q10 3 16-2',mint,2)+oval(34.5,21,18.5,7,cream,mint)+oval(35,22,15,4.7,rust)+
      line('M24 22q10-5 19 0',gold,1.3)+line('M30 14C36 9 26 9 32 4M39 13q4-3 0-7',paper,1.4);
  },
  domi(s,pair,play){
    const toast=(x,y,size,c)=>at(x,y,group('scale('+size+')',
      shape('M-9 10V-2C-20-17 20-17 9-2V10Z',c,rust,2)+
      shape('M-6 7V-3C-15-13 15-13 6-3V7Z',paper,cream)+line('M-4-4h1M1 2h1M3-6h1',copper)));
    return shadow()+turn(-5,box(8,15,80,46,paper,cream,3)+line('M14 20h68M14 55h68',shade,1)+
      toast(22,33,.8,gold)+toast(47,32,pair?1.26:1,s>=2?rust:gold)+toast(73,31,1.1,copper)+
      (s?line('M16 47h4m3 0h4',rust,2.6):'')+
      (s>=2?line('M38 38l4 4m-4-8 7 8m-3-1 4-2',rust,1.3):'')+
      (s===3?line('M52 48l4 4 9-12',teal,3):'')+
      (pair&&s===3?box(42,27,10,7,gold,rust,2):'')+
      (play?line('M43 48h1m4 0h1m19 0h1m4 0h1m4 0h1',teal,3)+(s===3?line('M52 28q4 4 0 8m3-10q6 6 0 12m3-14q8 8 0 16',rust):''):''));
  },
  mark(s,pair,play){
    return shadow(48,69,32)+turn(-5,phone(
      oval(47,24,12,12,teal,mint)+oval(47,24,8,8,ink,mint)+oval(47,24,4,4,copper,cream)+
      line('M35 41h24',gold,2.5)+(s?line('M35 47h15M35 53h21',mint,2):'')+
      (s>=2?shape('M61 49q-8 5-1 9 5 1 5-3-6 0-4-6Z',gold):'')+
      (s===3?shape('M29 23v-6l5-4 5 4v6Z',paper):'')+
      line('M32 59h30',teal)+oval(pair&&s===3?59:39,59,2,2,gold)+
      (pair?oval(31,47,2,2,red):'')+(play?box(40,38,19,6,ink,copper,2):'')))+
      line('M72 28q14-5 11 13T63 67',paper,2)+box(71,19,7,13,teal,mint,3)+box(67,19,7,7,paper,gold,2);
  },
  jiwan(s,pair,play){
    return shadow()+turn(-9,box(16,12,64,54,teal,mint,4)+box(16,9,60,54,paper,cream,2)+
      line('M25 14h47M25 26h47M25 36h47M25 46h47M25 56h47',shade,1)+line('M34 10v52',copper,1)+
      line('M12 17h9m-9 8h9m-9 8h9m-9 8h9m-9 8h9m-9 8h9',gold,3)+
      line('M38 22h7m3 0h4m5 0h10M38 32h7m3 0h4m5 0h10',ink,2)+
      (s?line('M38 18l6-5v4m9 10 5 3 3-4',rust,1.8):'')+
      (s>=2?line('M38 40h18m4 0h7M38 47h5m4 0h15M38 53h12m4 0h13',teal,2):'')+
      (s===3?box(36,43,33,7,'none',rust):'')+
      (pair?shape('M23 39h14v10h-5l-4 4v-4h-5Z',mint)+line('M26 44h7'):'')+
      (play?smile(29,31):''))+at(77,59,group('rotate(-76)',pencil));
  },
  kornel(s,pair,play){
    const figure=x=>at(x,42,oval(0,-11,2,2,rust)+line('M0-8V-4L-2 0M0-4 2 0M-3-6H3',rust));
    return shadow()+(s===3?shape('M5 38 51 9 92 30 55 69Z',teal,mint):'')+
      shape('M6 30 43 8 90 40 52 64Z',paper,cream)+shape('M6 30V35L52 69 90 45V40L52 64Z',shade,rust)+
      line('M20 31 44 16 77 39 52 55Z',ink,2)+
      (s?line('M47 58C70 36 22 36 49 19',teal,4):'')+(s>=2?figure(58)+figure(66):'')+
      (pair?bench(37,34)+(s===3?bench(44,45):''):'')+
      (play?line('M28 26 34 22',paper,3)+(s===3?shape('M28 26 34 22 50 43Z',cream,gold):''):'');
  },
  zoli(s,pair,play){
    return shadow()+turn(-11,shape('M21 7 27 10 33 7 39 10 45 7 51 10 57 7 63 10 69 7V53L61 66H19Z',paper,cream)+
      shape('M61 66 64 53H75L70 63Q68 67 61 66Z',shade,rust)+
      line('M27 15h18m12 0h6M27 49h32M27 54h14m9 0h8M27 59h28',shade,1.3)+
      shape('M29 20H61Q65 20 65 24V38Q65 42 61 42H46L36 48V42H29Q25 42 25 38V24Q25 20 29 20Z',cream,teal,2)+
      (s?line('M30 28h7m4 0h6m4 0h8',ink,2.1)+line('M49 31 60 25',red,2):'')+
      (s>=2?line('M41 36h5m4 0h8',rust,2):'')+(s===3?line('M30 52h5m4 0h6m4 0h8',ink,2)+oval(60,52,1,1,rust):'')+
      (pair?line('M29 34v3h9v-3',teal,2):'')+
      (play?line('M72 20l5-6m-2 12 9-2m-9 8 7 4',gold,2.6):''));
  },
  barni(s,pair,play){
    return shadow()+turn(4,shape('M7 14 43 18 89 12V58L43 64 7 59Z',paper,cream)+
      box(14,22,68,31,ink,rust,8)+box(17,25,62,24,s?'#859f91':shade,cream,6)+
      (s?tree(26,46)+tree(38,46)+tree(70,46)+line('M19 46h57',ink,2):'')+
      (s>=2?shape('M49 45V33L54 24 59 33V45Z',paper)+line('M50 34h8M54 37v3'):'')+
      line('M43 18v45',shade,1)+
      (s===3?line('M11 56h6m4 0h6m4 0h6m4 0h6m4 0h6m4 0h6m4 0h6m4 0h6',rust,2):'')+
      (pair?line('M22 43v8h10v4m4-12v8h10v4',copper,3)+(s===3?line('M29 40 48 32l-5-2m5 2-3 5',cream,2):''):'')+
      (play?line('M18 45h39l6-6h13V28H60',gold,2):''));
  },
  abel(s,pair,play){
    return shadow(51,68,37)+turn(8,phone(
      box(29,12,36,47,paper,cream,3)+line('M47 13v43M30 29h34',shade)+
      (play?shape('M31 21q7-13 14 0Z',red)+line('M38 21v5M51 15h11v11H51ZM56 15v11M51 20h11'):
       line('M33 20h9m-9 5h6M51 20h10m-10 5h8',rust,2))+
      (s?clock(38,38,'l4-1')+clock(56,38,'l-2 3'):'')+
      (s>=2?line('M30 47h34M34 54h7m11 0h8',ink):'')+
      (s===3?oval(56,53,7,5,play?gold:cream,rust):'')+
      (pair?line('M47 50c-12-13-13 13 0 0s12 13 0 0',teal,2):'')+
      (play&&s===3?star(56,53):'')))+
      oval(78,56,8,7,copper,gold)+oval(77,54,8,7,gold,cream)+oval(77,54,5,4,'none',rust);
  },
  gabor(s,pair,play){
    return shadow()+shape('M8 16 35 9 60 17 88 10V58L60 66 35 58 8 65Z',paper,cream)+
      shape('M35 9 60 17V66L35 58Z',shade,'none')+line('M35 10v48M60 17v48',rust,1)+
      tree(22,39)+tree(69,35)+tree(78,40)+line('M17 53 79 44',rust,3)+
      (s?line('M17 53C34 47 27 25 46 28Q57 30 62 44',teal,3):'')+
      (s>=2?line('M79 44V30M76 43h6',ink,2)+oval(79,28,4,5,gold,ink):'')+
      (s===3?line('M62 44Q70 54 79 44',teal,3):'')+
      (pair?line('M28 44Q40 15 57 44',rust,1.9)+(s===3?bench(43,26):''):'')+
      (play?oval(47,32,11,11,cream,ink)+shape('M47 41 42 29 47 32 52 29Z',red)+line('M47 24v8',rust,2):'');
  }
};

export function projectArt(story){
  const key=story?.key;
  if(typeof key!=='string'||!Object.hasOwn(drawings,key))return '';
  const phase=Number.isInteger(story.phase)?Math.max(0,Math.min(3,story.phase)):0;
  const art=drawings[key](phase,story.variant==='together',story.variant==='play');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 76" width="96" height="76" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
}
