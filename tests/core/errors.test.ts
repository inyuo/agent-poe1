import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classifyPobError, type PobErrorKind } from '../../src/core/errors.ts';

// 每个 case 命名它要抓的 break：分类错误 / 优先级错误 / 退出码错误。
// 期望值是手推的字面量，不复用被测代码。

test('clean run is unknown (no error to classify)', () => {
  assert.equal(classifyPobError(0, '', ''), 'unknown');
});

test('nonzero exit with no recognizable cause -> nonzero-exit', () => {
  assert.equal(classifyPobError(1, 'something failed', ''), 'nonzero-exit');
});

test('null exit (no close code) with no cause -> nonzero-exit when not explicitly clean', () => {
  // 无退出码 + 无信号语义：保守当作非零，不假装成功。
  assert.equal(classifyPobError(null, 'killed', ''), 'nonzero-exit');
});

test('HTTP 429 / rate limit / Retry-After -> rate-limited', () => {
  assert.equal(classifyPobError(1, 'HTTP 429 Too Many Requests', ''), 'rate-limited');
  assert.equal(classifyPobError(1, 'rate limit exceeded', ''), 'rate-limited');
  assert.equal(classifyPobError(3, 'Retry-After: 5', ''), 'rate-limited');
  assert.equal(classifyPobError(1, '', 'too many requests'), 'rate-limited');
});

test('HTTP 401/403 / unauthorized / bad session -> auth-required', () => {
  assert.equal(classifyPobError(3, 'HTTP 401 Unauthorized', ''), 'auth-required');
  assert.equal(classifyPobError(3, 'HTTP 403 Forbidden', ''), 'auth-required');
  assert.equal(classifyPobError(1, 'invalid session; check POESESSID', ''), 'auth-required');
  assert.equal(classifyPobError(1, 'authentication required', ''), 'auth-required');
});

test('Cloudflare challenge -> cloudflare (and outranks 403)', () => {
  assert.equal(classifyPobError(3, 'Cloudflare attention required', ''), 'cloudflare');
  assert.equal(classifyPobError(3, 'HTTP 403 cf_clearance required', ''), 'cloudflare');
  assert.equal(classifyPobError(1, 'Checking your browser before accessing', ''), 'cloudflare');
});

test('Cloudflare outranks auth-required', () => {
  assert.equal(classifyPobError(3, 'HTTP 403 Forbidden; Cloudflare', ''), 'cloudflare');
});

test('rate-limited outranks auth-required when both present', () => {
  assert.equal(classifyPobError(1, 'HTTP 429; retry-after', 'HTTP 403'), 'rate-limited');
});

test('engine not bootstrapped -> not-bootstrapped', () => {
  assert.equal(classifyPobError(1, 'pob is not bootstrapped; run `pob bootstrap`', ''), 'not-bootstrapped');
  assert.equal(classifyPobError(1, 'no engine found', ''), 'not-bootstrapped');
  assert.equal(classifyPobError(1, 'engine not initialized', ''), 'not-bootstrapped');
});

test('explicit notFound flag -> not-found', () => {
  assert.equal(classifyPobError(null, 'spawn pob.exe ENOENT', '', { notFound: true }), 'not-found');
});

test('explicit timeout flag -> timeout', () => {
  assert.equal(classifyPobError(null, '', '', { timeout: true }), 'timeout');
});

test('explicit cancelled flag -> cancelled', () => {
  assert.equal(classifyPobError(null, '', '', { cancelled: true }), 'cancelled');
});

test('stderr and stdout are both scanned', () => {
  assert.equal(classifyPobError(1, '', 'HTTP 429 in body'), 'rate-limited');
  assert.equal(classifyPobError(1, 'HTTP 403', '', {}), 'auth-required');
});

test('not-found/timeout/cancelled flags outrank text classification', () => {
  assert.equal(classifyPobError(1, 'HTTP 429', '', { notFound: true }), 'not-found');
  assert.equal(classifyPobError(1, 'HTTP 429', '', { timeout: true }), 'timeout');
  assert.equal(classifyPobError(1, 'HTTP 429', '', { cancelled: true }), 'cancelled');
});

test('result type is a PobErrorKind', () => {
  const k: PobErrorKind = classifyPobError(1, 'x', '');
  assert.ok(typeof k === 'string');
});
