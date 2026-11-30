// sandboxed renderer 纯前端；只用 window.agentPoe1（preload 白名单）。无 Node。
(async function () {
  const out = document.getElementById('out');
  const btn = document.getElementById('refresh');

  function render(obj) {
    if (out) out.textContent = JSON.stringify(obj, null, 2);
  }

  async function refresh() {
    if (out) out.textContent = '加载中…';
    try {
      // @ts-ignore 由 preload 注入
      const version = window.agentPoe1 ? await window.agentPoe1.version() : { ok: false, error: { message: 'bridge missing' } };
      // @ts-ignore
      const status = window.agentPoe1 ? await window.agentPoe1.status() : { ok: false, error: { message: 'bridge missing' } };
      render({ version, status });
    } catch (e) {
      render({ ok: false, error: { message: String(e) } });
    }
  }

  if (btn) btn.addEventListener('click', refresh);
  await refresh();
})();
