"""首次引导、高清门店和随步姿移动的头顶行囊。只在独立浏览器里测试。"""
from playwright.sync_api import sync_playwright, expect
from test_life import ENTRIES, load


def tour(browser, file, width, height, dpr):
    touch=width<480
    page=browser.new_page(viewport={'width':width,'height':height},has_touch=touch,
                          device_scale_factor=dpr,offline=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.set_default_timeout(4500)
    page.goto(file.as_uri())
    ev=page.evaluate
    press=page.tap if touch else page.click
    book=page.get_by_role('dialog',name='新手引导')

    def check(n):
        expect(book).to_have_attribute('data-guide-step',str(n))
        assert ev("""()=>{
          const el=$('.desk-book'), r=el.getBoundingClientRect(), active=$('.shop-pages');
          return r.top>=0 && r.bottom<=base && el.scrollWidth<=el.clientWidth &&
            (!active||active.scrollWidth<=active.clientWidth && active.scrollHeight<=active.clientHeight+1);
        }"""),(width,n)

    check(1)
    assert ev("localStorage['desk-guide']==='1'")
    press('.guide-pet.koude')
    expect(page.locator('.guide-pet.koude')).to_have_class('guide-pet koude greet')
    if not touch:
        bounds=page.locator('.guide-pet.jimi').bounding_box()
        cx,cy=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
        page.mouse.move(cx,cy)
        page.mouse.down()
        page.mouse.move(cx+21,cy-13,steps=5)
        page.mouse.up()
        moved=page.locator('.guide-pet.jimi').bounding_box()
        assert moved['x']>bounds['x']+14 and moved['y']<bounds['y']-8
    assert ev("!localStorage['jimi-spot']&&!localStorage['koude-spot']")
    press('.guide-next')
    check(2)
    expect(page.locator('.serve')).to_be_visible()
    press('[data-pet=koude]')
    expect(page.locator('[data-item=pumpkin]')).to_be_visible()
    press('.guide-next')
    check(3)
    expect(page.locator('[data-good=wheel]')).to_have_count(1)
    press('.guide-prev')
    check(2)
    press('.guide-next')
    press('.guide-next')
    check(4)
    assert ev("""()=>{
      const store=$('.work-window canvas'),rect=store.getBoundingClientRect();
      return store.width>=300 && store.width+1>=rect.width*devicePixelRatio &&
             store.height+1>=rect.height*devicePixelRatio && $('.work-action').innerText==='出发打工';
    }""")
    # 减少动态效果只画静止帧，图集解码后仍须画出柜台后的基米。
    if file==ENTRIES[1]:
        page.wait_for_function("""()=>{
          const c=$('.work-window canvas'),g=c.getContext('2d'),s=c.width/150;
          const data=g.getImageData(26*s,30*s,36*s,23*s).data;
          let dark=0;
          for(let i=0;i<data.length;i+=4)if(data[i]<60&&data[i+1]<50&&data[i+2]<50)dark++;
          return dark>12*s*s;
        }""")
    press('.guide-next')
    expect(book).to_have_count(0)
    assert ev("deskWallet.total===10 && !deskWallet.work.shifts.length && !Object.keys(life.room).length")
    page.reload()
    page.wait_for_function("previous>0")
    expect(book).to_have_count(0)
    press('#apps [aria-label=同桌小屋]')
    press('[data-tab=settings]')
    press('.guide-replay button')
    check(1)
    press('.book-close')
    expect(book).to_have_count(0)
    ev("localStorage.removeItem('desk-guide')")
    page.reload()
    check(1)
    page.keyboard.press('Escape')
    expect(book).to_have_count(0)
    page.reload()
    page.wait_for_function("previous>0")
    assert ev("!book.opened && deskWallet.total===10")
    assert not errors,errors
    page.close()
    print('PASS',file.name,width,dpr,'first launch, practice, back, finish, no repeat, replay, skip, sharp store',flush=True)


def bags(browser,file):
    for start in [.27,.73]:
        page,errors=load(browser,file,manual=True,simulate=True)
        assert page.evaluate("""at=>{
          x=goal=w*at;
          const check=()=>{
            const b=$('.work-carry.koude').getBoundingClientRect(),a=actor.getBoundingClientRect();
            const mid=(b.left+b.width/2-a.left)/a.width;
            return Math.abs(mid-(dir>0?.71:.29))<.015 && (b.bottom-a.top)/a.height<.44 &&
              (b.bottom-a.top)/a.height>.38;
          };
          if(duties.start('koude'))return false;
          const tops=[];
          for(let i=0;i<10;i++){
            stepTime(40);if(!check())return false;
            tops.push($('.work-carry.koude').getBoundingClientRect().top);
          }
          if(Math.max(...tops)-Math.min(...tops)<.5)return false;
          stepTime(5000);
          if(!game.hidden||$('.work-carry'))return false;
          advanceClock(1800000);
          for(let i=0;i<50 && game.hidden;i++)stepTime(40);
          if(!check())return false;
          for(let i=0;i<140 && companion.traveling;i++)stepTime(40);
          stepTime(40);
          return !$('.work-carry') && !companion.traveling && Math.abs(x-at*w)<1;
        }""",start),start
        assert not errors,errors
        page.close()
    print('PASS',file.name,'head placement, both directions, gait, arrival and cleanup',flush=True)


if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch()
        for path in ENTRIES:
            for args in [(1120,760,1),(1024,680,1.25),(375,667,2),(320,568,2)]:
                tour(b,path,*args)
            bags(b,path)
        b.close()
