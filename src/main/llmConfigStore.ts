// Electron 适配：把 core LlmConfigStore 接到真实 fs + Electron safeStorage。
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { LlmConfigStore, type SecretBox, type StoreFs } from '../core/llmConfigStore.ts';
import { appSafeStorage } from './safeStorage.ts';

/** Electron safeStorage → SecretBox（main-only；key 加密落盘；不进 renderer/日志）。 */
const electronSecretBox: SecretBox = {
  isEncryptionAvailable(): boolean { return appSafeStorage.isEncryptionAvailable(); },
  encryptString(plain: string): Uint8Array { return appSafeStorage.encryptString(plain); },
  decryptString(data: Uint8Array): string { return appSafeStorage.decryptString(Buffer.from(data)); },
};

/** node:fs → StoreFs（best-effort；不抛）。 */
const nodeFs: StoreFs = {
  readFile(p: string): Uint8Array | null { try { return readFileSync(p); } catch { return null; } },
  writeFile(p: string, data: Uint8Array | string): void { writeFileSync(p, data); },
  exists(p: string): boolean { try { return existsSync(p); } catch { return false; } },
  mkdir(p: string): void { mkdirSync(p, { recursive: true }); },
  remove(p: string): void { try { rmSync(p, { force: true }); } catch { /* ignore */ } },
};

/** per-user `<userData>/llm`；不写安装目录/仓库。 */
export function createLlmConfigStore(userDataDir: string): LlmConfigStore {
  const dir = `${userDataDir.replace(/[\\/]+$/, '')}${userDataDir.includes('\\') ? '\\' : '/'}llm`;
  return new LlmConfigStore(dir, electronSecretBox, nodeFs);
}
