"""小窝家具在桌面上的摆放、复位和高处互动，使用隔离的浏览器存档。"""
from playwright.sync_api import sync_playwright, expect
from test_life import ENTRIES, load


def placement(browser, file, touch):
    width,height=(375,720) if touch else (1120,768)
    page=browser.new_page(viewport={'width':width,'height':height},has_touch=touch,
                          offline=True,reduced_motion='reduce')
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("localStorage['desk-met']='1'")
    page.add_init_script("localStorage['desk-guide']='1'")
    page.goto(file.as_uri())
    page.wait_for_function('previous>0')
    ev=page.evaluate
    ev("life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;book.open('home')")
    mouse=page.mouse
    client=page.context.new_cdp_session(page)
    wheel=page.locator('[data-furniture=wheel]')

    def send(kind,x=None,y=None):
        pts=[] if x is None else [{'x':x,'y':y}]
        client.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':pts})

    def grab(locator,x,y):
        locator.scroll_into_view_if_needed()
        r=locator.bounding_box()
        sx=r['x']+r['width']/2
        sy=r['y']+r['height']-9
        if touch:
            send('Start',sx,sy)
            send('Move',x,y)
        else:
            mouse.move(sx,sy)
            mouse.down()
            mouse.move(x,y,steps=6)
        expect(page.locator('[data-carried]')).to_have_count(1)

    def release(cancel=False):
        if touch:
            send('Cancel' if cancel else 'End')
        else:
            if cancel:page.keyboard.press('Escape')
            mouse.up()
        expect(page.locator('[data-carried]')).to_have_count(0)

    mid=round(width*.68)
    card=page.locator('[data-good=wheel] .good-pic')
    grab(page.locator('[data-good=tree] .good-pic'),mid,240)
    release()
    expect(page.locator('.book-status')).to_have_text('还差 2 金币')
    assert ev('deskWallet.total===10 && !life.room.tree && book.opened')
    grab(card,mid,270)
    assert ev('deskWallet.total===10 && !life.room.wheel')
    release(cancel=True)
    assert ev('deskWallet.total===10 && !life.room.wheel && book.opened')
    grab(card,mid,290)
    release()
    assert ev('deskWallet.total===0 && life.room.wheel.on && !book.opened')
    r=wheel.bounding_box()
    assert abs(r['x']+r['width']/2-mid)<=1 and abs(r['y']+r['height']/2-290)<=1,r
    grab(wheel,mid,r['y']+r['height']+95)
    release()
    moved=wheel.bounding_box()
    assert abs(moved['y']-r['y']-104)<2 and abs(moved['x']-r['x'])<2,moved
    grab(wheel,mid-70,210)
    release(cancel=True)
    assert wheel.bounding_box()==moved
    ev("book.open('home')")
    grab(card,round(width*.42),240)
    release()
    assert ev("life.room.wheel.on && deskWallet.total===0 && !book.opened && !nest.busy")
    assert abs(wheel.bounding_box()['x']+wheel.bounding_box()['width']/2-width*.42)<2
    saved=ev('deskSave.parse(deskSave.dump()).life.room.wheel')
    assert saved['up']>0
    ev("nest.toggle('wheel');nest.toggle('wheel')")
    assert ev("life.room.wheel") == saved
    page.reload()
    page.wait_for_function('previous>0')
    page.set_viewport_size({'width':760,'height':612})
    page.wait_for_function('w===760')
    assert ev("life.room.wheel")==saved
    assert ev("""() => {
        const b=$('[data-furniture=wheel]').getBoundingClientRect(), p=life.room.wheel;
        return Math.abs(b.left+b.width/2-w*p.x)<1 && Math.abs(base-b.bottom-p.up*base)<1;
    }""")
    wheel.click(button='right')
    page.get_by_role('menuitem',name='放回底部',exact=True).click()
    assert ev("life.room.wheel.up===0 && deskWallet.total===0 && Math.abs($('[data-furniture=wheel]').getBoundingClientRect().bottom-base)<1")
    assert not errors,errors
    page.close()
    print('PASS',file.name,'touch' if touch else 'mouse','drag from home, cancel, spend once, move, resize, reload, reset',flush=True)


def elevated(browser, file):
    for test in ['wheel','bedroll','mat','post','tree','bowl','feedCat','feedBuddy']:
        page,errors=load(browser,file,manual=True,simulate=True)
        result=page.evaluate("""test=>{
          const k=test.startsWith('feed')?'bowl':test;
          deskWallet.earn(60);
          life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
          life.prefs.range='bar';
          life.place(k,{x:.68,up:.41});
          nest.toggle(k);nest.toggle(k);
          const r=$('[data-furniture='+k+']').getBoundingClientRect(),level=nest.seat(k);
          if(Math.abs(base-r.bottom-base*.41)>1 || level<base*.41-1)return '高度丢失';
          if(nest.use(k,true))return '自动活动越界';
          const paid=test.startsWith('feed'),coins=deskWallet.total;
          const event=paid?test==='feedCat'?'snackCat':'snackBuddy':k;
          if(paid) {
            $('[data-furniture=bowl]').click();
            document.querySelectorAll('.menu button')[test==='feedCat'?0:1].click();
          } else if(!nest.use(k,false,'cat'))return '不能使用';
          for(let i=0;i<440 && !life.state.counts[event];i++)stepTime(40);
          stepTime(400);
          if(life.state.counts[event]!==1)return '未到达';
          if(['wheel','bedroll','mat','feedBuddy'].includes(test) && Math.abs(rise-level)>1)return '扣嘚错位';
          if(['tree','post','mat','bowl','feedCat'].includes(test) && Math.abs(jimi.state.rise-level)>1)return '基米错位';
          if(deskWallet.total!==coins-(paid?1:0))return '饭碗扣款';
          if(deskFurniture.specs[k].front) {
            const lip=$('[data-front='+k+']')?.getBoundingClientRect();
            if(!lip || lip.bottom!==r.bottom || lip.left!==r.left || lip.width!==r.width)return '前景错位';
          }
          nest.toggle(k);
          stepTime(7600);
          if(nest.busy||scene||$('[data-front]')||rise||jimi.state.rise)return '收起后悬空';
          return 'ok';
        }""",test)
        assert result=='ok',(test,result)
        assert not errors,errors
        page.close()
    print('PASS',file.name,'six elevated items, both meals, front layers, return to ground',flush=True)


def personal(browser,file):
    for owner in ['jimi','koude']:
        for key in ['bed','box','ball']:
            page,errors=load(browser,file,manual=True,simulate=True)
            ev,mouse=page.evaluate,page.mouse
            ev("""([owner,key])=>{
                const care=JSON.parse(localStorage[owner+'-care']);
                care.own[key]=1;
                localStorage[owner+'-care']=JSON.stringify(care);
                localStorage[owner+'-home']=JSON.stringify({on:{[key]:true},at:{[key]:.85}});
                life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
                life.prefs.range='bar';life.save();
            }""",[owner,key])

            def reload():
                page.reload()
                page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
                ev('stepTime(80)')

            reload()
            layers=page.locator('body>canvas[data-thing='+key+']')
            r=layers.last.bounding_box()
            for cancel in [True,False]:
                mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
                mouse.down()
                mouse.move(640,286,steps=4)
                assert ev("document.querySelectorAll('[data-carried]').length")==layers.count()
                if cancel:page.keyboard.press('Escape')
                mouse.up()
                if cancel:assert layers.last.bounding_box()==r
            saved=ev("n=>deskSave.parse(deskSave.dump())[n].home",owner)
            assert saved['up'][key]>.5
            reload()
            r=layers.last.bounding_box()
            assert abs(r['y']+r['height']/2-286)<2
            if key=='box':
                # 先点空箱后沿，取消后两层都还在。
                mouse.click(r['x']+r['width']/2,r['y']+r['height']*.16,button='right')
                expect(page.get_by_role('menuitem',name='使用纸箱')).to_be_visible()
                page.keyboard.press('Escape')
                expect(layers).to_have_count(2)
                if file==ENTRIES[1]:
                    # 离线版内嵌精灵图，可像 Windows 一样对透明区域做逐像素命中测试。
                    point=ev("""owner=>{
                      const r=$('[data-thing=box]').getBoundingClientRect();
                      const sprite=owner==='jimi'?jimi.el.querySelector('canvas'):pet;
                      sprite.style.pointerEvents='auto';
                      if(owner==='jimi')jimi.ride(r.right-12,base-r.bottom);
                      else companion.ride(r.right+size*.34,base-r.bottom);
                      stepTime(80);
                      const px=r.right-r.width*.18,py=r.bottom-7;
                      return document.elementFromPoint(px,py)===sprite && [px,py];
                    }""",owner)
                    assert point,owner
                    mouse.click(*point,button='right')
                    expect(page.get_by_role('menuitem',name='收起来',exact=True)).to_be_visible()
                    reload()
            mouse.click(r['x']+r['width']/2,r['y']+r['height']/2)
            assert ev("""([owner,k])=>{
              const target=JSON.parse(localStorage[owner+'-home']).up[k]*base;
              for(let i=0;i<500;i++){
                stepTime(40);
                if(owner==='jimi' && Math.abs(jimi.state.rise-target)<1 && (jimiHome.inside===k||k==='ball'))return true;
                if(owner==='koude' && Math.abs(rise-target)<1 && (mode==='sleep'||mode==='sniff'||k==='ball'))return true;
              }
              return false;
            }""",[owner,key]),(owner,key)
            if key in ('bed','box'):
                # 宠物坐进去后，直接右击前沿也能收起，位置和所有权保留。
                ev('stepTime(200)')
                mouse.click(r['x']+r['width']/2,r['y']+r['height']-7,button='right')
                expect(page.get_by_role('menu',name='家具菜单')).to_have_count(1)
                page.get_by_role('menuitem',name='收起来',exact=True).click()
                expect(layers).to_have_count(0)
                ev('stepTime(8500)')
                assert ev('!jimi.state.rise && !rise && !companion.visitingToy')
                reload()
                expect(layers).to_have_count(0)
                assert ev("([n,k])=>!!JSON.parse(localStorage[n+'-care']).own[k]",[owner,key])
                del saved['on'][key]
                assert ev("n=>deskSave.parse(deskSave.dump())[n].home",owner)==saved
            assert not errors,errors
            page.close()
    print('PASS',file.name,'both owners, bed, box and ball, cancel, height, right-click removal, saves',flush=True)


def auto_toys(browser,file):
    for use in ['wheel','ball']:
        page,errors=load(browser,file,manual=True,simulate=True)
        ev=page.evaluate
        ev("""key=>{
          life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
          life.save();
          if(key==='wheel') {nest.toggle('wheel');return;}
          const s=JSON.parse(localStorage['koude-care']); s.own.ball=1;
          localStorage['koude-care']=JSON.stringify(s);
          localStorage['koude-home']=JSON.stringify({at:{ball:.74},on:{ball:true}});
        }""",use)
        page.reload()
        page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
        assert ev("""key=>{
          stepTime(33100);change('idle');
          const money=deskWallet.total;
          for(let i=0;i<30;i++)if(living.buddyIdea())return false;
          life.prefs.useHome=true;
          perch=190;
          for(let i=0;i<30;i++)if(living.buddyIdea())return false;
          perch=rise=0;
          for(let i=0;i<60 && !companion.visitingToy;i++)living.buddyIdea();
          if(!companion.visitingToy)return false;
          for(let i=0;i<1200&&companion.visitingToy;i++)stepTime(40);
          return !companion.visitingToy && money===deskWallet.total &&
              (key==='wheel'?life.state.counts.wheel===1:companion.snapshot().state.bond>0);
        }""",use),use
        assert not errors,errors
        page.close()
    print('PASS',file.name,'autonomous toys, toggle, floating and no charge',flush=True)


def return_to_spot(browser,file):
    for choice in ['wheel','change','drag','bowl','mat','ball','yarn','box','sleep']:
        page,errors=load(browser,file,manual=True,simulate=True)
        result=page.evaluate("""test=>{
          life.prefs.social=life.prefs.useHome=life.prefs.avoid=false;
          life.prefs.range='bar';
          deskWallet.earn(80);
          x=goal=w*.22; perch=315; rise=goalRise=0;
          companion.dropped(); change('idle');stepTime(80);
          const at=x, spot=localStorage['koude-spot'], initial=perch;
          const add=(k,at,up)=>{life.place(k,{x:at,up});nest.toggle(k);nest.toggle(k)};
          add('wheel',.76,.24);add('bowl',.68,.48);add('mat',.67,.19);add('bedroll',.71,.18);
          if(test==='ball') together('ball',w*.68);
          else if(test==='yarn'||test==='box'){
            const k=test==='yarn'?'ball':'box';
            const room={at:{[k]:.72},on:{[k]:true},up:{[k]:.35}};
            const s=JSON.parse(localStorage['koude-care']);s.own[k]=1;
            localStorage['koude-care']=JSON.stringify(s);
            localStorage['koude-home']=JSON.stringify(room);
            return 'reload';
          } else nest.use(test==='sleep'?'bedroll':['bowl','mat'].includes(test)?test:'wheel',false,'buddy');
          if(test==='ball'){
            // 地面传球先跳下，途中不踏步，到地面后再走完剩余距离。
            const startPhase=phase;
            if(dropHeight!==initial||perch||rise)return '没有从原高度跳下';
            stepTime(240);
            if(dropHeight<=0||dropHeight>=initial||x<=at||phase!==startPhase||
               actor.dataset.pose!=='ball'||scene.playing)return '空中动作错误';
            stepTime(600);
            if(dropHeight||rise||phase===startPhase||mode!=='walk')return '落地后没有继续走';
          }else{
            if(dropHeight||Math.abs(base-feetY()-initial)>1||mode!=='walk')return '先落地';
            stepTime(240);
            if(dropHeight || x<=at || rise<initial-30)return '没有直接斜着走';
          }
          if(test==='change')nest.use('bowl',false,'buddy');
          if(test==='drag'){
            nest.stop(); x=goal=380;perch=155;rise=goalRise=0;
            change('idle');companion.dropped();stepTime(6000);
            return x===380&&perch===155&&!companion.visitingToy?'ok':'旧路线覆盖新位置';
          }
          let arrived=false;
          for(let i=0;i<900;i++){
            stepTime(40);
            if(dropHeight)return '玩具途中坠落';
            if(nest.running || mode==='sniff' || mode==='sleep' || life.state.counts.ball)arrived=true;
            if(mode==='sleep')companion.command('front');
            if(arrived&&!companion.visitingToy)break;
          }
          if(!arrived||Math.abs(x-at)>1 || perch!==initial || rise ||
             localStorage['koude-spot']!==spot)return [test,mode,x,rise,perch,arrived,companion.visitingToy];
          return 'ok';
        }""",choice)
        if result=='reload':
            page.reload()
            page.wait_for_function('atlas.naturalWidth && framesById.size>2',polling=50)
            result=page.evaluate("""k=>{
              stepTime(100);
              const at=x, up=perch, el=$('[data-thing='+k+']');
              const p={pointerId:1,clientX:el.getBoundingClientRect().left+2,clientY:300,button:0};
              el.setPointerCapture=()=>{};
              for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,p));
              if(dropHeight||Math.abs(rise-up)>1||mode!=='walk')return '先落地';
              let reached=false;
              for(let i=0;i<1100;i++){
                stepTime(40);
                if(Math.abs(rise-base*.35)<1)reached=true;
                if(reached&&!companion.visitingToy)break;
              }
              return reached&&Math.abs(x-at)<1&&perch===up&&!rise?'ok':[x,up,perch,rise,mode,reached];
            }""",'ball' if choice=='yarn' else 'box')
        assert result=='ok',(choice,result)
        assert not errors,errors
        page.close()
    print('PASS',file.name,'direct toy walks, original position, new drag, meals, naps and games',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for file in ENTRIES:
            placement(b,file,False)
            placement(b,file,True)
            elevated(b,file)
            personal(b,file)
            return_to_spot(b,file)
            auto_toys(b,file)
        b.close()
