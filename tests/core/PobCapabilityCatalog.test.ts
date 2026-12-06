import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parsePobCapabilityCatalog } from '../../src/core/PobCapabilityCatalog.ts';

test('parsePobCapabilityCatalog parses explicit commands fixture', () => {
  const raw = {
    cliVersion: '0.11.1',
    commands: [
      { name: 'status', label: 'Status', cli: ['status'], group: 'lifecycle', mode: 'read', json: true, readOnly: true },
      { name: 'trade', label: 'Trade', cli: ['trade'], group: 'trade', mode: 'read', json: true, readOnly: true },
      { name: 'tree change', label: 'Tree change', cli: ['tree', 'change'], group: 'what-if', mode: 'what-if', json: true, readOnly: false },
    ],
  };

  const catalog = parsePobCapabilityCatalog(raw, { generatedAt: '2026-12-02T00:00:00.000Z' });

  assert.equal(catalog.cliVersion, '0.11.1');
  assert.equal(catalog.generatedAt, '2026-12-02T00:00:00.000Z');
  assert.equal(catalog.commands.length, 3);
  assert.deepEqual(catalog.commands[0], {
    id: 'status',
    label: 'Status',
    group: 'lifecycle',
    cli: ['status'],
    mode: 'read',
    json: true,
    readOnly: true,
  });
  assert.equal(catalog.commands[2].readOnly, false);
  assert.deepEqual(catalog.raw, raw);
});

test('unknown pob help json shape preserves raw and does not invent commands', () => {
  const raw = { unexpected: true, commands: 'not-an-array', extra: 1 };
  const catalog = parsePobCapabilityCatalog(raw, { generatedAt: '2026-12-02T00:00:00.000Z', cliVersion: 'unknown' });

  assert.equal(catalog.cliVersion, 'unknown');
  assert.deepEqual(catalog.commands, []);
  assert.deepEqual(catalog.raw, raw);
});

test('pob help json string list becomes unknown read-only commands without invented cli arrays', () => {
  const catalog = parsePobCapabilityCatalog(['status', 'summary'], { generatedAt: '2026-12-02T00:00:00.000Z' });

  assert.equal(catalog.commands.length, 2);
  assert.deepEqual(catalog.commands.map((c) => c.id), ['status', 'summary']);
  assert.deepEqual(catalog.commands.map((c) => c.cli), [['status'], ['summary']]);
  assert.equal(catalog.commands.every((c) => c.group === 'unknown'), true);
  assert.equal(catalog.commands.every((c) => c.readOnly), true);
  assert.deepEqual(catalog.raw, ['status', 'summary']);
});

test('raw apply-capable command is not marked read-only', () => {
  const catalog = parsePobCapabilityCatalog(
    { commands: [{ name: 'item edit', cli: ['item', 'edit'], mode: 'what-if', readOnly: false }] },
    { generatedAt: '2026-12-02T00:00:00.000Z' },
  );

  assert.equal(catalog.commands[0].mode, 'what-if');
  assert.equal(catalog.commands[0].readOnly, false);
});
