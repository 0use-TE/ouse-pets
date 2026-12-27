import {invoke} from '@tauri-apps/api/core';
import {listen, emitTo} from '@tauri-apps/api/event';
import {hitTest} from './hit.js';
import {makeUpdates} from './updates.js';

let transferring = false;
const receive = (name, fn) => listen(name, e => fn(e.payload), {target:'pet'});
const updates = makeUpdates(invoke);
const native = {
  updates: updates.controls,
  preferences({fullscreen,edges,avoid,travel}) {
    return invoke('activity_preferences',{fullscreen,edges,avoid,travel});
  },
  nextScreen:() => invoke('wander_screen'),
  focusBook:() => invoke('focus_book'),
};
const world = window.startDesk(native);
const app = world.desk;

async function transfer(action) {
  if (transferring) return;
  transferring = true;
  try {
    if (action === 'export') {
      if (await invoke('export_save', {data:world.deskSave.dump()})) world.notice('双宠存档已导出');
      return;
    }
    const file = await invoke('read_save');
    if (!file) return;
    const format = JSON.parse(file.replace(/^\uFEFF/,'')).format;
    const save = format === 'jimi-pet' ? window.JimiSave :
      format === 'koude-pet' ? world.companion.save : world.deskSave;
    const data = save.parse(file);
    if (!await invoke('confirm_import', {fish:data.coins ?? world.wallet.total, format})) return;
    save.restore(data);
    location.reload();
  } catch { await invoke('transfer_error', {saving:action === 'export'}); }
  finally { transferring = false; }
}

function command(action) {
  app.closeMenu();
  if (action === 'menu' || action === 'buddy' || action === 'recall' || action === 'show-all') {
    if (action !== 'buddy') world.setHidden('tray',false);
    if (action !== 'menu') world.setHidden('buddy',false);
  }
  if (action === 'menu') app.petMenu();
  if (action === 'buddy') world.buddyMenu();
  if (action === 'book') world.book.open();
  if (action === 'recall' || action === 'menu' || action === 'buddy') world.book.close(false);
  if (action === 'recall') {
    if (app.away) app.recall();
    else app.jimi.do('come', innerWidth * .36);
    world.companion.recall();
  }
  if (action === 'import' || action === 'export') transfer(action);
}

async function boot() {
  await Promise.all([
    receive('jimi-command', command),
    receive('update-status', state => {
      updates.render(state);
      if (state.phase === 'ready') world.notice('V' + state.next + (state.enabled ? ' 已下载，退出时更新' : ' 已下载，可重启更新'));
    }),
    receive('desk-surface', data => {
      const d=devicePixelRatio;
      document.body.classList.toggle('quiet-desktop',data.quiet);
      world.living.surface({...data, edges:data.edges.map(([left,right,top])=>({left:left/d,right:right/d,y:top/d}))});
    }),
    receive('balance-request', () => emitTo('tray', 'balance', world.wallet.display)),
    receive('jimi-cursor', ([x,y]) => {
      // 只在本窗口内更新逗猫棒和视线，不产生系统鼠标输入。
      window.dispatchEvent(new PointerEvent('pointermove', {
        clientX:x/devicePixelRatio, clientY:y/devicePixelRatio,
      }));
    }),
  ]);
  world.wallet.subscribe(n => emitTo('tray', 'balance', n));
  addEventListener('contextmenu', e => e.preventDefault());
  hitTest(world, payload => invoke('update_regions', payload));
  await native.preferences(world.life.prefs);
  await invoke('pet_ready');
  updates.start();
}

boot().catch(e => { console.error(e); invoke('startup_error'); });
