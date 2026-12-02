import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sanitizePoeSession } from '../../src/core/PoeSession.ts';

test('PoeSession public shape has no secret fields', () => {
  const s = sanitizePoeSession({
    realm: 'global',
    authKind: 'cookie',
    accountName: 'Name#1234',
    characterName: 'char',
    league: 'Standard',
    POESESSID: 'secret',
    sessionSecret: 'secret',
    password: 'secret',
  });

  assert.deepEqual(s, {
    realm: 'global',
    authKind: 'cookie',
    accountName: 'Name#1234',
    characterName: 'char',
    league: 'Standard',
  });
  assert.doesNotMatch(JSON.stringify(s), /secret|POESESSID|password/i);
});

test('PoeSession invalid realm/authKind fall back safely', () => {
  const s = sanitizePoeSession({ realm: 'moon', authKind: 'password', POESESSID: 'x' });
  assert.equal(s.realm, 'global');
  assert.equal(s.authKind, 'public');
});
