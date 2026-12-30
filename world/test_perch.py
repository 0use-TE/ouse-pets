"""检查拖放、悬浮、吸附及回到地面的交互。"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_life import load

ROOT = Path(__file__).resolve().parents[1]


def check_jump(browser, file):
    page, errors = load(browser, file, manual=True, simulate=True)
    ev = page.evaluate
    ev("""life.prefs.social=life.prefs.avoid=life.prefs.useHome=false;
        jimi.stay=true; jimi.do('idle'); x=goal=670; perch=280; companion.dropped();
        change('front'); stepTime(80);""")
    # 距离近时直接落到目标点，空中缩成球，不播放走路动画。
    assert ev("""() => {
        const startPhase=phase;
        companion.command('come',760);
        stepTime(80);
        if(dropHeight<=280 || x<=670 || x>=760 || actor.dataset.pose!=='ball')return false;
        stepTime(680);
        return !dropHeight && !rise && !perch && x===760 && phase===startPhase && mode==='front';
    }""")
    # 玩完从高处跳回地面时被抱走，应停在新的悬浮点。
    ev("""companion.visitToy(); companion.ride(710,310); companion.backToSpot();
          stepTime(240)""")
    assert ev('dropHeight>0 && companion.visitingToy')
    px, py = ev('[x,pet.getBoundingClientRect().bottom-size*.36]')
    page.mouse.move(px,py)
    page.mouse.down()
    page.mouse.move(590,230,steps=4)
    page.mouse.up()
    ev('stepTime(1800)')
    assert ev("""!dropHeight && !companion.visitingToy && perch>300 && Math.abs(x-590)<2 &&
                 JSON.parse(localStorage['koude-spot']).up===perch""")
    page.emulate_media(reduced_motion='reduce')
    ev("companion.command('jump'); stepTime(40)")
    assert ev("!perch && !rise && !dropHeight && pet.getBoundingClientRect().bottom===base")
    assert not errors, errors
    page.close()
    print('PASS',file.name,'short jump, interrupted return and reduced motion',flush=True)


def check_layers(browser, file):
    """把两只拖到同一个点，检查真实命中顺序、家具前后景、放下和取消。"""
    page = browser.new_page(viewport={'width':960,'height':690}, has_touch=True,
                            reduced_motion='reduce', offline=True)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(3500)
    page.add_init_script("""localStorage['desk-met']='1';
        localStorage['koude-spot']=JSON.stringify({x:.68,up:170});""")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    ev = page.evaluate
    ev("""life.prefs.social=life.prefs.avoid=life.prefs.useHome=false;
        jimi.stay=true; jimi.do('idle'); change('front');""")
    client = page.context.new_cdp_session(page)

    def touch(event,x=None,y=None):
        points=[] if x is None else [{'x':x, 'y':y}]
        client.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})

    def drag(start,end,finger):
        if finger:
            touch('touchStart',*start)
            touch('touchMove',*end)
        else:
            page.mouse.move(*start)
            page.mouse.down()
            page.mouse.move(*end,steps=5)

    def release(finger):
        if finger:
            touch('touchCancel')
        else:
            page.mouse.up()
        page.wait_for_function("!document.querySelector('[data-carried]') && !drag && jimi.state.act!=='fall'")

    order = '[jimi.el,game].map(el=>getComputedStyle(el).zIndex)'
    normal = ev(order)
    for cat in [True,False]:
        a,b = ev('[ [catMid(jimi.state),jimi.state.y+121*jimi.state.scale], [x,feetY()-size*.46] ]')
        source,target=(a,b) if cat else (b,a)
        drag(source,target,not cat)
        page.wait_for_function("""([px,py,cat])=>{
            const items=document.elementsFromPoint(px,py).filter(el=>el===pet || jimi.el.contains(el));
            return items.includes(pet) && items.some(el=>jimi.el.contains(el)) &&
              (cat ? jimi.state.act==='held' && jimi.el.contains(items[0]) : mode==='held' && items[0]===pet);
        }""",arg=[*target,cat])
        assert ev("document.querySelector('body > [data-carried]') === "+('jimi.el' if cat else 'game'))
        if cat:
            page.mouse.move(*source,steps=4)
        release(not cat)
        assert ev(order) == normal

    ev("deskWallet.earn(80); nest.toggle('wheel'); jimiHome.show('bed',.15)")
    for selector,layers,finger in [('[data-furniture=wheel]',1,False),('body>canvas[width="88"]',2,True)]:
        rect=page.locator(selector).first.bounding_box()
        start=(rect['x']+rect['width']/2,rect['y']+rect['height']-8)
        drag(start,(480,start[1]),finger)
        page.wait_for_function("""n=>{
            const lifted=[...document.querySelectorAll('body > [data-carried]')];
            const z=el=>Number(getComputedStyle(el).zIndex);
            return lifted.length===n && lifted.every(el=>z(el)>Math.max(z(jimi.el),z(game)));
        }""",arg=layers)
        release(finger)
        assert not ev('nest.busy')
    assert not errors,errors
    page.close()
    print('PASS',file.name,'overlap, furniture, release, touch cancel',flush=True)


def check(browser, file, duo, touch=False):
    page = browser.new_page(viewport={'width':960,'height':690},has_touch=touch,offline=True)
    page.set_default_timeout(4500)
    page.add_init_script("localStorage.setItem('desk-met','1')")
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    pet = page.locator('#pet')
    if touch:
        client = page.context.new_cdp_session(page)

    def drag_to(x, feet):
        r = pet.bounding_box()
        sx, sy = r['x']+r['width']/2, r['y']+r['height']/2
        y = feet-r['height']/2
        if touch:
            for name, points in [('touchStart',[{'x':sx,'y':sy}]),
                                 ('touchMove',[{'x':x,'y':y}]),('touchEnd',[])]:
                client.send('Input.dispatchTouchEvent',{'type':name,'touchPoints':points})
        else:
            page.mouse.move(sx,sy)
            page.mouse.down()
            page.mouse.move(x,y,steps=5)
            page.mouse.up()
        page.wait_for_function('!drag && dropHeight===0')

    def at_height(y):
        page.wait_for_function('y=>Math.abs(pet.getBoundingClientRect().bottom-y)<2',arg=y)
        page.wait_for_function('y=>Math.abs(shadow.getBoundingClientRect().top-y)<2',arg=y)

    drag_to(755,225)
    at_height(225)
    if duo:
        page.evaluate('follow=true')
    page.evaluate('for(let n=0;n<1200;n++) update(.04)')
    assert page.evaluate('mode==="sleep" && napDuration>0 && Math.abs(x-755)<2 && perch>0')
    pet.click(button='right')
    page.wait_for_selector('.menu:visible')
    page.keyboard.press('Escape')
    page.reload()
    page.wait_for_function('previous>0')
    at_height(225)
    assert abs(page.evaluate('x')-755)<2
    page.set_viewport_size({'width':650,'height':340})
    page.wait_for_function('pet.getBoundingClientRect().bottom<110')
    assert pet.bounding_box()['y']>=-5
    page.set_viewport_size({'width':960,'height':690})
    at_height(225)
    page.click('#apps [aria-label="便签"]' if duo else '#tasks [data-app=note]')
    note = page.locator('.win:visible')
    top = note.bounding_box()['y']
    drag_to(750,top+7)
    at_height(top)
    page.click('#apps [aria-label="便签"]' if duo else '#tasks [data-app=note]')
    # 主动跳下只改高度，刷新后也不会回到窗沿。
    pet.click(button='right')
    if duo:
        page.get_by_role('menuitem',name='动作').click()
    page.get_by_text('跳到地上',exact=True).click()
    at_height(642)
    assert page.evaluate('!perch && !rise && !dropHeight && Math.abs(x-750)<2')
    page.reload()
    page.wait_for_function('previous>0')
    at_height(642)
    assert abs(page.evaluate('x')-750)<2
    drag_to(750,225)
    drag_to(790,638)
    at_height(642)
    assert page.evaluate('perch===0')
    if duo:
        drag_to(690,205)
        at_height(205)
        page.click('#buddy')
        page.get_by_role('menuitem',name='游戏').click()
        page.get_by_text('贴贴',exact=True).click()
        page.wait_for_selector('#spark',timeout=8500)
        at_height(642)
    assert not errors,errors
    print('PASS',file.relative_to(ROOT),'touch' if touch else 'mouse',flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for file in [ROOT/'index.html',ROOT/'dist/小小同桌.html']:
            check_jump(browser,file)
            check_layers(browser,file)
            check(browser,file,True)
            check(browser,file,True,True)
        for file in [ROOT/'pets/koude/index.html',ROOT/'pets/koude/dist/扣嘚桌宠.html']:
            check(browser,file,False)
        browser.close()
