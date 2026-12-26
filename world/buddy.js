'use strict';

// 两只宠物用相同的养成规则和小铺，各自结算、各自存档。
function makeCompanion() {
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
  const away = () => care.tripLeft() !== null;
  const focusing = () => focus > Date.now();
  const snacks = [
    ['apple','苹果',1,25,6,3,'eat'], ['egg','鸡蛋',2,45,9,4,'front'], ['worm','面包虫',3,12,22,8,'pat']
  ].map(([key,name,price,full,mood,bond,face]) => ({
    key,name,price,face,gain:{full,mood,bond},treat:key==='worm',icon:() => tile(key)
  }));
  function portrait(key) {
    const c = make('canvas',{width:112,height:90});
    const [sx,sy,sw,sh] = frames[key];
    const scale = Math.min(110/sw,88/sh);
    const draw = () => c.getContext('2d').drawImage(atlas,sx,sy,sw,sh,(112-sw*scale)/2,90-sh*scale,sw*scale,sh*scale);
    if (atlas.naturalWidth) draw(); else atlas.addEventListener('load',draw,{once:true});
    return c;
  }
  function busy() {
    if (away()) return '外出中';
    if (focusing()) return '专注中';
    if (pending || mode === 'eat') return '进食中';
    if (drag) return '先放下';
    if (hunt.on || desk.hunting) return '玩耍中';
    return '';
  }
  function stop() {
    stopScene();
    home.stop();
    visit = null;
    fast = false;
  }
  function command(key, to) {
    if (busy()) return notice('扣嘚 · '+busy());
    stop();
    if (key === 'feed') { const reason = feed(snacks[0],to); if (reason) notice(reason); return; }
    if (key === 'come') { go(to); marker.hidden = false; return; }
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
  function feed(f, to) {
    if (busy()) return busy();
    if (now.full > 95 && !f.treat) return '已吃饱';
    if (!care.order(f.price)) return '金币不足';
    stop();
    pending = f;
    if (to == null) act('feed', f.key);
    else {
      food.innerHTML = icon(f.key);
      const side = to >= x ? 1 : -1;
      go(to-side*size*.52,'feed'); dir = side; positionFood();
    }
    return '';
  }
  function event(next) {
    if (pending && next !== 'feed') {
      const f = pending; pending = null;
      if (next === 'eat') care.on('eat',f);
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
  const home = createHome({
    ground:48, layer:2147483001,
    pet:{
      get state() {
        return { x:x-121*scale(),perch,scale:scale(),act:mode === 'sleep' ? 'doze' : mode,
          gone:away(), food:!!pending, play:hunt.on };
      },
      visit(v) {
        if (busy() || scene) return false;
        descend(); visit = v; go(v.x + 121*scale()); return true;
      },
      retarget(left) { if (visit) goal = bound(left + 121*scale()); },
      after(fn) { fn(); },
      nap() { change('sleep'); }, steps() { change('sniff'); }, do() { change('idle'); }
    },
    onMove(k,at) { room.at[k] = at; store('home',room); },
    onUse(k) { if (k === 'caught') { care.on('play'); change('roll'); } }
  });
  for (const k of ['bed','box','ball']) if (room.on[k] && now.own[k]) home.show(k,room.at[k]);
  function furniture([key,,price]) {
    if (busy()) return notice('扣嘚 · '+busy());
    if (!care.get(key,price)) return notice('扣嘚还差 '+(price-now.fish)+' 金币');
    stop();
    room.on[key] = !room.on[key];
    store('home',room);
    if (!room.on[key]) return home.hide(key);
    home.show(key,room.at[key]); home.use(key,true);
  }

  let prey = [], caught, origin;
  const hunt = createHunt({
    ground:48, places:() => [], hint:'点面包虫！', verb:'找到', unit:'条',
    draw:() => tile('worm'),
    cat:{
      start(fn) { stop(); origin = {x,perch}; descend(); caught = fn; change('front'); return true; },
      mid:() => x, prey(m) { prey.push(m); },
      end() { prey = []; go(origin.x); visit = {then(){ perch=origin.perch; }}; }
    },
    onEnd(n) { const r = care.prize(n); notice('扣嘚找到 '+n+' 条面包虫，获得 '+r.fish+' 金币'); }
  });
  function showTrip() {
    game.hidden = away();
    $('#buddy').classList.toggle('away',away());
    $('#buddy').title = away() ? '扣嘚出门觅食了' : '扣嘚';
  }
  function recall() {
    if (away()) { care.recall(); showTrip(); }
    if (focusing()) return notice('扣嘚在陪你专注');
    if (!busy()) descend();
    command('come',w/2);
  }
  function endFocus(done) {
    focus = 0; store('focus',0); change('front');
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
      showTrip();
    }
    if (key === 'focus') {
      focus = Date.now()+25*60000; store('focus',focus); change('sleep');
    }
    if (key === 'hunt') hunt.start();
    return '';
  }
  function runTask(key) { const message = task(key); if (message) notice('扣嘚 · '+message); }
  function check() {
    if (care.tripLeft() === 0) {
      const before = deskWallet.coins;
      care.comeHome();
      const gift = care.souvenir(JIMI_THINGS.keep.map(item => item.key));
      showTrip(); change('roll');
      notice('扣嘚带回 '+(deskWallet.coins-before)+' 金币'+(gift?.fresh ? '和一件纪念品' : ''));
    }
    if (away()) return;
    if (focus && !focusing()) endFocus(true);
    const gift = care.gift();
    if (gift) notice('扣嘚 · 收到 '+gift.n+' 金币');
  }
  showTrip(); check(); setInterval(check,1000);
  if (focusing()) change('sleep');

  function update(dt) {
    if (away() || focusing()) return true;
    if (visit && Math.abs(goal-x)<1) {
      const v = visit; visit = null; change('front'); v.then(); return true;
    }
    if (hunt.on) {
      const target = prey[0];
      if (!target) return true;
      const dest = bound(target.x);
      if (Math.abs(dest-x)<2) {
        if (prey.length) caught(prey.shift());
        if (mode !== 'sniff') change('sniff');
        return true;
      }
      if (mode !== 'walk') go(dest);
      else { goal = dest; dir = goal>x ? 1 : -1; }
      return false;
    }
    if (!scene && (staying || home.inside)) {
      // 关掉自行走动，仍允许正脸、嗅闻结束并回到待机循环。
      return mode === 'idle';
    }
    return null;
  }
  function shop(hide) {
    return {
      care, foods:snacks, facePic:portrait,
      jobs:[
        ['pat','摸头','',portrait('front')], ['hunt','找面包虫','10秒',tile('worm')],
        ['trip','觅食','10分钟',tile('steps')], ['focus','专注','25分钟',art.icon('clock')]
      ],
      state:() => ({...now,out:away(),focus:focusing(),busy:busy()}),
      serve(f) {
        const reason = feed(f);
        if (reason) return reason;
        if (w<640 || h<550) hide();
        return '−'+f.price+' 金币';
      },
      act(key) {
        const msg = task(key);
        if (!msg && !['pat','fur'].includes(key)) hide();
        return msg;
      }
    };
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
    if (away()) return desk.menuAt([
      make('div',{className:'stats'},make('strong',{},'扣嘚出门觅食了'),'大约 '+Math.ceil(care.tripLeft()/60000)+' 分钟后回来'),
      { name:'小铺',icon:art.icon('shop'),run:() => desk.openShop('buddyEarn') },
      { name:'叫它回来',note:'没有收获',run:recall }
    ],$('#buddy'),'扣嘚菜单');
    const action = (name,key) => ({name,run:() => command(key)});
    const remaining = care.remaining();
    show([stats,'-',
      ...(now.fur >= care.FUR.swap ? [{name:'兑换旧毛团',note:now.fur+' 团',run:() => runTask('fur')}] : []),
      ...(hunt.on ? [{ name:'结束找虫子',run:() => hunt.stop(false) }, '-'] : []),
      { name:'喂苹果',icon:tile('apple'),note:'剩 '+now.fish+' 金币',run() {
        const reason = feed(snacks[0]); if (reason) notice(reason);
      } },
      { name:'小铺',icon:art.icon('shop'),note:'赚金币',run:() => desk.openShop('snacks') },
      { name:'动作',sub:() => [
        action('摸摸头','pat'),'-',action('打个滚','roll'),action('散步','walk'),action('跑一跑','run'),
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
  return { event, update, shop, menu, recall, command, emote, save, busy, stop, away,
    get fish() { return now.fish; }, get playing() { return hunt.on; },
    get speed() { return hunt.on ? 5 : fast ? 2.4 : 1; },
    dropped() { store('spot',{x:x/w,up:perch}); home.dropped(); }
  };
}
