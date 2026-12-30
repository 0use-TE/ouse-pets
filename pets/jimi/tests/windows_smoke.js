// 编译进测试版的 WebView2 自检。只操作两个隐藏窗口内的 DOM。
(async () => {
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const label = window.__TAURI_INTERNALS__.metadata.currentWindow.label;
  const report = payload => invoke('plugin:event|emit_to', {
    target: {kind: 'Any'}, event: 'smoke-report', payload: {label, ...payload},
  });
  const q = s => document.querySelector(s);
  const assert = (v, msg) => { if (!v) throw new Error(msg); };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function until(test, msg, timeout = 7000) {
    const start = Date.now();
    while (!test()) {
      if (Date.now() - start > timeout) throw new Error(msg);
      await pause(60);
    }
  }
  addEventListener('error', e => report({failed:true, reason:e.message}));
  addEventListener('unhandledrejection', e => report({failed:true, reason:String(e.reason)}));
  try {
    await report({stage:'ready', size:[innerWidth, innerHeight], dpr:devicePixelRatio,
      visibility:document.visibilityState, scripts:document.scripts.length});
    if (label === 'tray') {
      const button = action => q('[data-action="' + action + '"]');
      const checked = action => button(action).getAttribute('aria-checked') === 'true';
      await until(() => !q('#context').hidden && q('#context .balance').textContent === '10', 'tray balance');
      await until(() => Math.abs(innerHeight - q('#context').offsetHeight) <= 1, 'tray size');
      assert(q('#context').scrollWidth <= innerWidth + 1, 'tray clipped');
      assert(button('book')?.textContent.includes('同桌小屋') && !button('shop'), 'tray house');
      assert(button('toggle').textContent === '隐藏双宠', 'tray visibility');
      assert(!checked('pass'), 'unexpected passthrough');
      button('pass').click();
      await until(() => checked('pass'), 'enable passthrough');
      button('toggle').click();
      await until(() => button('toggle').textContent === '显示双宠', 'tray while hidden');
      assert(checked('pass'), 'passthrough lost when hidden');
      button('pass').click();
      await until(() => !checked('pass'), 'restore passthrough');
      button('toggle').click();
      await until(() => button('toggle').textContent === '隐藏双宠', 'tray after showing');
      await report({stage:'tray',size:[innerWidth,innerHeight],icons:q('#context').querySelectorAll('canvas').length});
      button('buddy').click();
      await until(() => !q('#prompt').hidden, 'no import prompt', 32000);
      await until(() => Math.abs(innerWidth - 304) <= 1, 'confirm width');
      assert(q('#prompt .balance').textContent === '12', 'import amount');
      assert(q('#prompt').scrollHeight <= innerHeight + 1, 'confirm clipped');
      await report({stage:'confirm',size:[innerWidth,innerHeight]});
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
      await until(() => q('#prompt .balance').textContent === '45', 'second import amount');
      button('accept').click();
      await until(() => q('#subject').textContent === '导入失败', 'no notice');
      assert(button('cancel').hidden && q('#prompt .balance').hidden, 'notice content');
      button('accept').click();
      await report({stage:'notice'});
      return;
    }
    const count = sel => document.querySelectorAll(sel).length;
    const cash = () => q('.book-cash b')?.textContent;
    function fromMenu(owner) {
      const buttons=[...document.querySelectorAll('.menu button')];
      const house=buttons.find(b=>b.textContent.trim()==='同桌小屋');
      assert(house && !buttons.some(b=>b.textContent.includes('小铺')), 'duplicate or missing shop');
      house.click();
      assert(count('.desk-book')===1 && q('[data-book=shop] .shop')?.dataset.owner===owner, 'wrong shop owner');
      assert(count('[data-tab]')===5 && !q('[data-tab=games]') && !q('.wallet'), 'duplicate controls');
      for (const part of ['.book-body','.shop-top','.shop-pages']) {
        const el=q(part);
        assert(el.scrollWidth<=el.clientWidth+1,part+' clipped');
      }
      assert(q('.shop-pages').scrollHeight<=q('.shop-pages').clientHeight+1,'food clipped');
    }
    const state = () => JSON.parse(localStorage.getItem('jimi-care'));
    const coins = () => JSON.parse(localStorage.getItem('desk-wallet')).coins;
    assert(getComputedStyle(document.body).backgroundColor === 'rgba(0, 0, 0, 0)', 'opaque body');
    await until(() => window.jimi && jimi.drawKey, 'pet not drawn');
    const c = jimi.el.querySelector('canvas');
    const rgba = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const pixels = rgba.filter((a,i) => i%4 === 3 && a > 127).length;
    assert(pixels > 1000, 'missing sprite');
    const buddy = q('#pet'), animal = q('#animal');
    await until(() => animal.dataset.pose, 'buddy not drawn');
    assert(!q('#bar') && !q('#wall'), 'web desktop leaked into overlay');
    const buddyPixels = buddy.getContext('2d').getImageData(0,0,buddy.width,buddy.height).data;
    assert(buddyPixels.some((v,i) => i%4 === 3 && v > 127), 'empty hedgehog');
    if (!sessionStorage.getItem('reloading')) {
      assert(q('[data-guide-step="1"]') && q('.guide-pet.koude'),'first welcome');
      q('.guide-next').click();
      assert(q('[data-guide-step="2"] [data-item=fish]'),'tour food');
      q('.guide-next').click();
      assert(q('[data-guide-step="3"] [data-good=wheel]'),'tour home');
      q('.guide-next').click();
      const store=q('[data-guide-step="4"] .work-window canvas');
      assert(store && store.width>=store.clientWidth*devicePixelRatio-1 && store.height>=188,'low resolution shop');
      q('.guide-next').click();
      assert(!book.opened && coins()===10 && !deskWallet.work.shifts.length,'guide side effects');
      await report({stage:'welcome',width:store.width});
    }
    if (sessionStorage.getItem('reloading')) {
      assert(!book.opened && localStorage['desk-guide']==='1','guide repeated');
      assert(coins() === 9 && !state().order, 'reloaded balance');
      await report({stage:'persisted',fish:coins()});
      // 两只宠物的走路动作都要实际改变屏幕纵坐标，且不占用玩家设置的悬浮位置。
      const firstCat = jimi.el.getBoundingClientRect(), firstBuddy = buddy.getBoundingClientRect();
      jimi.do('walk');
      companion.command('walk');
      await until(() => jimi.el.getBoundingClientRect().top < firstCat.top - 8 &&
        buddy.getBoundingClientRect().top < firstBuddy.top - 8, 'two-axis movement');
      assert(Math.abs(firstCat.left-jimi.el.getBoundingClientRect().left)>4 &&
        Math.abs(firstBuddy.left-buddy.getBoundingClientRect().left)>4, 'missing horizontal movement');
      assert(!jimi.spot.up && !perch, 'walk persisted as perch');
      await report({stage:'roaming',cat:jimi.state.rise,buddy:rise});
      change('idle');
      // 在隔离配置内走真实的拎起、循环、收腿和落地。合成指针没有系统捕获对象。
      jimi.stay = true;
      const layer = el=>Number(getComputedStyle(el).zIndex);
      const buddyLayer = layer(game), catLayer = layer(jimi.el);
      const r = buddy.getBoundingClientRect();
      const moveBuddy = (type, dy) => buddy.dispatchEvent(new PointerEvent(type, {
        bubbles:true, pointerId:72, pointerType:'mouse', clientX:r.left+r.width/2,
        clientY:r.top+r.height*.65+dy, buttons:type==='pointerup'?0:1,
      }));
      moveBuddy('pointerdown',0);
      moveBuddy('pointermove',-150);
      await until(() => animal.dataset.mode === 'held', 'buddy pickup');
      assert(layer(game)>Math.max(buddyLayer,catLayer),'buddy drag layer');
      moveBuddy('pointerup',-150);
      await until(() => Math.abs(buddy.getBoundingClientRect().bottom - (r.bottom-150)) < 2, 'buddy perch');
      assert(layer(game)===buddyLayer,'buddy layer after landing');
      buddy.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      assert(q('.menu[aria-label="扣嘚菜单"]'), 'buddy context menu');
      desk.closeMenu();
      await pause(250);
      const rect = buddy.getBoundingClientRect();
      const point = (x,y) => [Math.round((rect.left+rect.width*x)*devicePixelRatio),
        Math.round((rect.top+rect.height*y)*devicePixelRatio)];
      await report({stage:'buddy-hit',body:point(.5,.66),corner:point(.01,.01)});
      buddy.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const rootMenu=q('.menu[aria-label="扣嘚菜单"]');
      const menuItem=name=>[...rootMenu.querySelectorAll('button')].find(b=>b.textContent.includes(name));
      if (innerWidth >= 710) {
        const faces=menuItem('表情');
        faces.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
        await until(()=>faces.getAttribute('aria-expanded')==='true', 'buddy hover faces');
        assert(document.querySelectorAll('.menu.wide .koude-faces button').length===36,'buddy expression count');
        const side=q('.menu.wide').getBoundingClientRect();
        assert(side.left>=7 && side.right<=innerWidth-7 && !rootMenu.hidden,'clipped submenu');
        await pause(190);
        await report({stage:'submenu-hit',body:[Math.round((side.left+25)*devicePixelRatio),
          Math.round((side.top+25)*devicePixelRatio)],corner:[1,1]});
        const games=menuItem('游戏');
        games.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
        await until(()=>games.getAttribute('aria-expanded')==='true', 'buddy hover games');
        const choices=q('.menu:not([aria-label])')?.textContent;
        assert(!q('.menu.wide') && choices?.includes('找面包虫') && !choices.includes('逗蝴蝶') && !choices.includes('小游戏'),'wrong game menu');
      }
      const house=menuItem('同桌小屋');
      assert(house?.textContent.trim()==='同桌小屋','house menu label');
      const iconRect=house.querySelector('canvas').getBoundingClientRect();
      const slot=house.querySelector('.ico').getBoundingClientRect();
      assert(iconRect.width>0 && iconRect.left>=slot.left && iconRect.right<=slot.right &&
        iconRect.top>=slot.top && iconRect.bottom<=slot.bottom,'house icon overflow');
      house.click();
      q('[data-tab=settings]').click();
      assert(q('[data-pref=fullscreen]') && q('[data-pref=travel]') && q('[data-pref=reminders]') &&
        !q('.book-body p,.book-body small'),'settings');
      const updates=q('[data-pref=updates]'), release=q('.update-release');
      await until(()=>updates?.getAttribute('aria-checked')==='true' && release?.querySelector('b').textContent.includes('V'),'update settings');
      updates.click();
      await until(()=>updates.getAttribute('aria-checked')==='false','disable updates');
      release.querySelector('button').click();
      await until(()=>release.dataset.phase==='latest','manual update check');
      assert(updates.getAttribute('aria-checked')==='false' && !release.querySelector('button').disabled,'manual check changed preference');
      updates.click();
      await until(()=>updates.getAttribute('aria-checked')==='true' && release.dataset.phase==='latest','enable updates');
      await report({stage:'updates',version:release.querySelector('b').textContent});
      const input=q('.book-code input');
      input.focus();
      assert(document.activeElement===input,'code input focus');
      input.value='not-the-code';
      q('.book-code button').click();
      assert(input.getAttribute('aria-invalid')==='true' && cash()==='9','invalid code accepted');
      input.value='OUSE888';
      input.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter'}));
      assert(deskWallet.unlimited && cash()==='∞' && coins()===9 && JSON.parse(deskSave.dump()).coins===9,'mode entry');
      q('[data-tab=home]').click();
      q('[data-good=tree] .book-buy').click();
      assert(q('[data-furniture=tree]') && coins()===9,'unlimited furniture');
      q('[data-good=tree] .book-buy').click();
      q('[data-tab=settings]').click();
      q('.book-code button').click();
      assert(!deskWallet.unlimited && cash()==='9' && coins()===9,'mode exit');
      await report({stage:'developer-code',coins:coins()});
      q('[data-pref=edges]').click();
      q('[data-range=bar]').click();
      assert(!life.prefs.edges && roamLimit(700,120)===0, 'settings not applied');
      q('[data-tab=home]').click();
      q('[data-good=bowl] .book-buy').click();
      assert(q('[data-furniture=bowl]') && coins()===9,'bowl transaction');
      q('[data-tab=diary]').click();
      assert(life.state.badges.picnic && q('.diary-list'),'missing shared journal');
      q('[data-tab=shop]').click();
      assert(q('[data-pet=koude]').getAttribute('aria-pressed')==='true' && !q('[data-tab=games]'),'shop tab');
      await pause(250);
      const bookRect=q('.desk-book').getBoundingClientRect();
      const onBook=[Math.round((bookRect.left+50)*devicePixelRatio),Math.round((bookRect.top+16)*devicePixelRatio)];
      await report({stage:'book-hit',body:onBook,corner:[1,1]});
      q('.book-close').click();
      assert(!q('.desk-book') && coins()===9,'close house');
      await report({stage:'desk-life',days:life.state.days,menu:!!house});
      const seen = [];
      const pointer = (type, x, y) => c.dispatchEvent(new PointerEvent(type, {
        bubbles:true, pointerId:71, pointerType:'mouse', clientX:x, clientY:y,
        buttons:type === 'pointerup' ? 0 : 1,
      }));
      const moves = JIMI_SPRITES.anims.held.actions;
      for (let i = 0; i < 5; i++) {
        const s = jimi.state, x = s.x + 125*s.scale, y = s.y + 125*s.scale;
        c.setPointerCapture = () => {};
        try { pointer('pointerdown', x, y); } finally { delete c.setPointerCapture; }
        pointer('pointermove', x, y - 100*s.scale);
        const move = moves.find(a => a.key === jimi.state.pickup);
        assert(move && move.key !== seen.at(-1), 'invalid or repeated pickup');
        await until(() => jimi.state.act === 'held' && jimi.state.frame >= move.first + 1, 'no pickup ' + move.key);
        assert(jimi.state.pickup === move.key && jimi.drawKey.startsWith('held'), 'wrong pickup');
        assert(layer(jimi.el)>layer(game),'cat behind buddy during drag');
        assert(c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i) => i%4 === 3 && v > 200), 'empty pickup');
        seen.push(jimi.state.pickup);
        pointer('pointerup', x, y - 100*s.scale);
        await until(() => jimi.state.act === 'idle', 'failed to land');
        assert(jimi.state.y === jimi.state.floor, 'floating after drop');
        assert(layer(jimi.el)===catLayer && !q('[data-carried]'),'leftover drag layer');
      }
      await report({stage:'pickup',moves:seen});
      // 两只进入睡姿后先拖再点，检查各自的点击阈值、置顶、松手和醒来动作。
      jimi.do('doze');change('sleep');
      await until(()=>jimi.state.frame>=14 && q('#reaction svg.zzz'),'sleep poses');
      const zz=q('#reaction svg.zzz').getBoundingClientRect();
      assert(zz.width>=30 && zz.top>=0 && zz.bottom<feetY()-size*.7,'sleep mark clipped');
      const asleep=()=>jimi.state.act==='doze' && jimi.state.frame<46 && mode==='sleep';
      for (const cat of [true,false]) {
        const sprite=cat?c:buddy, root=cat?jimi.el:game;
        const mid=cat?catMid(jimi.state):x, top=cat?jimi.state.y:feetY();
        const py=cat?top+155*jimi.state.scale:top-size*.36;
        const send=(type,dy)=>cat?pointer(type,mid,py+dy):moveBuddy(type,dy);
        sprite.setPointerCapture=()=>{};
        try {send('pointerdown',0);} finally {delete sprite.setPointerCapture;}
        send('pointermove',-55);
        await pause(100);
        assert(asleep() && root.hasAttribute('data-carried'),'sleep interrupted on drag');
        send('pointerup',-55);
        await pause(100);
        assert(asleep() && !q('[data-carried]') && (cat?jimi.state.y:feetY())<top-20,'sleep interrupted on drop');
      }
      c.setPointerCapture=()=>{};
      try {pointer('pointerdown',catMid(jimi.state),jimi.state.y+150*jimi.state.scale);}
      finally {delete c.setPointerCapture;}
      pointer('pointerup',catMid(jimi.state),jimi.state.y+150*jimi.state.scale);
      assert(jimi.state.frame>=46 && mode==='sleep','cat click did not wake only cat');
      moveBuddy('pointerdown',0);moveBuddy('pointerup',0);
      assert(mode==='front' && !q('.zzz'),'buddy click did not wake');
      await until(()=>jimi.state.act==='idle','cat did not finish waking');
      await report({stage:'sleep-drag',width:zz.width});
      // 快照隔离，测试余额只用于检查跑轮的点击区域。空洞要能点击后面的桌面。
      deskWallet.earn(1);
      assert(nest.toggle('wheel') && coins()===0,'wheel purchase');
      const wheel=q('[data-furniture=wheel] canvas'), holder=wheel.parentElement;
      const beforeDrag=wheel.getBoundingClientRect(), offset=Math.min(245,Math.round(innerHeight*.27));
      const moveItem=(type,dy,target=wheel,r=beforeDrag)=>target.dispatchEvent(new PointerEvent(type,{
        pointerId:74,bubbles:true,pointerType:'mouse',clientX:r.left+r.width*.5,
        clientY:r.bottom-10+dy,buttons:type==='pointerup'?0:1,
      }));
      holder.setPointerCapture=()=>{};
      try {moveItem('pointerdown',0);} finally {delete holder.setPointerCapture;}
      moveItem('pointermove',-offset);
      assert(holder.hasAttribute('data-carried') && layer(holder)>Math.max(catLayer,buddyLayer),'furniture behind pets');
      moveItem('pointerup',-offset);
      const wr=wheel.getBoundingClientRect();
      const saved=deskSave.parse(deskSave.dump()).life.room.wheel;
      assert(!nest.busy && !q('[data-carried]') && Math.abs(wr.bottom+offset-beforeDrag.bottom)<1 &&
        Math.abs(saved.up*innerHeight-offset)<1 && coins()===0,'vertical wheel drag');
      await report({stage:'furniture-moved',height:offset});
      const wp=(u,v)=>[Math.round((wr.left+wr.width*u/wheel.width)*devicePixelRatio),
        Math.round((wr.top+wr.height*v/wheel.height)*devicePixelRatio)];
      await pause(250);
      await report({stage:'wheel-hit',body:wp(32,65),corner:wp(34,19)});
      nest.toggle('wheel');
      // 直接从扣嘚的游戏子菜单发起觅食，确认离开和召回都实际经过边缘。
      restoreSpot({x:.85,up:90});
      const start=x, before=coins();
      buddy.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      [...document.querySelectorAll('.menu button')].find(b=>b.textContent.includes('游戏')).click();
      [...document.querySelectorAll('.menu button')].find(b=>b.textContent.includes('出门觅食')).click();
      await until(()=>game.dataset.trip==='going' && actor.dataset.gait==='forward' && x>start+12,'walk out');
      assert(!game.hidden && dir===1 && mode==='walk','missing departure');
      await until(()=>game.hidden && companion.away(),'leaving the desktop',10000);
      companion.recall();
      assert(!game.hidden && dir===-1 && x>innerWidth && game.dataset.trip==='back','return side');
      await until(()=>!companion.traveling,'walking back',10000);
      assert(Math.abs(x-start)<1 && perch===90 && !companion.away() && before===coins(),'early recall');
      await report({stage:'buddy-trip',start,end:x});
      // 独立的 WebView2 测试档，从高处去跑轮再回家。换班时不使用真实钱包。
      nest.toggle('wheel');
      assert(nest.use('wheel') && !dropHeight && rise===90 && !perch,'wheel direct walk');
      const route = () => ({x,rise,goal,goalRise,mode,age,perch,visiting:companion.visitingToy,
        active:nest.busy,running:!!nest.running,paused:host.paused(),busy:companion.busy()});
      const departure=route();
      try {
        await until(()=>nest.running,'reached wheel');
        const running=q('[data-furniture=wheel] canvas'), baseRect=running.getBoundingClientRect(), high=rise;
        running.parentElement.setPointerCapture=()=>{};
        try {moveItem('pointerdown',0,running,baseRect);} finally {delete running.parentElement.setPointerCapture;}
        moveItem('pointermove',45,running,baseRect);
        await pause(120);
        const lip=q('[data-front=wheel]');
        assert(nest.running && game.dataset.riding==='wheel' && Math.abs(rise+45-high)<1 &&
          Math.abs(rise-nest.seat('wheel'))<1 && layer(lip)>layer(game) && layer(game)>layer(running.parentElement),
          'wheel left buddy behind');
        moveItem('pointerup',45,running,baseRect);
        assert(nest.running && !q('[data-carried],[data-riding]') && !coins(),'wheel drag cancelled play');
        await report({stage:'wheel-carry',height:rise});
        await until(()=>!companion.visitingToy && mode!=='walk','wheel return',9500);
      } catch (err) {
        await report({stage:'wheel-timeout',departure,current:route()});
        throw err;
      }
      assert(Math.abs(x-start)<1 && perch===90 && !rise,'lost buddy spot');
      nest.toggle('wheel');
      await report({stage:'wheel-return',height:perch});
      book.open('shop','work');
      const workButton=q('.work-action');
      assert(!workButton.disabled && q('.shop-work').dataset.team==='both' &&
        q('.work-price b').textContent==='15' && q('.work-window canvas').width>=300,'pet shop work panel');
      assert(q('.shop-pages').scrollHeight<=q('.shop-pages').clientHeight+1,'work page clipped');
      const beforePay=coins(), trips=companion.snapshot().trips;
      workButton.click();
      assert(desk.away && companion.away() && q('.work-carry') && coins()===beforePay,'double shift');
      const checkBag=()=>{
        const r=buddy.getBoundingClientRect(),bag=q('.work-carry.koude')?.getBoundingClientRect();
        return bag && (bag.left+bag.width/2-r.left-r.width/2)*dir>r.width*.15 &&
          bag.bottom<r.top+r.height*.46 && bag.bottom>r.top+r.height*.35;
      };
      assert(checkBag(),'backpack is not on the head');
      assert(deskSave.parse(deskSave.dump()).work.shifts[0].team==='both','save shift');
      await until(()=>game.hidden && jimi.state.gone==='away','work departure',12000);
      const active=deskWallet.work,shift=active.shifts[0];
      deskWallet.updateWork({...active,shifts:[{...shift,bonus:'tip',at:Date.now()-1800001}]});
      await until(()=>!duties.current('jimi') && !duties.current('koude'),'settled');
      assert(coins()===beforePay+17 && life.state.log.some(e=>e.id==='shiftPair'&&e.coins===17),'joint wage and tip');
      await until(()=>!companion.traveling && !jimi.state.gone,'back from work',12000);
      assert(coins()===beforePay+17 && companion.snapshot().trips===trips && Math.abs(x-start)<1 && perch===90,'work duplicate or wrong spot');
      await report({stage:'pet-shop-shift',paid:coins()-beforePay});
      // 原生窗口可能只收到右键按下。纸箱两层应一起收起，扣嘚可直接跳下。
      const choose = text => {
        const button=[...document.querySelectorAll('.menu button')].find(b=>b.textContent.includes(text));
        assert(button,'missing menu item '+text);
        button.click();
      };
      jimiHome.show('box',.45,.25);
      const box='canvas[data-thing=box]';
      assert(count(box)===2,'missing box layer');
      q(box).dispatchEvent(new PointerEvent('pointerdown',{button:2,bubbles:true,cancelable:true}));
      choose('收起来');
      assert(!q(box),'box not removed');
      buddy.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      choose('动作'); choose('跳到地上');
      assert(!perch && (reduced.matches || dropHeight>0),'missing jump');
      await until(()=>!dropHeight && Math.abs(buddy.getBoundingClientRect().bottom-base)<2,'jump landing');
      assert(Math.abs(x-start)<1 && !JSON.parse(localStorage['koude-spot']).up,'changed jump position');
      await report({stage:'box-and-jump'});
      await report({done:true,stage:'finished'});
      return;
    }
    assert(coins() === 10, 'dirty profile');
    const open = () => {
      jimi.el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      fromMenu('jimi');
      assert(count('.product')===6 && count('.job')===6,'cat shop');
    };
    await report({stage:'drawn', pixels, origin:location.origin});
    await until(() => window.nativeHitOK, 'passthrough');
    // 从系统托盘找到扣嘚，再从两只宠物各自的菜单进入同一家小铺。
    await until(() => q('.menu[aria-label="扣嘚菜单"]'), 'tray to buddy');
    fromMenu('koude');
    assert(count('.product')===6 && count('.job')===4 && !q('[data-job=tease]'), 'buddy shop');
    const shelf = [...document.querySelectorAll('.product')];
    assert(new Set(shelf.map(b=>b.offsetTop)).size===2 && new Set(shelf.map(b=>b.offsetLeft)).size===3, 'buddy shelf layout');
    for(const [item,cost] of [['blueberry',3],['chicken',4],['pumpkin',5]]){
      const card=q('[data-item='+item+']');
      assert(card.querySelector('svg path') && card.querySelector('.price').textContent===String(cost),'missing '+item);
      card.click();
      assert(q('.serve').textContent.includes(cost+' 金币') && cash()==='10','preview charged '+item);
    }
    assert(cash()==='10' && q('[data-item=apple]'),'buddy wallet');
    q('[data-page=earn]').click();
    assert(q('.shop-pages').scrollHeight<=q('.shop-pages').clientHeight+1,'buddy jobs clipped');
    q('[data-job=pat]').click();
    await until(()=>cash()==='11','buddy reward');
    q('[data-pet=jimi]').click();
    assert(cash()==='11' && count('.product')===6 && !q('.shop-earn').hidden,'shared balance');
    q('[data-pet=koude]').click();
    q('[data-page=food]').click();
    q('[data-item=apple]').click();
    await report({stage:'buddy-shop',coins:cash()});
    q('.serve').click();
    assert(!book.opened,'buddy feed overlay');
    await until(() => animal.dataset.mode === 'eat', 'buddy feed', 14000);
    assert(coins() === 10 && JSON.parse(localStorage['koude-care']).full > 80, 'buddy meal');
    await report({stage:'buddy-fed',coins:coins()});
    await pause(300);
    open();
    assert(cash()==='10','initial cat balance');
    q('[data-page=earn]').click();
    assert(q('.shop-pages').scrollHeight<=q('.shop-pages').clientHeight+1,'earn clipped');
    q('[data-job=pat]').click();
    await until(()=>cash()==='11','pat reward');
    await report({stage:'reward',fish:cash()});
    q('[data-page=food]').click();
    q('[data-item=cube]').click();
    q('.serve').click();
    assert(!book.opened,'cat feed overlay');
    await until(() => coins() === 9 && !state().order, 'feed not settled', 14000);
    assert(state().full > 73, 'meal gain');
    const dump = deskSave.parse(deskSave.dump());
    assert(dump.coins === 9 && dump.koude.care && dump.jimi.care, 'save balance');
    await report({stage:'fed',fish:coins(),full:state().full});
    await pause(300);
    open();
    assert(cash()==='9','reopened wallet');
    await report({stage:'reopened'});
    q('[data-page=earn]').click();
    q('[data-job=hunt]').click();
    await until(() => q('.huntbar') && q('.mouse'), 'shop to hunt');
    q('.huntbar button').click();
    assert(!q('.huntbar'), 'hunt did not stop');
    for (const selector of ['.pop', '.pet-talk']) {
      const node = q(selector), style = getComputedStyle(node);
      assert(node.textContent && style.backgroundColor==='rgba(0, 0, 0, 0)' &&
        style.borderTopWidth==='0px' && style.boxShadow==='none' && style.textShadow!=='none' &&
        style.pointerEvents==='none','opaque pet feedback '+selector);
    }
    await report({stage:'hunt'});
    assert(!await invoke('confirm_import', {fish:12}), 'Escape accepted import');
    assert(await invoke('confirm_import', {fish:45}), 'import confirmation ignored');
    await invoke('transfer_error', {saving:false});
    await pause(300);
    await invoke('hide_pet');
    await invoke('pet_ready');
    sessionStorage.setItem('reloading', '1');
    location.reload();
  } catch (e) { await report({failed:true, reason:String(e), trace:e.stack}); }
})();
