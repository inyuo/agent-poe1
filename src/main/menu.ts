import { Menu, dialog, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

/** 应用菜单。
 * **本应用不调用任何大模型、不内嵌 AI agent**；但 `feature/llm-config` 提供**可选**通用 OpenAI 兼容 LLM API 配置入口（应用内「大模型 API 配置」；key safeStorage 加密本机、不进日志/命令行/pob；本应用不自动调用）。
 * 偏好设置（菜单）为占位指向子项目 2/7 + LLM 配置面板。 */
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

async function showPrefs(win: BrowserWindow | null): Promise<void> {
  const opts = {
    type: 'info' as const,
    title: '偏好设置',
    message: '偏好设置（占位）',
    detail:
      '偏好设置（此菜单为占位；大模型 API 配置见主界面「大模型 API 配置」面板，已持久化 per-user）。\n' +
      '可手动设置 pob 环境变量（仅本机、不打印明文）：POB_LANG(zh-CN/zh-TW/en)、POB_PROXY、POB_GITHUB_MIRROR、POB_OFFLINE=1、POB_RUNTIME_DIR；本机 Clash 代理 http://127.0.0.1:7897；pob bootstrap [--from-dir][--no-zh][--proxy]。\n' +
      '登录/凭证安全存储 = 子项目 2（POESESSID/POE_COOKIE/POE_CN_*，safeStorage）。\n' +
      'AI 相关配置：本应用不调用任何大模型、不内嵌 AI agent；可选通用大模型 API（OpenAI 兼容）配置 + API Key（safeStorage 加密本机、不进日志/命令行/pob、不自动调用）；外部 agent（Claude Code/Codex/Cursor…）自行配置模型，agent 接口 = 子项目 7。',
  };
  await (win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts));
}

async function showAbout(win: BrowserWindow | null): Promise<void> {
  const opts = {
    type: 'info' as const, title: '关于', message: 'POE1 Agent (agent-poe1) 0.1.0',
    detail: 'Windows 10/11 Electron + TypeScript shell driving headless PathOfBuilding `pob` (pob4agents PoE1). GPL-3.0-or-later. 非官方；不注入游戏客户端；不内嵌 AI。',
  };
  await (win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts));
}
