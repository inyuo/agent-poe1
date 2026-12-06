import { app, BrowserWindow, session, ipcMain } from 'electron';
import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PobSidecar } from '../core/PobSidecar.ts';
import { pobRuntimeDirFor } from '../core/runtimeDirs.ts';
import type { Platform } from '../core/types.ts';
import { NodeProcessRunner } from './nodeProcessRunner.ts';
import { registerPobIpc } from './ipc.ts';
import { registerLlmIpc } from './llmIpc.ts';
import { createLlmConfigStore } from './llmConfigStore.ts';
import type { LlmConfigStore } from '../core/llmConfigStore.ts';
import { stopPobDaemon } from './stopPobDaemon.ts';
import { appSafeStorage } from './safeStorage.ts';
import { installApplicationMenu } from './menu.ts';
import { resolvePobCliFromApp } from './pobCliDiscovery.ts';
import { PoeApiClient } from '../core/PoeApiClient.ts';
import { AgentProviderClient } from '../core/AgentProviderClient.ts';
import { PoeAuthStore } from './poeAuthStore.ts';
import { registerPoeIpc } from './poeIpc.ts';
import { AgentProviderStore } from './agentProviderStore.ts';
import { registerAgentProviderIpc } from './agentProviderIpc.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_NAME = 'agent-poe1';
const platform = process.platform as Platform;

let mainWindow: BrowserWindow | null = null;
let sidecar: PobSidecar | null = null;
let pobRuntimeDir = '';
let llmStore: LlmConfigStore | null = null;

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

  // 发现 pob sidecar：POB_EXE 显式路径优先；目录不当可执行；POB_EXE 不转发给 pob 子进程。
  const found = resolvePobCliFromApp({
    env: process.env,
    platform,
    appPath: app.getAppPath(),
    resourcesPath: process.resourcesPath,
    home: process.env.HOME,
    exists: (p) => existsSync(p),
    isFile: isFileSync,
    isExecutable: isExecutableSync,
  });

  if (found.ok && found.path) {
    sidecar = new PobSidecar({
      exePath: found.path,
      runner: new NodeProcessRunner(),
      env: process.env as Record<string, string>,
      runtimeDir: pobRuntimeDir,
      platform,
      stopDaemon: () => stopPobDaemon(pobRuntimeDir),
      // 子项目 1：不注入任何 PoE 凭证；secrets 为空。safeStorage 预留。
    });
  }

  // safeStorage 探测（不存凭证；LLM key 用 safeStorage 加密落盘，见 llmConfigStore）
  void appSafeStorage.isEncryptionAvailable();

  registerPobIpc(() => sidecar);

  // 通用大模型 API 配置（可选，默认关闭；key 仅 main 持有 + safeStorage 加密；不进 renderer/日志/命令行）
  llmStore = createLlmConfigStore(app.getPath('userData'));
  registerLlmIpc(() => llmStore);

  // ---- 来自 feature/pob4agents-integration ----
  // PoE 登录/会话（pob4agents 登录态参考；safeStorage 本机加密；不进 renderer/日志/命令行/pob；只读；不绕 Cloudflare）
  const poeAuthStore = new PoeAuthStore({
    sessionPath: join(app.getPath('userData'), 'poe-session.json'),
    secretPath: join(app.getPath('userData'), 'poe-session.enc'),
    crypto: appSafeStorage,
  });
  const poeApiClient = new PoeApiClient((url, init) => fetch(url, init));
  registerPoeIpc({ store: poeAuthStore, apiClient: poeApiClient, ipc: ipcMain });

  // model provider（pob4agents AgentProvider；**与 feature/llm-config 的通用 LLM 配置并存，后续收敛命名**）
  const agentProviderStore = new AgentProviderStore({
    configPath: join(app.getPath('userData'), 'agent-provider.json'),
    secretPath: join(app.getPath('userData'), 'agent-provider.enc'),
    crypto: appSafeStorage,
  });
  const agentProviderClient = new AgentProviderClient((url, init) => fetch(url, init));
  registerAgentProviderIpc({ store: agentProviderStore, apiClient: agentProviderClient, ipc: ipcMain });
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
