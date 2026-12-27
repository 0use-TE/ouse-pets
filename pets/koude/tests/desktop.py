"""Offline interaction checks. Run with python -X utf8 tests/desktop.py."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def run(browser, file, touch=False):
    errors = []
    ctx = browser.new_context(
        viewport={"width": 390 if touch else 1120, "height": 800 if touch else 670},
        has_touch=touch, is_mobile=touch, offline=True
    )
    page = ctx.new_page()
    page.set_default_timeout(4000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: errors.append(r.url[:80]))
    page.goto(file.as_uri())
    page.wait_for_function('atlas.naturalWidth > 0 && previous > 0')
    expect(page.locator('#shortcuts button')).to_have_count(4)
    pet = page.locator('#pet')
    bar = page.locator('#bar').bounding_box()
    rect = pet.bounding_box()
    assert abs(rect['y'] + rect['height'] - bar['y']) < 2
    expected_width = 54 if touch else 64
    assert abs(rect['width']/1.2 - expected_width) < 1
    if touch:
        page.tap('#shortcuts [data-app=note]')
        expect(page.locator('textarea')).to_be_visible()
        page.tap('.win [aria-label="关闭"]')
        cdp = ctx.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[
            {'x':rect['x']+rect['width']/2,'y':rect['y']+rect['height']/2}]})
        page.wait_for_timeout(660)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        expect(page.locator('#petMenu')).to_be_visible()
        page.tap('[data-action=sleep]')
        expect(page.locator('#status')).to_have_text('睡着了')
        pet.tap()
        expect(page.locator('#status')).to_have_text('看着你')
        page.set_viewport_size({'width':740,'height':360})
        page.tap('#tray')
        menu=page.locator('#petMenu').bounding_box()
        assert menu['height']+menu['y'] <= 312
        page.tap('[data-action=flat]')
        expect(page.locator('#status')).to_have_text('趴平中')
    else:
        pet.click(button='right')
        page.click('[data-action=pat]')
        expect(page.locator('#status')).to_have_text('好开心')
        page.click('#tray')
        page.click('#scale')
        page.wait_for_function('size > 79 && size < 81')
        page.mouse.click(710,230,button='right')
        page.click('#come')
        page.wait_for_function('Math.abs(x-710)<1')
        pet.hover()
        page.mouse.down()
        page.mouse.move(500,200,steps=6)
        expect(page.locator('#status')).to_have_text('抱抱中')
        page.mouse.up()
        page.wait_for_function('dropHeight===0')
        page.dblclick('#shortcuts [data-app=note]')
        page.fill('textarea', '扣嘚的便签')
        page.keyboard.type('123')
        assert not page.evaluate("mode === 'walk'")
        head=page.locator('.win header')
        before=head.bounding_box()
        head.hover()
        page.mouse.down()
        page.mouse.move(245,170,steps=4)
        page.mouse.up()
        assert head.bounding_box()['x']<before['x']
        page.click('.win [aria-label=最小化]')
        expect(page.locator('textarea')).to_be_hidden()
        page.click('#tasks [data-app=note]')
        expect(page.locator('textarea')).to_have_value('扣嘚的便签123')
        page.reload()
        page.click('#tasks [data-app=note]')
        expect(page.locator('textarea')).to_have_value('扣嘚的便签123')
        page.click('.win [aria-label="关闭"]')
        page.click('#tasks [data-app=album]')
        expect(page.locator('.gallery canvas')).to_have_count(36)
        page.click('.gallery [aria-label="睡出泡泡"]')
        expect(page.locator('#status')).to_have_text('睡出泡泡')
        assert page.evaluate("mode==='emote' && actor.dataset.face==='bubble'")
        page.click('#tasks [data-app=shop]')
        expect(page.locator('.choices button')).to_have_count(6)
        page.click('.choices [aria-label="鸡蛋"]')
        page.click('#serve')
        expect(page.locator('#food')).to_be_visible()
        expect(page.locator('#status')).to_have_text('好好吃')
        page.mouse.click(940,33,button='right')
        page.click('#wallpaper')
        for key in ['晴空山谷','落日山谷','月下山谷','湖畔晴天','湖畔星夜','跟随时间']:
            page.click('.walls [aria-label="'+key+'"]')
            expect(page.locator('.walls [aria-label="'+key+'"]')).to_have_attribute('aria-pressed','true')
        page.mouse.click(1040,250,button='right')
        page.click('#showDesktop')
        expect(page.locator('.win:visible')).to_have_count(0)
        page.click('#tasks [data-app=help]')
        expect(page.locator('article')).to_be_visible()
    assert not errors, errors
    print('PASS',file.name,'touch' if touch else 'desktop')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for entry in [ROOT/'index.html', ROOT/'dist'/'扣嘚桌宠.html']:
            run(browser,entry)
            run(browser,entry,True)
        browser.close()
