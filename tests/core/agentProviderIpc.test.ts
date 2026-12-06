import { test } from 'node:test';
import assert from 'node:assert/strict';

import { registerAgentProviderIpc } from '../../src/main/agentProviderIpc.ts';
import { AgentProviderClient } from '../../src/core/AgentProviderClient.ts';
import type { AgentProviderStore } from '../../src/main/agentProviderStore.ts';

type Handler = (event: any, ...args: any[]) => Promise<unknown> | unknown;

function fakeIpc(): { handle: (channel: string, handler: Handler) => void; handlers: Map<string, Handler> } {
  const handlers = new Map<string, Handler>();
  return { handlers, handle: (channel, handler) => handlers.set(channel, handler) };
}

function fakeStore(): AgentProviderStore {
  return {
    save: () => ({ providerKind: 'openai-compatible', model: 'gpt-x', hasApiKey: true, encryptionAvailable: true }),
    status: () => ({ providerKind: 'openai-compatible', model: 'gpt-x', hasApiKey: true, encryptionAvailable: true }),
    clear: () => undefined,
    getApiKey: () => 'sk-secret',
  } as unknown as AgentProviderStore;
}

test('agent provider IPC exposes configure/status/clear/call, no getSecret', async () => {
  const ipc = fakeIpc();
  const apiClient = new AgentProviderClient(async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'ok' } }] }), text: async () => JSON.stringify({ choices: [{ delta: { content: 'ok' } }] }) }));
  registerAgentProviderIpc({ store: fakeStore(), apiClient, ipc });

  assert.equal(ipc.handlers.has('agent-provider:configure'), true);
  assert.equal(ipc.handlers.has('agent-provider:status'), true);
  assert.equal(ipc.handlers.has('agent-provider:clear'), true);
  assert.equal(ipc.handlers.has('agent-provider:call'), true);
  assert.equal(ipc.handlers.has('agent-provider:getSecret'), false);

  const result = await ipc.handlers.get('agent-provider:configure')!({}, { providerKind: 'openai-compatible', model: 'gpt-x', apiKey: 'sk-secret' });
  assert.doesNotMatch(JSON.stringify(result), /sk-secret/);

  const call = await ipc.handlers.get('agent-provider:call')!({}, { messages: [{ role: 'user', content: 'hi' }], apiKey: 'renderer-secret' });
  assert.equal((call as { ok: boolean }).ok, true);
  assert.doesNotMatch(JSON.stringify(call), /renderer-secret|sk-secret/);
});
