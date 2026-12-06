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
    const logout = document.getElementById('poe-logout');
    const list = document.getElementById('poe-list-characters');
    const raw = document.getElementById('poe-get-raw-character');
    const cnBtn = document.getElementById('poe-open-cn-login');
    for (const id of ['poe-league-select','poe-api-realm']) { const el = document.getElementById(id); if (el) el.addEventListener('change', savePick); }
    restorePick();
    const checkBtn = document.getElementById('poe-check-data');
    if (cnBtn) cnBtn.addEventListener('click', openCnLogin);
    if (checkBtn) checkBtn.addEventListener('click', async () => {
      const el = document.getElementById('poe-check');
      try { const r = window.agentPoe1?.poe?.checkData ? await window.agentPoe1.poe.checkData() : { error: 'bridge missing' }; if (el) el.textContent = JSON.stringify(r, null, 2); }
      catch (e) { if (el) el.textContent = JSON.stringify({ error: String(e) }, null, 2); }
    });

    logout?.addEventListener('click', async () => { try { renderPoeStatus(await window.agentPoe1.poe.logout()); renderPoeOut({}); const extra = document.getElementById('poe-login-extra'); if (extra) extra.style.display = ''; } catch (e) { renderPoeStatus({ error: { message: String(e) } }); } });
    list?.addEventListener('click', async () => {
      try { const r = await window.agentPoe1.poe.listCharacters(); renderPoeOut(r); populateCharacterPickers(r); }
      catch (e) { renderPoeOut({ ok: false, error: { message: String(e) } }); }
    });
    raw?.addEventListener('click', async () => {
      // 选择服务器 + league + 角色；然后读取装备/天赋
      const characterName = value('poe-character-select') || value('poe-character');
      const league = value('poe-league-select') || value('poe-league');
      const apiRealm = value('poe-api-realm') || 'pc';
      if (!characterName) { renderPoeOut({ ok: false, error: { message: '请先选择角色' } }); return; }
      savePick();
      try { renderPoeOut(await window.agentPoe1.poe.getRawCharacter({ characterName, league, apiRealm })); }
      catch (e) { renderPoeOut({ ok: false, error: { message: String(e) } }); }
    });

    try {
      const st = await window.agentPoe1.poe.status();
      renderPoeStatus(st);
      // 本地已登录（configured+hasSecret+safeStorage 解密）→ **不要求每次登录**；自动读取角色列表
      if (isLoggedIn(st) && window.agentPoe1.poe.listCharacters) {
        const r = await window.agentPoe1.poe.listCharacters(); renderPoeOut(r); populateCharacterPickers(r);
      }
    } catch (e) { renderPoeStatus({ error: { message: String(e) } }); }
  }

  function populateCharacterPickers(result) {
    const hint = document.getElementById('poe-picker-hint');
    const chars = (result && result.ok && Array.isArray(result.data)) ? result.data : [];
    const leagueSel = document.getElementById('poe-league-select');
    const charSel = document.getElementById('poe-character-select');
    const leagues = [...new Set(chars.map((c) => c && c.league).filter(Boolean))].sort();
    if (leagueSel) { leagueSel.innerHTML = ''; const o0 = document.createElement('option'); o0.value=''; o0.textContent='（选择 League）'; leagueSel.appendChild(o0); for (const l of leagues) { const o=document.createElement('option'); o.value=String(l); o.textContent=String(l); leagueSel.appendChild(o);} }
    if (charSel) { charSel.innerHTML = ''; const o0 = document.createElement('option'); o0.value=''; o0.textContent='（选择角色）'; charSel.appendChild(o0); for (const c of chars) { if(!c||!c.name) continue; const o=document.createElement('option'); o.value=String(c.name); o.textContent=`${c.name} · ${c.class||''} · Lv${c.level||''} · ${c.league||''}`; o.dataset.league=String(c.league||''); o.dataset.realm=String(c.realm||'pc'); charSel.appendChild(o);} }
    // 选角色自动带出 league + 服务器(realm)
    if (charSel) charSel.onchange = () => { const sel = charSel.options[charSel.selectedIndex]; if (sel && sel.dataset) { if (sel.dataset.league && leagueSel) leagueSel.value = sel.dataset.league; const ar = document.getElementById('poe-api-realm'); if (ar && sel.dataset.realm) ar.value = (sel.dataset.realm==='cn'?'cn':sel.dataset.realm||'pc'); } savePick(); };
    if (hint) hint.textContent = chars.length ? `${chars.length} 个角色；选服务器/League/角色后读取装备/天赋。` : '未取到角色（先 poe:listCharacters 成功）。';
    restorePick(); // 恢复上次选中的 服务器/League/角色（不用每次都选）
  }

  // 保存选中的 服务器/League/角色（**无 secret**）
  const PICK_KEY = 'agentPoe1.poePick';
  function loadPick() { try { return JSON.parse(localStorage.getItem(PICK_KEY) || '{}'); } catch { return {}; } }
  function savePick() {
    try {
      const pick = {
        apiRealm: value('poe-api-realm') || 'pc',
        league: value('poe-league-select') || value('poe-league'),
        character: value('poe-character-select') || value('poe-character'),
      };
      localStorage.setItem(PICK_KEY, JSON.stringify(pick));
    } catch { /* ignore */ }
  }
  function restorePick() {
    const pick = loadPick();
    const ar = document.getElementById('poe-api-realm'); if (ar && pick.apiRealm) ar.value = pick.apiRealm;
    const ls = document.getElementById('poe-league-select'); if (ls && pick.league && [...ls.options].some((o)=>o.value===pick.league)) ls.value = pick.league;
    const cs = document.getElementById('poe-character-select'); if (cs && pick.character && [...cs.options].some((o)=>o.value===pick.character)) cs.value = pick.character;
    const pl = document.getElementById('poe-league'); if (pl && pick.league && !pl.value) pl.value = pick.league;
    const pc = document.getElementById('poe-character'); if (pc && pick.character && !pc.value) pc.value = pick.character;
  }

  function value(id) { const el = document.getElementById(id); return el && 'value' in el ? String(el.value) : ''; }
  function renderPoeStatus(obj) {
    const el = document.getElementById('poe-status'); if (el) el.textContent = JSON.stringify(obj, null, 2);
    const u = document.getElementById('user-center-poe-status'); if (u) u.textContent = JSON.stringify(obj, null, 2);
    applyLoginVisibility(obj);
  }
  function isLoggedIn(st) { return !!(st && st.configured && st.hasSecret); }
  function applyLoginVisibility(st) {
    const logged = isLoggedIn(st);
    const extra = document.getElementById('poe-login-extra'); if (extra) extra.style.display = logged ? 'none' : '';
    // 已保存信息自动恢复（不显示 secret）
    const sess = st && st.session ? st.session : null;
    if (logged && sess) {
      const a = document.getElementById('poe-account'); if (a && !a.value && sess.accountName) a.value = sess.accountName;
      const c = document.getElementById('poe-character'); if (c && !c.value && sess.characterName) c.value = sess.characterName;
      const l = document.getElementById('poe-league'); if (l && !l.value && sess.league) l.value = sess.league;
    }
  }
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
