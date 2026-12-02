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
  await initAgentProvider();
  await initPoeLogin();
})();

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
      // @ts-ignore
      renderAgentProvider(await window.agentPoe1.agentProvider.configure(input));
      if (keyInput) keyInput.value = '';
    } catch (e) {
      renderAgentProvider({ error: { message: String(e) } });
    }
  });

  callButton?.addEventListener('click', async () => {
    try {
      // @ts-ignore
      const result = await window.agentPoe1.agentProvider.call({ messages: [{ role: 'user', content: value('agent-provider-prompt') }] });
      if (output) output.textContent = JSON.stringify(result, null, 2);
    } catch (e) {
      if (output) output.textContent = JSON.stringify({ ok: false, error: { message: String(e) } }, null, 2);
    }
  });

  clear?.addEventListener('click', async () => {
    try {
      // @ts-ignore
      renderAgentProvider(await window.agentPoe1.agentProvider.clear());
      if (keyInput) keyInput.value = '';
    } catch (e) {
      renderAgentProvider({ error: { message: String(e) } });
    }
  });

  try {
    // @ts-ignore
    renderAgentProvider(await window.agentPoe1.agentProvider.status());
  } catch (e) {
    renderAgentProvider({ error: { message: String(e) } });
  }
}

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
      // @ts-ignore
      const status = await window.agentPoe1.poe.login(input);
      renderPoeStatus(status);
      if (secretInput) secretInput.value = '';
    } catch (e) {
      renderPoeStatus({ error: { message: String(e) } });
    }
  });

  logout?.addEventListener('click', async () => {
    try {
      // @ts-ignore
      renderPoeStatus(await window.agentPoe1.poe.logout());
      renderPoeOut({});
    } catch (e) {
      renderPoeStatus({ error: { message: String(e) } });
    }
  });

  list?.addEventListener('click', async () => {
    try {
      // @ts-ignore
      renderPoeOut(await window.agentPoe1.poe.listCharacters());
    } catch (e) {
      renderPoeOut({ ok: false, error: { message: String(e) } });
    }
  });

  raw?.addEventListener('click', async () => {
    try {
      // @ts-ignore
      renderPoeOut(await window.agentPoe1.poe.getRawCharacter({ characterName: value('poe-character'), league: value('poe-league') }));
    } catch (e) {
      renderPoeOut({ ok: false, error: { message: String(e) } });
    }
  });

  try {
    // @ts-ignore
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
