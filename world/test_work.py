"""宠物店回归。仅改测试页中的时钟和存档，不使用真实的桌宠钱包。"""
from playwright.sync_api import sync_playwright
from test_life import load, ENTRIES


def duty(browser, file, width):
    page,errors=load(browser,file,width,568 if width<400 else 760,manual=True,simulate=True)
    ev=page.evaluate
    try:
        def reload():
            page.reload()
            page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
            ev('stepTime(80)')
        ev("""()=>{
          life.prefs.useHome=life.prefs.avoid=life.prefs.social=false;life.save();
          x=goal=w*.72;perch=142;companion.dropped();
          desk.openShop('food');
          $('[data-page=work]').click();stepTime(1080);
        }""")
        page.wait_for_timeout(75)
        clip=page.locator('.work-window canvas').bounding_box()
        first=page.screenshot(clip=clip)
        ev("stepTime(800)")
        assert first!=page.screenshot(clip=clip)
        assert ev("""()=>{
          const p=$('.shop-pages'),bar=$('.shop-top');
          return p.scrollHeight===p.clientHeight &&
             bar.scrollWidth<=bar.clientWidth+1 && p.scrollWidth<=p.clientWidth &&
             $('.work-price b').innerText==='15' && $('.work-action').innerText==='出发打工' &&
             !$('.work-action').disabled && deskWallet.total===10;
        }""")
        # 双人班取消，未满一分钟不消耗额度。离开途中可以直接掉头。
        assert ev("""()=>{
          const btn=$('.work-action');
          btn.click();stepTime(160);
          if(!desk.away||!companion.away()||!document.querySelector('.work-carry'))return false;
          if(!duties.start('koude')||!duties.start('both')||deskWallet.work.shifts.length!==1)return false;
          btn.click();stepTime(2600);
          return duties.left('both')===2 && !jimi.state.gone && !companion.traveling &&
              Math.abs(x-w*.72)<1 && perch===142 && !life.state.counts.earlyPair && deskWallet.total===10;
        }""")
        # 一只正常打工，一只依旧能吃东西、再单独接班。预付订单、专注和觅食不能抢占店员。
        result=ev("""()=>{
          $('[data-pet=jimi]').click();
          if($('.work-price b').innerText!=='7')return '单人班工资';
          $('.work-action').click();stepTime(120);
          $('[data-page=food]').click();
          if(!$('.serve').disabled || $('.serve').innerText!=='打工中')return '上班还能点餐';
          $('[data-pet=koude]').click();$('.serve').click();
          if(!duties.start('both')||!duties.start('koude'))return '进食时允许出发';
          stepTime(6200);
          if(deskWallet.total!==9||!desk.away||companion.away())return '另一只喂食';
          desk.openShop('work');$('[data-pet=koude]').click();$('.work-action').click();stepTime(8200);
          if(deskWallet.work.shifts.length!==2 || !game.hidden || jimi.state.gone!=='away')return '两份单人班';
          advanceClock(15*60000);stepTime(1200);
          if(!$('.work-action').innerText.includes('+3 金币'))return '提前下班工资';
          companion.recall();stepTime(6400);
          if(!desk.away||companion.away()||deskWallet.total!==12||life.state.counts.earlyBuddy!==1)return '独立召回';
          const sold=deskWallet.work.shifts[0];
          desk.recall();
          for(let i=0;i<340 && jimi.state.gone;i++)stepTime(40);
          duties.finish(sold);
          if(deskWallet.total!==15||life.state.counts.earlyCat!==1||duties.left('both')!==1)return '结算重复';
          if(desk.snapshot().trips!==3||companion.snapshot().trips!==3)return '打工占用了觅食次数';
          return 'ok';
        }""")
        assert result=='ok',result
        # 双人班进度通过实际的存档导出、导入和重新载入还原。
        assert ev("""()=>{
          desk.openShop('work');$('[data-team=both]').click();
          $('.work-action').click();stepTime(6800);
          const data=JSON.parse(deskSave.dump());
          if(data.work.shifts.length!==1||data.work.shifts[0].team!=='both')return false;
          const shift=data.work.shifts[0];shift.bonus='tip';
          shift.at=new Date(2026,11,24,13,43).getTime();
          deskSave.restore(deskSave.parse(JSON.stringify(data)));
          return true;
        }""")
        reload()
        assert ev("""()=>{
          book.open();stepTime(1100);
          if(!game.hidden || jimi.state.gone!=='away' || !$('.shop-work') ||
            !$('.work-meta').innerText.includes('12:') || deskWallet.total!==15)return false;
          book.close();companion.menu();
          if(!$('.menu').innerText.includes('宠物店')||!$('.menu').innerText.includes('一起下班'))return false;
          desk.closeMenu();
          const data=JSON.parse(deskSave.dump());
          data.work.shifts[0].at-=15*60000;
          deskSave.restore(data);return true;
        }""")
        reload()
        assert ev("""()=>{
          if(jimi.state.gone!=='back'||game.dataset.trip!=='back'||deskWallet.total!==32)return false;
          for(let i=0;i<400 && (companion.traveling||jimi.state.gone);i++)stepTime(40);
          book.open('diary');
          const proof=$('.diary-list').innerText;
          return proof.includes('小费') && proof.includes('+17 金币') && life.state.bond===1 &&
            life.state.counts.shiftPair===1 && !companion.away() && !desk.away &&
            Math.abs(x-w*.72)<1 && perch===142 && deskWallet.work.shifts.length===0;
        }""")
        reload()
        assert ev("""()=>{
          desk.openShop('work');stepTime(1200);
          return deskWallet.total===32&&life.state.counts.shiftPair===1&&$('.work-action').disabled&&
            duties.left('both')===0 && !deskWallet.work.shifts.length;
        }""")
        assert not errors,errors
        print('PASS',file.name,width,'animated shift, singles, team, early pay, restore, offline and one-time settlement',flush=True)
    finally:
        page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for file in ENTRIES:
            for width in [1120,320]:
                duty(browser,file,width)
        browser.close()
