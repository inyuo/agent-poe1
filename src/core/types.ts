// 纯类型定义（erasable，运行时无输出）。Node 24 type-stripping 可直接跑测试。

/** 运行平台。Windows 为主，但 core 纯函数也可在其它平台跑测试。 */
export type Platform = 'win32' | 'darwin' | 'linux';

/** `pob` 可执行文件发现结果。 */
export interface DiscoveredPob {
  /** 可执行文件绝对路径。 */
  exePath: string;
  /** 来源。 */
  source: 'bundled' | 'path' | 'known-location';
  /** `pob --version` 探测到的版本（可能为空）。 */
  version?: string;
}

/** 统一 `pob` 调用结果。**不把未验证的东西当成功**。 */
export interface PobResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: PobError;
  /** 进程退出码（spawn 失败/超时/取消时为 null）。 */
  exitCode: number | null;
}

/** 结构化错误。`stderr` 已脱敏。 */
export interface PobError {
  kind: PobErrorKind;
  message: string;
  stderr?: string;
  exitCode?: number | null;
}

/** `pob` 失败分类。 */
export type PobErrorKind =
  | 'not-found' // 找不到 pob 可执行文件 / spawn ENOENT
  | 'not-configured' // 未配置 pob 可执行文件
  | 'not-a-file' // pob 可执行文件目标不是文件
  | 'not-executable' // pob 可执行文件不可执行
  | 'unsupported-platform' // 当前平台不支持该 pob 可执行文件
  | 'unsupported-version' // pob4agents 版本不满足要求
  | 'not-bootstrapped' // 引擎未 bootstrap
  | 'timeout' // 超时已 kill
  | 'cancelled' // AbortSignal 取消
  | 'spawn-error' // 其它 spawn 失败
  | 'nonzero-exit' // 非零退出且无更具体分类
  | 'invalid-json' // 期望 JSON 但解析失败/不可信
  | 'rate-limited' // HTTP 429 / 限流
  | 'auth-required' // HTTP 401/403 / 会话失效（POESESSID 等）
  | 'cloudflare' // Cloudflare 风控/挑战（**不绕过**）
  | 'unknown';

/** `classifyPobError` 的可选显式标志（这些由 PobSidecar 明确给出，不从文本猜）。 */
export interface PobErrorFlags {
  notFound?: boolean;
  timeout?: boolean;
  cancelled?: boolean;
}
