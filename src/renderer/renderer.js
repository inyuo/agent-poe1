// sandboxed renderer 纯前端；只用 window.agentPoe1（preload 白名单）。无 Node。
// 一个菜单，按功能拆分：登录 / 用户中心（含 api 配置）/ ai对话 / pob分析。
(function () {
  const $ = (id) => document.getElementById(id);

  // ---- 菜单切换 ----
  function showSection(id) {
    for (const b of document.querySelectorAll('#menu button')) b.classList.toggle('active', b.getAttribute('data-section') === id);
    for (const s of document.querySelectorAll('main section')) s.classList.toggle('active', s.id === id);
    if (id === 'login' || id === 'user-center') renderPoeStatusPreview();
  }
  document.querySelectorAll('#menu button').forEach((b) => b.addEventListener('click', () => showSection(b.getAttribute('data-section'))));
  window.__showSection = showSection;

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

  // ---- 用户中心：feature/llm-config 统一大模型 API ----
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
    const patch = { enabled: !!$('llm-enabled').checked, baseUrl: $('llm-base-url').value.trim(), model: $('llm-model').value.trim() };
    const key = $('llm-api-key').value.trim();
    if (key !== '') patch.apiKey = key;
    return patch;
  }

  async function saveLlm() {
    if (!window.agentPoe1 || !window.agentPoe1.llmSetConfig) return;
    try {
      await window.agentPoe1.llmSetConfig(currentLlmPatch());
      $('llm-api-key').value = '';
      await loadLlmConfig();
      setLlmStatus('已保存', true);
    } catch (e) { setLlmStatus('保存失败：' + String(e), false); }
  }

  async function clearLlmKey() {
    if (!window.agentPoe1 || !window.agentPoe1.llmClearApiKey) return;
    try { await window.agentPoe1.llmClearApiKey(); $('llm-api-key').value = ''; await loadLlmConfig(); setLlmStatus('已清除 API Key', true); }
    catch (e) { setLlmStatus('清除失败：' + String(e), false); }
  }

  async function testLlm() {
    if (!window.agentPoe1 || !window.agentPoe1.llmTest) return;
    setLlmStatus('测试中…');
    try {
      if (window.agentPoe1.llmSetConfig) await window.agentPoe1.llmSetConfig(currentLlmPatch());
      const r = await window.agentPoe1.llmTest();
      $('llm-api-key').value = '';
      setLlmStatus((r.ok ? '✅ ' : '❌ ') + r.message + (r.status != null ? ` (HTTP ${r.status})` : ''), r.ok);
    } catch (e) { setLlmStatus('测试失败：' + String(e), false); }
  }

  // ---- ai对话（统一 API）----
  async function aiSend() {
    const prompt = $('ai-prompt').value;
    const out = $('ai-output'); const status = $('ai-status');
    if (!window.agentPoe1 || !window.agentPoe1.llmCall) { if (status) status.textContent = 'bridge missing'; return; }
    if (!prompt.trim()) return;
    if (status) status.textContent = '发送中…';
    try {
      const r = await window.agentPoe1.llmCall({ messages: [{ role: 'user', content: prompt }] });
      if (out) out.textContent = r.ok ? (r.text || '') : ('❌ ' + r.message + (r.status != null ? ` (HTTP ${r.status})` : ''));
      if (status) { status.textContent = r.ok ? 'ok' : 'failed'; status.className = 'hint ' + (r.ok ? 'ok' : 'bad'); }
    } catch (e) { if (out) out.textContent = '❌ ' + String(e); if (status) status.textContent = 'failed'; }
  }

  // ---- 登录（feature/pob4agents-integration PoE + 内嵌国服）----
  async function openCnLogin() {
    if (!window.agentPoe1 || !window.agentPoe1.poe || !window.agentPoe1.poe.openCnLogin) { renderPoeStatus({ error: { message: 'bridge missing' } }); return; }
    renderPoeStatus({ message: '已打开国服内嵌登录窗口，登录后自动取 cookie…（不回显；不声称成功）' });
    try {
      const loginUrl = value('poe-login-url');
      const r = await window.agentPoe1.poe.openCnLogin({
        ...(loginUrl ? { loginUrl } : {}),
        accountName: value('poe-account'), characterName: value('poe-character'), league: value('poe-league'),
        realm: 'cn',
      });
      renderPoeStatus(r); // 不含 cookie；先显示结果/诊断
      // 追加登录态（不覆盖 r 的 message）
      if (window.agentPoe1.poe.status) {
        const st = await window.agentPoe1.poe.status();
        const el = document.getElementById('poe-status');
        if (el) el.textContent = JSON.stringify({ result: r, status: st }, null, 2);
      }
    } catch (e) { renderPoeStatus({ error: { message: String(e) } }); }
  }

  async function renderPoeStatusPreview() {
    try { if (window.agentPoe1?.poe?.status) renderPoeStatus(await window.agentPoe1.poe.status()); } catch { /* ignore */ }
  }

  async function initPoeLogin() {
    const form = document.getElementById('login-form');
    const logout = document.getElementById('poe-logout');
    const list = document.getElementById('poe-list-characters');
    const raw = document.getElementById('poe-get-raw-character');
    const secretInput = document.getElementById('poe-session-secret');
    const cnBtn = document.getElementById('poe-open-cn-login');
    const checkBtn = document.getElementById('poe-check-data');
    if (cnBtn) cnBtn.addEventListener('click', openCnLogin);
    if (checkBtn) checkBtn.addEventListener('click', async () => {
      const el = document.getElementById('poe-check');
      try { const r = window.agentPoe1?.poe?.checkData ? await window.agentPoe1.poe.checkData() : { error: 'bridge missing' }; if (el) el.textContent = JSON.stringify(r, null, 2); }
      catch (e) { if (el) el.textContent = JSON.stringify({ error: String(e) }, null, 2); }
    });

    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = {
        realm: value('poe-realm') || 'cn',
        authKind: value('poe-auth-kind') || 'cookie',
        accountName: value('poe-account'), characterName: value('poe-character'), league: value('poe-league'),
        sessionSecret: value('poe-session-secret'),
      };
      try { renderPoeStatus(await window.agentPoe1.poe.login(input)); if (secretInput) secretInput.value = ''; }
      catch (e) { renderPoeStatus({ error: { message: String(e) } }); }
    });

    logout?.addEventListener('click', async () => { try { renderPoeStatus(await window.agentPoe1.poe.logout()); renderPoeOut({}); } catch (e) { renderPoeStatus({ error: { message: String(e) } }); } });
    list?.addEventListener('click', async () => { try { renderPoeOut(await window.agentPoe1.poe.listCharacters()); } catch (e) { renderPoeOut({ ok: false, error: { message: String(e) } }); } });
    raw?.addEventListener('click', async () => { try { renderPoeOut(await window.agentPoe1.poe.getRawCharacter({ characterName: value('poe-character'), league: value('poe-league') })); } catch (e) { renderPoeOut({ ok: false, error: { message: String(e) } }); } });

    try { renderPoeStatus(await window.agentPoe1.poe.status()); } catch (e) { renderPoeStatus({ error: { message: String(e) } }); }
  }

  function value(id) { const el = document.getElementById(id); return el && 'value' in el ? String(el.value) : ''; }
  function renderPoeStatus(obj) { const el = document.getElementById('poe-status'); if (el) el.textContent = JSON.stringify(obj, null, 2); const u = document.getElementById('user-center-poe-status'); if (u) u.textContent = JSON.stringify(obj, null, 2); }
  function renderPoeOut(obj) { const el = document.getElementById('poe-out'); if (el) el.textContent = JSON.stringify(obj, null, 2); }

  // ---- bindings ----
  const refreshBtn = $('refresh'); if (refreshBtn) refreshBtn.addEventListener('click', refresh);
  const saveBtn = $('llm-save'); if (saveBtn) saveBtn.addEventListener('click', saveLlm);
  const clearBtn = $('llm-clear-key'); if (clearBtn) clearBtn.addEventListener('click', clearLlmKey);
  const testBtn = $('llm-test'); if (testBtn) testBtn.addEventListener('click', testLlm);
  const aiSendBtn = $('ai-send'); if (aiSendBtn) aiSendBtn.addEventListener('click', aiSend);
  const aiClearBtn = $('ai-clear'); if (aiClearBtn) aiClearBtn.addEventListener('click', () => { $('ai-prompt').value = ''; $('ai-output').textContent = ''; $('ai-status').textContent = ''; });

  (async () => {
    await refresh();
    loadLlmConfig();
    await initPoeLogin();
  })();
})();
