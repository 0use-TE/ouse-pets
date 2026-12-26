'use strict';

// 以原九格图中各自的左上角为坐标原点。
// 每个片段 40 拍，动作曲线在片段两端回到站姿，眨眼、呼吸、抖耳独立计时。
window.createKoudeIdle = function (atlas, frames) {
  const beats = 40, step = .15, duration = beats*step;
  // 每段待机第一次眨眼的时刻。
  const blinkAt = {listen:7, sniff:14, wash:6, ruffle:9, tilt:18, lick:10, search:13, doze:5, scratch:19};
  const keys = Object.keys(blinkAt);
  const smooth = n => n<=0 ? 0 : n>=1 ? 1 : n*n*(3-2*n);
  const pulse = (t,a,b,c,d=b) => smooth((t-a)/(b-a)) * smooth((c-t)/(c-d));
  const wave = t => Math.sin(Math.PI*2*t);
  const rad = Math.PI/180;
  const masks = new Map();
  function area(g,path) {
    if (!masks.has(path)) masks.set(path,new Path2D(path));
    g.clip(masks.get(path));
  }
  function tile(g,key) {
    const [x,y,w,h] = frames[key];
    g.drawImage(atlas,x,y,w,h,0,0,w,h);
  }
  function pivot(g,x,y,angle) {
    g.translate(x,y); g.rotate(angle*rad); g.translate(-x,-y);
  }
  function layer(g,key,path,dx=0,dy=0,angle=0,cx=0,cy=0) {
    g.save();
    g.translate(dx,dy);
    if (angle) pivot(g,cx,cy,angle);
    area(g,path);
    tile(g,key);
    g.restore();
  }
  function oval(g,x,y,rx,ry,fill) {
    g.beginPath(); g.ellipse(x,y,rx,ry,0,0,Math.PI*2); g.fillStyle=fill; g.fill();
  }
  // 眼皮从上向下闭合。眼周的底色取自同一站姿的笑眼格。
  function lid(g,x,y,r,amount) {
    if (amount <= 0) return;
    g.save(); g.translate(x,y); g.scale(r/16,r/16);
    const h = -18+amount*34;
    g.beginPath(); g.ellipse(0,0,20,20,0,0,Math.PI*2); g.clip();
    const shade = g.createLinearGradient(0,-18,0,17);
    shade.addColorStop(0,'#ffead6'); shade.addColorStop(1,'#e9b09b');
    g.fillStyle=shade; g.fillRect(-21,-22,42,h+25);
    const edge=Math.min(h,2);
    g.beginPath(); g.moveTo(-15,edge); g.quadraticCurveTo(0,edge+6,15,edge);
    g.strokeStyle='#291921'; g.lineWidth=5; g.lineCap='round'; g.stroke();
    g.restore();
  }
  // 前爪随腕关节转动，先收掌再伸到鼻尖。三个趾头分别描出轮廓。
  function paw(g,x,y,angle,scale=1) {
    g.save(); g.translate(x,y); g.rotate(angle*rad); g.scale(scale,scale);
    g.fillStyle='#e7a08a'; g.strokeStyle='#653d38'; g.lineWidth=4; g.lineJoin='round';
    g.beginPath(); g.moveTo(-18,15); g.quadraticCurveTo(-27,-11,-12,-17);
    g.quadraticCurveTo(6,-28,20,-9); g.quadraticCurveTo(26,5,15,18);
    g.quadraticCurveTo(2,24,-18,15); g.fill(); g.stroke();
    oval(g,0,1,17,14,'#f4b6a0');
    for (const d of [-1,0,1]) {
      const y=Math.abs(d)*5;
      oval(g,11*d,y-12,7,9,'#8b5145'); oval(g,11*d,y-10,6,8,'#fac1a6');
      oval(g,11*d,y-15,3,3,'#ffe3bf');
    }
    g.restore();
  }
  // 背刺分成三簇，肩部先竖起来，波峰向后移动。
  const quills = [
    ['M225 -5H420V125L349 120L321 94L247 110Z',295,104],
    ['M88 -5H274L273 102L198 130L136 91Z',196,118],
    ['M-4 16H177L122 143L80 192L-4 209Z',127,145],
  ];
  function side(g,t,key,breath,blink,ear,nose) {
    const listen = key==='listen' ? pulse(t,6,12,33,24) : 0;
    const shake = key==='ruffle' ? pulse(t,6,11,30,23) : 0;
    const lick = key==='lick' ? pulse(t,9,13,20,17)+pulse(t,21,24,30,26) : 0;
    const stretch = key==='sniff' ? pulse(t,4,10,35,29) : 0;
    const lower = (key==='search'||key==='doze') ? pulse(t,4,10,36,29) : 0;
    const sway = shake*wave(t/5)*8;
    const rise = breath*7 + listen*5 + stretch*10 - lower*12 + shake*4;
    const angle = -5*listen - 7*stretch + 6*lower + 4*shake*wave(t/5);
    // 以脚底为支点，胸腹起伏时四肢与身体连续，脚底不滑动。
    g.save();
    grounded(g,305,sway,rise);
    layer(g,'idle','M0 0H323L352 84L299 140L260 217L319 261L340 280V310H0Z');
    for (let i=0; i<quills.length && (shake || listen); i++) {
      const [path,cx,cy]=quills[i];
      const lift = shake*pulse(t-i*2,6,10,25,19)*(17+6*wave((t-i)/5))
        + listen*5;
      layer(g,'idle',path,-lift*.16,-lift,-lift*.16,cx,cy);
    }
    // 头从颈部转动，鼻尖在闻气味时独立抽动。
    g.save(); pivot(g,255,207,angle);
    const face = 'M183 130L243 61L319 2H410V269L312 270L235 248L203 209Z';
    layer(g,'idle',face);
    const flick = ear + listen*.65;
    layer(g,'idle','M192 110H281V164L252 187L195 173Z',-flick*6,-flick*8,-flick*17,239,168);
    if (blink>.93) {
      layer(g,'pat','M259 174H316V216H259Z M334 164H376V204H334Z');
    } else {
      lid(g,289,194,15,blink); lid(g,358,188,13,blink);
    }
    const twitch = nose*(listen ? 1.4 : 1);
    if (lick>.1) {
      // 吃东西那格的鼻头在 (326,212)，先与站姿的鼻子对齐。
      layer(g,'eat','M304 200Q322 197 346 202L350 231L307 233Z',25,8+(1-lick)*6);
    } else {
      layer(g,'idle','M329 204H373V239H329Z',twitch*3,-twitch*5);
    }
    g.restore();
    g.restore();
  }
  function grounded(g,base,sway,lift) {
    g.translate(0,base);
    g.transform(1,0,-sway/base,1+lift/base,0,0);
    g.translate(0,-base);
  }
  function front(g,t,key,breath,blink,nose) {
    const wash = key==='wash' ? pulse(t,10,15,31,26) : 0;
    const scratch = key==='scratch' ? pulse(t,8,13,31,26) : 0;
    const tilt = key==='tilt' ? 11*pulse(t,8,14,21,17)-12*pulse(t,19,24,32,27) : -scratch*6;
    g.save(); grounded(g,280,tilt*1.5,breath*7);
    tile(g,'front');
    g.save(); pivot(g,172,183,tilt);
    layer(g,'front','M42 130L67 68L258 61L296 110L277 193L229 229L111 230L65 195Z');
    const closed=Math.max(blink,wash,scratch);
    lid(g,132,171,18,closed); lid(g,219,171,18,Math.max(wash,blink));
    layer(g,'front','M155 182H198V216H155Z',0,-nose*5);
    g.restore();
    if (scratch>0) {
      const beat=wave(t/5)*scratch;
      paw(g,107-26*scratch+6*beat,245-103*scratch+17*beat,-24+beat*15,1.1);
    }
    if (wash>0) {
      for (const d of [-1,1]) {
        const stroke=wave((t+d*.7)/6);
        const x=173+d*(55-wash*(17+stroke*9)), y=256-wash*(67+stroke*24);
        paw(g,x,y,-d*(17+stroke*15),1.05);
      }
    }
    g.restore();
  }
  function sniff(g,t,breath,blink,nose) {
    const lean=wave((t-10)/19);
    const lift=Math.round(breath*6+5*nose);
    g.save(); grounded(g,295,lean*12,lift);
    tile(g,'sniff');
    lid(g,226,72,13,blink);
    layer(g,'sniff','M262 36H301V74H262Z',2*nose,-5*nose);
    layer(g,'sniff','M123 156H228V215H123Z',1,-4*lean);
    g.restore();
  }
  function low(g,t,key,breath,blink) {
    if (key==='doze') {
      g.save(); grounded(g,251,0,breath*6);
      tile(g,'flat');
      const shut=Math.max(blink,pulse(t,11,16,27,23));
      lid(g,169,207,13,shut); lid(g,255,204,13,shut);
      g.restore();
    } else {
      const dip=wave((t-9)/7);
      g.save(); grounded(g,266,0,breath*7);
      layer(g,'walk','M0 0H430V123L345 147L301 199L305 271H0Z');
      g.save(); pivot(g,290,166,3*dip-3);
      layer(g,'walk','M216 115L310 57H430V271H311L283 199Z');
      lid(g,367,203,13,blink);
      g.restore(); g.restore();
    }
  }

  // 站立段连接不同动作。前后脚作为锚点；抬头时后脚承重，伏低时前爪向前探。
  function draw(g,key,frame,fixedPose) {
    const t=frame%beats;
    const breath=(1-Math.cos(t*Math.PI/10))/2;
    const first=blinkAt[key];
    const blink=Math.max(pulse(t,first-2,first,first+2),pulse(t,first+15,first+17,first+19));
    const ear=pulse(t,1,3,5)+pulse(t,15,17,19)+pulse(t,18,20,22);
    const nose=pulse(t,8,10,12)+pulse(t,12,14,16)+pulse(t,21,23,25)+pulse(t,25,27,29);
    const middle = key==='doze' ? t>=9 && t<32 : key==='scratch'||key==='tilt' ? t>=8 && t<32 : t>=10 && t<30;
    let pose=fixedPose || 'idle';
    if (!fixedPose && middle) {
      if (key==='sniff') pose='sniff';
      if (key==='tilt'||key==='wash'||key==='scratch') pose='front';
      if (key==='doze') pose='flat';
      if (key==='search') pose='walk';
    }
    const [, ,w,h,dw]=frames[pose];
    g.save();
    g.translate(-dw/2,-h*dw/w); g.scale(dw/w,dw/w);
    if (pose==='front') front(g,t,key,breath,blink,nose);
    else if (pose==='sniff') sniff(g,t,breath,blink,nose);
    else if (pose==='flat'||pose==='walk') low(g,t,key,breath,blink);
    else side(g,t,key,breath,blink,ear,nose);
    g.restore();
    return pose;
  }
  return {keys,draw,beats,step,duration};
};
