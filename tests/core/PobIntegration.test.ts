import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PobIntegration } from '../../src/core/PobIntegration.ts';
import type { PobSidecar } from '../../src/core/PobSidecar.ts';
import type { PobResult } from '../../src/core/types.ts';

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

test('execute delegates to PobSidecar.run with array args and no shell/env', async () => {
  const calls: Array<{ command: string[]; options: unknown }> = [];
  const sc = fakeSidecar({
    run: async (command: string[], options?: unknown) => {
      calls.push({ command, options });
      return { ok: true, exitCode: 0, data: {} };
    },
  } as Partial<PobSidecar>);
  const integration = new PobIntegration({ sidecar: sc });

  const result = await integration.execute({ command: ['tree', 'diff'], args: ['--against', 'ref', 'with space'], json: true });

  assert.equal(result.ok, true);
  assert.deepEqual(calls[0].command, ['tree', 'diff', '--against', 'ref', 'with space']);
  assert.deepEqual(calls[0].options, { json: true, parseJson: true });
});

test('execute returns not-found when no sidecar', async () => {
  const integration = new PobIntegration({ sidecar: null });
  const result = await integration.execute({ command: ['status'] });
  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-found');
  assert.equal(result.exitCode, null);
});

test('execute applies PobExecutePolicy before spawn', async () => {
  let called = false;
  const sc = fakeSidecar({
    run: async () => {
      called = true;
      return { ok: true, exitCode: 0 };
    },
  } as Partial<PobSidecar>);
  const integration = new PobIntegration({ sidecar: sc });

  const result = await integration.execute({ command: ['item', 'edit'], args: ['--apply'] });

  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-found');
  assert.equal(called, false);
});

test('capabilities calls pob help --json once and parses PobCapabilityCatalog', async () => {
  const calls: string[][] = [];
  const sc = fakeSidecar({
    run: async (command: string[]) => {
      calls.push(command);
      return { ok: true, exitCode: 0, data: { commands: [{ name: 'status', cli: ['status'], mode: 'read' }] } };
    },
  } as Partial<PobSidecar>);
  const integration = new PobIntegration({ sidecar: sc, now: () => '2026-12-02T00:00:00.000Z' });

  const result = await integration.capabilities();

  assert.deepEqual(calls, [['help', '--json']]);
  assert.equal(result.ok, true);
  assert.equal(result.data?.commands[0].id, 'status');
  assert.equal(result.data?.generatedAt, '2026-12-02T00:00:00.000Z');
});

test('connection uses pob status + pob --version, no secret', async () => {
  const sc = fakeSidecar();
  const integration = new PobIntegration({
    sidecar: sc,
    resolveCli: async () => ({ ok: true, path: '/custom/pob', source: 'explicit', checked: ['/custom/pob'] }),
    runtimeDir: '/runtime',
    now: () => '2026-12-02T00:00:00.000Z',
  });

  const c = await integration.connection();

  assert.equal(c.status, 'ready');
  assert.equal(c.cliPath, '/custom/pob');
  assert.equal(c.cliVersion, '0.11.1');
  assert.equal(c.runtimeDir, '/runtime');
  assert.doesNotMatch(JSON.stringify(c), /POESESSID|OPENAI_API_KEY/);
});
