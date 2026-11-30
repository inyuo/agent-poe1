import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildPobArgs, buildBootstrapArgs, NO_JSON_COMMANDS } from '../../src/core/pobArgs.ts';

test('feature commands get --json appended', () => {
  assert.deepEqual(buildPobArgs(['status']), ['status', '--json']);
  assert.deepEqual(buildPobArgs(['load', 'X'], { json: true }), ['load', 'X', '--json']);
  assert.deepEqual(buildPobArgs(['compare'], { json: true, extra: ['--target', 't'] }), ['compare', '--target', 't', '--json']);
});

test('json can be disabled', () => {
  assert.deepEqual(buildPobArgs(['status'], { json: false }), ['status']);
});

test('--version / bootstrap / lang / _daemon / help never get --json', () => {
  assert.deepEqual(buildPobArgs(['--version']), ['--version']);
  assert.deepEqual(buildPobArgs(['bootstrap']), ['bootstrap']);
  assert.deepEqual(buildPobArgs(['lang', 'en']), ['lang', 'en']);
  assert.deepEqual(buildPobArgs(['_daemon', '--help']), ['_daemon', '--help']);
  assert.deepEqual(buildPobArgs(['--help']), ['--help']);
  assert.ok(NO_JSON_COMMANDS.has('--version'));
  assert.ok(NO_JSON_COMMANDS.has('bootstrap'));
});

test('does not append --json twice', () => {
  assert.deepEqual(buildPobArgs(['status', '--json']), ['status', '--json']);
  assert.deepEqual(buildPobArgs(['status'], { extra: ['--json'] }), ['status', '--json']);
});

test('does not mutate the input command array', () => {
  const command = ['load', 'X'];
  const snap = JSON.stringify(command);
  buildPobArgs(command, { extra: ['--target', 't'] });
  assert.equal(JSON.stringify(command), snap);
});

test('arguments with spaces stay a single array element (no shell splitting)', () => {
  const args = buildPobArgs(['load', 'C:\\My Builds\\a build.xml']);
  assert.ok(args.includes('C:\\My Builds\\a build.xml'));
  assert.ok(!args.some((a) => a.includes('"') && a.includes(' '))); // 不加引号、不拆
});

test('buildBootstrapArgs minimal', () => {
  assert.deepEqual(buildBootstrapArgs(), ['bootstrap']);
});

test('buildBootstrapArgs with from-dir / no-zh / proxy', () => {
  assert.deepEqual(
    buildBootstrapArgs({ fromDir: 'C:\\PobTools', noZh: true, proxy: 'http://127.0.0.1:7890' }),
    ['bootstrap', '--from-dir', 'C:\\PobTools', '--no-zh', '--proxy', 'http://127.0.0.1:7890'],
  );
});

test('buildBootstrapArgs never adds --json', () => {
  assert.ok(!buildBootstrapArgs({ noZh: true }).includes('--json'));
});
