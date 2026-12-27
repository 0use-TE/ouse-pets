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

    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    balance(13)
    reload()
    balance(13)
    assert page.evaluate('desk.snapshot().state.bond') == 22
    page.click('#apps [aria-label="同桌小屋"]')
    expect(page.locator('.book-cash')).to_have_attribute('aria-label','共用钱包，13 金币')
    expect(page.locator('.book-cash b')).to_have_text('13')
    expect(page.locator('[data-item=fish]')).to_have_attribute('aria-label','小鱼干，1 金币')
    page.click('[data-pet=koude]')
    page.click('[data-page=earn]')
    page.click('[data-job=pat]')
    balance(14)
    page.click('[data-pet=jimi]')
    page.click('[data-page=food]')
    expect(page.locator('.book-cash b')).to_have_text('14')
    page.click('.serve')
    balance(13)
    page.wait_for_function('!desk.snapshot().state.order')
    assert page.evaluate('deskWallet.total') == 13
    page.click('.book-close')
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
    page.click('#apps [aria-label="同桌小屋"]')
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


def snacks(browser, file):
    from test_life import load
    page,errors=load(browser,file,manual=True,simulate=True)
    foods=[('apple','苹果',1,25,6,3),('egg','鸡蛋',2,45,9,4),('worm','面包虫',3,12,22,8),
           ('blueberry','蓝莓',3,8,15,12),('chicken','鸡腿',4,65,12,7),('pumpkin','南瓜盅',5,50,25,14)]
    page.add_init_script("""localStorage['desk-wallet']=JSON.stringify({version:1,coins:10});
       localStorage['koude-care']=JSON.stringify({full:20,mood:35,bond:4,t:Date.now()});""")
    for key,name,price,full,mood,bond in foods:
        page.reload()
        page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
        result=page.evaluate("""key=>{
          stepTime(80);
          desk.openShop('snacks');
          const cards=[...document.querySelectorAll('.shelf .product')];
          const card=$('[data-item='+key+']');
          if(cards.length!==6 || new Set(cards.map(b=>b.offsetTop)).size!==2 ||
             new Set(cards.map(b=>b.offsetLeft)).size!==3)return 'layout';
          if(new Set(cards.map(b=>b.querySelector('svg').innerHTML)).size!==6)return 'icons';
          card.click();
          if(deskWallet.total!==10)return 'charged preview';
          const title=$('.item-head h3').textContent;
          const price=Number(card.querySelector('.price').textContent);
          $('.serve').click();
          if(mode!=='feed' || !food.firstChild.isEqualNode(card.querySelector('svg')))return 'wrong meal';
          if(deskWallet.total!==10 || deskWallet.coins!==10-price)return 'reservation';
          for(let i=0;i<60&&mode!=='eat';i++)stepTime(40);
          if(mode!=='eat' || actor.dataset.face!=='chew')return 'eating animation';
          const s=companion.snapshot().state;
          return [title,price,Math.round(s.full),Math.round(s.mood),s.bond,deskWallet.total,s.order];
        }""",key)
        assert result==[name,price,20+full,35+mood,4+bond,10-price,0],(key,result)
    assert not errors,errors
    page.close()
    print('PASS',file.name,'6 distinct snacks, previews, food icons, chewing, gains and settlement',flush=True)


def developer(browser, file):
    page=browser.new_page(viewport={'width':1024,'height':735},offline=True,reduced_motion='reduce')
    page.set_default_timeout(6000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    click,ev=page.click,page.evaluate
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    assert ev('deskWallet.spend(10)')
    click('#apps [aria-label=同桌小屋]')
    expect(page.locator('.serve')).to_contain_text('去赚金币')
    click('[data-tab=settings]')
    field=page.get_by_role('textbox',name='开发者代码')
    field.fill('OTHER')
    click('.book-code button')
    expect(field).to_have_attribute('aria-invalid','true')
    assert not ev('deskWallet.unlimited')
    field.fill('  ouse888  ')
    field.press('Enter')
    expect(page.locator('.book-cash b')).to_have_text('∞')
    expect(page.locator('.book-code')).to_contain_text('无限金币')
    click('[data-tab=home]')
    click('[data-good=mat] .book-buy')
    assert ev('life.room.mat.on && deskWallet.total===0')
    click('[data-tab=shop]')
    click('[data-item=can]')
    expect(page.locator('.serve')).to_have_text('喂食')
    click('.serve')
    page.wait_for_function('desk.snapshot().state.full>70 && !desk.snapshot().state.order')
    click('[data-pet=koude]')
    click('[data-item=worm]')
    expect(page.locator('.serve')).to_have_text('喂食')
    click('.serve')
    page.wait_for_function('companion.snapshot().state.full>65 && !companion.snapshot().state.order')
    assert ev('deskWallet.total===0 && life.state.badges.picnic>0')
    expect(page.locator('.book-cash b')).to_have_text('∞')
    click('.book-close')
    for pet in ['#tray','#buddy']:
        click(pet)
        expect(page.locator('.menu')).to_contain_text('无限金币')
        page.keyboard.press('Escape')
        click(pet,button='right')
        expect(page.locator('.tray-banner')).to_contain_text('∞')
        page.keyboard.press('Escape')
    assert ev("""() => {
        const w=deskWallet, a=createCare(()=>{},Date.now,'test-free',{wallet:w});
        if(!a.get('bed',8) || w.spend(-1) || w.spend(Infinity) || w.reserve('bad',0))return false;
        if(!a.order(2) || a.order(2))return false;
        w.earn(3);
        w.setUnlimited(false);
        a.on('eat');
        if(w.coins!==3 || !a.order(2) || w.coins!==1)return false;
        w.setUnlimited('OUSE888');
        a.on('eat');
        const data=deskSave.parse(deskSave.dump());
        return data.coins===1 && w.total===1 && !deskSave.dump().includes('unlimited')
          && !deskSave.dump().includes('OUSE888') && !w.setUnlimited('') && w.unlimited;
    }""")
    page.reload()
    page.wait_for_function('previous>0')
    click('#apps [aria-label=同桌小屋]')
    expect(page.locator('.book-cash b')).to_have_text('∞')
    assert ev('life.room.mat.on && deskWallet.total===1')
    click('[data-tab=settings]')
    click('.book-code button')
    expect(page.locator('.book-cash b')).to_have_text('1')
    expect(field).to_be_visible()
    click('[data-tab=home]')
    click('[data-good=tree] .book-buy')
    expect(page.locator('.book-status')).to_contain_text('还差 11 金币')
    assert ev('!life.room.tree && !deskWallet.unlimited && deskWallet.total===1')
    page.reload()
    page.wait_for_function('previous>0')
    assert ev('!deskWallet.unlimited && deskWallet.total===1')
    assert not errors,errors
    page.close()
    print('PASS',file.name,'developer code, both owners, free purchases, real balance, reload',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for entry in [ROOT/'index.html',ROOT/'dist/小小同桌.html']:
            run(browser,entry)
            developer(browser,entry)
            snacks(browser,entry)
        browser.close()
