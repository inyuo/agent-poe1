// `shell.openExternal` 只读打开 http/https（`sanitizeOpenUrl`）；**不抓取、不绕 Cloudflare**。
import { shell } from 'electron';

import { sanitizeOpenUrl } from '../core/poeLinks.ts';

export async function openExternalReadOnly(url: unknown): Promise<{ ok: boolean; url?: string; message: string }> {
  const safe = sanitizeOpenUrl(url);
  if (!safe) return { ok: false, message: '仅允许 http/https 且不含账号密码的 URL' };
  try { await shell.openExternal(safe); return { ok: true, url: safe, message: 'opened' }; }
  catch (e) { return { ok: false, message: e instanceof Error ? e.message : String(e) }; }
}
