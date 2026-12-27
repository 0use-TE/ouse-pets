'use strict';

// 宠物店共用一间像素店面。静态陈设只画一次，营业时再画店员、纸箱、爪印和收银台。
window.petShopArt = (() => {
  const ink='#432b2c', edge='#713e35', wood='#b86b42', oak='#de9559', light='#ffcf7d',
    cream='#fff1c2', white='#fff9e1', mint='#69b292', teal='#357567', pine='#224c49',
    rose='#de6250', red='#a6413b', gold='#ffbd49', blue='#6d9bb7', shadow='#935037';
  const W=150,H=94;
  const sheet=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h,className:'px'});
  function brushes(g) {
    const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function box(x,y,w,h,c,b=ink) {r(x,y,w,h,b);r(x+1,y+1,w-2,h-2,c);}
    function paw(x,y,c) {
      r(x+1,y+1,2,2,c);r(x+4,y,2,2,c);r(x+7,y+1,2,2,c);
      r(x+3,y+3,4,1,c);r(x+2,y+4,6,2,c);r(x+3,y+6,4,1,c);
    }
    function parcel(x,y) {
      box(x,y,17,14,oak);r(x+1,y+1,15,3,light);r(x+1,y+4,15,1,shadow);
      r(x+7,y+1,3,7,cream);r(x+7,y+5,3,3,'#ffd79e');
      r(x+13,y+5,3,8,wood);r(x+2,y+8,5,4,white);r(x+3,y+9,3,1,edge);
      r(x+3,y+10,2,1,edge);r(x+1,y+12,15,1,wood);
    }
    function star(x,y,c) {r(x,y-2,1,5,c);r(x-2,y,5,1,c);r(x,y,1,1,white);}
    return {r,box,paw,parcel,star};
  }
  function bag(paid) {
    const image=sheet(18,17), {r,box,paw}=brushes(image.getContext('2d'));
    if (paid) {
      box(5,0,8,5,gold);box(6,3,6,3,red);box(4,5,10,11,gold);
      box(2,7,14,8,oak);r(3,8,12,5,gold);r(5,6,8,9,gold);
      r(4,8,1,3,cream);r(7,3,4,1,rose);r(8,7,2,6,edge);r(7,8,4,1,edge);r(7,11,4,1,edge);
    } else {
      box(5,0,8,5,oak);r(7,2,4,2,cream);box(2,3,14,13,rose);
      box(0,7,18,7,red);r(3,6,12,9,rose);r(3,6,12,2,red);
      r(3,4,12,1,'#ffbf7d');paw(4,7,cream);
    }
    return image;
  }
  function backdrop(night) {
    const canvas=sheet(),g=canvas.getContext('2d'),{r,box,paw,star}=brushes(g);
    r(0,0,W,H,'#f8d394');
    for(let i=0;i<W;i+=7)r(i,0,2,64,'#efc88c');
    // 窗外有两层树篱，傍晚换成月亮和星星。
    box(5,5,67,51,wood,edge);box(7,7,63,46,night?'#435388':'#8ed9e5',edge);
    if (night) {
      r(49,12,8,8,'#ffeab3');r(47,14,12,4,'#ffeab3');r(52,11,7,6,'#435388');
      for(const [x,y] of [[16,20],[39,16],[61,23],[27,26]])star(x,y,white);
    } else {
      for(const [x,y] of [[15,19],[46,23],[28,14]]) {
        r(x,y,13,2,white);r(x+4,y-2,6,3,white);r(x+1,y+2,10,1,'#c3e8db');
      }
    }
    for(let i=0;i<10;i++){
      const x=8+i*6,y=30+Math.round(Math.cos(i*1.6)*3);
      r(x,y,7,50-y,night?'#55698b':'#8cba74');r(x+1,y-1,4,1,night?'#748aa0':'#bedc86');
      r(x,39+i%3,7,10,night?'#344e69':'#549574');
    }
    for(const x of [25,51]){r(x,8,3,44,wood);r(x,8,1,44,light);}
    r(8,29,61,2,wood);r(8,29,61,1,light);box(3,51,71,5,oak,edge);r(4,52,69,1,light);
    for(let i=0;i<8;i++){
      const x=6+i*8,c=i%2?cream:rose;
      r(x,5,8,7,shadow);r(x+1,12,6,1,shadow);r(x,5,8,5,c);r(x+1,10,6,2,c);
      r(x,9,8,1,i%2?'#f9d59c':'#f68164');
    }
    // 木架、饼干罐、鱼粮、猫草。
    box(94,5,53,57,wood,edge);box(97,7,47,53,'#8c5140',edge);
    for (const y of [23,40,57]) {
      r(98,y-14,45,13,'#a56147');box(92,y,57,4,oak,edge);r(93,y+1,55,1,light);
      for(let i=0;i<4;i++){
        const x=99+i*11,col=[mint,rose,gold,blue][(y+i)%4];
        const bottom=y-1;
        if((i+y)%2){
          box(x,bottom-10,10,11,col,ink);box(x+1,bottom-12,8,3,light,edge);
          r(x+1,bottom-6,8,4,cream);r(x+2,bottom-5,5,1,red);r(x+2,bottom-8,1,2,white);
        }else{
          box(x,bottom-8,10,9,col,edge);r(x+1,bottom-7,8,1,cream);
          r(x+2,bottom-4,5,2,white);r(x+7,bottom-5,1,4,white);
        }
      }
    }
    box(73,22,17,16,cream,wood);r(75,24,13,12,teal);paw(76,26,cream);
    for(const x of [16,82]) {
      r(x,0,1,x===16?12:9,edge);
      const y=x===16?12:9;
      r(x-2,y,5,2,ink);box(x-4,y+2,9,4,teal);
      box(x-6,y+5,13,3,mint);r(x-4,y+7,9,2,gold);r(x-2,y+7,5,3,white);
    }
    // 前景用木地板连接柜台和包裹。
    r(0,60,W,5,shadow);r(0,65,W,H-65,'#e4a463');
    for(let y=65;y<H;y+=8){
      r(0,y,W,1,'#b87349');r(0,y+1,W,1,'#fac681');
      for(let x=y%16>5?0:17;x<W;x+=36){r(x,y,1,8,'#bd764b');r(x+5,y+4,9,1,'#d78d55');}
    }
    box(5,76,63,14,teal,edge);r(6,77,61,12,mint);box(8,78,57,10,teal,cream);
    for(let x=7;x<68;x+=4){r(x,75,2,1,cream);r(x,90,2,1,cream);}
    paw(31,80,cream);
    for(const x of [15,54]) {r(x-2,82,5,2,light);r(x,81,1,4,light);}
    // 小盆栽。
    for (const [x,y] of [[77,48],[82,42],[86,46]]) {
      r(x,y,2,12,teal);r(x-2,y-2,5,6,pine);r(x-1,y-3,3,6,mint);r(x,y-3,1,3,'#add083');
    }
    box(76,54,13,11,rose,edge);box(74,52,17,4,light,edge);r(78,57,2,6,light);
    return canvas;
  }
  function scene(art) {
    const canvas=sheet(),g=canvas.getContext('2d'),{r,box,paw,parcel,star}=brushes(g);
    const faces={};
    for(const face of ['happy','wink','big','sleep','normal'])faces[face]=art.facePic(face);
    // 150×94 只定义陈设的像素网格，店员直接绘入按屏幕密度放大的画布。
    let back,night,staff,raf=0,frame=-1,scale=0;
    function fit() {
      const next=Math.max(2,Math.min(8,Math.ceil(canvas.clientWidth*devicePixelRatio/W)));
      if (scale===next) return;
      scale=next;
      canvas.width=W*scale; canvas.height=H*scale;
      g.setTransform(scale,0,0,scale,0,0);
      g.imageSmoothingQuality='high';
      frame=-1;
    }
    function counter(t,cat) {
      if(cat){
        const y=23+(t>8&&t<10?3:Math.round(Math.sin(t*3)));
        const face=t>8&&t<10?'sleep':t<1.4?'big':t>3.3&&t<3.8?'wink':t>5?'normal':'happy';
        box(31,45,27,19,cream);r(33,51,23,9,teal);
        g.drawImage(faces[face],23,y,42,37);
        box(38,55,6,5,rose);box(45,55,6,5,rose);r(44,56,2,3,red);
      }
      box(1,59,70,19,wood);r(3,62,66,13,oak);
      for(let i=5;i<68;i+=9) {r(i,62,1,13,wood);r(i+1,64,1,9,light);}
      box(0,58,73,5,oak);r(1,59,71,1,cream);
      box(27,63,19,13,cream,edge);paw(31,66,red);
      // 收银机和台铃。
      box(5,45,15,9,teal);box(7,46,11,6,pine);r(11,48,5,2,'#98e6a0');
      box(3,52,20,7,mint);r(5,54,15,1,cream);r(11,56,4,1,pine);
      box(59,55,11,4,wood);r(60,53,9,3,ink);r(61,52,7,4,gold);
      r(63,50,3,2,ink);r(62,53,2,2,white);
      if(cat) {
        for(const x of [30,51]) {
          const y=x===51&&t<1.4 ? 55-Math.round(Math.sin(t*7)*2):58;
          box(x,y,8,5,cream);r(x+2,y+1,4,1,white);r(x+3,y+3,1,1,wood);
        }
        if(t<1.45)star(69,47-Math.floor(t*3),gold);
      }
    }
    function stock(t,worker) {
      parcel(130,55);parcel(119,61);
      if(!worker||!atlas.naturalWidth) {parcel(97,68);parcel(109,76);return;}
      // 把纸箱推到货架旁，转身走回，再停下来嗅一嗅。
      const push=t<3.2, walk=t>=4.2&&t<7.4;
      const distance=push?34*t/3.2:t<4.2?34:walk?34*(7.4-t)/3.2:0;
      const mid=74+Math.round(distance), y=84;
      if(t<7.6)parcel(push?mid+15:123,71);
      else if(t>10.7)parcel(89,71);
      r(mid-14,y-1,28,3,'#b5764c');
      if(push||walk){
        g.save();g.translate(mid,y);g.scale((walk?-1:1)*34/455,34/455);
        drawKoudeStride(g,((push?distance:34-distance)/13)*2*Math.PI,push?.23:.82,.4,10);
        g.restore();
      }else{
        const pose=t<4.2?'front':t<8.7?'sniff':t<10.4?'sleep':'idle';
        const [sx,sy,sw,sh]=frames[pose],dw=pose==='front'?26:32,dh=Math.round(dw*sh/sw);
        g.drawImage(atlas,sx,sy,sw,sh,mid-dw/2,y-dh,dw,dh);
      }
      if (t>3.2&&t<4.1)star(131,67-Math.floor((t-3.2)*5),cream);
    }
    function paint(now) {
      raf=0;
      if(!canvas.isConnected || canvas.closest('[hidden]')) return;
      fit();
      const tick=reduced.matches?14:Math.floor(now/100);
      if(frame!==tick) {
        frame=tick;
        const dark=life.night();
        if(!back||dark!==night) {night=dark;back=backdrop(dark);}
        const t=tick%120/10;
        g.imageSmoothingEnabled=false;
        g.drawImage(back,0,0);
        g.imageSmoothingEnabled=true;
        counter(t,staff!=='koude');stock(t,staff!=='jimi');
      }
      if(!reduced.matches) raf=requestAnimationFrame(paint);
    }
    function show(team) {
      if(team!==staff) {staff=team;frame=-1;}
      if(!raf) {frame=-1;paint(performance.now());}
    }
    // 减少动态效果时没有下一帧，要等两张图集和表情贴片就绪再补画一次。
    Promise.all([...Object.values(faces).map(c=>c.ready),atlas.decode().catch(()=>{})]).then(()=>{
      frame=-1;
      if (staff && !raf) paint(performance.now());
    });
    canvas.setAttribute('aria-hidden','true');
    return {canvas,show};
  }
  return {scene,bag};
})();
