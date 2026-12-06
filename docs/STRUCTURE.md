# 目录结构

```
agent-poe1/
├── package.json                 # name agent-poe1, GPL-3.0-or-later, scripts, pinned electron/builder/typescript, `pob` 元数据
├── tsconfig.json                # typecheck（strict, nodenext, erasableSyntaxOnly, rewriteRelativeImportExtensions）
├── tsconfig.build.json          # emit → dist
├── electron-builder.yml         # nsis+portable, per-user, extraResources(pob), 签名预留, 不打包未授权数据
├── .gitignore
├── LICENSE                      # GPL-3.0 原文
├── THIRD_PARTY_NOTICES.md
├── README.md
├── AGENTS.md                    # agent/IDE 指引
├── CLAUDE.md                    # @AGENTS.md
├── scripts/copy-renderer.mjs
├── resources/pob/               # 随包 sidecar（pob.exe + 许可；不提交二进制/未授权数据）
├── build/                       # 图标等（不提交未授权素材）
├── src/
│   ├── core/                    # 纯函数，无 Electron，可离线测
│   │   ├── types.ts
│   │   ├── errors.ts            # classifyPobError
│   │   ├── discoverPob.ts
│   │   ├── pobArgs.ts
│   │   ├── pobEnv.ts
│   │   ├── redact.ts
│   │   ├── runtimeDirs.ts
│   │   ├── parsePobResult.ts
│   │   ├── ProcessRunner.ts     # 接口
│   │   ├── PobSidecar.ts
│   │   ├── llmConfig.ts         # 通用大模型 API 配置纯逻辑（OpenAI 兼容；key 不回显/不进 pob）
│   │   ├── llmConfigStore.ts    # LLM 配置本地存储（注入 SecretBox=safeStorage + fs；key 加密落盘/仅内存）
│   │   └── poeCookie.ts         # 国服 PoE 登录 cookie 提取（纯逻辑；secret main-only）
│   ├── main/                    # index.ts / ipc.ts / safeStorage.ts / nodeProcessRunner.ts / stopPobDaemon.ts / poeLoginWindow.ts
│   │                            # + llmConfigStore.ts / llmClient.ts / llmIpc.ts（通用大模型 API 配置；key safeStorage 加密，不进 renderer/日志/命令行）
│   ├── preload/index.cjs           # sandboxed CJS contextBridge 最小 API（不暴露 Node/secret/spawn/任意 IPC）
│   └── renderer/                # index.html + renderer.js（纯前端，不编译 TS）
├── tests/core/*.test.ts         # node --test
├── docs/
│   ├── README.md TODO.md PROGRESS.md HANDOFF.md KNOWN_ISSUES.md
│   ├── ARCHITECTURE.md DEVELOPMENT.md STRUCTURE.md
│   └── superpowers/{specs,plans}/
└── .superpowers/sdd/<plan>/progress.md   # executing-plans ledger（git-ignored scratch）
```
