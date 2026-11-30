import { ipcMain } from 'electron';
import type { PobSidecar } from '../core/PobSidecar.ts';
import type { PobResult } from '../core/types.ts';

const MAX_LOCALE_LEN = 16;
const ALLOWED_LOCALES = new Set(['zh-CN', 'zh-TW', 'en']);

/** 受控 IPC：白名单 + 输入校验；renderer 不可见 secret/spawn。 */
export function registerPobIpc(getSidecar: () => PobSidecar | null): void {
  ipcMain.handle('pob:status', async (): Promise<PobResult> => {
    const sc = getSidecar();
    if (!sc) return notReady();
    return sc.status();
  });

  ipcMain.handle('pob:version', async (): Promise<PobResult<string>> => {
    const sc = getSidecar();
    if (!sc) return notReady<string>();
    return sc.version();
  });

  ipcMain.handle('pob:bootstrap', async (_e, opts?: unknown): Promise<PobResult> => {
    const sc = getSidecar();
    if (!sc) return notReady();
    // 仅允许 {fromDir?:string, noZh?:boolean, proxy?:string}；不透传任意 env/args/secret
    const o = sanitizeBootstrap(opts);
    return sc.bootstrap(o);
  });

  ipcMain.handle('pob:lang', async (_e, locale?: unknown): Promise<PobResult> => {
    const sc = getSidecar();
    if (!sc) return notReady();
    if (typeof locale !== 'string' || locale.length > MAX_LOCALE_LEN || !ALLOWED_LOCALES.has(locale)) {
      return { ok: false, exitCode: null, error: { kind: 'unknown', message: 'invalid locale' } };
    }
    return sc.lang(locale);
  });
}

function notReady<T = unknown>(): PobResult<T> {
  return { ok: false, exitCode: null, error: { kind: 'not-found', message: 'pob sidecar not ready' } };
}

function sanitizeBootstrap(opts: unknown): { fromDir?: string; noZh?: boolean; proxy?: string } {
  if (!opts || typeof opts !== 'object') return {};
  const o = opts as Record<string, unknown>;
  const out: { fromDir?: string; noZh?: boolean; proxy?: string } = {};
  if (typeof o.fromDir === 'string' && o.fromDir.length <= 4096) out.fromDir = o.fromDir;
  if (typeof o.noZh === 'boolean') out.noZh = o.noZh;
  if (typeof o.proxy === 'string' && o.proxy.length <= 2048) out.proxy = o.proxy;
  return out;
}
