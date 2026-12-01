// Sandboxed preload：必须 CommonJS。仅通过 contextBridge 暴露最小、受控 API。
// 不暴露 Node / fs / spawn / secret / 任意 IPC。
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentPoe1', {
  status: () => ipcRenderer.invoke('pob:status'),
  version: () => ipcRenderer.invoke('pob:version'),
  bootstrap: (opts) => ipcRenderer.invoke('pob:bootstrap', sanitize(opts)),
  lang: (locale) => ipcRenderer.invoke('pob:lang', typeof locale === 'string' ? locale : undefined),
  // 通用大模型 API 配置（main 端再 sanitize；**不暴露 get-key；key 不回传 renderer**）
  llmGetConfig: () => ipcRenderer.invoke('llm:get-config'),
  llmSetConfig: (patch) => ipcRenderer.invoke('llm:set-config', sanitizeLlm(patch)),
  llmClearApiKey: () => ipcRenderer.invoke('llm:clear-api-key'),
  llmTest: () => ipcRenderer.invoke('llm:test'),
});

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
