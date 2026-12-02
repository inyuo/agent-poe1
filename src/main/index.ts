import { app, BrowserWindow, session } from 'electron';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PobSidecar } from '../core/PobSidecar.ts';
import { discoverPob, defaultExeNames } from '../core/discoverPob.ts';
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

  // 发现 pob sidecar
  const bundled = [
    join(process.resourcesPath, 'pob'),
    join(app.getAppPath(), 'resources', 'pob'),
    join(__dirname, '..', '..', 'resources', 'pob'),
  ];
  const pathDirs = (process.env.PATH ?? process.env.Path ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean);
  const knownLocations = platform === 'win32'
    ? [join(process.env.LOCALAPPDATA ?? '', 'pob', 'pob.exe'), 'C:\\pob\\pob.exe', join(process.env.USERPROFILE ?? '', '.local', 'bin', 'pob.exe')]
    : [join(process.env.HOME ?? '', '.local', 'bin', 'pob'), '/usr/local/bin/pob', '/opt/pob/pob'];

  const found = discoverPob({
    platform,
    bundledPaths: bundled,
    pathDirs,
    knownLocations,
    exeNames: defaultExeNames(platform),
    exists: (p) => existsSync(p),
  });

  if (found) {
    sidecar = new PobSidecar({
      exePath: found.exePath,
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
  createWindow();
  installApplicationMenu(() => mainWindow);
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
