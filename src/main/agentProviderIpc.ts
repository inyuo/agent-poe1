import type { AgentProviderPublic } from '../core/AgentProvider.ts';
import { AgentProviderClient, type AgentProviderCallRequest, type AgentProviderCallResult, type AgentProviderMessage } from '../core/AgentProviderClient.ts';
import type { AgentProviderSaveInput, AgentProviderStore } from './agentProviderStore.ts';
import type { PoeIpcTarget } from './poeIpc.ts';

export interface RegisterAgentProviderIpcOptions {
  store: AgentProviderStore;
  apiClient: AgentProviderClient;
  ipc: PoeIpcTarget;
}

export function registerAgentProviderIpc(opts: RegisterAgentProviderIpcOptions): void {
  const { store, apiClient, ipc } = opts;
  ipc.handle('agent-provider:configure', async (_e, input?: unknown): Promise<AgentProviderPublic> => store.save(sanitizeInput(input)));
  ipc.handle('agent-provider:status', async (): Promise<AgentProviderPublic> => store.status());
  ipc.handle('agent-provider:clear', async (): Promise<AgentProviderPublic> => { store.clear(); return store.status(); });
  ipc.handle('agent-provider:call', async (_e, input?: unknown): Promise<AgentProviderCallResult> => {
    return apiClient.call(store.status(), store.getApiKey(), sanitizeAgentProviderCall(input));
  });
}

function sanitizeInput(input: unknown): AgentProviderSaveInput {
  const o = isRecord(input) ? input : {};
  return {
    ...(typeof o.providerKind === 'string' ? { providerKind: o.providerKind } : {}),
    ...(typeof o.baseUrl === 'string' ? { baseUrl: o.baseUrl } : {}),
    ...(typeof o.model === 'string' ? { model: o.model } : {}),
    ...(typeof o.stream === 'boolean' ? { stream: o.stream } : {}),
    ...(typeof o.apiKey === 'string' ? { apiKey: o.apiKey } : {}),
  };
}

function sanitizeAgentProviderCall(input: unknown): AgentProviderCallRequest {
  const o = isRecord(input) ? input : {};
  const messages = Array.isArray(o.messages) ? o.messages.filter(isRecord).map(toMessage).filter((m): m is AgentProviderMessage => m !== null) : [];
  return {
    messages,
    ...(typeof o.system === 'string' ? { system: o.system } : {}),
    ...(typeof o.maxTokens === 'number' && Number.isFinite(o.maxTokens) ? { maxTokens: o.maxTokens } : {}),
    ...(typeof o.temperature === 'number' && Number.isFinite(o.temperature) ? { temperature: o.temperature } : {}),
    ...(typeof o.timeoutMs === 'number' && Number.isFinite(o.timeoutMs) ? { timeoutMs: o.timeoutMs } : {}),
    ...(typeof o.stream === 'boolean' ? { stream: o.stream } : {}),
  };
}

function toMessage(value: Record<string, unknown>): AgentProviderMessage | null {
  const role = value.role === 'system' || value.role === 'assistant' || value.role === 'user' ? value.role : 'user';
  if (typeof value.content !== 'string') return null;
  return { role, content: value.content };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
