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
│   │   └── PobSidecar.ts
│   ├── main/                    # index.ts / ipc.ts / safeStorage.ts / nodeProcessRunner.ts
│   ├── preload/index.ts
│   └── renderer/                # index.html + renderer.js（纯前端，不编译 TS）
├── tests/core/*.test.ts         # node --test
├── docs/
│   ├── README.md TODO.md PROGRESS.md HANDOFF.md
│   ├── ARCHITECTURE.md DEVELOPMENT.md STRUCTURE.md
│   └── superpowers/{specs,plans}/
└── .superpowers/sdd/<plan>/progress.md   # executing-plans ledger（git-ignored scratch）
```
