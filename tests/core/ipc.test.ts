import { test } from 'node:test';
import assert from 'node:assert/strict';

import { registerPobIpc } from '../../src/main/ipc.ts';
import type { PobSidecar } from '../../src/core/PobSidecar.ts';
import type { PobResult } from '../../src/core/types.ts';

type Handler = (event: any, ...args: any[]) => Promise<unknown> | unknown;

function fakeIpc(): { handle: (channel: string, handler: Handler) => void; handlers: Map<string, Handler> } {
  const handlers = new Map<string, Handler>();
  return { handlers, handle: (channel, handler) => handlers.set(channel, handler) };
}

function fakeSidecar(overrides: Partial<PobSidecar> = {}): PobSidecar {
  return {
    exePath: '/custom/pob',
    platform: 'linux',
    run: async () => ({ ok: true, exitCode: 0, data: {} }) satisfies PobResult,
    status: async () => ({ ok: true, exitCode: 0, data: {} }) satisfies PobResult,
    version: async () => ({ ok: true, exitCode: 0, data: '0.11.1' }) satisfies PobResult<string>,
    bootstrap: async () => ({ ok: true, exitCode: 0 }) satisfies PobResult,
    lang: async () => ({ ok: true, exitCode: 0 }) satisfies PobResult,
    shutdownDaemon: async () => undefined,
    discover: () => null,
    ...overrides,
  } as unknown as PobSidecar;
}

test('registerPobIpc adds pob:resolveCli / connection / capabilities / execute', () => {
  const ipc = fakeIpc();
  registerPobIpc(() => null, ipc);
  assert.equal(ipc.handlers.has('pob:status'), true);
  assert.equal(ipc.handlers.has('pob:version'), true);
  assert.equal(ipc.handlers.has('pob:bootstrap'), true);
  assert.equal(ipc.handlers.has('pob:lang'), true);
  assert.equal(ipc.handlers.has('pob:resolveCli'), true);
  assert.equal(ipc.handlers.has('pob:connection'), true);
  assert.equal(ipc.handlers.has('pob:capabilities'), true);
  assert.equal(ipc.handlers.has('pob:execute'), true);
});

test('pob:execute rejects before PobSidecar.run', async () => {
  const ipc = fakeIpc();
  let called = false;
  const sc = fakeSidecar({ run: async () => { called = true; return { ok: true, exitCode: 0 }; } } as Partial<PobSidecar>);
  registerPobIpc(() => sc, ipc);

  const result = await ipc.handlers.get('pob:execute')!({}, { command: ['item', 'edit'], args: ['--apply'] });

  assert.equal((result as PobResult).ok, false);
  assert.equal(called, false);
});

test('pob:execute no sidecar returns not-found', async () => {
  const ipc = fakeIpc();
  registerPobIpc(() => null, ipc);
  const result = await ipc.handlers.get('pob:execute')!({}, { command: ['status'] });
  assert.equal((result as PobResult).ok, false);
  assert.equal((result as PobResult).error?.kind, 'not-found');
});

test('pob:capabilities returns PobCapabilityCatalog', async () => {
  const ipc = fakeIpc();
  const sc = fakeSidecar({ run: async () => ({ ok: true, exitCode: 0, data: { commands: [{ name: 'status', cli: ['status'] }] } }) } as Partial<PobSidecar>);
  registerPobIpc(() => sc, ipc);

  const result = (await ipc.handlers.get('pob:capabilities')!({})) as PobResult<{ commands: Array<{ id: string }> }>;

  assert.equal(result.ok, true);
  assert.equal(result.data?.commands[0].id, 'status');
});

test('pob:connection returns PobConnection', async () => {
  const ipc = fakeIpc();
  registerPobIpc(() => fakeSidecar(), ipc);
  const result = (await ipc.handlers.get('pob:connection')!({})) as { status: string; cliPath?: string };
  assert.equal(result.status, 'ready');
  assert.equal(result.cliPath, '/custom/pob');
});

test('pob:resolveCli no sidecar returns not-configured', async () => {
  const ipc = fakeIpc();
  registerPobIpc(() => null, ipc);
  const result = (await ipc.handlers.get('pob:resolveCli')!({})) as { ok: boolean; error?: { kind: string } };
  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-configured');
});

test('pob:bootstrap sanitizes no extra args/env/secret', async () => {
  const ipc = fakeIpc();
  let received: unknown;
  const sc = fakeSidecar({ bootstrap: async (o: unknown) => { received = o; return { ok: true, exitCode: 0 }; } } as Partial<PobSidecar>);
  registerPobIpc(() => sc, ipc);

  await ipc.handlers.get('pob:bootstrap')!({}, {
    fromDir: '/engine',
    noZh: true,
    proxy: 'http://127.0.0.1:7897',
    extraArgs: ['--apply'],
    env: { OPENAI_API_KEY: 'x' },
    POESESSID: 'secret',
  });

  assert.deepEqual(received, { fromDir: '/engine', noZh: true, proxy: 'http://127.0.0.1:7897' });
});
