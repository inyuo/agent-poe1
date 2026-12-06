import { safeStorage } from 'electron';

/** Electron `safeStorage`：本机加密存储 PoE session / model API key；不暴露 renderer；不进 `pob`。 */
export const appSafeStorage = {
  isEncryptionAvailable(): boolean {
    try { return safeStorage.isEncryptionAvailable(); } catch { return false; }
  },
  encryptString(plain: string): Buffer {
    return safeStorage.encryptString(plain);
  },
  decryptString(encrypted: Buffer): string {
    return safeStorage.decryptString(encrypted);
  },
};
