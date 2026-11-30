import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parsePobStdout } from '../../src/core/parsePobResult.ts';

test('exit 0 + valid JSON object -> ok + data', () => {
  const r = parsePobStdout('{"version":"1.2.3","ready":true}', 0, '');
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { version: '1.2.3', ready: true });
  assert.equal(r.exitCode, 0);
});

test('exit 0 + valid JSON array -> ok + data', () => {
  const r = parsePobStdout('[1,2,3]', 0, '');
  assert.deepEqual(r.data, [1, 2, 3]);
});

test('exit 0 + surrounding whitespace -> ok', () => {
  const r = parsePobStdout('\n  {"a":1}\n', 0, '');
  assert.equal(r.ok, true);
});

test('exit 0 + noise around JSON -> conservative extract', () => {
  const r = parsePobStdout('log line\n{"a":1}\nmore logs', 0, '');
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { a: 1 });
});

test('exit 0 + empty stdout -> ok, no data', () => {
  const r = parsePobStdout('   ', 0, '');
  assert.equal(r.ok, true);
  assert.equal(r.data, undefined);
});

test('exit 0 + non-JSON stdout -> invalid-json (not trusted as success)', () => {
  const r = parsePobStdout('hello not json', 0, '');
  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'invalid-json');
});

test('exit nonzero -> ok=false + classify + stderr preserved', () => {
  const r = parsePobStdout('', 1, 'something failed');
  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'nonzero-exit');
  assert.equal(r.exitCode, 1);
});

test('exit nonzero + 429 -> rate-limited', () => {
  const r = parsePobStdout('', 1, 'HTTP 429');
  assert.equal(r.error?.kind, 'rate-limited');
});

test('stderr is redacted in error', () => {
  const r = parsePobStdout('', 1, 'fail POESESSID=deadbeef', [], ['deadbeef']);
  assert.ok(!String(r.error?.stderr).includes('deadbeef'));
  assert.ok(!r.error?.message.includes('deadbeef'));
});

test('UTF-8 content preserved', () => {
  const r = parsePobStdout('{"name":"流放之路","mod":"+# 生命"}', 0, '');
  assert.deepEqual(r.data, { name: '流放之路', mod: '+# 生命' });
});
