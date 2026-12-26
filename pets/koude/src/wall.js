'use strict';
const store={
  read(key,fallback=''){try{return localStorage.getItem('code-pet.'+key)??fallback}catch{return fallback}},
  write(key,v){try{localStorage.setItem('code-pet.'+key,v);return true}catch{return false}}
};
const papers={auto:'跟随时间',day:'晴空山谷',dusk:'落日山谷',night:'月下山谷',lake:'湖畔晴天',stars:'湖畔星夜'};
const lakes={lake:'assets/lake.png',stars:'assets/night.png'};
let paper=store.read('wall','auto');
if(!Object.hasOwn(papers,paper))paper='auto';
function period(){
  const hour=new Date().getHours();
  return hour<6||hour>=19?'night':hour<7||hour>=17?'dusk':'day';
}
// Render on a small grid; the desktop scales each cell to four screen pixels.
function valley(canvas,kind){
  const W=canvas.width,H=canvas.height,c=canvas.getContext('2d');
  const [skyColors,cloud,land,bark,roof,glow]={
    night:[['#131930','#1c2847','#28375b','#37496b','#4c6283'],['#42557a','#334466'],['#3f5674','#304561','#243650','#1c2c44','#142137'],'#112034','#714452','#ffda85'],
    day:[['#69a7d1','#86bfde','#a5d2e2','#c3e1e0','#f0edce'],['#fff9e7','#dae9e8'],['#adcab5','#8eb69a','#72a581','#568b69','#45765e'],'#34594d','#a04e43','#81bcdf'],
    dusk:[['#565582','#8f72a0','#c78698','#eba484','#ffcf90'],['#ffd4af','#d6938c'],['#b58594','#916c82','#735775','#584664','#403453'],'#32263f','#763f50','#ffda7a']
  }[kind];
  let seed=426;
  function random(){seed=seed*48271%2147483647;return seed/2147483647}
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
  const unit=Math.min(1,W/200);
  for(let y=0;y<H;y++){
    const level=Math.min(4,y/H*5.7);
    const band=Math.floor(level);
    box(0,y,W,1,skyColors[band]);
    if(band<4){
      const mix=(level-band-.35)*3;
      if(mix>=1)box(0,y,W,1,skyColors[band+1]);
      else if(mix>0)for(let i=0;i<W;i++)
        if([0.12,.62,.88,.38][2*(i%2)+y%2]<mix)box(i,y,1,1,skyColors[band+1]);
    }
  }
  if(kind==='night'){
    for(let i=0;i<W*H/290;i++){
      const sx=random()*W,sy=random()*H*.63;
      box(sx,sy,1,1,i%3?'#92abcc':'#fff5d4');
      if(i%27===0){box(sx-1,sy,3,1,'#b2c7ee');box(sx,sy-1,1,3,'#fff4cd')}
    }
  }
  const r=Math.round(Math.min(W*.087,H*.068)),ox=W*.79,oy=H*(kind==='dusk'?.43:.19);
  for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
    if(a*a+b*b>r*r)continue;
    if(kind==='night'&&Math.hypot(a+r*.47,b+r*.31)<r*.93)continue;
    box(ox+a,oy+b,1,1,'#fff1c5');
  }
  for(const [x,y,s] of [[.27,.19,1],[.52,.34,.68],[.095,.46,.85],[.96,.42,1.2]]){
    const z=s*unit;
    for(let u=-24;u<=24;u++)for(let v=-15;v<=0;v++)
      if([[-15,0,6],[-6,-4,10],[6,-3,8],[15,0,7]].some(([a,b,d])=>Math.hypot(u-a,v-b)<d))
        box(x*W+u*z,y*H+v*z,z,z,v<-3?cloud[0]:cloud[1]);
  }
  function hill(k,i){return Math.round(H*(.57+k*.095+.052*Math.cos(i/32+k*1.7)+.027*Math.sin(i/14-k*.75)))}
  function fir(cx,y,d,col){
    box(cx-1,y-d,2,d,bark);
    for(let j=0;j<3;j++)for(let a=0;a<=d*.6;a++){
      const half=Math.floor(a*.65+j*.4);
      box(cx-half,y-d*1.5+j*d*.32+a,2*half+1,1,col);
    }
  }
  for(let k=0;k<5;k++){
    for(let i=0;i<W;i++){
      const y=hill(k,i);
      box(i,y,1,H,land[k]);
      if(k>0)box(i,y,1,1+Math.floor(random()*3),land[k-1]);
    }
    if(k===1||k===2)for(let n=0;n<W/19;n++){
      const i=Math.floor(random()*W);
      if(Math.abs(i-W*.68)>17)fir(i,hill(k,i),Math.floor((4+k+random()*6)*unit)+1,land[k+1]);
    }
    if(k===2){
      const x=Math.round(W*.68),y=hill(k,x)+1;
      box(x-9,y-11,19,12,kind==='night'?'#5c6079':'#f4dcbf');
      box(x+5,y-20,3,8,bark);
      for(let i=0;i<9;i++)box(x-11+i,y-12-i,23-i*2,1,roof);
      box(x-6,y-8,6,5,glow);box(x+3,y-7,4,8,bark);
      box(x-4,y-8,1,5,roof);box(x-6,y-6,6,1,roof);
    }
  }
  for(let i=0;i<W/4;i++){
    const x=random()*W,y=hill(4,x)+4+random()*H*.07;
    box(x,y,1,2,land[3]);box(x+1,y-1,1,2,land[3]);
    if(i%3===0)box(x,y-2,2,2,kind==='night'?'#6c88a9':i%2?'#ffce79':'#ffe4df');
  }
}
function paintWall(){
  const wall=$('#wall'),kind=paper==='auto'?period():paper;
  wall.width=Math.ceil(innerWidth/4);wall.height=Math.ceil((innerHeight-$('#bar').offsetHeight)/4);
  wall.style.height='calc(100% - var(--bar))';
  wall.dataset.kind=kind;
  wall.style.backgroundImage=lakes[kind]?'url("'+lakes[kind]+'")':'none';
  if(!lakes[kind])valley(wall,kind);
}
paintWall();
window.addEventListener('resize',paintWall);
setInterval(()=>{if(paper==='auto'&&period()!==$('#wall').dataset.kind)paintWall()},30000);
