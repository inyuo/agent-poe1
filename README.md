# agent-poe1 · POE1 Agent

Windows 10/11 x64 桌面应用壳：在 **Electron + TypeScript** 里驱动无头 PathOfBuilding CLI **`pob`**（[pob4agents](https://github.com/exilemoulei/pob4agents) PoE1 轨，GPL-3.0-or-later）。让你在 Windows 上通过本地软件（子项目 2 起：**易刷式登录**）拿到真实 PoB 数值，而不是靠猜。

> **本子项目（子项目 1）范围**：应用壳 + `pob` sidecar + 安全收口 + Windows 打包；**不含登录/会话**（子项目 2）、**不含构筑对比/缺口**（子项目 3）。见 `docs/superpowers/`。

## 名称

- 仓库 / 包名：`agent-poe1`；应用显示名：**POE1 Agent**；exe：`agent-poe1.exe`；appId：`com.agent-poe1.app`。

## 开发（建议在联网机器上）

```bash
npm install            # 安装 electron + electron-builder + typescript（本环境离线不可用）
npm test               # 纯核心单测：node --test "tests/core/**/*.test.ts"（Node 24，TS 类型剥离）
npm run typecheck      # tsc --noEmit
npm run start          # 构建 + 启动 Electron
```

> 本仓库开发环境**访问 GitHub/npm 超时**，故 `npm install`、`tsc` 真机、Electron 运行与 `npm run dist:win` **未在此离线环境验证**；`src/core` 纯逻辑已用 `node --test` 真实跑过。

## 准备 `pob` sidecar

`pob` 来自 pob4agents（PoE1）。发现顺序：**随包自带 `resources/pob/pob.exe` → `PATH` → 已知位置**。初始化引擎：

```bash
pob bootstrap                 # 初始化无头 PoB 引擎 + 语言（Windows 原生 LuaJIT）
pob bootstrap --from-dir <P>  # 离线导入引擎
pob status --json             # 自检（不打印凭证明文）
pob --version
```

引擎/缓存/`daemon.log`/限流状态写 **per-user `POB_RUNTIME_DIR`**（Windows `%APPDATA%/agent-poe1/pob-runtime`），不写安装目录/仓库；`POB_OFFLINE=1`；`POB_PROXY`；`POB_GITHUB_MIRROR`（仍校验哈希/签名）。**不静默 `pob self-update`。**

## 打包 Windows

```bash
npm run dist:win   # electron-builder --win → dist-installer/（nsis + portable）
```

per-user、无需管理员；可选代码签名（CI secret `CSC_LINK`/`CSC_KEY_PASSWORD`，**不提交证书**）；`extraResources` 带 `pob.exe` + 许可；**不打包 PobTools/未授权数据**。

## 安全（硬红线）

- Electron `contextIsolation` + `sandbox` + `nodeIntegration:false` + CSP + preload 白名单；renderer 不可见 Node/secret。
- 调用 `pob` 用 **`spawn(数组, 无 shell, windowsHide, UTF-8)`**；超时/取消；并发上限；退出码映射；不假装成功。
- **凭证**（子项目 2）：`POESESSID/POE_COOKIE`、`POE_CN_SESSID/POE_CN_COOKIE` **只本机**、不进 renderer/日志/仓库/命令行、脱敏、仅经子进程 env 注入；**不 `printenv`**。
- **只读**；**不注入游戏客户端 / 不改内存 / 不模拟按键**；**交易只读**；**不绕 Cloudflare**；**不调 `api.github.com`**；**不爬 poe.ninja 榜**；单实例；退出干净关 `pob _daemon`。
- 易刷登录参考见子项目 2；**本环境无法核实易刷具体实现**。

## 许可

**GPL-3.0-or-later**（见 `LICENSE`）。保留 pob4agents / PathOfBuilding / 上游署名（`THIRD_PARTY_NOTICES.md`）；提供对应源码；**不打包未授权数据**；不闭源。**我不是律师**；发行前请核对许可。《Path of Exile》内容版权归 Grinding Gear Games，本软件非官方、不背书、不注入客户端。
