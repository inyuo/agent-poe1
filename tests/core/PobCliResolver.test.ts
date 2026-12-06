import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolvePobCli } from '../../src/core/PobCliResolver.ts';

test('explicit pob file wins over bundled/PATH/known-location', () => {
  const isFile = (p: string): boolean =>
    p === '/custom/pob' ||
    p === '/app/resources/pob/pob' ||
    p === '/bin/pob' ||
    p === '/opt/pob/pob';

  const result = resolvePobCli({
    platform: 'linux',
    explicitPath: '/custom/pob',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: ['/bin'],
    knownLocations: ['/opt/pob/pob'],
    exeNames: ['pob'],
    isFile,
    isExecutable: () => true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.source, 'explicit');
  assert.equal(result.path, '/custom/pob');
  assert.deepEqual(result.checked, ['/custom/pob']);
});

test('explicit missing pob file returns not-found and does not fall back', () => {
  const result = resolvePobCli({
    platform: 'linux',
    explicitPath: '/custom/missing-pob',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: ['/bin'],
    knownLocations: ['/opt/pob/pob'],
    exeNames: ['pob'],
    isFile: (p: string) => p !== '/custom/missing-pob',
    isExecutable: () => true,
  });

  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-found');
  assert.deepEqual(result.checked, ['/custom/missing-pob']);
});

test('explicit directory returns not-a-file and does not fall back', () => {
  const result = resolvePobCli({
    platform: 'linux',
    explicitPath: '/app/resources/pob',
    bundledPaths: [],
    pathDirs: ['/bin'],
    knownLocations: [],
    exeNames: ['pob'],
    exists: () => true,
    isFile: (p: string) => p !== '/app/resources/pob',
    isExecutable: () => true,
  });

  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-a-file');
  assert.deepEqual(result.checked, ['/app/resources/pob']);
});

test('explicit non-executable pob file returns not-executable', () => {
  const result = resolvePobCli({
    platform: 'linux',
    explicitPath: '/custom/pob',
    bundledPaths: [],
    pathDirs: [],
    knownLocations: [],
    exeNames: ['pob'],
    isFile: (p: string) => p === '/custom/pob',
    isExecutable: () => false,
  });

  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-executable');
});

test('no explicit pob CLI returns not-configured when nothing exists', () => {
  const result = resolvePobCli({
    platform: 'linux',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: ['/bin'],
    knownLocations: ['/opt/pob/pob'],
    exeNames: ['pob'],
    isFile: () => false,
    isExecutable: () => true,
  });

  assert.equal(result.ok, false);
  assert.equal(result.error?.kind, 'not-configured');
});

test('PATH scans exeNames in order within each directory', () => {
  const result = resolvePobCli({
    platform: 'win32',
    bundledPaths: [],
    pathDirs: ['C:\\bin'],
    knownLocations: [],
    exeNames: ['pob.exe', 'pob'],
    isFile: (p: string) => p === 'C:\\bin\\pob' || p === 'C:\\bin\\pob.exe',
    isExecutable: () => true,
  });

  assert.equal(result.ok, true);
  assert.equal(result.path, 'C:\\bin\\pob.exe');
  assert.equal(result.source, 'path');
});

test('Windows uses pob.exe first; POSIX uses pob only', () => {
  const win = resolvePobCli({
    platform: 'win32',
    bundledPaths: ['C:\\app\\resources\\pob'],
    pathDirs: [],
    knownLocations: [],
    isFile: (p: string) => p === 'C:\\app\\resources\\pob\\pob.exe',
    isExecutable: () => true,
  });
  assert.equal(win.path, 'C:\\app\\resources\\pob\\pob.exe');

  const posix = resolvePobCli({
    platform: 'darwin',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: [],
    knownLocations: [],
    isFile: (p: string) => p === '/app/resources/pob/pob',
    isExecutable: () => true,
  });
  assert.equal(posix.path, '/app/resources/pob/pob');
});
