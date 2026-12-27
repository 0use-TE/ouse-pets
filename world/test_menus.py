"""双宠菜单、存档与奖励归属。使用隔离的 Chromium 配置。"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def hover(browser, file):
    # 两端分别复现朝外空间不足的情况，再检查表情换行、窄屏换页。
    for width, x, cat, side in [
            (1100, .281, .5, 1), (1100, .72, .5, -1), (660, .12, .85, 1),
            (512, .1, .82, 1), (320, .76, .16, 0)]:
        page = browser.new_page(viewport={'width':width, 'height':700}, offline=True, reduced_motion='reduce')
        page.set_default_timeout(3000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(f"""
            localStorage['jimi-spot']=JSON.stringify({{x:{cat},up:0}});
            localStorage['koude-spot']=JSON.stringify({{x:{x},up:80}});
            localStorage['desk-met']='1';
        """)
        page.add_init_script("localStorage['desk-guide']='1'")
        page.goto(file.as_uri())
        page.wait_for_function('previous>0')
        page.click('#pet', button='right')
        root = page.locator('.menu[aria-label="扣嘚菜单"]')
        sub = page.locator('.menu:not([aria-label])')
        initial = root.bounding_box()
        for name, item in [('动作','摸摸头'), ('东西','毛线球'), ('游戏','找面包虫'), ('表情','好奇')]:
            button = root.locator('button').filter(has_text=name)
            if side:
                button.hover()
            else:
                button.click()
            expect(button).to_have_attribute('aria-expanded', 'true')
            expect(sub).to_have_count(1)
            expect(sub).to_contain_text(item)
            assert sub.evaluate("""e => {
                const r=e.getBoundingClientRect();
                return r.left>=7 && r.right<=innerWidth-7 && r.top>=7 && r.bottom<=base-7 &&
                    e.scrollWidth<=e.clientWidth+1;
            }"""), (width, name)
            if side:
                assert root.bounding_box() == initial
                box = sub.bounding_box()
                gap = (box['x']-initial['x']-initial['width'] if side>0
                       else initial['x']-box['x']-box['width'])
                assert -4 <= gap <= 0, (width, name, gap)
                expect(root.locator('[aria-expanded=true]')).to_have_count(1)
            else:
                expect(root).to_be_hidden()
            if name == '东西':
                assert sub.evaluate("""el => [...el.querySelectorAll('.ico canvas')].every(c=>{
                    const r=c.getBoundingClientRect(), s=c.parentElement.getBoundingClientRect();
                    return r.left>=s.left && r.right<=s.right && r.top>=s.top && r.bottom<=s.bottom;
                })""")
            if name == '表情':
                expect(sub.locator('.koude-faces button')).to_have_count(36)
                sub.locator('button').filter(has_text=item).click()
                expect(page.locator('.menu')).to_have_count(0)
                assert page.evaluate("mode==='emote'")
            elif not side:
                sub.locator('button').filter(has_text='返回').click()
                expect(root).to_be_visible()
        assert not errors, errors
        page.close()
    print('PASS',file.name,'hover in both directions, wrap, fallback, selection',flush=True)


def run(browser, file):
    page = browser.new_page(viewport={'width': 900, 'height': 570}, offline=True, reduced_motion='reduce')
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # 有些宿主拦截 contextmenu，只有原始按键事件会到达页面。
    page.add_init_script("""window.addEventListener('contextmenu', e => {
        if (e.target.id === 'pet') { e.preventDefault(); e.stopImmediatePropagation(); }
    }, {capture:true, once:true})""")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    click = page.click
    def item(text):
        page.locator('.menu:visible button').filter(has_text=text).first.click()
    def state():
        return page.evaluate("JSON.parse(localStorage['koude-care'])")
    def balances():
        return page.evaluate('[desk.snapshot().state.fish,companion.fish]')
    def check_menu(text):
        expect(page.locator('.menu:visible')).to_have_count(1)
        expect(page.locator('.menu:visible')).to_have_attribute('aria-label',text)

    def right_press_buddy():
        r = page.locator('#pet').bounding_box()
        page.mouse.move(r['x'] + r['width']/2, r['y'] + r['height']*.65)
        page.mouse.down(button='right')
        try:
            check_menu('扣嘚菜单')
        finally:
            page.mouse.up(button='right')
        check_menu('扣嘚菜单')

    right_press_buddy()
    item('动作')
    item('打瞌睡')
    right_press_buddy()
    assert page.evaluate("mode === 'sleep'")
    item('动作')
    item('叫醒')
    initial_balance = balances()
    click('#buddy')
    item('动作')
    item('散步')
    page.wait_for_function("mode === 'walk'")
    right_press_buddy()
    page.keyboard.press('Escape')
    assert balances() == initial_balance
    page.reload()
    page.wait_for_function('previous>0')

    for name, button, pet in [('基米','#tray','[aria-label^="基米，"]'), ('扣嘚','#buddy','#pet')]:
        r = page.locator(pet).bounding_box()
        page.mouse.click(r['x']+r['width']*.6, r['y']+r['height']*.58, button='right')
        check_menu(name+'菜单')
        expect(page.locator('.menu')).not_to_contain_text('一起玩')
        expect(page.locator('.menu')).not_to_contain_text('待机')
        expect(page.locator('.menu')).not_to_contain_text('小铺')
        expect(page.get_by_role('menuitem',name='同桌小屋',exact=True)).to_have_count(1)
        for text in ['肚子','心情','亲密','动作','表情','东西','游戏','收起到托盘']:
            expect(page.locator('.menu')).to_contain_text(text)
        click(button,button='right')
        check_menu(name+'托盘菜单')
        expect(page.locator('.menu')).not_to_contain_text('小铺')
        expect(page.get_by_role('menuitem',name='同桌小屋',exact=True)).to_have_count(1)
        item('鼠标穿透')
        click(button,button='right')
        expect(page.get_by_role('menuitemcheckbox')).to_have_attribute('aria-checked','true')
        item(name+'菜单')
        check_menu(name+'菜单')
        item('收起到托盘')
        expect(page.locator(pet)).to_be_hidden()
        click(button)
        expect(page.locator(pet)).to_be_visible()
    page.mouse.click(664,110,button='right')
    expect(page.locator('.menu')).to_contain_text('在这儿放苹果')
    click('#buddy')
    click('#tray')
    check_menu('基米菜单')
    click('#buddy')
    check_menu('扣嘚菜单')
    item('动作')
    item('摸摸头')
    assert balances() == [11,11] and state()['bond'] == 1
    click('#pet')
    assert balances() == [11,11]
    click('#buddy')
    item('游戏')
    expect(page.locator('.menu:visible').last).not_to_contain_text('逗蝴蝶')
    for label in ['贴贴','传毛线球','挨着睡','扣嘚跟着基米']:
        expect(page.locator('.menu:visible').last).to_contain_text(label)
    item('池塘捞鱼')
    expect(page.locator('.shop')).to_have_attribute('data-owner','koude')
    expect(page.locator('.pond-title')).to_contain_text('剩3次')
    expect(page.locator('[data-job=tease]')).to_have_count(0)
    expect(page.locator('[data-job=hunt]')).to_contain_text('找面包虫')
    click('[data-pet=jimi]')
    expect(page.locator('[data-job=tease]')).to_be_visible()
    expect(page.locator('[data-job=hunt]')).to_contain_text('抓老鼠')
    expect(page.locator('.book-cash b')).to_have_text('11')
    click('[data-pet=koude]')
    click('[data-page=food]')
    expect(page.locator('.book-cash b')).to_have_text('11')
    click('[data-item=worm]')
    click('.serve')
    assert balances() == [8,8]
    page.reload()
    page.wait_for_function('previous>0')
    assert balances() == [11,11] and not state()['order']
    click('#buddy')
    item('喂苹果')
    page.wait_for_function("mode==='eat'")
    assert balances() == [10,10] and state()['full']>84
    page.reload()
    page.wait_for_function('previous>0')
    assert balances() == [10,10]
    click('#buddy')
    item('游戏')
    item('出门觅食')
    expect(page.locator('#game')).to_have_attribute('data-trip','going')
    expect(page.locator('#animal')).to_have_attribute('data-mode','walk')
    expect(page.locator('#pet')).to_be_hidden(timeout=7500)
    click('#buddy')
    item('叫它回来')
    expect(page.locator('#game')).to_have_attribute('data-trip','back')
    page.wait_for_function("!companion.traveling",timeout=7500)
    expect(page.locator('#pet')).to_be_visible()
    assert state()['trips'] == 1 and not state()['trip']
    click('#buddy')
    item('游戏')
    item('找面包虫')
    right_press_buddy()
    expect(page.locator('.menu')).to_contain_text('结束找虫子')
    page.mouse.click(140, 60)
    page.wait_for_selector('.mouse')
    click('.mouse')
    page.wait_for_function("document.querySelector('.huntbar').textContent.includes('找到 1 条')")
    click('.huntbar button')
    assert balances() == [11,11]
    click('#buddy')
    item('动作')
    item('陪我专注')
    page.reload()
    page.wait_for_function("mode==='sleep'")
    assert not page.evaluate('desk.focusing')
    click('#buddy')
    item('动作')
    item('结束专注')
    assert page.evaluate("!Number(localStorage['koude-focus'])")
    assert page.evaluate("deskSave.parse(deskSave.dump()).coins") == 11
    assert not errors, errors
    print('PASS',file.name,flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for file in [ROOT / 'index.html', ROOT / 'dist/小小同桌.html']:
            hover(browser, file)
            run(browser, file)
        browser.close()
