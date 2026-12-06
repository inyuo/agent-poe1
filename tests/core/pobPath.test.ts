import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizePobDir, pobExeCandidates } from '../../src/core/pobPath.ts';

test('normalizePobDir trims + strips trailing sep', () => {
  assert.equal(normalizePobDir('  C:\\pob\\  '), 'C:\\pob');
  assert.equal(normalizePobDir('/usr/local/pob/'), '/usr/local/pob');
  assert.equal(normalizePobDir(''), '');
});

test('pobExeCandidates: dir or exe; win pob.exe', () => {
  const c = pobExeCandidates('win32', 'C:\\pob');
  assert.ok(c.includes('C:\\pob'));
  assert.ok(c.some((x) => x.endsWith('pob.exe')));
});
