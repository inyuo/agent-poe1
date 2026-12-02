// Sandboxed preload：必须 CommonJS。仅通过 contextBridge 暴露最小、受控 API。
// 不暴露 Node / fs / spawn / secret / 任意 IPC。
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentPoe1', {
  status: () => ipcRenderer.invoke('pob:status'),
  version: () => ipcRenderer.invoke('pob:version'),
  bootstrap: (opts) => ipcRenderer.invoke('pob:bootstrap', sanitize(opts)),
  lang: (locale) => ipcRenderer.invoke('pob:lang', typeof locale === 'string' ? locale : undefined),
  resolveCli: () => ipcRenderer.invoke('pob:resolveCli'),
  connection: () => ipcRenderer.invoke('pob:connection'),
  capabilities: () => ipcRenderer.invoke('pob:capabilities'),
  execute: (req) => ipcRenderer.invoke('pob:execute', sanitizeExecute(req)),
  agentProvider: {
    configure: (input) => ipcRenderer.invoke('agent-provider:configure', sanitizeAgentProvider(input)),
    status: () => ipcRenderer.invoke('agent-provider:status'),
    clear: () => ipcRenderer.invoke('agent-provider:clear'),
    call: (input) => ipcRenderer.invoke('agent-provider:call', sanitizeAgentProviderCall(input)),
  },
  poe: {
    login: (input) => ipcRenderer.invoke('poe:login', sanitizePoeLogin(input)),
    logout: () => ipcRenderer.invoke('poe:logout'),
    status: () => ipcRenderer.invoke('poe:status'),
    listCharacters: () => ipcRenderer.invoke('poe:listCharacters'),
    getRawCharacter: (input) => ipcRenderer.invoke('poe:getRawCharacter', sanitizePoeRawCharacter(input)),
  },
});

function sanitize(opts) {
  if (!opts || typeof opts !== 'object') return {};
  const out = {};
  if (typeof opts.fromDir === 'string') out.fromDir = opts.fromDir;
  if (typeof opts.noZh === 'boolean') out.noZh = opts.noZh;
  if (typeof opts.proxy === 'string') out.proxy = opts.proxy;
  return out;
}

function sanitizeAgentProvider(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};
  if (input.providerKind === 'openai-compatible' || input.providerKind === 'anthropic' || input.providerKind === 'custom') out.providerKind = input.providerKind;
  if (typeof input.baseUrl === 'string') out.baseUrl = input.baseUrl;
  if (typeof input.model === 'string') out.model = input.model;
  if (typeof input.stream === 'boolean') out.stream = input.stream;
  if (typeof input.apiKey === 'string') out.apiKey = input.apiKey;
  return out;
}

function sanitizeAgentProviderCall(input) {
  if (!input || typeof input !== 'object') return { messages: [] };
  const out = { messages: [] };
  if (Array.isArray(input.messages)) {
    out.messages = input.messages.filter((m) => m && typeof m === 'object' && typeof m.content === 'string').map((m) => ({
      role: m.role === 'system' || m.role === 'assistant' || m.role === 'user' ? m.role : 'user',
      content: m.content,
    }));
  }
  if (typeof input.system === 'string') out.system = input.system;
  if (typeof input.maxTokens === 'number' && Number.isFinite(input.maxTokens)) out.maxTokens = input.maxTokens;
  if (typeof input.temperature === 'number' && Number.isFinite(input.temperature)) out.temperature = input.temperature;
  if (typeof input.timeoutMs === 'number' && Number.isFinite(input.timeoutMs)) out.timeoutMs = input.timeoutMs;
  if (typeof input.stream === 'boolean') out.stream = input.stream;
  return out;
}

function sanitizePoeLogin(input) {
  if (!input || typeof input !== 'object') return { realm: 'global', authKind: 'public' };
  const out = {
    realm: input.realm === 'tw' || input.realm === 'cn' || input.realm === 'global' ? input.realm : 'global',
    authKind: input.authKind === 'cookie' ? 'cookie' : 'public',
  };
  if (typeof input.accountName === 'string') out.accountName = input.accountName;
  if (typeof input.characterName === 'string') out.characterName = input.characterName;
  if (typeof input.league === 'string') out.league = input.league;
  if (typeof input.sessionSecret === 'string') out.sessionSecret = input.sessionSecret;
  return out;
}

function sanitizePoeRawCharacter(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};
  if (typeof input.characterName === 'string') out.characterName = input.characterName;
  if (typeof input.league === 'string') out.league = input.league;
  if (input.apiRealm === 'pc' || input.apiRealm === 'xbox' || input.apiRealm === 'sony' || input.apiRealm === 'cn') out.apiRealm = input.apiRealm;
  return out;
}

function sanitizeExecute(req) {
  if (!req || typeof req !== 'object') return { command: [] };
  const command = Array.isArray(req.command) ? req.command.filter((v) => typeof v === 'string') : [];
  const args = Array.isArray(req.args) ? req.args.filter((v) => typeof v === 'string') : [];
  const out = { command, args };
  if (typeof req.json === 'boolean') out.json = req.json;
  if (typeof req.parseJson === 'boolean') out.parseJson = req.parseJson;
  if (typeof req.timeoutMs === 'number' && Number.isFinite(req.timeoutMs)) out.timeoutMs = req.timeoutMs;
  if (typeof req.cwd === 'string' && req.cwd.length <= 4096) out.cwd = req.cwd;
  return out;
}
