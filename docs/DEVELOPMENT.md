# 开发

## 环境

- **Node 24**（TS 类型剥离 + `node --test`）；npm 11；git。
- **Windows 10/11 x64** 目标；开发本环境 macOS 也可跑 core 测试。
- **联网**才能 `npm install`（electron/electron-builder/typescript）、`tsc`、真机 Electron、`pob bootstrap` 下载引擎、`git push`。
- `pob` 来自 pob4agents（PoE1）；`pob bootstrap [--from-dir][--no-zh][--proxy]`；`POB_OFFLINE=1`；`POB_PROXY`；`POB_GITHUB_MIRROR`。

## 命令

```bash
npm install
npm test               # node --test "tests/core/**/*.test.ts"（真实运行；离线可跑）
npm run typecheck      # tsc --noEmit（需 node_modules）
npm run build          # tsc -p tsconfig.build.json + 复制 renderer
npm run start          # build + electron .
npm run dist:win       # build + electron-builder --win
npm run clean
```

## TDD（强制）

**先写失败测试 → 看它失败（RED）→ 最小实现（GREEN）→ 重构 → 跑全量 `npm test`。** 不写"测试后补"。mock 只在必要处（如注入 `ProcessRunner` fake）；fake 镜像真实结构；不测 mock 自身；core 纯函数优先。见 superpowers test-driven-development。

## 编码约定

- TS erasable types；`type`-only import；相对 import 带 `.ts`；`verbatimModuleSyntax`；`strict`。
- core 不 import Electron；副作用（spawn/env/fs）经接口注入；小文件单一职责。
- 安全：见 `AGENTS.md` 红线；secret 脱敏；env 白名单；无 shell；不打印凭证。

## 节点提交 + 同步（用户硬性要求）

每完成一个节点：

```bash
# 更新 docs/TODO.md、docs/PROGRESS.md、相关 docs/*、docs/HANDOFF.md
git add -A
git commit -m "<type>: <summary>"
git push origin <branch>     # remote = https://github.com/inyuo/agent-poe1.git
```

- 不在 main 上实现；不 force-push；不重写共享历史；不提交密钥/证书/cookie/未授权数据/引擎二进制/node_modules/dist。
- **若网络不可达或无 push 凭证，必须如实说明，不声称已同步。**

## 文档维护

每节点更新 `docs/TODO.md`、`docs/PROGRESS.md`、`docs/HANDOFF.md`、相关 `docs/*`。ledger `.superpowers/sdd/<plan>/progress.md`（git-ignored）。

## 离线诚实

不 `npm install`/`tsc`/Electron/`pob`/`dist`/`push` → 不声称通过；`node --test "tests/core/**/*.test.ts"` 真实运行；区分"已运行"与"待联网机器运行"。
