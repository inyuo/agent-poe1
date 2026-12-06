import { test } from 'node:test';
import assert from 'node:assert/strict';

import { AgentProviderClient, type AgentProviderFetch } from '../../src/core/AgentProviderClient.ts';

function jsonResponse(status: number, data: unknown): { ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> } {
  return { ok: status >= 200 && status < 300, status, json: async () => data, text: async () => JSON.stringify(data) };
}

test('OpenAI-compatible call posts chat/completions with model + Bearer, no key output', async () => {
  const calls: Array<{ url: string; init?: { method?: string; headers?: Record<string, string>; body?: string } }> = [];
  const fetchImpl: AgentProviderFetch = async (url, init) => {
    calls.push({ url, init });
    return jsonResponse(200, { choices: [{ message: { content: 'hello' } }] });
  };
  const client = new AgentProviderClient(fetchImpl);

  const result = await client.call(
    { providerKind: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' },
    'sk-secret',
    { messages: [{ role: 'user', content: 'hi' }], maxTokens: 100 },
  );

  assert.equal(result.ok, true);
  assert.equal(result.data?.text, 'hello');
  assert.equal(calls[0].url, 'https://api.example.com/v1/chat/completions');
  assert.equal(calls[0].init?.method, 'POST');
  assert.equal(calls[0].init?.headers?.Authorization, 'Bearer sk-secret');
  assert.equal(JSON.parse(calls[0].init?.body ?? '{}').model, 'gpt-x');
  assert.equal(JSON.parse(calls[0].init?.body ?? '{}').max_tokens, 100);
  assert.doesNotMatch(JSON.stringify(result), /sk-secret/);
});

test('OpenAI-compatible streaming response parses SSE text and sends stream=true', async () => {
  const bodies: string[] = [];
  const sse = 'data: {"choices":[{"delta":{"content":"hel"}}]}\n\n' + 'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n' + 'data: [DONE]\n\n';
  const client = new AgentProviderClient(async (_url, init) => {
    bodies.push(init?.body ?? '{}');
    return { ok: true, status: 200, json: async () => ({}), text: async () => sse };
  });

  const result = await client.call(
    { providerKind: 'openai-compatible', baseUrl: 'https://api-inference.modelscope.cn/v1', model: 'deepseek-ai/DeepSeek-V4-Pro-0813', stream: true },
    'secret',
    { messages: [{ role: 'user', content: '你好' }] },
  );

  assert.equal(result.ok, true);
  assert.equal(result.data?.text, 'hello');
  assert.equal(JSON.parse(bodies[0]).stream, true);
  assert.doesNotMatch(JSON.stringify(result), /secret/);
});

test('Anthropic call posts messages with x-api-key + anthropic-version', async () => {
  const calls: Array<{ url: string; init?: { headers?: Record<string, string>; body?: string } }> = [];
  const fetchImpl: AgentProviderFetch = async (url, init) => {
    calls.push({ url, init });
    return jsonResponse(200, { content: [{ type: 'text', text: 'claude says hi' }] });
  };
  const client = new AgentProviderClient(fetchImpl);

  const result = await client.call(
    { providerKind: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-x' },
    'anthropic-secret',
    { system: 'sys', messages: [{ role: 'user', content: 'hi' }], maxTokens: 50 },
  );

  assert.equal(result.ok, true);
  assert.equal(result.data?.text, 'claude says hi');
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].init?.headers?.['x-api-key'], 'anthropic-secret');
  assert.equal(calls[0].init?.headers?.['anthropic-version'], '2023-06-01');
  assert.equal(JSON.parse(calls[0].init?.body ?? '{}').model, 'claude-x');
  assert.equal(JSON.parse(calls[0].init?.body ?? '{}').max_tokens, 50);
  assert.equal(JSON.parse(calls[0].init?.body ?? '{}').system, 'sys');
  assert.doesNotMatch(JSON.stringify(result), /anthropic-secret/);
});

test('not-configured model / baseUrl are honest', async () => {
  const client = new AgentProviderClient(async () => jsonResponse(200, {}));
  const noModel = await client.call({ providerKind: 'custom', model: '', baseUrl: 'https://x.example.com' }, undefined, { messages: [] });
  const noBase = await client.call({ providerKind: 'custom', model: 'm' }, undefined, { messages: [] });
  assert.equal(noModel.ok, false);
  assert.equal((noModel.ok === false ? noModel.error : undefined)?.kind, 'not-configured');
  assert.equal(noBase.ok, false);
  assert.equal((noBase.ok === false ? noBase.error : undefined)?.kind, 'not-configured');
});

test('auth/rate-limit/network/invalid-json no secret leak', async () => {
  const client = new AgentProviderClient(async () => jsonResponse(401, { error: 'secret' }));
  const r = await client.call({ providerKind: 'openai-compatible', baseUrl: 'https://x.example.com', model: 'm' }, 'sk-secret', { messages: [] });
  assert.equal(r.ok, false);
  assert.equal(r.error?.kind, 'auth-required');
  assert.doesNotMatch(JSON.stringify(r), /secret/);

  const rate = new AgentProviderClient(async () => jsonResponse(429, {}));
  const rateResult = await rate.call({ providerKind: 'openai-compatible', baseUrl: 'https://x.example.com', model: 'm' }, 'k', { messages: [] });
  assert.equal(rateResult.ok === false ? rateResult.error.kind : undefined, 'rate-limited');

  const net = new AgentProviderClient(async () => { throw new Error('secret network'); });
  const nr = await net.call({ providerKind: 'openai-compatible', baseUrl: 'https://x.example.com', model: 'm' }, 'k', { messages: [] });
  assert.equal(nr.ok === false ? nr.error.kind : undefined, 'network-error');
  assert.doesNotMatch(JSON.stringify(nr), /secret/);
});
