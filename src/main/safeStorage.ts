import { safeStorage } from 'electron';

/** Electron `safeStorage` 预留（子项目 2 用于本机加密存储凭证；本子项目不存凭证）。 */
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
