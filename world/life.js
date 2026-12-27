'use strict';

// 只保存本地游戏事件。日记与相册用固定的事件编号还原，不接受存档中的图片或 HTML。
window.createDeskLife = function (wallet, clock = Date.now, storage) {
  const name = 'desk-life', limit = 120, daily = 6;
  // 旧日记和存档仍可读取，已下架的小游戏不再创建新记录。
  const history = {
    fish:['基米钓鱼','条'], roll:['扣嘚滚滚','个'], hide:['捉迷藏','只'],
    dig:['同桌寻宝','个'], race:['双宠接力','棒'],
  };
  const furniture = {
    bowl: ['双拼饭碗', 0, .37],
    post: ['磨爪柱', 5, .075],
    bedroll: ['栗子睡袋', 6, .758],
    tree: ['猫爬架', 12, .22],
    wheel: ['小跑轮', 10, .915],
    mat: ['双人软垫', 15, .56],
  };
  const events = {
    day:'新的一天，两个小同桌到齐了', first:'基米和扣嘚有了第一本日记',
    hug:'基米和扣嘚碰了碰鼻尖', ball:'一团毛线球，来回传了四次', nap:'两只挨在一起睡着了',
    peek:'基米悄悄凑近，听扣嘚打小呼噜', chase:'扣嘚在前面跑，基米追了上来',
    shy:'扣嘚一缩，基米吓得跳了一步', watch:'两只坐在一起看风景',
    snackCat:'基米吃饱了一点', snackBuddy:'扣嘚吃饱了一点',
    shiftCat:'基米在宠物店当了迎宾员',shiftBuddy:'扣嘚给宠物店理好了货',shiftPair:'基米和扣嘚一起看店下班了',
    earlyCat:'基米提前下班了',earlyBuddy:'扣嘚提前下班了',earlyPair:'两只一起提前下班了',
    tripCat:'基米带着收获回来了', tripBuddy:'扣嘚觅食回来了',
    focusCat:'基米陪你专注了 25 分钟', focusBuddy:'扣嘚陪你专注了 25 分钟',
    huntCat:'基米抓到了老鼠', huntBuddy:'扣嘚找到了面包虫',
    tease:'基米追着蝴蝶跑了一圈', edge:'基米跳上了窗沿',
    bowl:'小鼻子凑到双拼饭碗边', post:'基米在磨爪柱上挠了挠',
    bedroll:'扣嘚钻进了栗子睡袋', tree:'基米爬上了瞭望台',
    wheel:'扣嘚把小跑轮踩得飞快', mat:'两只在双人软垫上安了家',
    ...Object.fromEntries(Object.entries(history).map(([id, g]) => [id, g[0]])),
  };
  const settings = {range:'lower', social:true, avoid:true, edges:true, rhythm:true,
    fullscreen:true, travel:false, useHome:true, reminders:true};
  const badges = [
    ['meet','初次贴贴','让它们贴贴一次',s => s.counts.hug],
    ['catch','毛线搭档','传完一局毛线球',s => s.counts.ball],
    ['dream','同一个梦','挨着睡一次',s => s.counts.nap || s.counts.mat],
    ['nest','安家啦','用过 3 种小窝家具',s => Object.keys(furniture).filter(k => s.counts[k]).length >= 3],
    ['pair','形影不离','攒到 20 点默契',s => s.bond >= 20],
    ['focus','安静陪伴','陪你完成一次专注',s => s.counts.focusCat || s.counts.focusBuddy],
    ['picnic','两份晚餐','给两只都喂过食',s => s.counts.snackCat && s.counts.snackBuddy],
    ['sport','全能选手','抓老鼠、找面包虫、逗蝴蝶各一次',s => s.counts.huntCat && s.counts.huntBuddy && s.counts.tease],
    ['week','一周同桌','累计相伴 7 天',s => s.days >= 7],
    ['month','长久的朋友','累计相伴 30 天',s => s.days >= 30],
  ];
  const together = ['hug','ball','nap','peek','chase','shy','watch','mat','shiftPair'];
  const localDay = t => {
    const d = new Date(t);
    return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
  };
  const fresh = () => ({version:1, days:0, last:0, bond:0, earned:0, counts:{}, best:{},
    log:[], badges:{}, room:{}, prefs:{...settings},
    reminders:{bedtime:0,morning:0,wish:0,stretch:0}});
  function validate(data) {
    const invalid = () => { throw new Error('同桌日记格式不正确'); };
    const number = (n, max=1e9) => {
      if (!Number.isSafeInteger(n) || n < 0 || n > max) invalid();
      return n;
    };
    if (data?.version !== 1 || !Array.isArray(data.log) || data.log.length > limit) invalid();
    const s = fresh();
    s.days = number(data.days); s.last = number(data.last,99991231);
    s.bond = number(data.bond,100); s.earned = number(data.earned,daily);
    for (const k of Object.keys(settings)) {
      const v = data.prefs?.[k] ?? settings[k];
      if (k === 'range' ? !['lower','desk','bar'].includes(v) : typeof v !== 'boolean') invalid();
      s.prefs[k] = v;
    }
    for (const k of Object.keys(s.reminders)) s.reminders[k]=number(data.reminders?.[k] ?? 0,864e13);
    for (const k of Object.keys(furniture)) {
      const item = data.room?.[k];
      if (!item) continue;
      if (typeof item.on !== 'boolean' || !Number.isFinite(item.x) || item.x < 0 || item.x > 1) invalid();
      const up = item.up === undefined ? 0 : item.up;
      if (!Number.isFinite(up) || up < 0 || up > 1) invalid();
      s.room[k] = {on:item.on,x:item.x,up};
    }
    for (const k of Object.keys(events)) if (data.counts?.[k] != null) s.counts[k] = number(data.counts[k]);
    for (const k of Object.keys(history)) if (data.best?.[k] != null) s.best[k] = number(data.best[k],999);
    for (const [k] of badges) if (data.badges?.[k] != null) s.badges[k] = number(data.badges[k],864e13);
    s.log = data.log.map(row => {
      if (!Object.hasOwn(events,row?.id)) invalid();
      return {id:row.id, t:number(row.t,864e13), score:number(row.score,999), coins:number(row.coins,/^(shift|early)/.test(row.id)?17:daily)};
    });
    return s;
  }
  let state = fresh();
  try {
    storage ??= window.localStorage;
    const old = JSON.parse(storage.getItem(name));
    if (old) state = validate(old);
  } catch {}
  const {room, prefs} = state;
  const listeners = new Set();
  function save() {
    try { storage.setItem(name,JSON.stringify(state)); } catch {}
    for (const fn of listeners) fn();
  }
  function append(id) {
    const t = clock();
    state.counts[id] = 1 + (state.counts[id] || 0);
    if (together.includes(id)) state.bond = Math.min(100,state.bond+1);
    state.log.unshift({id,t,score:0,coins:0});
    if (state.log.length > limit) state.log.length = limit;
    for (const [k,,,test] of badges) if (!state.badges[k] && test(state)) state.badges[k] = t;
  }
  function today() {
    const day = localDay(clock());
    if (state.last === day) return;
    state.last = day;
    state.days++;
    state.earned = 0;
    append(state.days > 1 ? 'day' : 'first');
    save();
  }
  function record(id) {
    if (!Object.hasOwn(events,id) || Object.hasOwn(history,id)) return;
    today();
    append(id);
    save();
  }
  // 下班和小游戏历史使用不同的奖励规则。工资已由共用钱包结算，这里只记账。
  const shiftNotes=['',' · 收到小费',' · 吃了员工餐',' · 偷打了个盹'];
  function recordShift({team,pay,complete,bonus}) {
    today();
    append((complete?'shift':'early')+({both:'Pair',jimi:'Cat',koude:'Buddy'})[team]);
    state.log[0].coins=pay;
    state.log[0].score=['regular','tip','meal','nap'].indexOf(bonus);
    save();
  }
  // 以本地早上六点分隔两晚，避免跨零点、重新启动后重复催睡。
  function reminder(activeSeconds) {
    if (!prefs.reminders || activeSeconds<90) return;
    const t=clock(), date=new Date(t), hour=date.getHours();
    const key=hour>=23 || hour<6 ? 'bedtime' :
      hour>=7 && hour<10 ? 'morning' :
      hour===11 && date.getMinutes()===11 ? 'wish' :
      hour>=10 && hour<20 && activeSeconds>=4500 ? 'stretch' : null;
    if (!key) return;
    const day=n=>{
      const d=new Date(n);
      if (d.getHours()<6) d.setDate(d.getDate()-1);
      return localDay(d);
    };
    const hints=state.reminders;
    if (day(hints[key])===day(t) || t-Math.max(...Object.values(hints))<3*3600000) return;
    hints[key]=t;
    save();
    return key;
  }
  function place(k, spot) {
    if (!Object.hasOwn(furniture,k)) return false;
    const [,price,x] = furniture[k];
    if (spot && ![spot.x,spot.up].every(v=>Number.isFinite(v) && v>=0 && v<=1)) return false;
    if (!room[k] && price && !wallet.spend(price)) return false;
    if (spot) room[k] = {on:true,x:spot.x,up:spot.up};
    else if (!room[k]) room[k] = {on:true,x,up:0};
    else room[k].on = !room[k].on;
    save();
    return true;
  }
  today();
  return {name, state, prefs, room, events, history, furniture, badges, validate,
    save, today, record, recordShift, shiftNotes, place, reminder,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    night:() => prefs.rhythm && (new Date(clock()).getHours() >= 20 || new Date(clock()).getHours() < 7),
  };
};
