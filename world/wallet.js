'use strict';

// 只有双宠桌面创建这个钱包。持久化总额，未吃到的食物只在当前页面预留。
function createDeskWallet() {
  const key = 'desk-wallet';
  const read = name => {
    try { return JSON.parse(localStorage.getItem(name)); } catch { return null; }
  };
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  function legacy(name) {
    const s = read(name+'-care');
    return (valid(s?.fish) ? s.fish : 5) + (valid(s?.order) && s.order <= 100 ? s.order : 0);
  }
  const saved=read(key);
  let total = saved?.coins, work;
  try { work=petShopShifts.validate(saved?.work); } catch { work=petShopShifts.validate(); }
  // 开发者模式只免除新消费。奖励和存档始终使用实际余额。
  const modeKey = 'desk-unlimited';
  let unlimited = read(modeKey) === true;
  const orders = new Map();
  function write(coins, schedule=work) {
    if (!valid(coins)) throw new RangeError('金币余额无效');
    total = coins;
    work = schedule;
    try { localStorage.setItem(key,JSON.stringify({version:1, coins, work})); } catch {}
  }
  if (!valid(total)) write(legacy('jimi')+legacy('koude'));
  function available() {
    let n = total;
    for (const price of orders.values()) n -= price;
    return n;
  }
  const listeners = new Set();
  function notify() {
    for (const fn of listeners) fn(wallet.display);
  }
  const wallet = {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get display() { return unlimited ? '∞' : available(); },
    get unlimited() { return unlimited; },
    setUnlimited(code) {
      if (code !== false && (typeof code !== 'string' || code.trim().toUpperCase() !== 'OUSE888')) return false;
      unlimited = code !== false;
      try { localStorage.setItem(modeKey, JSON.stringify(unlimited)); } catch {}
      notify();
      return true;
    },
    get coins() { return available(); },
    get total() { return total; },
    get work() { return work; },
    updateWork(next, pay=0) {
      write(total+pay,next);
      notify();
    },
    earn(n) {
      if (valid(n) && n) { write(total+n); notify(); }
    },
    spend(n) {
      if (!valid(n)) return false;
      if (unlimited) return true;
      if (n > available()) return false;
      write(total-n);
      notify();
      return true;
    },
    reserve(owner,price) {
      if (!valid(price) || !price || orders.has(owner) || (!unlimited && price > available())) return false;
      // 下单时锁定实际价格，切换模式后进食或取消都不会误扣。
      orders.set(owner,unlimited ? 0 : price);
      notify();
      return true;
    },
    finish(owner,ate) {
      const price = orders.get(owner);
      orders.delete(owner);
      if (ate && price) write(total-price);
      if (price && !ate) notify();
    }
  };
  return wallet;
}
const deskWallet = createDeskWallet();

// 双宠备份只有一份金币，未完成的喂食在重新载入后取消。
function createDeskSave(cat, buddy, life) {
  function dump() {
    return JSON.stringify({
      format:'ouse-desk', version:1, coins:deskWallet.total, work:deskWallet.work, life:life?.state,
      jimi:JSON.parse(cat.dump()), koude:JSON.parse(buddy.dump())
    },null,2);
  }
  function check(data) {
    if (data?.format !== 'ouse-desk' || data.version !== 1 ||
        !Number.isSafeInteger(data.coins) || data.coins < 0 || data.coins > 1e10)
      throw new Error('双宠存档格式不正确');
    const shared = life && data.life !== undefined ? life.validate(data.life) : undefined;
    return {...data, work:petShopShifts.validate(data.work), life:shared, jimi:cat.parse(JSON.stringify(data.jimi)), koude:buddy.parse(JSON.stringify(data.koude))};
  }
  function entries(data) {
    const s = check(data);
    return [...cat.entries(s.jimi), ...buddy.entries(s.koude), ['desk-wallet',{version:1,coins:s.coins,work:s.work}],
      ...(s.life ? [[life.name,s.life]] : [])];
  }
  return createSaveFile('小小同桌', dump, text => check(JSON.parse(text.replace(/^\uFEFF/,''))), entries,
    data => '要覆盖两只宠物的养成进度' + (data.life ? '、同桌日记和小窝' : '') + '，并将共用钱包恢复为 ' + data.coins + ' 枚金币吗？');
}
