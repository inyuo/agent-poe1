import type { PobErrorFlags, PobErrorKind } from './types.ts';

export type { PobErrorFlags, PobErrorKind } from './types.ts';

/**
 * 把 `pob` 的失败分类为 PobErrorKind。纯函数。
 *
 * 优先级：显式 flag（not-found/timeout/cancelled）> 429 rate-limited >
 * Cloudflare > 401/403 auth-required > not-bootstrapped > nonzero-exit > unknown。
 * **不绕过任何风控**，只分类；**不假装成功**。
 */
export function classifyPobError(
  exitCode: number | null,
  stderr: string,
  stdout: string,
  flags: PobErrorFlags = {},
): PobErrorKind {
  if (flags.notFound) return 'not-found';
  if (flags.timeout) return 'timeout';
  if (flags.cancelled) return 'cancelled';

  const hay = `${stderr ?? ''}\n${stdout ?? ''}`.toLowerCase();

  // 429 / 限流
  if (/\b429\b/.test(hay) || /rate.?limit/.test(hay) || /too many requests/.test(hay) || /retry-after/.test(hay)) {
    return 'rate-limited';
  }

  // Cloudflare（先于 401/403，因为 Cloudflare 常返回 403）。**不尝试绕过。**
  if (/cloudflare/.test(hay) || /cf_clearance/.test(hay) || /attention required/.test(hay) || /checking your browser/.test(hay)) {
    return 'cloudflare';
  }

  // 401/403 / 会话失效
  if (/\b401\b/.test(hay) || /\b403\b/.test(hay) || /unauthorized/.test(hay) || /forbidden/.test(hay) ||
      /invalid session/.test(hay) || /authentication required/.test(hay) || /poesessid/.test(hay)) {
    return 'auth-required';
  }

  // 引擎未 bootstrap
  if (/not bootstrapped/.test(hay) || /not initialized/.test(hay) || /no engine/.test(hay) ||
      /engine not/.test(hay) || /\bbootstrap\b/.test(hay)) {
    return 'not-bootstrapped';
  }

  if (exitCode !== 0) return 'nonzero-exit';
  return 'unknown';
}
