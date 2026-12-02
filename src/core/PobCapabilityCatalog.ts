export type PobFeatureGroup =
  | 'lifecycle'
  | 'build-io'
  | 'read-only-diagnosis'
  | 'what-if'
  | 'data'
  | 'trade'
  | 'agent-skill'
  | 'unknown';

export type PobCommandMode = 'read' | 'what-if' | 'bootstrap' | 'lifecycle' | 'build-io' | 'data' | 'trade' | 'agent-skill' | 'unknown';

export interface PobCommandSpec {
  id: string;
  label: string;
  group: PobFeatureGroup;
  cli: string[];
  mode: PobCommandMode;
  json: boolean;
  inputSchema?: unknown;
  readOnly: boolean;
}

export interface PobCapabilityCatalog {
  cliVersion?: string;
  generatedAt: string;
  commands: PobCommandSpec[];
  raw?: unknown;
}

export interface ParsePobCapabilityCatalogOptions {
  generatedAt: string;
  cliVersion?: string;
}

export function parsePobCapabilityCatalog(raw: unknown, opts: ParsePobCapabilityCatalogOptions): PobCapabilityCatalog {
  const cliVersion = opts.cliVersion ?? readStringProp(raw, 'cliVersion') ?? readStringProp(raw, 'version') ?? readStringProp(raw, 'pobVersion');
  const commands = extractCommands(raw).map(normalizeCommand).filter((c): c is PobCommandSpec => c !== null);
  return { cliVersion, generatedAt: opts.generatedAt, commands, raw };
}

function extractCommands(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (!isRecord(raw)) return [];
  const commands = raw.commands ?? raw.subcommands ?? raw.command;
  if (Array.isArray(commands)) return commands;
  if (isRecord(commands)) return Object.entries(commands).map(([name, value]) => isRecord(value) ? { name, ...value } : { name, value });
  return [];
}

function normalizeCommand(input: unknown): PobCommandSpec | null {
  if (typeof input === 'string') {
    const id = input.trim();
    if (!id) return null;
    return { id, label: id, group: 'unknown', cli: [id], mode: 'unknown', json: false, readOnly: true };
  }
  if (!isRecord(input)) return null;

  const id = readStringProp(input, 'id') ?? readStringProp(input, 'name') ?? readStringProp(input, 'command');
  if (!id) return null;

  const cli = readStringArray(input.cli) ?? readStringArray(input.args) ?? [id];
  const mode = readMode(input.mode) ?? readMode(input.type) ?? inferMode(id);
  const group = readGroup(input.group) ?? inferGroup(id, mode);
  const json = typeof input.json === 'boolean' ? input.json : false;
  const readOnly = typeof input.readOnly === 'boolean' ? input.readOnly : mode !== 'what-if' && !/self-update|update|apply|trade write|trade-write/i.test(id);
  const label = readStringProp(input, 'label') ?? readStringProp(input, 'title') ?? id;

  const inputSchema = input.inputSchema ?? input.schema;
  return {
    id,
    label,
    group,
    cli,
    mode,
    json,
    ...(inputSchema === undefined ? {} : { inputSchema }),
    readOnly,
  };
}

function readMode(value: unknown): PobCommandMode | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'read' || normalized === 'read-only' || normalized === 'readonly') return 'read';
  if (normalized === 'what-if' || normalized === 'whatif') return 'what-if';
  if (normalized === 'bootstrap') return 'bootstrap';
  if (normalized === 'lifecycle') return 'lifecycle';
  if (normalized === 'build-io' || normalized === 'build_io') return 'build-io';
  if (normalized === 'data') return 'data';
  if (normalized === 'trade') return 'trade';
  if (normalized === 'agent-skill') return 'agent-skill';
  return 'unknown';
}

function readGroup(value: unknown): PobFeatureGroup | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'lifecycle') return 'lifecycle';
  if (normalized === 'build-io' || normalized === 'build_io') return 'build-io';
  if (normalized === 'read-only-diagnosis' || normalized === 'readonly' || normalized === 'read-only') return 'read-only-diagnosis';
  if (normalized === 'what-if' || normalized === 'whatif') return 'what-if';
  if (normalized === 'data') return 'data';
  if (normalized === 'trade') return 'trade';
  if (normalized === 'agent-skill') return 'agent-skill';
  return 'unknown';
}

function inferMode(id: string): PobCommandMode {
  if (/self-update|update/i.test(id)) return 'lifecycle';
  if (/apply|edit|change|set|add|rm|remove|borrow|rebalance/i.test(id)) return 'what-if';
  if (/bootstrap/i.test(id)) return 'bootstrap';
  if (/trade/i.test(id)) return 'trade';
  return 'read';
}

function inferGroup(id: string, mode: PobCommandMode): PobFeatureGroup {
  if (mode === 'what-if') return 'what-if';
  if (mode === 'trade') return 'trade';
  if (mode === 'bootstrap' || mode === 'lifecycle') return 'lifecycle';
  if (mode === 'build-io') return 'build-io';
  if (mode === 'data') return 'data';
  if (mode === 'agent-skill') return 'agent-skill';
  if (/load|save|export|profile|switch-main|undo|redo|new/i.test(id)) return 'build-io';
  if (/data|wiki|poedb|research|price|meta|timeless|bench/i.test(id)) return 'data';
  if (/summary|audit|diagnose|calc|ground|items|skills|tree|config|map-regex|interactions/i.test(id)) return 'read-only-diagnosis';
  return 'unknown';
}

function readStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean);
  return out.length > 0 ? out : undefined;
}

function readStringProp(value: unknown, key: string): string | undefined {
  if (!isRecord(value)) return undefined;
  const v = value[key];
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
