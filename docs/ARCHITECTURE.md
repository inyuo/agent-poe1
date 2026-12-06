# 架构

## 总览

```
Windows 桌面 app (Electron, GPL-3.0-or-later)
┌─────────────────────────────────────────────┐
│ Renderer (React-free 纯前端, sandboxed)      │  展示 + 意图；无 Node/secret
├─────────────────────────────────────────────┤
│ preload (contextBridge, 最小 API 白名单)      │
├─────────────────────────────────────────────┤
│ Main (TS)                                    │  生命周期/单实例/IPC/safeStorage/child_process
└───────────────┬─────────────────────────────┘
                │ spawn(数组, 无 shell, windowsHide, UTF-8) + JSON 管道；仅子进程 env 注入
                ▼
        pob.exe  (sidecar: pob4agents PoE1 `pob`, pinned, GPL-3.0-or-later)
                │ 自动拉起
                ▼
        pob _daemon (无头 PoB + LuaJIT; per-user POB_RUNTIME_DIR; 干净关停)
```

## 分层

- **`src/core/` 纯函数 + `ProcessRunner` 注入**：不 import Electron；可 `node --test` 离线测；发现/参数/env/脱敏/路径/解析/错误分类/sidecar 编排。安全逻辑集中在 core，可被 main 复用并被测。
- **`src/main/`**：Electron 生命周期、单实例 `requestSingleInstanceLock`、`BrowserWindow`、`ipcMain.handle` 白名单 + 输入校验、`safeStorage` 预留、`child_process` 真实 `ProcessRunner`、`will-quit`→`shutdownDaemon`。
- **`src/preload/`**：`contextBridge.exposeInMainWorld` 只暴露 `status/version/bootstrap` 等受控方法；不暴露 Node/fs/spawn/secret。
- **`src/renderer/`**：纯前端，CSP；不可见 secret；不直接访问 Node。

## 复用 pob4agents（不重写 PoE 逻辑）

- `pob` 原样下沉：`pob bootstrap`、`pob status --json`、`pob --version`、`pob lang`、功能命令 `--json`、`pob _daemon`。
- `pob` 发现：随包 `resources/pob/pob.exe` → `PATH` → 已知位置；`POB_RUNTIME_DIR` per-user。
- 不 `import pob_cli` 内部（避免耦合）；不动 pob4agents 仓库；pinned 版本；不静默升级。

## 安全模型

见 `AGENTS.md` 安全硬红线 + `docs/HANDOFF.md`。要点：contextIsolation/sandbox/nodeIntegration:false/CSP；无 shell；env 白名单；secret 脱敏 + 不进 renderer/日志/仓库/命令行；仅子进程 env 注入；只读；不注入客户端；不绕 Cloudflare；不调 api.github.com；不爬榜；单实例；干净关 daemon；per-user 目录；不要求管理员。

## 通用大模型 API 配置（可选，默认关闭；feature/llm-config）

- **pob/PoE 功能不调用大模型；不自动发数据**；`feature/llm-config` 提供**通用 OpenAI 兼容** LLM API 配置 + 应用内入口（`llm:test` 仅用户主动最小 ping）。**大模型 API 配置统一此处**；`llm:test` 仅用户主动最小 ping。**不再有第二个 model provider（`agent-provider`）面板/IPC**；`src/core/AgentProvider*` + `src/main/agentProvider*` 源码+测试已移除。`apiStyle='openai-compatible'`：`POST {baseUrl}/chat/completions`，`Authorization: Bearer <key>`；任何 OpenAI 兼容端点（OpenAI/DeepSeek/Moonshot/Qwen/智谱/OpenRouter/SiliconFlow/Ollama/LM Studio/vLLM…）；本地无鉴权可不填 key。
- **分层**：`src/core/llmConfig.ts`（纯逻辑/校验/sanitize/请求构造/响应提取/脱敏）+ `src/core/llmConfigStore.ts`（本地存储 + 注入 `SecretBox`/fs）；`src/main/llmConfigStore.ts`（Electron `safeStorage` 加密 + node:fs，per-user `<userData>/llm`）；`src/main/llmClient.ts`（main 进程 `fetch`，**仅用户主动测试**，最小 ping，不发送项目数据）；`src/main/llmIpc.ts` 受控 IPC；preload 仅 `llmGetConfig/llmSetConfig/llmClearApiKey/llmTest`；renderer 配置面板。
- **安全**：API key **仅 main 持有**；加密落盘（safeStorage）；safeStorage 不可用→**仅内存不落明文**；**永不**回传 renderer/日志/命令行/URL/body；无 `get-key` IPC；key 只进 `Authorization` header；baseUrl 仅 http/https 无 userinfo/无 hash；LLM 错误脱敏；`LLM_API_KEY` 纳入 `SECRET_ENV_KEYS` 不传 pob；`connect-src 'none'` renderer；IPC sanitize 白名单。**不自动发送任何数据。**
- **配置存储**：`<userData>/llm/config.json`（非敏感）+ `<userData>/llm/apikey.enc`（密文）；per-user；不写安装目录/仓库；不提交。

## 数据流（子项目 1）

Renderer 意图 → preload → `ipcMain.handle('pob:status'|'pob:version'|'pob:bootstrap')` → `PobSidecar`（core）→ `ProcessRunner`→`pob.exe`→JSON→`PobResult`→renderer。错误映射 `PobErrorKind`；脱敏。

## 许可

GPL-3.0-or-later；保留 pob4agents/PathOfBuilding/上游署名；`THIRD_PARTY_NOTICES.md`；提供源码；不打包未授权数据；不闭源；PoE1 轨；（PoE2 `pob2` GPL-3.0-only 可选轨会收紧整体许可）。《Path of Exile》内容归 Grinding Gear Games；非官方；不注入。


## 菜单拆分 + ai对话 + 国服内嵌登录

- **一个菜单按功能拆分**：renderer `#menu` + 登录 / 用户中心（**含统一 `feature/llm-config` API 配置**）/ ai对话 / pob分析；Electron `菜单` 子菜单；`focusSection`→`__showSection`.
- **ai对话** `llm:call`：统一 API；用户主动；key 不回传；脱敏；**不是 pob；pob 不调用大模型**。
- **国服内嵌浏览器登录** `poe:openCnLogin` + `src/main/poeLoginWindow.ts`：sandbox `BrowserWindow` + `partition:'poe-cn-login'`（避开 defaultSession CSP）；默认 `https://poe.game.qq.com/login` 可配置；`session.cookies` + `src/core/poeCookie.ts extractPoeCnCookie` best-effort；`PoeAuthStore realm=cn authKind=cookie` + `safeStorage`；**不绕 Cloudflare；不爬榜；不回传 cookie 给 renderer/日志/`pob`；不声称成功**；手动 cookie 兜底；**本环境无法核实易刷 + 真实国服登录/cookie 名**。
