# 整体项目进度（PROGRESS）

最近更新：2026-12-02

## 当前节点

**子项目 1 shell 已完成；新增 `pob4agents` safe integration + 登录 + 大模型 API 配置。**
本轮 `npm test` **174/174**；`npm run typecheck` passed；`npm run build` passed；`npm run start` Electron started；`git diff --check` passed。**不声称 `pob4agents` `ALL` 完成；不声称真实 `pob` ready；不声称真实模型 API 远程调用已 smoke；不声称 Windows `dist:win` / signing / `pob.exe` bundle。**

新增：

- `PobCliResolver` / `PobConnection` / `PobCapabilityCatalog` / `PobExecutePolicy` / `PobIntegration` / safe `pob:*` IPC。
- `pob4agents` `ALL` scope selected but **not fully migrated**；no `pob2`; no `--apply`; no trade write; no `pob self-update`.
- `PoeSession` / `PoeApiClient` / `PoeAuthStore` / `poe:*` / `登录` UI；raw no-`pob` PoE profile + `get-items/get-passive-skills`; `safeStorage`; no secret renderer; no `pob` secret injection yet.
- `AgentProvider` / `AgentProviderClient` / `AgentProviderStore` / `agent-provider:*` / `配置大模型 API` UI；**actual `agent-provider:call`**; OpenAI-compatible + Anthropic + custom; streaming; no key output; no `pob` forwarding.
- 默认 `openai-compatible` + `https://api-inference.modelscope.cn/v1` + `deepseek-ai/DeepSeek-V4-Pro-0813` + `stream=true`; **no default API key**.
- 已纳入用户长期指令：每节点同步 `https://github.com/inyuo/agent-poe1.git` + 更新待办/进度/文档 + 无痕切换 IDE。

**仍未** `pob bootstrap` 真引擎 / `pob` `POB_NOT_ON_PATH` / `pob4agents` `pob` bundle / `pob status ready` / `BuildDiff` / `PriceEstimate` / real PoE login smoke / real model smoke / Windows `dist:win` / 代码签名。

## 子项目总览

| # | 子项目 | 状态 |
|---|---|---|
| 1 | 应用壳 + pob sidecar（Windows Electron + `pob` + 安全 + 打包） | 基本完成（Task 1–13；最终 review With fixes；`dist:win` 真实；见 `docs/superpowers/plans/2026-11-30-agent-poe1-shell.md`） |
| 2 | 登录与会话（**易刷参考** + pob4agents 登录态；POESESSID/POE_COOKIE/POE_CN_*；安全存储；只读） | 进行中；`PoeSession` + `PoeApiClient` + `safeStorage` + `登录` UI + raw no-`pob` read-only；`PobSidecar` secret injection + 真实 smoke 未完成；**本环境无法核实易刷具体实现** |
| 3 | 构筑导入 + `pob compare` 三基线 + 缺口 + `pob weights` | 未开始 |
| 4 | 天赋树 `pob tree *` | 未开始 |
| 5 | 市集 `pob trade` + `pob trade plan` | 未开始 |
| 6 | 永恒珠宝 + `pob map-regex` + 离线数据/查价 | 未开始 |
| 7 | Agent Skill / agent 接口 | 未开始（可选） |
| 8 | PoE2 `pob2` 轨 | 未开始（可选；GPL-3.0-only 收紧） |

范围决策：**MVP 一期 + 分期**；PoE1 优先；GPL-3.0-or-later；PoE1 轨 pob4agents。详见 `docs/TODO.md`。

## 已完成证据

- **brainstorming** → architectural；用户定：**Windows 桌面应用 + 复用 pob**；路线 **A Electron + TS + pob sidecar**；**MVP+分期**；**不再询问、直接执行**；建议名 **agent-poe1**。
- **writing-plans**：spec + plan 落盘（`docs/superpowers/`），self-review。
- **executing-plans + test-driven-development** 已加载；**using-git-worktrees** 已检查隔离；**Native/executing-plans**。
- 项目 `agent-poe1/` `git init`；**复制 GPL-3.0 LICENSE**；脚手架 package.json/tsconfig×2/electron-builder/.gitignore/scripts。
- 文档：AGENTS/CLAUDE/README/THIRD_PARTY + docs/* + docs/superpowers/*。
- 用户指令已纳入：**remote inyuo/agent-poe1 + 每节点同步 + 待办/进度/文档及时更新 + 无痕切换 IDE 文档**。
- **2026-12-02 `pob4agents` safe integration**：`docs/superpowers/plans/2026-12-02-agent-poe1-pob4agents-integration.md`；`PobCliResolver`, `PobConnection`, `PobCapabilityCatalog`, `PobExecutePolicy`, `PobIntegration`, `PoeSession`, `PoeApiClient`, `PoeAuthStore`, `PoeIpc`, `AgentProvider`, `AgentProviderClient`, `AgentProviderStore`, `AgentProviderIpc`.
- **大模型 API**：用户确认 `配置大模型 API` UI + actual `agent-provider:call`; no model key in `pob`; `PobExecutePolicy` no `OPENAI_API_KEY`/`ANTHROPIC_API_KEY`; no `api.github.com`.

## 环境限制（诚实）

- **本机 Clash Verge（mihomo）代理 `http://127.0.0.1:7897`**：`git` `http.proxy/https.proxy` + npm `proxy/https-proxy`；`ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`。
- **现经代理真实 `npm install` + `typecheck` + `build` + `dist:win` + `git push` + `git pull`**；旧基线 `npm test` 106/106；**本轮 `npm test` 174/174 + `typecheck` + `build` + `npm run start` + `git diff --check`**。**仍未** `pob bootstrap` 真引擎 / `pob` `POB_NOT_ON_PATH` / `pob.exe` bundle / Windows `dist:win` / Windows 运行 / 签名 / 真实 PoE 登录 smoke / 真实模型 API smoke。
- **不声称未运行的检查通过**。

## Rulings（决策台账摘要；完整见 executing-plans ledger）

见 `docs/HANDOFF.md` 与 `.superpowers/sdd/2026-11-30-agent-poe1-shell/progress.md`。
