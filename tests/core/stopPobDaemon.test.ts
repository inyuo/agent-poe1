import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';

import { stopPobDaemon } from '../../src/main/stopPobDaemon.ts';

function startServer(onReq: (body: any, headers: http.IncomingHttpHeaders) => void): Promise<{ server: http.Server; port: number }> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let data = '';
      req.on('data', (c) => { data += c; });
      req.on('end', () => { onReq(JSON.parse(data || '{}'), req.headers); res.end('{"ok":true}'); });
    });
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as any).port;
      resolve({ server, port });
    });
  });
}

test('posts action stop + params + X-PoB-Token to /rpc on 127.0.0.1', async () => {
  let got: any = null; let tokenHeader: string | undefined;
  const { server, port } = await startServer((body, headers) => { got = body; tokenHeader = headers['x-pob-token'] as string; });
  const dir = mkdtempSync(join(tmpdir(), 'pobrt-'));
  writeFileSync(join(dir, 'daemon.json'), JSON.stringify({ port, token: 'tok', pid: process.pid }));
  try {
    await stopPobDaemon(dir);
    assert.equal(got.action, 'stop');
    assert.deepEqual(got.params, {});
    assert.equal(tokenHeader, 'tok');
  } finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('invalid port (0/NaN/float/string/out-of-range) -> no connect, not throw', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pobrt-'));
  try {
    for (const port of [0, NaN, 1.5, '9999', 99999, -1]) {
      writeFileSync(join(dir, 'daemon.json'), JSON.stringify({ port, token: 'tok' }));
      await stopPobDaemon(dir); // 不抛
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('missing/empty token -> skip, not throw', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pobrt-'));
  writeFileSync(join(dir, 'daemon.json'), JSON.stringify({ port: 12345, token: '' }));
  try { await stopPobDaemon(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no daemon.json -> not throw', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pobrt-'));
  try { await stopPobDaemon(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
});
