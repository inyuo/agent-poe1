import type { Platform } from './types.ts';
import { joinPath } from './discoverPob.ts';

/** 透传给 `pob` 的 `POB_*` 环境变量白名单。 */
export const POB_ENV_ALLOWLIST: readonly string[] = [
  'POB_LANG',
  'POB_PROXY',
  'POB_GITHUB_MIRROR',
  'POB_OFFLINE',
  'POB_RUNTIME_DIR',
];

/** 最小系统环境透传（Windows + POSIX）。**不含任何 secret**。 */
export const SYSTEM_ENV_PASSTHROUGH: readonly string[] = [
  // Windows
  'PATH', 'SYSTEMROOT', 'SYSTEMDRIVE', 'COMSPEC', 'PATHEXT', 'WINDIR',
  'TEMP', 'TMP', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA',
  'HOMEDRIVE', 'HOMEPATH', 'USERNAME', 'USERDOMAIN', 'OS',
  'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE',
  // POSIX
  'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ',
];

/** 账号凭证环境变量。**绝不从 base 透传、不可被 overrides 设置**；只经 `secrets` 显式注入给 `pob` 子进程（仍不进日志/renderer/仓库/命令行）。 */
export const SECRET_ENV_KEYS: readonly string[] = [
  'POESESSID',
  'POE_COOKIE',
  'POE_CN_SESSID',
  'POE_CN_COOKIE',
  'POB2_POE_COOKIE',
  'LLM_API_KEY', // 大模型 API key：不传 pob 子进程、不回显、脱敏（LLM 配置仅 main 持有并加密落盘）
];

const POB_SET = new Set(POB_ENV_ALLOWLIST);
const SYS_SET = new Set(SYSTEM_ENV_PASSTHROUGH);
const SECRET_SET = new Set(SECRET_ENV_KEYS);

export type EnvRecord = Record<string, string | undefined>;

/**
 * 构造传给 `pob` 子进程的环境。纯函数；不 mutate；**不回显**。
 * - 保留最小系统透传 + `POB_*` 白名单；
 * - 剔除一切未知变量；
 * - secret（POESESSID 等）**不从 base 透传、不可被 overrides 设置**，仅经 `secrets` 显式注入；空串不注入。
 */
export function buildPobEnv(
  base: EnvRecord,
  overrides: EnvRecord = {},
  secrets: Record<string, string> = {},
): Record<string, string> {
  const out: Record<string, string> = {};

  // 最小系统透传
  for (const key of SYSTEM_ENV_PASSTHROUGH) {
    const v = base[key];
    if (v != null) out[key] = v;
  }
  // POB_* 白名单
  for (const key of POB_ENV_ALLOWLIST) {
    const v = base[key];
    if (v != null) out[key] = v;
  }

  // overrides：仅允许白名单/系统键，且不能设置 secret
  for (const [k, v] of Object.entries(overrides)) {
    if (v == null) continue;
    if (SECRET_SET.has(k)) continue;
    if (POB_SET.has(k) || SYS_SET.has(k)) out[k] = v;
  }

  // secrets：**仅允许 SECRET_ENV_KEYS 键**，显式注入；不从 base 来；不可覆盖系统键/POB_*；不能注入任意键；空串/空白忽略
  for (const [k, v] of Object.entries(secrets)) {
    if (v == null) continue;
    if (!SECRET_SET.has(k)) continue;        // 只注入 secret 键
    if (SYS_SET.has(k) || POB_SET.has(k)) continue; // 不覆盖系统/POB 键
    if (v.trim() === '') continue;
    out[k] = v;
  }

  return out;
}

/** per-user `POB_RUNTIME_DIR`：`<appData>/<appName>/pob-runtime`。纯函数。 */
export function pobRuntimeDir(baseAppData: string, appName = 'agent-poe1', platform: Platform = 'win32'): string {
  const trimmed = baseAppData.replace(/[\\/]+$/, '');
  return joinPath(platform, joinPath(platform, trimmed, appName), 'pob-runtime');
}
