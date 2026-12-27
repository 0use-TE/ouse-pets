"""在项目子路径或已部署的 Pages 站点检查双宠入口和同域存档隔离。"""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from pages import build


@contextmanager
def preview():
    with TemporaryDirectory() as tmp:
        build(Path(tmp) / 'ouse-pets')
        handler = partial(SimpleHTTPRequestHandler, directory=tmp)
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}/ouse-pets/'
            finally:
                server.shutdown()
                thread.join()


def check(browser, url, touch):
    page = browser.new_page(
        viewport={'width': 375 if touch else 1180, 'height': 760},
        device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch,
        reduced_motion='reduce')
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda res: errors.append((res.status, res.url)) if res.status >= 400 else None)
    # 模拟同一域名已有基米单宠版，验证旧档不参与初始余额计算，也不会被覆盖。
    page.add_init_script("""if (!window.localStorage.getItem('jimi-care')) {
        window.localStorage.setItem('jimi-care','{"fish":71}');
        window.localStorage.setItem('jimi-wall','day');
        window.localStorage.setItem('desk-guide','1');
    }""")
    response = page.goto(url, timeout=60000)
    assert response.ok, response.status
    expect(page).to_have_title('小小同桌 · 基米和扣嘚')
    page.wait_for_function('previous > 0 && atlas.naturalWidth && jimi.drawKey')
    click = page.tap if touch else page.click
    guide = page.get_by_role('dialog', name='新手引导')
    for step in range(1, 5):
        expect(guide).to_have_attribute('data-guide-step', str(step))
        if step == 4:
            expect(page.locator('.work-window canvas')).to_be_visible()
        click('.guide-next')
    expect(guide).to_have_count(0)
    assert page.evaluate('deskWallet.total === 10 && bar.scrollWidth <= innerWidth')
    if touch:
        click('#buddy')
    else:
        page.locator('#pet').click(button='right')
    expect(page.locator('.menu[aria-label="扣嘚菜单"]')).to_be_visible()
    click('.menu button:has-text("同桌小屋")')
    click('[data-page=food]')
    click('[data-pet=koude]')
    click('[data-item=egg]')
    click('.serve')
    page.wait_for_function("mode === 'eat' && deskWallet.total === 8")
    assert page.evaluate('JSON.parse(deskSave.dump()).coins === 8')
    page.reload()
    page.wait_for_function('previous > 0 && atlas.naturalWidth')
    expect(guide).to_have_count(0)
    assert page.evaluate("""() => {
      const db = window.localStorage;
      return deskWallet.total === 8 && db.getItem('jimi-care') === '{"fish":71}' &&
        db.getItem('jimi-wall') === 'day' && db.getItem('ouse-pets:desk-guide') === '1' &&
        !db.getItem('desk-wallet') && !db.getItem('desk-life') && !!db.getItem('ouse-pets:desk-life');
    }""")
    # 在隔离存档中模拟抓到九只，核对实际结算、金币尺寸和透明飘字。
    assert page.evaluate("""() => {
      const start = jimi.hunt.start;
      let caught;
      jimi.hunt.start = f => { caught = f; return start(f); };
      desk.openShop('earn');
      document.querySelector('[data-job=hunt]').click();
      jimi.hunt.start = start;
      for (let i=0; i<9; i++) caught({x:120, el:document.createElement('i')});
      const clear = e => {
        const s = getComputedStyle(e);
        return s.backgroundColor==='rgba(0, 0, 0, 0)' && s.borderTopWidth==='0px' &&
          s.boxShadow==='none' && s.pointerEvents==='none' && s.textShadow!=='none';
      };
      if (!clear(document.querySelector('.plus'))) return false;
      document.querySelector('.huntbar button').click();
      notice('扣嘚 · 今日摸头 +1 金币');
      const pop = document.querySelector('.pop');
      return pop.textContent==='×9+3' && pop.querySelector('.coin').getBoundingClientRect().width<=32 &&
        ['.pop','.pet-talk','#notice'].every(s => clear(document.querySelector(s)));
    }""")
    assert not errors, errors
    page.close()
    print('PASS', url, 'touch' if touch else 'desktop', 'guide, shop, pets, save isolation and reload')


def run(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for touch in (False, True):
            check(browser, url, touch)
        browser.close()


if __name__ == '__main__':
    if len(sys.argv) == 2:
        run(sys.argv[1])
    else:
        with preview() as local:
            run(local)
