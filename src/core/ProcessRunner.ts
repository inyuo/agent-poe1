// `child_process.spawn` 的最小抽象，便于注入 fake 测试，且 core 不直接依赖 Node child_process 实现。

export interface SpawnedProcess {
  readonly stdout: NodeJS.ReadableStream | null;
  readonly stderr: NodeJS.ReadableStream | null;
  on(event: 'close', listener: (code: number | null, signal: NodeJS.Signals | null) => void): void;
  on(event: 'error', listener: (err: Error) => void): void;
  kill(signal?: NodeJS.Signals | number): boolean;
}

export interface SpawnOptions {
  env: Record<string, string>;
  cwd?: string;
  /** Windows：不弹出控制台窗口。 */
  windowsHide: boolean;
}

export interface ProcessRunner {
  /** `shell:false`；command + args 数组；**不拼 shell 字符串**。 */
  spawn(command: string, args: string[], options: SpawnOptions): SpawnedProcess;
}
