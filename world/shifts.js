'use strict';

// 班次和金币一起写入同一条存储，离线到点后重新打开也只结算一次。
window.petShopShifts = (() => {
  const length=30*60000, limit=2;
  const members={jimi:['jimi'],koude:['koude'],both:['jimi','koude']};
  const labels={jimi:'基米',koude:'扣嘚',both:'基米和扣嘚'};
  const events=['regular','tip','meal','nap'];
  const wages=team=>team==='both'?15:7;
  const day=at=>{
    const d=new Date(at);
    return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  };
  const fresh=()=>({day:0,jimi:0,koude:0,shifts:[]});
  function validate(data) {
    if (data===undefined) return fresh();
    const invalid=()=>{throw Error('宠物店班次无效');};
    function int(n,max) {
      if (!Number.isSafeInteger(n)||n<0||n>max) invalid();
      return n;
    }
    if (!Array.isArray(data?.shifts)||data.shifts.length>2) invalid();
    const result={day:int(data.day,99991231),jimi:int(data.jimi,limit),koude:int(data.koude,limit),shifts:[]};
    for(const item of data.shifts) {
      const team=item?.team;
      if (typeof team!=='string'||!Object.hasOwn(members,team)||!events.includes(item.bonus)) invalid();
      const shift={team,at:int(item.at,864e13-length),bonus:item.bonus};
      for(const key of members[team]) {
        const from=item[key];
        if (!Number.isFinite(from)||from<0||from>1||current(result,key)) invalid();
        shift[key]=from;
      }
      result.shifts.push(shift);
    }
    return result;
  }
  function current(data,key) {
    return data.shifts.find(s=>members[s.team].includes(key));
  }
  function remaining(data,team,at) {
    return data.day===day(at) ? limit-Math.max(...members[team].map(k=>data[k])) : limit;
  }
  function begin(data,team,from,at,roll) {
    if (!Object.hasOwn(members,team)||!remaining(data,team,at)||members[team].some(k=>current(data,k))) return null;
    const bonus=roll<.16?'tip':roll<.36?'meal':roll<.5?'nap':'regular';
    const next={...(data.day===day(at)?data:fresh()),day:day(at)};
    const shift={team,at,bonus};
    for(const key of members[team]) {
      next[key]++;
      shift[key]=from[key];
    }
    next.shifts=[...data.shifts,shift];
    return next;
  }
  function summary(shift,at) {
    const elapsed=Math.min(length,Math.max(0,at-shift.at)), complete=elapsed===length;
    const bonus=complete?shift.bonus:'regular';
    const pay=Math.floor(wages(shift.team)*elapsed/length)+(bonus==='tip'?2:0);
    return {team:shift.team,complete,bonus,pay,left:length-elapsed,
      full:(bonus==='meal'?22:0)-Math.floor(8*elapsed/length),cancel:elapsed<60000};
  }
  function end(data,shift,at) {
    if (!data.shifts.includes(shift)) return null;
    const result=summary(shift,at), next={...data,shifts:data.shifts.filter(s=>s!==shift)};
    // 误点后一分钟内撤回，返还当天的班次，跨日不影响今天其他班次。
    if (result.cancel && data.day===day(shift.at)) {
      for(const key of members[shift.team]) next[key]=Math.max(0,next[key]-1);
    }
    return {next,result};
  }
  return {members,labels,length,limit,wages,validate,current,remaining,begin,summary,end};
})();
