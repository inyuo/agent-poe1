import { parsePobCapabilityCatalog, type PobCapabilityCatalog } from './PobCapabilityCatalog.ts';
import { evaluatePobExecuteRequest, type PobExecuteRequest } from './PobExecutePolicy.ts';
import type { PobCliResolution, PobCliSource } from './PobCliResolver.ts';
import { connectionFromCliResolution, connectionFromPobStatus, type PobConnection } from './PobConnection.ts';
import type { PobSidecar } from './PobSidecar.ts';
import type { PobResult } from './types.ts';
import type { BuildBootstrapArgsOptions } from './pobArgs.ts';

export interface PobIntegrationOptions {
  sidecar?: PobSidecar | null;
  resolveCli?: () => Promise<PobCliResolution>;
  runtimeDir?: string;
  cliSource?: PobCliSource;
  cliVersion?: string;
  now?: () => string;
}

export class PobIntegration {
  private readonly sidecar: PobSidecar | null;
  private readonly resolveCliFn?: () => Promise<PobCliResolution>;
  private readonly runtimeDir?: string;
  private readonly cliSource?: PobCliSource;
  private readonly cliVersion?: string;
  private readonly now: () => string;

  constructor(opts: PobIntegrationOptions = {}) {
    this.sidecar = opts.sidecar ?? null;
    this.resolveCliFn = opts.resolveCli;
    this.runtimeDir = opts.runtimeDir;
    this.cliSource = opts.cliSource;
    this.cliVersion = opts.cliVersion;
    this.now = opts.now ?? (() => new Date().toISOString());
  }

  async resolveCli(): Promise<PobCliResolution> {
    if (this.resolveCliFn) return this.resolveCliFn();
    if (this.sidecar) {
      return { ok: true, path: this.sidecar.exePath, source: this.cliSource ?? 'explicit', checked: [this.sidecar.exePath] };
    }
    return { ok: false, checked: [], error: { kind: 'not-configured', message: 'pob CLI is not configured' } };
  }

  async status(): Promise<PobResult> {
    if (!this.sidecar) return notReady();
    return this.sidecar.status();
  }

  async version(): Promise<PobResult<string>> {
    if (!this.sidecar) return notReady<string>();
    return this.sidecar.version();
  }

  async bootstrap(opts: BuildBootstrapArgsOptions = {}): Promise<PobResult> {
    if (!this.sidecar) return notReady();
    return this.sidecar.bootstrap(opts);
  }

  async capabilities(): Promise<PobResult<PobCapabilityCatalog>> {
    if (!this.sidecar) return notReady<PobCapabilityCatalog>();
    const result = await this.sidecar.run(['help', '--json'], { json: true, parseJson: true });
    if (!result.ok) return result as PobResult<PobCapabilityCatalog>;
    return {
      ok: true,
      exitCode: result.exitCode,
      data: parsePobCapabilityCatalog(result.data, { generatedAt: this.now(), cliVersion: this.cliVersion }),
    };
  }

  async execute<T = unknown>(req: PobExecuteRequest): Promise<PobResult<T>> {
    const policy = evaluatePobExecuteRequest(req);
    if (!policy.ok) return { ok: false, exitCode: null, error: { kind: 'not-found', message: policy.error.message } };
    if (!this.sidecar) return notReady<T>();

    return this.sidecar.run<T>([...policy.command, ...policy.args], {
      json: policy.json,
      parseJson: policy.parseJson,
      ...(policy.timeoutMs === undefined ? {} : { timeoutMs: policy.timeoutMs }),
      ...(policy.signal === undefined ? {} : { signal: policy.signal }),
      ...(policy.cwd === undefined ? {} : { cwd: policy.cwd }),
    });
  }

  async shutdownDaemon(): Promise<void> {
    await this.sidecar?.shutdownDaemon();
  }

  async connection(): Promise<PobConnection> {
    const cli = await this.resolveCli();
    if (!cli.ok) {
      return connectionFromCliResolution(cli, { checkedAt: this.now(), runtimeDir: this.runtimeDir });
    }

    const [status, version] = await Promise.all([this.status(), this.version()]);
    const cliVersion = version.ok && typeof version.data === 'string' ? version.data : this.cliVersion;
    return connectionFromPobStatus(status, {
      checkedAt: this.now(),
      cliPath: cli.path,
      cliSource: cli.source ?? this.cliSource,
      cliVersion,
      runtimeDir: this.runtimeDir,
      engineReady: status.ok,
    });
  }
}

function notReady<T = unknown>(): PobResult<T> {
  return { ok: false, exitCode: null, error: { kind: 'not-found', message: 'pob sidecar not ready' } };
}
