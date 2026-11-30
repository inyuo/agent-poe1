import { SECRET_ENV_KEYS } from './pobEnv.ts';

export { SECRET_ENV_KEYS } from './pobEnv.ts';

const MASK = '***';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SECRET_KEY_RE = SECRET_ENV_KEYS.map(escapeRegExp).join('|');

/**
 * 脱敏。纯函数；不 mutate；空 secret 忽略；最长优先；字面量匹配（不依赖 regex 特殊字符）。
 * - 显式 secret 值 → `***`；
 * - secret 环境键的 `KEY=value` / `KEY:value` / `KEY="v"` → `KEY=***`；
 * - JSON `"KEY":"value"` → `"KEY":"***"`。
 */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  if (!text) return text;
  let out = text;

  // 1) 显式 secret 值：最长优先 + 字面量替换
  const vals = secrets
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .sort((a, b) => b.length - a.length);
  for (const v of vals) out = out.split(v).join(MASK);

  // 2) key=value / key:value（含引号）
  const kv = new RegExp(`(${SECRET_KEY_RE})\\s*[:=]\\s*(?:"[^"]*"|'[^']*'|[^;,&\\s"']+)`, 'gi');
  out = out.replace(kv, (_m, key: string) => `${key}=${MASK}`);

  // 3) JSON "KEY":"value"
  const json = new RegExp(`("(?:${SECRET_KEY_RE})")\\s*:\\s*"(?:[^"\\\\]|\\\\.)*"`, 'gi');
  out = out.replace(json, (_m, key: string) => `${key}:"${MASK}"`);

  return out;
}

/** 复制 env，secret 键值替换为 `***`。不 mutate。 */
export function redactEnv(env: Record<string, string | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    if (v == null) { out[k] = v; continue; }
    out[k] = SECRET_ENV_KEYS.includes(k) ? MASK : v;
  }
  return out;
}

/** 递归脱敏 JSON 值：secret 环境键→***；字符串叶子 `redactSecrets`；不 mutate。 */
export function redactJsonValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === 'string') return redactSecrets(value, secrets);
  if (Array.isArray(value)) return value.map((v) => redactJsonValue(v, secrets));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_ENV_KEYS.includes(k)) { out[k] = MASK; continue; }
      out[k] = redactJsonValue(v, secrets);
    }
    return out;
  }
  return value;
}
