"""双宠共用钱包。独立浏览器数据，覆盖迁移、订单、双宠存档和单宠导入。"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def run(browser, file):
    page = browser.new_page(viewport={'width':960, 'height':650}, offline=True, reduced_motion='reduce')
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""if (!localStorage.seeded) {
      const old = {full:50,mood:77,t:Date.now(),day:new Date().toDateString(),bond:22};
      localStorage['jimi-care']=JSON.stringify({...old,fish:7,order:2});
      localStorage['koude-care']=JSON.stringify({...old,fish:3,order:1});
      localStorage.seeded='1';
    }""")
    def balance(n):
        assert page.evaluate('[deskWallet.coins, desk.snapshot().state.fish, companion.fish]') == [n]*3

    def reload():
        page.reload()
        page.wait_for_function('previous>0')

    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    balance(13)
    reload()
    balance(13)
    assert page.evaluate('desk.snapshot().state.bond') == 22
    page.click('#apps [aria-label="小铺"]')
    expect(page.locator('.wallet')).to_contain_text('共用钱包')
    expect(page.locator('.wallet b')).to_have_text('13')
    expect(page.locator('[data-item=fish]')).to_have_attribute('aria-label','小鱼干，1 金币')
    page.click('[data-page=snacks]')
    page.click('[data-page=earn]')
    page.click('[data-job=pat]')
    balance(14)
    page.click('[data-page=food]')
    expect(page.locator('.wallet b')).to_have_text('14')
    page.click('.serve')
    balance(13)
    page.wait_for_function('!desk.snapshot().state.order')
    assert page.evaluate('deskWallet.total') == 13
    page.click('[data-app=shop] .close')
    # 同时预留，剩余 1 枚不能再买 2 枚的物品。取消、确认和重复确认分开验证。
    assert page.evaluate("""() => {
        const a=createCare(()=>{},Date.now,'test-a',{wallet:deskWallet});
        const b=createCare(()=>{},Date.now,'test-b',{wallet:deskWallet});
        if (!a.order(8) || !b.order(4) || a.get('bed',2) || deskWallet.coins!==1) return false;
        a.refund(); a.refund(); b.on('eat'); b.on('eat');
        return deskWallet.coins===9 && a.get('bed',9) && !b.order(1)
            && a.get('bed',9) && !b.now.own.bed;
    }""")
    balance(0)
    reload()
    balance(0)
    page.click('#apps [aria-label="小铺"]')
    expect(page.locator('.serve')).to_contain_text('去赚金币')
    page.click('.serve')
    page.click('[data-job=pat]')
    balance(1)
    # 单宠存档只覆盖养成数据。含钱包的双宠存档按保存值恢复，不累加。
    backup = page.evaluate('deskSave.dump()')
    assert page.evaluate("""() => {
      const single=JSON.parse(companion.save.dump());
      single.care.fish=80; single.care.order=3; single.care.bond=56;
      companion.save.restore(single);
      try { deskSave.restore({...JSON.parse(deskSave.dump()),coins:-1}); return false; }
      catch { return true; }
    }""")
    reload()
    balance(1)
    assert page.evaluate("JSON.parse(localStorage['koude-care']).bond") == 56
    page.evaluate('data=>deskSave.restore(deskSave.parse(data))',backup)
    reload()
    balance(1)
    assert page.evaluate("JSON.parse(localStorage['koude-care']).bond") == 23
    page.mouse.click(680,140,button='right')
    page.get_by_role('menuitem',name='双宠存档').click()
    with page.expect_download() as result:
        page.get_by_text('导出存档',exact=True).click()
    assert result.value.suggested_filename == '小小同桌存档.json'
    assert not errors,errors
    page.close()
    print('PASS',file.name,'shared wallet',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for entry in [ROOT/'index.html',ROOT/'dist/小小同桌.html']:
            run(browser,entry)
        browser.close()
