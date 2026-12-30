'use strict';

// 复用扣嘚的 pet.js，替换单宠版的桌面和菜单。坐标 x 在扣嘚脚下正中。
let life, nest, living, book, duties;
let companion, desk, deskSave, scene, holdTimer, noticeTimer, droppedNear = false;
const readNumber = (key, fallback, max) => {
  try {
    const value = Number(localStorage.getItem('desk-' + key) ?? fallback);
    if (Number.isFinite(value) && value >= 0 && value <= max) return value;
  } catch {}
  return fallback;
};
function saveNumber(key, value) {
  try { localStorage.setItem('desk-' + key, value); } catch {}
}
let follow = !!readNumber('follow', 0, 1);
// 只限制自主活动。手动悬浮由各自的 perch 控制，临时落脚点不会覆盖它。
function roamLimit(floor, body) {
  const fraction = {bar:0,lower:reduced.matches ? .16 : .28,desk:1}[life?.prefs.range || 'lower'];
  return Math.max(0, Math.min(floor-body-12, floor*fraction));
}
function roamHeight(current, distance, floor, body) {
  const limit = roamLimit(floor,body);
  if (!limit) return 0;
  const wide = life?.prefs.range==='desk' && !reduced.matches;
  const stride = Math.min(limit, distance * (wide ? .72+Math.random()*.72 : .48+Math.random()*.52));
  if (current > limit * (wide ? .84 : .65) || (current > 0 && Math.random() < (wide ? .4 : .62))) {
    return Math.max(0, current - stride);
  }
  return Math.min(limit, current + stride);
}
function avoidSleepingBuddy(mid,height) {
  if (mode!=='sleep' || hiddenPets.has('buddy') || companion?.away()) return mid;
  const gap=size*1.48;
  if (Math.abs(mid-x)>gap || Math.abs(height-rise-perch)>size*.9) return mid;
  const sign=mid>=x?1:-1;
  const result=x+sign*gap;
  return result>size && result<w-size ? result : x-sign*gap;
}
window.koudeHost = {
  roamHeight, roamLimit,
  ledges: () => living?.ledges() || [],
  night: () => life?.night(),
  social: () => !!scene,
  onWheel: () => nest?.running,
  traveling: () => companion?.traveling,
  arrived: () => companion?.arrived(),
  napFor: () => 45+Math.random()*(life.night()?10:20),
  idea: () => living?.buddyIdea(),
  startX: () => readNumber('x', innerWidth < 600 ? .76 : .52, 1),
  likes: () => Math.floor(readNumber('likes', 3, 4)),
  save: value => saveNumber('likes', value === 5 ? 0 : value),
  // 离线版的图集可能在 startDesk 创建桌面之前就完成解码。
  paused: () => !companion || (desk.menuOpen && !scene && !companion.playing && !companion.traveling),
  interrupt: () => companion.stop(),
  lift() { companion.lift(); nest.lift('buddy'); },
  event: next => companion?.event(next),
  blocked: () => !companion || !!companion.busy(),
  speed: () => companion.speed,
  walkBounds(left,right) {
    if(scene || companion.playing || desk.hunting || hiddenPets.has('buddy'))return null;
    const s=jimi.state;
    if(s.gone || s.perch || s.act==='held' || hiddenPets.has('tray'))return [left,right];
    // 各自在任务栏上散步，跟随时只在基米身边活动。
    if (!follow && life.prefs.range==='desk' && Math.abs(s.rise-rise)>size*1.8) return [left,right];
    const center=catMid(s), gap=size*1.45;
    if(x<center){
      right=Math.min(right,center-gap);
      if(follow)left=Math.max(left,center-size*2.5);
    }else{
      left=Math.max(left,center+gap);
      if(follow)right=Math.min(right,center+size*2.5);
    }
    // 贴贴结束时两只比常规间距更近，扣嘚仍可以向外走。
    return [Math.min(left,x),Math.max(right,x)];
  },
  dropped() {
    if (!companion.dropped()) nest.dropped('buddy');
    saveNumber('x', x/w);
    droppedNear = !perch && mode!=='sleep';
  },
  update: updateTogether,
};

function notice(text) {
  const el = $('#notice');
  clearTimeout(noticeTimer);
  el.textContent = text;
  el.hidden = false;
  noticeTimer = setTimeout(() => el.hidden = true, 2200);
}
function stopScene() {
  if (!scene) return;
  scene.prop?.remove();
  jimi.cancelVisit(scene.visit);
  if (scene.kind==='mat' && !scene.playing) {
    const s=jimi.state;
    if (!drag && !perch && rise && /^(walk|front)$/.test(mode)) companion.backToSpot();
    if (/^(idle|calm)$/.test(s.act)) jimi.descend();
  }
  if (!scene.playing && scene.ready && jimi.state.show === 'big') jimi.emote('normal', 250);
  scene = null;
  delete game.dataset.scene;
  if (mode === 'walk' || mode === 'sniff') change('front');
}
const catMid = s => s.x + JIMI_SPRITES.w * s.scale / 2;
function unavailable(s) {
  if (hiddenPets.size) return '先从托盘叫它回来吧';
  if (companion.away()) return '等扣嘚回家再一起玩吧';
  if (s.gone || desk.away) return '等基米回家再一起玩吧';
  if (desk.focusing) return '基米在陪你专注';
  if (s.food || mode === 'feed' || mode === 'eat') return '等吃完再一起玩吧';
  if (companion.busy()) return '扣嘚 · '+companion.busy();
  if (desk.hunting || s.play) return '等基米玩完这一局吧';
  if (drag || s.act === 'held' || s.act === 'fall') return '先把它们放下来吧';
  return '';
}

// 基米沿用回家、下落的动作。两边都到了才开始互动。
function together(kind, center, automatic = false) {
  const s = jimi.state, reason = unavailable(s);
  if (reason) return automatic ? false : notice(reason);
  living?.stop();
  nest?.stop();
  companion.stop();
  $('#notice').hidden = true;
  const half = (w - s.maxX) / 2;
  const side = kind === 'nap' || kind === 'mat' || x >= catMid(s) ? 1 : -1;
  const space = kind === 'ball' ? Math.min(w * .54, 370) : (kind === 'mat' ? 1.4 : kind === 'nap' ? 1.52 : 1.34) * size;
  const middle = kind === 'mat' ? center + size*.18 : center ?? (x + catMid(s)) / 2;
  const left = clamp(middle - space/2, side > 0 ? half : size*.6, w - space - (side > 0 ? size*.6 : half));
  const cat = side > 0 ? left : left + space;
  const buddy = side > 0 ? left + space : left;
  droppedNear = false;
  const level = kind==='mat' ? nest.seat('mat') : 0;
  const distance = Math.hypot(catMid(s)-cat,s.rise-level);
  const timeout = Math.max(12, Math.hypot(x-buddy,rise-level)/100 + 4, distance/120 + 4);
  const plan = scene = { kind, cat, buddy, side, level, automatic, ready:false, elapsed:0, timeout };
  game.dataset.scene = kind;
  jimiHome.stop();
  plan.visit = {
    x:cat-half, perch:0, rise:level, dir:side, how:distance > 78 ? 'pounce' : 'run',
    then() {
      if (scene !== plan) return false;
      plan.ready = true;
      jimi.emote('big', 9000);
    }
  };
  if (!jimi.visit(plan.visit)) { stopScene(); return notice('稍等一下再试'); }
  if (!automatic || perch) companion.visitToy();
  go(buddy,'walk',level);
  return true;
}

function begin(p) {
  p.playing = true;
  p.elapsed = 0;
  dir = -p.side;
  if (p.kind === 'nap' || p.kind === 'mat') {
    stopScene();
    jimi.do('doze');
    if (p.automatic || p.kind === 'mat') nap(); else change('sleep');
    if (p.kind==='mat') nest.rest('mat','cat','buddy');
    life.record(p.kind);
    return;
  }
  if (p.kind === 'ball') {
    jimi.emote('excited', 5800);
    change('sniff');
    p.prop = JIMI_THINGS.ball.back();
    p.prop.id = 'yarn';
    p.prop.style.width = Math.round(size*.43) + 'px';
    p.pass = 0;
  } else {
    jimi.emote('heart', 2300);
    desk.sound.purr();
    change('pat','heart');
    p.prop = document.createElement('div');
    p.prop.id = 'spark';
    p.prop.innerHTML = icon('heart');
  }
  p.prop.setAttribute('aria-hidden', 'true');
  document.body.append(p.prop);
}

function play(p) {
  if (p.kind === 'hug') {
    const t = p.elapsed / 1.65;
    const y = base - size * (2.1 + .54*t);
    p.prop.style.transform = 'translate(' + ((p.cat+p.buddy)/2 - 12) + 'px,' + y + 'px)';
    p.prop.style.opacity = Math.min(1, 4*(1-t));
    if (t >= 1) { life.record('hug'); stopScene(); }
    return;
  }
  // 四次来回交接。球到爪边时换表情、折返，旋转量随水平位移变化。
  const pass = Math.floor(p.elapsed/.94);
  if (pass >= 4) {
    life.record('ball');
    stopScene();
    jimi.emote('happy', 2100);
    change('roll');
    return;
  }
  if (pass !== p.pass) {
    p.pass = pass;
    if (pass%2) change('pat',pass===1?'excited':'star');
    else { jimi.emote('star', 2400); change('sniff'); }
  }
  const t = p.elapsed/.94 - pass;
  const a = p.cat + p.side*size*.76, b = p.buddy - p.side*size*.39;
  const px = a + (b-a)*(pass%2 ? 1-t : t);
  const arc = Math.min(size*1.25, Math.abs(b-a)*.38);
  const py = base - size*.25 - 4*t*(1-t)*arc;
  p.prop.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%) rotate(' + (px-a)/(size*.215) + 'rad)';
}
function updateTogether(dt) {
  const activity = nest?.update(dt) ?? living?.update(dt);
  if (activity != null) return activity;
  const own = companion.update(dt);
  if (own !== null) return own;
  const s = jimi.state, distance = x - catMid(s);
  if (droppedNear && !dropHeight) {
    droppedNear = false;
    if (!s.perch && s.act!=='doze' && mode!=='sleep' && Math.abs(distance) < size*1.6 && !unavailable(s)) together('hug');
  }
  const p = scene;
  if (p) {
    p.elapsed += dt;
    if ((unavailable(s) && s.act !== 'fall') || p.elapsed > p.timeout ||
        (!p.ready && !/^(walk|run|pounce|fall|hop|idle)$/.test(s.act)) ||
        (p.ready && (Math.abs(catMid(s)-p.cat) > 3 || s.act !== 'calm'))) {
      stopScene();
      return false;
    }
    if (p.playing) { play(p); return true; }
    if (Math.hypot(x-p.buddy,rise-p.level) < 1) {
      if (mode === 'walk') change('front');
      if (p.ready) { begin(p); if (scene) play(p); }
      return true;
    }
    return false;
  }
  // 不打断进食、趴平和睡觉。猫走远了再跟上，贴得太近就挪开。
  if (hiddenPets.size || s.gone || s.perch || perch || dropHeight || desk.hunting || s.act === 'held') return false;
  const resting = mode === 'idle' || mode === 'front' && age > .45;
  const separation = life.prefs.range==='desk' ? Math.hypot(distance,s.rise-rise) : Math.abs(distance);
  if (resting && (separation < size*1.28 || follow && separation > size*2.6)) {
    let side = Math.sign(distance) || 1;
    const offset = size*1.75;
    if (bound(catMid(s)+side*offset) !== catMid(s)+side*offset) side *= -1;
    // 避让和跟随也算本轮散步，避免基米来回走动时反复重置入睡时间。
    const to = catMid(s)+side*offset;
    strollTo(to, follow ? s.rise : walkHeight(to));
  }
  return false;
}

function cancelHold() { clearTimeout(holdTimer); }
function holdMenu() {
  cancelHold();
  holdTimer = setTimeout(() => { if (drag && !drag.dragging) { drag = null; buddyMenu(pet); } }, 480);
}
function playItems() {
  const ball = JIMI_THINGS.ball.back();
  ball.classList.add('pass-icon');
  return [
    { name:'贴贴', icon:tile('heart'), run:() => together('hug') },
    { name:'传毛线球', icon:ball, run:() => together('ball') },
    { name:'挨着睡', icon:tile('sleep'), run:() => together('nap') },
    ...(life.state.bond>=5 ? [{ name:'追着跑', run:() => living.play('chase') }] : []),
    ...(life.state.bond>=12 ? [{ name:'看风景', run:() => living.play('watch') }] : []),
    '-',
    { name:'扣嘚跟着基米', check:follow, run() {
      follow = !follow;
      saveNumber('follow', +follow);
      notice(follow ? '扣嘚会跟着基米走' : '扣嘚自己去散步啦');
    } },
  ];
}
function buddyMenu() {
  stopScene();
  companion.menu();
}
function bookItem(view) {
  const icon = nest.picture('house');
  icon.classList.add('house-icon');
  return {name:'同桌小屋',icon,run:() => book.open('shop',view)};
}
function startDesk(native) {
  life = createDeskLife(deskWallet);
  duties = createDeskWork(life,deskWallet);
  window.JimiSave = createPetSave('jimi','基米',true);
  desk = startJimiDesktop({
    wallet:deskWallet, work:duties, floating:!!native, native, position:native ? .77 : undefined, roamHeight, roamLimit,
    ledges:() => living?.ledges() || [], record:life.record, roamTarget:avoidSleepingBuddy,
    lift:() => nest?.lift('cat'),
    dropped:() => nest?.dropped('cat'),
    napAfter:() => life.night() ? 24 : 60,
    idea:() => living?.catIdea(), avoid:() => life.prefs.avoid,
    economyHelp:`<h3>同桌小屋 · 小铺</h3><ul>
      <li>基米和扣嘚共用金币，新桌面有 10 枚。切换宠物可挑选不同的食物，点击「喂食」预留金币，吃到后结算。</li>
      <li>小鱼干是基米的食物，苹果是扣嘚的食物，各需 1 枚金币。在「东西」里买的家具归选中的宠物。</li></ul>
      <h3>赚金币</h3><ul>
      <li>先在「同桌小屋」的「小铺」里选一只宠物，再点「赚金币」。奖励次数按宠物分别计算。每天第一次摸头送 1 枚。基米每摸 5 次掉 1 团毛，每天最多 6 团，2 团换 1 枚。</li>
      <li>池塘金框亮起时收网，每次 2 枚，每天 3 次。陪基米逗蝴蝶满 20 秒赚 2 枚，每天 2 次。</li>
      <li>基米抓老鼠，扣嘚找面包虫。点中猎物让它们去追。每 3 只换 1 枚，抓到 1～2 只也有 1 枚，每局上限 3 枚，每天上限 6 枚。</li>
      <li>每只每天登录送 5 枚，连续登录每天多送 1 枚，最多多送 5 枚。陪伴半小时送 1 枚，每只每天最多 4 枚。钱包空了等 10 分钟能捡到 1 枚。</li>
      <li>宠物店打工每班 30 分钟，单独上班 7 枚，一起上班 15 枚。每只每天 2 班，提前下班按时间结算。</li>
      <li>出门 10 分钟带回 3～6 枚，集齐 12 件纪念品另得 20 枚。专注 25 分钟得 2 枚。出门和专注每天各可领 3 次。</li></ul>`,
    buddy:pet, album:sharedAlbum, partner:hide => companion.shop(hide), partnerBusy:() => companion?.playing,
    help:'<h3>基米和扣嘚</h3><ul><li>右键任一宠物或点它的任务栏头像，打开「游戏」可让两只贴贴、传毛线球或挨着睡。打开「表情」或「同桌相册」可以换表情。拖到高处可以悬浮，拖回任务栏就能落地。扣嘚在高处时也可以右键选「动作 → 跳到地上」。右键点纸箱边沿可选「收起来」。两只睡着时拖动不会叫醒，点一下才会醒。拖动正在使用的家具，宠物也会跟着移动。</li><li>点扣嘚摸头，攒满五颗心就会打滚。右键、长按或点右下角头像可以喂食、散步和叫醒它。小铺先选宠物，再喂食或赚金币。两只共用钱包，各有自己的奖励次数和存档。扣嘚可以找面包虫、出门觅食。右键桌面空白处，选「双宠存档」备份两只宠物和金币。右键任务栏头像可找回、隐藏或管理单宠存档。</li></ul>',
    sharedGames:playItems, bookItem,
    openShop:view => book.open('shop',view), hideShop:() => book.close(false),
    showPet:buddy => setHidden(buddy ? 'buddy':'tray', false),
    extraMenu:() => ['-', {name:'收起到托盘', run:() => setHidden('tray',true)}],
    deskMenu:to => [
      { name:'叫它们一起过来', run:() => together('hug', to) },
      { name:'叫扣嘚过来', run() { setHidden('buddy',false); companion.command('come',to); } },
      { name:'在这儿放苹果',note:deskWallet.unlimited?'无限金币':'剩 '+deskWallet.coins+' 金币',run:() => companion.command('feed',to) }, '-',
      bookItem(),
      { name:'双宠存档', note:'含金币', sub:() => saveItems(deskSave) },
      { name:'扣嘚存档',sub:() => saveItems(companion.save) }
    ],
  });
  companion = makeCompanion(native);
  deskSave = createDeskSave(JimiSave,companion.save,life);
  nest = createDeskNest(life);
  living = createDeskLiving(life,nest,native);
  book = createDeskBook(life,nest,living,native);
  duties.connect();
  if (!native) bindTrays();
  bindKoudeMenu(buddyMenu);
  pet.onkeydown = e => {
    if (e.key === 'ContextMenu' || e.key === 'F10' && e.shiftKey) {
      e.preventDefault(); buddyMenu(pet);
    } else if (['ArrowLeft','ArrowRight','Enter',' '].includes(e.key)) stopScene();
  };
  jimi.el.addEventListener('pointerdown', stopScene);
  // 精灵的透明间隙不截获左键，右击轮廓边缘仍应打开对应的宠物菜单。
  addEventListener('contextmenu', e => {
    if (e.target !== $('#wall') || hiddenPets.has('tray') || desk.away || jimi.el.classList.contains('pass')) return;
    const r = jimi.el.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top + r.height*.12 && e.clientY <= r.bottom) {
      e.preventDefault(); desk.petMenu();
    }
  },true);
  addEventListener('resize', stopScene);
  addEventListener('blur', cancelHold);
  dir = x > catMid(jimi.state) ? -1 : 1;
  // 首次见面时主动贴贴。任何操作都会取消开场，不打断玩家。
  if (!native && !reduced.matches && !readNumber('met',0,1)) {
    const greeting = setTimeout(() => {
      if (!desk.menuOpen && !unavailable(jimi.state) && !jimi.state.perch && !perch && mode === 'idle') together('hug');
    }, 1300);
    for (const event of ['pointerdown','keydown']) addEventListener(event, () => clearTimeout(greeting), { once:true });
    saveNumber('met',1);
  }
  if (!readNumber('guide',0,1)) book.tour();
  if (native) return {
    desk, companion, deskSave, hiddenPets, setHidden, buddyMenu, notice, life, book, living, duties,
    wallet:deskWallet, pet, game,
    get hunting() { return companion.playing || desk.hunting; },
  };
}

function sharedAlbum(faces) {
  const pane = document.createElement('div');
  pane.innerHTML = '<div class="album-tabs shop-nav"><button>基米</button><button>扣嘚</button></div>';
  const grids = [faces,koudeFaceGrid()];
  pane.append(...grids);
  const tabs = pane.querySelectorAll('.album-tabs button');
  tabs.forEach((button, i) => button.onclick = () => {
    grids.forEach((grid,j) => grid.hidden = i !== j);
    tabs.forEach(b => b.setAttribute('aria-pressed', button === b));
    pane.parentElement?.scrollTo(0,0);
  });
  tabs[0].click();
  return pane;
}

function koudeFaceGrid() {
  const grid = document.createElement('div');
  grid.className = 'faces koude-faces';
  koudeFaces.fill(grid, key => {
    desk.closeMenu();
    companion.emote(key);
  });
  return grid;
}

const hiddenPets = new Set();
function setHidden(id, hidden) {
  const el = id === 'tray' ? jimi.el : game;
  if (hidden && !hiddenPets.has(id) && (companion.playing || desk.hunting)) return notice('先结束游戏吧');
  if (hidden) { stopScene(); nest?.stop(); living?.stop(); hiddenPets.add(id); }
  else hiddenPets.delete(id);
  el.classList.toggle('tucked',hidden);
  $('#'+id)?.classList.toggle('tucked-icon',hidden);
}
function saveItems(save) {
  return [{name:'导入存档',icon:trayIcon('import'),run:save.upload},{name:'导出存档',icon:trayIcon('export'),run:save.download}];
}
function bindTrays() {
  const art = createPetArt();
  for (const id of ['tray','buddy']) {
    const cat = id === 'tray', name = cat ? '基米' : '扣嘚';
    const button = $('#'+id), el = cat ? jimi.el : game;
    function show() {
      setHidden(id,false); el.classList.remove('pass');
    }
    function open() {
      show();
      if (cat) desk.petMenu(); else companion.menu();
    }
    function manage() {
      const face = cat ? art.facePic('happy') : document.createElement('canvas');
      if (!cat) {
        face.width = 104; face.height = 94;
        face.getContext('2d').drawImage($('#portrait'),0,0);
      }
      const balance = deskWallet.display;
      const banner = art.make('button',{className:'tray-banner',onclick:open},
        face,art.make('b',{},name+'菜单'),art.make('span',{},art.icon('coin'),String(balance)));
      banner.setAttribute('role','menuitem');
      desk.menuAt([
        banner,
        bookItem(duties.current(cat?'jimi':'koude')?(cat?'workJimi':'workKoude'):(cat?'food':'snacks')),
        {name:'叫它回来',icon:trayIcon('recall'),run() { show(); if (cat) desk.recall(); else companion.recall(); }},
        {name:(hiddenPets.has(id)?'显示':'隐藏')+name,icon:trayIcon(hiddenPets.has(id)?'toggle':'hide'),run:() => setHidden(id,!hiddenPets.has(id))},
        '-',
        {name:'鼠标穿透',icon:trayIcon('pass'),check:el.classList.contains('pass'),run:() => el.classList.toggle('pass')},
        '-', ...saveItems(cat ? JimiSave : companion.save)
      ],button,name+'托盘菜单');
    }
    button.title = name+' · 左键打开宠物菜单，右键管理';
    let timer, held = false;
    button.onpointerdown = e => {
      held = false;
      if (e.pointerType !== 'mouse') timer = setTimeout(() => { held = true; manage(); },500);
    };
    button.onpointerup = button.onpointercancel = button.onpointerleave = () => clearTimeout(timer);
    button.oncontextmenu = e => { e.preventDefault(); clearTimeout(timer); manage(); };
    button.onclick = () => {
      if (held) { held = false; return; }
      if (hiddenPets.has(id)) { desk.closeMenu(); show(); return; }
      if (document.querySelector('.menu[aria-label="'+name+'菜单"]')) desk.closeMenu();
      else open();
    };
    button.onkeydown = e => {
      if (e.key === 'ContextMenu' || e.shiftKey && e.key === 'F10') { e.preventDefault(); manage(); }
    };
  }
}
