import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_LLM_CONFIG,
  normalizeLlmConfig,
  sanitizeLlmConfigPatch,
  validateLlmBaseUrl,
  buildChatCompletionsUrl,
  buildChatCompletionsRequest,
  extractChatCompletionText,
  redactApiKey,
  toPublicLlmConfig,
} from '../../src/core/llmConfig.ts';

test('DEFAULT_LLM_CONFIG: disabled, OpenAI-compatible, no secret inside', () => {
  assert.equal(DEFAULT_LLM_CONFIG.enabled, false);
  assert.equal(DEFAULT_LLM_CONFIG.apiStyle, 'openai-compatible');
  assert.ok(DEFAULT_LLM_CONFIG.baseUrl.startsWith('https://'));
  assert.ok(!('apiKey' in DEFAULT_LLM_CONFIG));
});

test('normalizeLlmConfig: fills defaults, keeps only known fields', () => {
  const c = normalizeLlmConfig({ enabled: true, baseUrl: ' http://127.0.0.1:11434/v1 ', model: ' llama3 ' });
  assert.equal(c.enabled, true);
  assert.equal(c.baseUrl, 'http://127.0.0.1:11434/v1');
  assert.equal(c.model, 'llama3');
  assert.equal(c.apiStyle, 'openai-compatible');
  assert.ok(!('apiKey' in c));
});

test('normalizeLlmConfig: invalid input falls back to safe defaults', () => {
  const c = normalizeLlmConfig({ enabled: 'yes', baseUrl: 'javascript:alert(1)', model: 42, apiStyle: 'nope' });
  assert.equal(c.enabled, false);
  assert.equal(c.baseUrl, DEFAULT_LLM_CONFIG.baseUrl);
  assert.equal(c.model, DEFAULT_LLM_CONFIG.model);
  assert.equal(c.apiStyle, 'openai-compatible');
});

test('validateLlmBaseUrl: http/https only, no userinfo, no hash', () => {
  assert.ok(validateLlmBaseUrl('https://api.openai.com/v1'));
  assert.ok(validateLlmBaseUrl('http://localhost:11434/v1'));
  assert.ok(validateLlmBaseUrl('http://127.0.0.1:1234/v1'));
  assert.ok(!validateLlmBaseUrl('javascript:alert(1)'));
  assert.ok(!validateLlmBaseUrl('file:///etc/passwd'));
  assert.ok(!validateLlmBaseUrl('https://user:pass@example.com/v1'));
  assert.ok(!validateLlmBaseUrl('https://example.com/v1#frag'));
  assert.ok(!validateLlmBaseUrl('not a url'));
  assert.ok(!validateLlmBaseUrl(''));
});

test('buildChatCompletionsUrl: appends /chat/completions, trims trailing slash, no duplicate', () => {
  assert.equal(buildChatCompletionsUrl('https://api.openai.com/v1'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://api.openai.com/v1/'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://x.example/v1/chat/completions'), 'https://x.example/v1/chat/completions');
  assert.equal(buildChatCompletionsUrl('https://x.example/v1/chat/completions/'), 'https://x.example/v1/chat/completions');
});

test('buildChatCompletionsRequest: generic OpenAI-compatible POST; key only in Authorization header', () => {
  const req = buildChatCompletionsRequest(
    { enabled: true, baseUrl: 'https://api.example.com/v1', model: 'm', apiStyle: 'openai-compatible' },
    'sk-secret-123',
    [{ role: 'user', content: 'ping' }],
  );
  assert.equal(req.url, 'https://api.example.com/v1/chat/completions');
  assert.equal(req.method, 'POST');
  assert.equal(req.headers['Content-Type'], 'application/json');
  assert.equal(req.headers.Authorization, 'Bearer sk-secret-123');
  const body = JSON.parse(req.body);
  assert.equal(body.model, 'm');
  assert.deepEqual(body.messages, [{ role: 'user', content: 'ping' }]);
  // key 不进 body / url
  assert.ok(!req.body.includes('sk-secret-123'));
  assert.ok(!req.url.includes('sk-secret-123'));
});

test('buildChatCompletionsRequest: no Authorization header when no key (local servers)', () => {
  const req = buildChatCompletionsRequest(
    { enabled: true, baseUrl: 'http://127.0.0.1:11434/v1', model: 'llama3', apiStyle: 'openai-compatible' },
    undefined,
    [{ role: 'user', content: 'hi' }],
  );
  assert.ok(!('Authorization' in req.headers));
});

test('extractChatCompletionText: choices[0].message.content; null when malformed', () => {
  assert.equal(extractChatCompletionText({ choices: [{ message: { content: 'pong' } }] }), 'pong');
  assert.equal(extractChatCompletionText({ choices: [] }), null);
  assert.equal(extractChatCompletionText({}), null);
  assert.equal(extractChatCompletionText(null), null);
  assert.equal(extractChatCompletionText('nope'), null);
});

test('redactApiKey: removes key literal, keeps rest; empty key no-op', () => {
  assert.equal(redactApiKey('Bearer sk-abc then sk-abc', 'sk-abc'), 'Bearer *** then ***');
  assert.equal(redactApiKey('nothing', ''), 'nothing');
  assert.equal(redactApiKey('nothing', undefined), 'nothing');
});

test('toPublicLlmConfig: never contains api key material', () => {
  const pub = toPublicLlmConfig(
    { enabled: true, baseUrl: 'https://api.openai.com/v1', model: 'm', apiStyle: 'openai-compatible' },
    { hasApiKey: true, secureStorageAvailable: true },
  );
  assert.equal(pub.hasApiKey, true);
  assert.equal(pub.secureStorageAvailable, true);
  assert.ok(!JSON.stringify(pub).toLowerCase().includes('key":"'));
  assert.ok(!('apiKey' in pub));
});

test('sanitizeLlmConfigPatch: IPC whitelist; length caps; no unknown keys', () => {
  const p = sanitizeLlmConfigPatch({
    enabled: true,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    apiStyle: 'openai-compatible',
    apiKey: 'sk-xyz',
    clearApiKey: true,
    POB_RUNTIME_DIR: '/evil',
    secretsEnv: { POESESSID: 'x' },
    extraArgs: ['--json'],
  });
  assert.deepEqual(p, {
    enabled: true,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    apiStyle: 'openai-compatible',
    apiKey: 'sk-xyz',
    clearApiKey: true,
  });
});

test('sanitizeLlmConfigPatch: trims apiKey whitespace; blank kept empty for caller to drop', () => {
  const p = sanitizeLlmConfigPatch({ apiKey: '  sk-xyz \n\t' });
  assert.equal(p.apiKey, 'sk-xyz');
  assert.deepEqual(sanitizeLlmConfigPatch({ apiKey: '   ' }), { apiKey: '' });
});

test('buildChatCompletionsRequest: trims key in Bearer; blank key -> no Authorization', () => {
  const cfg = { enabled: true, baseUrl: 'https://api.example.com/v1', model: 'm', apiStyle: 'openai-compatible' as const };
  const req = buildChatCompletionsRequest(cfg, '  sk-abc\n', [{ role: 'user', content: 'ping' }]);
  assert.equal(req.headers.Authorization, 'Bearer sk-abc');
  const blank = buildChatCompletionsRequest(cfg, '   ', [{ role: 'user', content: 'ping' }]);
  assert.ok(!('Authorization' in blank.headers));
});

test('sanitizeLlmConfigPatch: invalid types dropped; baseUrl validated; lengths capped', () => {
  const p = sanitizeLlmConfigPatch({
    enabled: 'yes',
    baseUrl: 'javascript:alert(1)',
    model: 123,
    apiStyle: 'evil',
    apiKey: 42,
    clearApiKey: 'yes',
  });
  assert.deepEqual(p, {});
  const huge = sanitizeLlmConfigPatch({ model: 'x'.repeat(10_000), apiKey: 'k'.repeat(10_000), baseUrl: 'https://a.example/' + 'p'.repeat(10_000) });
  assert.ok((huge.model?.length ?? 0) <= 256);
  assert.ok((huge.apiKey?.length ?? 0) <= 8192);
  assert.ok(!('baseUrl' in huge));
  assert.deepEqual(sanitizeLlmConfigPatch(null), {});
  assert.deepEqual(sanitizeLlmConfigPatch('x'), {});
});
