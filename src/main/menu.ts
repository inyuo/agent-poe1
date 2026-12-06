import { Menu, dialog, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

/** 应用菜单。
 * **pob/PoE 构筑功能不调用大模型、不自动发数据**；模型实际调用仅可选、用户主动（`agent-provider:call`/`llm:test`）；提供模型配置入口：
 *   `feature/llm-config` 可选通用 OpenAI 兼容 LLM API「大模型 API 配置」+ `feature/pob4agents-integration` `agent-provider` model provider。
 * **API key 仅本机 `safeStorage`；不进 renderer/日志/命令行/`pob`/`pob4agents`；不暴露任意 renderer 网络/spawn。** */
export function installApplicationMenu(getWindow: () => BrowserWindow | null): void {
  const isMac = process.platform === 'darwin';
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [{ role: 'appMenu' as const }]
      : []),
    {
      label: '文件',
      submenu: [
        { label: '偏好设置…', accelerator: 'CmdOrCtrl+,', click: () => void showPrefs(getWindow()) },
        { label: '配置大模型 API', click: () => focusSection(getWindow(), 'agent-provider') },
        { label: '登录', click: () => focusSection(getWindow(), 'login') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload' }, { role: 'forceReload' },
        { role: 'toggleDevTools', accelerator: isMac ? 'Alt+Cmd+I' : 'Ctrl+Shift+I' },
        { type: 'separator' },
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' }, { role: 'togglefullscreen' },
      ],
    },
    { label: '窗口', submenu: isMac ? [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] : [{ role: 'minimize' }, { role: 'close' }] },
    { label: '帮助', submenu: [{ label: '关于 POE1 Agent', click: () => void showAbout(getWindow()) }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function focusSection(win: BrowserWindow | null, id: string): void {
  if (!win) return;
  win.focus();
  void win.webContents.executeJavaScript(`document.getElementById(${JSON.stringify(id)})?.scrollIntoView()`);
}

async function showPrefs(win: BrowserWindow | null): Promise<void> {
  const opts = {
    type: 'info' as const,
    title: '偏好设置',
    message: '偏好设置（占位）',
    detail:
      '偏好设置（此菜单为占位；大模型 API 配置见主界面「大模型 API 配置」面板，已持久化 per-user）。\n' +
      '可手动设置 pob 环境变量（仅本机、不打印明文）：POB_LANG(zh-CN/zh-TW/en)、POB_PROXY、POB_GITHUB_MIRROR、POB_OFFLINE=1、POB_RUNTIME_DIR；本机 Clash 代理 http://127.0.0.1:7897；pob bootstrap [--from-dir][--no-zh][--proxy]。\n' +
      '登录/凭证安全存储：safeStorage 本机加密；PoE session 不进 renderer/日志/命令行/pob；只读；不绕 Cloudflare；`login` 登录。\n' +
      '大模型 API：**pob/PoE 功能不调用大模型、不自动发数据**；模型实际调用仅可选、用户主动（`agent-provider:call`/`llm:test`）；两套可选配置并存——(a) `feature/llm-config` 通用 OpenAI 兼容 LLM API + API key；(b) `agent-provider` model provider（pob4agents-integration）；key 仅本机 safeStorage，不进 renderer/logs/args/repo/`pob`，不向 `pob4agents` 传模型 key；外部 agent 自行配置模型，agent 接口=子项目 7。',
  };
  await (win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts));
}

async function showAbout(win: BrowserWindow | null): Promise<void> {
  const opts = {
    type: 'info' as const, title: '关于', message: 'POE1 Agent (agent-poe1) 0.1.0',
    detail: 'Windows 10/11 Electron + TypeScript shell driving headless PathOfBuilding `pob` (pob4agents PoE1). GPL-3.0-or-later. 非官方；不注入游戏客户端；大模型 key 仅本机 safeStorage，不进 `pob`。',
  };
  await (win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts));
}
