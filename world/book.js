'use strict';

window.createDeskBook = function(life,nest,living,native) {
  const {make,icon:pic,facePic}=createPetArt();
  const {state,prefs,room,furniture,events,badges,history}=life;
  const portrait=companion.portrait;
  const button=(name,run,cls='')=>make('button',{type:'button',className:cls,onclick:run},name);
  const row=(cls,...kids)=>make('div',{className:cls},...kids);
  const el=make('section',{className:'desk-book',hidden:true,tabIndex:-1});
  el.dataset.deskHit='';el.dataset.book='';
  el.setAttribute('role','dialog');el.setAttribute('aria-label','同桌小屋');
  const cash=make('b'),day=make('span'),heart=make('span');
  const head=make('header',{},nest.picture('house'),make('strong',{},'同桌小屋'),day,
    row('book-cash',pic('coin'),cash),button('×',()=>close(true),'book-close'));
  head.lastChild.setAttribute('aria-label','关闭小屋');
  const tabs=make('nav');tabs.setAttribute('aria-label','同桌小屋导航');
  const body=make('div',{className:'book-body'});
  const foot=make('footer',{},heart);
  const names={shop:'小铺',home:'小窝',diary:'日记',album:'成就',settings:'设置'};
  const tabButtons={};
  for(const [id,text] of Object.entries(names)) {
    const b=tabButtons[id]=button(text,()=>{
      if(lesson && (id==='shop'||id==='home'))return tour(id==='home'?3:2);
      if(lesson)setLesson(0);
      show(id);
    });
    b.dataset.tab=id;tabs.append(b);
  }
  const status=make('span',{className:'book-status'});
  status.setAttribute('role','status');
  foot.append(status);
  el.append(head,tabs,body,foot);
  let tab='shop',grab=null,placed=false,oldFocus,task;
  const pad=n=>String(n).padStart(2,'0');
  const date=t=>{const d=new Date(t);return d.getMonth()+1+' 月 '+d.getDate()+' 日';};
  const clock=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
  const historyIcons={fish:'fish',roll:'apple',hide:'bush',dig:'chest',race:'flag'};
  let lesson=0;
  const lessons=[null,
    ['welcome',null,''],
    ['shop','food','选好食物再喂食。两只共用金币。'],
    ['home',null,'把家具拖到桌面，点一下就能玩。'],
    ['shop','work','可以一起上班，工资自动到账。'],
  ];
  const dots=row('guide-dots',...lessons.slice(1).map(()=>make('i')));
  dots.setAttribute('aria-hidden','true');
  const tip=make('span',{className:'guide-tip'});
  tip.setAttribute('role','status');
  const previous=button('上一步',()=>tour(lesson-1),'book-outline guide-prev');
  const next=button('下一步',()=>lesson===4?close(true):tour(lesson+1),'book-main guide-next');
  const controls=row('guide-controls',dots,tip,previous,next);
  el.append(controls);
  function setLesson(step) {
    lesson=step;
    if(step)el.dataset.guideStep=step;
    else delete el.dataset.guideStep;
    const name=step?'新手引导':'同桌小屋';
    head.querySelector('strong').textContent=name;
    el.setAttribute('aria-label',name);
    head.lastChild.textContent=step?'跳过':'×';
    head.lastChild.setAttribute('aria-label',step?'跳过新手引导':'关闭小屋');
    tip.textContent=lessons[step]?.[2]||'';
    previous.hidden=step<=1;
    next.textContent=step===4?'完成':'下一步';
    [...dots.children].forEach((dot,i)=>dot.classList.toggle('current',i+1===step));
    summary();
  }
  function tour(step=1) {
    const [page,view]=lessons[step];
    open(page,view,step);
    if(step===1)saveNumber('guide',1);
    if(step>1)next.focus({preventScroll:true});
  }
  el.addEventListener('keydown',e=>{
    if(lesson && e.target===el && e.key==='Enter' && !e.repeat){e.preventDefault();next.click();}
  });
  body.addEventListener('click',event=>{
    if(!lesson)return;
    const page=event.target.closest('[data-page]')?.dataset.page;
    if(page)setLesson(page==='food'?2:page==='work'?4:0);
  });
  function balance() {
    cash.textContent=deskWallet.display;
    const name=deskWallet.unlimited?'无限金币':deskWallet.coins+' 金币';
    cash.parentElement.title='共用钱包 · '+name;
    cash.parentElement.setAttribute('aria-label','共用钱包，'+name);
  }
  deskWallet.subscribe(balance);
  function summary() {
    balance();
    day.textContent=lesson?lesson+' / 4':'相伴 '+state.days+' 天';
    heart.replaceChildren(tile('heart'),'默契 '+state.bond);
    if(!status.dataset.message)status.textContent=state.bond<5?'5 点解锁追逐':state.bond<12?'12 点解锁看风景':'';
  }
  function message(text) {
    if(lesson)tip.textContent=text;
    status.textContent=text;status.dataset.message='true';
  }
  function sceneArt(cat='happy',buddy='front',k,night=life.night()) {
    const sky=row('postcard'+(night?' evening':''));
    sky.setAttribute('aria-hidden','true');
    const left=facePic(cat), right=portrait(buddy);
    left.className='bo-cat';right.className='bo-buddy';
    sky.append(make('i'),make('i'),make('i'),left,right);
    if(k){
      const item=nest.picture(k);
      item.className='px bo-gift';sky.append(item);
    }
    return sky;
  }
  function banner(name,caption,scene) {
    const b=row('book-banner',row('',make('strong',{},name),...(caption?[make('p',{},caption)]:[])),scene);
    body.append(b);
  }
  function home() {
    const n=Object.values(room).filter(item=>item.on).length;
    banner('已摆放 '+n+' / '+Object.keys(furniture).length,'',sceneArt('happy','front','house'));
    const grid=row('book-grid');
    for(const [key,[name,price]] of Object.entries(furniture)){
      const item=room[key];
      const image=nest.picture(key);
      const cost=item?.on?'收起':item||deskWallet.unlimited?'摆上':price?price+' 金币':'免费摆放';
      const change=button(cost,()=>{
        if(!nest.toggle(key))return message('还差 '+(price-deskWallet.coins)+' 金币');
        const pos=body.scrollTop;
        show('home');body.scrollTop=pos;
        message(name+(room[key].on?'已摆好':'已收好'));
        body.querySelector('[data-good="'+key+'"] .book-buy')?.focus({preventScroll:true});
      },'book-buy'+(item?.on?' placed':''));
      change.setAttribute('aria-label',name+'，'+cost);
      const actions=row('good-actions',change);
      if(item?.on) {
        const use=button('使用',()=>{
          close(false);
          nest.use(key);
        },'book-use');
        use.setAttribute('aria-label','使用'+name);
        actions.prepend(use);
      }
      const card=row('book-good',row('good-pic',image),row('good-info',make('b',{},name),actions));
      nest.draggable(key,card,{
        begin(){el.classList.add('placing');},
        end(placed){
          el.classList.remove('placing');
          if(placed)close(false);
          if(placed===false)message('还差 '+(price-deskWallet.coins)+' 金币');
        }
      });
      card.dataset.good=key;grid.append(card);
    }
    body.append(grid);
  }
  function diary() {
    const entries=state.log;
    const count=entries.filter(entry=>new Date(entry.t).toDateString()===new Date().toDateString()).length;
    banner('今日 '+count+' 条','',sceneArt('wink','pat','chest'));
    const list=row('diary-list');
    let prev;
    for(const {id,t,score,coins} of entries){
      const d=new Date(t).toDateString();
      if(d!==prev)list.append(make('h4',{},date(t),make('small',{},'星期'+'日一二三四五六'[new Date(t).getDay()])));
      prev=d;
      const game=history[id];
      const symbol=game?nest.picture(historyIcons[id]):furniture[id]?nest.picture(id):
        id.endsWith('Cat')?pic('cat'):id.endsWith('Buddy')?portrait('front'):tile('heart');
      const detail=game?' · '+score+' '+game[1]:id.startsWith('shift')?life.shiftNotes[score]||'':'';
      const line=row('diary-line',make('time',{},clock(t)),symbol,make('span',{},events[id]+detail));
      if(coins)line.append(make('b',{},'+'+coins+' 金币'));
      list.append(line);
    }
    body.append(list);
  }
  function album() {
    const art=[
      ['heart','pat'],['excited','ball','flag'],['sleep','sleep',null,true],['happy','front','house'],
      ['wink','sniff','bush'],['shades','sleep','chest'],['lick','eat','apple'],['star','ball','flag'],
      ['laugh','front','medal'],['shy','pat','house',true],
    ];
    const n=Object.keys(state.badges).length;
    body.append(row('album-intro',make('b',{},'纪念相册'),make('span',{},n+' / '+badges.length+' 张')));
    const grid=row('book-grid badge-grid');
    badges.forEach(([k,name,rule],i)=>{
      const at=state.badges[k];
      const card=row('badge-card'+(at?'':' locked'),sceneArt(...art[i]),
        row('badge-info',make('b',{},name),make('span',{},at?date(at):'未解锁')),make('small',{},rule));
      card.dataset.badge=k;grid.append(card);
    });
    body.append(grid);
  }
  function developer() {
    const line=row('book-code');
    function draw() {
      const active=deskWallet.unlimited;
      const field=make('input',{type:'text',autocomplete:'off',spellcheck:false,maxLength:32,placeholder:'输入代码'});
      field.setAttribute('aria-label','开发者代码');
      field.setAttribute('autocapitalize','characters');
      const apply=button(active?'关闭':'启用',()=>{
        if(!deskWallet.setUnlimited(active?false:field.value)){
          field.setAttribute('aria-invalid','true');
          field.value='';field.placeholder='代码有误';
          field.focus({preventScroll:true});
          return;
        }
        draw();
        line.querySelector(active?'input':'button').focus({preventScroll:true});
      },active?'book-outline':'book-main');
      field.onpointerdown=()=>{if(!document.hasFocus())native?.focusBook?.().catch(()=>{});};
      field.oninput=()=>{field.removeAttribute('aria-invalid');field.placeholder='输入代码';};
      field.onkeydown=e=>{
        if(e.key==='Enter' && !e.isComposing){
          e.preventDefault();e.stopPropagation();
          if(!e.repeat)apply.click();
        }
      };
      const state=make('span',{},'∞ 无限金币');
      state.setAttribute('role','status');
      line.replaceChildren(make('b',{},'开发者代码'),active?state:field,apply);
    }
    draw();
    return line;
  }
  function settings() {
    const group=row('book-range');
    for(const [key,name] of [['bar','任务栏'],['lower','桌面下部'],['desk','全桌面']]) {
      const b=button(name,()=>{
        prefs.range=key;life.save();living.settings();
        for(const other of group.children)other.setAttribute('aria-pressed',other===b);
      });
      b.dataset.range=key;b.setAttribute('aria-pressed',prefs.range===key);group.append(b);
    }
    body.append(row('setting-title',make('b',{},'活动范围'),group));
    const items=[
      ['social','自主互动'],['rhythm','昼夜作息'],['reminders','彩蛋提醒'],['avoid','鼠标避让'],
      ['edges','窗沿散步'],['useHome','自动使用家具'],
      ...(native?[['fullscreen','全屏时隐藏'],['travel','跨屏散步']]:[])
    ];
    for(const [key,name] of items){
      const b=button('',()=>{
        prefs[key]=!prefs[key];life.save();living.settings();
        b.setAttribute('aria-checked',prefs[key]);
      },'book-toggle');
      b.dataset.pref=key;b.setAttribute('role','switch');b.setAttribute('aria-checked',prefs[key]);
      b.setAttribute('aria-label',name);
      b.replaceChildren(make('b',{},name),make('i'));
      body.append(b);
    }
    if(native?.updates)body.append(...native.updates);
    const replay=button('重新查看',()=>tour(),'book-outline');
    replay.setAttribute('aria-label','重新查看新手引导');
    body.append(row('guide-replay',make('b',{},'新手引导'),replay),developer());
  }
  function show(k,view) {
    if(!Object.hasOwn(names,k)&&!(lesson===1&&k==='welcome'))return;
    nest.cancelCard();
    tab=k;
    for(const [id,b] of Object.entries(tabButtons))b.setAttribute('aria-pressed',id===k);
    delete status.dataset.message;summary();
    body.replaceChildren();
    el.dataset.book=k;
    if(k==='welcome')body.append(createPetWelcome(make));
    else if(k==='shop')desk.mountShop(body,view);
    else ({home,diary,album,settings})[k]();
    body.scrollTop=0;
    if(el.isConnected)position(el.offsetLeft,el.offsetTop);
  }
  function position(x,y) {
    el.style.left=clamp(x,6,Math.max(6,w-el.offsetWidth-6))+'px';
    el.style.top=clamp(y,6,Math.max(6,base-el.offsetHeight-6))+'px';
  }
  function open(id='shop',view,step=0) {
    desk.closeMenu();
    if(lesson||step)setLesson(step);
    if(el.hidden)oldFocus=document.activeElement;
    document.body.append(el);
    el.hidden=false;
    task?.classList.add('open','front');
    if (id==='shop' && !view && deskWallet.work.shifts.length) view='work';
    life.today();show(id,view);
    if(!placed)position((w-el.offsetWidth)/2,Math.min((base-el.offsetHeight)*.35,base-el.offsetHeight-124));
    el.focus({preventScroll:true});
  }
  function close(focus) {
    if (el.hidden)return;
    nest.cancelCard();
    el.hidden=true;el.remove();body.replaceChildren();
    if(lesson){setLesson(0);tab='shop';}
    task?.classList.remove('open','front');
    if(focus && oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
  }
  if(!native){
    const b=button('',()=>open());
    b.replaceChildren(nest.picture('house'),make('span',{},'同桌小屋'));
    b.title='同桌小屋';
    $('#icons').insertBefore(b,$('#icons').lastElementChild);
    task=button('',()=>el.hidden?open(tab):close(false));
    task.title=b.title;task.setAttribute('aria-label',b.title);
    task.append(nest.picture('house'));
    $('#apps').insertBefore(task,$('#apps').lastElementChild);
  }
  head.onpointerdown=e=>{
    if(e.button||e.target.closest('button'))return;
    head.setPointerCapture(e.pointerId);grab={id:e.pointerId,x:e.clientX-el.offsetLeft,y:e.clientY-el.offsetTop};
  };
  head.onpointermove=e=>{
    if(grab?.id===e.pointerId){placed=true;position(e.clientX-grab.x,e.clientY-grab.y);}
  };
  head.onlostpointercapture=head.onpointerup=head.onpointercancel=()=>{grab=null;};
  el.oncontextmenu=e=>e.preventDefault();
  addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!el.hidden&&!e.defaultPrevented&&!desk.menuOpen){
      e.preventDefault();close(true);
    }
  });
  addEventListener('resize',()=>{
    if(!el.hidden)position(placed?el.offsetLeft:(w-el.offsetWidth)/2,placed?el.offsetTop:Math.min((base-el.offsetHeight)*.35,base-el.offsetHeight-124));
  });
  life.subscribe(()=>{
    if(el.hidden)return;
    summary();
    if(tab==='diary'||tab==='album'){
      const offset=body.scrollTop;
      show(tab);body.scrollTop=offset;
    }
  });
  return {open,close,tour,get opened(){return !el.hidden;}};
};
