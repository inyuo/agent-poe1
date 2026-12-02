import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { PoeAuthStore, type PoeSecretCrypto } from '../../src/main/poeAuthStore.ts';

function fakeCrypto(): PoeSecretCrypto {
  return {
    isEncryptionAvailable: () => true,
    encryptString: () => Buffer.from('encrypted'),
    decryptString: () => 'super-secret-cookie',
  };
}

function tempPaths(): { sessionPath: string; secretPath: string } {
  const dir = mkdtempSync(join(tmpdir(), 'poe-auth-'));
  return { sessionPath: join(dir, 'session.json'), secretPath: join(dir, 'session.enc') };
}

test('PoeAuthStore stores session public separately and secret encrypted, status no secret', () => {
  const { sessionPath, secretPath } = tempPaths();
  const store = new PoeAuthStore({ ...tempPaths(), sessionPath, secretPath, crypto: fakeCrypto() });

  store.login({
    realm: 'global',
    authKind: 'cookie',
    accountName: 'Name#1234',
    sessionSecret: 'super-secret-cookie',
  });

  const status = store.status();
  assert.equal(status.configured, true);
  assert.equal(status.hasSecret, true);
  assert.equal(status.encryptionAvailable, true);
  assert.doesNotMatch(JSON.stringify(status), /super-secret-cookie/);
  assert.equal(readFileSync(secretPath).toString().includes('super-secret-cookie'), false);
  assert.equal(readFileSync(secretPath).toString().startsWith('encrypted'), true);
  assert.equal(readFileSync(sessionPath, 'utf8').includes('super-secret-cookie'), false);
  assert.equal(store.getSessionSecret(), 'super-secret-cookie');
});

test('PoeAuthStore refuses when safeStorage encryption unavailable', () => {
  const paths = tempPaths();
  const store = new PoeAuthStore({ ...paths, crypto: { ...fakeCrypto(), isEncryptionAvailable: () => false } });
  assert.throws(() => store.login({ realm: 'global', authKind: 'cookie', sessionSecret: 'x' }));
});

test('PoeAuthStore logout clears session + secret', () => {
  const paths = tempPaths();
  const store = new PoeAuthStore({ ...paths, crypto: fakeCrypto() });
  store.login({ realm: 'cn', authKind: 'cookie', sessionSecret: 'x' });
  store.logout();
  assert.equal(existsSync(paths.secretPath), false);
  assert.equal(existsSync(paths.sessionPath), false);
  assert.equal(store.status().configured, false);
});
