const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('./life.js');

function sandbox() {
  const store = new Map();
  const storage = {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const wallet = {
    coins:10,
    earn(n){this.coins+=n;},
    spend(n){if(n>this.coins)return false;this.coins-=n;return true;},
  };
  let now = new Date(2026,9,8,14).getTime();
  const load = () => window.createDeskLife(wallet,()=>now,storage);
  const set = (day,h,m=0) => {now=new Date(2026,9,day,h,m).getTime();};
  return {wallet,load,set,store};
}

test('旧游戏日记、成就和分数能读回，没有新结算或重复奖励',()=>{
  const {wallet,load,set,store}=sandbox();
  const data=load().state;
  const t=data.log[0].t;
  data.log.unshift({id:'race',t,score:4,coins:2});
  data.best.race=4;
  data.earned=2;
  data.badges.sport=t;
  store.set('desk-life',JSON.stringify(data));
  const next=load();
  assert.equal(next.play,undefined);
  next.record('race');
  assert.deepEqual(next.state.log,data.log);
  assert.equal(next.state.best.race,4);
  assert.equal(next.state.badges.sport,t);
  assert.equal(wallet.coins,10);
  set(11,1);
  assert.equal(load().state.days,2);
  assert.equal(load().state.earned,0);
});

test('全能选手可以通过两只桌宠的现有互动解锁',()=>{
  const {load}=sandbox(),life=load();
  life.record('huntCat');life.record('huntBuddy');
  assert.ok(!life.state.badges.sport);
  life.record('tease');
  assert.ok(load().state.badges.sport);
});

test('家具按首次购入计费，两只使用同一份所有权和位置',()=>{
  const {wallet,load}=sandbox();
  const life=load();
  assert.equal(life.place('tree'),false);
  assert.equal(life.place('post'),true);
  assert.equal(life.place('bowl'),true);
  life.room.post.x=.8;
  assert.equal(life.place('post'),true);
  assert.equal(load().room.post.on,false);
  assert.equal(load().place('post'),true);
  assert.deepEqual(load().room.post,{x:.8,on:true,up:0});
  assert.equal(wallet.coins,5);
});

test('摆放时记住两个方向的位置，已购买的物件不再收费，旧存档落在底部',()=>{
  const {load,wallet}=sandbox(),life=load();
  assert.ok(!life.place('tree',{x:.5,up:.3}));
  assert.ok(!life.place('post',{x:.6,up:Infinity}));
  assert.equal(wallet.coins,10);
  assert.ok(life.place('post',{x:.6,up:.4}));
  assert.ok(life.place('post',{x:.2,up:.8}));
  assert.deepEqual(load().room.post,{x:.2,up:.8,on:true});
  assert.ok(life.place('post') && !life.room.post.on);
  assert.ok(life.place('post') && life.room.post.on);
  assert.deepEqual(load().room.post,{x:.2,up:.8,on:true});
  assert.equal(wallet.coins,5);
  delete life.room.post.up;
  assert.equal(life.validate(life.state).room.post.up,0);
  for (const up of [-1,1.1,'high',null]) {
    life.room.post.up=up;
    assert.throws(()=>life.validate(life.state));
  }
});

test('事件环仅保留 120 条，纪念日期、设置和累计值独立保存',()=>{
  const {wallet,load,set,store}=sandbox();
  const life=load();
  for(let i=0;i<130;i++){life.record(i%2?'hug':'nap');}
  const unlocked=life.state.badges.meet;
  set(9,21);
  assert.equal(life.night(),true);
  life.prefs.rhythm=false;life.prefs.range='desk';
  life.record('hug');life.record('not-an-event');
  const next=load();
  assert.equal(next.night(),false);
  assert.equal(next.prefs.range,'desk');
  assert.equal(next.state.days,2);
  assert.equal(next.state.badges.meet,unlocked);
  assert.equal(next.state.log.length,120);
  assert.equal(next.state.counts.hug,66);
  assert.equal(next.state.bond,100);
  assert.equal(wallet.coins,10);
  assert.ok(store.get('desk-life').length<16000);
});

test('彩蛋按本机时间触发，跨零点和重新打开也只催睡一次',()=>{
  const {load,set,wallet}=sandbox();
  set(8,23);
  const life=load();
  assert.equal(life.reminder(50),undefined);
  assert.equal(life.reminder(90),'bedtime');
  set(9,0);
  assert.equal(load().reminder(5400),undefined);
  set(9,5);
  assert.equal(load().reminder(5400),undefined);
  set(9,6);
  assert.equal(load().reminder(5400),undefined);
  set(9,8);
  assert.equal(load().reminder(95),'morning');
  set(9,10);
  assert.equal(load().reminder(5600),undefined);
  set(9,11,11);
  assert.equal(load().reminder(900),'wish');
  set(9,15);
  const day=load();
  assert.equal(day.reminder(4499),undefined);
  assert.equal(day.reminder(4500),'stretch');
  set(9,19);
  assert.equal(load().reminder(7200),undefined);
  set(9,23);
  assert.equal(load().reminder(600),'bedtime');
  assert.equal(wallet.coins,10);
});

test('旧的小屋存档可以开启或关闭提醒，设置不影响昼夜作息',()=>{
  const {load,set,store}=sandbox();
  const old=load().state;
  delete old.prefs.reminders;
  delete old.reminders;
  store.set('desk-life',JSON.stringify(old));
  const life=load();
  assert.equal(life.prefs.reminders,true);
  set(8,23);
  life.prefs.reminders=false;
  life.save();
  assert.ok(life.night());
  assert.equal(load().reminder(9999),undefined);
  assert.throws(()=>life.validate({...life.state,reminders:{bedtime:-1}}));
});

test('外部存档中的不明字段、未知事件与越界设置不能变成本地数据',()=>{
  const {load}=sandbox();
  const life=load(), original=life.state;
  for(const bad of [{version:3},{log:Array(121).fill({})},{prefs:{range:'z'}},
      {prefs:{avoid:1}},{room:{bowl:{on:true,x:-1}}},{earned:7},{days:NaN},{bond:101},
      {log:[{id:'__proto__',t:0,score:0,coins:0}]}]){
    assert.throws(()=>life.validate({...original,...bad}));
  }
  const copy=life.validate({...original, html:'bad',room:{unknown:{x:1}},prefs:{unsafe:true}});
  assert.deepEqual(copy,original);
});
