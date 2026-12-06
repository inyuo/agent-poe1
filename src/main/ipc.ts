import * as electron from 'electron';
import type { IpcMain } from 'electron';

import type { PobCapabilityCatalog } from '../core/PobCapabilityCatalog.ts';
import type { PobCliResolution } from '../core/PobCliResolver.ts';
import { PobIntegration } from '../core/PobIntegration.ts';
import type { PobConnection } from '../core/PobConnection.ts';
import type { PobExecuteRequest } from '../core/PobExecutePolicy.ts';
import type { PobSidecar } from '../core/PobSidecar.ts';
import type { PobResult } from '../core/types.ts';

const MAX_LOCALE_LEN = 16;
const ALLOWED_LOCALES = new Set(['zh-CN', 'zh-TW', 'en']);
type IpcHandleTarget = Pick<IpcMain, 'handle'>;

const electronIpcMain = (electron as unknown as { ipcMain?: IpcHandleTarget }).ipcMain;

/** 受控 IPC：白名单 + 输入校验；renderer 不可见 secret/spawn。 */
export function registerPobIpc(getSidecar: () => PobSidecar | null, ipc: IpcHandleTarget = electronIpcMain ?? missingIpcMain()): void {
  const integrationFor = (): PobIntegration => new PobIntegration({ sidecar: getSidecar() });

  ipc.handle('pob:status', async (): Promise<PobResult> => integrationFor().status());
  ipc.handle('pob:version', async (): Promise<PobResult<string>> => integrationFor().version());
  ipc.handle('pob:bootstrap', async (_e, opts?: unknown): Promise<PobResult> => integrationFor().bootstrap(sanitizeBootstrap(opts)));
  ipc.handle('pob:lang', async (_e, locale?: unknown): Promise<PobResult> => {
    const sc = getSidecar();
    if (!sc) return notReady();
    if (typeof locale !== 'string' || locale.length > MAX_LOCALE_LEN || !ALLOWED_LOCALES.has(locale)) {
      return { ok: false, exitCode: null, error: { kind: 'unknown', message: 'invalid locale' } };
    }
    return sc.lang(locale);
  });
  ipc.handle('pob:resolveCli', async (): Promise<PobCliResolution> => integrationFor().resolveCli());
  ipc.handle('pob:connection', async (): Promise<PobConnection> => integrationFor().connection());
  ipc.handle('pob:capabilities', async (): Promise<PobResult<PobCapabilityCatalog>> => integrationFor().capabilities());
  ipc.handle('pob:execute', async (_e, req?: unknown): Promise<PobResult> => integrationFor().execute(sanitizePobExecuteRequest(req)));
  // `pob load` read-only 构筑导入（pob4agents PoE1；PobExecutePolicy no apply/secret；不重写 codec；不传 secret 给 pob）
  ipc.handle('pob:load', async (_e, req?: unknown): Promise<PobResult> => {
    const { sanitizePobLoad, pobLoadArgs } = await import('../core/pobLoad.ts');
    const r = sanitizePobLoad(req);
    const args = pobLoadArgs(r);
    return integrationFor().execute({ command: [args[0]], args: args.slice(1), json: true, parseJson: true });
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

function sanitizePobExecuteRequest(req: unknown): PobExecuteRequest {
  if (!req || typeof req !== 'object') return { command: [] };
  const o = req as Record<string, unknown>;
  const command = Array.isArray(o.command) ? o.command : [];
  const args = Array.isArray(o.args) ? o.args : [];
  return {
    command,
    args,
    ...(typeof o.json === 'boolean' ? { json: o.json } : {}),
    ...(typeof o.parseJson === 'boolean' ? { parseJson: o.parseJson } : {}),
    ...(typeof o.timeoutMs === 'number' && Number.isFinite(o.timeoutMs) ? { timeoutMs: o.timeoutMs } : {}),
    ...(typeof o.cwd === 'string' && o.cwd.length <= 4096 ? { cwd: o.cwd } : {}),
  };
}

function missingIpcMain(): IpcHandleTarget {
  throw new Error('electron ipcMain is not available');
}
