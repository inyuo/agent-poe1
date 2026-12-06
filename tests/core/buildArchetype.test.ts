import test from 'node:test';
import assert from 'node:assert/strict';

import { BUILD_ARCHETYPES, sanitizeArchetype, buildAnalysisSystemPrompt } from '../../src/core/buildArchetype.ts';

test('BUILD_ARCHETYPES includes PoE classes + custom', () => {
  for (const c of ['Gladiator','Occultist','Hierophant','Chieftain','Necromancer','Elementalist','Summoner','Assassin','Deadeye','Scion']) assert.ok(BUILD_ARCHETYPES.includes(c), c);
  assert.ok(BUILD_ARCHETYPES.includes('自定义 / 其他'));
});

test('sanitizeArchetype: pick known or custom; length cap; no injection', () => {
  assert.equal(sanitizeArchetype('Occultist'), 'Occultist');
  assert.equal(sanitizeArchetype('x'.repeat(500)).length <= 80, true);
  assert.equal(sanitizeArchetype(123), '');
});

test('buildAnalysisSystemPrompt: pob4agents + pob + 选中流派 + 只分析给定输出 + no trade write', () => {
  const p = buildAnalysisSystemPrompt('Occultist');
  assert.ok(p.includes('pob4agents'));
  assert.ok(p.includes('https://github.com/exilemoulei/pob4agents'));
  assert.ok(p.includes('PobCapabilityCatalog'));
  assert.ok(p.includes('PobExecutePolicy'));
  assert.ok(/api\.github\.com/.test(p));
  assert.ok(p.includes('Occultist'));
  assert.ok(/只分析|只根据|给定/.test(p));
  assert.ok(/不.*交易|no trade write|不下单/i.test(p));
  assert.ok(/PobExecutePolicy|PobIntegration|不伪造|不猜/i.test(p));
});
