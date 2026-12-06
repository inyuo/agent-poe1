import { app, BrowserWindow, session, ipcMain } from 'electron';
import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PobSidecar } from '../core/PobSidecar.ts';
import { pobRuntimeDirFor } from '../core/runtimeDirs.ts';
import type { Platform } from '../core/types.ts';
import { NodeProcessRunner } from './nodeProcessRunner.ts';
import { registerPobIpc } from './ipc.ts';
import { PobPathStore } from './pobPathStore.ts';
import { registerLlmIpc } from './llmIpc.ts';
import { createLlmConfigStore } from './llmConfigStore.ts';
import type { LlmConfigStore } from '../core/llmConfigStore.ts';
import { stopPobDaemon } from './stopPobDaemon.ts';
import { appSafeStorage } from './safeStorage.ts';
import { installApplicationMenu } from './menu.ts';
import { resolvePobCliFromApp } from './pobCliDiscovery.ts';
import { PoeApiClient } from '../core/PoeApiClient.ts';
import { PoeAuthStore } from './poeAuthStore.ts';
import { registerPoeIpc } from './poeIpc.ts';
// feature/llm-config 统一大模型 API；已移除重复 model provider AgentProviderStore/AgentProviderClient/registerAgentProviderIpc

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_NAME = 'agent-poe1';
const platform = process.platform as Platform;

let mainWindow: BrowserWindow | null = null;
let sidecar: PobSidecar | null = null;
let pobRuntimeDir = '';
let llmStore: LlmConfigStore | null = null;
let poeAuthStore: PoeAuthStore | null = null;
let pobPathStore: PobPathStore | null = null;

// ---- 单实例 ----
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });

  app.whenReady().then(onReady);

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

  app.on('before-quit', () => { /* 退出清理在 will-quit */ });

  app.on('will-quit', async (event) => {
    // 干净关 daemon；best-effort
    event.preventDefault();
    try { await sidecar?.shutdownDaemon(); } catch { /* ignore */ }
    app.exit(0);
  });
}

async function onReady(): Promise<void> {
  // CSP
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': ["default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"],
      },
    });
  });

  // per-user runtime dir（不写安装目录/仓库/Program Files）；用 Electron appData，不用 process.env.APPDATA；不做 startsWith。
  const appData = app.getPath('appData');
  pobRuntimeDir = pobRuntimeDirFor(appData, APP_NAME, platform);

  // per-user `pob` 安装目录 / `pob.exe` 用户配置；本地保存；不传 `pob` 子进程；不写安装目录/仓库
  pobPathStore = new PobPathStore(join(app.getPath('userData'), 'pob-path.json'));

  rebuildPobSidecar();

  // safeStorage 探测（不存凭证；LLM key 用 safeStorage 加密落盘，见 llmConfigStore）
  void appSafeStorage.isEncryptionAvailable();

  registerPobIpc(() => sidecar);

  // 用户配置 `pob` 安装目录 / `pob.exe`（`pob:setPath`/`pob:clearPath`/`pob:getPath`；输入校验；重新发现 + 重建 PobSidecar）
  ipcMain.handle('pob:setPath', async (_e, p?: unknown): Promise<unknown> => {
    const v = pobPathStore!.set(p);
    rebuildPobSidecar();
    return { ok: true, pobPath: v, configured: !!sidecar, exePath: sidecar?.exePath ?? null };
  });
  ipcMain.handle('pob:clearPath', async (): Promise<unknown> => { pobPathStore!.clear(); rebuildPobSidecar(); return { ok: true, pobPath: '' }; });
  ipcMain.handle('pob:getPath', async (): Promise<unknown> => ({ pobPath: pobPathStore!.get(), exePath: sidecar?.exePath ?? null, configured: !!sidecar }));

  // 通用大模型 API 配置（可选，默认关闭；key 仅 main 持有 + safeStorage 加密；不进 renderer/日志/命令行）
  llmStore = createLlmConfigStore(app.getPath('userData'));
  registerLlmIpc(() => llmStore);

  // ---- 来自 feature/pob4agents-integration ----
  // PoE 登录/会话（pob4agents 登录态参考；safeStorage 本机加密；不进 renderer/日志/命令行/pob；只读；不绕 Cloudflare）
  poeAuthStore = new PoeAuthStore({
    sessionPath: join(app.getPath('userData'), 'poe-session.json'),
    secretPath: join(app.getPath('userData'), 'poe-session.enc'),
    crypto: appSafeStorage,
  });
  const poeApiClient = new PoeApiClient((url, init) => fetch(url, init));
  registerPoeIpc({ store: poeAuthStore, apiClient: poeApiClient, ipc: ipcMain });

  // 内嵌浏览器国服 PoE 登录 + best-effort cookie 捕获 → safeStorage；**不绕 Cloudflare；不回传 cookie 给 renderer；不声称易刷/真实登录已验证**
  ipcMain.handle('poe:openCnLogin', async (_e, input?: unknown): Promise<unknown> => {
    if (!poeAuthStore) return { ok: false, message: 'PoeAuthStore not ready', hasSecret: false };
    const o = (input && typeof input === 'object') ? (input as Record<string, unknown>) : {};
    const { openPoeCnLoginWindow } = await import('./poeLoginWindow.ts');
    return openPoeCnLoginWindow({
      store: poeAuthStore,
      parent: mainWindow,
      ...(typeof o.loginUrl === 'string' ? { loginUrl: o.loginUrl } : {}),
      ...(typeof o.accountName === 'string' ? { accountName: o.accountName } : {}),
      ...(typeof o.characterName === 'string' ? { characterName: o.characterName } : {}),
      ...(typeof o.league === 'string' ? { league: o.league } : {}),
      ...(Array.isArray(o.cookieDomains) ? { cookieDomains: o.cookieDomains.filter((x): x is string => typeof x === 'string') } : {}),
      ...(Array.isArray(o.sessionNames) ? { sessionNames: o.sessionNames.filter((x): x is string => typeof x === 'string') } : {}),
    });
  });

  // **不再装配重复 model provider**；大模型 API 统一走 feature/llm-config `llmStore` + `llm:*`。

  // 安全最小增量：只读打开对应服务器市集 + poe.ninja（**不爬/不取价/不交易/不绕 Cloudflare**）
  const { openExternalReadOnly } = await import('./openExternal.ts');
  ipcMain.handle('poe:openMarket', async (_e, realm?: unknown): Promise<unknown> => {
    const { marketBaseUrl } = await import('../core/poeLinks.ts');
    const r = typeof realm === 'string' ? realm : (poeAuthStore?.getSession()?.realm ?? 'cn');
    return openExternalReadOnly(marketBaseUrl(r));
  });
  ipcMain.handle('poeNinja:open', async (_e, input?: unknown): Promise<unknown> => {
    const { poeNinjaBuildsUrl } = await import('../core/poeLinks.ts');
    const o = (input && typeof input === 'object') ? (input as Record<string, unknown>) : {};
    const url = poeNinjaBuildsUrl(typeof o.locale === 'string' ? o.locale : 'zh-tw', {
      ...(typeof o.league === 'string' ? { league: o.league } : {}),
      ...(typeof o.class === 'string' ? { class: o.class } : {}),
      ...(typeof o.skill === 'string' ? { skill: o.skill } : {}),
      ...(typeof o.search === 'string' ? { search: o.search } : {}),
    });
    return openExternalReadOnly(url);
  });
  ipcMain.handle('shell:openExternal', async (_e, url?: unknown): Promise<unknown> => openExternalReadOnly(url));
  // 已删除重复 model provider `AgentProvider*`/`agentProvider*` 源码+测试；`agent-provider:*` IPC 不再存在。
  createWindow();
  installApplicationMenu(() => mainWindow);
}

function isFileSync(p: string): boolean {
  try { return statSync(p).isFile(); } catch { return false; }
}

function isExecutableSync(p: string): boolean {
  if (!isFileSync(p)) return false;
  if (platform === 'win32') return /\.(exe|cmd|bat|com)$/i.test(p) || p.toLowerCase().endsWith('pob');
  try { accessSync(p, constants.X_OK); return true; } catch { return false; }
}

function isPobCliExecutable(p: string): boolean {
  const base = p.replace(/^.*[\/]/, '').toLowerCase();
  // **不把 `Path of Building.exe` 当 `pob`**；`pob4agents` `pob`/`pob.exe`/`pob-zh`...
  if (/path of building/i.test(base)) return false;
  return base === 'pob' || base === 'pob.exe' || base === 'pob-zh' || base === 'pob-zh.exe';
}

function rebuildPobSidecar(): void {
  // 发现 pob sidecar：**用户配置 `pobPath`** → `POB_EXE` → bundled → `PATH` → known；目录不当可执行；`POB_EXE`/`pobPath` 不转发给 `pob` 子进程。
  const saved = pobPathStore?.get() ?? '';
  const found = resolvePobCliFromApp({
    env: { ...process.env, POB_EXE: saved || process.env.POB_EXE }, // 仅发现用；PobSidecar.buildPobEnv 不传 POB_EXE 给 pob
    platform,
    appPath: app.getAppPath(),
    resourcesPath: process.resourcesPath,
    home: process.env.HOME,
    exists: (p) => existsSync(p),
    isFile: isFileSync,
    isExecutable: isExecutableSync,
  });
  // 用户目录额外 knownLocation（saved 目录/pob.exe）
  if (!found.ok && saved) {
    const names = platform === 'win32' ? ['pob.exe', 'pob'] : ['pob'];
    const sep = platform === 'win32' ? '\\' : '/';
    const base = saved.replace(/[\\/]+$/, '');
    for (const cand of [base, ...names.map((n) => base + sep + n)]) {
      if (isFileSync(cand) && isExecutableSync(cand) && isPobCliExecutable(cand)) { sidecar = newPobSidecar(cand); return; }
    }
  }
  if (found.ok && found.path && isPobCliExecutable(found.path)) { sidecar = newPobSidecar(found.path); return; }
  sidecar = null;
}

function newPobSidecar(exePath: string): PobSidecar {
  return new PobSidecar({
    exePath,
    runner: new NodeProcessRunner(),
    env: process.env as Record<string, string>,
    runtimeDir: pobRuntimeDir,
    platform,
    stopDaemon: () => stopPobDaemon(pobRuntimeDir),
    // 子项目 1：不注入任何 PoE 凭证；secrets 为空。safeStorage 预留。
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: join(__dirname, '..', 'preload', 'index.cjs'),
    },
  });
  void mainWindow.loadFile(join(__dirname, '..', 'renderer', 'index.html'));
  // 开发模式（未打包）自动打开独立 DevTools；打包后不弹。macOS: Cmd+Option+I。
  if (!app.isPackaged) {
    try { mainWindow.webContents.openDevTools({ mode: 'detach' }); } catch { /* ignore */ }
  }
}

export { sidecar, pobRuntimeDir, appSafeStorage, llmStore };
