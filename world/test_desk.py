"""双宠桌面回归测试。先运行 python world/standalone.py。"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def run(browser, path, touch):
    width = 320 if touch else 960
    page = browser.new_page(viewport={'width': width, 'height': 650}, has_touch=touch,
                            is_mobile=touch, offline=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: errors.append(r.url[:90]))
    page.set_default_timeout(7000)
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(path.as_uri())
    click = page.tap if touch else page.click
    pet = page.locator('#pet')
    expect(page.locator('#spark')).to_be_visible()
    assert page.evaluate("jimi.state.show === 'heart' && mode === 'pat'")
    assert abs(pet.bounding_box()['width'] / 1.2 - (54 if touch else 64)) < 1
    assert page.evaluate('bar.scrollWidth <= innerWidth')
    assert page.evaluate("""['#tray canvas','#portrait'].every(sel => {
        const icon = document.querySelector(sel);
        return icon.offsetWidth===24 && icon.offsetHeight===24;
    })""")
    expect(page.locator('#together')).to_have_count(0)
    click('#buddy')
    click('text=游戏')
    click('text=传毛线球')
    page.wait_for_selector('#yarn')
    page.wait_for_function('scene?.pass === 2')
    page.wait_for_function("!scene && mode === 'roll'")
    expect(page.locator('#yarn')).to_have_count(0)

    if touch:
        rect = pet.bounding_box()
        cdp = page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[{
            'x':rect['x']+rect['width']/2, 'y':rect['y']+rect['height']/2}]})
        page.wait_for_timeout(620)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    else:
        pet.click(button='right')
    click('text=游戏')
    click('text=挨着睡')
    page.wait_for_function("mode === 'sleep' && jimi.state.act === 'doze'")
    click('#pet')
    page.wait_for_function("mode === 'front'")
    click('#tray')
    click('text=游戏')
    click('text=贴贴')
    page.wait_for_selector('#spark')
    click('#buddy')
    click('text=游戏')
    click('text=扣嘚跟着基米')
    assert page.evaluate('follow')

    click('#apps [aria-label="同桌相册"]')
    click('.album-tabs button:nth-child(2)')
    expect(page.locator('.koude-faces button')).to_have_count(36)
    click('[data-face=star]')
    page.wait_for_function("mode === 'emote' && actor.dataset.face === 'star'")
    click('[data-app=album] .close')
    click('#apps [aria-label="同桌小屋"]')
    expect(page.locator('[data-book=shop] header strong')).to_have_text('同桌小屋')
    coins = int(page.locator('.book-cash b').text_content())
    click('[data-pet=koude]')
    balance = page.evaluate('companion.fish')
    click('[data-item=egg]')
    click('.serve')
    page.wait_for_function("mode === 'eat'")
    assert page.evaluate('companion.fish') == balance - 2
    assert page.evaluate('desk.snapshot().state.fish') == coins - 2
    if page.locator('.shop').is_visible():
        click('.book-close')
    click('#buddy')
    click('text=游戏')
    click('text=贴贴')
    expect(page.locator('#notice')).to_have_text('等吃完再一起玩吧')
    page.reload()
    page.wait_for_function("previous > 0 && follow")
    if not touch:
        rect = pet.bounding_box()
        page.mouse.move(rect['x']+30, rect['y']+30)
        page.mouse.down()
        page.mouse.move(page.evaluate('catMid(jimi.state)'), 580, steps=6)
        page.wait_for_function("mode === 'held'")
        page.mouse.up()
        page.wait_for_selector('#spark')
        click('#buddy')
        click('text=游戏')
        page.click('text=传毛线球')
        page.wait_for_selector('#yarn')
        pet.click()
        expect(page.locator('#yarn')).to_have_count(0)
        page.mouse.click(810, 210, button='right')
        click('text=叫它们一起过来')
        page.wait_for_selector('#spark')
        assert page.evaluate('Math.abs((x+catMid(jimi.state))/2-810) < 3')
    page.set_viewport_size({'width':680, 'height':350})
    click('#buddy')
    panel = page.locator('.menu').bounding_box()
    assert panel['y'] + panel['height'] <= 302
    page.keyboard.press('Escape')
    click('#tray')
    click('text=动作')
    click('text=陪我专注')
    click('#buddy')
    click('text=游戏')
    click('text=贴贴')
    expect(page.locator('#notice')).to_have_text('基米在陪你专注')
    assert page.evaluate("jimi.state.act === 'doze' && !scene")
    assert not errors, errors
    page.close()
    print('PASS', path.name, 'touch' if touch else 'desktop', flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for file in [ROOT / 'index.html', ROOT / 'dist/小小同桌.html']:
            for mobile in [False, True]:
                run(browser, file, mobile)
        browser.close()
