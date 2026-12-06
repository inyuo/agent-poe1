# 整体项目进度（PROGRESS）

最近更新：2026-12-06

## 当前节点

**子项目 1 shell 已完成；`feature/llm-config` 通用大模型 API + `origin/feature/pob4agents-integration` `pob4agents` safe integration + PoE 登录 + model provider 已合并。**
- `origin/main` `15ded92→69b87b0`；**`feature/llm-config` 已合并 `origin/main` + `origin/feature/pob4agents-integration` `b53858d`**。
- **`npm test`：合并后以实测为准**（单分支 `feature/llm-config` 129；`pob4agents-integration` 174；合并后复核）；`npm run typecheck` + `npm run build` + `npm run dist:win` 真实；最终 review With fixes。
- 已纳入用户长期指令：每节点同步 `https://github.com/inyuo/agent-poe1.git` + 更新待办/进度/文档 + 无痕切换 IDE。

**`feature/llm-config`**：通用 OpenAI 兼容 LLM API + 应用内配置入口（可选默认关闭）+ `llm:*` + key `trim()` + 点“测试连接”先保存再测 + **HTTP 401 如实不伪装成功** + `LLM_API_KEY`；产出 exe。

**`feature/pob4agents-integration`（已合并）**：`PobCliResolver/PobConnection/PobCapabilityCatalog/PobExecutePolicy/PobIntegration` safe `pob:*`；`pob4agents ALL` scope selected but **not fully migrated**；no `pob2`; no `--apply`; no trade write; no `pob self-update`；`PoeSession/PoeApiClient/PoeAuthStore/poe:*` `登录` UI + raw no-`pob` PoE + `safeStorage` no secret renderer **no `pob` secret injection yet**；**重复 model provider 面板/IPC 已移除，大模型 API 统一 `feature/llm-config`**；已移除 `AgentProvider*`/`agentProvider*` 源码+测试。

**仍未** `npm run start` 真机 GUI / `pob bootstrap` 真引擎 / `pob.exe` bundle / Windows `dist:win`/运行 / 代码签名 / 真实 safeStorage / 真实 provider / 真实 PoE 登录 smoke / 真实模型 smoke / `pob4agents ALL` / `BuildDiff`/`PriceEstimate`. **不声称未运行的检查通过。**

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
- **大模型 API**：**统一 `feature/llm-config` `llm-*`；不再有第二个 model provider（`agent-provider`）**；`llm:test` 仅用户主动最小 ping；no model key in `pob`; `PobExecutePolicy` no `OPENAI_API_KEY`/`ANTHROPIC_API_KEY`; no `api.github.com`.

## 环境限制（诚实）

- **网络因环境而异**：有的环境 github.com 超时 / npm 离线 / 无 push 凭证；有的机器经 **本机 Clash Verge（mihomo）代理 `http://127.0.0.1:7897`**（`git http.proxy/https.proxy` + npm `proxy/https-proxy`；`ELECTRON_MIRROR`，本会话 `https://registry.npmmirror.com/-/binary/electron/`；`ELECTRON_BUILDER_BINARIES_MIRROR`）真实 `npm install`+`typecheck`+`build`+`dist:win`+`git push`+`git pull`.
- **本会话实测（合并后复核）**：`npm test`（不照抄单分支数）；`npm run typecheck`；`npm run build`；`npm run dist:win`；合并 `origin/main` + `origin/feature/pob4agents-integration`；推送（经代理）。**早期“离线不可验证”与单分支 106/129/174 数均不直接适用于合并后；不声称每台机器都一样。**
- **仍未验证**：`npm run start` 真机 GUI / `pob bootstrap` 真引擎 / `pob` `POB_NOT_ON_PATH` / `pob.exe` bundle / Windows `dist:win` / Windows 运行 / 签名 / 真实 safeStorage / 真实 provider / 真实 PoE 登录 / 真实模型 API smoke / `pob4agents ALL`. **不声称未运行的检查通过**；**不声称已推送**（失败如实记录）。

## Rulings（决策台账摘要；完整见 executing-plans ledger）

见 `docs/HANDOFF.md` 与 `.superpowers/sdd/2026-11-30-agent-poe1-shell/progress.md`。


**最近节点（feature/llm-config 收敛 + 菜单/国服登录/ai对话）**：单菜单 登录/用户中心(含统一API)/ai对话/pob分析；统一大模型API + `llm:call`；国服内嵌 `poe:openCnLogin` + `extractPoeCnCookie` + `PoeAuthStore` safeStorage + 手动兜底；**易刷/真实国服登录/真机未验证**；`npm test` **189/189**；typecheck/build/dist:win 通过。
