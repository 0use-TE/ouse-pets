'use strict';
const $ = s => document.querySelector(s);
const game=$('#game'), pet=$('#pet'), actor=$('#animal'), shadow=$('#shadow');
const ctx=pet.getContext('2d'), atlas=new Image(), food=$('#food'), marker=$('#target');
const buttons=[...document.querySelectorAll('[data-action]')];
const frames={
  idle:[53,17,405,310,433],pat:[522,17,406,311,433],eat:[990,15,404,312,433],
  sniff:[96,367,302,299,352],flat:[518,412,401,256,445],sleep:[1011,394,378,274,396],
  walk:[53,752,430,271,455],ball:[551,735,353,304,345],front:[1019,740,340,285,366]
};
const labels={idle:'发呆中',front:'看着你',walk:'散步中',pat:'好开心',sniff:'闻一闻',flat:'趴平中',sleep:'睡着了',feed:'找吃的',eat:'好好吃',held:'抱抱中',roll:'打个滚'};
let w,h,base,size,x,goal,dir=1,mode='idle',age=0,phase=0,drag=null,full=false;
let likes=3, sound=false, audio, previous=0;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const bound=n=>clamp(n,size*.54,w-size*.54);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let dropHeight=0,dropSpeed=0;
function resize(){
  const ratio=x==null ? .36 : x/w, dest=goal==null?ratio:goal/w;
  w=game.clientWidth;h=game.clientHeight;
  // Jimi's standing sprite is 213px wide at native scale. Match its
  // pixel snapping, then halve the visible width without stretching the face.
  const dpr=window.devicePixelRatio||1;
  const density=dpr*.6*(w<600 ? .85 : 1);
  const step=Math.round(density);
  const scale=Math.abs(step/density-1)<=.2 ? step/dpr : density/dpr;
  game.style.setProperty('--size',Math.round(213*scale/2)+'px');
  size=actor.getBoundingClientRect().width/1.2;
  base=h-$('#bar').offsetHeight;
  x=bound(ratio*w);goal=bound(dest*w);

  marker.style.left=goal+'px';
  positionFood();
}
function positionFood(){
  food.style.left=clamp(goal+dir*size*.53,size*.12,w-size*.12)+'px';
}
function hearts(){
  $('#hearts').innerHTML=icon('heart').repeat(likes)+icon('empty').repeat(5-likes);
  $('#hearts').setAttribute('aria-label','开心值 '+likes+' / 5');
}
function reward(){
  likes=Math.min(5,likes+1);full=likes===5;hearts();
}
function sfx(freq=540,end=790){
  if(!sound||!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+.11);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.065,t+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.145);osc.connect(gain).connect(audio.destination);
  osc.start();osc.stop(t+.15);
}
function change(next){
  if(full&&next!=='roll'){likes=0;full=false;hearts()}
  mode=next;age=0;
  $('#status').textContent=labels[next];
  const selected=next==='eat'?'feed':next;
  for(const b of buttons)b.classList.toggle('active',b.dataset.action===selected);
  $('[data-action=sleep] span').textContent=next==='sleep'?'叫醒':'睡觉';
  marker.hidden=true;food.hidden=!['feed','eat'].includes(next);
  $('#reaction').innerHTML=next==='sleep'?'<i class="zzz">z Z</i>':
    ['pat','eat','roll'].includes(next)?'<i>'+icon('heart')+'</i>':'';
  if(next==='eat'||next==='pat'){reward();sfx()}
  if(next==='roll')sfx(360,1120);
}
function go(to,kind='walk'){
  goal=bound(to);dir=goal>=x?1:-1;
  marker.style.left=goal+'px';positionFood();change(kind);
}
function act(a,snack='apple'){
  if(drag)return;
  if(a==='roll')full=false;
  if(a==='feed'){
    food.innerHTML=icon(snack);
    const side=x>w/2?-1:1;
    go(x+side*Math.min(w*.19,size*1.25),'feed');
  }else if(a==='walk'){
    go(x>w/2?w*.18:w*.82);
  }else if(a===mode&&['sleep','flat'].includes(a))change('front');
  else change(a);
}
function update(dt){
  if(dropHeight>0){dropSpeed+=2100*dt;dropHeight=Math.max(0,dropHeight-dropSpeed*dt)}
  age+=dt;
  if(mode==='walk'||mode==='feed'){
    const travel=Math.min(Math.abs(goal-x),dt*Math.max(96,size)*(mode==='walk' ? 1.14 : 1.34));
    phase+=travel/size*Math.PI*6;
    x+=travel*Math.sign(goal-x);
    if(Math.abs(goal-x)<.1)change(mode==='feed'?'eat':'front');
  }else if(mode==='pat'||mode==='eat'){
    if(age>1.7)change(full?'roll':'front');
  }else if(mode==='roll'&&age>1.05)change('front');
  else if((mode==='sniff'||mode==='front')&&age>2.6)change('idle');
  else if(mode==='idle'&&age>10){
    if(!reduced.matches&&Math.random()<.5)go(x+(x>w*.65?-1:1)*size*1.3);
    else change(Math.random()<.55?'sniff':'front');
  }
}
// Coordinates are local to the side-view tile. Draw four moving legs behind
// the belly. During stance each foot travels backwards at the ground speed.
const torso = new Path2D('M0 0 H430 V271 H307 V230 H297 V222 H280 V218 H260 V222 H229 V228 H210 V233 H156 V230 H116 V233 H94 V229 H63 V233 H0 Z');
function stride(){
  ctx.save();
  ctx.scale(455/430,455/430);
  ctx.translate(-215,-271);
  const strideLength=430*433/455/3;
  const lift=Math.round(8*Math.abs(Math.sin(phase)));
  function leg(hip,offset,far){
    const fraction=(phase/(2*Math.PI)+offset)%1;
    const swing=Math.max(0,2*fraction-1);
    const reach=fraction<=.5?.25-fraction:-.25+.5*swing*swing*(3-2*swing);
    const foot=Math.round(hip+reach*strideLength);
    const sole=270-(far?4:0)-Math.round(24*Math.sin(Math.PI*swing));
    const knee=Math.round((hip+foot)*.5)+(hip<160?-8:6);
    const ankle=sole-15;
    const shade=far?'#b57666':'#efa992';
    ctx.lineJoin='bevel';
    for(const [color,width] of [['#211420',43],[shade,27]]){
      ctx.beginPath();
      ctx.moveTo(hip,202-lift);ctx.lineTo(knee,232-lift);ctx.lineTo(foot,ankle-5);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    ctx.fillStyle='#211420';ctx.fillRect(foot-21,sole-29,45,25);ctx.fillRect(foot-17,sole-6,37,6);
    ctx.fillStyle=shade;ctx.fillRect(foot-14,sole-29,29,21);
    ctx.fillStyle=far?'#875648':'#bd7766';
    ctx.fillRect(foot+5,sole-15,4,7);
  }
  leg(120,.5,true);leg(212,0,true);leg(84,0,false);leg(251,.5,false);
  ctx.translate(0,-lift);ctx.clip(torso);
  ctx.drawImage(atlas,53,752,430,271,0,0,430,271);
  ctx.strokeStyle='#211420';ctx.lineWidth=13;ctx.stroke(new Path2D('M60 232 H95 V229 H116 V233 H156 V230 H210 V233 H229 V228 H260 V222 H280 V218 H292'));
  ctx.restore();
}
function draw(t){
  const carrying=drag?.dragging;
  let top=base-dropHeight;
  if(carrying)top=clamp(drag.y+size*.3,size*.72,base);
  actor.style.left=shadow.style.left=x+'px';actor.style.top=top+'px';
  const walking=mode==='walk'||mode==='feed';
  const pose=walking?'walk':mode==='roll'||mode==='held'?'ball':mode;
  const [sx,sy,sw,sh,dw]=frames[pose];
  const jump=mode==='roll'?Math.sin(age/1.05*Math.PI)*100:0;
  shadow.style.opacity=carrying?'.35':String(1-jump/160);
  shadow.style.width=size*(pose==='ball'?.6:pose==='sniff'?.62:pose==='front'?.72:.88)+'px';
  food.style.transform='translate(-50%,-100%) scale('+(mode==='eat'?Math.max(0,1-Math.floor(age*3)/4):1)+')';
  ctx.clearRect(0,0,520,420);ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.translate(260,418-jump);ctx.scale(dir,1);
  const breath=reduced.matches?0:Math.round(Math.sin(t*(pose==='sleep'?2.5:3.7))*3);
  let dh=Math.round(dw*sh/sw)+breath;
  if(pose==='ball'){
    ctx.translate(0,-dh/2);ctx.rotate(mode==='roll'?Math.PI*2*age/1.05:Math.sin(t*4)*.09);ctx.translate(0,dh/2);
  }
  if(mode==='idle'&&!reduced.matches&&age%3.9>3.74){
    ctx.drawImage(atlas,...frames.pat.slice(0,4),Math.round(-dw/2),-dh,dw,dh);
    ctx.restore();return;
  }
  if(mode==='pat')dh-=Math.round(13*Math.abs(Math.sin(age*7)));
  if(mode==='eat')dh-=Math.round(11*Math.abs(Math.sin(age*10)));
  if(mode==='sniff')dh+=Math.round(8*Math.sin(t*8));
  if(walking)stride();
  else ctx.drawImage(atlas,sx,sy,sw,sh,Math.round(-dw/2),-dh,dw,dh);
  ctx.restore();
}
function loop(ms){
  requestAnimationFrame(loop);
  if(!drag&&ms-previous<1000/32)return;
  const dt=Math.min(.06,(ms-previous)/1000);previous=ms;
  if($('#petMenu').hidden&&!drag)update(dt);
  draw(ms/1000);
}
pet.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;
  pet.setPointerCapture(e.pointerId);
  dropHeight=0;
  if(e.pointerType!=='mouse')holdMenu(e,true);
  drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,y:e.clientY,offset:e.clientX-x,dragging:false};
});
pet.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.dragging&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>6){
    cancelHold();drag.dragging=true;change('held');sfx(400,620);
  }
  if(drag.dragging){x=bound(e.clientX-drag.offset);drag.y=e.clientY}
});
function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  cancelHold();
  const lifted=drag.dragging;
  if(lifted){dropHeight=base-clamp(drag.y+size*.3,size*.72,base);dropSpeed=0}
  drag=null;
  if(lifted||e.type!=='pointerup')change('front');
  else act(mode==='sleep'?'front':'pat');
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])pet.addEventListener(type,release);
buttons.forEach(b=>b.onclick=()=>act(b.dataset.action));
document.addEventListener('keydown',e=>{
  if(e.target.closest('textarea, input, [contenteditable]')||e.ctrlKey||e.altKey||e.metaKey||drag)return;
  if(e.key>='1'&&e.key<='6'&&e.key.length===1)act(buttons[Number(e.key)-1].dataset.action);
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')go(x+(e.key==='ArrowLeft'?-1:1)*size);
  if((e.key===' '&&!e.target.closest('button'))||(e.key==='Enter'&&e.target===pet)){
    e.preventDefault();if(!e.repeat)act('pat');
  }
});
window.addEventListener('resize',resize);
resize();hearts();
atlas.onload=()=>{
  const avatar=$('#portrait').getContext('2d');
  avatar.drawImage(atlas,...frames.front.slice(0,4),1,6,102,86);
  requestAnimationFrame(loop);
};
atlas.src='assets/koude.png';
