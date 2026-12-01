// sandboxed renderer 纯前端；只用 window.agentPoe1（preload 白名单）。无 Node。
// 大模型 API Key：只发给 main 保存；**不回显**；不读取已存 key。
(function () {
  const $ = (id) => document.getElementById(id);

  function render(obj) {
    const out = $('out');
    if (out) out.textContent = JSON.stringify(obj, null, 2);
  }

  function setLlmStatus(msg, ok) {
    const el = $('llm-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'hint' + (ok === true ? ' ok' : ok === false ? ' bad' : '');
  }

  async function refresh() {
    const out = $('out');
    if (out) out.textContent = '加载中…';
    try {
      const version = window.agentPoe1 ? await window.agentPoe1.version() : { ok: false, error: { message: 'bridge missing' } };
      const status = window.agentPoe1 ? await window.agentPoe1.status() : { ok: false, error: { message: 'bridge missing' } };
      render({ version, status });
    } catch (e) {
      render({ ok: false, error: { message: String(e) } });
    }
  }

  async function loadLlmConfig() {
    if (!window.agentPoe1 || !window.agentPoe1.llmGetConfig) { setLlmStatus('bridge missing', false); return; }
    try {
      const cfg = await window.agentPoe1.llmGetConfig();
      $('llm-enabled').checked = !!cfg.enabled;
      $('llm-base-url').value = cfg.baseUrl || '';
      $('llm-model').value = cfg.model || '';
      // 不回填 key
      $('llm-api-key').value = '';
      const keyMsg = cfg.hasApiKey ? '已保存 API Key（不回显）' : '未保存 API Key';
      const storeMsg = cfg.secureStorageAvailable ? '系统安全存储可用（加密落盘）' : '系统安全存储不可用（key 仅本会话内存、不落盘）';
      setLlmStatus(`${keyMsg} · ${storeMsg}`, cfg.secureStorageAvailable);
    } catch (e) {
      setLlmStatus('读取配置失败：' + String(e), false);
    }
  }

  function currentLlmPatch() {
    const patch = {
      enabled: !!$('llm-enabled').checked,
      baseUrl: $('llm-base-url').value.trim(),
      model: $('llm-model').value.trim(),
    };
    const key = $('llm-api-key').value.trim();
    if (key !== '') patch.apiKey = key; // 留空=不改动已保存 key；去首尾空白/换行
    return patch;
  }

  async function saveLlm() {
    if (!window.agentPoe1 || !window.agentPoe1.llmSetConfig) return;
    try {
      await window.agentPoe1.llmSetConfig(currentLlmPatch());
      $('llm-api-key').value = '';
      await loadLlmConfig();
      setLlmStatus('已保存', true);
    } catch (e) {
      setLlmStatus('保存失败：' + String(e), false);
    }
  }

  async function clearLlmKey() {
    if (!window.agentPoe1 || !window.agentPoe1.llmClearApiKey) return;
    try {
      await window.agentPoe1.llmClearApiKey();
      $('llm-api-key').value = '';
      await loadLlmConfig();
      setLlmStatus('已清除 API Key', true);
    } catch (e) {
      setLlmStatus('清除失败：' + String(e), false);
    }
  }

  async function testLlm() {
    if (!window.agentPoe1 || !window.agentPoe1.llmTest) return;
    setLlmStatus('测试中…');
    try {
      // 先保存当前表单（含未保存的 key），再用已保存配置测试——避免“忘了点保存就测 → 401 missing key”
      if (window.agentPoe1.llmSetConfig) await window.agentPoe1.llmSetConfig(currentLlmPatch());
      const r = await window.agentPoe1.llmTest();
      $('llm-api-key').value = ''; // 不留 key 在 DOM
      setLlmStatus((r.ok ? '✅ ' : '❌ ') + r.message + (r.status != null ? ` (HTTP ${r.status})` : ''), r.ok);
    } catch (e) {
      setLlmStatus('测试失败：' + String(e), false);
    }
  }

  const refreshBtn = $('refresh');
  if (refreshBtn) refreshBtn.addEventListener('click', refresh);
  const saveBtn = $('llm-save');
  if (saveBtn) saveBtn.addEventListener('click', saveLlm);
  const clearBtn = $('llm-clear-key');
  if (clearBtn) clearBtn.addEventListener('click', clearLlmKey);
  const testBtn = $('llm-test');
  if (testBtn) testBtn.addEventListener('click', testLlm);

  refresh();
  loadLlmConfig();
})();
