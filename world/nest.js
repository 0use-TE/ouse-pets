'use strict';

// 一格一个像素。图标、桌面摆件和手册插画共用这套调色板与绘制函数。
function deskPicture(key) {
  if (Object.hasOwn(deskFurniture.specs,key)) return deskFurniture.picture(key);
  const width=24,height=24;
  const c = Object.assign(document.createElement('canvas'), {width,height,className:'px'});
  const g = c.getContext('2d');
  const ink='#382531', cream='#fff0ce', oak='#bf7749', dark='#794339', gold='#f7bc52', red='#c75546',
    blue='#6398b6', teal='#467977', mint='#98c99f', peach='#ed9780', light='#ffe1a1';
  const fill=(x,y,w,h,color) => {g.fillStyle=color;g.fillRect(x,y,w,h);};
  const box=(x,y,w,h,color,border=1) => {
    fill(x,y,w,h,ink); fill(x+border,y+border,w-2*border,h-2*border,color);
  };
  const oval=(x,y,rx,ry,color) => {
    for(let i=-ry;i<=ry;i++){
      const r=Math.round(rx*Math.sqrt(1-i*i/(ry+.2)**2));
      fill(x-r,y+i,2*r+1,1,color);
    }
  };
  function heart(x,y,color) {
    fill(x+1,y,2,1,color);fill(x+4,y,2,1,color);
    fill(x,y+1,7,2,color);fill(x+1,y+3,5,1,color);
    fill(x+2,y+4,3,1,color);fill(x+3,y+5,1,1,color);
  }
  if(key==='house') {
    box(4,10,16,12,cream,2);
    box(16,3,4,6,oak);
    for(let i=0;i<6;i++){
      fill(10-i*2,2+i*2,4+i*4,2,ink);
      if(i)fill(12-i*2,2+i*2,i*4,2,i===5?red:peach);
    }
    box(10,15,5,7,oak); fill(12,18,1,1,gold);
    fill(6,15,3,3,blue); fill(16,15,2,3,blue);
    heart(9,6,cream);
  } else if(key==='fish') {
    box(2,9,6,8,blue);oval(13,12,9,6,ink);oval(13,12,8,5,blue);
    fill(9,14,10,3,'#a9d6dc'); fill(15,9,4,4,cream);fill(17,10,2,3,ink);
    fill(10,10,1,4,teal);fill(8,11,1,2,teal);fill(11,5,5,2,ink);
  } else if(key==='apple') {
    box(11,2,2,7,ink);box(13,2,6,4,teal);
    oval(8,13,6,8,ink);oval(15,13,6,8,ink);
    oval(8,13,5,7,red);oval(15,13,5,7,red);fill(6,9,3,3,cream);
  } else if(key==='chest') {
    box(2,4,20,17,oak,2);fill(4,6,16,2,peach);fill(3,11,18,2,ink);box(9,10,6,6,gold);
    fill(5,6,2,5,gold);fill(17,6,2,5,gold);fill(5,13,2,6,gold);fill(17,13,2,6,gold);
  } else if(key==='flag') {
    box(4,2,3,21,cream);box(6,3,16,12,cream);
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)if((i+j)%2)fill(8+i*3,4+j*3,3,3,red);
  } else if(key==='bush') {
    for(const [x,y] of [[7,14],[16,14],[12,10]])oval(x,y,7,6,ink);
    for(const [x,y] of [[7,14],[16,14],[12,10]])oval(x,y,6,5,teal);
    fill(5,11,5,3,mint);fill(10,7,5,3,mint);fill(16,11,3,3,peach);
  } else {
    oval(12,11,10,10,ink);oval(12,11,9,9,gold);
    oval(12,11,7,7,oak);oval(12,11,6,6,light);heart(9,9,red);
  }
  return c;
}

window.createDeskNest = function(life) {
  const {room,furniture} = life;
  const objects = new Map();
  let grip=null;
  const {specs,get} = deskFurniture;
  let active=null, nextIdea=performance.now()+30000;
  const snap=n=>Math.round(n*devicePixelRatio)/devicePixelRatio;
  function width(k) {
    const spec=specs[k];
    const high=k==='tree'?Math.max(1,base-JIMI_SPRITES.h*jimi.state.scale-6)/spec.seat:Infinity;
    return snap(Math.min(w-8, spec.w*Math.min(size/32, (base-3)/spec.h, high)));
  }
  const height=k=>snap(specs[k].h*width(k)/specs[k].w);
  const step=k=>snap(specs[k].seat*width(k)/specs[k].w);
  // x 是中心横坐标，up 是家具底沿离地的高度。存档只保留相对工作区的比例。
  function bounds(k,mid=room[k].x*w,up=room[k].up*base) {
    const wide=width(k), head=k==='wheel'||k==='bedroll'?size*.9:JIMI_SPRITES.h*jimi.state.scale;
    const limit=Math.max(0,base-Math.max(height(k),step(k)+head)-4);
    return {left:snap(clamp(mid-wide/2,3,w-wide-3)),wide,up:snap(clamp(up,0,limit))};
  }
  const seat=k=>bounds(k).up+step(k);
  const position=k=>{const b=bounds(k);return b.left+b.wide/2;};
  function paint(el,b) {
    el.style.left=b.left+'px';
    el.style.width=b.wide+'px';
    el.style.bottom='calc(var(--bar) + '+b.up+'px)';
  }
  function layout(k) {
    const o=objects.get(k), b=bounds(k);
    for(const el of [o.el,o.front])if(el)paint(el,b);
  }
  // 单独的前沿只遮住脚下的一小段，不遮挡点击，也不参与 Windows 命中测试。
  function front(k,on) {
    const o=objects.get(k);
    if (!o || !specs[k].front || !!o.front===on) return;
    if (!on) {o.front.remove();o.front=null;return;}
    if (k==='bedroll' || k==='mat') {o.buddy=true; o.cat=k==='mat';}
    const src=get(k,0,true);
    const lip=o.front=src.cloneNode();
    lip.className='px furniture-front';lip.dataset.front=k;
    lip.style.pointerEvents='none';lip.setAttribute('aria-hidden','true');
    lip.getContext('2d').drawImage(src,0,0);
    o.el.after(lip);layout(k);
  }
  // 拖走垫子、收起睡袋或自然醒来时，分别解除两只的临时落脚点。
  // 新指令已经接管移动或主人把它拎到高处时，不再修改目的地。
  function leaveBed(k,force=false) {
    const o=objects.get(k);
    if (!o?.front || k==='wheel') return;
    if (o.buddy && (force || mode!=='sleep')) {
      o.buddy=false;
      if (!perch && !drag && rise && mode!=='walk' && mode!=='feed') {
        if (companion.visitingToy) { if (force) companion.backToSpot(); }
        else descend();
      }
    }
    if (o.cat) {
      const s=jimi.state;
      if (force || s.act!=='doze') {
        o.cat=false;
        if (!s.perch && !s.visiting && s.rise && /^(idle|doze|calm)$/.test(s.act))
          jimi.descend(()=>s.act==='doze' && jimi.nap());
      }
    }
    if (!o.buddy && !o.cat) front(k,false);
  }
  function wheelFrame(frame) {
    const o=objects.get('wheel');
    if (!o || o.frame===frame) return;
    const g=o.canvas.getContext('2d');
    g.globalCompositeOperation='copy';
    g.drawImage(get('wheel',frame),0,0);
    o.frame=frame;
  }
  function detach(k) {
    if (active?.k===k) stop();
    if (k==='mat' && scene?.kind==='mat') stopScene();
    leaveBed(k,true);
  }
  function placeAt(k,b) {
    const spot={x:(b.left+b.wide/2)/w,up:b.up/base};
    if(!life.place(k,spot))return false;
    show(k);layout(k);
    return true;
  }
  // 桌上挪动保留抓取点，从小窝拖出则让实物跟着指针。松手前只改画面。
  function draggable(k,handle,card) {
    handle.onpointerdown=e=>{
      if(e.button || grip || e.target.closest('.good-actions'))return;
      if(card && e.pointerType==='touch' && !e.target.closest('.good-pic'))return;
      handle.setPointerCapture(e.pointerId);
      grip={k,card,handle,id:e.pointerId,x:e.clientX,y:e.clientY,
        mid:card?0:position(k),up:card?0:bounds(k).up};
    };
    handle.onpointermove=e=>{
      const g=grip;
      if(!g || g.handle!==handle || g.id!==e.pointerId)return;
      const dx=e.clientX-g.x,dy=e.clientY-g.y;
      if(!g.el) {
        if(Math.hypot(dx,dy)<(card?9:4))return;
        detach(k);
        g.el=objects.get(k)?.el;
        if(!g.el) {
          g.el=deskPicture(k);
          g.el.classList.add('furniture-preview');
          document.body.append(g.el);
        }
        g.el.setAttribute('data-carried','');
        card?.begin();
      }
      const up=card?base-e.clientY-height(k)/2:g.up-dy;
      g.next=bounds(k,card?e.clientX:g.mid+dx,up<10?0:up);
      paint(g.el,g.next);
    };
    handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=e=>{
      if(grip?.handle!==handle || grip.id!==e.pointerId)return;
      release(e.type==='pointerup' && e.clientX>=0 && e.clientX<=w && e.clientY>=0 && e.clientY<=h);
    };
  }
  function release(commit) {
    const g=grip;
    if(!g)return;
    grip=null;
    const {k,handle,id,el,card}=g;
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
    if(!el) {
      if(commit && !card)click(k);
      return;
    }
    el.removeAttribute('data-carried');
    if(!objects.has(k))el.remove();
    const placed=commit ? placeAt(k,g.next) : null;
    if(!placed && objects.has(k))layout(k);
    card?.end(placed);
  }
  addEventListener('blur',()=>release(false));
  addEventListener('keydown',e=>{
    if(e.key==='Escape' && grip){e.preventDefault();release(false);}
  },true);
  function show(k) {
    if (objects.has(k)) return;
    const canvas=deskPicture(k);
    const el=document.createElement('button');
    el.className='desk-furniture';
    el.dataset.furniture=k; canvas.dataset.deskHit='';
    el.title=furniture[k][0];
    el.setAttribute('aria-label',furniture[k][0]);
    el.append(canvas);document.body.append(el);
    objects.set(k,{el,canvas});layout(k);
    draggable(k,el);
    el.onclick=e=>{if (!e.detail) click(k);};
    el.oncontextmenu=e => {
      e.preventDefault(); e.stopPropagation();
      desk.menuAt([{name:'使用'+furniture[k][0],run:()=>click(k)},
        ...(room[k].up?[{name:'放回底部',run:()=>{detach(k);placeAt(k,bounds(k,position(k),0));}}]:[]),
        {name:'收起来',run:()=>toggle(k)}, {name:'同桌小屋',run:()=>book.open('home')}],el,'家具菜单');
    };
  }
  // 只在新购入时找空位，尊重后来手动移动过的坐标。
  function findSpot(k) {
    const gap=width(k)/2+5, target=position(k);
    const obstacles=Array.from(objects.keys()).filter(key=>key!==k && bounds(key).up<height(k)+5)
      .map(key=>[position(key)-width(key)/2,position(key)+width(key)/2]).sort((a,b)=>a[0]-b[0]);
    let last=0, best=Infinity, next=target;
    for (const [l,r] of [...obstacles,[w,w]]) {
      if (l-last>=gap*2) {
        const mid=clamp(target,last+gap,l-gap), d=Math.abs(mid-target);
        if (d<best) {best=d;next=mid;}
      }
      last=Math.max(r,last);
    }
    if (next!==target) {room[k].x=next/w;layout(k);life.save();}
  }
  function toggle(k) {
    if(grip?.k===k)release(false);
    const fresh=!room[k];
    if (!life.place(k)) return false;
    if (!room[k].on) {
      detach(k);
      objects.get(k)?.el.remove(); objects.delete(k);
    } else {
      show(k);
      if (fresh) findSpot(k);
    }
    return true;
  }
  function click(k) {
    if (k!=='bowl') return use(k);
    desk.menuAt([
      {name:'基米 · 喂小鱼干',note:deskWallet.unlimited?'':'1 金币',run:()=>desk.feed(position(k)-size*.42,seat(k))},
      {name:'扣嘚 · 喂苹果',note:deskWallet.unlimited?'':'1 金币',run:()=>companion.command('feed',position(k)+size*.42,seat(k))},
      {name:'凑过来闻闻',note:'免费',run:()=>use(k)}
    ],objects.get(k).el,'双拼饭碗');
  }
  function stop(finished=false) {
    const a=active;
    if (!a) return;
    active=null;
    if (a.v) jimi.cancelVisit(a.v);
    if (a.buddy && mode==='walk') change('front');
    const el=objects.get(a.k)?.el;
    el?.classList.remove('using');
    if (a.k==='wheel') {wheelFrame(0);front('wheel',false);}
    if (!finished && a.buddy && !drag && (a.k==='wheel'||a.k==='bowl'||a.k==='bedroll'&&!a.ready))
      companion.backToSpot();
    if (!a.buddy) {
      const s=jimi.state;
      if (!s.perch && !s.visiting && s.rise && /^(idle|calm|hop)$/.test(s.act)) {
        const stepAway=a.k==='tree'?(a.mid>w/2?-1:1)*size*1.6:0;
        deskVisit(catMid(s)+stepAway,0,()=>false,'pounce',undefined,true);
      }
    }
  }
  function use(k,automatic=false,owner) {
    if (!objects.has(k) || grip?.k===k) return false;
    if(automatic && (bounds(k).up>roamLimit(base,size) || k==='tree' && life.prefs.range==='bar'))return false;
    const buddy=k==='bedroll'||k==='wheel'||k==='bowl'&&(owner==='buddy'||(!owner && Math.abs(position(k)-x)<Math.abs(position(k)-catMid(jimi.state))));
    const s=jimi.state;
    const why=k==='mat' ? unavailable(s) : buddy ?
      hiddenPets.has('buddy')?'扣嘚在托盘里':companion.busy() :
      hiddenPets.has('tray') || s.gone || desk.away ? '基米不在桌上' :
      desk.focusing || desk.hunting || companion.playing || s.food || s.play || /^(held|fall)$/.test(s.act) ? '基米正忙着呢':'';
    if (why) { if(!automatic)notice(why); return false; }
    stop(); living?.stop(); stopScene();
    nextIdea=performance.now()+55000+Math.random()*70000;
    const mid=position(k);
    if(k==='mat') return together('mat',mid,automatic);
    const a=active={k,buddy,automatic,mid,time:0,elapsed:0};
    if (buddy) {
      companion.stop();
      companion.visitToy();
      // 扣嘚靠近右边的苹果碗，贴边时换到左边。
      a.side=mid+size*(k==='wheel'?2.1:1.68)<=w?-1:1;
      go(k==='bowl'?mid-a.side*size*1.07:mid,'walk',seat(k));
    } else {
      jimiHome.stop();
      const side=k==='tree'?(mid>catMid(s)?1:-1):mid>=size*2.25?1:-1;
      const to=k==='tree'?mid:mid-side*size*(k==='bowl'?1.35:1.17);
      a.v=deskVisit(to,seat(k),()=>{
        if(active!==a)return false;
        arrive(a);
      },'pounce',side,k==='tree');
      if (!a.v) {stop();return false;}
    }
    return true;
  }
  function arrive(a) {
    a.ready=true;
    const {k}=a,o=objects.get(k);
    o.el.classList.add('using');
    life.record(k);
    if (a.buddy) {
      if (k==='wheel') {change('walk');dir=1;a.startPhase=phase;front(k,true);}
      else if (k==='bedroll') {nap();front(k,true);}
      else {dir=a.side;change('sniff');}
    } else if(k==='post') jimi.do('hop');
    else jimi.emote(k==='tree'?'shades':'lick',k==='tree'?5500:1800);
  }
  function update(dt) {
    const s=jimi.state;
    leaveBed('bedroll');
    leaveBed('mat');
    const a=active;
    if (!a) return null;
    const {k,buddy}=a;
    a.elapsed+=dt;
    if (scene || (!a.ready && a.elapsed>42) || (buddy?companion.busy():
        s.food||s.gone||s.play||desk.focusing||s.act==='held'||desk.hunting)) {
      stop();return null;
    }
    if (!a.ready) {
      if (!buddy) return null;
      if (Math.hypot(goal-x,goalRise-rise)>1) return false;
      x=goal;rise=goalRise;
      arrive(a);
    }
    a.time+=dt;
    if (k==='wheel') {
      if (mode!=='walk') {stop();return null;}
      phase+=dt*13;
      const distance=(phase-a.startPhase)*size*stepLength/(2*Math.PI);
      const tread=Math.PI*width(k)*.82/24;
      if (!reduced.matches) wheelFrame(Math.floor(distance/tread*16)%16);
      if (a.time>4.2) {stop(true);companion.backToSpot();}
      return true;
    }
    if (k==='bedroll') {
      if (mode!=='sleep') stop();
      return null;
    }
    if (k==='post' && a.time>.9 && !a.done) {a.done=true;jimi.emote('smug',1400);}
    if (a.time>(k==='tree'?5:2.5)) stop();
    return buddy ? true:null;
  }
  const busy=()=>!!active || !!grip;
  function idea(owner) {
    if (performance.now()<nextIdea || busy()) return false;
    const keys=(owner==='cat'?['tree','post','bowl']:['bedroll','wheel','bowl'])
      .filter(k=>objects.has(k) && !(k==='tree' && life.prefs.range==='bar'));
    if (!keys.length) return false;
    return use(keys[Math.floor(Math.random()*keys.length)],true,owner);
  }
  for(const [key,item] of Object.entries(room))if(item.on)show(key);
  addEventListener('resize',()=>{release(false);stop();for(const k of objects.keys()){leaveBed(k,true);layout(k);}});
  return {picture:deskPicture, toggle, use, stop, update, idea, seat, front, draggable, cancelCard(){if(grip?.card)release(false);}, get running(){return active?.k==='wheel' && active.ready;}, get busy(){return busy();}};
};
