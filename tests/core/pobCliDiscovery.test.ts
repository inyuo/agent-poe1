import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolvePobCliFromApp } from '../../src/main/pobCliDiscovery.ts';

test('main POB_EXE wins before bundled/PATH/known-location', () => {
  const isFile = (p: string): boolean =>
    p === '/custom/pob' ||
    p === '/app/resources/pob/pob' ||
    p === '/bin/pob' ||
    p === '/home/u/.local/bin/pob';

  const r = resolvePobCliFromApp({
    env: { POB_EXE: '/custom/pob', PATH: '/bin', HOME: '/home/u' },
    platform: 'darwin',
    appPath: '/app',
    resourcesPath: '/app/resources',
    home: '/home/u',
    exists: isFile,
    isFile,
    isExecutable: () => true,
  });

  assert.equal(r.ok, true);
  assert.equal(r.source, 'explicit');
  assert.equal(r.path, '/custom/pob');
});

test('main explicit POB_EXE invalid does not fall back', () => {
  const r = resolvePobCliFromApp({
    env: { POB_EXE: '/missing/pob', PATH: '/bin', HOME: '/home/u' },
    platform: 'darwin',
    appPath: '/app',
    resourcesPath: '/app/resources',
    home: '/home/u',
    exists: (p) => p === '/bin/pob',
    isFile: (p) => p === '/bin/pob',
    isExecutable: () => true,
  });

  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'not-found');
  assert.deepEqual(r.checked, ['/missing/pob']);
});

test('main empty resources/pob directory is not returned', () => {
  const r = resolvePobCliFromApp({
    env: { PATH: '', HOME: '/home/u' },
    platform: 'darwin',
    appPath: '/app',
    resourcesPath: '/app/resources',
    home: '/home/u',
    exists: (p) => p === '/app/resources/pob' || p === '/app/resources/pob/pob',
    isFile: () => false,
    isExecutable: () => true,
  });

  assert.equal(r.ok, false);
  assert.notEqual(r.path, '/app/resources/pob');
});
