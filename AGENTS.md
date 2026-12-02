# agent-poe1 · POE1 Agent — Agent 仓库指引（无痕切换开发 IDE 必读）

> 本文件给任何 agent / IDE（OpenCode、Claude Code、Codex、Cursor…）。`CLAUDE.md` 指向本文件。人类看 `README.md`。

## 项目一句话

Windows 10/11 x64 **Electron + TypeScript** 桌面应用壳，以 sidecar 方式驱动无头 PathOfBuilding CLI **`pob`**（[pob4agents](https://github.com/exilemoulei/pob4agents) PoE1 轨 `pob_cli`，GPL-3.0-or-later）。**复用 `pob` 的全部 PoE 逻辑，不重写**；我们只做 GUI + **登录/会话（易刷参考）** + 编排 + 安全收口 + Windows 打包。

## 名称 / 身份

- 仓库/包：`agent-poe1`；显示名 **POE1 Agent**；exe `agent-poe1.exe`；appId `com.agent-poe1.app`。
- 许可：**GPL-3.0-or-later**；上游署名 `THIRD_PARTY_NOTICES.md`；不闭源；不打包未授权数据。
- **建议的项目名称**已定为 `agent-poe1`。

## 当前状态（务必看）

- **子项目 1（进行中）**：应用壳 + pob sidecar。spec `docs/superpowers/specs/2026-11-30-agent-poe1-shell-design.md`；plan `docs/superpowers/plans/2026-11-30-agent-poe1-shell.md`。
- **整体进度**：`docs/PROGRESS.md`；**待办**：`docs/TODO.md`；**已知问题/漂移/待办**：`docs/KNOWN_ISSUES.md`；**无痕切换交接**：`docs/HANDOFF.md`；**文档总目录**：`docs/README.md`；**架构**：`docs/ARCHITECTURE.md`；**开发**：`docs/DEVELOPMENT.md`；**目录**：`docs/STRUCTURE.md`。
- 子项目总览：`docs/PROGRESS.md`（子项目 1–8）。当前只做子项目 1；**登录=子项目 2（易刷参考，本环境无法核实易刷具体实现）**；**构筑对比/缺口=子项目 3**；PoE1 优先，PoE2 `pob2`（GPL-3.0-only）可选轨。

## 技术栈

Node **24** + **TypeScript**（erasableSyntaxOnly；相对 import 带 `.ts`；`rewriteRelativeImportExtensions`）；Electron pinned；electron-builder `nsis`+`portable`；测试 `node --test "tests/core/**/*.test.ts"`（Node 24 TS 类型剥离）；**core 不依赖 Electron**；`ProcessRunner` 注入；无运行时第三方依赖（core）。

## 目录约定

```
src/core/     纯函数 + 可注入 ProcessRunner，离线单测，不 import electron
src/main/     Electron main：生命周期/单实例/IPC/safeStorage 预留/child_process
src/preload/  contextBridge 最小 API（不暴露 Node/secret/spawn）
src/renderer/ sandboxed 纯前端（html + js，不编译 TS）
tests/core/   node --test
docs/         文档；docs/superpowers/{specs,plans}
resources/pob/ 随包 sidecar（pob.exe + 许可；不提交二进制/未授权数据）
```

## 命令

```bash
npm install        # 需联网（离线环境不可用；有 Clash 代理用 http://127.0.0.1:7897 + ELECTRON_MIRROR；npm 11 可 npm approve-scripts electron）
npm test           # node --test "tests/core/**/*.test.ts"（真实运行）
npm run typecheck  # tsc --noEmit（需 node_modules）
npm run build      # tsc + 复制 renderer → dist
npm run start      # build + electron .
npm run dist:win   # electron-builder --win
```

门禁：`npm test` 全绿；`npm run typecheck`（联网环境）。TDD：**先写失败测试、看它失败、再写最小实现**（见 superpowers test-driven-development）。

## `pob` 命令面（已对照 pob4agents 仓库核实；勿臆造其它）

`pob bootstrap [--from-dir P][--no-zh][--proxy URL]`；`pob status --json`；`pob --version`；`pob lang zh-CN|zh-TW|en`；功能命令 `--json`；`pob _daemon`（隐藏；`_daemon --help` smoke；pob 自动拉起持久 daemon；干净关停）；`POB_RUNTIME_DIR/POB_LANG/POB_PROXY/POB_GITHUB_MIRROR/POB_OFFLINE`；子项目 2 才引入 `POESESSID/POE_COOKIE/POE_CN_SESSID/POE_CN_COOKIE`。**不** `api.github.com`、**不**绕 Cloudflare、**不** `printenv`、**不**静默 `pob self-update`、**不**爬榜。

## 安全硬红线（不可违反）

1. Electron `contextIsolation`+`sandbox`+`nodeIntegration:false`+CSP+preload 白名单。
2. `spawn(数组, 无 shell, windowsHide, UTF-8)`；超时/取消；并发上限；退出码映射；**不假装成功**。
3. **凭证只本机**；不进 renderer/日志/仓库/命令行；脱敏；仅经子进程 env 注入；不打印明文；不 `printenv`。
   - **通用大模型 API（可选，feature/llm-config）**：LLM API key 仅 main 进程持有；Electron `safeStorage` 加密落盘；不可用时仅内存不落明文；**不进 renderer/日志/命令行/URL/body/pob 子进程**（`LLM_API_KEY` 入 `SECRET_ENV_KEYS`）；无 `get-key` IPC；软件内「大模型 API 配置」入口；通用 OpenAI 兼容；仅用户主动触发、最小 ping、不自动发数据；不重写 pob PoE 逻辑。
4. **只读**；**不注入游戏客户端 / 不改内存 / 不模拟按键**；**交易只读**；**不绕 Cloudflare**；**不爬榜**。
5. **不打包未授权数据**（PobTools 1GB 等）；**不提交密钥/证书/cookie**；**不提交引擎二进制**；**不提交 `node_modules`/`dist`**。
6. **不调 `api.github.com`**；**不绕 Cloudflare**。
7. 单实例；退出干净关 `pob _daemon`；per-user `POB_RUNTIME_DIR`；不写 Program Files/仓库。

## 与用户/上层指令的关系

遵守用户直接指令 + 上层 `AGENTS.md`/policy。用户说「不用询问、直接执行」时不再停下问；但**不可逆/破坏性、安全敏感、越权副作用**仍应停。**不推送到远端除非被要求**；本项目用户已要求每节点同步到 `https://github.com/inyuo/agent-poe1.git`（见下）。

## Git 同步要求（用户硬性要求）

- **remote**：`origin` = `https://github.com/inyuo/agent-poe1.git`。
- **每完成一个节点**：提交 + **尝试推送**到 remote。**若网络不可达或无凭证，必须如实说明，不得声称已同步**。
- **已 `git branch -M main`；`main` tracking `origin/main`；本项目用户要求 `main`。**（此前 feature→main；不 force-push。）
- 不提交密钥/证书/cookie/未授权数据/引擎二进制/node_modules/dist。
- 不重写共享历史、不 force-push、不删用户工作。

## 文档维护要求（用户硬性要求）

每节点更新：`docs/TODO.md`（待办）、`docs/PROGRESS.md`（整体进度）、`docs/KNOWN_ISSUES.md`（**已知问题/文档漂移/已修复/诚实边界**）、相关 `docs/*`、`docs/HANDOFF.md`（无痕切换）、executing-plans ledger（`.superpowers/sdd/<plan>/progress.md`，git-ignored scratch）。

## 诚实边界

- **易刷**本地无法核实；参考 pob4agents 已验证登录态设计；不编造易刷细节。
- **网络因环境而异**：有的环境 github/npm 超时、离线；有的机器经 **Clash 代理 `http://127.0.0.1:7897`** 真实 `npm install/typecheck/build/dist:win/push/pull`；**不声称未运行的检查通过**；`node --test "tests/core/**/*.test.ts"` 真实运行；**`npm test` 当前 129/129**；仍未 `npm run start` 真机 GUI / `pob bootstrap` 真引擎 / `pob.exe` bundle / Windows 运行 / 签名（除非本会话已跑并记录）。
- **GPL**：我不是律师；发行前核对许可；不主张闭源。
