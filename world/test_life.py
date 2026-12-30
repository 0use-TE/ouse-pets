"""同桌小屋的离线回归。通过本页的动画帧推进桌宠互动，不写用户的存档。"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ENTRIES = [ROOT/'index.html', ROOT/'dist/小小同桌.html']
CLOCK = """
let testTime=200,nextFrameId=0;
window.framesById=new Map();
Object.defineProperty(performance,'now',{value:()=>testTime});
window.requestAnimationFrame=fn=> {framesById.set(++nextFrameId,fn);return nextFrameId};
window.cancelAnimationFrame=id=>framesById.delete(id);
window.stepTime=ms=>{for(let i=0;i<ms;i+=40){
  testTime+=40;
  const batch=Array.from(framesById);framesById.clear();
  batch.forEach(([id,cb])=>cb(testTime));
}};
"""


def load(browser, file, width=1024, height=760, manual=False, simulate=False):
    page = browser.new_page(viewport={'width': width, 'height': height}, offline=True,
                            reduced_motion='no-preference' if manual else 'reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: errors.append(r.url[:120]))
    page.set_default_timeout(4500)
    page.add_init_script("localStorage.setItem('desk-met','1');")
    if manual:
        script=CLOCK
        if simulate:
            script=script.replace('testTime+=40;', 'testTime+=40;runIntervals();')+"""
            const realDate=Date, noon=new realDate(2026,11,24,14).valueOf(), timers=[];
            let offset=0;
            window.advanceClock=ms=>{offset+=ms;};
            window.Date=class extends realDate{
              constructor(...args){if(!args.length)super(noon+testTime+offset);else super(...args);}
              static now(){return noon+testTime+offset;}
            };
            let seed=23;
            Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
            window.setInterval=(fn,ms)=>timers.push({fn,ms,next:testTime+ms});
            function runIntervals(){for(const t of timers)if(testTime>=t.next){t.next+=t.ms;t.fn();}}
            """
        page.add_init_script(script)
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('atlas.naturalWidth && framesById.size>2' if manual else 'previous>0', polling=50)
    if manual:
        page.evaluate('stepTime(80)')
    return page, errors


def ui(browser, file, width):
    page, errors = load(browser, file, width, 640 if width > 360 else 568)
    ev, click = page.evaluate, page.click
    for pet in ['#buddy', '#tray']:
        click(pet)
        house = page.get_by_role('menuitem', name='同桌小屋', exact=True)
        expect(house).to_be_visible()
        assert house.evaluate("""button => {
          const icon=button.querySelector('canvas').getBoundingClientRect();
          const slot=button.querySelector('.ico').getBoundingClientRect();
          return icon.width>0 && icon.width<=slot.width && icon.height<=slot.height &&
            icon.top>=slot.top && icon.bottom<=slot.bottom && icon.right<=slot.right;
        }""")
        house.click()
        expect(page.get_by_role('dialog', name='同桌小屋')).to_be_visible()
        expect(page.locator('.shop')).to_have_attribute('data-owner','koude' if pet=='#buddy' else 'jimi')
        expect(page.locator('.win[data-app=shop]')).to_have_count(0)
        page.keyboard.press('Escape')
        expect(page.locator('.desk-book')).to_have_count(0)
    click('#apps [aria-label=同桌小屋]')
    expect(page.locator('[data-book=shop] .shop')).to_be_visible()
    click('[data-tab=home]')
    expect(page.locator('.shop')).not_to_be_visible()
    click('[data-tab=settings]')
    assert ev("""[...document.querySelectorAll('.book-toggle')].map(b=>b.innerText)""") == [
        '自主互动', '昼夜作息', '彩蛋提醒', '鼠标避让', '窗沿散步', '自动使用家具']
    expect(page.locator('.book-body p,.book-body small')).to_have_count(0)
    click('[data-pref=reminders]')
    expect(page.locator('[data-pref=reminders]')).to_have_attribute('aria-checked','false')
    click('[data-pref=social]')
    expect(page.locator('[data-pref=social]')).to_have_attribute('aria-checked','false')
    click('[data-range=bar]')
    assert ev('roamHeight(128,20,600,88)') == 0
    click('[data-range=desk]')
    assert ev('roamLimit(600,88)') == 500
    for tab in ['home','shop','diary','album','settings','home']:
        click(f'[data-tab={tab}]')
        assert ev("""() => {
          const panel=$('.desk-book'),body=$('.book-body'),r=panel.getBoundingClientRect();
          return r.bottom<=base && r.left>=0 && r.right<=w &&
            body.scrollWidth<=body.clientWidth+1 && panel.scrollWidth<=panel.clientWidth+1;
        }"""), (width,tab)
    click('[data-good=tree] .book-buy')
    assert ev("!life.room.tree && deskWallet.coins===10")
    for _ in range(3):
        click('[data-good=post] .book-buy')
    assert ev("life.room.post.on && deskWallet.coins===5")
    click('[data-good=bowl] .book-buy')
    click('.book-close')
    obj=page.locator('[data-furniture=post]')
    r=obj.bounding_box()
    page.mouse.move(r['x']+r['width']/2,r['y']+8)
    page.mouse.down()
    page.mouse.move(width*.72,r['y']+8,steps=5)
    page.mouse.up()
    assert abs(ev("life.room.post.x")-.72)<.02
    pos=ev('life.room.post.x')
    assert ev("""() => {
      const backup=JSON.parse(deskSave.dump());
      if(backup.coins!==5 || backup.life.prefs.social || backup.life.prefs.range!=='desk')return false;
      for(const bad of [{days:-3},{prefs:{range:'garage'}},{log:[{id:'<script>'}]},
        {room:{bowl:{on:true,x:2}}},{earned:20}]){
        try{deskSave.restore({...backup,life:{...backup.life,...bad}});return false;}catch{}
      }
      if(JSON.parse(localStorage['desk-wallet']).coins!==5)return false;
      nest.toggle('post');
      deskSave.restore(backup);
      delete backup.life; // 老版双宠存档保留当前的小屋和日记
      deskSave.restore(backup);
      return true;
    }""")
    page.reload()
    page.wait_for_function('previous>0')
    assert ev("!life.prefs.social && !life.prefs.reminders && life.prefs.range==='desk' && life.room.post.on && life.room.bowl.on")
    assert ev("life.room.post.x") == pos
    click('#icons [title=同桌小屋]')
    expect(page.locator('[data-book=shop] .shop')).to_be_visible()
    expect(page.locator('[data-tab=games], [data-mini]')).to_have_count(0)
    assert ev("typeof createDeskArcade==='undefined'")
    assert not errors, errors
    page.close()
    print('PASS',file.name,width,'unified shop, settings, furniture, saves',flush=True)


def furniture(browser, file):
    page, errors = load(browser, file, manual=True, simulate=True)
    # Windows 为静态摆件缓存透明度轮廓。跑轮更换帧时只改变踏板颜色，不能扩大命中区域。
    page.evaluate("""() => {
        const pixels=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer);
        const {specs,get}=deskFurniture;
        for (const k of Object.keys(life.furniture)) {
            const a=pixels(get(k)), spec=specs[k];
            if (!a.some(Boolean) || a.length!==spec.w*spec.h) throw Error('空白素材 '+k);
            if (spec.front && pixels(get(k,0,true)).some((n,i)=>n && n!==a[i]))
                throw Error('前景与底图错位 '+k);
        }
        const wheel=pixels(get('wheel')), {w:width,h:height}=specs.wheel;
        const baseStart=(height-9)*width;
        for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
            if (!!wheel[y*width+x]!==!!wheel[(y+1)*width-1-x]) throw Error('跑轮左右轮廓不对称');
        }
        for (let j=1;j<16;j++) {
            const frame=pixels(get('wheel',j));
            if (frame.some((n,i)=>!!n!==!!wheel[i]) || !frame.some((n,i)=>n!==wheel[i]) ||
                frame.slice(baseStart).some((n,i)=>n!==wheel[baseStart+i]))
                throw Error('跑轮轮廓或支架变化 '+j);
        }
    }""")
    assert not errors, errors
    page.close()
    for key in ['wheel','bedroll','tree','mat','mat-interrupt']:
        page, errors = load(browser, file, manual=True, simulate=True)
        result=page.evaluate("""test => {
            const k=test.split('-')[0];
            deskWallet.earn(60);
            life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
            nest.toggle(k);
            if (!nest.use(k)) return '无法使用';
            stepTime(240);
            if (test===k) {
                for (let i=0;i<400 && !life.state.counts[k];i++) stepTime(40);
                stepTime(400);
                if (life.state.counts[k]!==1) return '未到达';
                const level=nest.seat(k);
                if (k!=='tree' && Math.abs(rise-level)>1) return '扣嘚位置';
                if ((k==='mat'||k==='tree') && Math.abs(jimi.state.rise-level)>1) return '基米位置';
                if (k==='wheel') {
                    const phase0=phase;
                    stepTime(1100);
                    if (phase0===phase || actor.dataset.gait!=='forward') return '跑姿';
                }
                if (deskFurniture.specs[k].front) {
                    const front=document.querySelector('[data-front='+k+']');
                    const back=document.querySelector('[data-furniture='+k+'] canvas');
                    if (!front || getComputedStyle(front).pointerEvents!=='none') return '前景挡住鼠标';
                    const r=front.getBoundingClientRect(), b=back.getBoundingClientRect();
                    if (Math.abs(r.bottom-base)>1 || r.left!==b.left || r.width!==b.width ||
                        r.top!==b.top || r.height!==b.height) return '前景未贴合';
                }
            }
            nest.toggle(k);
            stepTime(1800);
            // 收起时等待扣嘚跳下、走完返程，确认落地后没有悬空。
            for(let i=0;i<200 && companion.visitingToy && mode==='walk';i++)stepTime(40);
            if (document.querySelector('[data-front], [data-furniture]') || nest.busy || scene) return '未收好';
            if ((k!=='tree' && (rise || dropHeight)) || ((k==='mat'||k==='tree') && jimi.state.rise)) return '收起后悬空';
            if (k==='mat' && test===k && (mode!=='sleep' || jimi.state.act!=='doze')) return '垫子打断了睡眠';
            return 'ok';
        }""",key)
        assert result=='ok',(key,result)
        assert not errors, errors
        page.close()
    print('PASS',file.name,'artwork, 16 wheel frames, seats and removal',flush=True)


def activities(browser,file):
    page, errors=load(browser,file,manual=True)
    ev=page.evaluate
    results=ev("""() => {
      const log=[];deskWallet.earn(100);life.prefs.social=false;life.prefs.useHome=false;
      for(const key of Object.keys(life.furniture)){
        nest.toggle(key);nest.use(key);
        for(let i=0;i<45;i++){
          stepTime(1000);
          if(life.state.counts[key])break;
        }
        log.push([key,life.state.counts[key]]);
        stepTime(6200);
        nest.toggle(key);nest.stop();stopScene();
        jimi.do('idle');change('idle');
      }
      return log;
    }""")
    assert len(results)==6 and all(n==1 for _,n in results),results
    assert ev("deskWallet.coins===62 && life.state.badges.nest>0")
    page.close()
    assert not errors, errors
    page, errors=load(browser,file,manual=True)
    results=page.evaluate("""() => {
      const log=[];life.prefs.social=false;life.state.bond=15;
      const initial=likes;
      for(const key of ['shy','watch','chase','peek','nap','ball','hug']){
        if(key==='peek')nap();else change('idle');
        jimi.do('idle');living.play(key,true);
        for(let i=0;i<20;i++){
          stepTime(1000);if(life.state.counts[key])break;
        }
        if(key==='peek' && (mode!=='sleep' || !napDuration))return '打断睡眠';
        log.push([key,life.state.counts[key]]);
        stepTime(1400);
      }
      if(deskWallet.coins!==10 || initial!==likes || life.state.bond!==22)return '奖励异常';
      return log;
    }""")
    assert len(results)==7 and all(n==1 for _,n in results),results
    assert not errors,errors
    print('PASS',file.name,'6 home activities, 7 duo scenes',flush=True)
    page.close()


def trips(browser, file):
    page, errors = load(browser, file, 960, 680, manual=True, simulate=True)
    ev=page.evaluate
    for side in [-1,1]:
        ev("""side=>{
            life.prefs.social=life.prefs.avoid=false;
            jimi.stay=true;
            restoreSpot({x:side<0?.24:.76, up:85});
            window.startX=x;
            if(companion.shop(()=>{}).act('trip')) throw Error('无法出门');
            const startPhase=phase;
            stepTime(480);
            if(game.hidden || game.dataset.trip!=='going' || (x-startX)*side<30 ||
                mode!=='walk' || dir!==side || phase===startPhase || actor.dataset.gait!=='forward')
                throw Error('出门动画');
            if(side<0){
                const mid=x;
                companion.recall();
                if (game.hidden || x!==mid || dir!==1) throw Error('没有原地掉头');
                stepTime(900);
                if(Math.abs(x-startX)>1 || companion.busy() || perch!==85 || deskWallet.coins!==10)
                    throw Error('半途召回');
            }
        }""",side)
    page.set_viewport_size({'width':1150,'height':680})
    ev("""() => {
        let crossed=false;
        for(let i=0;i<120 && !game.hidden;i++){
            stepTime(40);
            if(x>w && !game.hidden) crossed=true;
        }
        if(!crossed || !game.hidden || !companion.away()) throw Error('未完整越过屏幕边缘');
        localStorage.setItem('koude-spot',JSON.stringify({x:.18,up:85}));
    }""")
    page.reload()
    page.wait_for_function("atlas.naturalWidth && framesById.size>2",polling=50)
    ev("""() => {
        if(!game.hidden || !companion.away())throw Error('重新打开后提前回来');
        advanceClock(601000); stepTime(1040);
        if(game.hidden || game.dataset.trip!=='back' || x<w-size || dir!==-1) throw Error('没有从原来一侧回来');
        const amount=deskWallet.coins;
        if(amount<13 || amount>16 || life.state.counts.tripBuddy!==1)throw Error('收获结算');
        for(let i=0;i<120 && companion.traveling;i++)stepTime(40);
        if(mode!=='roll'||Math.abs(x-w*.76)>1 || perch!==85)throw Error('回家没有回到原位');
        stepTime(4000);
        if(game.dataset.trip || companion.busy() || deskWallet.coins!==amount ||
           life.state.counts.tripBuddy!==1 || localStorage.getItem('koude-route'))throw Error('重复结算');
    }""")
    assert not errors, errors
    page.close()
    print('PASS',file.name,'walk out, recall, resize, reload, timed return, single reward',flush=True)


def reminders(browser,file):
    page,errors=load(browser,file,manual=True,simulate=True)
    page.evaluate("""() => {
        life.prefs.social=life.prefs.avoid=false;
        jimi.stay=true;
        change('sleep');stepTime(89000);
        advanceClock(9*3600000);
        jimi.do('doze');stepTime(2200);
        if(life.state.reminders.bedtime || mode!=='sleep')throw Error('打断睡眠');
        living.surface({quiet:true});
        change('idle');stepTime(1200);
        living.surface({quiet:false});
        book.open('settings');stepTime(1200);
        book.close();
        if(life.state.reminders.bedtime)throw Error('静默或面板打开时提醒');
        if(companion.shop(()=>{}).act('focus'))throw Error('未能进入专注');
        jimi.do('idle');stepTime(1200);
        if(life.state.reminders.bedtime)throw Error('专注时提醒');
        advanceClock(26*60000);stepTime(1200);
        $('#notice').hidden=true;
        jimi.do('doze');change('idle');
        x=goal=bound(0);stepTime(1200);
        const el=$('.pet-note');
        if(el?.dataset.note!=='bedtime' || actor.dataset.face!=='yawn' || jimi.state.act!=='doze')
            throw Error('缺少睡前彩蛋');
        const r=el.getBoundingClientRect();
        if(r.left<0 || r.right>w || r.top<0 || getComputedStyle(el).pointerEvents!=='none')
            throw Error('彩蛋越界或拦截点击');
        document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
        if($('.pet-note'))throw Error('未能收起');
        advanceClock(2*3600000);
        stepTime(14500); jimi.do('idle');stepTime(1600);
        if($('.pet-note'))throw Error('过零点重复提醒');
    }""")
    assert not errors,errors
    page.close()
    print('PASS',file.name,'bedtime, sleep, quiet mode, focus and midnight',flush=True)


def autonomy(browser,file):
    page,errors=load(browser,file,manual=True,simulate=True)
    result=page.evaluate("""() => {
      life.prefs.range='desk';
      const social=new Set();
      let sleep=0, high=0;
      for(let i=0;i<1500;i++){
        stepTime(400);
        if(mode==='sleep')sleep++;
        high=Math.max(high,rise,jimi.state.rise);
        if(jimi.state.y < -5 || feetY()>base+1)throw Error('越过屏幕');
        if(living.activity || scene)social.add(living.activity||scene.kind);
      }
      return [sleep/1500,high,Array.from(social),deskWallet.coins];
    }""")
    assert .7<result[0]<.96 and result[1]>230 and len(result[2])>=2 and result[3]==10,result
    assert not errors, errors
    page.close()
    page,errors=load(browser,file,manual=True,simulate=True)
    assert page.evaluate("""() => {
      life.prefs.social=false;
      for (const [x,y] of [[40,420],[455,315]]){
        const box=document.createElement('div');box.className='win';
        box.style.cssText='left:'+x+'px;top:'+y+'px;width:360px;height:130px';
        document.body.append(box);
      }
      if(!living.walkEdge())return false;
      stepTime(27500);
      return life.state.counts.edge===2 && !jimi.state.perch && !jimi.state.rise;
    }""")
    assert page.evaluate("""() => {
      jimi.stay=true;change('idle');x=goal=w*.55;rise=goalRise=0;
      const pointer=dx=>dispatchEvent(new PointerEvent('pointermove',{
        pointerType:'mouse',clientX:x+dx,clientY:feetY()-size*.36}));
      pointer(280);stepTime(40);pointer(70);
      if(!stroll || goal>=x)return false;
      stepTime(8000);
      if(mode!=='sleep')return false;
      const initial=x;
      pointer(200);stepTime(80);pointer(70);
      return x===initial && mode==='sleep';
    }""")
    assert not errors, errors
    print('PASS',file.name,'autonomy, ledges, cursor',result,flush=True)
    page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for i,entry in enumerate(ENTRIES):
            ui(b,entry,1024 if i==0 else 320)
            trips(b,entry)
            reminders(b,entry)
            furniture(b,entry)
            activities(b,entry)
        autonomy(b,ENTRIES[0])
        b.close()
