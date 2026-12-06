export type AgentProviderKind = 'openai-compatible' | 'anthropic' | 'custom';

export interface AgentProviderConfig {
  providerKind: AgentProviderKind;
  baseUrl?: string;
  model: string;
  stream?: boolean;
}

export interface AgentProviderPublic extends AgentProviderConfig {
  hasApiKey: boolean;
  encryptionAvailable: boolean;
}

export const DEFAULT_AGENT_PROVIDER_KIND: AgentProviderKind = 'openai-compatible';
export const DEFAULT_AGENT_PROVIDER_BASE_URL = 'https://api-inference.modelscope.cn/v1';
export const DEFAULT_AGENT_PROVIDER_MODEL = 'deepseek-ai/DeepSeek-V4-Pro-0813';

export function sanitizeAgentProviderConfig(input: unknown): AgentProviderConfig {
  const o = isRecord(input) ? input : {};
  const providerKind: AgentProviderKind =
    o.providerKind === 'anthropic' || o.providerKind === 'custom' || o.providerKind === 'openai-compatible'
      ? o.providerKind
      : DEFAULT_AGENT_PROVIDER_KIND;
  const model = typeof o.model === 'string' && o.model.trim() ? o.model.trim() : DEFAULT_AGENT_PROVIDER_MODEL;
  const hasExplicitBaseUrl = typeof o.baseUrl === 'string' && o.baseUrl.trim().length > 0;
  const explicitBaseUrl = sanitizeBaseUrl(o.baseUrl);
  const defaultBaseUrl = providerKind === 'openai-compatible' ? DEFAULT_AGENT_PROVIDER_BASE_URL : providerKind === 'anthropic' ? 'https://api.anthropic.com/v1' : undefined;
  const baseUrl = hasExplicitBaseUrl ? explicitBaseUrl : defaultBaseUrl;
  const stream = o.stream === false ? false : true;
  return { providerKind, model, stream, ...(baseUrl ? { baseUrl } : {}) };
}

function sanitizeBaseUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  let url: URL;
  try { url = new URL(value.trim()); } catch { return undefined; }
  if (url.username || url.password) return undefined;
  if (url.hostname.toLowerCase() === 'api.github.com') return undefined;
  if (url.protocol === 'https:') return url.toString().replace(/\/$/, '');
  if (url.protocol === 'http:' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1')) return url.toString().replace(/\/$/, '');
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
