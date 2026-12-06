import { defaultExeNames, joinPath } from './discoverPob.ts';
import type { Platform } from './types.ts';

export type PobCliSource = 'explicit' | 'bundled' | 'path' | 'known-location';

export interface PobCliResolutionError {
  kind: 'not-configured' | 'not-found' | 'not-a-file' | 'not-executable' | 'unsupported-platform';
  message: string;
}

export interface PobCliResolution {
  ok: boolean;
  path?: string;
  source?: PobCliSource;
  checked: string[];
  error?: PobCliResolutionError;
}

export interface PobCliResolverOptions {
  platform: Platform;
  explicitPath?: string;
  bundledPaths: string[];
  pathDirs: string[];
  knownLocations: string[];
  exeNames?: string[];
  exists?: (path: string) => boolean;
  isFile: (path: string) => boolean;
  isExecutable?: (path: string) => boolean;
}

export function resolvePobCli(opts: PobCliResolverOptions): PobCliResolution {
  const checked: string[] = [];
  const names = opts.exeNames && opts.exeNames.length > 0 ? opts.exeNames : defaultExeNames(opts.platform);
  const isExecutable = opts.isExecutable ?? (() => true);
  const exists = opts.exists ?? opts.isFile;

  const explicitPath = opts.explicitPath?.trim();
  if (explicitPath) {
    checked.push(explicitPath);
    if (!exists(explicitPath)) {
      return { ok: false, checked, error: { kind: 'not-found', message: `pob CLI not found: ${explicitPath}` } };
    }
    if (!opts.isFile(explicitPath)) {
      return { ok: false, checked, error: { kind: 'not-a-file', message: `pob CLI is not a file: ${explicitPath}` } };
    }
    if (!isExecutable(explicitPath)) {
      return { ok: false, checked, error: { kind: 'not-executable', message: `pob CLI is not executable: ${explicitPath}` } };
    }
    return { ok: true, path: explicitPath, source: 'explicit', checked };
  }

  for (const base of opts.bundledPaths) {
    const hit = scanBase(opts.platform, base, names, checked, opts.isFile, isExecutable);
    if (hit) return { ok: true, path: hit, source: 'bundled', checked };
  }

  for (const dir of opts.pathDirs) {
    for (const name of names) {
      const cand = joinPath(opts.platform, dir, name);
      checked.push(cand);
      if (opts.isFile(cand) && isExecutable(cand)) return { ok: true, path: cand, source: 'path', checked };
    }
  }

  for (const base of opts.knownLocations) {
    const hit = scanBase(opts.platform, base, names, checked, opts.isFile, isExecutable);
    if (hit) return { ok: true, path: hit, source: 'known-location', checked };
  }

  return { ok: false, checked, error: { kind: 'not-configured', message: 'pob CLI is not configured' } };
}

function scanBase(
  platform: Platform,
  base: string,
  names: string[],
  checked: string[],
  isFile: (path: string) => boolean,
  isExecutable: (path: string) => boolean,
): string | null {
  checked.push(base);
  if (isFile(base) && isExecutable(base)) return base;
  for (const name of names) {
    const cand = joinPath(platform, base, name);
    checked.push(cand);
    if (isFile(cand) && isExecutable(cand)) return cand;
  }
  return null;
}
