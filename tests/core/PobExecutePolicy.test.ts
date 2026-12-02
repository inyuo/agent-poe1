import { test } from 'node:test';
import assert from 'node:assert/strict';

import { evaluatePobExecuteRequest } from '../../src/core/PobExecutePolicy.ts';

test('array command + args preserved', () => {
  const result = evaluatePobExecuteRequest({
    command: ['tree', 'diff'],
    args: ['--against', 'ref', 'with space'],
    json: true,
    parseJson: true,
    timeoutMs: 1000,
    cwd: '/tmp',
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.command, ['tree', 'diff']);
  assert.deepEqual(result.args, ['--against', 'ref', 'with space']);
  assert.equal(result.json, true);
  assert.equal(result.parseJson, true);
  assert.equal(result.timeoutMs, 1000);
  assert.equal(result.cwd, '/tmp');
});

test('reject empty command, non-string, shell string injection', () => {
  assert.equal(evaluatePobExecuteRequest({ command: [] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['status', 1 as unknown as string] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['status; rm -rf /'] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['status && echo hi'] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: 'status' as unknown as string[] }).ok, false);
});

test('reject --apply persistent mutation', () => {
  for (const req of [
    { command: ['item', 'edit'], args: ['--apply'] },
    { command: ['item', 'edit'], args: ['--apply=true'] },
    { command: ['tree', 'change'], args: ['--apply', 'id'] },
    { command: ['rebalance'], args: ['--apply-plan', '1'] },
    { command: ['item', 'edit'], args: ['apply'] },
  ]) {
    assert.equal(evaluatePobExecuteRequest(req).ok, false);
  }
});

test('reject self-update and silent update', () => {
  assert.equal(evaluatePobExecuteRequest({ command: ['self-update'] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['pob', 'self-update'] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['update'] }).ok, false);
  assert.equal(evaluatePobExecuteRequest({ command: ['update'], args: ['--force'] }).ok, false);
});

test('reject trade write', () => {
  for (const command of [
    ['trade', 'write'],
    ['trade-write'],
    ['trade', 'buy'],
    ['trade', 'sell'],
    ['trade', 'cancel'],
    ['trade', 'order'],
  ]) {
    assert.equal(evaluatePobExecuteRequest({ command }).ok, false);
  }
});

test('reject secret keys in args', () => {
  for (const arg of [
    'POESESSID=abc',
    '--POESESSID', 'POE_COOKIE=abc',
    'POE_CN_SESSID=abc',
    'POE_CN_COOKIE=abc',
    'POB2_POE_COOKIE=abc',
    'OPENAI_API_KEY=sk',
    'ANTHROPIC_API_KEY=anthropic',
  ]) {
    assert.equal(evaluatePobExecuteRequest({ command: ['status'], args: [arg] }).ok, false);
  }
});

test('no shell / no unknown env fields', () => {
  const result = evaluatePobExecuteRequest({
    command: ['status'],
    args: ['--json'],
    ...( { shell: true, env: { OPENAI_API_KEY: 'x' } } as Record<string, unknown> ),
  });
  assert.equal(result.ok, true);
  assert.equal('shell' in result, false);
  assert.equal('env' in result, false);
});
