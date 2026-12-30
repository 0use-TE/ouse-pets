"""无操作时短暂活动、长时间睡觉，自行醒来且不触发养成奖励。"""
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, file, width, duo):
    page = browser.new_page(viewport={'width':width,'height':650},offline=True)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.clock.install(time=datetime(2026,12,26,14,0,0,tzinfo=timezone.utc))
    page.clock.pause_at(datetime(2026,12,26,14,0,1,tzinfo=timezone.utc))
    page.add_init_script("localStorage.setItem('desk-met','1')")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    if duo:
        page.evaluate('jimi.stay=true')
    page.clock.run_for(150)
    initial = page.evaluate('[x,likes,host && deskWallet.coins]')
    page.clock.run_for(6000)
    assert page.evaluate("mode==='walk' && stroll && actor.dataset.pose==='walk'")
    page.clock.run_for(160)
    assert page.evaluate('x!==goal && phase>0')
    assert abs(initial[0]-page.evaluate('x'))>3
    assert page.evaluate('Math.abs(goal-x)>size*.2')
    if duo:
        assert page.evaluate("rise>1 && !perch && pet.getBoundingClientRect().bottom < base")
    # 保持基米不动，模拟 20 分钟，检验睡眠占比、自然醒和边界。
    steps = page.evaluate("""() => {
        let count=0, rests=0, asleep=0;
        const directions=new Set(), vertical=new Set();
        for(let i=0;i<30000;i++){
            const prev=mode;
            const previousX=x, previousY=feetY();
            update(.04);
            if(x<bound(0)-.01 || x>bound(w)+.01)throw Error('出界');
            if(feetY()<base*.72-.01 || feetY()>base+.01 || perch)throw Error('散步高度出界');
            if(feetY()!==previousY)vertical.add(Math.sign(feetY()-previousY));
            if(mode==='walk'){
                directions.add(dir);
                if(prev!=='walk')count++;
            }else if(mode==='sleep'){
                if(prev==='walk'){
                    if(napDuration<45 || napDuration>65)throw Error('小睡时长');
                    rests++;
                }
                if(prev==='sleep' && (x!==previousX || feetY()!==previousY))throw Error('睡觉时移动');
                asleep++;
            }
        }
        return [count,rests,directions.size,asleep/30000,vertical.size];
    }""")
    assert steps[0]>=14 and steps[1]>=14 and steps[2]==2 and .78<steps[3]<.94,steps
    assert page.evaluate('[likes,host && deskWallet.coins]')==initial[1:]
    if duo:
        assert steps[4]==2,steps
        # 让路也算一次自动散步，基米靠近时不能反复打断入睡。
        assert page.evaluate("""() => {
            // 上面的随机模拟可能恰好停在半空，从地面开始测让路。
            rise=goalRise=dropHeight=dropSpeed=0;
            x=catMid(jimi.state)+size;
            change('idle');
            update(.04);
            if(!stroll || goal<=x)return false;
            for(let i=0;i<100;i++)update(.04);
            return mode==='sleep' && napDuration>0;
        }""")
        # 贴贴后的距离小于常规避让距离，仍需要能向外散步。
        assert page.evaluate("""() => {
            x=catMid(jimi.state)+size*1.34;
            change('idle');
            follow=true;
            for(let i=0;i<154;i++)update(.04);
            return mode==='walk' && goal>x && goal<=catMid(jimi.state)+size*2.5;
        }""")
    # 用固定抽样覆盖普通行走和偶尔嗅闻。每段路最多低头一次，动作结束后继续看路。
    if width>=960:
        sniffs = page.evaluate("""() => {
            const random=Math.random;
            let count=0;
            if(host)follow=false;
            rise=goalRise=dropHeight=perch=0;
            try {
                for(let i=0;i<10;i++){
                    Math.random=()=>(i+.5)/10;
                    x=bound(0);
                    if(i%2)strollTo(w,0);else go(w);
                    const gait=[];
                    for(let j=0;j<120;j++){
                        update(.05);draw(age);
                        if(mode!=='walk')throw Error('散步提前结束');
                        gait.push(actor.dataset.gait);
                    }
                    const sequence=gait.filter((pose,j)=>pose!==gait[j-1]).join(' ');
                    if(sequence==='forward')continue;
                    if(sequence!=='forward turn sniff turn forward' ||
                       gait.filter(pose=>pose!=='forward').length>20)throw Error(sequence);
                    count++;
                }
            } finally { Math.random=random; }
            return count;
        }""")
        assert 0<sniffs<=3,sniffs
    # 右侧预览默认开启减少动态效果。重新加载，确认待机和行走都在画面上生效。
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    if duo:
        page.evaluate('jimi.stay=true')
    page.clock.run_for(150)
    clip = page.locator('#pet').bounding_box()
    before = page.screenshot(clip=clip)
    page.clock.run_for(1300)
    assert page.evaluate("mode==='idle' && idleFrame>0 && reduced.matches")
    assert page.screenshot(clip=clip) != before
    start = page.locator('#pet').bounding_box()['x']
    page.clock.run_for(4900)
    assert page.evaluate("mode==='walk' && stroll && actor.dataset.gait==='forward'")
    assert abs(page.locator('#pet').bounding_box()['x']-start)>3
    if width>=960:
        page.clock.run_for(1300)
        assert page.evaluate("actor.dataset.gait==='forward'")
    page.evaluate('for(let i=0;i<140;i++)update(.04)')
    page.clock.run_for(100)
    assert page.evaluate("actor.dataset.pose==='sleep' && napDuration>0")
    page.locator('#pet').click()
    assert page.evaluate("mode==='front' && !napDuration")
    page.evaluate("act('sleep');for(let i=0;i<2000;i++)update(.04)")
    assert page.evaluate("mode==='sleep' && !napDuration")
    assert not errors,errors
    print('PASS',file.name,width,'walks',steps[0],'asleep',f'{steps[3]:.1%}',flush=True)
    page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for entry in (ROOT/'index.html', ROOT/'dist/小小同桌.html'):
            for width in (960,320):
                check(b,entry,width,True)
        check(b,ROOT/'pets/koude/dist/扣嘚桌宠.html',960,False)
        b.close()
