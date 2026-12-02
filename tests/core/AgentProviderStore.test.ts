import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { AgentProviderStore } from '../../src/main/agentProviderStore.ts';
import type { PoeSecretCrypto } from '../../src/main/poeAuthStore.ts';

function fakeCrypto(): PoeSecretCrypto {
  return { isEncryptionAvailable: () => true, encryptString: () => Buffer.from('encrypted'), decryptString: () => 'sk-secret' };
}

function tempPaths(): { configPath: string; secretPath: string } {
  const dir = mkdtempSync(join(tmpdir(), 'agent-provider-'));
  return { configPath: join(dir, 'agent-provider.json'), secretPath: join(dir, 'agent-provider.enc') };
}

test('AgentProviderStore saves config separately, encrypted apiKey, no public key', () => {
  const paths = tempPaths();
  const store = new AgentProviderStore({ ...paths, crypto: fakeCrypto() });

  const status = store.save({ providerKind: 'openai-compatible', baseUrl: 'https://api.example.com', model: 'gpt-x', apiKey: 'sk-secret' });

  assert.equal(status.hasApiKey, true);
  assert.doesNotMatch(JSON.stringify(status), /sk-secret|apiKey/);
  assert.equal(readFileSync(paths.configPath, 'utf8').includes('sk-secret'), false);
  assert.equal(readFileSync(paths.secretPath).toString().includes('sk-secret'), false);
  assert.equal(store.getApiKey(), 'sk-secret');
});

test('AgentProviderStore refuses api key when safeStorage unavailable', () => {
  const store = new AgentProviderStore({ ...tempPaths(), crypto: { ...fakeCrypto(), isEncryptionAvailable: () => false } });
  assert.throws(() => store.save({ providerKind: 'custom', model: 'm', apiKey: 'x' }));
});

test('AgentProviderStore clear removes config + secret', () => {
  const paths = tempPaths();
  const store = new AgentProviderStore({ ...paths, crypto: fakeCrypto() });
  store.save({ providerKind: 'custom', model: 'm', apiKey: 'x' });
  store.clear();
  assert.equal(existsSync(paths.configPath), false);
  assert.equal(existsSync(paths.secretPath), false);
  assert.equal(store.status().hasApiKey, false);
});
