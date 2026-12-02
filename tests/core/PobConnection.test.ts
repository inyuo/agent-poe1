import { test } from 'node:test';
import assert from 'node:assert/strict';

import { connectionFromCliResolution, connectionFromPobStatus, redactedConnection } from '../../src/core/PobConnection.ts';
import type { PobResult } from '../../src/core/types.ts';

test('connectionFromCliResolution maps not-configured', () => {
  const c = connectionFromCliResolution(
    { ok: false, checked: [], error: { kind: 'not-configured', message: 'pob CLI is not configured' } },
    { checkedAt: '2026-12-02T00:00:00.000Z' },
  );
  assert.equal(c.status, 'not-configured');
  assert.equal(c.engineReady, false);
  assert.equal(c.checkedAt, '2026-12-02T00:00:00.000Z');
});

test('connectionFromCliResolution maps not-found', () => {
  const c = connectionFromCliResolution({
    ok: false,
    checked: ['/missing/pob'],
    error: { kind: 'not-found', message: 'pob CLI not found' },
  });
  assert.equal(c.status, 'not-found');
});

test('connectionFromCliResolution maps not-a-file to not-found', () => {
  const c = connectionFromCliResolution({
    ok: false,
    checked: ['/app/resources/pob'],
    error: { kind: 'not-a-file', message: 'pob CLI is not a file' },
  });
  assert.equal(c.status, 'not-found');
});

test('connectionFromCliResolution maps not-executable', () => {
  const c = connectionFromCliResolution({
    ok: false,
    checked: ['/custom/pob'],
    error: { kind: 'not-executable', message: 'pob CLI is not executable' },
  });
  assert.equal(c.status, 'not-executable');
});

test('connectionFromCliResolution maps CLI found but engine not checked to not-bootstrapped', () => {
  const c = connectionFromCliResolution({
    ok: true,
    path: '/custom/pob',
    source: 'explicit',
    checked: ['/custom/pob'],
  });
  assert.equal(c.status, 'not-bootstrapped');
  assert.equal(c.cliPath, '/custom/pob');
  assert.equal(c.cliSource, 'explicit');
  assert.equal(c.engineReady, false);
});

test('connectionFromPobStatus maps ready', () => {
  const status: PobResult = { ok: true, exitCode: 0, data: { daemon: 'ok' } };
  const c = connectionFromPobStatus(status, { cliPath: '/custom/pob', cliSource: 'explicit', cliVersion: '0.11.1', engineReady: true });
  assert.equal(c.status, 'ready');
  assert.equal(c.engineReady, true);
  assert.equal(c.cliVersion, '0.11.1');
  assert.deepEqual(c.details, { daemon: 'ok' });
});

test('connectionFromPobStatus maps not-bootstrapped', () => {
  const status: PobResult = { ok: false, exitCode: 1, error: { kind: 'not-bootstrapped', message: 'engine not bootstrapped' } };
  const c = connectionFromPobStatus(status);
  assert.equal(c.status, 'not-bootstrapped');
  assert.equal(c.engineReady, false);
});

test('connectionFromPobStatus maps not-found / not-executable / not-configured', () => {
  assert.equal(connectionFromPobStatus({ ok: false, exitCode: null, error: { kind: 'not-found', message: 'x' } }).status, 'not-found');
  assert.equal(connectionFromPobStatus({ ok: false, exitCode: null, error: { kind: 'not-executable', message: 'x' } }).status, 'not-executable');
  assert.equal(connectionFromPobStatus({ ok: false, exitCode: null, error: { kind: 'not-configured', message: 'x' } }).status, 'not-configured');
});

test('connectionFromPobStatus maps invalid-json and other errors to error', () => {
  assert.equal(connectionFromPobStatus({ ok: false, exitCode: 0, error: { kind: 'invalid-json', message: 'x' } }).status, 'error');
  assert.equal(connectionFromPobStatus({ ok: false, exitCode: 1, error: { kind: 'unknown', message: 'x' } }).status, 'error');
});

test('redactedConnection removes secrets from message and details without mutating', () => {
  const input = {
    status: 'error' as const,
    engineReady: false,
    checkedAt: '2026-12-02T00:00:00.000Z',
    message: 'POESESSID=abc123 failed',
    details: {
      POESESSID: 'abc123',
      POE_COOKIE: 'cookie',
      OPENAI_API_KEY: 'sk-test',
      nested: { ANTHROPIC_API_KEY: 'anthropic', safe: 'ok' },
    },
  };
  const out = redactedConnection(input);
  assert.notEqual(out, input);
  assert.doesNotMatch(JSON.stringify(out), /abc123|cookie|sk-test|anthropic/);
  assert.match(JSON.stringify(out), /\*\*\*/);
  assert.equal(JSON.stringify(input.details).includes('abc123'), true);
});
