// 受控 LLM IPC：白名单 + sanitize；**永不返回 key**；key 仅 main 持有。
import { ipcMain } from 'electron';

import { sanitizeLlmConfigPatch, type LlmTestResult, type PublicLlmConfig } from '../core/llmConfig.ts';
import type { LlmConfigStore } from '../core/llmConfigStore.ts';
import { callLlm, testLlmConnection, type LlmCallResult } from './llmClient.ts';
import type { ChatMessage } from '../core/llmConfig.ts';

/** `llm:get-config` / `llm:set-config` / `llm:clear-api-key` / `llm:test`。 */
export function registerLlmIpc(getStore: () => LlmConfigStore | null): void {
  ipcMain.handle('llm:get-config', async (): Promise<PublicLlmConfig> => {
    const store = getStore();
    return store ? store.getPublicConfig() : emptyPublic();
  });

  ipcMain.handle('llm:set-config', async (_e, patch?: unknown): Promise<PublicLlmConfig> => {
    const store = getStore();
    if (!store) return emptyPublic();
    const p = sanitizeLlmConfigPatch(patch);
    // 非敏感字段
    store.setConfig({
      ...(p.enabled != null ? { enabled: p.enabled } : {}),
      ...(p.baseUrl != null ? { baseUrl: p.baseUrl } : {}),
      ...(p.model != null ? { model: p.model } : {}),
      ...(p.apiStyle != null ? { apiStyle: p.apiStyle } : {}),
    });
    // key 单独处理；空白不存；clearApiKey 优先
    if (p.clearApiKey) store.clearApiKey();
    else if (p.apiKey != null && p.apiKey.trim() !== '') store.setApiKey(p.apiKey);
    return store.getPublicConfig();
  });

  ipcMain.handle('llm:clear-api-key', async (): Promise<PublicLlmConfig> => {
    const store = getStore();
    return store ? store.clearApiKey() : emptyPublic();
  });

  ipcMain.handle('llm:test', async (): Promise<LlmTestResult> => {
    const store = getStore();
    if (!store) return { ok: false, status: null, message: 'LLM 配置存储不可用' };
    return testLlmConnection(store);
  });

  ipcMain.handle('llm:call', async (_e, input?: unknown): Promise<LlmCallResult> => {
    const store = getStore();
    if (!store) return { ok: false, status: null, message: 'LLM 配置存储不可用' };
    const req = sanitizeLlmCall(input);
    return callLlm(store, req);
  });
}

function sanitizeLlmCall(input: unknown): { messages: ChatMessage[]; maxTokens?: number; temperature?: number } {
  const o = (input && typeof input === 'object') ? (input as Record<string, unknown>) : {};
  const messages: ChatMessage[] = Array.isArray(o.messages)
    ? o.messages.filter((m): m is ChatMessage => !!m && typeof m === 'object' && typeof (m as { content?: unknown }).content === 'string')
        .map((m) => ({ role: (m as { role?: unknown }).role === 'system' || (m as { role?: unknown }).role === 'assistant' ? (m as { role: 'system' | 'assistant' }).role : 'user', content: String((m as { content: string }).content).slice(0, 100_000) }))
    : [];
  const out: { messages: ChatMessage[]; maxTokens?: number; temperature?: number } = { messages };
  if (typeof o.maxTokens === 'number' && Number.isFinite(o.maxTokens)) out.maxTokens = Math.max(1, Math.min(100_000, Math.floor(o.maxTokens)));
  if (typeof o.temperature === 'number' && Number.isFinite(o.temperature)) out.temperature = o.temperature;
  return out;
}

function emptyPublic(): PublicLlmConfig {
  return { enabled: false, baseUrl: '', model: '', apiStyle: 'openai-compatible', hasApiKey: false, secureStorageAvailable: false };
}
