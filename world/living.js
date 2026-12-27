'use strict';

// 自己去的地方用 rise，主人拖放的地方用 perch。到达后才能触发动作或写入日记。
function deskVisit(mid, height, then, how='pounce', dir, jump=false) {
  const s = jimi.state, half = JIMI_SPRITES.w*s.scale/2;
  const v = {x:clamp(mid-half,0,s.maxX), rise:height, perch:0, how, dir, then};
  if (jump && !reduced.matches) v.leap = Math.max(1,Math.hypot(v.x-s.x,height-s.rise));
  return jimi.visit(v) ? v : null;
}

window.createDeskLiving = function(life, nest, native) {
  const {prefs,state} = life;
  const time = () => performance.now()/1000;
  const pick = a => a[Math.floor(Math.random()*a.length)];
  let activity = null, edge = null, ledgeUntil=0, pointer = null, quiet = time()+15;
  let lastMoment='', socialAt = time()+28, nextEdge = time()+20, mouseAt=0, nextScreen=time()+140;
  let lastHunger=0, lastLook=0, nativeEdges=[], screens=1, suppressed=false;
  function ledges() {
    if (native) return nativeEdges;
    return [...document.querySelectorAll('.win:not([hidden]), [data-book]:not([hidden])')]
      .map(el => el.getBoundingClientRect()).map(r => ({left:r.left,right:r.right,y:r.top}));
  }
  function blocked() {
    return document.hidden || suppressed || scene || activity || nest.busy || desk.menuOpen ||
      drag || dropHeight || desk.hunting || companion.playing || time()<quiet;
  }
  function freeCat(s) {
    return !s.stay && !s.perch && !s.visiting && !s.gone && !s.play && !s.food &&
      !jimiHome.chasing && !jimiHome.inside && !desk.focusing && !desk.away && !hiddenPets.has('tray');
  }
  function freeBuddy() {
    return !companion.staying && !companion.occupied && !perch && !companion.busy() && !hiddenPets.has('buddy');
  }
  function stop() {
    const a = activity;
    if (!a) return;
    activity = null;
    if (a.visit) jimi.cancelVisit(a.visit);
    if (a.movesBuddy && mode==='walk') change('front');
    delete game.dataset.moment;
  }
  function interrupt() {
    quiet = time()+12;
    stop();
    nest.stop();
  }
  function finish(a) {
    if (a!==activity) return;
    stop();
    life.record(a.id);
  }
  function socialReady(s) {
    return prefs.social && time()>=socialAt && freeCat(s) && freeBuddy() &&
      !unavailable(s) && /^(idle|walk)$/.test(s.act) && w>260;
  }
  function play(id,auto=false) {
    const s = jimi.state;
    const reason = unavailable(s);
    if (reason) return auto ? false : notice(reason);
    if (id==='chase' && state.bond<5 || id==='watch' && state.bond<12) return false;
    lastMoment=id;
    if (id==='nap' || id==='ball' || id==='hug') {
      socialAt=time()+60+Math.random()*45;
      if (id==='nap' && auto && prefs.useHome && life.room.mat?.on) return nest.use('mat',true);
      return together(id,undefined,auto);
    }
    if (id==='peek' && mode!=='sleep') return false;
    stopScene(); stop(); nest.stop();
    socialAt=time()+50+Math.random()*45;
    const a = activity = {id,elapsed:0,movesBuddy:id!=='peek'};
    game.dataset.moment = id;
    const half = JIMI_SPRITES.w*s.scale/2;
    let side = x >= catMid(s) ? 1 : -1;
    if (x<size*1.6+half) side=-1;
    if (x>w-size*1.6-half) side=1;
    const high = Math.min(auto ? roamLimit(base, JIMI_SPRITES.h*s.scale) : base-JIMI_SPRITES.h*s.scale,perch+rise);
    let cat=x-side*size*1.36;
    if (a.movesBuddy) {
      companion.stop();
      if (!auto || perch) companion.visitToy();
      if (id==='chase') {
        side=x>w*.5?-1:1;
        const buddy = bound(x + side*size*4.3);
        cat=buddy-side*size*1.72;
        go(buddy,'walk',high);
      } else change('front');
    }
    a.side=side;
    a.visit=deskVisit(cat,high,() => {
      if (activity!==a) return false;
      a.ready=true;
      jimi.emote(id==='watch'?'up':id==='chase'?'excited':'big',9000);
    },Math.abs(cat-catMid(s))<72?'run':'pounce',side);
    if (!a.visit) { stop(); return false; }
    return true;
  }
  function update(dt) {
    const a=activity;
    if (!a) return null;
    a.elapsed+=dt;
    const s=jimi.state;
    if (a.elapsed>23 || (s.act!=='fall' && unavailable(s)) || a.id==='peek' && mode!=='sleep' ||
      (!a.ready && !s.visiting && s.act!=='fall' && s.act!=='hop')) {
      stop(); return null;
    }
    if (a.movesBuddy && mode==='walk') return false;
    if (!a.ready) return true;
    a.t=(a.t||0)+dt;
    if (a.id==='peek') {
      if (a.t>.9 && !a.smile) { a.smile=true; jimi.emote('drowsy',1800); }
      if (a.t>2.5) finish(a);
    } else if (a.id==='shy') {
      if (!a.startle) { a.startle=true; change('emote','spines'); jimi.do('hop'); }
      if (a.t>.9 && !a.retreat) {
        a.retreat=true; change('emote','shy');
        a.visit=deskVisit(catMid(s)-a.side*size*1.25,s.rise,() => {
          if (activity===a) { jimi.emote('awkward',1800); finish(a); }
        },'run',a.side);
      }
    } else {
      if (!a.pose) { a.pose=true; change('emote',a.id==='watch'?'up':'smug'); }
      if (a.t>2.4) finish(a);
    }
    return true;
  }
  // 取当前窗口真正可站的上沿。窗口移动、被最小化或切走后不留在空中。
  function validEdges(s) {
    const half=JIMI_SPRITES.w*s.scale/2;
    return ledges().map(r => ({...r,l:Math.max(0,r.left)+half,r:Math.min(w,r.right)-half}))
      .filter(r => r.r-r.l>48 && r.y>JIMI_SPRITES.h*s.scale+10 && r.y<base-8);
  }
  function walkEdge(candidates=validEdges(jimi.state),hops=0) {
    const s=jimi.state;
    if (!candidates.length || s.perch || prefs.range==='bar') return false;
    const r=pick(candidates);
    const first=clamp(catMid(s),r.l,r.r);
    const end=first<(r.l+r.r)/2 ? Math.min(r.r,first+135) : Math.max(r.l,first-135);
    const high=base-r.y;
    const route = edge={r, high, hops};
    const up=deskVisit(first,high,() => {
      if (edge!==route) return false;
      life.record('edge');
      route.arrived=true;
      route.walk=deskVisit(end,high,() => {
        if (edge!==route) return false;
        jimi.emote('happy',3200);
        route.resting=true;
        ledgeUntil=time()+2.5;
      },'walk');
    },'pounce',undefined,true);
    if (!up) { edge=null; return false; }
    route.up=up; ledgeUntil=time()+32;
    nextEdge=time()+55+Math.random()*70;
    return true;
  }
  function followEdge(s) {
    const previous=edge;
    const same = r => Math.abs(r.y-previous.r.y)<3 && Math.abs(r.left-previous.r.left)<5 && Math.abs(r.right-previous.r.right)<5;
    const candidates=validEdges(s);
    const missing=!candidates.some(same);
    if (!missing && time()<=ledgeUntil) return;
    const next=candidates.filter(r=>!same(r) && Math.abs(r.y-previous.r.y)>24 &&
      Math.hypot(clamp(catMid(s),r.l,r.r)-catMid(s),r.y-previous.r.y)<480);
    if (!reduced.matches && previous.arrived && previous.hops<1 && next.length && (missing||previous.resting)) {
      leaveEdge(false);
      if (walkEdge(next,previous.hops+1)) return;
    }
    leaveEdge(true);
  }
  function leaveEdge(land) {
    const r=edge;
    if (!r) return;
    edge=null;
    if (r.up) jimi.cancelVisit(r.up);
    if (r.walk) jimi.cancelVisit(r.walk);
    const s=jimi.state;
    if (land && freeCat(s) && !scene && !activity && !nest.busy && !drag && /^(idle|walk|calm)$/.test(s.act)) {
      deskVisit(catMid(s)+(s.dir||1)*55,0,() => false,'pounce',undefined,true);
    }
  }
  function catIdea() {
    const s=jimi.state;
    if (blocked() || !freeCat(s) || edge) return false;
    if (socialReady(s)) {
      if (lastMoment!=='peek' && mode==='sleep' && napDuration-age>7) return play('peek',true);
      if (mode==='idle') return pairIdea();
    }
    if (prefs.edges && prefs.range!=='bar' && time()>=nextEdge && walkEdge()) return true;
    if (prefs.useHome && (nest.idea('cat') || jimiHome.idea())) return true;
    return false;
  }
  let recentPair='';
  function pairIdea() {
    const options=['nap','hug'];
    if (!reduced.matches) options.push('ball','shy');
    if (state.bond>=5 && !reduced.matches) options.push('chase');
    if (state.bond>=12) options.push('watch');
    recentPair=pick(options.filter(id=>id!==recentPair));
    return play(recentPair,true);
  }
  function buddyIdea() {
    if (blocked() || !freeBuddy()) return false;
    const s=jimi.state;
    if (socialReady(s)) return pairIdea();
    if (prefs.useHome && (nest.idea('buddy') || companion.toyIdea())) return true;
    if (time()>lastHunger && companion.snapshot().state.full<26) {
      lastHunger=time()+300;
      change('emote','pity'); return true;
    }
    return false;
  }
  // 接近时让路，已经停在宠物身上的指针、摸头和慢速瞄准不会把它赶走。
  function react(e) {
    const t=time(), old=pointer;
    pointer={x:e.clientX,y:e.clientY,t};
    if (!old || !prefs.avoid || e.buttons || e.pointerType==='touch' ||
        t<mouseAt || blocked() || edge || e.target?.closest?.('[data-desk-hit], .menu, #bar, #icons')) return;
    const speed=Math.hypot(pointer.x-old.x,pointer.y-old.y)/Math.max(.016,t-old.t);
    const s=jimi.state, side=pointer.x>x?1:-1;
    const move=(mid,foot,r) => {
      const dist=Math.hypot(mid-pointer.x,foot-pointer.y);
      const last=Math.hypot(mid-old.x,foot-old.y);
      return speed>320 && dist>r*.83 && dist<r*1.75 && dist<last && t-old.t<.5;
    };
    if (freeBuddy() && mode==='idle') {
      if (move(x,feetY()-size*.36,size*.85)) {
        mouseAt=t+22;
        strollTo(bound(x-side*size*(reduced.matches?1:1.8))); return;
      }
      if (t>lastLook && speed<180 && Math.hypot(x-pointer.x,feetY()-size*.36-pointer.y)<size*1.4) {
        lastLook=t+45; change('emote',side===1?'right':'left'); return;
      }
    }
    const mid=catMid(s);
    if (freeCat(s) && s.act==='idle' && move(mid,s.y+130*s.scale,size*1.28)) {
      mouseAt=t+20;
      deskVisit(mid+(pointer.x>mid?-1:1)*size*(reduced.matches ? .9 : 1.75),s.rise,() => false,reduced.matches?'walk':'run');
    }
  }
  const notes={
    bedtime: ['moon','drowsy','yawn',['好晚啦，早点睡吧','哈欠……一起睡吧','该钻被窝啦']],
    morning: ['sun','wink','happy',['早呀，给你留了座','早安，今天也同桌']],
    stretch: ['steps','up','wink',['一起伸个懒腰吧','起来走两步吧','歇一会儿，看看远处']],
    wish: ['heart','star','star',['11:11，许个愿吧']]
  };
  let seconds=0, bubble=null;
  function dismiss() {
    bubble?.remove();
    bubble=null;
  }
  function note(s) {
    if (!prefs.reminders || book?.opened ||
        desk.focusing || s.food || s.play || s.says || !$('#notice').hidden || companion.busy()) return;
    const cat=s.act==='idle' && !s.gone && !s.visiting && !jimiHome.inside && !hiddenPets.has('tray');
    const buddy=mode==='idle' && !companion.occupied && !hiddenPets.has('buddy');
    if (!cat && !buddy) return;
    const key=life.reminder(seconds);
    if (!key) return;
    const [icon,catFace,buddyFace,lines]=notes[key];
    const useBuddy=buddy && (!cat || key==='bedtime' || Math.random()<.5);
    if (useBuddy) change('emote',buddyFace);
    else jimi.emote(catFace,4200);
    const el=bubble=document.createElement('div');
    el.className='pet-note';
    el.dataset.note=key;
    el.setAttribute('role','status');
    el.append(tile(icon),pick(lines));
    document.body.append(el);
    const r=(useBuddy?pet:jimi.el).getBoundingClientRect();
    const mid=r.left+r.width/2, left=clamp(mid-el.offsetWidth/2,6,w-el.offsetWidth-6);
    const below=r.top<el.offsetHeight+14;
    el.classList.toggle('below',below);
    el.style.left=Math.round(left)+'px';
    el.style.top=Math.round(clamp(below?r.bottom+8:r.top-el.offsetHeight-8,4,base-el.offsetHeight-4))+'px';
    el.style.setProperty('--tip',Math.round(clamp(mid-left,15,el.offsetWidth-15))+'px');
    quiet=time()+5;
    setTimeout(dismiss,4200);
    return true;
  }
  function settings() {
    if (!prefs.reminders) dismiss();
    native?.preferences?.(prefs);
    if (!prefs.edges || prefs.range==='bar') leaveEdge(true);
    const s=jimi.state;
    if (!scene && !nest.busy && !activity) {
      if (freeCat(s) && s.rise>roamLimit(base,JIMI_SPRITES.h*s.scale) && !edge && s.act!=='doze') {
        deskVisit(catMid(s),0,() => false);
      }
      if (freeBuddy() && rise>roamLimit(base,size) && mode!=='sleep') go(x,'walk',0);
    }
  }
  function pulse() {
    life.today();
    if (bubble && (book?.opened || desk.menuOpen || companion.busy() || desk.focusing)) dismiss();
    if (!document.hidden && !suppressed && prefs.reminders) seconds++;
    const s=jimi.state;
    if (edge && !desk.menuOpen) {
      if (s.perch || s.stay || s.food || s.gone || s.play || scene || nest.busy || activity) leaveEdge(false);
      else followEdge(s);
    }
    if (blocked() || edge || note(s)) return;
    if (prefs.travel && screens>1 && time()>nextScreen && freeCat(s) && freeBuddy() &&
        Math.min(s.x,s.maxX-s.x)<55 && s.act==='idle' && mode!=='sleep' && !book?.opened) {
      nextScreen=time()+240;
      native?.nextScreen?.();
    }
    if (socialReady(s) && mode==='idle' && age<4) buddyIdea();
  }
  function surface(data) {
    nativeEdges=data.edges || [];
    screens=data.screens || 1;
    suppressed=!!data.quiet;
    if (suppressed) dismiss();
  }
  document.addEventListener('visibilitychange',dismiss);
  addEventListener('pointermove',react);
  addEventListener('pointerdown',e => {
    dismiss();
    if (!e.target?.closest?.('[data-furniture]')) interrupt();
    if (!e.target?.closest?.('[data-book]')) leaveEdge(false);
  }, true);
  addEventListener('resize',() => { dismiss(); interrupt(); leaveEdge(false); });
  setInterval(pulse,1000);
  return {ledges, catIdea, buddyIdea, stop, update, play, settings, surface, walkEdge,
    get activity() {return activity?.id;}, get screens(){return screens;}, get quiet(){return suppressed;}};
};
