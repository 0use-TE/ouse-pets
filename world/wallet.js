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
  let total = read(key)?.coins;
  const orders = new Map();
  function write(coins) {
    if (!valid(coins)) throw new RangeError('金币余额无效');
    total = coins;
    try { localStorage.setItem(key,JSON.stringify({version:1, coins})); } catch {}
  }
  if (!valid(total)) write(legacy('jimi')+legacy('koude'));
  function available() {
    let n = total;
    for (const price of orders.values()) n -= price;
    return n;
  }
  return {
    get coins() { return available(); },
    get total() { return total; },
    earn(n) { if (valid(n) && n) write(total+n); },
    spend(n) {
      if (!valid(n) || n > available()) return false;
      write(total-n);
      return true;
    },
    reserve(owner,price) {
      if (!valid(price) || !price || orders.has(owner) || price > available()) return false;
      orders.set(owner,price);
      return true;
    },
    finish(owner,ate) {
      const price = orders.get(owner);
      orders.delete(owner);
      if (ate && price) write(total-price);
    }
  };
}
const deskWallet = createDeskWallet();

// 双宠备份只有一份金币，未完成的喂食在重新载入后取消。
function createDeskSave(cat, buddy) {
  function dump() {
    return JSON.stringify({
      format:'ouse-desk', version:1, coins:deskWallet.total,
      jimi:JSON.parse(cat.dump()), koude:JSON.parse(buddy.dump())
    },null,2);
  }
  function check(data) {
    if (data?.format !== 'ouse-desk' || data.version !== 1 ||
        !Number.isSafeInteger(data.coins) || data.coins < 0 || data.coins > 1e10)
      throw new Error('双宠存档格式不正确');
    return {...data, jimi:cat.parse(JSON.stringify(data.jimi)), koude:buddy.parse(JSON.stringify(data.koude))};
  }
  function entries(data) {
    const s = check(data);
    return [...cat.entries(s.jimi), ...buddy.entries(s.koude), ['desk-wallet',{version:1,coins:s.coins}]];
  }
  return createSaveFile('小小同桌', dump, text => check(JSON.parse(text.replace(/^\uFEFF/,''))), entries,
    data => '要覆盖两只宠物的养成进度，并将共用钱包恢复为 ' + data.coins + ' 枚金币吗？');
}
