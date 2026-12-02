import type { AgentProviderConfig } from './AgentProvider.ts';
import type { PoeHttpResponse } from './PoeApiClient.ts';

export type AgentProviderMessageRole = 'system' | 'user' | 'assistant';

export interface AgentProviderMessage {
  role: AgentProviderMessageRole;
  content: string;
}

export interface AgentProviderCallRequest {
  messages: AgentProviderMessage[];
  system?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  stream?: boolean;
}

export interface AgentProviderCallData {
  text: string;
  providerKind: string;
  model?: string;
}

export type AgentProviderApiErrorKind = 'not-configured' | 'auth-required' | 'rate-limited' | 'network-error' | 'invalid-json' | 'provider-error' | 'unknown';

export interface AgentProviderApiError {
  kind: AgentProviderApiErrorKind;
  message: string;
  status?: number;
}

export type AgentProviderCallResult = { ok: true; data: AgentProviderCallData } | { ok: false; error: AgentProviderApiError };

export interface AgentProviderFetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export type AgentProviderFetch = (url: string, init?: AgentProviderFetchInit) => Promise<PoeHttpResponse>;

export class AgentProviderClient {
  private readonly fetchImpl: AgentProviderFetch;

  constructor(fetchImpl: AgentProviderFetch) {
    this.fetchImpl = fetchImpl;
  }

  async call(config: AgentProviderConfig, apiKey: string | undefined, req: AgentProviderCallRequest): Promise<AgentProviderCallResult> {
    if (!config.model.trim()) return { ok: false, error: { kind: 'not-configured', message: 'model is required' } };
    const baseUrl = providerBaseUrl(config);
    if (!baseUrl) return { ok: false, error: { kind: 'not-configured', message: 'baseUrl is required' } };

    const controller = new AbortController();
    const timeout = req.timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), req.timeoutMs);
    const signal = combineSignals(req.signal, controller.signal);

    try {
      if (config.providerKind === 'anthropic') return await callAnthropic(this.fetchImpl, baseUrl, config, apiKey, req, signal);
      return await callOpenAiCompatible(this.fetchImpl, baseUrl, config, apiKey, req, signal);
    } catch {
      return { ok: false, error: { kind: 'network-error', message: 'model provider request failed' } };
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}

async function callOpenAiCompatible(fetchImpl: AgentProviderFetch, baseUrl: string, config: AgentProviderConfig, apiKey: string | undefined, req: AgentProviderCallRequest, signal?: AbortSignal): Promise<AgentProviderCallResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey?.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

  const stream = req.stream ?? config.stream ?? true;
  const body = {
    model: config.model,
    messages: req.messages,
    max_tokens: req.maxTokens ?? 1024,
    stream,
    ...(req.temperature === undefined ? {} : { temperature: req.temperature }),
  };

  const response = await fetchImpl(appendPath(baseUrl, 'chat/completions'), { method: 'POST', headers, body: JSON.stringify(body), signal });
  if (!response.ok) return httpError(response);

  if (stream) {
    let raw: string;
    try { raw = await response.text(); } catch { return invalidJson(response.status); }
    const text = extractOpenAiStreamText(raw);
    if (text === undefined) return { ok: false, error: { kind: 'invalid-json', message: 'model provider returned no stream text', status: response.status } };
    return { ok: true, data: { text, providerKind: config.providerKind } };
  }

  let json: unknown;
  try { json = await response.json(); } catch { return invalidJson(response.status); }
  const text = extractOpenAiText(json);
  if (text === undefined) return { ok: false, error: { kind: 'invalid-json', message: 'model provider returned no text', status: response.status } };
  return { ok: true, data: { text, providerKind: config.providerKind, ...(modelFromResponse(json) ? { model: modelFromResponse(json) } : {}) } };
}

async function callAnthropic(fetchImpl: AgentProviderFetch, baseUrl: string, config: AgentProviderConfig, apiKey: string | undefined, req: AgentProviderCallRequest, signal?: AbortSignal): Promise<AgentProviderCallResult> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01' };
  if (apiKey?.trim()) headers['x-api-key'] = apiKey.trim();

  const messages = req.messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
  const body = {
    model: config.model,
    max_tokens: req.maxTokens ?? 1024,
    messages,
    ...(req.system ? { system: req.system } : {}),
    ...(req.temperature === undefined ? {} : { temperature: req.temperature }),
  };

  const response = await fetchImpl(appendPath(baseUrl, 'messages'), { method: 'POST', headers, body: JSON.stringify(body), signal });
  if (!response.ok) return httpError(response);
  let json: unknown;
  try { json = await response.json(); } catch { return invalidJson(response.status); }
  const text = extractAnthropicText(json);
  if (text === undefined) return { ok: false, error: { kind: 'invalid-json', message: 'model provider returned no text', status: response.status } };
  return { ok: true, data: { text, providerKind: config.providerKind, ...(modelFromResponse(json) ? { model: modelFromResponse(json) } : {}) } };
}

function providerBaseUrl(config: AgentProviderConfig): string | undefined {
  if (config.baseUrl) return safeBaseUrl(config.baseUrl);
  if (config.providerKind === 'openai-compatible') return 'https://api.openai.com/v1';
  if (config.providerKind === 'anthropic') return 'https://api.anthropic.com/v1';
  return undefined;
}

function safeBaseUrl(baseUrl: string): string | undefined {
  try {
    const url = new URL(baseUrl.trim());
    if (url.username || url.password) return undefined;
    if (url.hostname.toLowerCase() === 'api.github.com') return undefined;
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1'))) return undefined;
    return url.toString().replace(/\/$/, '');
  } catch { return undefined; }
}

function appendPath(baseUrl: string, path: string): string {
  if (baseUrl.endsWith(`/${path}`)) return baseUrl;
  return `${baseUrl.replace(/\/$/, '')}/${path}`;
}

async function httpError(response: PoeHttpResponse): Promise<AgentProviderCallResult> {
  try { await response.text(); } catch { /* ignore */ }
  const status = response.status;
  if (status === 401 || status === 403) return { ok: false, error: { kind: 'auth-required', message: 'model provider auth required', status } };
  if (status === 429) return { ok: false, error: { kind: 'rate-limited', message: 'model provider rate limited', status } };
  return { ok: false, error: { kind: 'provider-error', message: `model provider error status ${status}`, status } };
}

function invalidJson(status?: number): AgentProviderCallResult {
  return { ok: false, error: { kind: 'invalid-json', message: 'model provider returned invalid JSON', status } };
}

function extractOpenAiText(json: unknown): string | undefined {
  if (!isRecord(json) || !Array.isArray(json.choices)) return undefined;
  const first = json.choices[0];
  if (!isRecord(first)) return undefined;
  const message = first.message;
  if (isRecord(message)) {
    const content = message.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) return content.filter(isRecord).map((p) => typeof p.text === 'string' ? p.text : '').join('');
  }
  const delta = first.delta;
  if (isRecord(delta) && typeof delta.content === 'string') return delta.content;
  if (typeof first.text === 'string') return first.text;
  return undefined;
}

function extractOpenAiStreamText(raw: string): string | undefined {
  let out = '';
  let sawData = false;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    sawData = true;
    try {
      const json = JSON.parse(data) as unknown;
      if (!isRecord(json) || !Array.isArray(json.choices)) continue;
      const first = json.choices[0];
      if (!isRecord(first)) continue;
      const delta = first.delta;
      if (isRecord(delta) && typeof delta.content === 'string') out += delta.content;
      else if (typeof first.text === 'string') out += first.text;
    } catch { /* ignore malformed stream chunks */ }
  }
  if (!sawData) return extractOpenAiText(parseJson(raw)) ?? undefined;
  return out || undefined;
}

function parseJson(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return undefined; }
}

function extractAnthropicText(json: unknown): string | undefined {
  if (!isRecord(json) || !Array.isArray(json.content)) return undefined;
  const parts = json.content.filter(isRecord).map((p) => typeof p.text === 'string' ? p.text : '').join('');
  return parts || undefined;
}

function modelFromResponse(json: unknown): string | undefined {
  return isRecord(json) && typeof json.model === 'string' ? json.model : undefined;
}

function combineSignals(a?: AbortSignal, b?: AbortSignal): AbortSignal | undefined {
  if (!a) return b;
  if (!b) return a;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (a.aborted || b.aborted) controller.abort();
  a.addEventListener('abort', abort, { once: true });
  b.addEventListener('abort', abort, { once: true });
  return controller.signal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
