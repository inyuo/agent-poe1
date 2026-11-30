# Third-Party Notices

本软件（**agent-poe1 / POE1 Agent**，GPL-3.0-or-later）复用并/或分发下列第三方组件。
各组件保留其自身许可与版权；请同时阅读各自 LICENSE。本文件不构成法律意见。

## 核心复用

- **pob4agents（PoE1 轨 `pob_cli`，命令 `pob`；PyPI `pob4agents`；GPL-3.0-or-later）**
  https://github.com/exilemoulei/pob4agents —— 本软件以 sidecar 方式调用 `pob` / `pob.exe`。
  一并分发 `pob.exe` 时，随附其 GPL-3.0-or-later 源码与许可。（PoE2 轨 `pob2_cli` 为 GPL-3.0-only，本期不使用。）
- **Path of Building Community（PathOfBuilding；GPL-3.0）**
  https://github.com/PathOfBuildingCommunity/PathOfBuilding —— pob4agents 驱动的无头 PoB 引擎来源。

### pob4agents 上游署名（其 README 列出）

- ianderse/pob-mcp（GPL-3.0）
- shalayiding/POEMCP
- Hsiung-Shao/PobTools-zh（中文化词库与早期无头桥接；**1GB PobTools 包不打包**，含未授权数据）
- PathOfBuildingCommunity/PathOfBuilding（GPL-3.0）
- SnosMe/awakened-poe-trade（MIT；精简离线地图词缀 / Boss 掉落池 / 非装备通货 / 命运卡词典 / 市集词缀模板补丁）
- 引擎运行时：精简原生 LuaJIT / 预编译 LuaJIT（版本由 pob4agents 锁定并 Ed25519 校验；**不**随附我们手动改动的引擎二进制）

## 桌面运行时（dev / 打包）

- **Electron**（MIT；自带 Chromium + Node.js）— https://www.electronjs.org
- **electron-builder**（MIT）— https://www.electron.build
- **TypeScript**（Apache-2.0）— https://www.typescriptlang.org
- Chromium / Node.js 各自许可随 Electron 分发。

## 数据来源（运行时查证；不打包未授权数据）

- PoEDB / poedb.tw、PoE Wiki / poewiki.net（离线兜底索引与词典由 pob4agents 提供；**不复制未授权全文**）
- Path of Exile 官方接口 / 国服 poe.game.qq.com / poe.ninja 链接（**只读**；凭证仅本机，见安全说明）

## 游戏内容

《Path of Exile》《Path of Exile 2》及相关名称、词缀、宝石、素材版权归 **Grinding Gear Games** 所有。
本软件为非官方工具，**与 Grinding Gear Games 无关联、未获其背书**；**不修改、不注入游戏客户端**。
