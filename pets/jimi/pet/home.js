// 基米的家当：猫窝、纸箱、毛线球。大小跟着宠物走。双宠桌面还允许把物件拖到高处。
window.createHome = function ({ ground, pet, roamLimit, onMenu, onMove = () => {}, onUse = () => {}, layer = 2147483000 }) {
  const px = () => pet.state.scale / .3, T = window.JIMI_THINGS, Z = layer;
  const KIND = { bed: { w: 88, h: 36, at: .8, mid: 124 }, box: { w: 88, h: 34, at: .55, mid: 120 }, ball: { w: 18, h: 18, at: .4 } };
  const out = {}; let inside = null, chase = null, last = 0, coolAt = 0;
  const rand = (a, b) => a + Math.random() * (b - a), wide = k => KIND[k].w * px(), clamp = (k, x) => Math.min(innerWidth - wide(k) / 2, Math.max(wide(k) / 2, x));

  const base = () => Math.max(1, innerHeight - ground);
  const headroom = () => window.JIMI_SPRITES.h * pet.state.scale + 5;
  const level = o => o.up ? Math.max(0, Math.min(Math.round(o.up * base()), base() - headroom())) : 0;
  let viewport = innerWidth, route;
  function visit(k, v) {
    const then = v.then;
    v.rise = level(out[k]);
    v.then = () => { if (route?.v === v) route = null; return then(); };
    route = {k,v};
    if (pet.visit(v)) return true;
    route = null;
    return false;
  }
  function detach(k) {
    const arrived = inside === k;
    if (arrived) leave();
    if (k === 'ball') chase = null;
    const stopped = route?.k === k && pet.cancelVisit?.(route.v);
    if (route?.k === k) route = null;
    if ((arrived || stopped) && out[k].up) pet.descend?.();
  }
  // 直接拎宠物时只解除归属，不切换它的动作。搬窝时用临时高度，保留原存档。
  function lift() {
    if (inside && pet.el.dataset.riding === inside) delete pet.el.dataset.riding;
    inside = route = chase = null;
    pet.cushion = false;
  }
  function follow(o) {
    const k = o.k, high = level(o);
    const left = k === 'ball' ? aim().x : o.x - KIND[k].mid * pet.state.scale;
    if (inside === k) {
      if (pet.ride(left, high)) pet.el.dataset.riding = k;
    } else if (route?.k === k) pet.retarget(left, high, route.v);
  }
  // 前沿只拦截布料和纸板，透明的开口仍可点到窝里的宠物。
  function lip(c) {
    const {width:w,height:h} = c, {data} = c.getContext('2d').getImageData(0,0,w,h);
    const path = ['0 100%'];
    let last = h;
    for (let x=0;x<w;x++) {
      let y=0;
      while (y<h && !data[(y*w+x)*4+3]) y++;
      if (y===last) continue;
      const left=x*100/w+'% ';
      path.push(left+last*100/h+'%',left+y*100/h+'%');
      last=y;
    }
    path.push('100% '+last*100/h+'%', '100% 100%');
    c.style.clipPath='polygon('+path.join(',')+')';
  }
  function show(k, at, up = 0) {
    if (out[k]) return; const K = KIND[k], layers = [T[k].back(), T[k].front?.()].filter(Boolean).map((c, i) => {
      c.dataset.thing = k;
      c.style.cssText = `position:fixed;left:0;bottom:${ground}px;touch-action:none;cursor:grab;z-index:${Z - 20 + i}`; document.body.append(c); return c; });
    if (layers[1]) lip(layers[1]);
    const o = out[k] = { k, layers, x: clamp(k, (at ?? K.at) * innerWidth), up: roamLimit && Number.isFinite(up) ? up : 0, v: 0 }; let d = null;
    for (const c of layers) {
      c.oncontextmenu = e => {
        e.preventDefault();
        e.stopPropagation();
        if (!d) onMenu(c);
      };
      c.onpointerdown = e => {
        if (e.button === 2) return c.oncontextmenu(e);
        if (e.button || d) return;
        e.preventDefault();
        d = { id:e.pointerId, x:e.clientX, y:e.clientY, from:o.x, up:o.up, level:level(o),
          moved:false, t:e.timeStamp, px:e.clientX };
        c.setPointerCapture(e.pointerId);
        addEventListener('blur', cancel);
        addEventListener('keydown', cancel, true);
      };
      c.addEventListener('pointermove', e => {
        if (!d || d.id !== e.pointerId) return;
        if (!d.moved) {
          if (Math.hypot(e.clientX - d.x, roamLimit ? e.clientY - d.y : 0) <= 4) return;
          d.moved = true;
          o.moving = true;
          // 猫窝和纸箱由两层画布组成，拖动时一起置顶。
          layers.forEach((layer,i) => layer.setAttribute('data-carried', i ? 'front' : ''));
        }
        o.v = k === 'ball' ? (e.clientX - d.px) / Math.max(8, e.timeStamp - d.t) * 1000 : 0;
        d.px = e.clientX; d.t = e.timeStamp;
        o.x = clamp(k, d.from + e.clientX - d.x);
        if (roamLimit) {
          const above = Math.min(base() - headroom(), d.level + d.y - e.clientY);
          o.up = above < 10 ? 0 : above / base();
          if (o.up) o.v = 0;
        }
        place(o);
        follow(o);
      });
      const cancel = e => {
        if (!d || (e.type==='keydown' && e.key!=='Escape')) return;
        e.preventDefault();
        const pointerId = d.id;
        up({pointerId,type:'pointercancel'});
        if(c.hasPointerCapture(pointerId)) c.releasePointerCapture(pointerId);
      };
      const up = e => {
        if (!d || d.id !== e.pointerId) return;
        removeEventListener('blur', cancel);
        removeEventListener('keydown', cancel, true);
        const {moved,from,up} = d;
        d = null;
        if (moved && e.type !== 'pointerup') { o.x = from; o.up = up; o.v = 0; place(o); follow(o); }
        if (moved && pet.el.dataset.riding === k) delete pet.el.dataset.riding;
        o.moving = false;
        for (const layer of layers) layer.removeAttribute('data-carried');
        if (e.type !== 'pointerup') return;
        if (moved) {
          onMove(k, o.x / innerWidth, o.up);
          if (k === 'ball' && !chase && Math.abs(o.v) > 120) use(k, true);
        } else {
          if (k === 'ball') o.v = (o.x > e.clientX ? 1 : -1) * 520;
          use(k, true);
        }
      };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    }
    place(o);
  }
  function hide(k) { if (!out[k]) return; detach(k); out[k].layers.forEach(c => c.remove()); delete out[k]; }
  function leave() { inside = null; if (/^(doze|calm)$/.test(pet.state.act)) pet.do('idle'); }
  function place(o) {
    const x = Math.round(o.x - wide(o.k) / 2), y = -level(o), W = wide(o.k) + 'px', H = KIND[o.k].h * px() + 'px', turn = o.k === 'ball' ? ` rotate(${Math.round(o.x / (wide('ball') / 2) / (Math.PI / 8)) * 22.5}deg)` : '';
    o.layers.forEach((c, i) => { if (c.style.width !== W) { c.style.width = W; c.style.height = H; } c.style.transform = `translate(${x}px,${y}px)${turn}`; c.style.zIndex = i ? (inside === o.k ? Z + 1 : Z - 19) : Z - 20; });
  }

  // 去用一样东西。asked：你点的，它在高处也会下来；不是你点的就只在顺路时去
  function use(k, asked, stillWanted) {
    const o = out[k], s = pet.state; if (!o || o.moving || inside === k || (!asked && (s.perch || (roamLimit && level(o) > roamLimit(base(),headroom()))))) return false;
    if (k === 'ball') { chase = { left: 3 + Math.floor(Math.random() * 3), end: performance.now() + 15000 }; if (!run()) { chase = null; return false; } onUse(k); return true; }
    chase = null; return visit(k, { x: o.x - KIND[k].mid * s.scale, perch: 0, dir: 1, nap: k === 'bed', then() {
      if (stillWanted && !stillWanted()) return false; // 走到窝前，专注可能已结束
      const now = pet.state; if (!out[k] || Math.abs((now.rise || 0)-level(o)) > 2 || Math.abs(now.x + KIND[k].mid * now.scale - out[k].x) > 24) return false; // 半路被挪走了
      inside = k; onUse(k); if (out[k].moving) follow(out[k]); if (k === 'bed') return pet.nap();
      const looks = [['left', 1100], ['right', 1100], ['up', 900], ['wink', 700], ['smug', 1300], ['bleh', 700], ['big', 900]].sort(() => Math.random() - .5).slice(0, 4); pet.steps([['happy', 1400], ...looks, ['happy', 1600]]);
    } });
  }
  function aim() { const s = pet.state, o = out.ball, mid = s.x + 121 * s.scale, d = o.x > mid ? 1 : -1; return { x: o.x - (d > 0 ? 200 : 42) * s.scale, d }; }
  function run() { return visit('ball', { x: aim().x, perch: 0, how: 'pounce', then: hit }); }
  function hit() {                            // 追到了，再拍出去
    const o = out.ball; if (!o || !chase) return false; const d = aim().d;
    if (--chase.left <= 0 || performance.now() > chase.end) { chase = null; o.v = 0; onUse('caught'); return pet.steps([['smug', 1200], ['happy', 900]]); }
    o.v = (o.x < 120 ? 1 : o.x > innerWidth - 120 ? -1 : d) * rand(420, 700); chase.wait = 260; return pet.steps([['big', 400]]); // 看它滚出去，再追
  }
  // 你把它放到窝里或箱子里
  function dropped() {
    const s = pet.state;
    for (const k of ['bed','box']) {
      const o = out[k];
      if (!o) continue;
      if (s.act === 'doze') {
        // 已经睡着的宠物放回窝里，直接落座，不再让它起身走一遍。
        if (Math.abs(s.perch-level(o)) > 10*px()) continue;
        const left=o.x-KIND[k].mid*s.scale;
        if (Math.abs(s.x-left)>wide(k)*.28 || !pet.ride(left,level(o))) continue;
        inside=k; pet.cushion=k==='bed'; place(o);
        return true;
      }
      if (level(o) ? Math.abs(s.perch-level(o)) > 30 : s.perch) continue;
      if (Math.abs(s.x + KIND[k].mid * s.scale - o.x) < 60) { pet.after(() => use(k,true)); return true; }
    }
    return false;
  }

  function tick(t) {
    const dt = Math.min(50, t - (last || t)) / 1000; last = t; const o = out.ball, s = pet.state;
    if (chase && (s.food || s.play || s.gone)) chase = null; // 新动作接管移动，别再让毛线球改写目的地
    if (o && !o.moving) { o.x += o.v * dt; o.v *= Math.exp(-1.5 * dt); if (Math.abs(o.v) < 12) o.v = 0; const x = clamp('ball', o.x); if (x !== o.x) { o.x = x; o.v *= -.7; } if (chase?.wait > 0) { if ((chase.wait -= dt * 1000) <= 0 && !run()) chase = null; } else if (chase) pet.retarget(aim().x); }
    if (inside) { const p = out[inside]; if (!p || /^(held|fall|walk|run|pounce)$/.test(s.act) || Math.abs(s.x + KIND[inside].mid * s.scale - p.x) > 30) inside = null; }
    pet.cushion = inside === 'bed'; for (const k in out) place(out[k]); requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  addEventListener('resize', () => {
    for (const k in out) {
      const o = out[k];
      o.x = clamp(k, roamLimit ? o.x / viewport * innerWidth : o.x);
      if (o.up) detach(k);
      place(o);
    }
    viewport = innerWidth;
  });
  return {
    show, hide, use, dropped, lift, get inside() { return inside; }, get chasing() { return !!chase; }, at: k => out[k]?.x, stop() { chase = null; },
    bed: () => !!out.bed && use('bed'),
    idea() { const t = performance.now(); if (t < coolAt || inside) return false; const has = ['ball', 'box'].filter(k => out[k]); if (!has.length || Math.random() > .3) return false; coolAt = t + rand(60, 150) * 1000; return use(has[Math.floor(Math.random() * has.length)]); },
  };
};
