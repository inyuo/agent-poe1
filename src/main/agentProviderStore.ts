import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { sanitizeAgentProviderConfig, type AgentProviderPublic } from '../core/AgentProvider.ts';
import type { PoeSecretCrypto } from './poeAuthStore.ts';

export interface AgentProviderSaveInput {
  providerKind?: string;
  baseUrl?: string;
  model?: string;
  stream?: boolean;
  apiKey?: string;
}

export interface AgentProviderStoreOptions {
  configPath: string;
  secretPath: string;
  crypto: PoeSecretCrypto;
}

export class AgentProviderStore {
  private readonly configPath: string;
  private readonly secretPath: string;
  private readonly crypto: PoeSecretCrypto;

  constructor(opts: AgentProviderStoreOptions) {
    this.configPath = opts.configPath;
    this.secretPath = opts.secretPath;
    this.crypto = opts.crypto;
  }

  save(input: AgentProviderSaveInput): AgentProviderPublic {
    const config = sanitizeAgentProviderConfig(input);
    const apiKey = input.apiKey?.trim();

    if (apiKey && !this.crypto.isEncryptionAvailable()) throw new Error('safeStorage encryption is unavailable');

    mkdirSync(dirname(this.configPath), { recursive: true });
    writeFileSync(this.configPath, JSON.stringify(config));

    if (apiKey) {
      mkdirSync(dirname(this.secretPath), { recursive: true });
      writeFileSync(this.secretPath, this.crypto.encryptString(apiKey));
    }

    return this.status();
  }

  clear(): void {
    removeIfExists(this.configPath);
    removeIfExists(this.secretPath);
  }

  status(): AgentProviderPublic {
    const config = sanitizeAgentProviderConfig(readJson(this.configPath));
    return {
      ...config,
      hasApiKey: existsSync(this.secretPath),
      encryptionAvailable: this.safeEncryptionAvailable(),
    };
  }

  getApiKey(): string | undefined {
    if (!existsSync(this.secretPath)) return undefined;
    try { return this.crypto.decryptString(readFileSync(this.secretPath)); } catch { return undefined; }
  }

  private safeEncryptionAvailable(): boolean {
    try { return this.crypto.isEncryptionAvailable(); } catch { return false; }
  }
}

function readJson(path: string): unknown {
  if (!existsSync(path)) return {};
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return {}; }
}

function removeIfExists(path: string): void {
  try { rmSync(path, { force: true }); } catch { /* ignore */ }
}
