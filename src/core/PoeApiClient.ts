import type { PoeRealm } from './PoeSession.ts';

export type PoeApiRealm = 'pc' | 'xbox' | 'sony' | 'cn';
export type PoeApiErrorKind = 'auth-required' | 'rate-limited' | 'cloudflare' | 'not-found' | 'invalid-json' | 'network-error' | 'unknown';

export interface PoeApiTarget {
  realm: PoeRealm;
  accountName?: string;
  characterName?: string;
  league?: string;
  apiRealm?: PoeApiRealm;
}

export interface PoeHttpResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export interface PoeFetchInit {
  method?: string;
  headers?: Record<string, string>;
}

export type PoeFetch = (url: string, init?: PoeFetchInit) => Promise<PoeHttpResponse>;

export interface PoeApiError {
  kind: PoeApiErrorKind;
  message: string;
  status?: number;
}

export type PoeApiResult<T> = { ok: true; data: T } | { ok: false; error: PoeApiError };

export interface PoeRawCharacter {
  character?: unknown;
  items: unknown;
  passives: unknown;
}

export class PoeApiClient {
  private readonly fetchImpl: PoeFetch;

  constructor(fetchImpl: PoeFetch) {
    this.fetchImpl = fetchImpl;
  }

  async getCharacters(sessionSecret: string | undefined, target: PoeApiTarget): Promise<PoeApiResult<unknown>> {
    const url = characterWindowUrl(target, 'get-characters');
    return requestJson(this.fetchImpl, url, sessionSecret);
  }

  async getCharacterRaw(sessionSecret: string | undefined, target: PoeApiTarget): Promise<PoeApiResult<PoeRawCharacter>> {
    if (!target.characterName) {
      return { ok: false, error: { kind: 'not-found', message: 'characterName is required' } };
    }

    const itemsUrl = characterWindowUrl(target, 'get-items');
    const passivesUrl = characterWindowUrl(target, 'get-passive-skills');
    const [items, passives] = await Promise.all([
      requestJson(this.fetchImpl, itemsUrl, sessionSecret),
      requestJson(this.fetchImpl, passivesUrl, sessionSecret),
    ]);

    if (!items.ok) return items;
    if (!passives.ok) return passives;
    return { ok: true, data: { items: items.data, passives: passives.data } };
  }
}

function characterWindowUrl(target: PoeApiTarget, endpoint: 'get-characters' | 'get-items' | 'get-passive-skills'): string {
  const host = target.realm === 'cn' ? 'https://poe.game.qq.com' : target.realm === 'tw' ? 'https://www.pathofexile.tw' : 'https://www.pathofexile.com';
  const params = new URLSearchParams();
  if (endpoint === 'get-characters') {
    if (target.accountName) params.set('accountName', target.accountName);
    if (target.league) params.set('league', target.league);
    if (target.realm !== 'cn') params.set('realm', target.apiRealm ?? (target.realm === 'tw' ? 'pc' : 'pc'));
  } else {
    if (target.accountName) params.set('accountName', target.accountName);
    if (target.characterName) params.set('character', target.characterName);
    if (target.league) params.set('league', target.league);
    if (target.realm !== 'cn') params.set('realm', target.apiRealm ?? 'pc');
  }
  const qs = params.toString();
  return `${host}/character-window/${endpoint}${qs ? `?${qs}` : ''}`;
}

async function requestJson(fetchImpl: PoeFetch, url: string, sessionSecret: string | undefined): Promise<PoeApiResult<unknown>> {
  // **参考易刷（exilence-next）`getPoeHeaders`**：`X-Requested-With: XMLHttpRequest` + **`POESESSID` header**；
  // 同时保留 `Cookie`（superset；不削弱安全）。`POESESSID` 从单值/`POESESSID=v;...`/`POE_CN_*` 中提取。
  const headers: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
  const sessid = extractPoeSessid(sessionSecret);
  if (sessid) {
    headers.POESESSID = sessid;       // 易刷用 `POESESSID` header
    headers.Cookie = cookieHeader(sessionSecret ?? ''); // 兼容 Cookie header
  }

  let response: PoeHttpResponse;
  try {
    response = await fetchImpl(url, { method: 'GET', headers });
  } catch {
    return { ok: false, error: { kind: 'network-error', message: 'official PoE API request failed' } };
  }

  if (!response.ok) return httpError(response);

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { ok: false, error: { kind: 'invalid-json', message: 'official PoE API returned non-JSON', status: response.status } };
  }
  return { ok: true, data };
}

async function httpError(response: PoeHttpResponse): Promise<PoeApiResult<unknown>> {
  let text = '';
  try { text = await response.text(); } catch { /* ignore */ }
  const lower = text.toLowerCase();
  const status = response.status;
  if (status === 401 || status === 403) {
    if (/cloudflare|attention required|captcha|challenge/.test(lower)) {
      return { ok: false, error: { kind: 'cloudflare', message: 'Cloudflare challenge; not bypassing', status } };
    }
    return { ok: false, error: { kind: 'auth-required', message: 'official PoE API auth required', status } };
  }
  if (status === 429) return { ok: false, error: { kind: 'rate-limited', message: 'official PoE API rate limited', status } };
  if (status === 404) return { ok: false, error: { kind: 'not-found', message: 'official PoE API resource not found', status } };
  if (/cloudflare|attention required|captcha|challenge/.test(lower)) return { ok: false, error: { kind: 'cloudflare', message: 'Cloudflare challenge; not bypassing', status } };
  return { ok: false, error: { kind: 'unknown', message: `official PoE API error status ${status}`, status } };
}

function cookieHeader(sessionSecret: string): string {
  const trimmed = sessionSecret.trim();
  return trimmed.includes('=') ? trimmed : `POESESSID=${trimmed}`;
}


/** 提取 `POESESSID` 值（易刷 `POESESSID=v` / `e.split("POESESSID=")[1].split(";")[0]` / 单值）。**不回显**。 */
export function extractPoeSessid(sessionSecret: string | undefined): string | undefined {
  if (!sessionSecret) return undefined;
  const t = sessionSecret.trim();
  if (t === '') return undefined;
  // `POESESSID=value; ...`
  const m = /(?:^|;|\s)POESESSID=([^;\s]+)/i.exec(t);
  if (m && m[1]) return m[1];
  // 仅 `POESESSID=value`
  if (/^POESESSID=/i.test(t)) return t.slice(t.indexOf('=') + 1).split(';')[0].trim() || undefined;
  // 国服 `POE_CN_SESSID=value` / `POE_CN_COOKIE=value`
  const cn = /(?:^|;|\s)(?:POE_CN_SESSID|POE_CN_COOKIE|POE_SESSID)=([^;\s]+)/i.exec(t);
  if (cn && cn[1]) return cn[1];
  // 含 `=` 的整串但无 POESESSID → 不猜；返回 undefined 让 Cookie header 兜底
  if (t.includes('=')) return undefined;
  // 裸 value
  return t;
}
