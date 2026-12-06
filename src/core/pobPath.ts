// `pob` 安装目录 / `pob.exe` 用户配置（纯逻辑）。
import { defaultExeNames, joinPath } from './discoverPob.ts';
import type { Platform } from './types.ts';

export function normalizePobDir(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.trim().replace(/[\\/]+$/, '');
}

/** 用户给的目录或 exe：返回候选（目录本身 + 目录/pob.exe...）。 */
export function pobExeCandidates(platform: Platform, dirOrExe: string): string[] {
  const base = normalizePobDir(dirOrExe);
  if (base === '') return [];
  const out = [base];
  for (const name of defaultExeNames(platform)) out.push(joinPath(platform, base, name));
  return out;
}
