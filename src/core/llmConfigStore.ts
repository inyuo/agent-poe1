// LLM 配置本地存储（core 纯逻辑 + 注入 SecretBox/fs；不 import Electron）。
// 安全：非敏感字段存 config.json；API key **加密**落盘（apikey.enc）；
// safeStorage 不可用时 key **仅内存**、不写明文；公开视图永不含 key；读取损坏文件不抛。

import { DEFAULT_LLM_CONFIG, normalizeLlmConfig, toPublicLlmConfig, validateLlmBaseUrl, type LlmConfig, type PublicLlmConfig } from './llmConfig.ts';

/** 与 Electron safeStorage 同形的加密盒（main 注入适配器；测试注入 fake）。 */
export interface SecretBox {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Uint8Array;
  decryptString(data: Uint8Array): string;
}

/** 最小 fs 注入（core 不直接读写真实 fs；main 传 node:fs 适配；测试传内存）。 */
export interface StoreFs {
  readFile(p: string): Uint8Array | null;
  writeFile(p: string, data: Uint8Array | string): void;
  exists(p: string): boolean;
  mkdir(p: string): void;
  remove(p: string): void;
}

const CONFIG_FILE = 'config.json';
const KEY_FILE = 'apikey.enc';

function joinPath(dir: string, name: string): string {
  const trimmed = dir.replace(/[\\/]+$/, '');
  const sep = trimmed.includes('\\') || /^[a-zA-Z]:/.test(trimmed) ? '\\' : '/';
  return `${trimmed}${sep}${name}`;
}

function utf8(s: string): Uint8Array { return new TextEncoder().encode(s); }
function fromUtf8(b: Uint8Array): string { return new TextDecoder().decode(b); }

export class LlmConfigStore {
  private readonly dir: string;
  private readonly safeBox: SecretBox;
  private readonly fs: StoreFs;
  private config: LlmConfig;
  /** safeStorage 不可用时的内存 key（仅本会话；不落盘）。 */
  private memoryKey: string | undefined;

  constructor(dir: string, safeBox: SecretBox, fs: StoreFs) {
    this.dir = dir;
    this.safeBox = safeBox;
    this.fs = fs;
    this.config = this.readConfig();
  }

  /** 公开视图：**不含 key**。 */
  getPublicConfig(): PublicLlmConfig {
    return toPublicLlmConfig(this.config, {
      hasApiKey: this.hasApiKey(),
      secureStorageAvailable: this.isSecureStorageAvailable(),
    });
  }

  /** 当前配置（非敏感）。 */
  getConfig(): LlmConfig { return { ...this.config }; }

  /** **main-only**：返回明文 key 供主进程发起请求；永不经 IPC 返回 renderer / 永不进日志。 */
  getApiKey(): string | undefined {
    if (this.memoryKey !== undefined) return this.memoryKey;
    if (!this.isSecureStorageAvailable()) return undefined;
    try {
      const p = joinPath(this.dir, KEY_FILE);
      if (!this.fs.exists(p)) return undefined;
      const data = this.fs.readFile(p);
      if (!data || data.length === 0) return undefined;
      const key = this.safeBox.decryptString(data);
      const trimmed = key.trim();
      return trimmed === '' ? undefined : trimmed;
    } catch {
      return undefined; // 解密失败不抛；视为无 key
    }
  }

  hasApiKey(): boolean { return this.getApiKey() !== undefined; }

  isSecureStorageAvailable(): boolean {
    try { return this.safeBox.isEncryptionAvailable(); } catch { return false; }
  }

  /** 更新非敏感配置；**不能**通过此方法写 key（用 setApiKey）；非法字段忽略（保留原值）；不 mutate。 */
  setConfig(patch: Partial<LlmConfig>): PublicLlmConfig {
    const known = pickKnown(patch);
    const merged = { ...this.config, ...known };
    this.config = normalizeLlmConfig(merged);
    this.persistConfig();
    return this.getPublicConfig();
  }

  /** 保存 API key。空/空白 → 不存。safeStorage 可用→加密落盘；不可用→仅内存。永不写明文。 */
  setApiKey(apiKey: string): PublicLlmConfig {
    const key = apiKey.trim(); // 去首尾空白/换行（粘贴常见）；空/纯空白不存
    if (key === '') { this.clearApiKey(); return this.getPublicConfig(); }
    this.memoryKey = key;
    const p = joinPath(this.dir, KEY_FILE);
    if (this.isSecureStorageAvailable()) {
      try {
        this.fs.mkdir(this.dir);
        const enc = this.safeBox.encryptString(key);
        this.fs.writeFile(p, enc);
        // 内存保留一份便于本会话使用；磁盘只有密文
      } catch {
        // 加密/写入失败 → 退化为仅内存，不写明文
        try { if (this.fs.exists(p)) this.fs.remove(p); } catch { /* ignore */ }
      }
    } else {
      // 不安全存储：确保没有残留 key 文件
      try { if (this.fs.exists(p)) this.fs.remove(p); } catch { /* ignore */ }
    }
    return this.getPublicConfig();
  }

  /** 清除 key（内存 + 磁盘密文）。 */
  clearApiKey(): PublicLlmConfig {
    this.memoryKey = undefined;
    try { const p = joinPath(this.dir, KEY_FILE); if (this.fs.exists(p)) this.fs.remove(p); } catch { /* ignore */ }
    return this.getPublicConfig();
  }

  private readConfig(): LlmConfig {
    try {
      const p = joinPath(this.dir, CONFIG_FILE);
      if (!this.fs.exists(p)) return { ...DEFAULT_LLM_CONFIG };
      const raw = this.fs.readFile(p);
      if (!raw) return { ...DEFAULT_LLM_CONFIG };
      return normalizeLlmConfig(JSON.parse(fromUtf8(raw)));
    } catch {
      return { ...DEFAULT_LLM_CONFIG };
    }
  }

  private persistConfig(): void {
    try {
      this.fs.mkdir(this.dir);
      this.fs.writeFile(joinPath(this.dir, CONFIG_FILE), JSON.stringify(this.config, null, 2));
    } catch { /* best-effort；不抛 */ }
  }
}

function pickKnown(patch: Partial<LlmConfig>): Partial<LlmConfig> {
  const out: Partial<LlmConfig> = {};
  if (typeof patch.enabled === 'boolean') out.enabled = patch.enabled;
  if (typeof patch.baseUrl === 'string' && validateLlmBaseUrl(patch.baseUrl)) out.baseUrl = patch.baseUrl.trim().replace(/\/+$/, '');
  if (typeof patch.model === 'string') out.model = patch.model;
  if (patch.apiStyle === 'openai-compatible') out.apiStyle = patch.apiStyle;
  return out;
}
