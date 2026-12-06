#!/usr/bin/env node
// 从 vendored `pob4agents-main/poe1/cli` 构建 `pob`/`pob.exe` -> `resources/pob`（**不修改 pob4agents-main；不提交引擎二进制/未授权数据；需联网/uv/pyinstaller；本环境不运行**）。
// PoE1 only; GPL-3.0-or-later + NOTICES; 不打包 PobTools/未授权数据; `pob bootstrap` 引擎 per-user POB_RUNTIME_DIR。
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'pob4agents-main', 'poe1', 'cli');
const out = join(root, 'resources', 'pob');

if (!existsSync(cli)) { console.error(`pob4agents-main not found: ${cli}`); process.exit(1); }
mkdirSync(out, { recursive: true });

function run(cmd, args, cwd) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: false, windowsHide: true });
  if (r.status !== 0) { console.error(`failed: ${cmd}`); process.exit(r.status ?? 1); }
}

// uv sync + pyinstaller (需联网; PoE1; 不改 pob4agents-main)
run('uv', ['sync', '--project', cli, '--extra', 'dev'], root);
run('uv', ['run', '--project', cli, 'pyinstaller', '--noconfirm', '--clean', join(cli, 'packaging', 'pob.spec')], root);

const dist = join(root, 'dist', 'pob');
if (existsSync(dist)) cpSync(dist, out, { recursive: true });
// 复制许可/署名
for (const [from, to] of [[join(cli, 'LICENSE'), join(out, 'LICENSE')], [join(cli, 'NOTICES.md'), join(out, 'NOTICES.md')], [join(root, 'pob4agents-main', 'LICENSE'), join(out, 'POB4AGENTS-LICENSE')]]) {
  if (existsSync(from)) cpSync(from, to);
}
console.log('done -> resources/pob (pob.exe 不提交仓库; 打包 electron-builder extraResources)');
