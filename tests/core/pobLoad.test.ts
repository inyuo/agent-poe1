import test from 'node:test';
import assert from 'node:assert/strict';

import { sanitizePobLoad, pobLoadArgs } from '../../src/core/pobLoad.ts';
import { evaluatePobExecuteRequest } from '../../src/core/PobExecutePolicy.ts';

test('sanitizePobLoad: only safe read-only fields', () => {
  const r = sanitizePobLoad({ source: 'build.txt', realm: 'cn', league: '永久', charName: 'x', stage: '1', spec: '1', itemSet: '1', skillSet: '1', target: 'poe1', apply: true, json: false });
  assert.equal(r.source, 'build.txt');
  assert.equal(r.realm, 'cn');
  assert.equal(r.target, 'poe1');
  assert.ok(!('apply' in r));
});

test('pobLoadArgs: pob load ... --json; read-only; no apply; source as single arg', () => {
  const args = pobLoadArgs(sanitizePobLoad({ source: 'my build.txt', realm: 'pc' }));
  assert.equal(args[0], 'load');
  assert.ok(args.includes('my build.txt'));
  assert.ok(args.includes('--json'));
  assert.ok(!args.includes('--apply'));
  assert.ok(args.includes('--realm'));
});

test('PobExecutePolicy: pob load read-only passes; --apply blocked; secret arg blocked', () => {
  assert.ok(evaluatePobExecuteRequest({ command: ['load', 'build.txt'], json: true }).ok);
  assert.ok(!evaluatePobExecuteRequest({ command: ['load', 'build.txt', '--apply'], json: true }).ok);
  assert.ok(!evaluatePobExecuteRequest({ command: ['load', 'POESESSID=x'], json: true }).ok);
});
