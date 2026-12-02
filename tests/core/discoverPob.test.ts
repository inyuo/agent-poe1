import { test } from 'node:test';
import assert from 'node:assert/strict';

import { discoverPob, joinPath, defaultExeNames } from '../../src/core/discoverPob.ts';
import type { Platform } from '../../src/core/types.ts';

function existsSet(set: string[]): (p: string) => boolean {
  const s = new Set(set);
  return (p: string) => s.has(p);
}

test('defaultExeNames: win32 prefers pob.exe then pob; POSIX only pob', () => {
  assert.deepEqual(defaultExeNames('win32'), ['pob.exe', 'pob']);
  assert.deepEqual(defaultExeNames('darwin'), ['pob']);
  assert.deepEqual(defaultExeNames('linux'), ['pob']);
});

test('joinPath uses platform separator and avoids duplicate separator', () => {
  assert.equal(joinPath('win32', 'C:\\apps\\pob', 'pob.exe'), 'C:\\apps\\pob\\pob.exe');
  assert.equal(joinPath('win32', 'C:\\apps\\pob\\', 'pob.exe'), 'C:\\apps\\pob\\pob.exe');
  assert.equal(joinPath('linux', '/opt/pob', 'pob'), '/opt/pob/pob');
  assert.equal(joinPath('darwin', '/opt/pob/', 'pob'), '/opt/pob/pob');
});

test('bundled wins over PATH and known-location', () => {
  const exeNames = defaultExeNames('win32');
  const r = discoverPob({
    platform: 'win32',
    bundledPaths: ['C:\\app\\resources\\pob\\pob.exe'],
    pathDirs: ['C:\\bin'],
    knownLocations: ['C:\\known\\pob.exe'],
    exeNames,
    exists: existsSet(['C:\\app\\resources\\pob\\pob.exe', 'C:\\bin\\pob.exe', 'C:\\known\\pob.exe']),
  });
  assert.equal(r?.source, 'bundled');
  assert.equal(r?.exePath, 'C:\\app\\resources\\pob\\pob.exe');
});

test('PATH used when no bundled', () => {
  const r = discoverPob({
    platform: 'win32',
    bundledPaths: ['C:\\app\\resources\\pob\\pob.exe'],
    pathDirs: ['C:\\bin', 'C:\\tools'],
    knownLocations: ['C:\\known\\pob.exe'],
    exeNames: defaultExeNames('win32'),
    exists: existsSet(['C:\\tools\\pob.exe', 'C:\\known\\pob.exe']),
  });
  assert.equal(r?.source, 'path');
  assert.equal(r?.exePath, 'C:\\tools\\pob.exe');
});

test('PATH scans exeNames in order within a dir', () => {
  const r = discoverPob({
    platform: 'win32',
    bundledPaths: [],
    pathDirs: ['C:\\bin'],
    knownLocations: [],
    exeNames: ['pob.exe', 'pob'],
    exists: existsSet(['C:\\bin\\pob', 'C:\\bin\\pob.exe']),
  });
  assert.equal(r?.exePath, 'C:\\bin\\pob.exe'); // pob.exe 先
});

test('known-location used when no bundled/PATH', () => {
  const r = discoverPob({
    platform: 'linux',
    bundledPaths: [],
    pathDirs: ['/usr/bin'],
    knownLocations: ['/opt/pob/pob'],
    exeNames: ['pob'],
    exists: existsSet(['/opt/pob/pob']),
  });
  assert.equal(r?.source, 'known-location');
  assert.equal(r?.exePath, '/opt/pob/pob');
});

test('returns null when nothing exists', () => {
  const r = discoverPob({
    platform: 'win32',
    bundledPaths: ['C:\\x\\pob.exe'],
    pathDirs: ['C:\\bin'],
    knownLocations: ['C:\\y\\pob.exe'],
    exeNames: defaultExeNames('win32'),
    exists: () => false,
  });
  assert.equal(r, null);
});

test('bundledPaths may be directories; scans exeNames inside', () => {
  const r = discoverPob({
    platform: 'win32',
    bundledPaths: ['C:\\app\\resources\\pob'],
    pathDirs: [],
    knownLocations: [],
    exeNames: ['pob.exe', 'pob'],
    exists: existsSet(['C:\\app\\resources\\pob\\pob.exe']),
  });
  assert.equal(r?.source, 'bundled');
  assert.equal(r?.exePath, 'C:\\app\\resources\\pob\\pob.exe');
});

test('empty directory named pob is not returned as exePath', () => {
  const r = discoverPob({
    platform: 'darwin',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: [],
    knownLocations: [],
    exeNames: ['pob'],
    exists: (p) => p === '/app/resources/pob',
    isFile: () => false,
  });
  assert.equal(r, null);
});

test('empty directory named pob does not hide nested pob file', () => {
  const r = discoverPob({
    platform: 'darwin',
    bundledPaths: ['/app/resources/pob'],
    pathDirs: [],
    knownLocations: [],
    exeNames: ['pob'],
    exists: (p) => p === '/app/resources/pob' || p === '/app/resources/pob/pob',
    isFile: (p) => p === '/app/resources/pob/pob',
  });
  assert.equal(r?.source, 'bundled');
  assert.equal(r?.exePath, '/app/resources/pob/pob');
});

test('does not mutate inputs', () => {
  const bundledPaths = ['C:\\a'];
  const pathDirs = ['C:\\bin'];
  const knownLocations = ['C:\\k'];
  const exeNames = ['pob.exe'];
  const snapshot = JSON.stringify({ bundledPaths, pathDirs, knownLocations, exeNames });
  discoverPob({ platform: 'win32' as Platform, bundledPaths, pathDirs, knownLocations, exeNames, exists: () => false });
  assert.equal(JSON.stringify({ bundledPaths, pathDirs, knownLocations, exeNames }), snapshot);
});
