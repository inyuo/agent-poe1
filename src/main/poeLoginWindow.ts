// 内嵌浏览器国服 PoE 登录 + best-effort cookie 捕获（Electron main；**不暴露 cookie 给 renderer/日志/`pob`**）。
// 诚实边界：**本环境无法核实“易刷”具体实现 + 真实国服登录页 + 真实登录态 cookie 名 + 真机登录成功**；URL/cookie 名可配置；不绕 Cloudflare；不爬榜；不伪装成功。
import { BrowserWindow } from 'electron';

import { extractPoeCnCookie, POE_CN_COOKIE_DOMAINS, POE_CN_SESSION_COOKIE_NAMES } from '../core/poeCookie.ts';
import type { PoeAuthStore, PoeAuthStatus } from './poeAuthStore.ts';

/** 国服 PoE 登录页默认；**可能变化/无法在本环境核实**；可配置。 */
export const DEFAULT_POE_CN_LOGIN_URL = 'https://poe.game.qq.com/login';

export interface OpenPoeCnLoginOptions {
  store: PoeAuthStore;
  parent?: BrowserWindow | null;
  /** 国服登录页 URL（默认 `https://poe.game.qq.com/login`；不可验证时可改）。 */
  loginUrl?: string;
  cookieDomains?: string[];
  sessionNames?: string[];
  accountName?: string;
  characterName?: string;
  league?: string;
  /** 超时 ms（默认 5min）。 */
  timeoutMs?: number;
  /** 状态回调（**不含 secret**）。 */
  onStatus?: (message: string) => void;
}

export interface PoeCnLoginResult {
  ok: boolean;
  message: string;
  /** 是否已存下 secret（**不回传 secret 本身**）。 */
  hasSecret: boolean;
  /** 命中的 cookie 名（非 secret 值）。 */
  sessionName?: string;
  status?: PoeAuthStatus;
}

/** 打开内嵌国服登录窗口；登录成功后 best-effort 取 PoE CN cookie → `safeStorage`；**不回传 cookie 给 renderer**。 */
export async function openPoeCnLoginWindow(opts: OpenPoeCnLoginOptions): Promise<PoeCnLoginResult> {
  const loginUrl = opts.loginUrl && opts.loginUrl.trim() ? opts.loginUrl.trim() : DEFAULT_POE_CN_LOGIN_URL;
  const cookieDomains = opts.cookieDomains ?? [...POE_CN_COOKIE_DOMAINS];
  const sessionNames = opts.sessionNames ?? [...POE_CN_SESSION_COOKIE_NAMES];
  const timeoutMs = opts.timeoutMs ?? 5 * 60_000;

  const win = new BrowserWindow({
    width: 1000, height: 800,
    ...(opts.parent ? { parent: opts.parent, modal: true } : {}),
    title: '国服 Path of Exile 登录',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, partition: 'poe-cn-login' }, // 独立 session；避开默认 session 的 CSP 注入，不影响主窗口安全
  });

  const ses = win.webContents.session;

  return await new Promise<PoeCnLoginResult>(async (resolve) => {
    let done = false;
    let timer: NodeJS.Timeout | null = null;

    const cleanup = (): void => {
      if (timer) clearTimeout(timer);
      try { ses.cookies.removeListener('changed', onCookieChanged); } catch { /* ignore */ }
      try { win.webContents.removeListener('did-finish-load', scan); } catch { /* ignore */ }
      try { win.webContents.removeListener('did-navigate', scan); } catch { /* ignore */ }
      try { win.webContents.removeListener('did-redirect-navigation', scan); } catch { /* ignore */ }
    };

    const finish = (r: PoeCnLoginResult, closeWindow = false): void => {
      if (done) return; done = true; cleanup();
      // **不自动关窗**（避免“一闪而过看不到结果”）；`closeWindow` 保留参数但默认不关；用户自己关。
      void closeWindow;
      resolve(r);
    };

    // **不在首次出现 `POESESSID` 就 `finish`**：国服可能先设匿名 `POESESSID`；保持监听，**每次 `POESESSID` 变化重新 `safeStorage` 更新**；`ok=true` 仅本地已存，不代表 PoE 验证登录成功。
    let lastSecretSeen = '';
    const tryCapture = async (): Promise<void> => {
      if (done) return;
      try {
        const cookies = await ses.cookies.get({});
        const hit = extractPoeCnCookie(cookies, cookieDomains, sessionNames);
        if (!hit) return;
        if (hit.cookieString === lastSecretSeen) return; // 去重；变化才更新
        lastSecretSeen = hit.cookieString;
        const status = opts.store.login({
          realm: 'cn',
          authKind: 'cookie',
          sessionSecret: hit.cookieString, // 仅本机 safeStorage；不进 renderer/日志/`pob`
          ...(opts.accountName ? { accountName: opts.accountName } : {}),
          ...(opts.characterName ? { characterName: opts.characterName } : {}),
          ...(opts.league ? { league: opts.league } : {}),
        });
        opts.onStatus?.(`已更新本地国服登录态（${hit.sessionName}；不回显；请在真实登录后再 poe:listCharacters 验证）`);
        void status;
      } catch (e) {
        opts.onStatus?.(`保存国服登录态失败：${e instanceof Error ? e.message : String(e)}（不关窗；不声称成功）`); // 不 `finish` 关窗
      }
    };

    const scan = (): void => { void tryCapture(); };
    const onCookieChanged = (_e: unknown, _cookie: unknown, _cause: unknown, _removed: unknown): void => { void tryCapture(); };

    ses.cookies.on('changed', onCookieChanged);
    win.webContents.on('did-finish-load', scan);
    win.webContents.on('did-navigate', scan);
    win.webContents.on('did-redirect-navigation', scan);
    // 用户关窗后 finish；`ok` 仅表示“本地已存 secret”，**不代表 PoE 已验证登录成功**；真实用 `poe:listCharacters`.
    win.on('closed', () => finish({ ok: opts.store.status().hasSecret, message: opts.store.status().hasSecret ? '窗口已关闭；本地已存国服 cookie（不回显；不代表 PoE 已验证登录，用 poe:listCharacters 复核）' : '登录窗口已关闭（未获取到国服 cookie；可手动粘贴 session cookie 登录）', hasSecret: opts.store.status().hasSecret }));

    timer = setTimeout(() => finish({ ok: false, message: '登录超时（未获取到国服 cookie；可手动粘贴登录）', hasSecret: opts.store.status().hasSecret }), timeoutMs);

    // **启动清空独立 `poe-cn-login` partition**（不影响主窗口 session、不影响 `PoeAuthStore`、不影响你的系统浏览器）；避免残留/预登录 cookie 误判。
    try {
      await ses.clearStorageData();
      await ses.clearCache();
      try { await (ses.cookies as { flushStore?: () => Promise<void> }).flushStore?.(); } catch { /* ignore */ }
    } catch { /* best-effort */ }

    // 加载失败 **不关窗**：保留窗口让用户看到/重试；只有成功取到 PoE 会话 cookie 才关。**不声称成功。**
    win.loadURL(loginUrl).catch((e: unknown) => {
      const msg = `加载国服登录页失败：${e instanceof Error ? e.message : String(e)}（URL 可能不可用/需网络/被风控；窗口保留，可重试或手动粘贴 cookie；不绕 Cloudflare）`;
      try { void win.webContents.executeJavaScript(`document.title=${JSON.stringify('登录页加载失败')}`).catch(()=>{}); } catch { /* ignore */ }
      void opts.onStatus?.(msg); // 不 finish/close
    });
  });
}
