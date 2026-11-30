# agent-poe1 子项目 1：应用壳 + pob sidecar 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 Windows 10/11 x64 上交付一个 GPL-3.0-or-later 的 Electron + TypeScript 桌面应用壳，能发现/初始化 `pob`、以安全方式调用 `pob ... --json`、管理 `pob _daemon`、做安全收口并可打包；核心逻辑纯函数化并离线单测。

**Architecture:** Electron 三进程（renderer sandboxed / preload contextBridge / main）+ `pob.exe` sidecar；`src/core/` 不依赖 Electron、纯函数 + 可注入 `ProcessRunner`；`src/main/` 负责 `child_process`、单实例、`safeStorage` 预留、IPC；main 用 `spawn(数组,无 shell,windowsHide,UTF-8)`；per-user `POB_RUNTIME_DIR`；凭证只经子进程 env 注入并脱敏。

**Tech Stack:** Node 24 + TypeScript；Electron（pinned，electron-builder `nsis`+`portable`）；**pob4agents PoE1 `pob`（pinned，GPL-3.0-or-later，sidecar `pob.exe`）**；测试 `node --test`（Node 24 TS 类型剥离）；无运行时第三方依赖（core）。

**Spec:** `docs/superpowers/specs/2026-11-30-agent-poe1-shell-design.md`

## Global Constraints

- **平台**：Windows 10/11 x64；Electron 自带 Chromium/Node；per-user 安装；**不要求管理员**；不写 Program Files/仓库；**不用 shell**；**`windowsHide`**；路径 `path.win32`；UTF-8；不假设 symlink/Unix；不要求运行时 PowerShell；**单实例**；不静默 `pob self-update`；**版本锁定**（Electron + pob4agents pinned，`pob` 自锁 LuaJIT）。
- **复用 pob4agents PoE1 `pob`**（pinned），不重写 PoE 逻辑；命令面 `pob bootstrap [--from-dir][--no-zh][--proxy]`、`pob status --json`、`pob --version`、`pob lang`、功能命令 `--json`、`pob _daemon`、干净关停。
- **环境**：仅透传 `POB_*` 白名单 + 显式注入；`POB_RUNTIME_DIR` per-user；`POB_LANG`；`POB_PROXY`；`POB_GITHUB_MIRROR`；`POB_OFFLINE=1`；**不 `printenv`**；**不读/打印明文**。
- **安全**：`contextIsolation`+`sandbox`+`nodeIntegration:false`+CSP+preload 白名单；**凭证不进 renderer/日志/仓库/命令行**（本子项目不含登录；secret 只经子进程 env 注入）；脱敏；**只读**；**不注入客户端/不改内存/不模拟按键**；**不绕 Cloudflare**；**不调 `api.github.com`**；**不爬榜**；交易只读。
- **许可**：**GPL-3.0-or-later**；保留 pob4agents/PathOfBuilding/上游署名；`THIRD_PARTY_NOTICES`；提供对应源码；**不打包未授权数据**；不闭源；**PoE1 轨**；（可选 PoE2 `pob2` GPL-3.0-only 会收紧整体许可，本期不做）。
- **测试**：`node --test`；core 离线；fake `ProcessRunner`；不依赖真实 `pob.exe`；真机 smoke 单独标注；**不声称未运行的检查通过**。
- **Node 24** TS：仅 erasable types；相对 import 带 `.ts` 扩展名；`type`-only import。

## Review Focus

（spec 隐含但未必有任务测试的 5 个最易翻车点；每条都已加测试到责任任务）

1. **secret 泄漏**：子进程 env 不回显；日志/错误 `stderr` 脱敏 `POESESSID` 等；renderer 不可见；不进命令行参数。（Task 5/6/10/12）
2. **`pob` 非零退出 / 输出不是 JSON**：映射 `PobErrorKind`；不假装成功；保留 stderr；`invalid-json` 与 `nonzero-exit` 区分；`auth-required`/`rate-limited`/`cloudflare` 分类。（Task 2/8/10）
3. **Windows 路径与空格**：`pob.exe` 发现；per-user dir；含空格路径安全；无 shell；UTF-8；`windowsHide`；CRLF 无关。（Task 3/7/10/12）
4. **daemon 孤儿 / 并发**：app 退出干净关停；单实例；并发上限；不重复拉起；`POB_RUNTIME_DIR` 隔离。（Task 10/11/12）
5. **离线 / 无 `pob.exe` / 未 bootstrap**：发现返回 null；`not-found`；`not-bootstrapped`；`POB_OFFLINE=1`；`--from-dir`；不静默联网升级；不把未跑的检查说成通过。（Task 3/10/11）

---

## File Structure

```
agent-poe1/
├── package.json                 # name agent-poe1, GPL-3.0-or-later, scripts, electron-builder, pinned
├── tsconfig.json
├── .gitignore
├── LICENSE                      # GPL-3.0 原文（已从 pob4agents-main 复制）
├── THIRD_PARTY_NOTICES.md
├── README.md
├── AGENTS.md                    # 给 agent 的仓库说明 + 红线
├── electron-builder.yml         # nsis + portable + extraResources + signing 预留
├── src/
│   ├── core/                    # 纯函数，无 Electron，可离线测试
│   │   ├── types.ts
│   │   ├── errors.ts            # classifyPobError
│   │   ├── discoverPob.ts
│   │   ├── pobArgs.ts
│   │   ├── pobEnv.ts
│   │   ├── redact.ts
│   │   ├── runtimeDirs.ts
│   │   ├── parsePobResult.ts
│   │   ├── ProcessRunner.ts     # 接口
│   │   └── PobSidecar.ts
│   ├── main/
│   │   ├── index.ts             # Electron main：生命周期/单实例/窗口/IPC
│   │   ├── ipc.ts               # 受控 IPC handler
│   │   ├── safeStorage.ts       # Electron safeStorage 预留（子项目2用）
│   │   └── nodeProcessRunner.ts # child_process 实现
│   ├── preload/
│   │   └── index.ts             # contextBridge 最小 API
│   └── renderer/
│       ├── index.html
│       └── renderer.ts          # 最小状态页：pob status
└── tests/core/*.test.ts         # node --test
```

---

### Task 1: 项目脚手架 + 配置 + 许可/署名

**Files:** Create `package.json`, `tsconfig.json`, `.gitignore`, `THIRD_PARTY_NOTICES.md`, `README.md`, `AGENTS.md`, `electron-builder.yml`, `src/` `tests/` 占位。(LICENSE 已复制)
**Interfaces:** Produces: npm scripts `test`, `typecheck`, `start`, `build`, `dist:win`; `build` electron-builder 配置。

- [ ] **Step 1:** 写 `package.json`：`name=agent-poe1`、`version=0.1.0`、`private`、`type=module`、`license=GPL-3.0-or-later`、`engines.node>=24`、`scripts`（`test`=`node --test tests/core`、`typecheck`=`tsc --noEmit`、`start`=`electron .`、`build`=`electron-vite`/tsc…本子项目用 `tsc` + `electron-builder`、`dist:win`=`electron-builder --win`）、pinned `devDependencies`（electron、electron-builder、typescript）。**不**加运行时第三方依赖。
- [ ] **Step 2:** `tsconfig.json`：`module=nodenext`、`moduleResolution=nodenext`、`strict`、`noEmit`、`erasableSyntaxOnly`、`verbatimModuleSyntax`、`target=ES2023`、`lib`、`types`。
- [ ] **Step 3:** `.gitignore`（node_modules、dist、out、`*.local`、`**/pob-runtime`、secrets、`.env`、`*.log`）。
- [ ] **Step 4:** `THIRD_PARTY_NOTICES.md` + `README.md`（装/跑/打包 Windows + GPL + `pob bootstrap` + 安全 + 非目标）+ `AGENTS.md`（红线 + 门禁 `node --test tests/core`）+ `electron-builder.yml`（`appId`、`productName=POE1 Agent`、`win.target=[nsis,portable]`、`nsis.perMachine=false`、`extraResources`（pob.exe+许可）、signing 预留 `CSC_*`、不打包未授权数据、GPL）。
- [ ] **Step 5:** `node --test tests/core` 空跑通过。
- [ ] **Step 6:** `git add -A && git commit -m "chore: scaffold agent-poe1 electron+ts app, GPL-3.0-or-later"`。

### Task 2: `src/core/types.ts` + `src/core/errors.ts`（`PobErrorKind` + `classifyPobError`）

**Files:** Create `src/core/types.ts`, `src/core/errors.ts`; Test `tests/core/errors.test.ts`.
**Interfaces:** Produces `Platform`, `DiscoveredPob`, `PobResult`, `PobError`, `PobErrorKind`, `classifyPobError(exitCode, stderr, stdout): PobErrorKind`。

- [ ] **Step 1: 写失败测试** `errors.test.ts`：`classifyPobError(0,'','')==='unknown'`；非零→`nonzero-exit`；stderr 含 `429|rate limit|Retry-After`→`rate-limited`；`401|403`→`auth-required`；`Cloudflare`/`cf_clearance`→`cloudflare`；`not bootstrapped|bootstrap|engine`（需 bootstrap 文案）→`not-bootstrapped`；spawn `ENOENT`→`not-found`（传 flag）。**先跑 fail。**
- [ ] **Step 2:** `node --test tests/core/errors.test.ts` 失败。
- [ ] **Step 3:** 实现 `classifyPobError`；`types.ts` 纯类型。
- [ ] **Step 4:** 测试通过。
- [ ] **Step 5:** commit。

### Task 3: `src/core/discoverPob.ts`

**Files:** Create `src/core/discoverPob.ts`; Test `tests/core/discoverPob.test.ts`.
**Interfaces:** Produces `discoverPob(opts): DiscoveredPob | null`（顺序 bundled→path→known-location；Windows `exeNames=['pob.exe','pob']`；POSIX `['pob']`；`exists` 注入；`platform`）。

- [ ] **Step 1:** 测试：bundled 优先；其次 PATH；其次 known；都不存在→null；Windows 用 `pob.exe`；路径 join 正确；POSIX 跳过 `.exe`。
- [ ] **Step 2:** fail → 实现 → pass → commit。

### Task 4: `src/core/pobArgs.ts`

**Files:** Create `src/core/pobArgs.ts`; Test `tests/core/pobArgs.test.ts`.
**Interfaces:** Produces `buildPobArgs(command: string[], opts?): string[]`；`buildBootstrapArgs(opts?): string[]`；`PoB_FEATURE_JSON=true`。

- [ ] **Step 1:** 测试：feature 命令追加 `--json`；`pob --version`/`pob bootstrap` 不加 `--json`（按 pob4agents）；`bootstrap --from-dir/--no-zh/--proxy`；不改原数组；无 shell 注入（参数原样数组，不拼字符串）；含空格参数保留为单元素。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 5: `src/core/pobEnv.ts`（白名单 + 注入）

**Files:** Create `src/core/pobEnv.ts`; Test `tests/core/pobEnv.test.ts`.
**Interfaces:** Produces `POB_ENV_ALLOWLIST`, `buildPobEnv(base, overrides, secrets)`, `pobRuntimeDir(baseAppData, appName='agent-poe1')`。

- [ ] **Step 1:** 测试：仅保留 `POB_*` 白名单（`POB_LANG/POB_PROXY/POB_GITHUB_MIRROR/POB_OFFLINE/POB_RUNTIME_DIR`）+ 系统必需最小（PATH/SYSTEMROOT/COMSPEC/TEMP…Windows）+ 显式 `overrides`；**剔除未知变量**；**剔除/不回显 secret**（`POESESSID` 等不自动透传，仅经 `secrets` 显式注入，且不进返回日志）；`POB_RUNTIME_DIR` 设为 per-user；overrides 不能覆盖禁用项。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 6: `src/core/redact.ts`

**Files:** Create `src/core/redact.ts`; Test `tests/core/redact.test.ts`.
**Interfaces:** Produces `SECRET_ENV_KEYS`, `redactSecrets(text, secrets)`, `redactEnv(record)`。

- [ ] **Step 1:** 测试：把 `POESESSID=...`、`POE_COOKIE`、`POE_CN_SESSID`、`POE_CN_COOKIE`、传入 secret 值替换为 `***`；stderr 脱敏；`redactEnv` 值替换；不改原对象；secret 为空串忽略。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 7: `src/core/runtimeDirs.ts`

**Files:** Create `src/core/runtimeDirs.ts`; Test `tests/core/runtimeDirs.test.ts`.
**Interfaces:** Produces `appDataDir(env, platform, home, appName='agent-poe1')`, `localAppDataDir(...)`, `pobRuntimeDir(...)`。

- [ ] **Step 1:** 测试 Windows：`%APPDATA%`→`%APPDATA%/agent-poe1`、`%LOCALAPPDATA%`、`POB_RUNTIME_DIR=...\pob-runtime`；fallback `~/AppData/Roaming`；不写 Program Files；`path.win32`；POSIX 也可用。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 8: `src/core/parsePobResult.ts`

**Files:** Create `src/core/parsePobResult.ts`; Test `tests/core/parsePobResult.test.ts`.
**Interfaces:** Produces `parsePobStdout(stdout, exitCode, stderr): PobResult`。

- [ ] **Step 1:** 测试：exit 0 + 合法 JSON→`ok`+data；exit 0 + 空→ok data undefined？（按 pob：部分命令无 JSON → 原样）；exit≠0→`ok=false`+`classifyPobError`；**stdout 非 JSON**→`invalid-json`（exit 0 也算不可信）；JSON 前后有噪声→尝试提取（保守）；UTF-8；stderr 脱敏放 `error.stderr`（需传 secrets，默认空）。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 9: `src/core/ProcessRunner.ts` 接口

**Files:** Create `src/core/ProcessRunner.ts`. No test（纯类型）；由 Task 10 fake 覆盖。

### Task 10: `src/core/PobSidecar.ts`（`run` + env + 超时/取消 + 并发 + 脱敏）

**Files:** Create `src/core/PobSidecar.ts`; Test `tests/core/PobSidecar.test.ts`.
**Interfaces:** Produces `PobSidecar`；`run(command, opts)`；`concurrency` 信号量；`timeoutMs`→kill→`timeout`；`AbortSignal`→kill→`cancelled`；**spawn 抛错→`spawn-error`**；**ENOENT→`not-found`**；`runner.spawn` 收到**数组 + 无 shell + windowsHide + 注入 env**；secret 不出现在 args；stdout/stderr 脱敏；结果 `PobResult`。
**Fake:** tests 用 `FakeProcessRunner`（可编程 stdout/stderr/exit/signal/delay/throw）。

- [ ] **Step 1:** 测试（fake runner）上述全部 + `maxConcurrency`（并发不超限）+ `--json` 透传 + `extraEnv` 合并 + secret 不进 args/不回显。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 11: `PobSidecar` bootstrap/status/version/shutdownDaemon

**Files:** Modify `src/core/PobSidecar.ts`; Test 增补 `tests/core/PobSidecar.lifecycle.test.ts`.
**Interfaces:** `bootstrap(opts?)`, `status()`, `version()`, `shutdownDaemon()`, `lang(locale)`；`bootstrap` 用 `buildBootstrapArgs`；`status`=`pob status --json`；`version`=`pob --version`；`shutdownDaemon` best-effort（`pob _daemon` 关停命令 / kill 子进程，**不抛**）；`POB_RUNTIME_DIR` 传入；`POB_OFFLINE=1` 透传。

- [ ] **Step 1:** 测试 fake：bootstrap args；status JSON 解析；version 字符串；shutdown 不抛且清理；not-bootstrapped 分类；offline/fromDir 透传。
- [ ] **Step 2:** fail→impl→pass→commit。

### Task 12: `src/main/nodeProcessRunner.ts`（真 `child_process`）

**Files:** Create `src/main/nodeProcessRunner.ts`. 无离线单测（依赖真实 spawn；标注真机 smoke）。

- [ ] **Step 1:** 实现 `ProcessRunner`：`spawn(command,args,{env,cwd,windowsHide:true})`；**`shell:false`**；UTF-8；`stdio:['ignore','pipe','pipe']`；返回 `SpawnedProcess`。
- [ ] **Step 2:** `node --check` 语法；commit。真机 `pob` smoke 标注需联网/引擎。

### Task 13: Electron main + preload + renderer + IPC + 单实例 + safeStorage 预留

**Files:** Create `src/main/index.ts`, `src/main/ipc.ts`, `src/main/safeStorage.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/renderer.ts`.
**Interfaces:** preload 暴露 `window.agentPoe1.status()`, `window.agentPoe1.version()`, `window.agentPoe1.bootstrap(opts?)`（**不暴露 secret/spawn/Node**）；main 单实例 `requestSingleInstanceLock`；`contextIsolation`+`sandbox`+`nodeIntegration:false`+CSP；构造 `PobSidecar`（发现 + per-user `POB_RUNTIME_DIR` + `secrets` 空 + 不注入 PoE 凭证）；app `will-quit`/`before-quit`→`shutdownDaemon()`；IPC `ipcMain.handle` 白名单 + 输入校验；`safeStorage` 预留（`isEncryptionAvailable`，**本子项目不存凭证**）。

- [ ] **Step 1:** 写文件（Electron 需 `npm install` 后才能 `tsc`/运行）；**`node --check` 语法**；**不声称离线已运行**。
- [ ] **Step 2:** 联网机器：`npm install && npm run typecheck && npm run start`；`pob bootstrap`；`pob status`；然后 `npm run dist:win`。commit。

---

## 执行交接

**Plan complete and saved to `docs/superpowers/plans/2026-11-30-agent-poe1-shell.md`.** 

**本环境说明**：本机**访问 GitHub/npm 超时**，`npm install`（electron/electron-builder/typescript）与真机 `pob` smoke **无法在此离线环境运行**。因此：**Task 1–11 的 `src/core` 纯逻辑用 `node --test` 在 Node 24 上真实运行并通过**；**Task 12/13（Electron 胶水 + 打包）交付代码 + `node --check` 语法校验，真实 `npm install/typecheck/start/dist` 命令留待联网机器**；**不声称未运行的检查通过**。

**本会话执行方式**：你已要求「不用询问、直接执行」，不再单独询问执行方式；按 **Native / executing-plans** 在本会话逐任务实现。如需改用 **subagent-driven-development**（每任务 fresh subagent + reviewer），随时说。

**自检**：见各任务测试；Review Focus 5 条均有责任任务测试；类型/签名跨任务一致；计划长度与 spec 成比例。
