import { Menu, dialog, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

/** 应用菜单。
 * **pob/PoE 功能不调用大模型、不自动发数据**；`llm:test` 仅用户主动最小 ping；**大模型 API 统一 `feature/llm-config`「大模型 API 配置」**；**不再有第二个 model provider**。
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
        { label: '配置大模型 API', click: () => focusSection(getWindow(), 'llm-config', 'user-center') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: '菜单',
      submenu: [
        { label: '登录', click: () => focusSection(getWindow(), 'user-center') }, // 登录已迁移到用户中心
        { label: '用户中心', click: () => focusSection(getWindow(), 'user-center') },
        { label: 'ai对话', click: () => focusSection(getWindow(), 'ai-chat') },
        { label: 'pob分析', click: () => focusSection(getWindow(), 'pob-analysis') },
        { type: 'separator' },
        { label: '配置大模型 API', click: () => focusSection(getWindow(), 'llm-config', 'user-center') },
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

function focusSection(win: BrowserWindow | null, id: string, section?: string): void {
  if (!win) return;
  win.focus();
  const sec = JSON.stringify(section ?? id);
  void win.webContents.executeJavaScript(`(window).__showSection && (window).__showSection(${sec}); document.getElementById(${JSON.stringify(id)})?.scrollIntoView()`);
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
      '大模型 API：**pob/PoE 功能不调用大模型、不自动发数据**；`llm:test` 仅用户主动最小 ping；**大模型 API 配置统一 `feature/llm-config`「大模型 API 配置」**；**不再有第二个 model provider（agent-provider）面板/IPC**；通用 OpenAI 兼容 + API key；key 仅本机 safeStorage，不进 renderer/logs/args/repo/`pob`，不向 `pob4agents` 传模型 key；外部 agent 自行配置模型，agent 接口=子项目 7。',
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
