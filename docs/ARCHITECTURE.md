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

## 数据流（子项目 1）

Renderer 意图 → preload → `ipcMain.handle('pob:status'|'pob:version'|'pob:bootstrap')` → `PobSidecar`（core）→ `ProcessRunner`→`pob.exe`→JSON→`PobResult`→renderer。错误映射 `PobErrorKind`；脱敏。

## 许可

GPL-3.0-or-later；保留 pob4agents/PathOfBuilding/上游署名；`THIRD_PARTY_NOTICES.md`；提供源码；不打包未授权数据；不闭源；PoE1 轨；（PoE2 `pob2` GPL-3.0-only 可选轨会收紧整体许可）。《Path of Exile》内容归 Grinding Gear Games；非官方；不注入。
