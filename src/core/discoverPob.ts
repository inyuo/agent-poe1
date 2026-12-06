import type { DiscoveredPob, Platform } from './types.ts';

/** Windows `pob.exe` 优先，其次 `pob`；POSIX 只 `pob`。 */
export function defaultExeNames(platform: Platform): string[] {
  return platform === 'win32' ? ['pob.exe', 'pob'] : ['pob'];
}

/** 平台分隔符的 join，避免重复分隔符。 */
export function joinPath(platform: Platform, dir: string, name: string): string {
  const sep = platform === 'win32' ? '\\' : '/';
  if (dir.endsWith(sep) || dir.endsWith('/') || dir.endsWith('\\')) return dir + name;
  return dir + sep + name;
}

export interface DiscoverPobOptions {
  platform: Platform;
  /** 随包自带候选：完整 exe 路径，或其父目录（会再用 exeNames 拼）。 */
  bundledPaths: string[];
  /** `PATH` 拆出的目录。 */
  pathDirs: string[];
  /** 已知安装位置的完整候选 exe 路径，或其父目录。 */
  knownLocations: string[];
  /** 可执行文件名候选（按序）。 */
  exeNames: string[];
  /** 文件存在性注入（纯函数，便于测试）。 */
  exists: (p: string) => boolean;
  /** 是否真实文件（非目录）注入；缺省退回 `exists` 以保持旧调用兼容。 */
  isFile?: (p: string) => boolean;
}

/**
 * 发现 `pob` 可执行文件。顺序：**bundled → PATH → known-location**。纯函数，不读真实 fs，不 mutate 输入。
 */
export function discoverPob(opts: DiscoverPobOptions): DiscoveredPob | null {
  const { platform, exeNames, exists } = opts;
  const fileExists = opts.isFile ?? exists;
  const names = exeNames.length > 0 ? exeNames : defaultExeNames(platform);

  // 1) bundled
  for (const base of opts.bundledPaths) {
    const hit = checkBase(platform, base, names, fileExists);
    if (hit) return { exePath: hit, source: 'bundled' };
  }

  // 2) PATH
  for (const dir of opts.pathDirs) {
    for (const name of names) {
      const cand = joinPath(platform, dir, name);
      if (fileExists(cand)) return { exePath: cand, source: 'path' };
    }
  }

  // 3) known-location
  for (const base of opts.knownLocations) {
    const hit = checkBase(platform, base, names, fileExists);
    if (hit) return { exePath: hit, source: 'known-location' };
  }

  return null;
}

function checkBase(platform: Platform, base: string, names: string[], fileExists: (p: string) => boolean): string | null {
  // base 本身就是可执行文件
  if (fileExists(base)) return base;
  // base 是目录：拼 exeNames；目录本身不返回
  for (const name of names) {
    const cand = joinPath(platform, base, name);
    if (fileExists(cand)) return cand;
  }
  return null;
}
