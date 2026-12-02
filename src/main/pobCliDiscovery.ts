import { defaultExeNames, joinPath } from '../core/discoverPob.ts';
import type { Platform } from '../core/types.ts';
import { resolvePobCli as resolvePobCliImpl, type PobCliResolution } from '../core/PobCliResolver.ts';

export interface AppPobCliDiscoveryOptions {
  env: Record<string, string | undefined>;
  platform: Platform;
  appPath: string;
  resourcesPath: string;
  home?: string;
  exists: (path: string) => boolean;
  isFile: (path: string) => boolean;
  isExecutable?: (path: string) => boolean;
}

export function resolvePobCliFromApp(opts: AppPobCliDiscoveryOptions): PobCliResolution {
  const exeNames = defaultExeNames(opts.platform);
  const bundledPaths = [
    joinPath(opts.platform, opts.resourcesPath, 'pob'),
    joinPath(opts.platform, opts.appPath, 'resources'),
    joinPath(opts.platform, joinPath(opts.platform, opts.appPath, 'resources'), 'pob'),
  ];
  const pathDirs = (opts.env.PATH ?? opts.env.Path ?? '').split(opts.platform === 'win32' ? ';' : ':').filter(Boolean);
  const home = opts.home ?? opts.env.HOME ?? opts.env.USERPROFILE ?? '';
  const knownLocations = opts.platform === 'win32'
    ? [
        joinPath(opts.platform, opts.env.LOCALAPPDATA ?? '', 'pob'),
        joinPath(opts.platform, joinPath(opts.platform, opts.env.LOCALAPPDATA ?? '', 'pob'), 'pob.exe'),
        'C:\\pob\\pob.exe',
        joinPath(opts.platform, joinPath(opts.platform, joinPath(opts.platform, opts.env.USERPROFILE ?? home, '.local'), 'bin'), 'pob.exe'),
      ]
    : [
        joinPath(opts.platform, joinPath(opts.platform, joinPath(opts.platform, home, '.local'), 'bin'), 'pob'),
        '/usr/local/bin/pob',
        '/opt/pob/pob',
      ];

  return resolvePobCliImpl({
    platform: opts.platform,
    explicitPath: opts.env.POB_EXE,
    bundledPaths,
    pathDirs,
    knownLocations,
    exeNames,
    exists: opts.exists,
    isFile: opts.isFile,
    isExecutable: opts.isExecutable,
  });
}