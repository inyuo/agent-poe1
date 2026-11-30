import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildPobEnv, POB_ENV_ALLOWLIST, SECRET_ENV_KEYS, pobRuntimeDir } from '../../src/core/pobEnv.ts';

test('POB_* allowlist names', () => {
  for (const k of ['POB_LANG', 'POB_PROXY', 'POB_GITHUB_MIRROR', 'POB_OFFLINE', 'POB_RUNTIME_DIR']) {
    assert.ok(POB_ENV_ALLOWLIST.includes(k), k);
  }
});

test('secret env keys listed', () => {
  for (const k of ['POESESSID', 'POE_COOKIE', 'POE_CN_SESSID', 'POE_CN_COOKIE']) assert.ok(SECRET_ENV_KEYS.includes(k), k);
});

test('unknown variables are stripped', () => {
  const out = buildPobEnv({ FOO: '1', BAR: '2', POB_LANG: 'en' }, {}, {});
  assert.equal(out.FOO, undefined);
  assert.equal(out.BAR, undefined);
  assert.equal(out.POB_LANG, 'en');
});

test('POB_* allowlist passed through from base', () => {
  const out = buildPobEnv({ POB_OFFLINE: '1', POB_PROXY: 'http://127.0.0.1:7890', POB_LANG: 'zh-CN' }, {}, {});
  assert.equal(out.POB_OFFLINE, '1');
  assert.equal(out.POB_PROXY, 'http://127.0.0.1:7890');
  assert.equal(out.POB_LANG, 'zh-CN');
});

test('non-allowlisted POB-like names are stripped', () => {
  const out = buildPobEnv({ POB_SECRET_THING: 'x', POB2_POE_COOKIE: 'y' }, {}, {});
  assert.equal(out.POB_SECRET_THING, undefined);
  assert.equal(out.POB2_POE_COOKIE, undefined); // 不从 base 透传 secret
});

test('secret keys in base are NOT copied', () => {
  const out = buildPobEnv({ POESESSID: 'secret1', POE_COOKIE: 'secret2', POE_CN_SESSID: 'secret3', POE_CN_COOKIE: 'secret4' }, {}, {});
  assert.equal(out.POESESSID, undefined);
  assert.equal(out.POE_COOKIE, undefined);
  assert.equal(out.POE_CN_SESSID, undefined);
  assert.equal(out.POE_CN_COOKIE, undefined);
});

test('secrets can only be injected explicitly via `secrets`', () => {
  const out = buildPobEnv({}, {}, { POESESSID: 'injected', POE_CN_SESSID: 'cn' });
  assert.equal(out.POESESSID, 'injected');
  assert.equal(out.POE_CN_SESSID, 'cn');
});

test('overrides cannot set secret keys', () => {
  const out = buildPobEnv({}, { POESESSID: 'nope', POE_COOKIE: 'nope' }, {});
  assert.equal(out.POESESSID, undefined);
  assert.equal(out.POE_COOKIE, undefined);
});

test('overrides apply to allowed POB keys and cannot inject unknown keys', () => {
  const out = buildPobEnv({ POB_LANG: 'en' }, { POB_LANG: 'zh-TW', POB_OFFLINE: '1', EVIL: 'x' }, {});
  assert.equal(out.POB_LANG, 'zh-TW');
  assert.equal(out.POB_OFFLINE, '1');
  assert.equal(out.EVIL, undefined);
});

test('empty secret values are not injected', () => {
  const out = buildPobEnv({}, {}, { POESESSID: '', POE_COOKIE: '   ' });
  assert.equal(out.POESESSID, undefined);
  assert.equal(out.POE_COOKIE, undefined);
});

test('system passthrough keeps minimal Windows/POSIX keys (not secrets)', () => {
  const out = buildPobEnv(
    { PATH: 'C:\\bin', SYSTEMROOT: 'C:\\Windows', TEMP: 'C:\\t', HOME: '/h', LANG: 'C', SECRET: 'x' },
    {}, {},
  );
  assert.equal(out.PATH, 'C:\\bin');
  assert.equal(out.SYSTEMROOT, 'C:\\Windows');
  assert.equal(out.TEMP, 'C:\\t');
  assert.equal(out.SECRET, undefined);
});

test('does not mutate inputs', () => {
  const base = { POB_LANG: 'en', FOO: '1' };
  const overrides = { POB_OFFLINE: '1' };
  const secrets = { POESESSID: 's' };
  const snap = JSON.stringify({ base, overrides, secrets });
  buildPobEnv(base, overrides, secrets);
  assert.equal(JSON.stringify({ base, overrides, secrets }), snap);
});

test('pobRuntimeDir per-user under appData + appName + pob-runtime', () => {
  assert.equal(pobRuntimeDir('C:\\Users\\me\\AppData\\Roaming', 'agent-poe1', 'win32'), 'C:\\Users\\me\\AppData\\Roaming\\agent-poe1\\pob-runtime');
  assert.equal(pobRuntimeDir('/home/me/.config', 'agent-poe1', 'linux'), '/home/me/.config/agent-poe1/pob-runtime');
});

// ---- final review fixes (Important #1) ----
test('secrets can only inject secret keys, not arbitrary keys or system keys', () => {
  const out = buildPobEnv({ PATH: 'C:\\bin' }, {}, { EVIL: 'x', PATH: 'evil', FOO: '1', POB_LANG: 'en' });
  assert.equal(out.EVIL, undefined);
  assert.equal(out.FOO, undefined);
  assert.equal(out.POB_LANG, undefined);      // POB_* 不经 secrets 注入（仅 SECRET_ENV_KEYS）
  assert.equal(out.PATH, 'C:\\bin');          // 不被 secrets 覆盖
});

test('secrets cannot override system keys like PATH/SYSTEMROOT', () => {
  const out = buildPobEnv({ SYSTEMROOT: 'C:\\Windows' }, {}, { SYSTEMROOT: 'evil', PATH: 'evil' });
  assert.equal(out.SYSTEMROOT, 'C:\\Windows');
  assert.notEqual(out.PATH, 'evil');
});

test('secret keys can be injected via secrets (SECRET_ENV_KEYS)', () => {
  const out = buildPobEnv({}, {}, { POESESSID: 's', POE_COOKIE: 'c', POE_CN_SESSID: 'cn', POE_CN_COOKIE: 'cnc' });
  assert.equal(out.POESESSID, 's');
  assert.equal(out.POE_COOKIE, 'c');
  assert.equal(out.POE_CN_SESSID, 'cn');
  assert.equal(out.POE_CN_COOKIE, 'cnc');
});
