"""检查拖放、悬浮、吸附及回到地面的交互。"""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, file, duo, touch=False):
    page = browser.new_page(viewport={'width':960,'height':690},has_touch=touch,offline=True)
    page.set_default_timeout(4500)
    page.add_init_script("localStorage.setItem('desk-met','1')")
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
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
            check(browser,file,True)
            check(browser,file,True,True)
        for file in [ROOT/'pets/koude/index.html',ROOT/'pets/koude/dist/扣嘚桌宠.html']:
            check(browser,file,False)
        browser.close()
