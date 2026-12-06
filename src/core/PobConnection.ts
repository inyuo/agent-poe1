import type { PobCliResolution, PobCliResolutionError } from './PobCliResolver.ts';
import { SECRET_ENV_KEYS } from './pobEnv.ts';
import { redactJsonValue, redactSecrets } from './redact.ts';
import type { PobErrorKind, PobResult } from './types.ts';
import type { PobCliSource } from './PobCliResolver.ts';

export type PobConnectionStatus =
  | 'not-configured'
  | 'not-found'
  | 'not-executable'
  | 'not-bootstrapped'
  | 'ready'
  | 'error';

export interface PobConnection {
  status: PobConnectionStatus;
  cliPath?: string;
  cliSource?: PobCliSource;
  cliVersion?: string;
  engineReady: boolean;
  runtimeDir?: string;
  checkedAt: string;
  message?: string;
  details?: unknown;
}

export interface PobConnectionOptions {
  checkedAt?: string;
  cliPath?: string;
  cliSource?: PobCliSource;
  cliVersion?: string;
  engineReady?: boolean;
  runtimeDir?: string;
  message?: string;
}

export function connectionFromCliResolution(resolution: PobCliResolution, opts: PobConnectionOptions = {}): PobConnection {
  const checkedAt = opts.checkedAt ?? new Date().toISOString();
  const base = {
    engineReady: opts.engineReady ?? false,
    runtimeDir: opts.runtimeDir,
    checkedAt,
  };

  if (resolution.ok) {
    return redactedConnection({
      ...base,
      status: 'not-bootstrapped',
      cliPath: resolution.path ?? opts.cliPath,
      cliSource: resolution.source ?? opts.cliSource,
      cliVersion: opts.cliVersion,
      message: opts.message,
    });
  }

  const kind = resolution.error?.kind;
  return redactedConnection({
    ...base,
    status: cliErrorToStatus(kind),
    cliPath: opts.cliPath,
    cliSource: opts.cliSource,
    cliVersion: opts.cliVersion,
    message: resolution.error?.message ?? opts.message,
  });
}

export function connectionFromPobStatus(status: PobResult, opts: PobConnectionOptions = {}): PobConnection {
  const checkedAt = opts.checkedAt ?? new Date().toISOString();
  const base = {
    cliPath: opts.cliPath,
    cliSource: opts.cliSource,
    cliVersion: opts.cliVersion,
    runtimeDir: opts.runtimeDir,
    checkedAt,
  };

  if (status.ok) {
    return redactedConnection({
      ...base,
      status: 'ready',
      engineReady: opts.engineReady ?? true,
      message: opts.message,
      details: status.data,
    });
  }

  const kind = status.error?.kind;
  return redactedConnection({
    ...base,
    status: pobErrorToStatus(kind),
    engineReady: false,
    message: status.error?.message ?? opts.message,
    details: status.error,
  });
}

export function redactedConnection(connection: PobConnection): PobConnection {
  const sanitizedDetails = sanitizeDetails(redactJsonValue(connection.details, []));
  return {
    ...connection,
    message: connection.message ? redactSecrets(connection.message, []) : undefined,
    details: sanitizedDetails,
  };
}

function cliErrorToStatus(kind: PobCliResolutionError['kind'] | undefined): PobConnectionStatus {
  if (kind === 'not-configured') return 'not-configured';
  if (kind === 'not-found' || kind === 'not-a-file') return 'not-found';
  if (kind === 'not-executable') return 'not-executable';
  return 'error';
}

function pobErrorToStatus(kind: PobErrorKind | undefined): PobConnectionStatus {
  if (kind === 'not-configured') return 'not-configured';
  if (kind === 'not-found') return 'not-found';
  if (kind === 'not-executable') return 'not-executable';
  if (kind === 'not-bootstrapped') return 'not-bootstrapped';
  return 'error';
}

function sanitizeDetails(value: unknown): unknown {
  if (typeof value === 'string') return redactSecrets(value, []);
  if (Array.isArray(value)) return value.map(sanitizeDetails);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSecretKey(key)) {
        out[key] = '***';
        continue;
      }
      out[key] = sanitizeDetails(v);
    }
    return out;
  }
  return value;
}

function isSecretKey(key: string): boolean {
  return SECRET_ENV_KEYS.includes(key) || /secret|token|cookie|sessid|password|api[_-]?key|authorization/i.test(key);
}
