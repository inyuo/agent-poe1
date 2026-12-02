# agent-poe1 `pob4agents` Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a safe `PobCliResolver` + `PobIntegration` foundation, `pob4agents` capability discovery, honest `PobConnection`, and read-only IPC passthrough without rewriting `pob4agents` or exposing secrets.

**Architecture:** Keep `PobSidecar` as the spawn layer; add product-level `PobIntegration`, pure `PobCliResolver`, `PobCapabilityCatalog`, `PobConnection`, and `PobExecutePolicy`. Keep `pob` PoE logic in `pob4agents`; `agent-poe1` only resolves CLI, invokes array-form commands, validates safety, and normalizes results.

**Tech Stack:** Node 24, TypeScript erasableSyntaxOnly, Electron 33, `node --test`, no new runtime dependencies. Relative imports use `.ts`; built output rewrites to `.js`.

**Spec:** `/Users/jinyu/.opencode/plan/2026-12-02-agent-poe1-pob4agents-integration-spec.md` (recommended Phase 1; later phases remain separate tasks)

## Global Constraints

- `agent-poe1` is **GPL-3.0-or-later**; `pob4agents` PoE1 `pob` is **GPL-3.0-or-later**; preserve `pob4agents` / PathOfBuilding / upstream notices; no closed-source; no unauthorized data.
- Reuse `pob`'s full PoE logic; **do not rewrite `pob4agents` / PathOfBuilding**.
- No literal source copy in this plan; packaging full `pob4agents` is Task 7 and requires real binary/license verification.
- PoE1 only; **no PoE2 `pob2`**; PoE2 GPL-3.0-only is separate.
- No large-model API; no `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`; no model/baseURL; no embedded LLM.
- Electron `contextIsolation` + `sandbox` + `nodeIntegration:false` + CSP + preload allowlist.
- `spawn(array, shell:false, windowsHide:true, UTF-8)`; no shell strings; timeout; cancel; max concurrency; no fake success.
- Credentials local only; no renderer secret; no logs; no repo; no command-line secret; no `printenv`; no `PRINTENV`.
- `POB_*` allowlist remains `POB_LANG`, `POB_PROXY`, `POB_GITHUB_MIRROR`, `POB_OFFLINE`, `POB_RUNTIME_DIR`; no unknown env; no secret override; `POB_EXE` app-level only.
- PoE secret keys `POESESSID`, `POE_COOKIE`, `POE_CN_SESSID`, `POE_CN_COOKIE` only injected main-process → `pob` child env in later login phase; no `POB2_POE_COOKIE` in PoE1 scope.
- Read-only PoE; no `--apply`; no trade write; no `pob self-update`; no `pob update` silent; no `api.github.com`; no Cloudflare bypass; no rate-limit bypass; no scraping; no game injection/memory modification/key simulation/client reading.
- `POB_EXE` / `pobCliPath` = `pob` executable file; `POB_RUNTIME_DIR` = engine runtime; `pob bootstrap --from-dir` = offline engine import; do not mix.
- `PobCliResolver` explicit invalid path no silent fallback; `stat.isFile()`; executable check where supported; empty `resources/pob` directory not returned.
- `PobSidecar` `PobResult` `ok/exitCode/error`; `exitCode:null` for spawn/timeout/cancel; no `invalid-json` success; no `not-found` confusion with `not-executable`.
- `PobConnection` no secrets; `PobCapabilityCatalog` from `pob` output; no invented command table as source of truth.
- `pob help --json`, `pob <command> --help`, `pob --version`, `pob status --json` are capability/status sources.
- `final price` not part of this Phase 1; later `PriceEstimate` no fake 0; no inventory guarantee.
- `npm test`, `npm run typecheck`, `npm run build`; no unverified success claims.
- Node `erasableSyntaxOnly`; no parameter properties; no enums; no runtime TS-only features; `.ts` relative imports.
- AGENTS docs: update `docs/TODO.md`, `docs/PROGRESS.md`, `docs/HANDOFF.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/STRUCTURE.md`, `docs/README.md`; ledger `.superpowers/sdd/2026-12-02-agent-poe1-pob4agents-integration/progress.md`.
- Git: no secrets; no engine binaries; no `node_modules`/`dist`; no force-push; commit each task; attempt push; no `api.github.com`; no `pob self-update`.

## Review Focus

1. **Empty `resources/pob` directory + `existsSync`** — a directory named `pob` must not become `exePath`; explicit invalid `POB_EXE` must not fall back; `stat.isFile()` + executable checks must be tested.
2. **Unknown `pob help --json` shape** — do not invent command table; preserve raw output; `invalid-json` / `unknown` must not become ready; `pob <command> --help` fallback must be explicit.
3. **`PobSidecar.run` `NO_JSON_COMMANDS`** — `pob help --json`, `pob --version`, `pob bootstrap`, `pob lang`, `_daemon` must not get appended `--json` incorrectly; `pob status` gets `--json`; no duplicate `--json`.
4. **`--apply` / `self-update` / trade-write / secret args** — renderer `pob:execute` must not pass `--apply`, `--force`, `self-update`, `update`, secret env keys, shell strings, unknown env; no `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / PoE secret leakage.
5. **`not-found` vs `not-executable` vs `not-bootstrapped` vs `invalid-json`** — no false `ready`; no `not-found` confusion; no `spawn EACCES` as `not-bootstrapped`; no unknown error as success; no `pob` output → no `pob` success.

---

## File Structure

- `src/core/PobCliResolver.ts` — pure explicit/bundled/PATH/known-location resolver.
- `src/core/discoverPob.ts` — extend `discoverPob` with injected `isFile`, avoid directory-as-exe; keep backwards compatibility.
- `src/core/PobConnection.ts` — `PobConnection`, `PobConnectionStatus`, `PobErrorKind` extension helper.
- `src/core/PobCapabilityCatalog.ts` — `PobCapabilityCatalog`, `PobCommandSpec`, `PobFeatureGroup`, `parsePobCapabilityCatalog`.
- `src/core/PobExecutePolicy.ts` — `PobExecuteRequest`, `PobSafetyPolicy`, `evaluatePobExecuteRequest`.
- `src/core/PobIntegration.ts` — product-level wrapper around `PobSidecar`.
- `src/core/types.ts` — add `not-configured`, `not-a-file`, `not-executable`, `unsupported-platform`, `unsupported-version`.
- `src/main/index.ts` — resolve `pobCliPath` / `POB_EXE`; `isFile`; construct `PobIntegration`.
- `src/main/ipc.ts` — add `pob:resolveCli`, `pob:connection`, `pob:capabilities`, `pob:execute`.
- `src/preload/index.cjs` — expose safe `connection`, `capabilities`, `execute`, `resolveCli`; no secrets/spawn/env.
- `tests/core/PobCliResolver.test.ts`, `PobConnection.test.ts`, `PobCapabilityCatalog.test.ts`, `PobExecutePolicy.test.ts`, `PobIntegration.test.ts`, `discoverPob.test.ts`, `ipc.test.ts`.
- `docs/*` — update project docs.
- `.superpowers/sdd/2026-12-02-agent-poe1-pob4agents-integration/progress.md` — ledger.

---

### Task 1: `PobCliResolver` + `discoverPob` file-vs-directory fix

**Files:**
- Create `src/core/PobCliResolver.ts`
- Modify `src/core/discoverPob.ts`
- Modify `src/core/types.ts`
- Create `tests/core/PobCliResolver.test.ts`
- Modify `tests/core/discoverPob.test.ts`

**Interfaces:**
- Produces `PobCliSource = 'explicit' | 'bundled' | 'path' | 'known-location'`
- Produces `PobCliResolution`, `PobCliResolutionError`, `PobCliResolverOptions`, `resolvePobCli`.
- Extends `DiscoverPobOptions` optional `isFile?: (path:string)=>boolean`.
- `resolvePobCli` consumes `explicitPath`, `platform`, `bundledPaths`, `pathDirs`, `knownLocations`, `exeNames`, `isFile`, `isExecutable`.

- [ ] **Step 1: Write failing test** `explicit pob file wins over bundled/PATH/known-location`.
- [ ] **Step 2: Run `node --test tests/core/PobCliResolver.test.ts` expected FAIL module not found.**
- [ ] **Step 3: Implement minimal `resolvePobCli`.**
- [ ] **Step 4: Run test expected PASS.**
- [ ] **Step 5: Write failing tests** explicit missing → `not-found` no fallback; explicit directory → `not-a-file`; non-executable → `not-executable`; no explicit `not-configured`; PATH scan order; Windows `.exe` vs POSIX `pob`.
- [ ] **Step 6: Run tests expected FAIL correctly.**
- [ ] **Step 7: Implement no-fallback + checks.**
- [ ] **Step 8: Write failing test** `discoverPob: empty directory named pob is not returned; nested pob file wins`.
- [ ] **Step 9: Run `node --test tests/core/discoverPob.test.ts` expected FAIL.**
- [ ] **Step 10: Add optional `isFile`; check base file before directory scan.**
- [ ] **Step 11: Run `npm test` expected all pass.**
- [ ] **Step 12: Commit + attempt push.**

---

### Task 2: `PobConnection`

**Files:**
- Create `src/core/PobConnection.ts`
- Modify `src/core/types.ts`
- Create `tests/core/PobConnection.test.ts`

**Interfaces:**
- `PobConnectionStatus = 'not-configured'|'not-found'|'not-executable'|'not-bootstrapped'|'ready'|'error'`.
- `PobConnection { status; cliPath?; cliSource?; cliVersion?; engineReady; runtimeDir?; checkedAt; message?; details? }`.
- `connectionFromCliResolution`, `connectionFromPobStatus`, `redactedConnection`.

- [ ] **Step 1: Write failing tests** `not-configured`, `not-found`, `not-executable`, `not-bootstrapped`, `ready`, `error`, no secret in `details`.
- [ ] **Step 2: Run expected FAIL.**
- [ ] **Step 3: Implement pure connection helpers.**
- [ ] **Step 4: Run `node --test tests/core/PobConnection.test.ts`.**
- [ ] **Step 5: Run `npm test`.**
- [ ] **Step 6: Commit + attempt push.**

---

### Task 3: `PobCapabilityCatalog`

**Files:**
- Create `src/core/PobCapabilityCatalog.ts`
- Create `tests/core/PobCapabilityCatalog.test.ts`

**Interfaces:**
- `PobFeatureGroup = 'lifecycle'|'build-io'|'read-only-diagnosis'|'what-if'|'data'|'trade'|'agent-skill'|'unknown'`.
- `PobCommandSpec { id; label; group; cli; mode; json; inputSchema?; readOnly }`.
- `PobCapabilityCatalog { cliVersion?; generatedAt; commands; raw? }`.
- `parsePobCapabilityCatalog(raw: unknown, opts:{ generatedAt:string; cliVersion?:string }): PobCapabilityCatalog`.

- [ ] **Step 1: Write failing test** parse `{commands:[...]}` literal `pob help --json` fixture.
- [ ] **Step 2: Write failing test** unknown shape preserves `raw` + empty `commands`, no invented commands.
- [ ] **Step 3: Write failing test** `readOnly` false for `--apply`-capable commands in raw, but policy still blocks `--apply`.
- [ ] **Step 4: Run expected FAIL.**
- [ ] **Step 5: Implement parser without assuming unverified exact `pob4agents` output.**
- [ ] **Step 6: Run `npm test`.**
- [ ] **Step 7: Commit + attempt push.**

---

### Task 4: `PobExecutePolicy`

**Files:**
- Create `src/core/PobExecutePolicy.ts`
- Create `tests/core/PobExecutePolicy.test.ts`

**Interfaces:**
- `PobExecuteRequest { command; args?; json?; parseJson?; timeoutMs?; signal?; cwd? }`.
- `PobSafetyPolicy { allowApply:false; allowTradeWrite:false; allowSelfUpdate:false; allowShell:false; ... }`.
- `PobExecutePolicyResult`.
- `evaluatePobExecuteRequest(req): { ok:true; command:string[]; options } | { ok:false; error }`.

- [ ] **Step 1: Write failing test** array command + args preserved.
- [ ] **Step 2: Write failing test** reject empty command, non-string, shell string injection.
- [ ] **Step 3: Write failing test** reject `--apply`, `--apply=true`, `apply`, `self-update`, `pob self-update`, `update` default, trade-write.
- [ ] **Step 4: Write failing test** reject secret keys `POESESSID`, `POE_COOKIE`, `POE_CN_SESSID`, `POE_CN_COOKIE`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `POB2_POE_COOKIE` in args/env.
- [ ] **Step 5: Write failing test** `POB_*` unknown not passed; no `shell:true`.
- [ ] **Step 6: Run expected FAIL.**
- [ ] **Step 7: Implement `evaluatePobExecuteRequest`.**
- [ ] **Step 8: Run `npm test`.**
- [ ] **Step 9: Commit + attempt push.**

---

### Task 5: `PobIntegration`

**Files:**
- Create `src/core/PobIntegration.ts`
- Create `tests/core/PobIntegration.test.ts`

**Interfaces:**
- `PobIntegration` with `resolveCli`, `status`, `version`, `bootstrap`, `capabilities`, `execute`, `shutdownDaemon`, `connection`.
- Constructor `PobIntegrationOptions { sidecar; resolveCli?; now?:()=>string }`.

- [ ] **Step 1: Write failing test** `execute` delegates to `PobSidecar.run` with array args and no shell/env.
- [ ] **Step 2: Write failing test** `execute` returns `not-ready` `not-found` when no sidecar.
- [ ] **Step 3: Write failing test** `execute` applies `PobExecutePolicy` before spawn.
- [ ] **Step 4: Write failing test** `capabilities` calls `pob help --json`, not `pob help` + appended `--json` duplicate.
- [ ] **Step 5: Write failing test** `connection` uses `pob status` + `pob --version`, no secret.
- [ ] **Step 6: Run expected FAIL.**
- [ ] **Step 7: Implement `PobIntegration`.**
- [ ] **Step 8: Run `npm test`.**
- [ ] **Step 9: Commit + attempt push.**

---

### Task 6: IPC + preload safe API

**Files:**
- Modify `src/main/ipc.ts`
- Modify `src/preload/index.cjs`
- Modify `src/main/index.ts`
- Create `tests/core/ipc.test.ts`

**Interfaces:**
- `pob:resolveCli`, `pob:connection`, `pob:capabilities`, `pob:execute`.
- `pob:bootstrap` sanitized `{fromDir?,noZh?,proxy?}`; no extra args/env/secrets.
- renderer safe API `connection`, `capabilities`, `execute`, `resolveCli`; no secret; no spawn; no `shell`; no `env`.

- [ ] **Step 1: Write failing test** `pob:execute` rejects before `PobSidecar.run`.
- [ ] **Step 2: Write failing test** `pob:execute` no sidecar → `not-found`.
- [ ] **Step 3: Write failing test** `pob:capabilities` returns `PobResult<PobCapabilityCatalog>`.
- [ ] **Step 4: Write failing test** `pob:connection`.
- [ ] **Step 5: Write failing test** `pob:bootstrap` no extra args/env/secret.
- [ ] **Step 6: Run expected FAIL.**
- [ ] **Step 7: Implement IPC + preload.**
- [ ] **Step 8: Run `npm test`.**
- [ ] **Step 9: Commit + attempt push.**

---

### Task 7: `pob4agents` packaging + CLI resolution in Electron

**Files:**
- Modify `src/main/index.ts`
- Modify `resources/pob/` license notices (no engine binary in repo)
- Modify `package.json` electron-builder config if needed
- `docs/THIRD_PARTY_NOTICES` / `THIRD_PARTY_NOTICES.md`

**Interfaces:**
- `pobCliPath` setting / `POB_EXE`.
- `resolvePobCli` called before constructing `PobSidecar`.
- bundled `resources/pob/pob.exe` / `resources/pob/pob`.
- no `POB_EXE` forwarding to `pob` child.

- [ ] **Step 1: Write failing test** main uses `POB_EXE` before `PATH`.
- [ ] **Step 2: Write failing test** empty `resources/pob` directory not returned.
- [ ] **Step 3: Write failing test** explicit invalid `POB_EXE` no fallback.
- [ ] **Step 4: Run expected FAIL.**
- [ ] **Step 5: Implement resolver in main; no `existsSync`-only.**
- [ ] **Step 6: Run `npm test`.**
- [ ] **Step 7: Real `pob4agents` packaging smoke; no fake `pob.exe`.**
- [ ] **Step 8: GPL notices.**
- [ ] **Step 9: Commit + attempt push.**

**Real `pob4agents` binary packaging requires actual `pob` executable + license + no engine binary committed. If unavailable, mark not implemented; do not fake.**

---

### Task 8: `PobBuildSource` + `BuildSnapshot` + `pob load` (Requirement 2)

**Files:** `src/core/BuildSnapshot.ts`, `src/core/PobBuildSource.ts`, tests.  
**Interfaces:** `PobBuildSource`, `BuildSnapshot`, `ItemSnapshot`, `JewelSnapshot`, `PassiveSnapshot`, `SkillSnapshot`.  
**Rules:** no custom PoB codec; `pob load`; `pob export-code`; `pob save`; `pob items/skills/tree/config/summary/audit`; no invented stats.  
- [ ] RED/GREEN TDD for export-code input, XML, share URL, profile source.  
- [ ] RED/GREEN TDD for equipment/jewel/passive extraction from `pob` output.  
- [ ] `npm test`; commit + attempt push.

---

### Task 9: `BuildDiff` (Requirement 3)

**Files:** `src/core/BuildDiff.ts`, tests.  
**Interfaces:** `BuildDiff`, `ItemDiff`, `JewelDiff`, `PassiveDiff`, `SkillDiff`, `ConfigDiff`, `MissingRequirement`, `EquivalentItem`, `StatDelta`.  
**Rules:** user vs target; equipment; jewels; talents; missing; equivalent; `pob` recalc; no inventory claim.  
- [ ] RED/GREEN TDD.  
- [ ] `npm test`; commit + attempt push.

---

### Task 10: Login / `PoeSession` / `safeStorage` (Requirement 3)

**Files:** `src/core/PoeSession.ts`, `src/main/safeStorage.ts`, `src/main/ipc.ts`, `src/preload/index.cjs`, tests.  
**Rules:** `PoeRealm global|tw|cn`; public + cookie; `POESESSID/POE_COOKIE/POE_CN_SESSID/POE_CN_COOKIE`; `pob profile`; `pob load`; no password; no renderer secret; no logs; no args; `safeStorage`; no OAuth claim; no Cloudflare bypass.  
- [ ] RED/GREEN TDD.  
- [ ] `npm test`; commit + attempt push.

---

### Task 11: `PriceEstimate` + `pob4agents` read-only trade (Requirement 2 + 3)

**Files:** `src/core/PriceEstimate.ts`, `src/core/pobPricing.ts`, tests.  
**Interfaces:** `PriceEstimate`, `ItemPrice`, `marginalCostToMatchTarget`, `fullTargetBuildValue`, `unpriced`, `assumptions`, `confidence`, `source`.  
**Rules:** `pob price`, `pob trade stats`, `pob trade search`, `pob trade appraise`, `pob trade plan`, `pob trade shopping-list`; read-only; no fake 0; no inventory guarantee; no final purchase guarantee.  
- [ ] RED/GREEN TDD.  
- [ ] `npm test`; commit + attempt push.

---

### Task 12: docs + final verification

**Files:** `docs/TODO.md`, `docs/PROGRESS.md`, `docs/HANDOFF.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/STRUCTURE.md`, `docs/README.md`, `README.md`, `.superpowers/.../progress.md`.  
- [ ] Update docs honestly; no unverified `pob4agents` packaging; no unverified real `pob` smoke.  
- [ ] `npm test`.  
- [ ] `npm run typecheck`.  
- [ ] `npm run build`.  
- [ ] `npm run start` smoke if GUI available.  
- [ ] `git diff`.  
- [ ] commit + attempt push.

---

## Self-Review

- **Spec coverage:** Requirement 1 `pob4agents` + safe passthrough Tasks 3/5/6/7; Requirement 2 PoB export + equivalent + price Tasks 8/11; Requirement 3 login + user build + diff + price Tasks 9/10/11. `PobCliResolver` + `PobConnection` Tasks 1/2. no LLM. no PoE2. no read-only violation. GPL. 
- **Step scan:** RED before GREEN; no placeholders; exact files/interfaces. Real `pob4agents` binary not faked. `pob help --json` unknown shape not assumed. 
- **Type consistency:** `PobCliResolution`, `PobConnection`, `PobCapabilityCatalog`, `PobCommandSpec`, `PobExecuteRequest`, `PobIntegration`, `PobResult`, `PobBuildSource`, `BuildSnapshot`, `BuildDiff`, `PriceEstimate`, `PoeSession`. 
- **Review Focus:** empty `resources/pob`; unknown `pob help --json`; `NO_JSON_COMMANDS`; `--apply`/self-update/trade-write/secret; `not-found` vs `not-executable` vs `not-bootstrapped` vs `invalid-json`. 
- **Proportion:** Phase 1 concrete TDD tasks 1–7; later phases task boundaries; no full transcript.

---

## Execution method

User requested **TDD implement** in current session. This session is no longer Plan mode. Use inline `executing-plans`. **This response generated plan; implementation begins with Task 1 after workspace + ledger + baseline.** Current worktree isolated.
