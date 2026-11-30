import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import http from 'node:http';

interface DaemonState { port?: number; token?: string; }

/**
 * 真实 daemon 关停（已核实 pob4agents `pob_cli.daemon.stop_daemon`）：
 * 读 `<runtimeDir>/daemon.json`（`port`,`token`）→ `POST /rpc` `{"action":"stop","params":{}}` `X-PoB-Token`。
 * **best-effort，永不抛**。pob4agents 也会自行过期清理 `daemon.json`。
 */
export async function stopPobDaemon(runtimeDir: string): Promise<void> {
  try {
    const stateFile = join(runtimeDir, 'daemon.json');
    const raw = readFileSync(stateFile, 'utf8');
    const state = JSON.parse(raw) as DaemonState;
    const port = state.port;
    const token = state.token;
    if (typeof token !== 'string' || token === '') return;
    if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) return;

    const body = Buffer.from(JSON.stringify({ action: 'stop', params: {} }), 'utf8');
    await new Promise<void>((resolve) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          path: '/rpc',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': body.length,
            'X-PoB-Token': token,
          },
        },
        (res) => { res.resume(); res.on('error', () => resolve()); res.on('end', () => resolve()); },
      );
      req.on('error', () => resolve());
      req.setTimeout(5000, () => { req.destroy(); resolve(); });
      req.end(body);
    });
  } catch {
    /* best-effort */
  }
}
