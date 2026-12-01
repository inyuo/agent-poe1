import test from 'node:test';
import assert from 'node:assert/strict';

import { LlmConfigStore, type SecretBox, type StoreFs } from '../../src/core/llmConfigStore.ts';

// ---- in-memory fakes (mirror real shapes; don't test the fakes themselves) ----

function memFs(): StoreFs & { files: Map<string, Uint8Array | string> } {
  const files = new Map<string, Uint8Array | string>();
  return {
    files,
    readFile(p: string): Uint8Array | null {
      const v = files.get(p);
      if (v == null) return null;
      return typeof v === 'string' ? new TextEncoder().encode(v) : v;
    },
    writeFile(p: string, data: Uint8Array | string): void { files.set(p, data); },
    exists(p: string): boolean { return files.has(p); },
    mkdir(_p: string): void { /* no-op */ },
    remove(p: string): void { files.delete(p); },
  };
}

function fakeSecretBox(available = true): SecretBox {
  return {
    isEncryptionAvailable(): boolean { return available; },
    // 模拟真实加密：输出不含明文子串
    encryptString(plain: string): Uint8Array { return new TextEncoder().encode(`ENC(${Buffer.from(plain, 'utf8').toString('base64')})`); },
    decryptString(data: Uint8Array): string {
      const s = new TextDecoder().decode(data);
      if (!s.startsWith('ENC(') || !s.endsWith(')')) throw new Error('bad');
      return Buffer.from(s.slice(4, -1), 'base64').toString('utf8');
    },
  };
}

const DIR = 'C:\\fake\\appdata\\agent-poe1\\llm';

test('defaults: disabled, no key, public view has no secret', () => {
  const s = new LlmConfigStore(DIR, fakeSecretBox(), memFs());
  const pub = s.getPublicConfig();
  assert.equal(pub.enabled, false);
  assert.equal(pub.hasApiKey, false);
  assert.equal(pub.secureStorageAvailable, true);
  assert.equal(s.getApiKey(), undefined);
  assert.ok(!JSON.stringify(pub).includes('ENC('));
});

test('setConfig persists non-secret fields; round-trips through fs', () => {
  const fs = memFs();
  const s1 = new LlmConfigStore(DIR, fakeSecretBox(), fs);
  s1.setConfig({ enabled: true, baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' });
  const s2 = new LlmConfigStore(DIR, fakeSecretBox(), fs);
  const pub = s2.getPublicConfig();
  assert.equal(pub.enabled, true);
  assert.equal(pub.baseUrl, 'https://api.deepseek.com/v1');
  assert.equal(pub.model, 'deepseek-chat');
  // config.json 不含 key
  const cfgFile = [...fs.files.entries()].find(([k]) => k.endsWith('config.json'));
  assert.ok(cfgFile);
  assert.ok(!String(cfgFile[1] instanceof Uint8Array ? new TextDecoder().decode(cfgFile[1]) : cfgFile[1]).includes('apiKey'));
});

test('setApiKey: stores ENCRYPTED; never plaintext on disk; getApiKey main-only; public only hasApiKey', () => {
  const fs = memFs();
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), fs);
  s.setApiKey('sk-super-secret-123');
  assert.equal(s.getApiKey(), 'sk-super-secret-123');
  assert.equal(s.getPublicConfig().hasApiKey, true);
  // 没有任何文件包含明文 key
  for (const [, v] of fs.files) {
    const text = typeof v === 'string' ? v : new TextDecoder().decode(v);
    assert.ok(!text.includes('sk-super-secret-123'));
  }
  // key 文件存在且是加密字节
  const keyFile = [...fs.files.entries()].find(([k]) => k.endsWith('apikey.enc'));
  assert.ok(keyFile);
  // round-trip
  const s2 = new LlmConfigStore(DIR, fakeSecretBox(true), fs);
  assert.equal(s2.getApiKey(), 'sk-super-secret-123');
  // 公开视图不含 key
  assert.ok(!JSON.stringify(s2.getPublicConfig()).includes('sk-super-secret-123'));
});

test('safeStorage unavailable: key kept in-memory only, NOT written to disk; flag honest', () => {
  const fs = memFs();
  const s = new LlmConfigStore(DIR, fakeSecretBox(false), fs);
  s.setApiKey('sk-mem-only');
  assert.equal(s.getPublicConfig().secureStorageAvailable, false);
  assert.equal(s.getApiKey(), 'sk-mem-only'); // 本会话可用
  assert.equal(s.getPublicConfig().hasApiKey, true);
  for (const [k, v] of fs.files) {
    const text = typeof v === 'string' ? v : new TextDecoder().decode(v);
    assert.ok(!text.includes('sk-mem-only'), `key leaked to ${k}`);
    assert.ok(!k.endsWith('apikey.enc'), `key file written: ${k}`);
  }
  // 新实例读不到（未持久化）
  const s2 = new LlmConfigStore(DIR, fakeSecretBox(false), fs);
  assert.equal(s2.getApiKey(), undefined);
});

test('clearApiKey: removes key + file', () => {
  const fs = memFs();
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), fs);
  s.setApiKey('sk-x');
  assert.equal(s.getPublicConfig().hasApiKey, true);
  s.clearApiKey();
  assert.equal(s.getApiKey(), undefined);
  assert.equal(s.getPublicConfig().hasApiKey, false);
  assert.ok(![...fs.files.keys()].some((k) => k.endsWith('apikey.enc')));
});

test('empty/blank key not stored', () => {
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), memFs());
  s.setApiKey('   ');
  assert.equal(s.getPublicConfig().hasApiKey, false);
  assert.equal(s.getApiKey(), undefined);
});

test('corrupt files do not throw; fall back to defaults / no key', () => {
  const fs = memFs();
  fs.writeFile(`${DIR}\\config.json`, '{not json');
  fs.writeFile(`${DIR}\\apikey.enc`, new Uint8Array([1, 2, 3]));
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), fs);
  const pub = s.getPublicConfig();
  assert.equal(pub.enabled, false);
  assert.equal(s.getApiKey(), undefined); // decrypt 抛错被吞
});

test('setApiKey trims surrounding whitespace; blank -> not stored; getApiKey returns trimmed', () => {
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), memFs());
  s.setApiKey('  sk-trim \n');
  assert.equal(s.getApiKey(), 'sk-trim');
  s.setApiKey('   ');
  assert.equal(s.getApiKey(), undefined);
});

test('setConfig rejects invalid baseUrl; keeps previous; cannot smuggle apiKey via setConfig', () => {
  const s = new LlmConfigStore(DIR, fakeSecretBox(true), memFs());
  s.setConfig({ baseUrl: 'https://api.openai.com/v1' });
  s.setConfig({ baseUrl: 'javascript:alert(1)' });
  assert.equal(s.getPublicConfig().baseUrl, 'https://api.openai.com/v1');
  s.setConfig({ apiKey: 'smuggled', enabled: true } as never);
  assert.equal(s.getApiKey(), undefined); // setConfig 不写 key
});
