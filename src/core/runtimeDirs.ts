import type { Platform } from './types.ts';
import { joinPath } from './discoverPob.ts';

export type EnvRecord = Record<string, string | undefined>;

function trimSep(p: string): string {
  return p.replace(/[\\/]+$/, '');
}

/** per-user app-data 目录 + appName。Windows `%APPDATA%`，fallback `~\AppData\Roaming`；POSIX `~/.config`。**不写 Program Files/仓库**。 */
export function appDataDir(env: EnvRecord, platform: Platform, home: string, appName = 'agent-poe1'): string {
  let base: string;
  if (platform === 'win32') {
    base = env.APPDATA?.trim() || joinPath(platform, trimSep(home), 'AppData\\Roaming');
  } else {
    base = joinPath(platform, trimSep(home), '.config');
  }
  return joinPath(platform, trimSep(base), appName);
}

/** per-user local-app-data 目录 + appName。Windows `%LOCALAPPDATA%`，fallback `~\AppData\Local`。 */
export function localAppDataDir(env: EnvRecord, platform: Platform, home: string, appName = 'agent-poe1'): string {
  let base: string;
  if (platform === 'win32') {
    base = env.LOCALAPPDATA?.trim() || joinPath(platform, trimSep(home), 'AppData\\Local');
  } else {
    base = joinPath(platform, trimSep(home), '.local');
  }
  return joinPath(platform, trimSep(base), appName);
}

/** per-user `POB_RUNTIME_DIR`：appDataDir + `pob-runtime`。 */
export function resolvePobRuntimeDir(env: EnvRecord, platform: Platform, home: string, appName = 'agent-poe1'): string {
  return joinPath(platform, appDataDir(env, platform, home, appName), 'pob-runtime');
}

/** 纯函数：per-user `POB_RUNTIME_DIR`，**不写 Program Files/仓库/安装目录**。 */
export function pobRuntimeDirFor(appData: string, appName = 'agent-poe1', platform: Platform = 'win32'): string {
  const trimmed = appData.replace(/[\\/]+$/, '');
  const candidate = joinPath(platform, joinPath(platform, trimmed, appName), 'pob-runtime');
  // 安全：appData 应 per-user；若疑似 Program Files，回退到用户目录提示由 main 决定，这里不硬拼 Program Files。
  return candidate;
}
