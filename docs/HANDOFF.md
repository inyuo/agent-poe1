# 无痕切换开发 IDE 交接（HANDOFF）

目标：换任意 IDE/agent，几秒看懂并续作。**先读 `AGENTS.md` + `docs/PROGRESS.md` + `docs/TODO.md` + 本文件 + spec/plan。**

## 你在哪

- 项目根：`agent-poe1/`（GPL-3.0-or-later；Electron+TS；Windows 目标）。
- **当前子项目**：1（应用壳 + pob sidecar）+ `pob4agents` safe integration + 登录 + 大模型 API 配置。**当前节点**：Task 1–13 done；`PobCliResolver`, `PobConnection`, `PobCapabilityCatalog`, `PobExecutePolicy`, `PobIntegration`, safe `pob:*`, `PoeSession`, `PoeApiClient`, `PoeAuthStore`, `poe:*`, `AgentProvider`, `AgentProviderClient`, `AgentProviderStore`, `agent-provider:*`, `登录`, `配置大模型 API`, actual `agent-provider:call`；**`npm test` 174/174**；**`npm run typecheck` + `npm run build` + `npm run start` + `git diff --check`**。**不声称 `pob4agents` `ALL`；不声称 `pob` ready；不声称真实模型 API smoke**。
- spec：`docs/superpowers/specs/2026-11-30-agent-poe1-shell-design.md`。
- plan：`docs/superpowers/plans/2026-11-30-agent-poe1-shell.md`（checkbox；**权威执行**）。
- 参考项目本体：`../pob4agents-main/`（pob4agents，**不要改它**）。
- ledger：`.superpowers/sdd/2026-11-30-agent-poe1-shell/progress.md`（git-ignored scratch）。

## Git / 同步

- **remote `origin`**：`https://github.com/inyuo/agent-poe1.git`。
- **feature 分支**：`feature/pob4agents-integration`（隔离 worktree；不在 main 上实现；不 force-push）。
- **每节点**：更新 docs → `git add -A` → `git commit` → **尝试 `git push origin <branch>`**。
- **本机 Clash Verge（mihomo）代理**：`git push` 需 `git config http.proxy http://127.0.0.1:7897 && git config https.proxy http://127.0.0.1:7897`（Clash Verge mixed 端口 7897；7890/7891 不通）。否则 `github.com:443` 超时。
- **分支**：主仓库 `main` tracking `origin/main`；当前隔离 worktree `/Users/jinyu/.local/share/opencode/worktree/71b05d/feature/pob4agents-integration` on `feature/pob4agents-integration`；推送 `origin feature/pob4agents-integration`；不 force-push；不在无检查时声称 `main` 已同步。
- **POB 代理**（`pob` 引擎下载，和 `git` 代理不同）：`POB_PROXY` / `pob bootstrap --proxy` / `POB_GITHUB_MIRROR`.
- 不 force-push、不重写共享历史、不提交密钥/证书/cookie/未授权数据/引擎二进制/node_modules/dist。

## 已做到哪（Task 1–13 状态见 plan checkbox）

- Task 1 脚手架 + 配置 + GPL + 署名 + docs。
- Task 2 `types.ts` + `errors.ts classifyPobError`（`npm test` 15/15）。**待 Task 3…**。

## 精确下一步

1. `cd /Users/jinyu/.local/share/opencode/worktree/71b05d/feature/pob4agents-integration`
2. `npm test`; `npm run typecheck`; `npm run build`; `npm run start`.
3. 当前 `pob` `POB_NOT_ON_PATH`; `POB_EXE` unset; `resources/pob` no `pob`/`pob.exe`; `pob4agents` not bundled; **真实 `pob bootstrap` / `pob status` / `pob help --json` smoke 是下一步**。
4. `pob4agents` `ALL` 未完成；`PobSidecar` secrets 为空；`PoeAuthStore` session 不自动注入 `pob`; `PobExecutePolicy` no `--apply`; no trade write; no `pob self-update`.
5. `AgentProvider` actual `agent-provider:call`; default `openai-compatible` + `https://api-inference.modelscope.cn/v1` + `deepseek-ai/DeepSeek-V4-Pro-0813` + `stream=true`; **no default API key**; use `safeStorage`; no key renderer/logs/args/repo/`pob`; rotate any key pasted in chat.
6. 真实 PoE 登录 smoke + 真实模型 provider smoke + `BuildSnapshot/BuildDiff/PriceEstimate` + `pob4agents` `ALL` 仍待。

## 运行 / 检查

```bash
npm install          # 需联网
npm test             # node --test tests/core（离线可跑，真实）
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
- **离线诚实**：不声称未运行的检查通过。**现经 Clash 代理已真实 `npm install` + `npm run typecheck` + `npm run build` + `npm run dist:win`（`dist-installer`）+ `git push`**；旧基线 `npm test` 106/106。**本轮 `npm test` 174/174 + `npm run typecheck` + `npm run build` + `npm run start` + `git diff --check`**；仍未 `pob bootstrap` 真引擎、`pob` `POB_NOT_ON_PATH`、`pob.exe` bundle、Windows `dist:win`、Windows 运行、真实 PoE 登录 smoke、真实模型 API smoke、`pob4agents` `ALL`。
- **GPL**：不闭源；不打包未授权数据；不把 pob2(GPL-3.0-only) 混入 pob1 许可；我不是律师。

## 文档索引

`docs/README.md`。AGENTS/CLAUDE/README/THIRD_PARTY + docs/{TODO,PROGRESS,HANDOFF,ARCHITECTURE,DEVELOPMENT,STRUCTURE,README} + docs/superpowers/{specs,plans}。
