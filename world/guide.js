'use strict';

// 欢迎页里的两只只用于练习点按和拖动，不修改桌宠坐标、亲密度或钱包。
window.createPetWelcome = function(make) {
  const panel=make('div',{className:'guide-welcome'});
  const stage=make('div',{className:'guide-garden'});
  const yard=make('canvas',{className:'px',width:222,height:92});
  yard.setAttribute('aria-hidden','true');
  const g=yard.getContext('2d');
  const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const white='#fffde6',sun='#ffdf82',pine='#467566',mint='#92bf77',lime='#c1da84';
  // 晴空、木栅栏和两层灌木。欢迎页保持白天，两个名字用独立文本呈现。
  fill(0,0,222,92,'#8acde2'); fill(0,24,222,28,'#9bdbe4');fill(0,40,222,16,'#bce9df');
  function cloud(x,y) {
    fill(x,y,33,3,white);fill(x+4,y-3,24,4,white);fill(x+11,y-7,11,6,white);
    fill(x+14,y-9,5,3,white);fill(x+1,y+2,31,2,'#d5f1e8');
  }
  cloud(-8,19);cloud(97,30);cloud(199,24);
  fill(175,7,12,20,white);fill(171,11,20,12,white);
  fill(174,10,14,14,sun);fill(176,8,10,18,sun);fill(172,12,18,10,sun);
  for(let i=0;i<19;i++){
    const x=i*13-6,y=42+Math.round(5*Math.sin(i*.9));
    fill(x,y,15,21,'#72ad8c');fill(x+3,y-3,9,3,'#72ad8c');
    fill(x,y+7,13,14,'#5f967e');
  }
  for(const y of [47,54]){fill(0,y,222,4,'#ad7348');fill(0,y,222,2,'#f5c980');}
  for(let i=0;i<17;i++){
    const x=i*14-4;
    fill(x,43,7,19,'#a86b4a');fill(x+1,42,5,19,'#ffd892');fill(x+2,41,3,3,'#ffe7ae');
    fill(x+2,45,2,12,'#f3ba75');fill(x+3,48,1,1,'#985b43');
  }
  fill(0,58,222,34,mint);fill(0,59,222,16,lime);
  for(const [x,y] of [[-12,51],[2,52],[12,57],[25,58],[183,57],[195,51],[210,49]]) {
    fill(x,y,21,12,pine);fill(x+4,y-4,13,6,pine);fill(x+1,y,19,8,mint);
    fill(x+5,y-3,11,5,lime);fill(x+4,y+3,3,2,lime);
  }
  for(let i=0;i<22;i++){
    const x=(i*49)%221,y=63+(i%4)*3;
    fill(x,y,3,1,mint);fill(x+3,y-1,1,1,mint);
  }
  for(const [x,y] of [[10,64],[18,68],[31,65],[103,70],[183,68],[196,63],[208,67]]) {
    fill(x,y,1,5,pine);fill(x-2,y+2,2,1,pine);
    const c=x%2?'#fc8366':white;
    fill(x-2,y-1,5,2,c);fill(x-1,y-2,3,4,c);fill(x,y-1,1,2,'#e89c3a');
  }
  fill(0,75,222,17,'#dfa366');fill(0,75,222,2,'#82523b');fill(0,77,222,1,'#ffe0a2');
  fill(0,86,222,1,'#b8794b');
  for(let i=0;i<6;i++){fill(16+i*42,77,1,9,'#bd7c4c');fill(i*42,87,1,5,'#bd7c4c');}
  stage.append(yard);

  const sprites=window.JIMI_SPRITES, idle=sprites.anims.idle;
  const catImage=new Image();catImage.src=idle.src;
  function character(cat) {
    const name=cat?'基米':'扣嘚';
    const canvas=make('canvas',{width:cat?sprites.w:340,height:cat?sprites.h:285});
    const graphics=canvas.getContext('2d');
    const heart=tile('heart'), tag=make('span',{className:'guide-name'},name);
    const b=make('button',{type:'button',className:'guide-pet '+(cat?'jimi':'koude')},canvas,heart,tag);
    b.setAttribute('aria-label','和'+name+'打招呼');
    stage.append(b);
    let grab,until=0,previous=-1,longPress;
    const greet=()=>{
      until=performance.now()+1400;
      b.classList.add('greet');
      clearTimeout(b.endGreet);
      b.endGreet=setTimeout(()=>b.classList.remove('greet'),1400);
    };
    const menu=()=>{
      if (cat) desk.petMenu(); else buddyMenu();
    };
    b.onpointerdown=e=>{
      if(e.button!==0||grab) return;
      b.setPointerCapture(e.pointerId);
      const rect=b.getBoundingClientRect();
      grab={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left+rect.width/2,feet:rect.bottom};
      if(e.pointerType==='touch')longPress=setTimeout(()=>{grab=null;menu();},500);
    };
    b.onpointermove=e=>{
      if(e.pointerId!==grab?.id) return;
      const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
      if(!grab.moved && Math.hypot(dx,dy)<4)return;
      clearTimeout(longPress);grab.moved=true;
      const bounds=stage.getBoundingClientRect(),half=b.offsetWidth/2;
      b.style.left=clamp(grab.left+dx-bounds.left,half,bounds.width-half)/bounds.width*100+'%';
      b.style.bottom=clamp(bounds.bottom-grab.feet-dy,tag.offsetHeight+6,bounds.height-b.offsetHeight)/bounds.height*100+'%';
    };
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
      if(e.pointerId!==grab?.id)return;
      if(!grab.moved && e.type==='pointerup')greet();
      grab=null;clearTimeout(longPress);
    };
    b.onclick=e=>{if(!e.detail)greet();};
    b.oncontextmenu=e=>{e.preventDefault();clearTimeout(longPress);grab=null;menu();};
    return time=>{
      const t=reduced.matches?0:time;
      const img=cat?catImage:atlas;
      if(!img.naturalWidth)return;
      const index=cat?Math.floor(t/idle.ms)%idle.n:Math.floor(t/100);
      if(previous===index && !(time<until))return;
      previous=time<until?-1:index;
      graphics.clearRect(0,0,canvas.width,canvas.height);
      if(cat) {
        const {w,h,cols}=sprites;
        graphics.drawImage(img,index%cols*w,Math.floor(index/cols)*h,w,h,0,0,w,h);
      } else {
        koudeFaces.draw(graphics,time<until?'happy':t%6400<550?'wink':'normal',t/1000);
      }
    };
  }
  const cat=character(true),buddy=character(false);
  function draw(t){
    if (!stage.isConnected) return;
    cat(t);buddy(t);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  const touch=matchMedia('(pointer: coarse)').matches;
  const hints=make('div',{className:'guide-hints'});
  for(const [img,text] of [[tile('heart'),touch?'轻点互动':'点击互动'],[tile('steps'),'拖动悬浮'],[deskPicture('house'),touch?'长按菜单':'右键菜单']]){
    hints.append(make('span',{},img,text));
  }
  panel.append(stage,hints);
  return panel;
};
