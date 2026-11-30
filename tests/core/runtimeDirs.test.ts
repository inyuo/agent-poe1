import { test } from 'node:test';
import assert from 'node:assert/strict';

import { appDataDir, localAppDataDir, resolvePobRuntimeDir } from '../../src/core/runtimeDirs.ts';

test('Windows appDataDir uses %APPDATA% then appName; fallback ~\\AppData\\Roaming', () => {
  assert.equal(
    appDataDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Roaming\\agent-poe1',
  );
  assert.equal(
    appDataDir({}, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Roaming\\agent-poe1',
  );
});

test('Windows localAppDataDir uses %LOCALAPPDATA% then appName; fallback ~\\AppData\\Local', () => {
  assert.equal(
    localAppDataDir({ LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local' }, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Local\\agent-poe1',
  );
  assert.equal(
    localAppDataDir({}, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Local\\agent-poe1',
  );
});

test('never targets Program Files', () => {
  const a = appDataDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32', 'C:\\Users\\me', 'agent-poe1');
  assert.ok(!/Program Files/i.test(a));
});

test('resolvePobRuntimeDir = appDataDir + pob-runtime (Windows)', () => {
  assert.equal(
    resolvePobRuntimeDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Roaming\\agent-poe1\\pob-runtime',
  );
});

test('POSIX appDataDir uses ~/.config/<app>; pob-runtime under it', () => {
  assert.equal(appDataDir({}, 'linux', '/home/me', 'agent-poe1'), '/home/me/.config/agent-poe1');
  assert.equal(resolvePobRuntimeDir({}, 'linux', '/home/me', 'agent-poe1'), '/home/me/.config/agent-poe1/pob-runtime');
});

test('trailing separators on bases are normalized', () => {
  assert.equal(
    appDataDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming\\' }, 'win32', 'C:\\Users\\me', 'agent-poe1'),
    'C:\\Users\\me\\AppData\\Roaming\\agent-poe1',
  );
});

test('pobRuntimeDirFor per-user under appData + appName + pob-runtime; not Program Files', async () => {
  const { pobRuntimeDirFor } = await import('../../src/core/runtimeDirs.ts');
  assert.equal(pobRuntimeDirFor('C:\\Users\\me\\AppData\\Roaming', 'agent-poe1', 'win32'), 'C:\\Users\\me\\AppData\\Roaming\\agent-poe1\\pob-runtime');
  assert.ok(!/Program Files/i.test(pobRuntimeDirFor('C:\\Users\\me\\AppData\\Roaming', 'agent-poe1', 'win32')));
  assert.equal(pobRuntimeDirFor('/home/me/.config', 'agent-poe1', 'linux'), '/home/me/.config/agent-poe1/pob-runtime');
});
