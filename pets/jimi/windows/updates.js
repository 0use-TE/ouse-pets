// 由原生端提供版本和进度，设置页只发送固定操作，不接收或传递下载链接。
export function makeUpdates(invoke) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'book-toggle';
  toggle.dataset.pref = 'updates';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', '自动更新');
  toggle.innerHTML = '<b>自动更新</b><i></i>';
  const line = document.createElement('div');
  line.className = 'update-release';
  line.innerHTML = '<b></b><span role="status"></span><button type="button" class="book-outline">检查更新</button>';
  const [version, status, action] = line.children;
  let state, revision = 0;
  toggle.disabled = action.disabled = true;

  function render(data) {
    revision++;
    state = data;
    const {enabled, current, phase, next, progress, error} = data;
    const ready = phase === 'ready';
    toggle.setAttribute('aria-checked', String(enabled));
    toggle.disabled = phase === 'installing';
    version.textContent = '版本  V' + current;
    status.textContent = ({
      idle: '', checking: '检查中…', latest: '已是最新版',
      downloading: '下载中' + (progress == null ? '…' : ' ' + progress + '%'),
      ready: 'V' + next + ' 已就绪', installing: '安装中…', error,
    })[phase] || '';
    line.dataset.phase = phase;
    action.disabled = ['checking', 'downloading', 'installing'].includes(phase);
    action.textContent = ready ? '重启更新' : phase === 'error' ? '重试' : '检查更新';
    action.className = ready ? 'book-main' : 'book-outline';
  }

  async function send(op) {
    const before = revision;
    try {
      const result = await invoke('manage_updates', {action: op});
      if (before === revision) render(result);
    } catch {
      status.textContent = '操作失败';
      action.disabled = false;
      action.textContent = '重试';
    }
  }
  toggle.onclick = () => send(state.enabled ? 'disable' : 'enable');
  action.onclick = () => send(state?.phase === 'ready' ? 'install' : 'check');
  return {controls: [toggle, line], render, start: () => send('status')};
}
