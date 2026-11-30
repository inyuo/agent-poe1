# agent-poe1 — 子项目 1：应用壳 + pob sidecar（设计 spec）

- 日期：2026-11-30
- 项目名（建议）：**agent-poe1**（应用显示名 POE1 Agent；exe `agent-poe1.exe`；appId `com.agent-poe1.app`）
- 状态：design approved-by-instruction（用户要求不再询问、直接执行；硬门禁文档仍落盘）
- 参考项目：`../pob4agents-main/`（pob4agents，PoE1 轨 `pob_cli`，命令 `pob`，GPL-3.0-or-later）
- 登录参考：易刷（**本地无法核实其具体实现**，本子项目不含登录；见子项目 2）

## 1. 目标与成功标准

在 **Windows 10/11 x64** 上，提供一个 **GPL-3.0-or-later 的 Electron + TypeScript 桌面应用壳**，能够：

1. 启动并单实例运行；
2. **发现 `pob`（Windows `pob.exe`）**：随包自带 → `PATH` → 已知位置；
3. 通过 `pob bootstrap` 初始化无头 PoB 引擎（支持离线 `--from-dir`、`--no-zh`、`POB_PROXY`、`POB_GITHUB_MIRROR`、`POB_OFFLINE=1`），`pob status` 自检；
4. 以 **`spawn(数组参数, 无 shell, windowsHide, UTF-8)`** 调用 `pob ... --json`，解析 JSON、映射非零退出码、超时/取消、并发上限；
5. 管理 **`pob _daemon`** 生命周期：per-user `POB_RUNTIME_DIR`、应用退出时干净关停、不留孤儿；
6. **安全基线**：Electron `contextIsolation` + `sandbox` + `nodeIntegration:false` + CSP + preload 白名单；**凭证不进 renderer/日志/仓库/命令行**；脱敏；**不注入游戏客户端、交易只读、不绕 Cloudflare、不调 `api.github.com`、不爬榜**；
7. **Windows 打包**：electron-builder `nsis` + `portable`，per-user 安装、无需管理员、代码签名可选、`extraResources` 带 `pob.exe` + 许可/署名；
8. **许可**：GPL-3.0-or-later；提供对应源码；`LICENSE` + `THIRD_PARTY_NOTICES`；不打包未授权数据。

**本子项目不做**：登录/会话（子项目 2）、构筑对比/缺口（子项目 3）、天赋/市集/永恒/正则/数据（后续子项目）、PoE2 `pob2`（可选轨，注意 GPL-3.0-only 收紧）。

## 2. 架构

Electron 三进程 + 一个 sidecar（见上一轮 Section 1/3 讨论）。本子项目落地：

- `src/main/`：Electron main（生命周期、单实例、IPC、安全存储预留、sidecar 管理）
- `src/preload/`：`contextBridge` 最小 API 面
- `src/renderer/`：最小状态页（显示 `pob status`，本子项目不做完整 UI）
- `src/core/`：**纯函数、不依赖 Electron**，可离线单测（发现/参数/环境/解析/脱敏/路径/错误映射/sidecar 编排 + 可注入 `ProcessRunner`）
- `src/core/PobSidecar.ts`：sidecar 编排；`ProcessRunner` 接口隔离 `child_process`

## 3. 关键接口（TypeScript）

```ts
// src/core/types.ts
export type Platform = 'win32' | 'darwin' | 'linux';
export interface DiscoveredPob { exePath: string; source: 'bundled' | 'path' | 'known-location'; version?: string; }
export interface PobResult<T = unknown> { ok: boolean; data?: T; error?: PobError; exitCode: number; }
export interface PobError { kind: PobErrorKind; message: string; stderr?: string; exitCode?: number; }
export type PobErrorKind =
  | 'not-found' | 'not-bootstrapped' | 'timeout' | 'cancelled' | 'spawn-error'
  | 'nonzero-exit' | 'invalid-json' | 'rate-limited' | 'auth-required' | 'cloudflare' | 'unknown';

// src/core/ProcessRunner.ts
export interface SpawnedProcess { stdout: NodeJS.ReadableStream; stderr: NodeJS.ReadableStream; on(event: 'close', cb: (code: number | null, signal: string | null) => void): void; kill(signal?: string): void; }
export interface ProcessRunner {
  spawn(command: string, args: string[], options: { env: Record<string,string>; cwd?: string; windowsHide: boolean }): SpawnedProcess;
}
```

```ts
// src/core/discoverPob.ts
export function discoverPob(opts: {
  bundledPaths: string[]; pathDirs: string[]; knownLocations: string[];
  exeNames: string[]; exists: (p: string) => boolean; platform: Platform;
}): DiscoveredPob | null;

// src/core/pobArgs.ts
export function buildPobArgs(command: string[], opts?: { json?: boolean; extra?: string[] }): string[];

// src/core/pobEnv.ts
export const POB_ENV_ALLOWLIST: readonly string[];
export function buildPobEnv(base: Record<string,string>, overrides: Record<string,string>, secrets: Record<string,string>): Record<string,string>; // 仅透传 POB_* 白名单 + 显式注入；剔除未知；不回显
export function pobRuntimeDir(baseAppData: string, appName?: string): string; // Windows %APPDATA%\agent-poe1\pob-runtime

// src/core/redact.ts
export function redactSecrets(text: string, secrets: string[]): string; // 替换为 ***
export const SECRET_ENV_KEYS: readonly string[]; // POESESSID/POE_COOKIE/POE_CN_SESSID/POE_CN_COOKIE/...

// src/core/parsePobResult.ts
export function parsePobStdout(stdout: string, exitCode: number, stderr: string): PobResult;
export function classifyPobError(exitCode: number, stderr: string, stdout: string): PobErrorKind;

// src/core/runtimeDirs.ts
export function appDataDir(env: Record<string,string|undefined>, platform: Platform, home: string, appName?: string): string;

// src/core/PobSidecar.ts
export class PobSidecar {
  constructor(opts: { exePath: string; runner: ProcessRunner; env: Record<string,string>; runtimeDir: string; defaultTimeoutMs?: number; maxConcurrency?: number; secrets?: () => string[]; });
  discover(...args: Parameters<typeof discoverPob>): DiscoveredPob | null;
  async run<T = unknown>(command: string[], opts?: { timeoutMs?: number; signal?: AbortSignal; extraEnv?: Record<string,string> }): Promise<PobResult<T>>;
  async bootstrap(opts?: { fromDir?: string; noZh?: boolean; proxy?: string }): Promise<PobResult>;
  async status(): Promise<PobResult>;        // pob status --json
  async version(): Promise<PobResult<string>>; // pob --version
  async shutdownDaemon(): Promise<void>;      // best-effort clean shutdown
}
```

## 4. pob4agents 命令面（已对照仓库核实；本子项目只用到这些）

- `pob bootstrap [--from-dir P] [--no-zh] [--proxy URL]`；`pob status [--json]`；`pob --version`；`pob lang zh-CN|zh-TW|en`（或 `POB_LANG`）；
- 功能命令后接 `--json`；`pob _daemon`（隐藏子命令；`pob _daemon --help` smoke；pob 自动拉起持久 daemon；干净关停）；
- 环境：`POB_RUNTIME_DIR`、`POB_LANG`、`POB_PROXY`、`POB_GITHUB_MIRROR`、`POB_OFFLINE=1`、`POB_*`（**子项目 2 才引入** `POESESSID`/`POE_COOKIE`/`POE_CN_SESSID`/`POE_CN_COOKIE`）；
- **不**调用 `api.github.com`；**不**绕 Cloudflare；**不** `printenv`；不 silently `pob self-update`。

## 5. Windows 细节

`windowsHide`；无 shell；`spawn` 数组参数；路径 `path.win32`；UTF-8；含空格安全；`pob.exe`；per-user `%APPDATA%`/`%LOCALAPPDATA%`；不写 Program Files；不要求管理员/PowerShell；单实例；Electron `safeStorage`（子项目 2 用，本子项目预留接口）；electron-builder `nsis`+`portable`；签名可选；SHA256。

## 6. 安全

见 Section 1/3。额外：不读/打印环境变量明文；子进程 env 白名单；日志脱敏；renderer 不可见 secret；不把 secret 放命令行（Windows 进程列表可见）——**凭证只通过子进程 env 注入**（子项目 2）。

## 7. 许可与合规（诚实基线，非法律意见）

GPL-3.0-or-later；保留 pob4agents / PathOfBuilding / 上游署名；`THIRD_PARTY_NOTICES`；提供对应源码；不打包未授权数据；不闭源；`pob` 独立子进程 + arm's-length JSON（FSF 通常视为未合并），但一起分发 `pob.exe` 仍需随附其 GPL 源码/许可；PoE2 `pob2` 为 GPL-3.0-only，可选轨需双轨隔离且会收紧整体许可；**我不是律师**。

## 8. 测试

`node --test` + Node 24 TS 类型剥离；**纯 `src/core` 离线单测**；`ProcessRunner` 用 fake 实现，**不依赖真实 `pob.exe`**；覆盖发现顺序、参数构建、env 过滤/注入/脱敏、JSON 解析、错误分类、超时/取消、并发上限、干净关停、路径、Windows 行为；**若 `pob` 真机 smoke 需联网/引擎，单独标注**。

## 9. 非目标 / 诚实边界

- 易刷登录**不在本子项目**，且**我无法核实易刷实现**；
- 离线环境下**不 `npm install` / 不跑 Electron / 不跑真机 `pob`**；只交付**可运行的代码 + 可离线通过的核心测试**，并在联网机器上的命令；
- 本机访问 GitHub 超时；`pob bootstrap` 真正下载引擎需要网络或 `--from-dir`。
