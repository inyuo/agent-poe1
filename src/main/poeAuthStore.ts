import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { sanitizePoeSession, type PoeAuthKind, type PoeRealm, type PoeSession } from '../core/PoeSession.ts';

export interface PoeSecretCrypto {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export interface PoeAuthStoreOptions {
  sessionPath: string;
  secretPath: string;
  crypto: PoeSecretCrypto;
}

export interface PoeLoginInput {
  realm: PoeRealm;
  authKind: PoeAuthKind;
  accountName?: string;
  characterName?: string;
  league?: string;
  sessionSecret?: string;
}

export interface PoeAuthStatus {
  configured: boolean;
  hasSecret: boolean;
  encryptionAvailable: boolean;
  session?: PoeSession;
}

export class PoeAuthStore {
  private readonly sessionPath: string;
  private readonly secretPath: string;
  private readonly crypto: PoeSecretCrypto;

  constructor(opts: PoeAuthStoreOptions) {
    this.sessionPath = opts.sessionPath;
    this.secretPath = opts.secretPath;
    this.crypto = opts.crypto;
  }

  login(input: PoeLoginInput): PoeAuthStatus {
    const session = sanitizePoeSession(input);
    const secret = input.sessionSecret?.trim();

    if (session.authKind === 'cookie') {
      if (!secret) throw new Error('sessionSecret is required for cookie login');
      if (!this.crypto.isEncryptionAvailable()) throw new Error('safeStorage encryption is unavailable');
    }

    mkdirSync(dirname(this.sessionPath), { recursive: true });
    writeFileSync(this.sessionPath, JSON.stringify(session));

    if (session.authKind === 'cookie' && secret) {
      mkdirSync(dirname(this.secretPath), { recursive: true });
      writeFileSync(this.secretPath, this.crypto.encryptString(secret));
    } else {
      removeIfExists(this.secretPath);
    }

    return this.status();
  }

  logout(): void {
    removeIfExists(this.sessionPath);
    removeIfExists(this.secretPath);
  }

  status(): PoeAuthStatus {
    const session = this.readSession();
    return {
      configured: session !== null,
      hasSecret: existsSync(this.secretPath),
      encryptionAvailable: this.safeEncryptionAvailable(),
      ...(session ? { session } : {}),
    };
  }

  /** 更新非敏感 session 字段（`accountName/characterName/league`）；不动 secret；不写登录 secret。 */
  updateSession(patch: { accountName?: string; characterName?: string; league?: string }): PoeAuthStatus {
    const cur = this.readSession();
    if (!cur) return this.status();
    const merged = sanitizePoeSession({ ...cur, ...patch });
    try { writeFileSync(this.sessionPath, JSON.stringify(merged)); } catch { /* ignore */ }
    return this.status();
  }

  getSessionSecret(): string | undefined {
    if (!existsSync(this.secretPath)) return undefined;
    try { return this.crypto.decryptString(readFileSync(this.secretPath)); } catch { return undefined; }
  }

  getSession(): PoeSession | null {
    return this.readSession();
  }

  private readSession(): PoeSession | null {
    if (!existsSync(this.sessionPath)) return null;
    try { return sanitizePoeSession(JSON.parse(readFileSync(this.sessionPath, 'utf8'))); } catch { return null; }
  }

  private safeEncryptionAvailable(): boolean {
    try { return this.crypto.isEncryptionAvailable(); } catch { return false; }
  }
}

function removeIfExists(path: string): void {
  try { rmSync(path, { force: true }); } catch { /* ignore */ }
}
