'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
global.window={};
require('./shifts.js');
const rules=window.petShopShifts;
const {length,validate,begin,end,summary,current,remaining}=rules;
const at=new Date(2026,11,24,18).valueOf();
const origin={jimi:.16,koude:.83};
const start=(team='both',roll=.9,when=at)=>begin(validate(),team,origin,when,roll);

test('完整工资、员工餐和小费。出发时决定彩蛋，读档不重掷',()=>{
  for(const team of ['jimi','koude','both']) {
    for(const [roll,bonus,tip] of [[.1,'tip',2],[.3,'meal',0],[.4,'nap',0],[.85,'regular',0]]) {
      const data=start(team,roll), saved=validate(JSON.parse(JSON.stringify(data)));
      assert.deepEqual(saved,data);
      const shift=saved.shifts[0];
      const {result,next}=end(saved,shift,at+length+1e6);
      assert.equal(result.pay,(team==='both'?15:7)+tip);
      assert.equal(result.bonus,bonus);
      assert.equal(result.full,bonus==='meal'?14:-8);
      assert.equal(result.complete,true);
      assert.equal(next.shifts.length,0);
      assert.equal(end(next,shift,at+length+1e6),null);
    }
  }
});

test('开工前一分钟撤销退回班次。提前下班按比例结薪，无额外奖励',()=>{
  const data=start('both',0), shift=data.shifts[0];
  for(const dt of [-100,0,59999]) {
    const {result,next}=end(data,shift,at+dt);
    assert.deepEqual([next.jimi,next.koude,result.pay,result.cancel],[0,0,0,true]);
  }
  for(const [dt,amount] of [[60000,0],[length/2,7],[length-1,14]]){
    const {result,next}=end(data,shift,at+dt);
    assert.deepEqual([next.jimi,next.koude,result.pay,result.cancel],[1,1,amount,false]);
    assert.equal(summary(shift,at+dt).bonus,'regular');
  }
});

test('单独上班互不占用，双人班同时检查两份限额，午夜不会吞掉在途的工资',()=>{
  const late=new Date(2026,11,24,23,50).valueOf();
  const a=start('jimi',.9,late);
  for(const team of ['jimi','both'])assert.equal(begin(a,team,origin,late,.7),null);
  const b=begin(a,'koude',origin,late+12*60000,.9);
  assert.equal(b.shifts.length,2);
  assert.equal(remaining(b,'jimi',late+length),2);
  assert.equal(remaining(b,'both',late+length),1);
  const first=end(b,current(b,'jimi'),late+length);
  assert.equal(first.result.pay,7);
  assert.equal(first.next.shifts.length,1);
  const second=end(first.next,current(first.next,'koude'),late+length*2);
  const pair=begin(second.next,'both',origin,late+length*2,.9);
  const done=end(pair,pair.shifts[0],late+length*3);
  assert.equal(remaining(done.next,'koude',late+length*3),0);
  assert.equal(begin(done.next,'both',origin,late+length*3,.9),null);
  assert.equal(remaining(done.next,'jimi',late+length*3),1);
  assert.equal(remaining(done.next,'both',late+25*3600e3),2);
});

test('兼容没有班次的旧档，拒绝重叠店员和畸形计时',()=>{
  const data=start(),shift=data.shifts[0];
  assert.equal(validate().shifts.length,0);
  assert.throws(()=>validate({...data,koude:3}));
  assert.throws(()=>validate({...data,shifts:[shift,shift]}));
  for(const bad of [{team:'constructor'},{team:'cat'},{at:-1},{at:NaN},{jimi:1.1},{koude:null},{bonus:'jackpot'}]){
    assert.throws(()=>validate({...data,shifts:[{...shift,...bad}]}));
  }
});
