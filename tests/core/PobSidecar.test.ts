import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';

import { PobSidecar } from '../../src/core/PobSidecar.ts';
import type { ProcessRunner, SpawnedProcess, SpawnOptions } from '../../src/core/ProcessRunner.ts';

// ---- Fake ----
interface Script {
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  signal?: NodeJS.Signals | null;
  error?: Error;          // emit 'error' instead of 'close'
  throwOnSpawn?: Error;   // throw synchronously from spawn()
  neverClose?: boolean;   // don't emit close (for timeout/cancel tests)
  delayMs?: number;
}

class FakeSpawned implements SpawnedProcess {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  killed = false;
  private closeCbs: ((code: number | null, signal: NodeJS.Signals | null) => void)[] = [];
  private errorCbs: ((err: Error) => void)[] = [];
  private script: Script;

  constructor(script: Script) { this.script = script; }

  start(): void {
    const s = this.script;
    queueMicrotask(() => {
      if (s.stdout) this.stdout.write(s.stdout);
      if (s.stderr) this.stderr.write(s.stderr);
      this.stdout.end();
      this.stderr.end();
      const finish = () => {
        if (s.error) { for (const cb of this.errorCbs) cb(s.error); return; }
        if (s.neverClose) return;
        for (const cb of this.closeCbs) cb(s.exitCode ?? 0, s.signal ?? null);
      };
      if (s.delayMs) setTimeout(finish, s.delayMs); else finish();
    });
  }

  on(event: 'close', listener: (code: number | null, signal: NodeJS.Signals | null) => void): void;
  on(event: 'error', listener: (err: Error) => void): void;
  on(event: string, listener: (...args: any[]) => void): void {
    if (event === 'close') this.closeCbs.push(listener as any);
    else if (event === 'error') this.errorCbs.push(listener as any);
  }

  kill(): boolean {
    this.killed = true;
    // 被 kill 后补发 close（模拟真实子进程）
    queueMicrotask(() => { for (const cb of this.closeCbs) cb(null, 'SIGTERM'); });
    return true;
  }
}

class FakeRunner implements ProcessRunner {
  calls: { command: string; args: string[]; options: SpawnOptions }[] = [];
  private script: Script;
  maxActive: number;
  constructor(script: Script, maxActive = Infinity) { this.script = script; this.maxActive = maxActive; }
  active = 0;
  peak = 0;

  spawn(command: string, args: string[], options: SpawnOptions): SpawnedProcess {
    this.calls.push({ command, args: [...args], options });
    if (this.script.throwOnSpawn) throw this.script.throwOnSpawn;
    this.active++;
    this.peak = Math.max(this.peak, this.active);
    const p = new FakeSpawned(this.script);
    p.start();
    // 结束时减 active（粗略）
    queueMicrotask(() => { this.active = Math.max(0, this.active - 1); });
    return p;
  }
}

const EXE = 'C:\\app\\resources\\pob\\pob.exe';

test('spawn called with array + no shell + windowsHide + injected env; secret not in args', async () => {
  const runner = new FakeRunner({ stdout: '{"ok":true}', exitCode: 0 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: { PATH: 'x', FOO: '1' }, secrets: () => ['topsecret'] });
  await sc.run(['status'], { extraEnv: { POB_LANG: 'en' }, extraArgs: ['--verbose'] });
  const c = runner.calls[0]!;
  assert.equal(c.command, EXE);
  assert.ok(Array.isArray(c.args));
  assert.ok(c.args.includes('status'));
  assert.ok(c.args.includes('--json'));          // 功能命令加 --json
  assert.ok(c.args.includes('--verbose'));       // extra 透传
  assert.ok(!c.args.includes('FOO'));            // 环境不进 args
  assert.ok(!c.args.some((a) => a.includes('topsecret'))); // secret 不进命令行
  assert.equal(c.options.windowsHide, true);
  assert.equal(c.options.env.PATH, 'x');
  assert.equal(c.options.env.FOO, undefined);    // env 白名单
  assert.equal(c.options.env.POB_LANG, 'en');    // extraEnv 合并
});

test('parses JSON success', async () => {
  const runner = new FakeRunner({ stdout: '{"ready":true}', exitCode: 0 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.run(['status']);
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { ready: true });
});

test('nonzero exit -> ok=false + kind + stderr redacted', async () => {
  const runner = new FakeRunner({ stderr: 'fail POESESSID=deadbeef', exitCode: 1 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, secrets: () => ['deadbeef'] });
  const r = await sc.run(['load', 'x']);
  assert.equal(r.ok, false);
  assert.ok(!String(r.error?.stderr).includes('deadbeef'));
});

test('spawn() throws ENOENT -> not-found', async () => {
  const runner = new FakeRunner({ throwOnSpawn: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }) });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.run(['status']);
  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'not-found');
});

test("spawn() throws other -> spawn-error", async () => {
  const runner = new FakeRunner({ throwOnSpawn: new Error('EACCES') });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.run(['status']);
  assert.equal(r.error?.kind, 'spawn-error');
});

test("'error' event ENOENT -> not-found", async () => {
  const runner = new FakeRunner({ error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }) });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.run(['status']);
  assert.equal(r.error?.kind, 'not-found');
});

test('timeout -> kill -> timeout kind', async () => {
  const runner = new FakeRunner({ neverClose: true });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, defaultTimeoutMs: 10 });
  const r = await sc.run(['weights']);
  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'timeout');
});

test('AbortSignal -> cancelled kind', async () => {
  const runner = new FakeRunner({ neverClose: true });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const ac = new AbortController();
  const p = sc.run(['weights'], { signal: ac.signal, timeoutMs: 5000 });
  ac.abort();
  const r = await p;
  assert.equal(r.error?.kind, 'cancelled');
});

test('already-aborted signal -> cancelled without spawn', async () => {
  const runner = new FakeRunner({ stdout: '{"ok":true}' });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const ac = new AbortController(); ac.abort();
  const r = await sc.run(['status'], { signal: ac.signal });
  assert.equal(r.error?.kind, 'cancelled');
  assert.equal(runner.calls.length, 0);
});

test('maxConcurrency caps concurrent spawns', async () => {
  const runner = new FakeRunner({ stdout: '{"ok":true}', exitCode: 0, delayMs: 5 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, maxConcurrency: 2 });
  await Promise.all(Array.from({ length: 6 }, () => sc.run(['status'])));
  assert.ok(runner.peak <= 2, `peak ${runner.peak}`);
});

test('invalid-json when exit 0 but not JSON', async () => {
  const runner = new FakeRunner({ stdout: 'not json', exitCode: 0 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {} });
  const r = await sc.run(['status']);
  assert.equal(r.error?.kind, 'invalid-json');
});

// ---- final review fixes ----
test('Important#2: injected secretsEnv is auto-added to redaction', async () => {
  const runner = new FakeRunner({ stderr: 'boom zzz', exitCode: 1 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, secretsEnv: { POESESSID: 'zzz' } });
  const r = await sc.run(['load', 'x']);
  assert.ok(!String(r.error?.stderr).includes('zzz'));   // 注入 secret 也脱敏
  assert.ok(!runner.calls[0]!.args.includes('zzz'));     // 不进 args
});

test('Important#3: success data is redacted', async () => {
  const runner = new FakeRunner({ stdout: '{"POESESSID":"zzz","x":1}', exitCode: 0 });
  const sc = new PobSidecar({ exePath: EXE, runner, env: {}, secretsEnv: { POESESSID: 'zzz' } });
  const r = await sc.run(['status']);
  assert.equal(r.ok, true);
  assert.ok(!JSON.stringify(r.data).includes('zzz'));
  assert.equal((r.data as any).POESESSID, '***');
});
