// Sandboxed preload：必须 CommonJS。仅通过 contextBridge 暴露最小、受控 API。
// 不暴露 Node / fs / spawn / secret / 任意 IPC。
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentPoe1', {
  status: () => ipcRenderer.invoke('pob:status'),
  version: () => ipcRenderer.invoke('pob:version'),
  bootstrap: (opts) => ipcRenderer.invoke('pob:bootstrap', sanitize(opts)),
  lang: (locale) => ipcRenderer.invoke('pob:lang', typeof locale === 'string' ? locale : undefined),
  // ---- feature/llm-config：通用大模型 API 配置（main 再 sanitize；不暴露 get-key；key 不回传 renderer）----
  llmGetConfig: () => ipcRenderer.invoke('llm:get-config'),
  llmSetConfig: (patch) => ipcRenderer.invoke('llm:set-config', sanitizeLlm(patch)),
  llmClearApiKey: () => ipcRenderer.invoke('llm:clear-api-key'),
  llmTest: () => ipcRenderer.invoke('llm:test'),
  llmCall: (input) => ipcRenderer.invoke('llm:call', sanitizeLlmCall(input)), // AI 对话；统一 API；不返回 key
  // ---- feature/pob4agents-integration：pob4agents 安全集成 + PoE 登录（**不含重复 model provider；大模型 API 统一走上方 feature/llm-config**）----
  resolveCli: () => ipcRenderer.invoke('pob:resolveCli'),
  connection: () => ipcRenderer.invoke('pob:connection'),
  capabilities: () => ipcRenderer.invoke('pob:capabilities'),
  execute: (req) => ipcRenderer.invoke('pob:execute', sanitizeExecute(req)), // main 端 PobExecutePolicy 收口；非任意 spawn
  pobLoad: (req) => ipcRenderer.invoke('pob:load', sanitizePobLoadReq(req)), // `pob load` read-only
  pobSetPath: (p) => ipcRenderer.invoke('pob:setPath', typeof p === 'string' ? p : undefined), // 用户配置 pob 安装目录/pob.exe；仅发现；不传 pob 子进程
  pobClearPath: () => ipcRenderer.invoke('pob:clearPath'),
  pobGetPath: () => ipcRenderer.invoke('pob:getPath'),
  poe: {
    login: (input) => ipcRenderer.invoke('poe:login', sanitizePoeLogin(input)),
    logout: () => ipcRenderer.invoke('poe:logout'),
    status: () => ipcRenderer.invoke('poe:status'),
    checkData: () => ipcRenderer.invoke('poe:checkData'), // 只读诊断；不含 secret
    listCharacters: () => ipcRenderer.invoke('poe:listCharacters'),
    getRawCharacter: (input) => ipcRenderer.invoke('poe:getRawCharacter', sanitizePoeRawCharacter(input)),
    openCnLogin: (input) => ipcRenderer.invoke('poe:openCnLogin', sanitizePoeOpenCnLogin(input)), // 内嵌国服登录；不回传 cookie
    openMarket: (realm) => ipcRenderer.invoke('poe:openMarket', typeof realm === 'string' ? realm : undefined), // 只读打开对应服务器市集
    openPoeNinja: (input) => ipcRenderer.invoke('poeNinja:open', sanitizePoeNinja(input)), // 不爬 poe.ninja
    openExternal: (url) => ipcRenderer.invoke('shell:openExternal', typeof url === 'string' ? url : undefined),
  },
});

function sanitizeLlmCall(input) {
  if (!input || typeof input !== 'object') return { messages: [] };
  const out = { messages: [] };
  if (Array.isArray(input.messages)) {
    out.messages = input.messages
      .filter((m) => m && typeof m === 'object' && typeof m.content === 'string')
      .map((m) => ({ role: m.role === 'system' || m.role === 'assistant' ? m.role : 'user', content: m.content }));
  }
  if (typeof input.maxTokens === 'number' && Number.isFinite(input.maxTokens)) out.maxTokens = input.maxTokens;
  if (typeof input.temperature === 'number' && Number.isFinite(input.temperature)) out.temperature = input.temperature;
  return out;
}

function sanitizeLlm(patch) {
  if (!patch || typeof patch !== 'object') return {};
  const out = {};
  if (typeof patch.enabled === 'boolean') out.enabled = patch.enabled;
  if (typeof patch.baseUrl === 'string') out.baseUrl = patch.baseUrl;
  if (typeof patch.model === 'string') out.model = patch.model;
  if (patch.apiStyle === 'openai-compatible') out.apiStyle = patch.apiStyle;
  if (typeof patch.apiKey === 'string') out.apiKey = patch.apiKey;
  if (typeof patch.clearApiKey === 'boolean') out.clearApiKey = patch.clearApiKey;
  return out;
}

function sanitize(opts) {
  if (!opts || typeof opts !== 'object') return {};
  const out = {};
  if (typeof opts.fromDir === 'string') out.fromDir = opts.fromDir;
  if (typeof opts.noZh === 'boolean') out.noZh = opts.noZh;
  if (typeof opts.proxy === 'string') out.proxy = opts.proxy;
  return out;
}

// feature/llm-config 统一大模型 API 配置；不再暴露重复 `agentProvider`。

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

function sanitizePoeOpenCnLogin(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};
  if (typeof input.loginUrl === 'string' && input.loginUrl.length <= 2048) out.loginUrl = input.loginUrl;
  if (typeof input.accountName === 'string') out.accountName = input.accountName;
  if (typeof input.characterName === 'string') out.characterName = input.characterName;
  if (typeof input.league === 'string') out.league = input.league;
  if (Array.isArray(input.cookieDomains)) out.cookieDomains = input.cookieDomains.filter((x) => typeof x === 'string');
  if (Array.isArray(input.sessionNames)) out.sessionNames = input.sessionNames.filter((x) => typeof x === 'string');
  return out;
}

function sanitizePoeNinja(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};
  for (const k of ['locale','league','class','skill','search']) if (typeof input[k] === 'string') out[k] = input[k];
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

function sanitizePobLoadReq(req) {
  if (!req || typeof req !== 'object') return {};
  const out = {};
  for (const k of ['source','charName','league','stage','spec','itemSet','skillSet','target']) if (typeof req[k] === 'string') out[k] = req[k];
  if (typeof req.clipboard === 'boolean') out.clipboard = req.clipboard;
  if (typeof req.realm === 'string') out.realm = req.realm;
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
