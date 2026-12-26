'use strict';
const apps={
  note:['便签','note',342,.62,.13],
  album:['扣嘚相册','album',414,.14,.075],
  shop:['扣嘚小铺','shop',362,.35,.15],
  help:['怎么玩.txt','file',415,.46,.11],
  walls:['桌面壁纸','album',412,.26,.13]
};
const tasks=$('#tasks'),shortcuts=$('#shortcuts'),windows=new Map();
const stack=[];
function button(label,picture){
  const b=document.createElement('button');
  b.title=label;b.setAttribute('aria-label',label);
  if(picture)b.innerHTML=icon(picture);
  return b;
}
function taskButton(id){
  const [title,tile]=apps[id];
  const task=button(title,tile);task.dataset.app=id;
  task.onclick=()=>{
    const win=windows.get(id);
    if(win&&stack.at(-1)===win)hideWindow(win);
    else openApp(id);
  };
  tasks.append(task);
  return task;
}
for(const id of ['note','album','shop','help']){
  const [title,tile]=apps[id],link=button(title,tile);
  link.dataset.app=id;
  link.innerHTML+='<span>'+title+'</span>';
  link.onclick=e=>{
    link.classList.add('selected');
    if(!e.detail||e.pointerType==='touch'||e.detail===2||matchMedia('(pointer:coarse)').matches)openApp(id);
  };
  link.ondblclick=()=>openApp(id);
  shortcuts.append(link);taskButton(id);
}
function keep(win,x,y){
  win.style.left=clamp(x,6,w-win.offsetWidth-6)+'px';
  win.style.top=clamp(y,6,base-win.offsetHeight-6)+'px';
}
function restack(){
  for(const [id,win] of windows){
    const front=win===stack.at(-1);
    win.style.zIndex=310+stack.indexOf(win);
    win.classList.toggle('active',front);
    const task=tasks.querySelector('[data-app="'+id+'"]');
    task.classList.add('open');task.classList.toggle('active',front);
  }
}
function removeFromStack(win){
  const i=stack.indexOf(win);if(i!==-1)stack.splice(i,1);
}
function hideWindow(win,close=false){
  removeFromStack(win);
  if(close){
    const id=win.dataset.app;
    const task=tasks.querySelector('[data-app="'+id+'"]');
    task.classList.remove('open','active');
    if(id==='walls')task.remove();
    windows.delete(id);win.remove();
  }else win.hidden=true;
  restack();
}
function raise(win){
  removeFromStack(win);stack.push(win);win.hidden=false;restack();
}
function openApp(id){
  closeMenus();
  const existing=windows.get(id);
  if(existing){
    raise(existing);keep(existing,existing.offsetLeft,existing.offsetTop);return;
  }
  const [title,tile,width,rx,ry]=apps[id];
  const win=document.createElement('section');
  win.className='win';win.dataset.app=id;win.setAttribute('aria-label',title);
  win.style.width=width+'px';
  win.innerHTML='<header>'+icon(tile)+'<span>'+title+'</span></header><div class="content"></div>';
  const head=win.firstElementChild;
  const min=button('最小化'),close=button('关闭');
  min.textContent='−';close.textContent='×';head.append(min,close);
  min.onclick=()=>hideWindow(win);close.onclick=()=>hideWindow(win,true);
  win.onpointerdown=()=>raise(win);
  head.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0)return;
    const dx=e.clientX-win.offsetLeft,dy=e.clientY-win.offsetTop;
    head.setPointerCapture(e.pointerId);
    head.onpointermove=p=>{if(p.pointerId===e.pointerId)keep(win,p.clientX-dx,p.clientY-dy)};
    head.onlostpointercapture=()=>head.onpointermove=null;
  };
  const content=win.lastElementChild;
  content.append($('#'+id).content.cloneNode(true));
  game.append(win);windows.set(id,win);
  if(id==='walls')taskButton(id);
  populate(id,win);raise(win);
  keep(win,w<540?(w-win.offsetWidth)/2:w*rx,h*ry);
  win.querySelector('textarea')?.focus();
}
function populate(id,win){
  if(id==='note'){
    const memo=win.querySelector('textarea');
    memo.value=store.read('memo');
    memo.oninput=()=>{if(!store.write('memo',memo.value))win.querySelector('header span').textContent='便签（未保存）'};
  }
  if(id==='album'){
    for(const [key,caption,action] of [
      ['idle','发呆','idle'],['pat','眯眼','pat'],['eat','舔鼻子','eat'],
      ['sniff','探头','sniff'],['flat','趴平','flat'],['sleep','蜷睡','sleep'],
      ['walk','散步','walk'],['ball','打滚','roll'],['front','望着你','front']]){
      const b=button(caption),pic=document.createElement('canvas');
      pic.width=220;pic.height=176;
      const [sx,sy,sw,sh]=frames[key],scale=Math.min(208/sw,166/sh);
      const paint=()=>pic.getContext('2d').drawImage(atlas,sx,sy,sw,sh,(220-sw*scale)/2,170-sh*scale,sw*scale,sh*scale);
      if(atlas.naturalWidth)paint();else atlas.addEventListener('load',paint,{once:true});
      b.append(pic,caption);b.onclick=()=>{if(w<540)hideWindow(win);act(action)};
      win.querySelector('.gallery').append(b);
    }
  }
  if(id==='shop'){
    let chosen;
    for(const [key,title,desc] of [['worm','面包虫','扣嘚最喜欢的脆脆小零食。'],['egg','鸡蛋','剥好壳，分一小口给它。'],['apple','苹果','咔嚓一口，甜甜的。']]){
      const b=button(title,key);b.append(title);
      b.onclick=()=>{
        chosen=key;
        win.querySelectorAll('.choices button').forEach(el=>el.setAttribute('aria-pressed',el===b));
        win.querySelector('#flavor').textContent=desc;
      };
      win.querySelector('.choices').append(b);
    }
    win.querySelector('.choices button').click();
    win.querySelector('#serve').onclick=()=>{hideWindow(win);act('feed',chosen)};
  }
  if(id==='walls'){
    for(const [key,title] of Object.entries(papers)){
      const b=button(title);
      const thumb=document.createElement(lakes[key]?'img':'canvas');
      if(lakes[key]){thumb.src=lakes[key];thumb.alt=''}
      else{thumb.width=144;thumb.height=81;valley(thumb,key==='auto'?period():key)}
      b.setAttribute('aria-pressed',paper===key);
      b.append(thumb,title);win.querySelector('.walls').append(b);
      b.onclick=()=>{
        paper=key;store.write('wall',key);paintWall();
        win.querySelectorAll('.walls button').forEach(el=>el.setAttribute('aria-pressed',el===b));
      };
    }
  }
}
const petMenu=$('#petMenu'),deskMenu=$('#deskMenu'),tray=$('#tray');
let menuX=0,hold;
function closeMenus(){
  petMenu.hidden=deskMenu.hidden=true;tray.classList.remove('active');
}
function popup(el,px,py){
  closeMenus();menuX=px;el.hidden=false;
  if(el===petMenu)tray.classList.add('active');
  if(el===petMenu){
    const right=x+size*.57, left=x-size*.57-el.offsetWidth;
    if(right+el.offsetWidth<w-6)px=right;
    else if(left>=6)px=left;
    else py=Math.min(py,base-size*.88-el.offsetHeight);
  }
  keep(el,px,py);
  el.scrollTop=0;
}
function cancelHold(){clearTimeout(hold)}
function holdMenu(e,onPet){
  cancelHold();
  hold=setTimeout(()=>{
    if(onPet)drag=null;
    popup(onPet?petMenu:deskMenu,e.clientX,e.clientY);
  },480);
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#shortcuts'))shortcuts.querySelector('.selected')?.classList.remove('selected');
  else shortcuts.querySelectorAll('.selected').forEach(el=>el.classList.remove('selected'));
  if(!e.target.closest('.menu,#tray'))closeMenus();
  if(e.target===game&&e.pointerType!=='mouse')holdMenu(e,false);
},true);
document.addEventListener('pointerup',cancelHold);
document.addEventListener('pointercancel',cancelHold);
game.oncontextmenu=e=>{
  if(e.target.closest('textarea'))return;
  e.preventDefault();cancelHold();
  if(drag?.dragging)return;
  if(e.target===pet||e.target.closest('#tray')){
    drag=null;popup(petMenu,e.clientX,e.clientY);
  }else if(e.target===game)popup(deskMenu,e.clientX,e.clientY);
};
tray.onclick=()=>petMenu.hidden?popup(petMenu,w,base):closeMenus();
for(const menu of [petMenu,deskMenu])menu.onclick=e=>{if(e.target.closest('button'))closeMenus()};
$('#come').onclick=()=>{go(menuX);marker.hidden=false};
$('#drop').onclick=()=>{
  food.innerHTML=icon('apple');
  const side=menuX>=x?1:-1;
  const dest=bound(menuX-side*size*.52);
  go(dest,'feed');dir=side;positionFood();
};
$('#showDesktop').onclick=()=>[...stack].forEach(win=>hideWindow(win));
$('#wallpaper').onclick=()=>openApp('walls');
function setSound(){
  $('#sound').innerHTML=icon(sound?'sound':'mute')+(sound?'关闭音效':'开启音效');
}
$('#sound').onclick=()=>{
  audio??=new AudioContext();audio.resume();sound=!sound;setSound();sfx();
};
setSound();
function setZoom(v){
  document.documentElement.style.setProperty('--zoom',v);
  $('#scale').innerHTML=icon('expand')+'大小 · '+Math.round(v*100)+'%';
  store.write('zoom-v2',v);resize();
}
const sizes=[.75,1,1.25,1.5];
let zoom=sizes.indexOf(Number(store.read('zoom-v2','1')));
if(zoom===-1)zoom=1;
setZoom(sizes[zoom]);
$('#scale').onclick=()=>setZoom(sizes[zoom=(zoom+1)%sizes.length]);
$('#fullscreen').hidden=!document.fullscreenEnabled;
$('#fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>$('#fullscreen').innerHTML=document.fullscreenElement?icon('shrink')+'退出全屏':icon('expand')+'全屏';
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenus();
  if(e.target===pet&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){
    e.preventDefault();popup(petMenu,x,base);
  }
});
window.addEventListener('resize',()=>{
  closeMenus();
  for(const win of stack)keep(win,win.offsetLeft,win.offsetTop);
});
window.addEventListener('blur',cancelHold);
function clock(){
  const now=new Date();
  $('#clock').innerHTML='<b>'+now.toTimeString().slice(0,5)+'</b>'+(now.getMonth()+1)+'月'+now.getDate()+'日 周'+'日一二三四五六'[now.getDay()];
}
clock();setInterval(clock,10000);
