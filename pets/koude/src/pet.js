'use strict';
const host = window.koudeHost;
const $ = s => document.querySelector(s);
const game=$('#game'), pet=$('#pet'), actor=$('#animal'), shadow=$('#shadow');
const ctx=pet.getContext('2d'), atlas=new Image(), food=$('#food'), marker=$('#target');
const buttons=[...document.querySelectorAll('[data-action]')];
const frames=window.koudeFrames;
const labels={idle:'发呆中',front:'看着你',walk:'散步中',pat:'好开心',sniff:'闻一闻',flat:'趴平中',sleep:'睡着了',feed:'找吃的',eat:'好好吃',held:'抱抱中',roll:'打个滚'};
let w,h,base,size,x,goal,dir=1,mode='idle',age=0,phase=0,drag=null,full=false;
let stroll=null, napDuration=0, sniffAt=Infinity;
let likes=3, sound=false, audio, previous=0;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const bound=n=>clamp(n,size*.54,w-size*.54);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// perch 是用户放下时离任务栏的高度，缩小窗口时只限制显示位置。
let perch=0,dropHeight=0,dropSpeed=0;
let rise=0,goalRise=0;
const gravity=2100;
const feetY=()=>Math.max(Math.min(base,size*.9),base-perch-rise);
const heldY=()=>clamp(drag.y+drag.grip,Math.min(base,size*.9),base);
function restoreSpot(spot){
  if(Number.isFinite(spot?.x))x=goal=bound(w*spot.x);
  if(Number.isFinite(spot?.up))perch=Math.max(0,spot.up);
}
function descend(){
  if(!perch&&!rise)return;
  const feet=feetY();
  dropHeight=reduced.matches?0:dropHeight+base-feet;
  // 先轻轻蹬起，再落到地面。靠近屏幕顶边时缩短起跳，避免被裁掉。
  dropSpeed=-Math.sqrt(2*gravity*clamp(feet-size*.9,0,size*.18));
  perch=rise=goalRise=0;
}
function settle(){
  const feet=heldY(), near=size*34/213;
  let target=feet, distance=Infinity;
  if(base-feet<near)target=base;
  else for(const r of host?.ledges?.() || [...document.querySelectorAll('.win:not([hidden])')].map(win=>{
    const {left,right,top:y}=win.getBoundingClientRect();
    return {left,right,y};
  })){
    const dy=r.y-feet;
    if(x<=r.left||x>=r.right||r.y<size*.9||r.y>=base||dy<=-2*near||dy>=3*near)continue;
    if(Math.abs(dy)<distance){target=r.y;distance=Math.abs(dy)}
  }
  perch=base-target;
  rise=goalRise=0;
  dropHeight=reduced.matches?0:Math.max(0,target-feet);
  dropSpeed=0;
  goal=x;
}
function resize(){
  idleFrame=-1;
  const ratio=x==null ? (host?.startX() ?? .36) : x/w, dest=goal==null?ratio:goal/w;
  w=game.clientWidth;h=game.clientHeight;
  // Jimi's standing sprite is 213px wide at native scale. Match its
  // pixel snapping, then halve the visible width without stretching the face.
  const dpr=window.devicePixelRatio||1;
  const density=dpr*.6*(w<600 ? .85 : 1);
  const step=Math.round(density);
  const scale=Math.abs(step/density-1)<=.2 ? step/dpr : density/dpr;
  game.style.setProperty('--size',Math.round(213*scale/2)+'px');
  size=actor.getBoundingClientRect().width/1.2;
  base=h-($('#bar')?.offsetHeight ?? 0);
  const high=host?.roamLimit?.(base,size) ?? Math.max(0,Math.min(base-size,base*.28));
  rise=Math.min(rise,high);goalRise=Math.min(goalRise,high);
  x=host?.traveling?.()?clamp(ratio*w,-size*.65,w+size*.65):bound(ratio*w);
  goal=bound(dest*w);

  marker.style.left=goal+'px';
  positionFood();
}
function positionFood(){
  food.style.left=clamp(goal+dir*size*.53,size*.12,w-size*.12)+'px';
}
function hearts(){
  if(host)return host.save(likes);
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
const koudeFaces=createKoudeFaces(atlas,frames);
function showKoudeFace(key){
  if(!Object.hasOwn(koudeFaces.names,key)||drag||mode==='feed'||mode==='eat')return;
  change('emote',key);
  if(!host)$('#status').textContent=koudeFaces.names[key];
}
function updateMenu(next){
  $('#status').textContent=labels[next];
  const selected=next==='eat'?'feed':next;
  for(const b of buttons)b.classList.toggle('active',b.dataset.action===selected);
  $('[data-action=sleep] span').textContent=next==='sleep'?'叫醒':'睡觉';
}
// 用同一条折线画出由小到大的三个 Z，透明桌面上不依赖字体和文字阴影。
const dreams='<svg class="zzz" aria-hidden="true" viewBox="0 0 38 25" fill="none" stroke-linecap="round" stroke-linejoin="round">'+
  ['M2 17h5l-5 6h5','M13 10h7l-7 8h7','M26 2h10L26 13h10'].map((d,i)=>
    `<path d="${d}" stroke="#17121a" stroke-width="${3.7+i*.45}"/><path d="${d}" stroke="#fff" stroke-width="${1.2+i*.45}"/>`).join('')+'</svg>';
function change(next,face){
  if(full&&next!=='roll'&&next!=='emote'){likes=0;full=false;hearts()}
  if(next==='idle')nextIdle();
  if(next==='pat' && !face)face=likes>=4?'heart':'happy';
  if(next==='eat')face='chew';
  if(face)actor.dataset.face=face;
  else delete actor.dataset.face;
  mode=next;age=0;idleFrame=-1;
  stroll=null;napDuration=0;
  // 散步时通常目视前方，偶尔在一段路上安排一次短暂的嗅闻。
  if(next==='walk')sniffAt=Math.random()<.2?1.2+Math.random()*1.3:Infinity;
  delete actor.dataset.idle;
  delete actor.dataset.gait;
  actor.dataset.mode=mode;
  host?.event(next);
  if(!host&&next!=='emote')updateMenu(next);

  marker.hidden=true;food.hidden=!['feed','eat'].includes(next);
  $('#reaction').innerHTML=next==='sleep'?dreams:
    ['pat','eat','roll'].includes(next)?'<i>'+icon('heart')+'</i>':'';
  if(next==='eat'||next==='pat'&&!host?.social?.()){reward();sfx()}
  if(next==='roll')sfx(360,1120);
}
function go(to,kind='walk',height=rise){
  // 目标在地面时可以直接跳下。高处之间仍然斜着走，手动悬浮也不自行解除。
  if(!perch && height===0 && rise>size*.3)descend();
  goalRise=perch ? 0 : height;
  goal=bound(to);dir=goal>=x?1:-1;
  marker.style.left=goal+'px';positionFood();change(kind);
}
// 只有自己睡着才会定时醒来，手动睡觉、挨着睡和专注由原来的指令控制。
function nap(){
  change('sleep');
  napDuration=host?.napFor?.() ?? 45+Math.random()*20;
}
// 醒着时慢慢走一小段，停下后就地入睡。
function walkHeight(to){
  return host?.roamHeight(rise,Math.abs(bound(to)-x),base,size) ?? 0;
}
function strollTo(to,height=walkHeight(to)){
  go(to,'walk',height);
  const speed=size*(reduced.matches?.58:.7+Math.random()*.12);
  stroll={speed:Math.max(speed,Math.hypot(goal-x,goalRise-rise)/6)};
}
function wander(){
  const limits=host ? host.walkBounds(bound(0),bound(w)) : [bound(0),bound(w)];
  if(!limits)return false;
  const [left,right]=limits, before=x-left, ahead=right-x;
  const room=Math.max(before,ahead);
  if(room<size*.4)return false;
  const gentle=reduced.matches;
  const min=Math.min(room,size*(gentle?1.5:2));
  const side=before<min ? 1 : ahead<min ? -1 : Math.random()<.6 ? dir : -dir;
  const max=Math.min(side<0?before:ahead,size*(gentle?2.5:host?.night?.()?4.6:3.6));
  const distance=min+Math.random()*(max-min);
  strollTo(x+side*distance);
  return true;
}
function act(a,snack='apple'){
  if(drag)return;
  if(a==='roll')full=false;
  if(a==='jump'){
    goal=x;
    descend();
    change('front');
    if(!host)store.write('spot',JSON.stringify({x:x/w,up:0}));
  }else if(a==='feed'){
    food.innerHTML=icon(snack);
    const side=x>w/2?-1:1;
    go(x+side*Math.min(w*.19,size*1.25),'feed');
  }else if(a==='walk'){
    const to=x>w/2?w*.18:w*.82;
    go(to,'walk',walkHeight(to));
  }else if(a===mode&&['sleep','flat'].includes(a))change('front');
  else change(a);
}
function update(dt){
  if(dropHeight>0){
    // 跳向近处的目标，够不到的距离留到落地后再走。腾空时不迈步、不触发到达。
    const time=(Math.sqrt(dropSpeed**2+2*gravity*dropHeight)-dropSpeed)/gravity;
    const step=reduced.matches?0:Math.min(dt,time);
    if(step && (mode==='walk'||mode==='feed')){
      x+=clamp((goal-x)/time,-size*4,size*4)*step;
    }
    if(!reduced.matches && time>dt){
      dropHeight-=(dropSpeed+gravity*dt/2)*dt;
      dropSpeed+=gravity*dt;
      return;
    }
    dropHeight=dropSpeed=0;
    dt-=step;
  }
  if(!game.hasAttribute('data-riding'))age+=dt;
  const held=host?.update(dt);
  if(napDuration && age>=napDuration && !held)return change('idle');
  if(mode==='idle'&&age>=idle.duration){
    if(!held && !perch && (host?.idea?.() || wander()))return;
    return nap();
  }
  if(held||dropHeight)return;
  if(mode==='walk'||mode==='feed'){
    const dx=goal-x, dy=goalRise-rise, remaining=Math.hypot(dx,dy);
    let speed=(host?.speed() ?? 1)*Math.max(96,size)*(mode==='walk' ? 1.14 : 1.34);
    if(stroll){
      speed=stroll.speed*Math.min(1,.38+age*3,.38+remaining/size*2.5);
    }
    const travel=Math.min(remaining,dt*speed);
    phase=(phase+travel/(size*strideSize())*2*Math.PI)%(2*Math.PI);
    if(remaining-travel<.1){
      x=goal;rise=goalRise;
      if(host?.arrived?.())return;
      if(stroll)return nap();
      change(mode==='feed'?'eat':'front');
    }else{
      x+=dx*travel/remaining;
      rise+=dy*travel/remaining;
    }
  }else if(mode==='pat'||mode==='eat'){
    if(age>1.7)change(full?'roll':'front');
  }else if(mode==='roll'&&age>1.05)change('front');
  else if(mode==='emote' && age>=3)change('idle');
  else if((mode==='sniff'&&age>2.6) || (mode==='front'&&age>1.3))change('idle');
}

// 一袋动作播完再洗牌，跨轮也不连播同一段。中途被抱起、喂食后继续下一段。
const idle=createKoudeIdle(atlas,frames);
let idleBag=[], idleKey, idleFrame=-1;
nextIdle();
function nextIdle(){
  if(!idleBag.length){
    idleBag=idle.keys.slice();
    for(let i=idleBag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [idleBag[i],idleBag[j]]=[idleBag[j],idleBag[i]];
    }
  }
  if(idleBag[0]===idleKey && idleBag.length>1)idleBag.push(idleBag.shift());
  idleKey=idleBag.shift();
  idleFrame=-1;
}

// Coordinates are local to the side-view tile. Draw four moving legs behind
// the belly. During stance each foot travels backwards at the ground speed.
const stepLength=.4;
const strideSize=()=>host?.traveling?.() ? .57 : stepLength;
const torso = new Path2D('M0 0 H405 L378 103 L306 169 L301 223 H280 V217 H260 V222 H229 V228 H210 V233 H156 V230 H116 V233 H94 V229 H63 V233 H0 Z');
const muzzle = new Path2D('M226 120 L375 71 H430 V271 H330 V224 L302 219 L266 198 Z');
function lookAhead(){
  if(host?.onWheel?.()||host?.traveling?.())return 1;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  if(mode==='feed')return ease(Math.abs(goal-x)/size*1.8);
  if(reduced.matches||host?.speed()>1||age<sniffAt)return 1;
  const t=age-sniffAt;
  return 1-ease(t/.38)*ease((.95-t)/.38);
}
function stride(){
  const up=lookAhead();
  actor.dataset.gait=up>.8?'forward':up<.2?'sniff':'turn';
  drawKoudeStride(ctx,phase,up,strideSize(),reduced.matches?4:stroll?6:10);
}
// 门店和桌面共用同一套步态，预览不改变桌宠的朝向和步幅。
function drawKoudeStride(ctx,phase,up,step,liftSize){
  ctx.save();
  ctx.scale(455/430,455/430);
  ctx.translate(-215,-271);
  const strideLength=430*433/455*step;
  const lift=Math.round(liftSize*Math.sin(phase)**2);
  function leg(hip,offset,far){
    const fraction=(phase/(2*Math.PI)+offset)%1;
    const swing=Math.max(0,2*fraction-1);
    const reach=fraction<=.5?.25-fraction:-.25+.5*swing*swing*(3-2*swing);
    const foot=Math.round(hip+reach*strideLength);
    const sole=270-(far?5:0)-Math.round(28*Math.sin(Math.PI*swing));
    const knee=Math.round((hip+foot)*.5)+(hip<160?-8:6);
    const ankle=sole-15;
    const shade=far?'#b57666':'#efa992';
    ctx.lineJoin=ctx.lineCap='round';
    for(const [color,width] of [['#211420',37],[shade,23]]){
      ctx.beginPath();
      ctx.moveTo(hip,202-lift);ctx.quadraticCurveTo(knee,225-lift,foot,ankle-4);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      const inset=color===shade?6:0;
      ctx.beginPath();ctx.ellipse(foot+5,ankle,(far?20:23)-inset,15-inset,0,0,2*Math.PI);
      ctx.fillStyle=color;ctx.fill();
    }
    ctx.strokeStyle=far?'#875648':'#bd7766';ctx.lineWidth=3;
    for(const toe of [6,15]){
      ctx.beginPath();ctx.moveTo(foot+toe-3,ankle);
      ctx.quadraticCurveTo(foot+toe,ankle+2,foot+toe,ankle+7);ctx.stroke();
    }
  }
  leg(120,.5,true);leg(212,0,true);leg(84,0,false);leg(251,.5,false);
  ctx.translate(0,-lift);
  // 以耳后为支点转头，胸口沿下巴的同一旋转轨迹补齐。
  const angle=.72*up;
  const chinX=290+47*Math.cos(angle)+77*Math.sin(angle);
  const chinY=158+77*Math.cos(angle)-47*Math.sin(angle);
  ctx.beginPath();ctx.moveTo(268,170);ctx.lineTo(278,216);
  ctx.quadraticCurveTo(309,225,chinX,chinY);
  ctx.lineTo(324,140);ctx.closePath();
  ctx.fillStyle='#f1cdbb';ctx.fill();
  ctx.save();ctx.clip(torso);
  ctx.drawImage(atlas,53,752,430,271,0,0,430,271);
  ctx.strokeStyle='#211420';ctx.lineWidth=13;ctx.stroke(new Path2D('M60 232 H95 V229 H116 V233 H156 V230 H210 V233 H229 V228 H260 V222 H280 V218 H304'));
  ctx.restore();
  ctx.beginPath();ctx.moveTo(278,216);ctx.quadraticCurveTo(309,225,chinX,chinY);
  ctx.lineWidth=9;ctx.strokeStyle='#211420';ctx.stroke();
  ctx.translate(290,158);ctx.rotate(-angle);ctx.translate(-290,-158);
  ctx.clip(muzzle);
  ctx.drawImage(atlas,53,752,430,271,0,0,430,271);
  ctx.restore();
}
function draw(t){
  const carrying=drag?.dragging;
  const floor=feetY(), top=carrying?heldY():Math.max(Math.min(base,size*.9),floor-dropHeight);
  if(mode==='sleep'){
    const side=top<size*1.55 ? (x<w/2?'right':'left') : '';
    if(actor.dataset.dream!==side)actor.dataset.dream=side;
  }
  actor.style.left=shadow.style.left=x+'px';actor.style.top=top+'px';
  shadow.style.top=marker.style.top=floor+'px';
  food.style.top=(mode==='feed'?Math.max(Math.min(base,size*.9),base-perch-goalRise):floor)+'px';
  const walking=mode==='walk'||mode==='feed';
  const jumping=dropHeight>0 && !carrying && (walking||mode==='front'||mode==='idle');
  if(mode==='eat')food.style.transform='translate(-50%,-100%) scale('+Math.max(0,1-Math.floor(age*3)/4)+')';
  if(mode==='feed')food.style.transform='translate(-50%,-100%)';
  if(actor.dataset.face){
    const frame=reduced.matches?0:Math.floor(age/.09);
    if(frame===idleFrame)return;
    idleFrame=frame;
    const sec=frame*.09;
    const lift=mode==='pat'?Math.abs(Math.sin(sec*7))*12:(1-Math.cos(sec*3.5))*4;
    if(mode==='eat')actor.dataset.face=sec<.85?'chew':sec<1.35?'lick':'happy';
    const key=actor.dataset.face;
    ctx.clearRect(0,0,520,420);
    ctx.save();
    ctx.translate(260,418);
    ctx.scale(1.22,1.22+lift/285);
    ctx.translate(-170,-285);
    koudeFaces.draw(ctx,key,sec);
    ctx.restore();
    actor.dataset.pose='front';
    shadow.style.opacity='1';
    shadow.style.width=size*.78+'px';
    return;
  }
  if(!jumping && (mode==='idle'||mode==='front'||mode==='sniff')){
    const frame=Math.floor(age/(mode==='idle'?idle.step:.09));
    if(frame===idleFrame)return;
    idleFrame=frame;
    ctx.clearRect(0,0,520,420);ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.translate(260,418);ctx.scale(dir,1);
    const pose=mode==='idle' ? idle.draw(ctx,idleKey,frame)
      : idle.draw(ctx,mode==='front'?'tilt':'sniff',8+frame,mode);
    ctx.restore();
    if(mode==='idle')actor.dataset.idle=idleKey;
    actor.dataset.pose=pose;
    shadow.style.opacity='1';
    shadow.style.width=size*(pose==='sniff'?.62:pose==='front'?.72:.88)+'px';
    return;
  }
  idleFrame=-1;
  const pose=jumping||mode==='roll'||mode==='held'?'ball':walking?'walk':mode;
  if(actor.dataset.pose!==pose)actor.dataset.pose=pose;
  const [sx,sy,sw,sh,dw]=frames[pose];
  const jump=mode==='roll'?Math.sin(age/1.05*Math.PI)*100:0;
  const fade=jumping?Math.min(.75,dropHeight/(size*3)):jump/160;
  shadow.style.opacity=carrying?'.35':String(1-fade);
  shadow.style.width=size*(pose==='ball'?.6:pose==='sniff'?.62:pose==='front'?.72:.88)+'px';
  ctx.clearRect(0,0,520,420);ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.translate(260,418-jump);ctx.scale(dir,1);
  const breath=pose==='sleep' ? Math.round((1-Math.cos(t*1.35))*(reduced.matches?3:5))
    : reduced.matches?0:Math.round(Math.sin(t*3.7)*3);
  let dh=Math.round(dw*sh/sw)+breath;
  if(pose==='ball'){
    ctx.translate(0,-dh/2);ctx.rotate(mode==='roll'?Math.PI*2*age/1.05:Math.sin(t*4)*.09);ctx.translate(0,dh/2);
  }
  if(pose==='walk')stride();
  else ctx.drawImage(atlas,sx,sy,sw,sh,Math.round(-dw/2),-dh,dw,dh);
  ctx.restore();
}
// 按下右键就认准这只宠物，避免松开时它已经走到别处。
// 保留 contextmenu 入口，兼容键盘、触控笔和系统长按。
function bindKoudeMenu(open){
  let rightPress = false;
  function show(e){
    e.preventDefault();
    cancelHold();
    if(drag?.dragging)return;
    drag=null;
    open(e);
  }
  pet.addEventListener('pointerdown',e=>{
    if(e.button!==2)return;
    rightPress=true;
    show(e);
  });
  function reset(){rightPress=false}
  window.addEventListener('pointerup',()=>{if(rightPress)setTimeout(reset,0)},true);
  window.addEventListener('pointercancel',reset,true);
  window.addEventListener('blur',reset);
  window.addEventListener('contextmenu',e=>{
    if(rightPress){
      e.preventDefault();
      e.stopPropagation();
      reset();
    }else if(e.target===pet){
      e.stopPropagation();
      show(e);
    }
  },true);
}
function loop(ms){
  requestAnimationFrame(loop);
  if(!drag&&ms-previous<1000/32)return;
  const dt=Math.min(.06,(ms-previous)/1000);previous=ms;
  if(!drag && !(host ? host.paused() : !$('#petMenu').hidden))update(dt);
  draw(ms/1000);
}
pet.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||host?.blocked()||game.hasAttribute('data-riding'))return;
  if(e.isTrusted)pet.setPointerCapture(e.pointerId);
  host?.interrupt();
  if(e.pointerType!=='mouse')holdMenu(e,true);
  drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,y:e.clientY,offset:e.clientX-x,
    grip:actor.getBoundingClientRect().bottom-e.clientY,dragging:false};
});
pet.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.dragging&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>6){
    cancelHold();drag.dragging=true;
    host?.lift();
    if(mode==='sleep')game.setAttribute('data-carried','');
    else {change('held');sfx(400,620)}
  }
  if(drag.dragging){x=bound(e.clientX-drag.offset);drag.y=e.clientY}
});
function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  cancelHold();
  const lifted=drag.dragging;
  if(lifted){
    if(e.type==='pointerup'){x=bound(e.clientX-drag.offset);drag.y=e.clientY}
    settle();
  }
  drag=null;
  game.removeAttribute('data-carried');
  if(lifted||e.type!=='pointerup'){
    if(mode!=='sleep')change(lifted&&perch?'idle':'front');
    if(lifted){
      if(host)host.dropped();
      else store.write('spot',JSON.stringify({x:x/w,up:perch}));
    }
  }
  else act(mode==='sleep'?'front':'pat');
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])pet.addEventListener(type,release);
buttons.forEach(b=>b.onclick=()=>act(b.dataset.action));
document.addEventListener('keydown',e=>{
  if(host && (e.target!==pet||host.paused()||host.blocked()))return;
  if(e.target.closest('textarea, input, [contenteditable]')||e.ctrlKey||e.altKey||e.metaKey||drag)return;
  if(buttons.length>=6&&e.key>='1'&&e.key<='6'&&e.key.length===1)act(buttons[Number(e.key)-1].dataset.action);
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')go(x+(e.key==='ArrowLeft'?-1:1)*size);
  if((e.key===' '&&!e.target.closest('button'))||(e.key==='Enter'&&e.target===pet)){
    e.preventDefault();if(!e.repeat)act(mode==='sleep'?'front':'pat');
  }
});
window.addEventListener('resize',resize);
if(host)likes=host.likes();
resize();hearts();actor.dataset.mode=mode;
atlas.onload=()=>{
  $('#portrait')?.getContext('2d').drawImage(atlas,...frames.front.slice(0,4),1,6,102,86);
  requestAnimationFrame(loop);
};
atlas.src=document.currentScript.dataset.atlas||'assets/koude.png';
