import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sanitizeAgentProviderConfig, type AgentProviderPublic } from '../../src/core/AgentProvider.ts';

test('AgentProviderPublic has no apiKey field', () => {
  const input = {
    providerKind: 'openai-compatible',
    baseUrl: 'https://api.example.com/v1',
    model: 'gpt-x',
    apiKey: 'sk-secret',
    OPENAI_API_KEY: 'sk-secret',
  };

  const sanitized = sanitizeAgentProviderConfig(input);
  assert.deepEqual(sanitized, {
    providerKind: 'openai-compatible',
    baseUrl: 'https://api.example.com/v1',
    model: 'gpt-x',
    stream: true,
  });
  assert.doesNotMatch(JSON.stringify(sanitized), /sk-secret|apiKey|OPENAI_API_KEY/i);

  const publicShape: AgentProviderPublic = { ...sanitized, hasApiKey: false, encryptionAvailable: true };
  assert.equal('apiKey' in publicShape, false);
});

test('AgentProvider baseUrl requires https or local http and no embedded secret', () => {
  assert.equal(sanitizeAgentProviderConfig({ baseUrl: 'http://evil.example.com', model: 'm' }).baseUrl, undefined);
  assert.equal(sanitizeAgentProviderConfig({ baseUrl: 'https://user:pass@api.example.com', model: 'm' }).baseUrl, undefined);
  assert.equal(sanitizeAgentProviderConfig({ baseUrl: 'http://127.0.0.1:11434', model: 'm' }).baseUrl, 'http://127.0.0.1:11434');
});

test('ModelScope OpenAI-compatible defaults are applied without api key', () => {
  assert.deepEqual(sanitizeAgentProviderConfig({}), {
    providerKind: 'openai-compatible',
    baseUrl: 'https://api-inference.modelscope.cn/v1',
    model: 'deepseek-ai/DeepSeek-V4-Pro-0813',
    stream: true,
  });
});

test('invalid provider kind falls back to openai-compatible', () => {
  assert.equal(sanitizeAgentProviderConfig({ providerKind: 'evil', model: 'm' }).providerKind, 'openai-compatible');
});
