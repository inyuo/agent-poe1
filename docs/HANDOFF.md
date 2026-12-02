# 无痕切换开发 IDE 交接（HANDOFF）

目标：换任意 IDE/agent，几秒看懂并续作。**先读 `AGENTS.md` + `docs/PROGRESS.md` + `docs/TODO.md` + 本文件 + spec/plan。**

## 你在哪

- 项目根：`agent-poe1/`（GPL-3.0-or-later；Electron+TS；Windows 目标）。
- **当前子项目**：1（应用壳 + pob sidecar）+ 附加 `feature/llm-config`（通用大模型 API 配置）。**当前节点**：Task 1–12 done + Task13（Electron）code+syntax；**`npm test` 129/129**（子项目1 基线 106 + LLM 23）；**最终整分支 review：With fixes（无 Critical；Important#1–#6 已 TDD 修复；minors deferred）**；**真机 `npm run start` GUI / 真实 `safeStorage` / 真实 `pob` / 真实 provider / 签名 未验证**（本会话 typecheck+build+dist:win+push 已通过）。**已知问题/文档漂移/待办见 `docs/KNOWN_ISSUES.md`。**

**2026-12-02 同步**：经 Clash `127.0.0.1:7897` `git fetch`+`merge origin/main`（`origin/main` `15ded92→69b87b0`：应用菜单 + CSP `frame-ancestors` header + 诚实 no-AI + docs）；合并冲突已解决；`menu.ts` no-AI 与 `feature/llm-config` LLM 配置措辞对齐；typecheck + **129/129** + `dist:win` 通过；**`origin/feature/pob4agents-integration` `b53858d`（pob4agents + PoE 登录 + model provider）未合并，需单独评审**；提交 + 推送 `feature/llm-config`（经代理）。
- spec：`docs/superpowers/specs/2026-11-30-agent-poe1-shell-design.md`。
- plan：`docs/superpowers/plans/2026-11-30-agent-poe1-shell.md`（checkbox；**权威执行**）。
- 参考项目本体：`../pob4agents-main/`（pob4agents，**不要改它**）。
- ledger：`.superpowers/sdd/2026-11-30-agent-poe1-shell/progress.md`（git-ignored scratch）。

## Git / 同步

- **remote `origin`**：`https://github.com/inyuo/agent-poe1.git`。
- **feature 分支**：不在 main 上实现；**当前 `feature/llm-config`**（历史 `feature/agent-poe1-shell`；`main` 已同步 origin/main）。**本环境 PowerShell：`&&` 不支持，用 `;`；`git config` 代理设置分两条。**
- **每节点**：更新 docs → `git add -A` → `git commit` → **尝试 `git push origin <branch>`**。
- **本机 Clash Verge（mihomo）代理**：`git push` 需 `git config http.proxy http://127.0.0.1:7897 && git config https.proxy http://127.0.0.1:7897`（Clash Verge mixed 端口 7897；7890/7891 不通）。否则 `github.com:443` 超时。
- **分支**：已 `git branch -M main` → **`main`**；tracking `origin/main`；`git push -u origin main` 已成功（`HEAD==origin/main`）。
- **POB 代理**（`pob` 引擎下载，和 `git` 代理不同）：`POB_PROXY` / `pob bootstrap --proxy` / `POB_GITHUB_MIRROR`.
- 不 force-push、不重写共享历史、不提交密钥/证书/cookie/未授权数据/引擎二进制/node_modules/dist。

## 已做到哪（Task 1–13 状态见 plan checkbox）

- Task 1 脚手架 + 配置 + GPL + 署名 + docs。
- Task 2 `types.ts` + `errors.ts classifyPobError`；**Task 3 `discoverPob`；Task 4 `pobArgs`；Task 5 `pobEnv`；Task 6 `redact`；Task 7 `runtimeDirs`；Task 8 `parsePobResult`；Task 9 `ProcessRunner`；Task 10 `PobSidecar.run`；Task 11 lifecycle；Task 12 `nodeProcessRunner`；Task 13 Electron main/preload/renderer/IPC/单实例/safeStorage/stopPobDaemon**；**附加 `feature/llm-config` 通用大模型 API 配置**。**当前 `npm test` 129/129。**（历史 `15/15`、`94/94`、`106/106` 已过期。）

## 精确下一步

1. `cd agent-poe1`；`git checkout feature/llm-config`。
2. 先读 `docs/KNOWN_ISSUES.md`（**已知问题/文档漂移/待办/诚实边界**）+ `docs/TODO.md` + `docs/PROGRESS.md`。
3. **真机验证**（本会话未做）：Node 24 联网机器 `npm install; npm run typecheck; npm test; npm run build; npm run start`（Windows PowerShell 用 `;`，不支持 `&&`）；`pob bootstrap; pob status`；`npm run dist:win`（签名 `CSC_*`）；**真实 safeStorage / 真实 provider**；每节点 `git add -A; git commit; git push origin feature/llm-config`。
4. 后续子项目 2→8 见 `docs/TODO.md`（子项目 2 **易刷参考、本环境无法核实易刷、不编造**）。

## 运行 / 检查

```bash
npm install          # 需联网
npm test             # node --test "tests/core/**/*.test.ts"（离线可跑，真实）
npm run typecheck    # tsc --noEmit（需 node_modules）
npm run build        # tsc + 复制 renderer
npm run start        # + electron .
npm run dist:win     # + electron-builder --win
# pob: pob bootstrap ; pob status --json ; pob --version （需 pob4agents + 网络/引擎或 --from-dir）
```

## 关键设计

Electron 三进程 + `pob.exe` sidecar；core 纯函数 + `ProcessRunner` 注入；`spawn(数组,无 shell,windowsHide,UTF-8)`；`--json`；`PobResult/PobErrorKind`；env `POB_*` 白名单；secret 脱敏；per-user `POB_RUNTIME_DIR`；单实例；干净关 `pob _daemon`；只读；不注入客户端；不绕 Cloudflare；不调 api.github.com；不爬榜；不静默 self-update；不打包未授权数据。详见 `docs/ARCHITECTURE.md`。

## 关键 Rulings（用户已拍板 + 我补充）

- 形态：Windows 桌面 + 复用 pob；路线 A Electron+TS+sidecar；MVP+分期；PoE1；GPL-3.0-or-later。
- 名称：**agent-poe1**。
- **不再询问、直接执行**（用户）；但不可逆/破坏性/安全敏感仍应停。
- **不在 main 上实现**；（早前选 feature 分支代替独立 worktree；现已改为 feature 分支 + 远端同步）。
- **每节点同步 remote + 更新文档/待办/进度 + 无痕切换**（用户硬性要求）。
- **易刷登录无法核实**；参考 pob4agents 登录态；不编造。
- **离线诚实**：不声称未运行的检查通过。**现经 Clash 代理已真实 `npm install` + `npm run typecheck` + `npm run build` + `npm run dist:win`（`dist-installer`）+ `git push`**；仍未 `npm run start` 真机 GUI、`pob bootstrap` 真引擎、`pob.exe` bundle、Windows 运行。`npm test` 106/106。
- **GPL**：不闭源；不打包未授权数据；不把 pob2(GPL-3.0-only) 混入 pob1 许可；我不是律师。

## 附加节点：通用大模型 API 配置（feature/llm-config，可选默认关闭）

- **需求**：提供 exe 直接打开；如使用大模型调用，须支持**通用大模型 API 配置** + **软件内配置入口**。本应用本身不调用大模型；实现为**可选、默认关闭**的通用 OpenAI 兼容 API 配置。
- **当前状态**：子项目 1 之上增量；`npm test` **129/129**；typecheck/build/dist:win 通过；exe 产物 `dist-installer/POE1 Agent-0.1.0-x64.exe`（NSIS per-user）+ `...-portable.exe` + `win-unpacked/POE1 Agent.exe`；**真机 GUI/safeStorage/真实 provider 未验证**。
- **HTTP 401 `invalid_api_key` 排查**（界面 `❌ HTTP 401…missing or invalid API key`）：非本软件崩溃；服务端拒绝鉴权。常见：① 没保存就测（**已修复：点“测试连接”先保存当前表单再测**）② key 首尾空白/换行（**已修复：`trim()`**）③ key 与 Base URL/服务商/环境不匹配 ④ Base URL 前缀不对（含 `/v1` 等；只拼 `/chat/completions`）⑤ **Azure OpenAI 用 `api-key` header+`api-version`，当前固定 `Authorization: Bearer` 通用 OpenAI 兼容，不直接兼容**（需网关或后续 `apiStyle`）⑥ key 失效/无余额/无 model 权限 ⑦ `safeStorage` 不可用→key 仅内存重启需重填；`hasApiKey=false` 未存到。**401 不吞、不伪装成功；key 脱敏、不进日志/命令行/pob。**
- **exe**：见 `docs/` + `npm run dist:win`；未签名（SmartScreen）；per-user 不需管理员；本环境经 npmmirror `ELECTRON_MIRROR`/`ELECTRON_BUILDER_BINARIES_MIRROR`。
- **架构**：`src/core/llmConfig.ts` + `src/core/llmConfigStore.ts` + `src/main/llmConfigStore.ts` + `src/main/llmClient.ts` + `src/main/llmIpc.ts`；preload `llmGetConfig/llmSetConfig/llmClearApiKey/llmTest`；renderer「大模型 API 配置」面板；`LLM_API_KEY` 入 `SECRET_ENV_KEYS`。
- **安全**：API key 仅 main；Electron `safeStorage` 加密落盘；不可用→仅内存不落明文；不进 renderer/日志/命令行/URL/body；无 get-key IPC；只 `Authorization` header；baseUrl http/https 无 userinfo/hash；错误脱敏；不自动发数据；IPC 白名单 sanitize；per-user `<userData>/llm`。
- **配置入口**：应用窗口「大模型 API 配置」：启用、Base URL、Model、API Key（password，不回填）、保存/清除 key/测试连接。
- **分支**：`feature/llm-config`（不在 main 实现）；每节点更新 docs + commit + 尝试 push；本环境 GitHub 连通/凭证未验证，不声称已同步。

## 文档索引

`docs/README.md`。AGENTS/CLAUDE/README/THIRD_PARTY + docs/{TODO,PROGRESS,HANDOFF,ARCHITECTURE,DEVELOPMENT,STRUCTURE,README} + docs/superpowers/{specs,plans}。
