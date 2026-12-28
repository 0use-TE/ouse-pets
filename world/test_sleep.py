"""真实指针拖睡宠、搬动已占用家具。在隔离页面中推进两套动画时钟。"""
from playwright.sync_api import sync_playwright
from test_life import ENTRIES, load


def room(browser, file):
    page, errors = load(browser, file, manual=True, simulate=True)
    page.evaluate("""life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
      life.prefs.range='desk';life.save();deskWallet.earn(75)""")
    return page, errors


def point(page, cat):
    return page.evaluate("""cat=>cat ? [catMid(jimi.state),jimi.state.y+155*jimi.state.scale] :
      [x,pet.getBoundingClientRect().bottom-size*.36]""", cat)


def sleeping(page, cat):
    return page.evaluate("jimi.state.act==='doze' && jimi.state.frame<46" if cat else "mode==='sleep'")


def sleepers(browser, file):
    page, errors = room(browser, file)
    ev, mouse = page.evaluate, page.mouse
    ev("jimi.do('doze');nap();stepTime(2200)")
    assert ev("""() => {
      const z=$('#reaction svg.zzz'), r=z.getBoundingClientRect(), style=getComputedStyle(z);
      return z.querySelectorAll('path').length===6 && style.textShadow==='none' &&
        style.pointerEvents==='none' && r.width>=30 && r.bottom<feetY()-size*.7;
    }""")
    for cat in (True, False):
        px,py = point(page,cat)
        mouse.move(px,py)
        mouse.down()
        mouse.move(px+90,py-148,steps=4)
        ev("stepTime(680)")
        assert sleeping(page,cat) and ev("!!$('[data-carried]')")
        mouse.up()
        ev("stepTime(480)")
        xx,yy = point(page,cat)
        assert abs(xx-px-90)<1 and abs(yy-py+148)<1 and sleeping(page,cat)
        assert ev("!$('[data-carried]') && !scene")
        spot = ev("JSON.parse(localStorage['"+('jimi' if cat else 'koude')+"-spot'])")
        assert abs(spot['up']-148)<1
    # 让两只在地面紧挨着，不能触发自动贴贴。
    for cat,mid in [(True,370),(False,455)]:
        px,py=point(page,cat)
        mouse.move(px,py)
        mouse.down()
        mouse.move(mid,py+148,steps=3)
        mouse.up()
        ev("stepTime(200)")
    assert ev("!scene && !perch && !jimi.state.perch")
    assert sleeping(page,True) and sleeping(page,False)
    for cat in (True,False):
        mouse.click(*point(page,cat))
        ev("stepTime(1440)")
        assert not sleeping(page,cat)
        if cat:
            assert sleeping(page,False)
    # 贴近顶边时让睡眠标记换到有空间的一侧。
    page.emulate_media(reduced_motion='reduce')
    ev("change('sleep');stepTime(80)")
    for xx in (5,1019):
        mouse.move(*point(page,False))
        mouse.down()
        mouse.move(xx,5,steps=4)
        mouse.up()
        ev("stepTime(120)")
        assert ev("""() => {
          const z=$('.zzz'), r=z.getBoundingClientRect();
          return r.left>=0 && r.top>=0 && r.right<=w && getComputedStyle(z).animationName==='none';
        }""")
    assert not errors, errors
    page.close()
    print('PASS',file.name,'drag, save, no auto-hug, click to wake, Zzz at top corners',flush=True)


def grab(page, item, dx, dy, delay=320):
    r=item.bounding_box()
    px,py=r['x']+r['width']/2,r['y']+r['height']-7
    page.mouse.move(px,py)
    page.mouse.down()
    page.mouse.move(px+dx,py+dy,steps=5)
    page.evaluate('stepTime('+str(delay)+')')


def carry(page, item, key, owners):
    ev=page.evaluate
    pos='[catMid(jimi.state),jimi.state.rise,x,rise]'
    before=ev(pos)
    r=item.bounding_box()
    coins=ev('deskWallet.total')
    for cancel in (True,False):
        grab(page,item,-188,-110,4800 if key=='wheel' and cancel else 320)
        moved=item.bounding_box()
        assert abs(moved['x']-r['x']+188)<1 and abs(moved['y']-r['y']+110)<1,(key,moved,r)
        for cat in owners:
            idx=0 if cat else 2
            now=ev(pos)
            assert abs(now[idx]-before[idx]+188)<1 and abs(now[idx+1]-before[idx+1]-110)<1,(key,now,before)
            assert ev(('jimi.el' if cat else 'game')+'.dataset.riding')==key
            if key in ('bed','mat','bedroll'):
                assert sleeping(page,cat)
        if key=='wheel':
            assert ev("nest.running && mode==='walk'")
        assert ev("""() => {
          const front=$('[data-carried=front]'), back=$('[data-carried=""]');
          if(!back)return false;
          const r=back.getBoundingClientRect(), lip=front?.getBoundingClientRect();
          if(lip && (lip.left!==r.left || lip.bottom!==r.bottom))return false;
          const z=e=>+getComputedStyle(e).zIndex;
          return [...document.querySelectorAll('[data-riding]')].every(el=>z(el)>z(back) && (!front||z(el)<z(front)));
        }""")
        if cancel:
            page.keyboard.press('Escape')
        page.mouse.up()
        ev("stepTime(120)")
        assert not ev("!!$('[data-carried],[data-riding]')") and ev('deskWallet.total')==coins
        assert item.bounding_box()==(r if cancel else moved)
        for cat in owners:
            idx=0 if cat else 2
            assert abs(ev(pos)[idx]-before[idx]+(0 if cancel else 188))<1
            if key in ('bed','mat','bedroll'):
                assert sleeping(page,cat)

def shared(browser,file):
    for key in ['mat','wheel','bedroll','tree','post','bowl']:
        page,errors=room(browser,file)
        ev=page.evaluate
        ev("""k=>{
          // 模拟 Windows 的实色命中方式，猫画布的透明边不能拦下方的家具。
          jimi.el.querySelector('canvas').style.pointerEvents='auto';
          x=goal=430;perch=90;companion.dropped();
          life.place(k,{x:.62,up:.17});nest.toggle(k);nest.toggle(k);
          nest.use(k,false,'cat');
          for(let i=0;i<560 && !life.state.counts[k];i++)stepTime(40);
          stepTime(k==='mat'?2000:260);
        }""",key)
        item=page.locator('[data-furniture='+key+']')
        carry(page,item,key,[True,False] if key=='mat' else [key not in ('wheel','bedroll')])
        assert ev("k=>life.state.counts[k]",key)==1
        if key=='mat':
            # 只抱走扣嘚，再次拖垫子时只带上基米。
            original=ev('x')
            page.mouse.move(*point(page,False))
            page.mouse.down()
            page.mouse.move(750,250,steps=4)
            page.mouse.up()
            ev('stepTime(360)')
            assert sleeping(page,False)
            before=ev('[catMid(jimi.state),x,perch]')
            grab(page,item,-105,72)
            assert ev('jimi.el.dataset.riding==="mat" && !game.dataset.riding')
            page.mouse.up()
            ev('stepTime(160)')
            assert abs(ev('catMid(jimi.state)')-before[0]+105)<1
            assert ev('[x,perch]')==before[1:] and sleeping(page,True) and sleeping(page,False)
            # 原样抱回去，同一张软垫恢复两只的归属，不触发第二次互动。
            xx,yy=point(page,False)
            page.mouse.move(xx,yy)
            page.mouse.down()
            page.mouse.move(original-105,yy+before[2]-ev("nest.seat('mat')"),steps=4)
            page.mouse.up()
            ev("stepTime(240)")
            grab(page,item,75,-65)
            assert ev('jimi.el.dataset.riding==="mat" && game.dataset.riding==="mat"')
            page.mouse.up()
            assert sleeping(page,True) and sleeping(page,False)
            assert ev("life.state.counts.mat===1")
        if key=='wheel':
            assert ev("""() => {
              for(let i=0;i<450 && companion.visitingToy;i++)stepTime(40);
              return !nest.running && !companion.visitingToy && x===430 && perch===90 && !rise;
            }""")
        assert not errors, (key,errors)
        page.close()
    print('PASS',file.name,'six occupied items, rollback, layer order, separate sleepers, wheel return',flush=True)


def approaching(browser,file):
    # 家具正在移动，两只尚未走到时不能瞬移。到达后即使指针没有再动，也应置于前后景之间。
    page,errors=room(browser,file)
    ev=page.evaluate
    ev("""life.place('mat',{x:.85,up:.26});nest.toggle('mat');nest.toggle('mat');
        nest.use('mat');stepTime(280)""")
    item=page.locator('[data-furniture=mat]')
    grab(page,item,-231,-97,120)
    assert ev("!$('[data-riding]') && !life.state.counts.mat && mode==='walk'")
    ev("for(let i=0;i<500 && !life.state.counts.mat;i++)stepTime(40);stepTime(320)")
    assert ev("""jimi.el.dataset.riding==='mat' && game.dataset.riding==='mat' &&
        Math.abs(rise-nest.seat('mat'))<1 && Math.abs(jimi.state.rise-rise)<1""")
    page.mouse.up()
    assert sleeping(page,True) and sleeping(page,False)
    assert not errors,errors
    page.close()
    print('PASS',file.name,'approach a moving mat and settle once',flush=True)


def personal(browser,file):
    for owner in ('jimi','koude'):
        cat=owner=='jimi'
        for key in ('bed','box'):
            page,errors=room(browser,file)
            ev=page.evaluate
            ev("""([owner,k])=>{
              const care=JSON.parse(localStorage[owner+'-care']);
              care.own[k]=1;
              localStorage[owner+'-care']=JSON.stringify(care);
              localStorage[owner+'-home']=JSON.stringify({on:{[k]:true},at:{[k]:.62},up:{[k]:.17}});
            }""",[owner,key])
            page.reload()
            page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
            ev('stepTime(80)')
            item=page.locator('[data-thing='+key+']').last
            r=item.bounding_box()
            page.mouse.click(r['x']+r['width']/2,r['y']+r['height']-7)
            ev("""([cat,k])=>{
              for(let i=0;i<500;i++){
                stepTime(40);
                if(cat ? jimiHome.inside===k : mode==='sleep'||mode==='sniff')break;
              }
              stepTime(k==='bed'?2000:200)
            }""",[cat,key])
            carry(page,item,key,[cat])
            if key=='bed':
                page.mouse.click(*point(page,cat))
                ev('stepTime(1600)')
                assert not sleeping(page,cat), owner
            assert not errors,(owner,key,errors)
            page.close()
    print('PASS',file.name,'both beds and boxes, wake through opening',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for file in ENTRIES:
            sleepers(b,file)
            shared(b,file)
            approaching(b,file)
            personal(b,file)
        b.close()
