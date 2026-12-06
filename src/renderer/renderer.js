// sandboxed renderer 纯前端；只用 window.agentPoe1（preload 白名单）。无 Node。
// feature/llm-config：大模型 API 配置 + key 仅发 main 保存、不回显。
// feature/pob4agents-integration：pob4agents 安全集成 + PoE 登录 + model provider；secret 不回传 renderer。
(function () {
  const $ = (id) => document.getElementById(id);

  function render(obj) {
    const out = $('out');
    if (out) out.textContent = JSON.stringify(obj, null, 2);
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

  function setLlmStatus(msg, ok) {
    const el = $('llm-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'hint' + (ok === true ? ' ok' : ok === false ? ' bad' : '');
  }

  // ---- feature/llm-config ----
  async function loadLlmConfig() {
    if (!window.agentPoe1 || !window.agentPoe1.llmGetConfig) { setLlmStatus('bridge missing', false); return; }
    try {
      const cfg = await window.agentPoe1.llmGetConfig();
      $('llm-enabled').checked = !!cfg.enabled;
      $('llm-base-url').value = cfg.baseUrl || '';
      $('llm-model').value = cfg.model || '';
      $('llm-api-key').value = ''; // 不回填 key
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
      if (window.agentPoe1.llmSetConfig) await window.agentPoe1.llmSetConfig(currentLlmPatch()); // 先保存再测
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

  // ---- boot ----
  (async () => {
    await refresh();
    loadLlmConfig();
    await initAgentProvider();
    await initPoeLogin();
  })();
})();

// ---- feature/pob4agents-integration: model provider ----
async function initAgentProvider() {
  const form = document.getElementById('agent-provider-form');
  const clear = document.getElementById('agent-provider-clear');
  const callButton = document.getElementById('agent-provider-call');
  const keyInput = document.getElementById('agent-provider-api-key');
  const output = document.getElementById('agent-provider-output');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = {
      providerKind: value('agent-provider-kind') || 'custom',
      baseUrl: value('agent-provider-base-url'),
      model: value('agent-provider-model'),
      apiKey: value('agent-provider-api-key'),
    };
    try {
      renderAgentProvider(await window.agentPoe1.agentProvider.configure(input));
      if (keyInput) keyInput.value = '';
    } catch (e) {
      renderAgentProvider({ error: { message: String(e) } });
    }
  });

  callButton?.addEventListener('click', async () => {
    try {
      const result = await window.agentPoe1.agentProvider.call({ messages: [{ role: 'user', content: value('agent-provider-prompt') }] });
      if (output) output.textContent = JSON.stringify(result, null, 2);
    } catch (e) {
      if (output) output.textContent = JSON.stringify({ ok: false, error: { message: String(e) } }, null, 2);
    }
  });

  clear?.addEventListener('click', async () => {
    try {
      renderAgentProvider(await window.agentPoe1.agentProvider.clear());
      if (keyInput) keyInput.value = '';
    } catch (e) {
      renderAgentProvider({ error: { message: String(e) } });
    }
  });

  try {
    renderAgentProvider(await window.agentPoe1.agentProvider.status());
  } catch (e) {
    renderAgentProvider({ error: { message: String(e) } });
  }
}

// ---- feature/pob4agents-integration: PoE 登录/会话 ----
async function initPoeLogin() {
  const form = document.getElementById('login-form');
  const logout = document.getElementById('poe-logout');
  const list = document.getElementById('poe-list-characters');
  const raw = document.getElementById('poe-get-raw-character');
  const secretInput = document.getElementById('poe-session-secret');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = {
      realm: value('poe-realm') || 'global',
      authKind: value('poe-auth-kind') || 'public',
      accountName: value('poe-account'),
      characterName: value('poe-character'),
      league: value('poe-league'),
      sessionSecret: value('poe-session-secret'),
    };
    try {
      const status = await window.agentPoe1.poe.login(input);
      renderPoeStatus(status);
      if (secretInput) secretInput.value = ''; // 不留 secret 在 DOM
    } catch (e) {
      renderPoeStatus({ error: { message: String(e) } });
    }
  });

  logout?.addEventListener('click', async () => {
    try {
      renderPoeStatus(await window.agentPoe1.poe.logout());
      renderPoeOut({});
    } catch (e) {
      renderPoeStatus({ error: { message: String(e) } });
    }
  });

  list?.addEventListener('click', async () => {
    try {
      renderPoeOut(await window.agentPoe1.poe.listCharacters());
    } catch (e) {
      renderPoeOut({ ok: false, error: { message: String(e) } });
    }
  });

  raw?.addEventListener('click', async () => {
    try {
      renderPoeOut(await window.agentPoe1.poe.getRawCharacter({ characterName: value('poe-character'), league: value('poe-league') }));
    } catch (e) {
      renderPoeOut({ ok: false, error: { message: String(e) } });
    }
  });

  try {
    renderPoeStatus(await window.agentPoe1.poe.status());
  } catch (e) {
    renderPoeStatus({ error: { message: String(e) } });
  }
}

function value(id) {
  const el = document.getElementById(id);
  return el && 'value' in el ? String(el.value) : '';
}

function renderAgentProvider(obj) {
  const el = document.getElementById('agent-provider-status');
  if (el) el.textContent = JSON.stringify(obj, null, 2);
}

function renderPoeStatus(obj) {
  const el = document.getElementById('poe-status');
  if (el) el.textContent = JSON.stringify(obj, null, 2);
}

function renderPoeOut(obj) {
  const el = document.getElementById('poe-out');
  if (el) el.textContent = JSON.stringify(obj, null, 2);
}
