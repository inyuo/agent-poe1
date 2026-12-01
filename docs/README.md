# 文档总目录（无痕切换开发 IDE）

## 项目级

- [AGENTS.md](../AGENTS.md) — agent/IDE 仓库指引（命令、约定、安全红线、git 同步、文档维护）。`CLAUDE.md` 指向它。
- [README.md](../README.md) — 人类说明（装/跑/打包/安全/许可）。
- [TODO.md](TODO.md) — **待办**（勾选跟踪）。
- [PROGRESS.md](PROGRESS.md) — **整体项目进度**（子项目 1–8 + 当前节点 + 证据 + 环境限制）。
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md) — **已知问题 / 文档漂移 / 待办 / 已修复 / 诚实边界**（环境、工具链、产品、LLM、安全、子项目范围）。
- [HANDOFF.md](HANDOFF.md) — **无痕切换交接**（当前状态、分支、remote、下一步、命令、关键决策、rulings）。
- [ARCHITECTURE.md](ARCHITECTURE.md) — 架构（Electron 三进程 + pob sidecar + core + 安全 + 许可）。
- [DEVELOPMENT.md](DEVELOPMENT.md) — 开发（setup/TDD/测试/提交/同步/打包/离线注意）。
- [STRUCTURE.md](STRUCTURE.md) — 目录结构。

## superpowers 产物

- [superpowers/specs/2026-11-30-agent-poe1-shell-design.md](superpowers/specs/2026-11-30-agent-poe1-shell-design.md) — 子项目 1 设计 spec。
- [superpowers/plans/2026-11-30-agent-poe1-shell.md](superpowers/plans/2026-11-30-agent-poe1-shell.md) — 子项目 1 实现计划（checkbox）。
- executing-plans ledger：`.superpowers/sdd/2026-11-30-agent-poe1-shell/progress.md`（git-ignored scratch）。

## 外部参考

- pob4agents（参考项目，本地 `../pob4agents-main/`，GPL-3.0）：其 `README.md`、`docs/`、`AGENTS.md`、`pob_cli/AGENTS.md`、`docs/architecture.md`、`docs/guides/commands.md`、`docs/guides/trade.md`、`skills/pob/SKILL.md`。
- 易刷登录：**本环境无法核实**；参考 pob4agents 登录态设计（子项目 2）。
