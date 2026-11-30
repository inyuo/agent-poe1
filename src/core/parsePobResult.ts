import type { PobResult } from './types.ts';
import { classifyPobError } from './errors.ts';
import { redactSecrets, redactJsonValue } from './redact.ts';

/**
 * 解析 `pob ... --json` 输出。纯函数。
 * - 非零退出 → `ok=false` + `classifyPobError`；stderr 脱敏；
 * - exit 0 + 合法 JSON → `ok` + data；
 * - exit 0 + 空 → `ok` 无 data；
 * - exit 0 + 非 JSON → `invalid-json`（不把不可信输出当成功）；
 * - 保守：尝试从噪声中提取 JSON（首个 {..}/[..]）。
 */
export function parsePobStdout(
  stdout: string,
  exitCode: number,
  stderr: string,
  secrets: readonly string[] = [],
): PobResult {
  const sec = secrets as string[];

  if (exitCode !== 0) {
    const kind = classifyPobError(exitCode, stderr, stdout);
    return {
      ok: false,
      exitCode,
      error: {
        kind,
        message: redactSecrets(`pob exited ${exitCode}`, sec),
        stderr: redactSecrets(stderr, sec),
        exitCode,
      },
    };
  }

  const trimmed = (stdout ?? '').trim();
  if (trimmed === '') return { ok: true, exitCode, data: undefined };

  const parsed = tryParseJson(trimmed);
  if (parsed.ok) return { ok: true, exitCode, data: redactJsonValue(parsed.value, sec) };

  return {
    ok: false,
    exitCode,
    error: {
      kind: 'invalid-json',
      message: 'pob exited 0 but output is not valid JSON',
      stderr: redactSecrets(stderr, sec),
      exitCode,
    },
  };
}

function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  // 直接解析
  try { return { ok: true, value: JSON.parse(text) }; } catch { /* fallthrough */ }

  // 保守提取：首个 { 到末个 } / 首个 [ 到末个 ]
  const candidates: string[] = [];
  const objStart = text.indexOf('{');
  const objEnd = text.lastIndexOf('}');
  if (objStart >= 0 && objEnd > objStart) candidates.push(text.slice(objStart, objEnd + 1));
  const arrStart = text.indexOf('[');
  const arrEnd = text.lastIndexOf(']');
  if (arrStart >= 0 && arrEnd > arrStart) candidates.push(text.slice(arrStart, arrEnd + 1));

  for (const c of candidates) {
    try { return { ok: true, value: JSON.parse(c) }; } catch { /* try next */ }
  }
  return { ok: false };
}
