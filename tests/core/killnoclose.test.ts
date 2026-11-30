import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { PobSidecar } from '../../src/core/PobSidecar.ts';
import type { ProcessRunner, SpawnedProcess, SpawnOptions } from '../../src/core/ProcessRunner.ts';

class NeverCloseNoKillClose implements SpawnedProcess {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  killed = false;
  on(): void { /* never emit close/error */ }
  kill(): boolean { this.killed = true; return true; } // 不补发 close
}
class R implements ProcessRunner {
  calls = 0;
  spawn(_c: string, _a: string[], _o: SpawnOptions): SpawnedProcess { this.calls++; return new NeverCloseNoKillClose(); }
}

test('Important#4: timeout resolves even if kill() does not emit close; concurrency slot released', async () => {
  const runner = new R();
  const sc = new PobSidecar({ exePath: 'pob', runner, env: {}, defaultTimeoutMs: 10, maxConcurrency: 1 });
  const marker = Symbol('hang');
  const r = await Promise.race([
    sc.run(['weights']),
    new Promise<typeof marker>((res) => setTimeout(() => res(marker), 300)),
  ]);
  assert.notEqual(r, marker, 'must not hang waiting for close');
  assert.equal((r as any).ok, false);
  assert.equal((r as any).error?.kind, 'timeout');
  // slot released: a second call can spawn (would hang if active not decremented)
  const second = await Promise.race([sc.run(['weights']), new Promise<typeof marker>((res) => setTimeout(() => res(marker), 300))]);
  assert.notEqual(second, marker);
  assert.ok(runner.calls >= 2);
});
