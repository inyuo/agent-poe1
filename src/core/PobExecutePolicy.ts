import { SECRET_ENV_KEYS } from './pobEnv.ts';

export interface PobExecuteRequest {
  command: string[];
  args?: string[];
  json?: boolean;
  parseJson?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  cwd?: string;
}

export interface PobSafetyPolicy {
  allowApply: false;
  allowTradeWrite: false;
  allowSelfUpdate: false;
  allowShell: false;
  allowSecrets: false;
  allowUnknownEnv: false;
}

export const DEFAULT_POB_SAFETY_POLICY: PobSafetyPolicy = {
  allowApply: false,
  allowTradeWrite: false,
  allowSelfUpdate: false,
  allowShell: false,
  allowSecrets: false,
  allowUnknownEnv: false,
};

export interface PobExecutePolicyError {
  kind:
    | 'invalid-command'
    | 'invalid-args'
    | 'shell-string'
    | 'apply-blocked'
    | 'self-update-blocked'
    | 'update-blocked'
    | 'trade-write-blocked'
    | 'secret-arg-blocked';
  message: string;
}

export type PobExecutePolicyResult =
  | {
      ok: true;
      command: string[];
      args: string[];
      json: boolean;
      parseJson: boolean;
      timeoutMs?: number;
      signal?: AbortSignal;
      cwd?: string;
    }
  | { ok: false; error: PobExecutePolicyError };

const SECRET_KEYS = [...SECRET_ENV_KEYS, 'POB2_POE_COOKIE', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY'];
const SHELL_INJECTION_RE = /(?:;|&&|\|\||\||>>|<|`|\$\()/;

export function evaluatePobExecuteRequest(req: PobExecuteRequest, _policy: PobSafetyPolicy = DEFAULT_POB_SAFETY_POLICY): PobExecutePolicyResult {
  if (!req || !Array.isArray(req.command)) {
    return { ok: false, error: { kind: 'invalid-command', message: 'command must be a string array' } };
  }
  if (req.command.length === 0) {
    return { ok: false, error: { kind: 'invalid-command', message: 'command must not be empty' } };
  }
  if (!req.command.every((v) => typeof v === 'string' && v.trim() !== '')) {
    return { ok: false, error: { kind: 'invalid-command', message: 'command entries must be non-empty strings' } };
  }

  const command = req.command.map((v) => v.trim());
  const args = req.args ?? [];
  if (!Array.isArray(args) || !args.every((v) => typeof v === 'string')) {
    return { ok: false, error: { kind: 'invalid-args', message: 'args must be a string array' } };
  }

  const all = [...command, ...args];
  if (command.some((v) => SHELL_INJECTION_RE.test(v)) || (command.length === 1 && SHELL_INJECTION_RE.test(command[0]))) {
    return { ok: false, error: { kind: 'shell-string', message: 'shell string injection is not allowed; use array args' } };
  }
  if (all.some((v) => SHELL_INJECTION_RE.test(v) && command.length === 1)) {
    return { ok: false, error: { kind: 'shell-string', message: 'shell string injection is not allowed; use array args' } };
  }

  if (all.some(isApplyFlag)) {
    return { ok: false, error: { kind: 'apply-blocked', message: '--apply persistent mutation is blocked' } };
  }

  if (command.some((v) => v.toLowerCase() === 'self-update')) {
    return { ok: false, error: { kind: 'self-update-blocked', message: 'pob self-update is blocked' } };
  }
  if (command.some((v) => v.toLowerCase() === 'update')) {
    return { ok: false, error: { kind: 'update-blocked', message: 'pob update is blocked; no silent update' } };
  }
  if (args.some((v) => v.toLowerCase() === '--force')) {
    return { ok: false, error: { kind: 'update-blocked', message: '--force update is blocked' } };
  }

  if (isTradeWrite(all)) {
    return { ok: false, error: { kind: 'trade-write-blocked', message: 'trade write is blocked; trade is read-only' } };
  }

  if (all.some(containsSecretKey)) {
    return { ok: false, error: { kind: 'secret-arg-blocked', message: 'secret keys are not allowed in pob args' } };
  }

  const json = req.json ?? true;
  return {
    ok: true,
    command,
    args,
    json,
    parseJson: req.parseJson ?? json,
    ...(req.timeoutMs === undefined ? {} : { timeoutMs: req.timeoutMs }),
    ...(req.signal === undefined ? {} : { signal: req.signal }),
    ...(req.cwd === undefined ? {} : { cwd: req.cwd }),
  };
}

function isApplyFlag(value: string): boolean {
  const v = value.trim().toLowerCase();
  return v === 'apply' || v.startsWith('apply=') || v === '--apply' || v.startsWith('--apply=') || v === '--apply-plan' || v.startsWith('--apply-plan=');
}

function isTradeWrite(values: string[]): boolean {
  const lower = values.map((v) => v.trim().toLowerCase());
  if (lower.some((v) => v === 'trade-write' || v === 'trade write')) return true;
  if (lower.some((v) => ['buy', 'sell', 'cancel', 'order'].includes(v))) return true;
  for (let i = 0; i < lower.length - 1; i++) {
    if (lower[i] === 'trade' && ['write', 'buy', 'sell', 'cancel', 'order'].includes(lower[i + 1])) return true;
  }
  return false;
}

function containsSecretKey(value: string): boolean {
  const upper = value.toUpperCase();
  return SECRET_KEYS.some((key) => {
    const k = key.toUpperCase();
    return upper === k || upper.startsWith(k + '=') || upper.includes(k + '=') || upper === '--' + k || upper.startsWith('--' + k + '=');
  });
}
