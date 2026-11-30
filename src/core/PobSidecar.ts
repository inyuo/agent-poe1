import type { Platform, PobResult } from './types.ts';
import type { ProcessRunner, SpawnedProcess } from './ProcessRunner.ts';
import { buildPobArgs, buildBootstrapArgs, type BuildBootstrapArgsOptions } from './pobArgs.ts';
import { buildPobEnv } from './pobEnv.ts';
import { parsePobStdout } from './parsePobResult.ts';
import { classifyPobError } from './errors.ts';
import { redactSecrets } from './redact.ts';
import { discoverPob, defaultExeNames, type DiscoverPobOptions } from './discoverPob.ts';

export interface PobSidecarOptions {
  /** `pob` 可执行文件绝对路径。 */
  exePath: string;
  runner: ProcessRunner;
  /** 基础环境（用于 `POB_*` 白名单透传 + 最小系统透传；不会透传 secret）。 */
  env: Record<string, string | undefined>;
  /** per-user `POB_RUNTIME_DIR`（已由 runtimeDirs 计算）；会注入。 */
  runtimeDir?: string;
  /** 已注入的 secret 环境（如 POESESSID，子项目 2）；**不进日志/args**。本子项目默认空。 */
  secretsEnv?: Record<string, string>;
  /** 返回需脱敏的 secret 值列表。 */
  secrets?: () => string[];
  /** 真实 daemon 关停实现（如读 daemon.json + RPC stop）；`shutdownDaemon` best-effort 调用，永不抛。 */
  stopDaemon?: () => Promise<void>;
  defaultTimeoutMs?: number;
  maxConcurrency?: number;
  platform?: Platform;
}

export interface RunOptions {
  /** 超时 ms（默认 `defaultTimeoutMs` 或 120_000）。 */
  timeoutMs?: number;
  /** 取消。 */
  signal?: AbortSignal;
  /** 额外透传 `POB_*` 环境（仅白名单键；不能设置 secret）。 */
  extraEnv?: Record<string, string>;
  /** 额外透传参数（数组，不拼 shell）。 */
  extraArgs?: string[];
  /** 功能命令是否加 `--json`（默认 true；`NO_JSON_COMMANDS` 自动豁免）。 */
  json?: boolean;
  /** 是否把输出当 JSON 解析（默认 = json；`pob --version/bootstrap/lang` 应 false）。 */
  parseJson?: boolean;
  /** 工作目录。 */
  cwd?: string;
}

const DEFAULT_TIMEOUT_MS = 120_000;

/**
 * 无头 `pob` sidecar 编排。core 纯逻辑；spawn 经 `ProcessRunner` 注入。
 * **不假装成功**；**spawn(数组,无 shell,windowsHide)**；超时 kill；取消 kill；并发上限；secret 不进 args/日志；stderr 脱敏。
 */
export class PobSidecar {
  readonly exePath: string;
  readonly platform: Platform;
  private readonly runner: ProcessRunner;
  private readonly baseEnv: Record<string, string | undefined>;
  private readonly runtimeDir?: string;
  private readonly secretsEnv: Record<string, string>;
  private readonly secretsFn: () => string[];
  private readonly stopDaemonFn?: () => Promise<void>;
  private readonly defaultTimeoutMs: number;
  private readonly maxConcurrency: number;

  // 并发信号量
  private active = 0;
  private queue: (() => void)[] = [];

  constructor(opts: PobSidecarOptions) {
    this.exePath = opts.exePath;
    this.platform = opts.platform ?? (process.platform as Platform);
    this.runner = opts.runner;
    this.baseEnv = opts.env;
    this.runtimeDir = opts.runtimeDir;
    this.secretsEnv = opts.secretsEnv ?? {};
    this.secretsFn = opts.secrets ?? (() => []);
    this.stopDaemonFn = opts.stopDaemon;
    this.defaultTimeoutMs = opts.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxConcurrency = Math.max(1, opts.maxConcurrency ?? 4);
  }

  /** 发现 `pob`（bundled→PATH→known）。 */
  discover(opts: Omit<DiscoverPobOptions, 'exeNames'> & { exeNames?: string[] }): ReturnType<typeof discoverPob> {
    return discoverPob({ ...opts, exeNames: opts.exeNames ?? defaultExeNames(this.platform) });
  }

  /** 运行 `pob <command...>`，返回 `PobResult`。 */
  async run<T = unknown>(command: string[], opts: RunOptions = {}): Promise<PobResult<T>> {
    // 已取消：不 spawn
    if (opts.signal?.aborted) {
      return { ok: false, exitCode: null, error: { kind: 'cancelled', message: 'cancelled before start' } };
    }

    const args = buildPobArgs(command, { json: opts.json ?? true, extra: opts.extraArgs });
    const env = this.buildEnv(opts.extraEnv);
    const secrets = unionSecrets(this.secretsFn(), this.secretsEnv);

    await this.acquire();
    try {
      if (opts.signal?.aborted) return { ok: false, exitCode: null, error: { kind: 'cancelled', message: 'cancelled' } };
      return await this.exec<T>(args, env, secrets, opts);
    } finally {
      this.release();
    }
  }

  private buildEnv(extraEnv?: Record<string, string>): Record<string, string> {
    const overrides: Record<string, string> = { ...(extraEnv ?? {}) };
    const base = this.baseEnv as Record<string, string>;
    const out = buildPobEnv(base, overrides, this.secretsEnv);
    if (this.runtimeDir) out.POB_RUNTIME_DIR = this.runtimeDir;
    // 从 base 透传 POB_RUNTIME_DIR（若未显式设置）
    if (!this.runtimeDir && base.POB_RUNTIME_DIR) out.POB_RUNTIME_DIR = base.POB_RUNTIME_DIR;
    return out;
  }

  private exec<T>(args: string[], env: Record<string, string>, secrets: string[], opts: RunOptions): Promise<PobResult<T>> {
    return new Promise<PobResult<T>>((resolve) => {
      let stdout = '';
      let stderr = '';
      let settled = false;
      let killReason: 'timeout' | 'cancelled' | null = null;
      const timeoutMs = opts.timeoutMs ?? this.defaultTimeoutMs;
      const parseJson = opts.parseJson ?? (opts.json ?? true);

      let proc: SpawnedProcess;
      try {
        proc = this.runner.spawn(this.exePath, args, { env, windowsHide: true, cwd: opts.cwd });
      } catch (err) {
        resolve(spawnErrorToResult<T>(err, secrets));
        return;
      }

      const finish = (res: PobResult<T>): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (opts.signal && onAbort) opts.signal.removeEventListener('abort', onAbort);
        resolve(res);
      };

      const timer = setTimeout(() => {
        killReason = 'timeout';
        try { proc.kill(); } catch { /* ignore */ }
        // 不依赖 kill 之后是否 emit 'close'；直接 finish（settled 防止后续 close 重复）。
        finish({ ok: false, exitCode: null, error: { kind: 'timeout', message: redactSecrets('pob timed out', secrets), stderr: redactSecrets(stderr, secrets) } });
      }, timeoutMs);

      const onAbort = (): void => {
        killReason = 'cancelled';
        try { proc.kill(); } catch { /* ignore */ }
        finish({ ok: false, exitCode: null, error: { kind: 'cancelled', message: redactSecrets('pob cancelled', secrets), stderr: redactSecrets(stderr, secrets) } });
      };
      if (opts.signal) opts.signal.addEventListener('abort', onAbort, { once: true });

      proc.stdout?.on('data', (d: Buffer | string) => { stdout += d.toString(); });
      proc.stderr?.on('data', (d: Buffer | string) => { stderr += d.toString(); });

      proc.on('error', (err: Error) => {
        finish(spawnErrorToResult<T>(err, secrets));
      });

      proc.on('close', (code: number | null, _signal: NodeJS.Signals | null) => {
        if (killReason === 'timeout') {
          finish({ ok: false, exitCode: null, error: { kind: 'timeout', message: redactSecrets('pob timed out', secrets), stderr: redactSecrets(stderr, secrets) } });
          return;
        }
        if (killReason === 'cancelled') {
          finish({ ok: false, exitCode: null, error: { kind: 'cancelled', message: redactSecrets('pob cancelled', secrets), stderr: redactSecrets(stderr, secrets) } });
          return;
        }
        if (!parseJson) {
          finish(rawResult<T>(stdout, stderr, code, secrets));
          return;
        }
        const parsed = parsePobStdout(stdout, code ?? 1, stderr, secrets);
        finish(parsed as PobResult<T>);
      });
    });
  }

  private async acquire(): Promise<void> {
    if (this.active < this.maxConcurrency) { this.active++; return; }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active++;
  }

  private release(): void {
    this.active = Math.max(0, this.active - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  // ---- lifecycle ----

  /** `pob bootstrap [--from-dir][--no-zh][--proxy]`。 */
  async bootstrap(opts: BuildBootstrapArgsOptions & { timeoutMs?: number } = {}): Promise<PobResult> {
    const { timeoutMs, ...bargs } = opts;
    return this.run(buildBootstrapArgs(bargs), { json: false, parseJson: false, timeoutMs });
  }

  /** `pob status --json`。 */
  async status(): Promise<PobResult> {
    return this.run(['status'], { json: true, parseJson: true });
  }

  /** `pob --version`（纯文本）。 */
  async version(): Promise<PobResult<string>> {
    const r = await this.run<string>(['--version'], { json: false, parseJson: false });
    if (r.ok && typeof r.data === 'string') return { ...r, data: r.data.trim() };
    return r;
  }

  /** `pob lang zh-CN|zh-TW|en`。 */
  async lang(locale: string): Promise<PobResult> {
    return this.run(['lang', locale], { json: false, parseJson: false });
  }

  /**
   * best-effort 干净关停 daemon。**永不抛**。
   * 不发明 `pob _daemon stop`（已核实 pob4agents 的 `pob _daemon` 无 stop CLI）；
   * 真实实现经注入 `stopDaemon`（读 `<runtimeDir>/daemon.json` + loopback RPC `{"action":"stop"}`，见 pob4agents `pob_cli.daemon.stop_daemon`）。
   */
  async shutdownDaemon(): Promise<void> {
    try { await this.stopDaemonFn?.(); } catch { /* best-effort，永不抛 */ }
  }
}

function rawResult<T>(stdout: string, stderr: string, code: number | null, secrets: string[]): PobResult<T> {
  const ok = code === 0;
  if (ok) return { ok: true, exitCode: code, data: redactSecrets(stdout, secrets) as unknown as T };
  const kind = classifyPobError(code ?? 1, stderr, stdout);
  return { ok: false, exitCode: code, error: { kind, message: redactSecrets(`pob exited ${code}`, secrets), stderr: redactSecrets(stderr, secrets), exitCode: code } };
}

function spawnErrorToResult<T>(err: unknown, secrets: string[]): PobResult<T> {
  const e = err as NodeJS.ErrnoException;
  const code = e?.code;
  const msg = e instanceof Error ? e.message : String(err);
  const kind = code === 'ENOENT' || /ENOENT/.test(msg) ? 'not-found' : 'spawn-error';
  return { ok: false, exitCode: null, error: { kind, message: redactSecrets(msg, secrets) } };
}

function unionSecrets(fromFn: readonly string[], fromEnv: Record<string,string>): string[] {
  const vals = [...fromFn, ...Object.values(fromEnv)];
  return [...new Set(vals.filter((v) => typeof v === 'string' && v.trim() !== '').map((v) => v))];
}
