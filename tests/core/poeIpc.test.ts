import { test } from 'node:test';
import assert from 'node:assert/strict';

import { registerPoeIpc } from '../../src/main/poeIpc.ts';
import type { PoeAuthStore } from '../../src/main/poeAuthStore.ts';
import { PoeApiClient, type PoeFetch } from '../../src/core/PoeApiClient.ts';

type Handler = (event: any, ...args: any[]) => Promise<unknown> | unknown;

function fakeIpc(): { handle: (channel: string, handler: Handler) => void; handlers: Map<string, Handler> } {
  const handlers = new Map<string, Handler>();
  return { handlers, handle: (channel, handler) => handlers.set(channel, handler) };
}

function fakeStore(): PoeAuthStore {
  return {
    login: () => ({ configured: true, hasSecret: true, encryptionAvailable: true }),
    logout: () => undefined,
    status: () => ({ configured: true, hasSecret: true, encryptionAvailable: true, session: { realm: 'global', authKind: 'cookie' } }),
    getSessionSecret: () => 'secret-cookie',
    getSession: () => ({ realm: 'global', authKind: 'cookie', accountName: 'Name#1234' }),
  } as unknown as PoeAuthStore;
}

test('poe IPC exposes login/logout/status/list/raw, no getSecret', async () => {
  const ipc = fakeIpc();
  const fetchImpl: PoeFetch = async (url) => ({ ok: true, status: 200, json: async () => (url.includes('get-items') ? { items: [] } : url.includes('get-passive') ? { hashes: [] } : [{ name: 'Char' }]), text: async () => '' });
  registerPoeIpc({ store: fakeStore(), apiClient: new PoeApiClient(fetchImpl), ipc });

  assert.equal(ipc.handlers.has('poe:login'), true);
  assert.equal(ipc.handlers.has('poe:logout'), true);
  assert.equal(ipc.handlers.has('poe:status'), true);
  assert.equal(ipc.handlers.has('poe:listCharacters'), true);
  assert.equal(ipc.handlers.has('poe:getRawCharacter'), true);
  assert.equal(ipc.handlers.has('poe:getSecret'), false);

  const status = await ipc.handlers.get('poe:status')!({});
  assert.doesNotMatch(JSON.stringify(status), /secret-cookie/);
  const raw = await ipc.handlers.get('poe:getRawCharacter')!({}, { characterName: 'Char' });
  assert.equal((raw as { ok: boolean }).ok, true);
  assert.doesNotMatch(JSON.stringify(raw), /secret-cookie/);
});

test('poe:login returns no secret and logout works', async () => {
  const ipc = fakeIpc();
  registerPoeIpc({ store: fakeStore(), apiClient: new PoeApiClient(async () => ({ ok: true, status: 200, json: async () => [], text: async () => '' })), ipc });

  const login = await ipc.handlers.get('poe:login')!({}, { realm: 'global', authKind: 'cookie', sessionSecret: 'secret-cookie' });
  assert.doesNotMatch(JSON.stringify(login), /secret-cookie/);
  await ipc.handlers.get('poe:logout')!({});
});
