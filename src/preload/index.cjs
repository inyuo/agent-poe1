// Sandboxed preload：必须 CommonJS。仅通过 contextBridge 暴露最小、受控 API。
// 不暴露 Node / fs / spawn / secret / 任意 IPC。
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agentPoe1', {
  status: () => ipcRenderer.invoke('pob:status'),
  version: () => ipcRenderer.invoke('pob:version'),
  bootstrap: (opts) => ipcRenderer.invoke('pob:bootstrap', sanitize(opts)),
  lang: (locale) => ipcRenderer.invoke('pob:lang', typeof locale === 'string' ? locale : undefined),
});

function sanitize(opts) {
  if (!opts || typeof opts !== 'object') return {};
  const out = {};
  if (typeof opts.fromDir === 'string') out.fromDir = opts.fromDir;
  if (typeof opts.noZh === 'boolean') out.noZh = opts.noZh;
  if (typeof opts.proxy === 'string') out.proxy = opts.proxy;
  return out;
}
