'use strict';

// 负责桌宠出发、离线归来和结算。打开小铺只查看进度，不驱动计时。
window.createDeskWork = function(life,wallet) {
  const {members,labels,remaining,begin,summary,end}=petShopShifts;
  const {make,icon}=createPetArt();
  const current=key=>petShopShifts.current(wallet.work,key);
  const shiftFor=team=>team==='both'?wallet.work.shifts.find(s=>s.team==='both'):current(team);
  const left=team=>remaining(wallet.work,team,Date.now());
  const working=key=>key==='jimi'?!!jimi.state.gone:companion.away()||companion.traveling;
  const receipts=new Map();
  function reason(team) {
    if (!left(team)) return '今日已下班';
    for(const key of members[team]) {
      if(current(key)) return labels[key]+'打工中';
      if(key==='jimi' && jimi.state.gone==='back') return '基米回家中';
      const s=(key==='jimi'?desk:companion).snapshot().state;
      if(s.out||s.busy||s.focus) return labels[key]+(s.out?'外出中':s.focus?'专注中':s.busy);
    }
    if(desk.hunting||companion.playing) return '游戏中';
    return '';
  }

  // 小挎包跟随各自的精灵，工资拆分显示，合计与共用钱包一致。
  function carry(key,pay) {
    const cat=key==='jimi', host=cat?jimi.el:actor;
    host.querySelector('.work-carry')?.remove();
    const bag=make('span',{className:'work-carry '+key},petShopArt.bag(pay!=null));
    bag.setAttribute('aria-hidden','true');
    host.append(bag);
    function follow() {
      if (!bag.isConnected) return;
      if (!working(key)) {
        bag.remove();
        if (pay>0) {
          const reward=make('span',{className:'work-coins '+key},icon('coin'),'+'+pay);
          document.body.append(reward);
          const until=performance.now()+3200;
          function place(now) {
            if (now>=until || working(key) || hiddenPets.has(cat?'tray':'buddy')) return reward.remove();
            const rect=host.getBoundingClientRect();
            const cx=clamp(rect.left+rect.width/2,32,w-32);
            const top=rect.top-reward.offsetHeight+(cat?rect.height*.15:0);
            reward.style.left=Math.round(cx)+'px';
            reward.style.top=Math.round(top<12?rect.bottom+5:top)+'px';
            requestAnimationFrame(place);
          }
          requestAnimationFrame(place);
        }
        return;
      }
      const dirNow=cat?jimi.state.dir:dir;
      bag.classList.toggle('reverse',dirNow<0);
      if (!cat) {
        // 抬头行走时头顶在原画布的 (370,169) 附近，留出图标底部一格透明边。
        const lift=Math.round((reduced.matches?4:10)*Math.sin(phase)**2);
        bag.style.top=(179-lift*455/430)/420*100+'%';
      }
      if (pay==null && (cat?jimi.state.gone==='away':game.hidden)) {bag.remove();return;}
      requestAnimationFrame(follow);
    }
    follow();
  }
  function start(team) {
    if (!Object.hasOwn(members,team)) return '请选择店员';
    const blocked=reason(team);
    if (blocked) return blocked;
    const keys=members[team];
    const next=begin(wallet.work,team,{jimi:jimi.spot.x,koude:x/w},Date.now(),Math.random());
    if (!next) return '稍后再试';
    stopScene();living.stop();nest.stop();
    if (keys.includes('jimi') && !desk.beginShift()) return '基米正忙';
    wallet.updateWork(next);
    if (keys.includes('jimi')) {setHidden('tray',false);desk.shiftStarted();}
    if (keys.includes('koude')) companion.beginShift();
    for(const key of keys) {
      carry(key);
      receipts.delete(key);
    }
    receipts.delete('both');
    desk.refreshShop();
    return '';
  }
  function finish(shift) {
    if (!shift) return;
    const closed=end(wallet.work,shift,Date.now());
    if (!closed) return;
    const {next,result}=closed,{team,pay,bonus,cancel}=result;
    wallet.updateWork(next,pay);
    const keys=members[team];
    if (keys.includes('jimi')) desk.endShift(result,shift.jimi);
    if (keys.includes('koude')) companion.endShift(result,shift.koude);
    for(const key of keys) carry(key,team!=='both'?pay:key==='jimi'?Math.ceil(pay/2):Math.floor(pay/2));
    if (!cancel) life.recordShift(result);
    const extra={regular:'',tip:' · 含 2 枚小费',meal:' · 员工餐',nap:' · 偷打了个盹'}[bonus];
    const receipt=cancel?'班次已退回':'+'+pay+' 金币'+extra;
    receipts.set(team,{text:receipt,at:Date.now()});
    if (!cancel && !document.querySelector('.shop-work:not([hidden])')) notice(labels[team]+'下班了  '+receipt);
    desk.refreshShop();
    return result;
  }
  function check() {
    const now=Date.now();
    for (const shift of wallet.work.shifts) {
      if (summary(shift,now).complete) finish(shift);
    }
    if (book?.opened && document.querySelector('.shop-work:not([hidden])')) desk.refreshShop();
  }
  function menu(key) {
    const shift=current(key), result=summary(shift,Date.now());
    return [
      make('div',{className:'stats'},make('strong',{},labels[shift.team]+'在宠物店'),'还有 '+Math.ceil(result.left/60000)+' 分钟下班'),
      bookItem(key==='jimi'?'workJimi':'workKoude'),
      {name:shift.team==='both'?'一起下班':'提前下班',note:result.cancel?'退回班次':'+'+result.pay+' 金币',run:()=>finish(shift)}
    ];
  }
  function connect() {
    check();
    setInterval(check,1000);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) check();});
  }
  function receipt(team) {
    const r=receipts.get(team);
    return r&&Date.now()-r.at<15000?r.text:'';
  }
  return {current,shiftFor,left,reason,start,finish,recall:key=>finish(current(key)),menu,receipt,connect};
};

// 复用小铺的店员选择和分页，动画只在这一页可见时运行。
window.createPetShopPanel = function(work) {
  const art=createPetArt(), {make,icon}=art;
  const {wages,length,summary,labels}=petShopShifts;
  const pane=make('div',{className:'shop-work',hidden:true});
  const row=(cls,...kids)=>make('div',{className:cls},...kids);
  const label=(node,value)=>{ if(node.textContent!==value)node.textContent=value; };
  const stage=petShopArt.scene(art);
  const caption=make('span'), meter=make('progress',{max:length});
  meter.setAttribute('aria-label','打工进度');
  const meta=row('work-meta',meter,caption);
  const display=row('work-window',stage.canvas,meta);
  const tag=make('span'),title=row('work-title',make('h3',{},'宠物店'),tag);
  const duration=make('b'), price=make('b'),quota=make('b'), timeLabel=make('span');
  const send=make('button',{type:'button',className:'shop-action work-action'});
  const detail=row('work-ticket',title,
    row('work-line',timeLabel,duration),
    row('work-line',make('span',{},'工资'),row('work-price',icon('coin'),price)),
    row('work-line',make('span',{},'今日剩余'),quota),send);
  pane.append(display,detail);
  let team='both', displayed;
  const two=n=>String(n).padStart(2,'0');
  function update() {
    if(pane.hidden||!pane.isConnected) return;
    const shift=displayed=work.shiftFor(team);
    const result=shift&&summary(shift,Date.now());
    const who=shift?.team||team;
    const active=!!shift;
    stage.show(who);
    pane.dataset.team=who;
    pane.dataset.state=active?'working':'ready';
    label(price,String(wages(who)));
    label(quota,work.left(who)+' 班');
    label(tag,active?'营业中':who==='both'?'双人班':'单人班');
    label(timeLabel,active?'下班时间':'每班');
    meter.hidden=!active;
    if (active) {
      const end=new Date(shift.at+length),seconds=Math.ceil(result.left/1000);
      meter.value=length-result.left;
      label(duration,two(end.getHours())+':'+two(end.getMinutes()));
      label(caption,two(Math.floor(seconds/60))+':'+two(seconds%60));
      label(send,result.complete?'下班领工资':result.cancel?'取消打工':'提前下班 · +'+result.pay+' 金币');
      send.disabled=false;
    } else {
      label(duration,length/60000+' 分钟');
      label(caption,work.receipt(team)||{both:'基米迎宾 · 扣嘚理货',jimi:'基米 · 迎宾',koude:'扣嘚 · 理货'}[team]);
      const reason=work.reason(team);
      send.disabled=!!reason;
      label(send,reason||'出发打工');
    }
    send.setAttribute('aria-label',labels[who]+' · '+send.textContent);
  }
  send.onclick=()=>{
    if(displayed) work.finish(displayed);
    else {
      const error=work.start(team);
      if(error) notice(error);
    }
    update();
  };
  return {el:pane,update,open(key){team=key;pane.hidden=false;update();}};
};
