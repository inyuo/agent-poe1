import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';

import { PobSidecar } from '../../src/core/PobSidecar.ts';
import type { ProcessRunner, SpawnedProcess, SpawnOptions } from '../../src/core/ProcessRunner.ts';

class FakeSpawned implements SpawnedProcess {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  private closeCbs: ((code: number | null, signal: NodeJS.Signals | null) => void)[] = [];
  private out: string; private code: number;
  constructor(out: string, code = 0) { this.out = out; this.code = code; }
  start(): void {
    queueMicrotask(() => {
      if (this.out) this.stdout.write(this.out);
      this.stdout.end(); this.stderr.end();
      for (const cb of this.closeCbs) cb(this.code, null);
    });
  }
  on(event: 'close', listener: (code: number | null, signal: NodeJS.Signals | null) => void): void;
  on(event: 'error', listener: (err: Error) => void): void;
  on(event: string, listener: (...args: any[]) => void): void { if (event === 'close') this.closeCbs.push(listener as any); }
  kill(): boolean { return true; }
}

class FakeRunner implements ProcessRunner {
  calls: { command: string; args: string[]; options: SpawnOptions }[] = [];
  private out: string; private code: number;
  constructor(out: string, code = 0) { this.out = out; this.code = code; }
  spawn(command: string, args: string[], options: SpawnOptions): SpawnedProcess {
    this.calls.push({ command, args: [...args], options });
    const p = new FakeSpawned(this.out, this.code); p.start(); return p;
  }
}

const EXE = 'C:\\pob\\pob.exe';

test('bootstrap -> pob bootstrap, no --json, parseJson false', async () => {
  const runner = new FakeRunner('initializing...\n', 0);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, runtimeDir: 'C:\\rt' });
  const r = await sc.bootstrap();
  assert.equal(r.ok, true);
  const c = runner.calls[0]!;
  assert.deepEqual(c.args, ['bootstrap']);
  assert.ok(!c.args.includes('--json'));
  assert.equal(c.options.env.POB_RUNTIME_DIR, 'C:\\rt'); // per-user runtime dir 注入
});

test('bootstrap with fromDir/noZh/proxy', async () => {
  const runner = new FakeRunner('', 0);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  await sc.bootstrap({ fromDir: 'C:\\PobTools', noZh: true, proxy: 'http://127.0.0.1:7890' });
  assert.deepEqual(runner.calls[0]!.args, ['bootstrap', '--from-dir', 'C:\\PobTools', '--no-zh', '--proxy', 'http://127.0.0.1:7890']);
});

test('bootstrap nonzero -> ok=false', async () => {
  const runner = new FakeRunner('', 1);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.bootstrap();
  assert.equal(r.ok, false);
});

test('status -> pob status --json parsed', async () => {
  const runner = new FakeRunner('{"ready":true,"version":"1.0"}', 0);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.status();
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { ready: true, version: '1.0' });
  assert.deepEqual(runner.calls[0]!.args, ['status', '--json']);
});

test('version -> pob --version raw text trimmed, no --json', async () => {
  const runner = new FakeRunner('1.2.3\n', 0);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.version();
  assert.equal(r.ok, true);
  assert.equal(r.data, '1.2.3');
  assert.deepEqual(runner.calls[0]!.args, ['--version']);
  assert.ok(!runner.calls[0]!.args.includes('--json'));
});

test('lang -> pob lang <locale>', async () => {
  const runner = new FakeRunner('', 0);
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  await sc.lang('zh-TW');
  assert.deepEqual(runner.calls[0]!.args, ['lang', 'zh-TW']);
});

test('shutdownDaemon: not throw; calls injected stopDaemon; swallows its error', async () => {
  let called = false;
  const sc = new PobSidecar({ exePath: EXE, runner: new FakeRunner('', 0), env: {}, stopDaemon: async () => { called = true; throw new Error('x'); } });
  await sc.shutdownDaemon(); // 不抛
  assert.equal(called, true);
});

test('shutdownDaemon: no-op when no stopDaemon injected; not throw', async () => {
  const sc = new PobSidecar({ exePath: EXE, runner: new FakeRunner('', 0), env: {} });
  await sc.shutdownDaemon();
});
