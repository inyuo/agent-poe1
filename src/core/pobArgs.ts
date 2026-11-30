/** 这些 `pob` 子命令不追加 `--json`（对照 pob4agents 文档）。 */
export const NO_JSON_COMMANDS: ReadonlySet<string> = new Set([
  '--version',
  '-v',
  'bootstrap',
  'lang',
  '_daemon',
  'self-update',
  'changelog',
  'map-regex',
  'help',
  '--help',
  '-h',
]);

export interface BuildPobArgsOptions {
  /** 功能命令是否追加 `--json`（默认 true）。 */
  json?: boolean;
  /** 额外透传参数（数组，不拼 shell 字符串）。 */
  extra?: string[];
}

/**
 * 构造 `pob` 参数数组。**不拼 shell 字符串、不加引号、不 mutate 输入**；含空格参数保留为单元素。
 */
export function buildPobArgs(command: string[], opts: BuildPobArgsOptions = {}): string[] {
  const { json = true, extra = [] } = opts;
  const base = [...command];
  const combined = [...base, ...extra];

  const wantJson = json && !isNoJsonCommand(base[0]);
  if (wantJson && !combined.includes('--json')) combined.push('--json');
  return combined;
}

function isNoJsonCommand(name: string | undefined): boolean {
  if (!name) return true;
  return NO_JSON_COMMANDS.has(name);
}

export interface BuildBootstrapArgsOptions {
  /** 离线导入引擎目录。 */
  fromDir?: string;
  /** 只装英文引擎、不装中文词典。 */
  noZh?: boolean;
  /** 代理 `http://127.0.0.1:<port>`（或用环境 `POB_PROXY`）。 */
  proxy?: string;
}

/** `pob bootstrap [--from-dir P] [--no-zh] [--proxy URL]`。 */
export function buildBootstrapArgs(opts: BuildBootstrapArgsOptions = {}): string[] {
  const args = ['bootstrap'];
  if (opts.fromDir) args.push('--from-dir', opts.fromDir);
  if (opts.noZh) args.push('--no-zh');
  if (opts.proxy) args.push('--proxy', opts.proxy);
  return args;
}
