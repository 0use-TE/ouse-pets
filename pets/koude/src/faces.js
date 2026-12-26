'use strict';

// 正脸格 340 × 285。表情与动作独立，菜单、相册和桌宠共用同一张脸。
window.createKoudeFaces = function(atlas, frames) {
  const groups = {
    日常: {normal:'平静',big:'好奇',sulk:'不爽',speechless:'无语',sideeye:'斜眼看你',drowsy:'好困'},
    开心: {happy:'舒服',laugh:'大笑',excited:'惊喜',star:'星星眼',heart:'爱心眼',wink:'眨眼',smug:'得意',shy:'害羞'},
    难过: {pity:'委屈',teary:'泪汪汪',cry:'大哭',awkward:'尴尬'},
    竖刺: {angry:'生气',spines:'竖刺',shock:'吓到',dizzy:'晕了',confused:'疑惑'},
    吃喝玩睡: {snort:'哼唧',lick:'馋了',bleh:'略略略',apple:'叼苹果',chew:'嚼嚼嚼',yawn:'打哈欠',sleep:'睡着',bubble:'睡出泡泡',shades:'装酷'},
    看方向: {left:'看左边',right:'看右边',up:'看上面',down:'看下面'}
  };
  const list=Object.entries(groups).flatMap(([group,items])=>
    Object.entries(items).map(([key,name])=>({group,key,name})));
  const names=Object.fromEntries(list.map(f=>[f.key,f.name]));
  const ink='#301b23', red='#ef4963', gold='#ffe24d', white='#fffaf1';
  const paths=new Map();
  const gaze={left:[-12,0],right:[12,0],up:[0,-12],down:[0,11],sideeye:[10,-4]};
  function draw(g,key,t=0){
    const wave=Math.sin(t*Math.PI*2), slow=Math.sin(t*Math.PI*1.3);
    const oneOf=(...keys)=>keys.includes(key);
    function oval(x,y,w,h,color,edge='',line=4){
      g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);
      g.fillStyle=color;g.fill();
      if(edge){g.lineWidth=line;g.strokeStyle=edge;g.stroke()}
    }
    function shape(path,fill='',edge=ink,width=5){
      if(!paths.has(path))paths.set(path,new Path2D(path));
      const p=paths.get(path);
      if(fill){g.fillStyle=fill;g.fill(p)}
      if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke(p)}
    }
    function pupil(x,y,r){
      oval(x,y,r,r,'#1a101a');
      oval(x-1,y+r*.45,r*.73,r*.38,'#543038');
      oval(x+r*.28,y-r*.36,r*.32,r*.3,white);
      oval(x-r*.41,y+r*.22,r*.13,r*.13,white);
    }
    function drop(x,y,scale){
      g.save();g.translate(x,y);g.scale(scale,scale);
      shape('M0 -19 Q-22 6 -9 15 Q0 22 9 15 Q22 6 0 -19Z','#6ecae9','#385575',3);
      oval(-5,5,3,5,white);g.restore();
    }
    g.save();
    g.lineCap=g.lineJoin='round';
    // 竖刺时先抬起背部三簇长刺，让下缘藏到原来的毛层里。
    if(key==='spines'){
      g.save();g.translate(0,4*wave);
      shape('M22 148 L4 76 L62 97 L39 28 L106 69 L90 6 L149 55 L169 1 L198 52 L250 5 L236 67 L303 25 L276 95 L336 68 L316 158Z','#c58d71',ink,7);
      shape('M45 112 L62 117 L53 63 L119 106 L110 37 L167 99 L171 28 L202 95 L234 44 L227 113 L278 65 L263 137Z','#fff0d3','');
      g.restore();
    }
    if(key==='spines'){
      g.translate(170,285);g.scale(.9,.86);g.translate(-170,-285);
    }
    g.drawImage(atlas,...frames.front.slice(0,4),0,0,340,285);
    if(key==='normal'){g.restore();return}
    // 盖住原来的瞳孔，边缘过渡到原图的脸颊绒毛。
    for(const d of [-1,1]){
      const x=d<0?132:219;
      g.save();g.translate(x,171);
      const fur=g.createRadialGradient(0,0,17,0,0,28);
      fur.addColorStop(0,'#ffe7d2');fur.addColorStop(1,'rgba(255,231,210,0)');
      oval(0,0,29,29,fur);
      if(oneOf('happy','laugh','shy','heart','wink','awkward','snort','chew')){
        oval(23*d,24,22,10,oneOf('shy','heart')?'#fb8884':'#f5a899');
        if(key==='shy')for(let i=-1;i<=1;i++) {
          g.save();g.translate(23*d+10*i,24);shape('M-2 4L2 -4','','#bd5454',3);g.restore();
        }
      }
      const blink=oneOf('happy','laugh','chew') || key==='wink' && d<0;
      if(blink)shape('M-18 3 Q0 -20 18 3','',ink,8);
      else if(oneOf('sleep','bubble','shy','yawn'))shape('M-17 -2 Q0 13 17 -2','',ink,7);
      else if(oneOf('cry','spines')){
        g.scale(d,1);shape('M17 -13 L-10 0 L18 10','',ink,8);
        if(key==='cry'){
          g.save();g.translate(9,0);g.scale(1,1+.1*wave);
          shape('M-9 9 Q0 14 9 10 L14 54 Q2 66 -12 55 Z','#6dc8ef','#407392',3);
          shape('M-3 17L-5 46','',white,4);g.restore();
        }
      }else if(key==='star'){
        g.rotate(wave*.12);shape('M0 -25L8 -9L26 -7L13 6L17 24L0 15L-17 24L-13 6L-26 -7L-8 -9Z',gold,'#7d4218',5);
        oval(-4,-4,4,4,white);
      }else if(key==='heart'){
        g.scale(1+wave*.08,1+wave*.08);
        shape('M0 22 C-8 15 -33 -2 -21 -16 Q-10 -25 0 -12 Q11 -25 21 -16 C33 -2 8 15 0 22Z',red,'#891c3a',4);
        oval(-12,-10,4,4,white);
      }else if(key==='dizzy'){
        g.rotate(t*3*d);
        shape('M0 1 C-9 -3 1 -13 9 -6 C23 11 0 25 -14 11 C-32 -11 -4 -33 17 -17','',ink,6);
      }else if(key==='shades'){
        shape('M-36 -14 H36 L30 12 Q27 24 0 24 Q-27 24 -30 12Z','#2e243a','#190e1c',6);
        shape('M-22 5L-10 -7 M-12 9L4 -7','','#9fbed8',5);
      }else if(oneOf('speechless','awkward')){
        if(key==='speechless')shape('M-15 1H15','',ink,8);
        else {oval(0,1,7,11,ink);oval(2,-3,2,2,white)}
      }else if(oneOf('angry','sulk','smug','drowsy','sideeye')){
        const y=key==='drowsy'?7:2;
        g.save();g.beginPath();g.rect(-25,y-3,50,25);g.clip();
        pupil(key==='sideeye'?8:0,y,14);g.restore();
        g.scale(d,1);
        if(key==='angry')shape('M-18 4L19 -15','',ink,9);
        else if(key==='sulk')shape('M-18 0L19 -6','',ink,6);
        else if(key==='smug')shape('M-18 0 Q0 7 19 -6','',ink,7);
        else {g.translate(0,y-2);shape('M-18 0H18','',ink,6)}
      }else if(oneOf('pity','teary')){
        pupil(0,1,20);
        shape('M-16 11 Q0 2 16 11 Q0 27 -16 11Z','#90d5eb','');
        oval(-6,-5,6,6,white);oval(6,11,4,3,white);
        g.scale(d,1);shape('M-14 -31Q-3 -22 13 -22','',ink,5);
        if(key==='teary')drop(15,24+6*slow,.76);
      }else if(gaze[key]){
        const [dx,dy]=gaze[key];
        oval(0,0,23,22,white,'#61383a',4);
        pupil(dx,dy,13);
      }else if(key==='shock'){
        oval(0,0,23,23,white,ink,5);oval(0,0,6,7,ink);
      }else{
        const r=key==='big'?25:key==='excited'?22:16;
        pupil(0,0,r);
        if(key==='excited')oval(-7,-7,6,6,white);
        if(key==='confused' && d>0)shape('M-18 -23Q0 -36 17 -25','',ink,6);
      }
      if(key==='chew')oval(d*19,35,19+wave*3,17+wave*2,'#ffdfc2','#bf806c',3);
      g.restore();
    }
    g.save();g.translate(176,219);
    if(oneOf('laugh','cry','spines','excited','snort','yawn','shock','big')){
      g.scale(key==='big'?.48:1,1+wave*.12);
      if(key==='laugh')shape('M-24 -3H24Q17 26 0 24Q-18 24 -24 -3Z','#602636');
      else oval(0,6,key==='yawn'?19:key==='shock'?11:15,key==='yawn'?22:13,'#642535',ink,4);
      if(!oneOf('shock','big'))oval(0,key==='yawn'?16:13,10,6,'#ff8d98');
    }else if(oneOf('angry','pity','teary','sulk')){
      shape('M-13 6Q0 -7 13 6','',ink,5);
    }else if(oneOf('bleh','lick')){
      if(key==='lick'){g.translate(12,-6);g.rotate(-2.38+.15*wave)}
      else g.scale(1,1+.14*wave);
      shape('M-13 -3H13V11Q13 27 0 27Q-13 27 -13 11Z','#fc788b','#682838',4);
      shape('M0 -2V10','','#ad3946',3);
    }else if(key==='apple'){
      g.translate(0,13+wave*2);
      shape('M0 -12Q-2 -28 20 -25Q17 -9 0 -12Z','#8eca5e','#395729',4);
      shape('M0 -11C-30 -27 -37 18 -9 27Q0 24 9 27C37 18 30 -27 0 -11Z','#ed4940','#682332',5);
      oval(-12,-2,5,6,'#ffd6a0');
    }else if(oneOf('happy','heart','star','wink','shades','smug','shy','chew')){
      if(key==='smug')g.rotate(-.3);
      shape('M-14 0Q0 15 14 0','',ink,5);
    }else if(key==='speechless')shape('M-10 3H10','',ink,5);
    g.restore();
    if(key==='drowsy'){
      g.save();g.translate(253,75+5*slow);
      shape('M-16 -9H12L-14 15H15','','#392a37',13);
      shape('M-16 -9H12L-14 15H15','',white,6);
      g.restore();
    }
    if(key==='shades')shape('M166 162Q176 156 186 162','',ink,7);
    if(key==='awkward')drop(268,113+8*wave,1.25);
    if(key==='bubble')oval(198,218,18+6*slow,18+6*slow,'#c5f2fbca','#5589af',4);
    if(key==='snort')for(const d of [-1,1]){
      oval(176+d*(85+6*slow),219,15,11,white,'#a77b6a',3);
      oval(176+d*59,212,6,5,white);
    }
    if(key==='confused'){
      g.translate(264,56+5*slow);
      shape('M-17 -9 C-19 -39 31 -35 19 -8 Q16 -3 0 6V12','',ink,18);
      shape('M-17 -9 C-19 -39 31 -35 19 -8 Q16 -3 0 6V12','',gold,9);
      oval(0,31,7,7,gold,ink,4);
    }
    if(key==='angry'){
      g.translate(246,83);g.scale(1+.12*wave,1+.12*wave);
      for(let n=0;n<4;n++){shape('M-18 -6Q-5 -5 -6 -18','','#c33130',7);g.rotate(Math.PI/2)}
    }
    if(key==='excited'||key==='star')for(const d of [-1,1]){
      g.save();g.translate(171+d*102,107+6*d*wave);
      shape('M0 -20L6 -5L17 0L6 5L0 20L-6 5L-17 0L-6 -5Z',gold,'#994920',3);g.restore();
    }
    g.restore();
  }
  function picture(key) {
    const c=document.createElement('canvas');
    c.width=340;c.height=285;
    const g=c.getContext('2d');
    const paint=()=>draw(g,key);
    if(atlas.naturalWidth)paint();else atlas.addEventListener('load',paint,{once:true});
    return c;
  }
  function fill(box,select){
    for(const {key,name,group} of list){
      const b=document.createElement('button');
      b.dataset.face=key;b.dataset.group=group;b.title=name;
      b.setAttribute('aria-label',name);
      b.append(picture(key),name);
      b.onclick=()=>select(key);
      box.append(b);
    }
  }
  return {list,names,draw,picture,fill};
};
