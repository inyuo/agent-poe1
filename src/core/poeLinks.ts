// 只读 PoE / poe.ninja / 市集 URL 构造（纯逻辑；**不抓取、不解析价格、不爬榜、不绕 Cloudflare**）。

export type PoeRealmLike = 'global' | 'tw' | 'cn' | 'pc' | 'xbox' | 'sony' | string;

/** PoE 主机（对应服务器）。 */
export function poeHost(realm: PoeRealmLike): string {
  if (realm === 'cn') return 'https://poe.game.qq.com';
  if (realm === 'tw') return 'https://pathofexile.tw';
  return 'https://www.pathofexile.com'; // global / pc / xbox / sony / other -> 国际服
}

/** 对应服务器的网页市集（只读打开；**不自动取价格/不下单/不爬**）。 */
export function marketBaseUrl(realm: PoeRealmLike): string {
  return `${poeHost(realm)}/trade`;
}

/** poe.ninja 国际服 builds；**不爬 `poe.ninja`**，仅打开/参考。`locale` 如 `zh-tw`. */
export function poeNinjaBuildsUrl(locale = 'zh-tw', query?: { league?: string; class?: string; skill?: string; search?: string }): string {
  const base = `https://poe.ninja/${encodeURIComponent(locale)}/poe1/builds`;
  if (!query) return base;
  const params = new URLSearchParams();
  for (const k of ['league', 'class', 'skill', 'search'] as const) {
    const v = query[k];
    if (typeof v === 'string' && v.trim()) params.set(k, v.trim());
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/** 仅 http/https、无 userinfo；`shell.openExternal` 前校验。 */
export function sanitizeOpenUrl(url: unknown): string | null {
  if (typeof url !== 'string' || url.trim() === '') return null;
  let u: URL;
  try { u = new URL(url.trim()); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username !== '' || u.password !== '') return null;
  return u.toString();
}
