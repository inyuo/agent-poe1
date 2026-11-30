import { test } from 'node:test';
import assert from 'node:assert/strict';

import { redactSecrets, redactEnv, SECRET_ENV_KEYS } from '../../src/core/redact.ts';

test('SECRET_ENV_KEYS includes PoE session keys', () => {
  for (const k of ['POESESSID', 'POE_COOKIE', 'POE_CN_SESSID', 'POE_CN_COOKIE']) assert.ok(SECRET_ENV_KEYS.includes(k));
});

test('replaces provided secret values with *** (no leakage)', () => {
  assert.equal(redactSecrets('token=abc123 done', ['abc123']), 'token=*** done');
  assert.equal(redactSecrets('a b a', ['a']), '*** b ***');
  assert.ok(!redactSecrets('x abc123 y', ['abc123']).includes('abc123'));
});

test('longest secret first (no partial leakage)', () => {
  assert.ok(!redactSecrets('abcdef abc', ['abc', 'abcdef']).includes('abcdef'));
});

test('secret with regex specials is matched literally', () => {
  assert.ok(!redactSecrets('a.b*c[d]', ['.b*c[d']).includes('.b*c[d'));
  assert.ok(!redactSecrets('x a.b+c y', ['a.b+c']).includes('a.b+c'));
});

test('redacts secret-key key=value (no value leakage)', () => {
  const out = redactSecrets('POESESSID=deadbeef; other=1', []);
  assert.ok(!out.includes('deadbeef'));
  assert.ok(out.includes('other=1'));
});

test('redacts secret-key key:value', () => {
  const out = redactSecrets('POE_CN_SESSID: abc123', []);
  assert.ok(!out.includes('abc123'));
});

test('redacts JSON "KEY":"value" secret', () => {
  const out = redactSecrets('{"POESESSID":"zzz","x":1}', []);
  assert.ok(!out.includes('zzz'));
  assert.ok(out.includes('"x":1'));
});

test('empty secrets ignored; empty text safe', () => {
  assert.equal(redactSecrets('hello', ['', '   ']), 'hello');
  assert.equal(redactSecrets('', ['x']), '');
});

test('redactEnv masks secret keys, keeps others, no mutation', () => {
  const env = { POESESSID: 's', POB_LANG: 'en', OTHER: 'x' };
  const snap = JSON.stringify(env);
  const out = redactEnv(env);
  assert.equal(out.POESESSID, '***');
  assert.equal(out.POB_LANG, 'en');
  assert.equal(out.OTHER, 'x');
  assert.equal(JSON.stringify(env), snap);
});

// ---- final review fixes (Important #2/#3) ----
test('redactJsonValue redacts secret values + secret keys recursively, no mutation', async () => {
  const { redactJsonValue } = await import('../../src/core/redact.ts');
  const data = { name: 'ok', POESESSID: 'zzz', nested: { x: 'leak-me', list: ['a', 'leak-me'] }, keep: 1 };
  const snap = JSON.stringify(data);
  const out = redactJsonValue(data, ['leak-me']);
  assert.equal((out as any).POESESSID, '***');
  assert.equal((out as any).nested.x, '***');
  assert.equal((out as any).nested.list[1], '***');
  assert.equal((out as any).nested.list[0], 'a');
  assert.equal((out as any).name, 'ok');
  assert.equal((out as any).keep, 1);
  assert.equal(JSON.stringify(data), snap);
});
