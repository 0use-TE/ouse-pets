// 把猫图的实色像素压成水平线段。相同姿势只读一次画布，转身或更换 DPI 时重新取样。
function outline(canvas, step) {
  const {width:w, height:h} = canvas;
  const {data} = canvas.getContext('2d').getImageData(0, 0, w, h);
  const rows = [];
  for (let y = 0; y < h; y += step) {
    const end = Math.min(y + step, h);
    let start = -1;
    for (let x = 0; x <= w; x++) {
      let filled = false;
      for (let j = y; x < w && j < end; j++) {
        if (data[(j*w+x)*4+3] > 86) { filled = true; break; }
      }
      if (filled && start < 0) start = x;
      if (!filled && start >= 0) {
        rows.push([start, y, x, end]);
        start = -1;
      }
    }
  }
  return rows;
}

export function hitTest(world, submit) {
  const app = world.desk;
  const cat = app.jimi;
  const canvas = cat.el.querySelector('canvas');
  // 扣嘚的关节和呼吸是连续动画。按屏幕尺寸取样，避免每帧读取完整图集。
  const mask = document.createElement('canvas');
  const paint = mask.getContext('2d', {willReadFrequently:true});
  let buddyRows = [], sampleAt = -Infinity, pose;
  const cache = new Map(), goods = new WeakMap();
  let last = '', sent = -Infinity, drag = false, pending = false;
  function capture(e) {
    drag = e.type === 'gotpointercapture' || (e.type === 'pointerdown' && e.button === 0);
    last = '';
  }
  addEventListener('pointerdown', capture, true);
  addEventListener('pointerup', capture, true);
  addEventListener('gotpointercapture', capture, true);
  addEventListener('lostpointercapture', capture, true);
  addEventListener('pointercancel', capture, true);
  addEventListener('blur', () => { drag = false; last = ''; });
  addEventListener('resize', () => { cache.clear(); last = ''; });
  function update(t) {
    requestAnimationFrame(update);
    if (pending || t - sent < 14) return;
    const regions = [], d = devicePixelRatio;
    function rect(left, top, right, bottom) {
      if (right > left && bottom > top)
        regions.push([Math.floor(left*d), Math.floor(top*d), Math.ceil(right*d), Math.ceil(bottom*d)]);
    }
    function pixels(el, rows, source = el) {
      const r = el.getBoundingClientRect(), sx = r.width / source.width, sy = r.height / source.height;
      for (const [l, y, x, b] of rows) rect(r.left+l*sx, r.top+y*sy, r.left+x*sx, r.top+b*sy);
    }
    const s = cat.state, enabled = !s.gone && !world.hunting && !world.hiddenPets.has('tray');
    cat.el.classList.toggle('pass', world.hunting);
    const cursor = enabled ? 'auto' : 'none';
    if (canvas.style.pointerEvents !== cursor) canvas.style.pointerEvents = cursor;
    if (enabled && cat.drawKey) {
      const key = cat.drawKey + '/' + canvas.width;
      if (!cache.has(key)) {
        if (cache.size > 320) cache.clear();
        cache.set(key, outline(canvas, Math.max(2, Math.round(3*d))));
      }
      pixels(canvas, cache.get(key));
    }
    const pet = world.pet;
    if (pet.style.pointerEvents !== (world.hunting ? 'none' : 'auto'))
      pet.style.pointerEvents = world.hunting ? 'none' : 'auto';
    if (!world.hunting && !world.game.hidden && !world.hiddenPets.has('buddy')) {
      const frame = pet.parentElement.dataset.pose;
      if (t - sampleAt >= 60 || pose !== frame) {
        const r = pet.getBoundingClientRect();
        const w = Math.ceil(r.width*d), h = Math.ceil(r.height*d);
        if (w && h) {
          if (mask.width !== w || mask.height !== h) { mask.width = w; mask.height = h; }
          paint.clearRect(0,0,w,h);
          paint.drawImage(pet,0,0,w,h);
          buddyRows = outline(mask, Math.max(2,Math.round(2*d)));
          sampleAt = t;
          pose = frame;
        }
      }
      pixels(pet, buddyRows, mask);
    }
    const hand = drag ? 'grabbing' : 'grab';
    if (canvas.style.cursor !== hand) canvas.style.cursor = hand;
    for (const el of document.querySelectorAll('.menu:not([hidden]), .mouse:not(.down), .huntbar, body > canvas, [data-desk-hit]:not([hidden])')) {
      if (el instanceof HTMLCanvasElement) {
        if (el.style.pointerEvents === 'none') continue; // 落下的食物
        if (!goods.has(el)) goods.set(el, outline(el, 1));
        pixels(el, goods.get(el));
      } else {
        const r = el.getBoundingClientRect();
        rect(r.left, r.top, r.right, r.bottom);
      }
    }
    const key = JSON.stringify([regions, drag, s.play]);
    if (last === key && t - sent < 420) return;
    last = key; sent = t; pending = true;
    submit({regions, dragging: drag, playing: s.play})
      .catch(() => { last = ''; }).finally(() => { pending = false; });
  }
  requestAnimationFrame(update);
}
