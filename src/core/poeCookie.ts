// 国服 PoE 内嵌浏览器登录后的 cookie 提取（纯逻辑；不 import Electron；**不打印/返回给 renderer 的 secret 由 main 控制**）。
// 诚实边界：**本环境无法核实易刷具体实现 + 真实国服 PoE 登录态 cookie 名 + 真机登录成功**；cookie 名可配置；best-effort。

/** Electron `Cookie` 子集。 */
export interface CookieLike {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  secure?: boolean;
  httpOnly?: boolean;
  expirationDate?: number;
}

/** 国服（CN）+ 通用 PoE 会话 cookie 名候选（小写比较；**不假设一定存在**）。 */
export const POE_CN_SESSION_COOKIE_NAMES: readonly string[] = [
  // **仅 PoE 专用会话名**；不含 QQ/Tencent 通用 `skey`/`tgp_session`/`sessid`（登录前可能已存在，误判会导致闪关）
  'POESESSID', // **易刷国服 session cookie 名**
  'poesessid',
  'POE_CN_SESSID',
  'POE_CN_COOKIE',
  'POE_SESSID',
];

/** 国服 PoE 域名后缀候选。 */
export const POE_CN_COOKIE_DOMAINS: readonly string[] = [
  // **仅 PoE CN 域**；**易刷 `POESESSID` 设在 `.game.qq.com`**；不含 `.qq.com` 通用 QQ 登录域
  'poe.game.qq.com',
  '.poe.game.qq.com',
  'game.qq.com',
  '.game.qq.com',
  'poeexp.game.qq.com',
  '.poeexp.game.qq.com',
  'pathofexile.com.cn',
  '.pathofexile.com.cn',
];

export interface ExtractedPoeCnCookie {
  /** 命中的会话 cookie 名。 */
  sessionName: string;
  /** 会话 cookie 值（**secret**；main-only，不进 renderer/日志/`pob`）。 */
  sessid: string;
  /** 该 PoE CN 域下全部 cookie 拼成 `name=value; name2=value2`（**secret**，可作 `POE_CN_COOKIE`；不进 renderer/日志）。 */
  cookieString: string;
}

function domainMatches(cookieDomain: string | undefined, allowedSuffixes: readonly string[]): boolean {
  if (!cookieDomain) return false;
  const d = cookieDomain.toLowerCase().replace(/^\./, '');
  return allowedSuffixes.some((suffix) => {
    const s = suffix.toLowerCase().replace(/^\./, '');
    return d === s || d.endsWith(`.${s}`);
  });
}

/**
 * 从 Electron cookies 中提取国服会话。**不发明**：只有真的命中会话 cookie 名 + 域 + 非空值才返回。
 */
export function extractPoeCnCookie(
  cookies: readonly CookieLike[],
  allowedDomains: readonly string[] = POE_CN_COOKIE_DOMAINS,
  sessionNames: readonly string[] = POE_CN_SESSION_COOKIE_NAMES,
): ExtractedPoeCnCookie | null {
  const onDomain = cookies.filter((c) => domainMatches(c.domain, allowedDomains));
  if (onDomain.length === 0) return null;

  const namesLower = new Set(sessionNames.map((n) => n.toLowerCase()));
  const session = onDomain.find((c) => namesLower.has(c.name.toLowerCase()) && c.value.trim() !== '');
  if (!session) return null;

  const cookieString = onDomain
    .filter((c) => c.name && c.value != null)
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');

  return { sessionName: session.name, sessid: session.value, cookieString };
}
