// per-user `pob` 安装目录 / `pob.exe` 路径（非敏感；本地 `<userData>/pob-path.json`；不写安装目录/仓库；**不传 `pob` 子进程 env**）。
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { normalizePobDir } from '../core/pobPath.ts';

export class PobPathStore {
  private readonly file: string;
  constructor(file: string) { this.file = file; }

  get(): string { try { const j = JSON.parse(readFileSync(this.file, 'utf8')) as { pobPath?: string }; return normalizePobDir(j.pobPath); } catch { return ''; } }
  set(pobPath: unknown): string {
    const v = normalizePobDir(pobPath);
    try { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file, JSON.stringify({ pobPath: v })); } catch { /* ignore */ }
    return v;
  }
  clear(): void { try { rmSync(this.file, { force: true }); } catch { /* ignore */ } }
  existsSync(p: string): boolean { try { return existsSync(p); } catch { return false; } }
}
