'use strict';

// 家具以两屏幕像素为一格，和原来的猫窝、纸箱使用相同的比例。
// seat 是从下缘到脚底的格数，front 只绘制应该盖在宠物前面的部分。
const deskFurniture = (() => {
  const specs = {
    wheel:   {w:65,h:72,seat:18,front:true},
    post:    {w:39,h:52,seat:0},
    tree:    {w:72,h:87,seat:83},
    bowl:    {w:60,h:21,seat:0},
    bedroll: {w:56,h:36,seat:11,front:true},
    mat:     {w:112,h:28,seat:12,front:true}
  };
  const ink='#231923', brown='#693e32', walnut='#94543b', oak='#c38452',
    honey='#e5ad6f', sand='#f9d793', cream='#fff0cf', white='#fff9e9',
    deep='#254e50', pine='#387371', jade='#58a398', mint='#95cead', ice='#c8e5be',
    red='#a44540', rose='#d97768', pink='#efa795', blush='#ffc8a1';
  const cache=new Map();
  function render(k,frame=0,front=false) {
    const {w,h}=specs[k], c=document.createElement('canvas');
    c.className='px'; c.width=w; c.height=h;
    const g=c.getContext('2d');
    const rect=(x,y,width,height,color)=>{
      g.fillStyle=color;
      g.fillRect(Math.round(x),Math.round(y),width,height);
    };
    const dot=(x,y,color)=>rect(x,y,1,1,color);
    const line=(ax,ay,bx,by,color,thick=1)=>{
      const len=Math.max(1,Math.abs(bx-ax),Math.abs(by-ay));
      for(let i=0;i<=len;i++)rect(ax+(bx-ax)*i/len,ay+(by-ay)*i/len,thick,thick,color);
    };
    const oval=(cx,cy,rx,ry,color)=>{
      for(let i=-ry;i<=ry;i++){
        const half=Math.round((rx+.15)*Math.sqrt(1-(i/(ry+.25))**2));
        rect(cx-half,cy+i,half*2+1,1,color);
      }
    };
    const rounded=(x,y,width,height,color,r=2)=>{
      for(let j=0;j<height;j++){
        const cut=Math.max(0,r-Math.min(j,height-1-j));
        rect(x+cut,y+j,width-cut*2,1,color);
      }
    };
    function wood(x,y,width,height=8) {
      rounded(x,y,width,height,ink);
      rounded(x+1,y+1,width-2,height-2,walnut,1);
      rect(x+2,y+1,width-4,2,honey);
      rect(x+1,y+3,width-2,height-6,oak);
      rect(x+3,y+1,width-8,1,sand);
      rect(x+5,y+height-3,Math.floor(width*.38),1,honey);
      rect(x+width-13,y+4,6,1,walnut);
      for(const u of [x+3,x+width-5]){dot(u,y+4,brown);dot(u+1,y+4,sand);}
    }
    function padded(x,y,width,height) {
      rounded(x,y,width,height,ink,3);
      rounded(x+1,y+1,width-2,height-2,pine);
      rounded(x+1,y+1,width-3,height-4,jade);
      rounded(x+2,y+1,width-5,3,mint,1);
      rect(x+5,y+1,width-10,1,ice);
      for(let i=x+5;i<x+width-3;i+=5)rect(i,y+height-4,2,1,mint);
    }
    function rope(cx,top,bottom) {
      rect(cx-6,top,13,bottom-top,ink);
      rect(cx-5,top,11,bottom-top,walnut);
      for(let y=top+1;y<bottom-1;y++)for(let col=-5;col<=5;col++){
        const t=(y+Math.floor((col+5)*.37))%4;
        const tone=col>3?[brown,walnut,oak,walnut]:
          col<-3?[walnut,honey,sand,oak]:[oak,sand,cream,honey];
        dot(cx+col,y,tone[t]);
      }
      rect(cx-5,bottom-2,11,1,walnut);
    }
    function yarn(cx,top,length) {
      rect(cx-1,top,2,length,ink);
      line(cx,top+1,cx,top+length,oak);
      const cy=top+length+4;
      oval(cx,cy,5,5,ink);oval(cx,cy,4,4,red);
      oval(cx-1,cy-1,3,3,rose);
      line(cx-3,cy+1,cx+1,cy-3,pink);
      line(cx-2,cy+3,cx+3,cy-2,red);
      rect(cx-2,cy-3,2,1,cream);
    }
    const heart=(x,y,color)=>{
      rect(x+1,y,2,1,color);rect(x+4,y,2,1,color);
      rect(x,y+1,7,2,color);rect(x+1,y+3,5,1,color);
      rect(x+2,y+4,3,1,color);dot(x+3,y+5,color);
    };

    if(k==='post'){
      wood(0,44,39);rope(16,7,45);
      padded(3,0,29,10);
      yarn(29,9,12);
      rect(11,43,11,2,oak);rect(12,43,9,1,sand);
    }
    if(k==='tree'){
      wood(1,79,70);
      rope(19,10,55);rope(49,9,80);
      // 下层木屋与深色拱门。
      rounded(5,48,40,33,ink);
      rounded(6,49,38,31,walnut,1);
      rect(7,51,34,28,oak);
      rect(7,53,34,2,honey);
      rect(8,56,1,21,honey);
      for(const u of [12,24,36])rect(u,55,1,24,'#ae6c45');
      oval(24,69,11,11,brown);rect(13,69,23,10,brown);
      oval(24,69,10,10,ink);rect(14,69,21,10,ink);
      rect(15,76,19,3,'#4c2d2d');rect(19,75,10,1,'#644239');
      rect(16,79,17,1,sand);rect(19,77,8,1,walnut);
      rounded(1,44,46,10,ink);rounded(2,45,44,8,red,1);
      rounded(2,45,44,6,rose,1);rect(4,45,40,2,blush);
      for(let u=6;u<43;u+=5)rect(u,50,2,1,pink);
      padded(37,29,34,10);
      yarn(32,10,12);
      padded(0,0,71,12);
      rect(7,9,56,1,pine);
      heart(32,3,cream);
    }
    if(k==='bowl'){
      wood(0,14,60,7);
      for (const left of [3,32]) {
        const first=left===3, mid=left+12;
        const shades=first?['#345069','#5485a4','#8bbdd1','#c6e4e6']:[red,rose,pink,blush];
        rounded(left+2,4,21,12,ink,3);
        rounded(left+3,5,19,10,shades[0]);
        rounded(left+3,5,18,8,shades[1]);
        rect(left+5,9,3,4,shades[2]);
        oval(mid,6,12,4,ink);oval(mid,6,11,3,shades[2]);oval(mid,5,9,2,brown);
        if(first){
          for(const [dx,y] of [[-5,5],[-2,4],[2,4],[5,5],[-3,6],[1,6]]){
            rect(mid+dx-1,y-1,3,2,walnut);rect(mid+dx-1,y-1,2,1,sand);
          }
          line(mid-5,11,mid-3,13,white);line(mid-5,13,mid-3,11,white);
          oval(mid+1,12,3,1,cream);dot(mid+2,12,shades[0]);
        }else{
          oval(mid+1,4,5,3,red);oval(mid,4,4,2,'#f17957');rect(mid-1,2,2,1,white);
          rect(mid,0,2,3,brown);line(mid+2,2,mid+5,0,pine,1);rect(mid+3,0,3,1,mint);
          oval(mid,12,2,1,cream);dot(mid-3,11,cream);dot(mid+3,11,cream);
          dot(mid-1,10,white);dot(mid+1,10,white);
        }
        rect(left+3,8,18,1,shades[3]);
      }
    }
    if(k==='bedroll'){
      if(!front){
        // 栗子形的布袋，上半圈是软衬，叶片和扣子别在右边。
        oval(28,20,27,15,ink);oval(28,20,26,14,walnut);
        oval(27,18,24,12,oak);oval(27,16,21,10,honey);
        oval(27,19,23,13,cream);oval(27,20,21,12,'#be8153');
        oval(27,21,20,11,brown);oval(27,22,18,10,'#492a2c');
        for(let i=0;i<10;i++){
          const t=(i+.7)*Math.PI/10.4;
          oval(Math.round(27+21*Math.cos(t)),Math.round(20-12*Math.sin(t)),2,2,cream);
        }
        line(37,10,42,3,brown,2);
        oval(45,5,8,4,ink);oval(45,5,7,3,pine);oval(43,4,4,2,jade);
        line(40,7,49,3,mint);
      }
      // 前沿中间略低，扣嘚的鼻尖留在外面。
      for(let x=1;x<=54;x++){
        const side=Math.abs((x-27.5)/27);
        const top=24-Math.round(side**3*7);
        const bottom=35-Math.round(side**4*7);
        for(let y=top;y<=bottom;y++){
          const edge=y===top||y===bottom||x===1||x===54;
          const color=edge?ink:y<=top+2?cream:y===top+3?sand:y>=bottom-2?walnut:
            x%7===2?oak:honey;
          dot(x,y,color);
        }
      }
      rounded(23,26,10,8,brown);rounded(24,27,8,6,rose,1);
      rect(26,28,4,2,blush);rect(27,30,2,2,red);
    }
    if(k==='mat'){
      if(!front){
        // 双人坐垫的后沿和两处凹陷。
        oval(56,14,55,14,ink);oval(56,14,54,13,red);
        oval(55,12,53,11,rose);oval(55,11,50,10,pink);
        oval(55,12,47,9,blush);oval(55,13,46,8,cream);
        oval(36,13,22,6,'#e9b28a');oval(76,13,18,5,'#e9b28a');
      }
      for(let x=1;x<112;x++){
        const f=Math.sqrt(Math.max(0,1-((x-56)/55)**2));
        const top=12+Math.round(6*f), bottom=13+Math.round(14*f);
        for(let y=top;y<=bottom;y++) {
          const pleat=(x+Math.round((y-top)*(x-56)/75))%11;
          dot(x,y,y===bottom||!f?ink:y===top?cream:y===top+1?pink:
            y>=bottom-2?red:pleat===0?'#ba544b':pleat===1?pink:rose);
        }
      }
      heart(53,19,cream);
    }
    if(k==='wheel'){
      // 正视图。轮轴、立柱、两道圆环和底座共用同一根中线。
      const cx=(w-1)/2, cy=31;
      if(!front){
        for(let y=cy+4;y<=64;y++)for(const side of [-1,1]){
          const u=cx+side*Math.round((y-cy)*.63);
          rect(u-2,y,5,1,ink);rect(u-1,y,3,1,walnut);rect(u-1,y,2,1,honey);
        }
        rect(cx-4,cy,9,34,ink);rect(cx-3,cy,7,33,walnut);
        rect(cx-2,cy,4,33,oak);rect(cx-2,cy,1,33,honey);
        wood(cx-26,63,53,9);
        oval(cx,cy,5,5,ink);oval(cx,cy,4,4,walnut);oval(cx,cy,3,3,honey);
        oval(cx,cy,1,1,brown);rect(cx-2,cy-3,3,1,cream);
      }
      // 踏板沿同心圆移动。外缘和支架始终不动，靠近屏幕的外圈遮住脚尖。
      for(let y=0;y<=cy*2;y++)for(let x=0;x<w;x++){
        const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy);
        if (r>31.35 || r<23.5 || front && (dy<5 || r<27.15)) continue;
        let color;
        if(r>30.3 || r<24.45) color=ink;
        else if(r>=27.15) color=r<28.05?deep:r>29.35?
          (dy<-8?ice:dy<15?mint:pine):dy<-12?mint:dy<16?jade:pine;
        else {
          const u=(Math.atan2(dy,dx)*12/Math.PI-frame/16+24)%1;
          const seam=Math.min(u,1-u);
          color=seam<.085?brown:seam<.19?honey:dy<-9?oak:dy<12?honey:sand;
        }
        dot(x,y,color);
      }
    }
    return c;
  }
  function get(k,frame=0,front=false){
    const key=k+'-'+frame+'-'+front;
    if(!cache.has(key))cache.set(key,render(k,frame,front));
    return cache.get(key);
  }
  function picture(k) {
    const original=get(k);
    const c=original.cloneNode();
    c.getContext('2d').drawImage(original,0,0);
    return c;
  }
  return {specs,get,picture};
})();
