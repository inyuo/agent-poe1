# 待办（TODO）

> 长期指令：每节点完成后同步到 `https://github.com/inyuo/agent-poe1.git` + 更新本表、`PROGRESS.md`、`HANDOFF.md`、相关 docs。

## 元要求

- [x] 建议项目名称：**agent-poe1**（POE1 Agent）。
- [x] remote `origin` = `https://github.com/inyuo/agent-poe1.git`。
- [x] **每节点提交 + `git push`**；本机 Clash `127.0.0.1:7897`；`main`↔`origin/main`。
- [x] 文档无痕切换：AGENTS/CLAUDE + docs（README/TODO/PROGRESS/HANDOFF/ARCHITECTURE/DEVELOPMENT/STRUCTURE）。
- [ ] 联网机器：`npm install && npm test && npm run typecheck && npm run start`；`pob bootstrap && pob status`；`npm run dist:win`；`git push`。

## 当前补充节点：`pob4agents` safe integration + 登录 + 大模型 API 配置（TDD）

spec/plan：`/Users/jinyu/.opencode/plan/2026-12-02-agent-poe1-pob4agents-integration-spec.md` + `docs/superpowers/plans/2026-12-02-agent-poe1-pob4agents-integration.md`。本轮 **不声称 `pob4agents` `ALL` 完成**。

- [x] `PobCliResolver` + `discoverPob` `isFile`：`POB_EXE` / `pobCliPath`；explicit no fallback；`not-configured/not-found/not-a-file/not-executable/unsupported-platform`；Windows `pob.exe` / POSIX `pob`；empty `resources/pob` no `PobSidecar` no `EACCES`。
- [x] `PobConnection`：`not-configured/not-found/not-executable/not-bootstrapped/ready/error`；`connectionFromCliResolution` / `connectionFromPobStatus` / `redactedConnection`。
- [x] `PobCapabilityCatalog`：`pob help --json` / `pob <command> --help` / `pob --version` / `pob status --json`；unknown shape raw no invented commands；no hardcoded full table。
- [x] `PobExecutePolicy` + `PobIntegration`：`pob:execute` array `command/args`; no shell; no `--apply`; no trade write; no `pob self-update`; no silent update; no secret args; no `pob` key forwarding。
- [x] `pob:resolveCli` / `pob:connection` / `pob:capabilities` / `pob:execute` IPC + preload safe API。
- [x] `PoeSession` + `PoeApiClient` + `PoeAuthStore` + `poe:*` + `登录` UI：global/tw/cn；public + cookie；`POESESSID/POE_COOKIE`；`POE_CN_SESSID/POE_CN_COOKIE`；read-only `get-characters/get-items/get-passive-skills`；no `pob` required for raw；no password；no renderer secret；`safeStorage`；no `poe:getSecret`；no `pob` secret injection yet。
- [x] **重复 model provider（`AgentProvider*`/`agentProvider*` + `agent-provider:*` UI/IPC + `agent-provider:call`）已移除；大模型 API 配置统一 `feature/llm-config`「大模型 API 配置」**；通用 OpenAI 兼容；no key renderer/logs/args/repo/`pob`；`safeStorage`；no `api.github.com`。
- [x] 默认大模型配置：`openai-compatible` + `https://api-inference.modelscope.cn/v1` + `deepseek-ai/DeepSeek-V4-Pro-0813` + `stream=true`；**no default API key**；user must rotate any key pasted in chat。
- [x] `npm test` **174/174**；`npm run typecheck`；`npm run build`；`npm run start` Electron；`git diff --check`。
- [ ] 真实 `pob4agents` PoE1 `pob` binary + license + `pob bootstrap` + `pob status` + `pob help --json` smoke；当前 `POB_NOT_ON_PATH`; `POB_EXE` unset; `resources/pob` no `pob`/`pob.exe`; no `pob4agents` bundle; no `pob` ready。
- [ ] `pob4agents` `ALL` safe passthrough + curated UI；no `--apply`; no trade write; no `pob self-update`; no `pob2`; no silent update。
- [ ] `BuildSnapshot` / PoB export code / `BuildDiff` equipment/jewels/talents/skills/config/missing/equivalent；`pob` recalc；no inventory claim。
- [ ] `PriceEstimate` read-only trade；no fake 0；no inventory/final purchase guarantee。
- [ ] 真实 `safeStorage` + PoE 登录 smoke；embedded official browser login separate；易刷具体实现本环境不可核实。
- [ ] 真实模型 provider smoke + rotated key；optional Anthropic streaming；model list；no secret output；no `pob` forwarding。
- [ ] `PobSidecar` PoE secret injection for `pob4agents` `pob profile/load` in later login-to-`pob` phase；main-process only；no renderer secret。
- [ ] finishing-a-development-branch + `npm run dist:win` + Windows smoke + commit/push verification。

## 子项目 1：应用壳 + pob sidecar（进行中）

spec/plan 见 `docs/superpowers/`。TDD。

- [x] Task 1 脚手架 + 配置 + GPL + 署名 + gitignore + README + AGENTS/CLAUDE + docs。
- [x] Task 2 `types.ts` + `errors.ts classifyPobError` + 测试（15/15）。
- [x] Task 3 `discoverPob.ts` + 测试（24 total）。
- [x] Task 4 `pobArgs.ts` + 测试。
- [x] Task 5 `pobEnv.ts` + 测试。
- [x] Task 6 `redact.ts` + 测试。
- [x] Task 7 `runtimeDirs.ts` + 测试。
- [x] Task 8 `parsePobResult.ts` + 测试。
- [x] Task 9 `ProcessRunner.ts` 接口。
- [x] Task 10 `PobSidecar.run` + 测试（fake）。
- [x] Task 11 `PobSidecar` lifecycle + 测试。
- [x] Task 12 `nodeProcessRunner.ts`（真 spawn 测试 `node`）。
- [x] Task 13 Electron main + preload + renderer + IPC + 单实例 + safeStorage + `stopPobDaemon`；`npm install/typecheck/build/dist:win` 真实；`npm run start` 真机 GUI 待看；dev `openDevTools`.
- [x] 最终整分支 review（With fixes；无 Critical；Important#1–#6 TDD 修复；106/106）+ verification-before-completion。
- [ ] finishing-a-development-branch + 联网机器 `npm install/typecheck/start/dist` + `git push`。

## 子项目 2：登录与会话（易刷参考）（后续）

- [ ] 登录界面；国服/国际服；Cookie 粘贴 +（桌面）内嵌浏览器捕获；`POESESSID/POE_COOKIE`、`POE_CN_SESSID/POE_CN_COOKIE`；Electron `safeStorage` + 仅子进程 env 注入；只读；`pob status` 验证；429/过期；**核实易刷具体实现（本环境不可）**。

## 子项目 3：构筑导入与对比/缺口（后续）

- [ ] `pob load`；`pob compare`（Original/Target Env Aligned/Pinnacle「去水」）；输出/生存缺口；`pob weights`（ΔDPS/ΔEHP；词缀/盗贼/万神殿/珠宝；0 残留回滚）；本地化；guardrails；参考锚点。

## 子项目 4–8（后续，分期）

- [ ] 4 天赋树 `pob tree *`（prune/rank-wheels/change/diff/纹身/集群/升华+重算）。
- [ ] 5 市集 `pob trade` + `pob trade plan`（按缺口、预算/货币、Chaos 一口价、同卖家去重、+20% 品质、离线最优组合、购买链接、只读、限流/缓存、不爬榜/不绕 Cloudflare、盗贼/万神殿确认）。
- [ ] 6 永恒珠宝 + `pob map-regex` + `pob data drop` + `pob price` + PoEDB/Wiki 兜底 + 离线词典。
- [ ] 7 Agent Skill / agent 接口（对标 `skills/pob`；防假执行）。
- [ ] 8 PoE2 `pob2`（可选；双轨隔离；GPL-3.0-only 收紧；WeGame；craft；涂灌/符文灵魂核心帕累托；抗性/精魂）。

## 附加：通用大模型 API 配置 + 应用内配置入口（feature/llm-config，可选默认关闭）

> 非原始子项目范围的增量；与"复用 pob、不重写 PoE 逻辑"不冲突。**pob/PoE 功能不调用大模型、不自动发数据**；此能力为用户/后续功能提供**通用大模型 API 配置**；模型实际调用另见已合并 `feature/pob4agents-integration` `llm:test` 仅用户主动最小 ping；不再有第二个 model provider。

- [x] 纯逻辑 `src/core/llmConfig.ts`：`LlmConfig`/`PublicLlmConfig`（**不含 key**）、`DEFAULT_LLM_CONFIG`（disabled + OpenAI 兼容）、`validateLlmBaseUrl`（http/https、无 userinfo、无 hash、长度上限）、`normalizeLlmConfig`、`sanitizeLlmConfigPatch`（IPC 白名单+长度上限）、`buildChatCompletionsUrl`、`buildChatCompletionsRequest`（通用 OpenAI 兼容 `POST {base}/chat/completions` + `Authorization: Bearer`；**key 只进 header，不进 url/body；无 key 不加 header**）、`extractChatCompletionText`、`redactApiKey`、`toPublicLlmConfig`；TDD（106→126 测试）。
- [x] 安全存储 `src/core/llmConfigStore.ts`：非敏感 `config.json`；**API key 加密落盘**（注入 `SecretBox`=Electron `safeStorage`）；**safeStorage 不可用→仅内存、不写明文**；损坏文件不抛；`getApiKey` **main-only 永不 IPC**；`setConfig` 不能写 key；TDD。
- [x] Electron main `src/main/llmConfigStore.ts`（safeStorage + node:fs + per-user `<userData>/llm`）；`src/main/llmClient.ts` `testLlmConnection`（**仅用户主动**；最小 `ping` `max_tokens=1`；**不发送任何项目数据**；HTTP/网络错误脱敏 key + 截断；不回传 key）；`src/main/llmIpc.ts` 受控 IPC `llm:get-config`/`llm:set-config`/`llm:clear-api-key`/`llm:test`（sanitize；**无 get-key**）。
- [x] preload 白名单 `llmGetConfig/llmSetConfig/llmClearApiKey/llmTest`；不暴露 key/任意 IPC。
- [x] **软件内配置入口**：renderer「大模型 API 配置」面板（启用开关、通用 OpenAI 兼容 Base URL、Model、API Key `type=password` 不回填不回显、保存/清除 key/测试连接、hasApiKey + secureStorageAvailable 提示）。
- [x] `LLM_API_KEY` 纳入 `SECRET_ENV_KEYS`（不传 pob 子进程、不回显、脱敏）。
- [x] **401 诊断修复**：API key `trim()`（sanitize/setApiKey/getApiKey/`Bearer`/renderer）；空白不存、不发 `Authorization`；**点“测试连接”先保存当前表单再测**（避免忘保存→401 missing key）；测后清空 key DOM。**HTTP 401 `invalid_api_key` 仍如实显示、不吞、不伪装成功**（排查见 HANDOFF）。TDD（126→129）。
- [ ] **未真机验证**：真实 Electron `safeStorage` 加密落盘、GUI、真实 provider 连通性（需 Windows + 网络 + 用户 key；单测用 fake SecretBox）。
- [ ] 可选增强：Azure OpenAI（`api-key` header + `api-version` + deployments URL）作为新 `apiStyle`，或 OpenAI 兼容网关；当前固定 `Authorization: Bearer` 通用 OpenAI 兼容。

## 安全 / 合规（贯穿）

- [ ] 不提交 secret/证书/cookie/未授权数据/引擎二进制/node_modules/dist；secret 脱敏；env 白名单；无 shell；不注入客户端；只读；不绕 Cloudflare；不调 api.github.com；不爬榜；不 `printenv`；不静默 self-update。
- [ ] GPL-3.0-or-later；署名；源码；不闭源；不打包 PobTools/未授权数据；（PoE2 GPL-3.0-only 收紧）。


## 附加：菜单拆分 + 国服内嵌登录 + ai对话（feature/llm-config）

- [x] **一个菜单按功能拆分**：renderer `#menu` + `#login`/`#user-center`/`#ai-chat`/`#pob-analysis`；Electron `菜单` 子菜单；`focusSection`→`__showSection`.
- [x] **API 配置统一一个菜单/一个入口**：`feature/llm-config`「大模型 API 配置」放在**用户中心**；不再第二个 model provider；`配置大模型 API`→`llm-config`.
- [x] **ai对话**：`llm:call`（统一 API；用户主动；不自动发数据；key 不回传；错误脱敏；未启用诚实）。
- [x] **国服内嵌浏览器登录**：`poe:openCnLogin` + `src/main/poeLoginWindow.ts`（`BrowserWindow` `contextIsolation/sandbox/nodeIntegration:false` + **独立 partition `poe-cn-login` 避开 CSP 注入**；默认 `https://poe.game.qq.com/login` **可配置**；**不绕 Cloudflare**；`session.cookies` + `extractPoeCnCookie` best-effort；**POE CN cookie 名可配置**；登录态 `safeStorage` `PoeAuthStore realm=cn authKind=cookie`；**不回传 cookie 给 renderer/日志/命令行/`pob`**；**保留手动粘贴 session cookie 兜底**）。core `src/core/poeCookie.ts` TDD。
- [ ] **未真机验证**：**本环境无法核实“易刷”具体实现**；真实国服 PoE 登录页/登录流程/真实登录态 cookie 名/真实 CN `PoeApiClient` 端点；真机 Electron GUI + `safeStorage`；真实 provider `llm:call`。**不声称现在登录可用/真实登录成功。**
