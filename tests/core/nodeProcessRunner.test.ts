import { test } from 'node:test';
import assert from 'node:assert/strict';

import { NodeProcessRunner } from '../../src/main/nodeProcessRunner.ts';
import type { SpawnedProcess } from '../../src/core/ProcessRunner.ts';

function collect(p: SpawnedProcess): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    p.stdout?.on('data', (d: Buffer | string) => { out += d.toString(); });
    p.stderr?.on('data', (d: Buffer | string) => { err += d.toString(); });
    p.on('error', () => resolve({ out, err, code: null }));
    p.on('close', (code: number | null) => resolve({ out, err, code }));
  });
}

test('real spawn: array args, no shell, captures stdout, exit code', async () => {
  const runner = new NodeProcessRunner();
  const p = runner.spawn(process.execPath, ['-e', 'process.stdout.write(JSON.stringify({ok:true}))'], { env: { PATH: process.env.PATH ?? '' }, windowsHide: true });
  const { out, code } = await collect(p);
  assert.equal(code, 0);
  assert.equal(out, '{"ok":true}');
});

test('real spawn: arg with spaces is a single arg (no shell splitting)', async () => {
  const runner = new NodeProcessRunner();
  const p = runner.spawn(process.execPath, ['-e', 'console.log(JSON.stringify(process.argv.slice(1)))', 'a b', 'c'], { env: {}, windowsHide: true });
  const { out, code } = await collect(p);
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(out.trim()), ['a b', 'c']);
});

test('real spawn: nonzero exit propagated', async () => {
  const runner = new NodeProcessRunner();
  const p = runner.spawn(process.execPath, ['-e', 'process.exit(3)'], { env: {}, windowsHide: true });
  const { code } = await collect(p);
  assert.equal(code, 3);
});

test('real spawn: ENOENT -> error event', async () => {
  const runner = new NodeProcessRunner();
  const p = runner.spawn('definitely-not-a-real-binary-xyz', [], { env: {}, windowsHide: true });
  let errored = false;
  p.on('error', () => { errored = true; });
  await new Promise<void>((resolve) => { p.on('error', () => resolve()); p.on('close', () => resolve()); });
  assert.equal(errored, true);
});
