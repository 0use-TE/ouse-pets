// 由 test_windows.cs 在隔离的 Windows 桌面窗口内注入。
(() => {
  if (location.protocol !== 'file:') return;
  const report = text => window.chrome.webview.postMessage(text);
  addEventListener('error', e => report('FAIL ' + e.message));
  addEventListener('unhandledrejection', e => report('FAIL ' + e.reason));
  localStorage.setItem('desk-met', '1');
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  async function waitFor(test, msg) {
    const limit = performance.now() + 20000;
    while (!test()) {
      check(performance.now() < limit, msg);
      await new Promise(resolve => setTimeout(resolve, 60));
    }
  }
  const q = selector => document.querySelector(selector);
  const drawn = canvas => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
    .data.some((value, index) => index % 4 === 3 && value > 200);
  const item = text => {
    const button = [...document.querySelectorAll('.menu button')].find(b => b.textContent.includes(text));
    check(button, '找不到菜单项 ' + text);
    button.click();
  };
  addEventListener('load', async () => {
    try {
      await waitFor(() => window.jimi?.drawKey && q('#animal').dataset.pose, '双宠加载超时');
      const pet = q('#pet');
      check(drawn(pet) && drawn(jimi.el.querySelector('canvas')), '宠物画布为空');
      check(q('#tray canvas').offsetWidth === q('#portrait').offsetWidth, '任务栏头像大小不同');
      if (sessionStorage.getItem('fed')) {
        check(!q('[data-guide-step]'),'新手引导重复出现');
        check(deskWallet.coins === 9 && companion.fish === 9 && desk.snapshot().state.fish === 9, '重载后余额异常');
        report('PASS Windows 双宠绘制、任务栏、自动睡眠、右键唤醒、喂食、共用钱包和重载');
        return;
      }
      check(q('[data-guide-step="1"]'),'未显示首次引导');
      q('.book-close').click();
      check(!q('.desk-book'),'无法跳过引导');
      await waitFor(() => q('#animal').dataset.pose === 'sleep', '扣嘚没有自然入睡');
      pet.dispatchEvent(new MouseEvent('contextmenu', { bubbles:true, cancelable:true, button:2 }));
      item('动作');
      item('叫醒');
      await waitFor(() => q('#animal').dataset.pose === 'front', '叫醒失败');
      q('#buddy').click();
      item('喂苹果');
      await waitFor(() => q('#animal').dataset.mode === 'eat', '没有吃苹果');
      check(deskWallet.coins === 9 && companion.fish === 9 && desk.snapshot().state.fish === 9, '扣款异常');
      sessionStorage.setItem('fed', '1');
      location.reload();
    } catch (e) { report('FAIL ' + e.stack); }
  });
})();
