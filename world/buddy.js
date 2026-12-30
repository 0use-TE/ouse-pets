'use strict';

// 两只宠物用相同的养成规则和小铺，各自结算、各自存档。
function makeCompanion(native) {
  const ground = native ? 0 : 48;
  const art = createPetArt(), { make } = art;
  const stats = make('div', {className:'stats'});
  const save = createPetSave('koude','扣嘚',true);
  let now, visit, pending, staying = false, fast = false, focus = 0;
  let room = { on:{}, at:{}, sound:false };
  try {
    const saved = JSON.parse(localStorage.getItem('koude-home'));
    if (saved?.on && saved.at) room = saved;
    focus = Number(localStorage.getItem('koude-focus')) || 0;
    restoreSpot(JSON.parse(localStorage.getItem('koude-spot')));
  } catch {}
  const store = (key,value) => { try { localStorage.setItem('koude-'+key,JSON.stringify(value)); } catch {} };
  const care = createCare(s => {
    now = s;
    renderStats();
    desk.refreshShop();
  }, Date.now, 'koude-care', {collectFur:false, wallet:deskWallet});
  const working = () => duties.current('koude');
  const away = () => !!working() || care.tripLeft() !== null;
  const focusing = () => focus > Date.now();
  const catalog = createKoudeCatalog(art,atlas), snacks = catalog.foods;
  function busy() {
    if (working()) return '打工中';
    if (away()) return '外出中';
    if (journey) return '回家中';
    if (focusing()) return '专注中';
    if (pending || mode === 'eat') return '进食中';
    if (drag) return '先放下';
    if (hunt.on || desk.hunting) return '玩耍中';
    return '';
  }
  // 临时离开摆放点时把悬浮高度转成行走高度，途中和返程都不写入拖放存档。
  // 连续点几个玩具仍回到第一次出发的位置，只有再次拖动才会更换原位。
  let anchor=null, returning=false;
  function visitToy() {
    anchor ??= {at:x/w, perch, rise};
    returning=false;
    rise=goalRise=base-feetY()+dropHeight;
    dropHeight=dropSpeed=perch=0;
  }
  function backToSpot() {
    if (!anchor || returning || busy() || scene || visit || home.chasing) return false;
    anchor.resumeSleep=mode==='sleep';
    returning=true;
    go(anchor.at*w,'walk',Math.min(anchor.perch+anchor.rise,Math.max(0,base-size*.9)));
    return true;
  }
  function finishReturn() {
    x=goal=bound(anchor.at*w);
    perch=anchor.perch;
    rise=goalRise=anchor.rise;
    const sleep=anchor.resumeSleep;
    anchor=null;
    returning=false;
    if (sleep) nap(); else change('front');
  }
  function restoreRoute() {
    if (!returning) return;
    goal=bound(anchor.at*w);
    goalRise=Math.min(anchor.perch+anchor.rise,Math.max(0,base-size*.9));
  }
  addEventListener('resize',restoreRoute);
  function stop() {
    returning=false;
    stopScene();
    home.stop();
    visit = null;
    fast = false;
  }
  function command(key, to, height) {
    if (busy()) return notice('扣嘚 · '+busy());
    stop();
    if (key === 'feed') { const reason = feed(snacks[0],to,height); if (reason) notice(reason); return; }
    if (key === 'jump' || key === 'come') {
      // 主动下地会替换原来的悬浮点，不能再被家具或旧返程带回去。
      anchor=null;
      home.lift();
      nest.lift('buddy');
      if (key === 'jump') {
        act('jump');
        store('spot',{x:x/w,up:0});
        return;
      }
      descend();
      go(to);
      marker.hidden=false;
      return;
    }
    if (key === 'run') { fast = true; act('walk'); return; }
    act(key);
  }
  function emote(key) {
    const reason = busy();
    if (reason) return notice('扣嘚 · '+reason);
    if (hiddenPets.has('buddy')) setHidden('buddy',false);
    stop();
    showKoudeFace(key);
  }
  function feed(f, to, height) {
    if (busy()) return busy();
    if (now.full > 95 && !f.treat) return '已吃饱';
    if (!care.order(f.price)) return '金币不足';
    stop();
    pending = f;
    if (perch || height != null) visitToy();
    if (to == null) act('feed', f.key);
    else {
      food.innerHTML = icon(f.key);
      let side=to>=x?1:-1;
      if (to-side*size*.52!==bound(to-side*size*.52)) side=-side;
      go(to-side*size*.52,'feed',height);dir=side;positionFood();
    }
    return '';
  }
  function event(next) {
    game.toggleAttribute('data-carried',next==='held');
    if (next!=='walk') returning=false;
    if (pending && next !== 'feed') {
      const f = pending; pending = null;
      if (next === 'eat') { care.on('eat',f); life.record('snackBuddy'); }
      else care.refund();
    }
    if (next === 'pat' && !scene) {
      const before = now.fish;
      care.on('pat');
      if (now.fish > before) notice('扣嘚 · 今日摸头 +1 金币');
    }
    if (next !== 'walk') fast = false;
  }

  // 家具用基米的精灵坐标，扣嘚的位置用脚底中心。这里统一转换。
  const scale = () => size/213;
  function ride(mid,height) {
    if (drag || journey || away() || pending || visit || hunt.on) return false;
    x=goal=bound(mid);
    rise=goalRise=height;
    perch=dropHeight=dropSpeed=0;
    actor.style.left=shadow.style.left=x+'px';
    actor.style.top=shadow.style.top=feetY()+'px';
    return true;
  }
  const home = createHome({
    ground, layer:2147483001, roamLimit,
    onMenu: el => desk.thingMenu(el,home,putAway),
    pet:{
      el:game,
      get state() {
        return { x:x-121*scale(),perch,rise,scale:scale(),act:mode === 'sleep' ? 'doze' : mode,
          gone:away(), food:!!pending, play:hunt.on };
      },
      visit(v) {
        if (busy() || scene) return false;
        visitToy();
        visit = v; go(v.x + 121*scale(),'walk',v.rise); return true;
      },
      descend() {
        // 被直接放进箱子的睡宠没有返程，收起箱子后也要落地。
        if (anchor) backToSpot();
        else if (!perch && !busy()) descend();
      },
      cancelVisit(v) {
        if (visit!==v) return false;
        visit=null;
        if (mode==='walk') change('front');
        return true;
      },
      retarget(left,height,route) {
        if (!visit || (route && route!==visit)) return;
        goal=bound(left+121*scale());
        if (height!=null) goalRise=height;
        dir=goal>=x?1:-1;
      },
      ride(left,height) { return ride(left+121*scale(),height); },
      after(fn) { fn(); },
      set cushion(on) { game.classList.toggle('cushion',on); },
      nap() { change('sleep'); }, steps() { change('sniff'); }, do() { change('idle'); }
    },
    onMove(k,at,up) { room.at[k]=at; (room.up??={})[k]=up; store('home',room); },
    onUse(k) { if (k === 'caught') { care.on('play'); change('roll'); } }
  });
  function putAway(key) {
    room.on[key] = false;
    store('home',room);
    home.hide(key);
  }
  function furniture([key,,price]) {
    if (room.on[key]) return putAway(key);
    if (busy()) return notice('扣嘚 · '+busy());
    if (!care.get(key,price)) return notice('扣嘚还差 '+(price-now.fish)+' 金币');
    stop();
    room.on[key] = true;
    store('home',room);
    home.show(key,room.at[key],room.up?.[key]); home.use(key,true);
  }

  let prey = [], caught;
  const hunt = createHunt({
    ground, places:() => [], hint:'点面包虫！', verb:'找到', unit:'条',
    draw:() => tile('worm'),
    cat:{
      start(fn) { stop(); visitToy(); caught = fn; change('front'); return true; },
      mid:() => x, prey(m) { prey.push(m); },
      end() { prey = []; change('front'); }
    },
    onEnd(n) { if (n) life.record('huntBuddy'); const r = care.prize(n); notice('扣嘚找到 '+n+' 条面包虫，获得 '+r.fish+' 金币'); }
  });
  // trip 负责十分钟的计时，journey 只负责走出和走回屏幕。手动悬浮的位置不改。
  let journey=null;
  let from=x/w;
  if (working()) from=working().koude;
  else if (away()) {
    try {
      const route=JSON.parse(localStorage.getItem('koude-route'));
      if (route?.until===now.trip && Number.isFinite(route.from) && route.from>=0 && route.from<=1)
        from=route.from;
    } catch {}
  }
  const outside=()=>from<.5 ? -size*.65 : w+size*.65;
  function showTrip() {
    const out=away();
    game.hidden=out && !journey;
    if (journey || out) game.dataset.trip=journey ? journey.out?'going':'back' : 'away';
    else delete game.dataset.trip;
    $('#buddy')?.classList.toggle('away',out);
    if (!native) $('#buddy').title = working() ? '扣嘚在宠物店打工' : out ? '扣嘚出门觅食了' : '扣嘚';
  }
  function aimTrip() {
    if (!journey) return;
    goal=journey.out ? outside() : bound(from*w);
    goalRise=rise;
    dir=goal>=x?1:-1;
  }
  addEventListener('resize',aimTrip);
  function travel(out,message='') {
    if (out) {
      living.stop(); nest.stop();
      if (hiddenPets.has('buddy')) setHidden('buddy',false);
      from=x/w;
      if (!working()) store('route',{until:now.trip,from});
    } else {
      // 半途召回时从当前位置掉头。已经离开才从屏幕外进来。
      if (game.hidden) x=outside();
      try { localStorage.removeItem('koude-route'); } catch {}
    }
    journey={out,message};
    aimTrip();
    change('walk');
    actor.style.left=shadow.style.left=x+'px';
    showTrip();
  }
  function arrived() {
    if (returning) { finishReturn(); return true; }
    if (!journey) return false;
    const {out,message}=journey;
    journey=null;
    showTrip();
    if (out) x=goal=bound(from*w);
    change(message?'roll':'front');
    if (message) notice(message);
    return true;
  }
  function recall() {
    if (working()) return duties.recall('koude');
    if (away()) {
      if (!care.tripLeft()) return check();
      care.recall();
      return travel(false);
    }
    if (journey) return;
    if (focusing()) return notice('扣嘚在陪你专注');
    command('come',w/2);
  }
  function endFocus(done) {
    focus = 0; store('focus',0); change('front');
    if (done) life.record('focusBuddy');
    if (done) notice('扣嘚 · 专注完成，获得 '+care.focusDone()+' 金币');
  }
  function task(key) {
    if (key === 'fur' && now.fur >= care.FUR.swap) return care.swap() ? '+1 金币' : '毛团不足';
    if (!['pat','hunt','trip','focus'].includes(key)) return '没有这个任务';
    if (busy()) return busy();
    stop();
    if (key === 'pat') {
      const fish = now.fish;
      act('pat'); return now.fish > fish ? '+1 金币' : '';
    }
    if (key === 'trip') {
      const result = care.leave();
      if (result !== 'ok') return result === 'hungry' ? '先喂食' : '今天出门次数已用完';
      travel(true);
    }
    if (key === 'focus') {
      focus = Date.now()+25*60000; store('focus',focus); change('sleep');
    }
    if (key === 'hunt') hunt.start();
    return '';
  }
  function runTask(key) { const message = task(key); if (message) notice('扣嘚 · '+message); }
  function check() {
    if (working()) return;
    if (care.tripLeft() === 0) {
      const before = deskWallet.coins;
      care.comeHome();
      life.record('tripBuddy');
      const gift = care.souvenir(JIMI_THINGS.keep.map(item => item.key));
      travel(false,'扣嘚带回 '+(deskWallet.coins-before)+' 金币'+(gift?.fresh ? '和一件纪念品' : ''));
    }
    if (away()) return;
    if (focus && !focusing()) endFocus(true);
    const gift = care.gift();
    if (gift) notice('扣嘚 · 收到 '+gift.n+' 金币');
  }
  // 布置时会读取宠物的活动状态，等捕猎和外出状态就绪再恢复。
  for (const k of ['bed','box','ball']) if (room.on[k] && now.own[k]) home.show(k,room.at[k],room.up?.[k]);
  showTrip(); check(); setInterval(check,1000);
  if (focusing()) change('sleep');

  function update(dt) {
    if (journey) return false;
    if (game.hasAttribute('data-riding')) return true;
    if (away() || focusing()) return true;
    if (visit && Math.hypot(goal-x,goalRise-rise)<1) {
      const v = visit; visit = null; change('front'); v.then(); return true;
    }
    if (hunt.on) {
      const target = prey[0];
      if (!target) return true;
      const dest = bound(target.x);
      if (Math.hypot(dest-x,rise)<2) {
        if (prey.length) caught(prey.shift());
        if (mode !== 'sniff') change('sniff');
        return true;
      }
      if (mode !== 'walk') go(dest,'walk',0);
      else { goal = dest; goalRise=0; dir = goal>x ? 1 : -1; }
      return false;
    }
    if (returning) return false;
    if (anchor && !nest.busy && !living.activity && !scene &&
        (mode==='idle' || mode==='front') && backToSpot()) return false;
    if (!scene && (staying || home.inside)) {
      // 关掉自行走动，仍允许正脸、嗅闻结束并回到待机循环。
      return mode === 'idle';
    }
    return null;
  }
  function shop(hide) {
    return {
      care, ...catalog,
      state:() => ({...now,work:!!working(),out:away(),focus:focusing(),busy:busy()}),
      serve(f) {
        const reason = feed(f);
        if (reason) return reason;
        if (native || w<640 || h<550) hide();
        return now.unlimited ? '' : '−'+f.price+' 金币';
      },
      act(key) {
        const msg = task(key);
        if (!msg && !['pat','fur'].includes(key)) hide();
        return msg;
      }
    };
  }
  function snapshot() {
    const { DAILY, FUR, TRIP, PRIZE, meal } = care;
    return { state:{...now,out:away(),focus:focusing(),busy:busy()},
      rules:{ DAILY, FUR, TRIP, PRIZE, meal }, remaining:care.remaining(), trips:care.tripsLeft() };
  }
  function renderStats() {
    desk.renderStats(stats,'扣嘚',now);
    const hearts = make('span',{ className:'hearts' });
    hearts.innerHTML = icon('heart').repeat(likes)+icon('empty').repeat(5-likes);
    hearts.setAttribute('aria-label','开心值 '+likes+' / 5');
    stats.firstChild.insertBefore(hearts,stats.firstChild.lastChild);
  }
  function menu() {
    if (drag?.dragging) return;
    renderStats();
    const show = items => desk.menuAt(items,pet,'扣嘚菜单',true);
    if (working()) return desk.menuAt(duties.menu('koude'),native ? pet : $('#buddy'),'扣嘚菜单');
    if (away()) return desk.menuAt([
      make('div',{className:'stats'},make('strong',{},'扣嘚出门觅食了'),'大约 '+Math.ceil(care.tripLeft()/60000)+' 分钟后回来'),
      bookItem('buddyEarn'),
      { name:'叫它回来',note:'没有收获',run:recall }
    ],native ? pet : $('#buddy'),'扣嘚菜单');
    const action = (name,key) => ({name,run:() => command(key)});
    const remaining = care.remaining();
    show([stats,'-',
      ...(now.fur >= care.FUR.swap ? [{name:'兑换旧毛团',note:now.fur+' 团',run:() => runTask('fur')}] : []),
      ...(hunt.on ? [{ name:'结束找虫子',run:() => hunt.stop(false) }, '-'] : []),
      { name:'喂苹果',icon:tile('apple'),note:now.unlimited?'无限金币':'剩 '+now.fish+' 金币',run() {
        const reason = feed(snacks[0]); if (reason) notice(reason);
      } },
      bookItem('snacks'),
      { name:'动作',sub:() => [
        action('摸摸头','pat'),'-',action('打个滚','roll'),action('散步','walk'),action('跑一跑','run'),
        ...(perch || rise ? [action('跳到地上','jump')] : []),
        action('探头','sniff'),action(mode==='flat'?'站起来':'趴平','flat'),action(mode==='sleep'?'叫醒':'打瞌睡','sleep'),'-',
        { name:focusing()?'结束专注':'陪我专注',note:focusing()?'剩 '+Math.ceil((focus-Date.now())/60000)+' 分钟':'25 分钟',
          run:() => focusing()?endFocus(false):runTask('focus') },
        { name:'出声',check:sound,run() {
          sound = room.sound = !sound; store('home',room);
          if (sound) { audio ??= new AudioContext(); audio.resume(); sfx(); }
        } },
        { name:'待着别动',check:staying,run() {
          staying = !staying;
          if (staying && !busy()) { stop(); if (mode !== 'idle') change('idle'); }
        } }
      ] },
      { name:'表情',wide:true,sub:() => [koudeFaceGrid()] },
      { name:'东西',sub:() => desk.goodsMenu(now,room,furniture) },
      { name:'游戏',sub:() => [
        {name:'找面包虫',note:'10 秒',run:() => runTask('hunt')},
        {name:'池塘捞鱼',note:'剩 '+remaining.pond+' 次',run:() => desk.openShop('buddyEarn')},
        {name:'出门觅食',note:'还能去 '+care.tripsLeft()+' 次',run:() => runTask('trip')},
        '-', ...playItems()
      ] }, '-',
      { name:'收起到托盘',run:() => setHidden('buddy',true) }
    ]);
  }
  sound = !!room.sound;
  addEventListener('pointerdown',() => {
    if (sound && !audio) { audio = new AudioContext(); audio.resume(); }
  });
  return { event, update, arrived, shop, snapshot, portrait:catalog.facePic, menu, recall, command, emote, save, busy, stop, away,
    beginShift() { stop(); travel(true); },
    endShift(result,start) {
      care.finishShift(result);
      from=start;
      travel(false);
    },
    visitToy, backToSpot, ride, lift:home.lift, toyIdea:()=>home.idea(),
    get visitingToy() { return !!anchor; },
    get staying() { return staying; },
    get occupied() { return !!anchor || !!visit || home.chasing || !!home.inside; },
    get fish() { return now.fish; }, get playing() { return hunt.on; },
    get traveling() { return !!journey; },
    get speed() { return journey ? 1.65 : hunt.on ? 5 : fast ? 2.4 : 1; },
    dropped() { anchor=null; returning=false; store('spot',{x:x/w,up:perch}); return home.dropped(); }
  };
}

function tile(name) {
  const el = document.createElement('span');
  el.className = 'buddy-icon';
  el.innerHTML = icon(name);
  return el;
}
// 扣嘚的食物、头像和每日任务。
function createKoudeCatalog(art,atlas) {
  const {make} = art;
  const snacks = [
    ['apple','苹果',1,25,6,3,'eat'],
    ['egg','鸡蛋',2,45,9,4,'front'],
    ['worm','面包虫',3,12,22,8,'pat',true],
    ['blueberry','蓝莓',3,8,15,12,'sniff',true],
    ['chicken','鸡腿',4,65,12,7,'idle'],
    ['pumpkin','南瓜盅',5,50,25,14,'pat'],
  ].map(([key,name,price,full,mood,bond,face,treat=false]) => ({
    key,name,price,face,gain:{full,mood,bond},treat,icon:() => tile(key)
  }));
  function portrait(key) {
    const c = make('canvas',{width:112,height:90});
    const [sx,sy,sw,sh] = window.koudeFrames[key];
    const scale = Math.min(110/sw,88/sh);
    const draw = () => c.getContext('2d').drawImage(atlas,sx,sy,sw,sh,(112-sw*scale)/2,90-sh*scale,sw*scale,sh*scale);
    if (atlas.naturalWidth) draw(); else atlas.addEventListener('load',draw,{once:true});
    return c;
  }
  return {
      foods:snacks, facePic:portrait,
      jobs:[
        ['pat','摸头','',portrait('front')], ['hunt','找面包虫','10秒',tile('worm')],
        ['trip','觅食','10分钟',tile('steps')], ['focus','专注','25分钟',art.icon('clock')]
      ],
  };
}
