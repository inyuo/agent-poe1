// 把 renderer 的静态文件（html + 纯 JS）复制到 dist/renderer，供 electron-builder 打包。
// renderer 不参与 tsc 编译（它是 sandboxed 纯前端）。
import { cpSync, mkdirSync } from 'node:fs';

const src = new URL('../src/renderer/', import.meta.url);
const dest = new URL('../dist/renderer/', import.meta.url);

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });

// sandboxed CJS preload
const preloadSrc = new URL('../src/preload/index.cjs', import.meta.url);
const preloadDest = new URL('../dist/preload/', import.meta.url);
mkdirSync(preloadDest, { recursive: true });
cpSync(preloadSrc, new URL('index.cjs', preloadDest));
