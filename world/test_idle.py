"""验证扣嘚自动待机、表情预览、短暂展示与养成状态隔离。"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def run(browser, file):
    page = browser.new_page(viewport={'width':960,'height':640}, offline=True)
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("localStorage.setItem('desk-met','1')")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    pet = page.locator('#pet')
    pet.click(button='right')
    page.get_by_role('menuitem',name='动作').click()
    page.get_by_text('待着别动',exact=True).click()
    read = '() => [x, likes, companion.fish, JSON.parse(localStorage["koude-care"]).bond]'
    before = page.evaluate(read)
    assert page.evaluate('[idle.beats,idle.step]') == [40,.15]
    keys = page.evaluate('idle.keys')
    assert len(set(keys)) == 9
    # 隔离真实时钟的误差，连续运行两轮并检查跨轮边界。
    played = page.evaluate("""() => {
        const result = [idleKey];
        for(let i=0; i<idle.keys.length*2-1; i++){
            for(let t=0; t<2000 && mode==='idle'; t++) update(.04);
            if(mode!=='sleep')throw Error('原地入睡失败');
            for(let t=0; t<2000 && mode==='sleep'; t++) update(.04);
            if(mode!=='idle')throw Error('自然醒失败');
            result.push(idleKey);
        }
        return result;
    }""")
    assert set(played[:9]) == set(played[9:]) == set(keys)
    assert played[8] != played[9]
    page.wait_for_function('actor.dataset.idle===idleKey && idleFrame>0')
    assert before == page.evaluate(read)
    pet.click(button='right')
    expect(page.locator('.menu')).not_to_contain_text('待机')
    page.get_by_role('menuitem',name='表情').click()
    grid = page.locator('.menu .koude-faces')
    expect(grid.locator('button')).to_have_count(36)
    grid.get_by_text('爱心眼',exact=True).click()
    page.wait_for_function("mode==='emote' && actor.dataset.face==='heart'")
    expect(page.locator('.menu:visible')).to_have_count(0)
    page.wait_for_function("mode==='idle' && !actor.dataset.face")
    page.click('#apps [aria-label="同桌相册"]')
    expect(page.locator('.album-tabs button')).to_have_count(2)
    page.locator('.album-tabs button').nth(1).click()
    grid = page.locator('.album .koude-faces')
    expect(grid.locator('button')).to_have_count(36)
    assert page.evaluate('new Set(koudeFaces.list.map(f=>f.group)).size') == 6
    assert page.evaluate('koudeFaces.list.length===JIMI_SPRITES.faces.list.length')
    for key in page.evaluate('koudeFaces.list.map(f=>f.key)'):
        grid.locator(f'button[data-face="{key}"]').click()
        page.wait_for_function("k=>mode==='emote' && actor.dataset.face===k && idleFrame>=0",arg=key)
        assert page.evaluate("food.hidden && !companion.playing")
    assert before == page.evaluate(read)
    page.emulate_media(reduced_motion='reduce')
    grid.get_by_text('星星眼',exact=True).click()
    page.wait_for_function("reduced.matches && actor.dataset.face==='star' && idleFrame===0")
    # 画布边缘有亚像素，截图会向外取整。白底向外延伸两像素，隔离经过的基米。
    page.add_style_tag(content='#pet { background: #fff; box-shadow: 0 0 0 2px #fff; }')
    first = pet.screenshot()
    page.wait_for_function('start => age >= start + .25', arg=page.evaluate('age'))
    assert page.evaluate("mode==='emote' && actor.dataset.face==='star' && idleFrame===0")
    assert first == pet.screenshot()
    page.click('[data-app=album] .close')
    assert not errors, errors
    print('PASS',file.name,'idle and faces',flush=True)
    page.close()


def touch_preview(browser, file):
    page = browser.new_page(viewport={'width':320,'height':568}, is_mobile=True,
                            has_touch=True, offline=True)
    page.set_default_timeout(5000)
    page.add_init_script("localStorage.setItem('desk-met','1')")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    page.tap('#buddy')
    page.get_by_role('menuitem',name='表情').tap()
    page.locator('.menu .koude-faces').get_by_text('叼苹果').tap()
    page.wait_for_function("actor.dataset.face==='apple' && mode==='emote'")
    page.tap('#apps [aria-label="同桌相册"]')
    page.locator('.album-tabs button').nth(1).tap()
    page.locator('.album .koude-faces').get_by_text('看下面').tap()
    page.wait_for_function("actor.dataset.face==='down' && mode==='emote'")
    assert page.evaluate('document.body.scrollWidth <= innerWidth && deskWallet.coins===10')
    print('PASS',file.name,'touch faces',flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for file in [ROOT / 'index.html', ROOT / 'dist/小小同桌.html']:
            run(browser, file)
            touch_preview(browser, file)
        browser.close()
