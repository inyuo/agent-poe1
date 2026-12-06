// 通用大模型 API 配置（纯逻辑；core 不 import Electron）。
// 安全：apiKey 永不出现在 PublicLlmConfig / IPC 返回 / 日志 / 命令行；仅 main 进程持有并加密落盘。

/** 支持的 API 风格。`openai-compatible` = 通用 OpenAI 兼容（POST {base}/chat/completions + Bearer），
 * 覆盖 OpenAI/DeepSeek/Moonshot/Qwen/Zhipu/OpenRouter/SiliconFlow/Ollama/LM Studio/vLLM 等。 */
export const LLM_API_STYLES = ['openai-compatible'] as const;
export type LlmApiStyle = (typeof LLM_API_STYLES)[number];

/** 非敏感配置（**不含 apiKey**）。 */
export interface LlmConfig {
  /** 是否启用（默认 true；**pob/PoE 功能不调用 LLM**；`llm:test`/`llm:call` 仅用户主动；不自动发数据）。 */
  enabled: boolean;
  /** 通用 OpenAI 兼容 API base URL，如 https://api.openai.com/v1、http://127.0.0.1:11434/v1。 */
  baseUrl: string;
  /** 模型名，如 gpt-4o-mini / deepseek-chat / llama3。 */
  model: string;
  apiStyle: LlmApiStyle;
}

/** 回给 renderer 的公开视图：**永不含 key 本身**。 */
export interface PublicLlmConfig extends LlmConfig {
  /** 是否已保存 API key（不回传 key）。 */
  hasApiKey: boolean;
  /** 系统安全存储是否可用（不可用时 key 仅内存、不落明文盘）。 */
  secureStorageAvailable: boolean;
}

/** IPC patch（已 sanitize；apiKey 单独走 main，不进 config.json）。 */
export interface LlmConfigPatch extends Partial<LlmConfig> {
  apiKey?: string;
  clearApiKey?: boolean;
}

/** LLM 连接测试结果（message 已脱敏；不含 key）。 */
export interface LlmTestResult {
  ok: boolean;
  message: string;
  /** HTTP 状态（网络错误为 null）。 */
  status: number | null;
}

export const DEFAULT_LLM_CONFIG: LlmConfig = Object.freeze({
  enabled: true,
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiStyle: 'openai-compatible',
});

const MAX_BASE_URL = 2048;
const MAX_MODEL = 256;
const MAX_API_KEY = 8192;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function normalizeApiStyle(v: unknown): LlmApiStyle {
  return typeof v === 'string' && (LLM_API_STYLES as readonly string[]).includes(v) ? (v as LlmApiStyle) : 'openai-compatible';
}

/** base URL 校验：http/https；无 userinfo；无 hash；长度上限。localhost/127.0.0.1 允许（本地模型）。 */
export function validateLlmBaseUrl(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  const s = v.trim();
  if (s === '' || s.length > MAX_BASE_URL) return false;
  let u: URL;
  try { u = new URL(s); } catch { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (u.username !== '' || u.password !== '') return false;
  if (u.hash !== '') return false;
  return true;
}

/** 规范化配置；非法字段回退安全默认；trim；不保留任何 key。纯函数，不 mutate。 */
export function normalizeLlmConfig(input: unknown): LlmConfig {
  const src = isRecord(input) ? input : {};
  const baseUrlRaw = typeof src.baseUrl === 'string' ? src.baseUrl.trim() : '';
  const modelRaw = typeof src.model === 'string' ? src.model.trim() : '';
  return {
    enabled: src.enabled === undefined ? DEFAULT_LLM_CONFIG.enabled : src.enabled === true,
    baseUrl: validateLlmBaseUrl(baseUrlRaw) ? baseUrlRaw.replace(/\/+$/, '') || DEFAULT_LLM_CONFIG.baseUrl : DEFAULT_LLM_CONFIG.baseUrl,
    model: modelRaw !== '' ? modelRaw.slice(0, MAX_MODEL) : DEFAULT_LLM_CONFIG.model,
    apiStyle: normalizeApiStyle(src.apiStyle),
  };
}

/** IPC 输入白名单 sanitize：只收已知键；类型校验；长度上限；非法 baseUrl 丢弃。**不读/回显已存 key**。 */
export function sanitizeLlmConfigPatch(input: unknown): LlmConfigPatch {
  if (!isRecord(input)) return {};
  const out: LlmConfigPatch = {};
  if (typeof input.enabled === 'boolean') out.enabled = input.enabled;
  if (typeof input.baseUrl === 'string' && input.baseUrl.length <= MAX_BASE_URL && validateLlmBaseUrl(input.baseUrl)) {
    out.baseUrl = input.baseUrl.trim().replace(/\/+$/, '');
  }
  if (typeof input.model === 'string' && input.model.trim() !== '') out.model = input.model.trim().slice(0, MAX_MODEL);
  if (typeof input.apiStyle === 'string' && (LLM_API_STYLES as readonly string[]).includes(input.apiStyle)) out.apiStyle = input.apiStyle as LlmApiStyle;
  if (typeof input.apiKey === 'string') out.apiKey = input.apiKey.trim().slice(0, MAX_API_KEY);
  if (typeof input.clearApiKey === 'boolean') out.clearApiKey = input.clearApiKey;
  return out;
}

/** 生成 chat/completions URL：去尾斜杠；已含 /chat/completions 不重复。 */
export function buildChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  return `${trimmed}/chat/completions`;
}

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string; }

export interface ChatCompletionsRequest {
  url: string;
  method: 'POST';
  headers: Record<string, string>;
  body: string;
}

/** 构造通用 OpenAI 兼容请求。**key 只进 Authorization header，不进 url/body**；无 key 不加 Authorization（本地模型）。 */
export function buildChatCompletionsRequest(
  config: LlmConfig,
  apiKey: string | undefined,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): ChatCompletionsRequest {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey && apiKey.trim() !== '') headers.Authorization = `Bearer ${apiKey.trim()}`;
  const body: Record<string, unknown> = { model: config.model, messages };
  if (opts.maxTokens != null) body.max_tokens = opts.maxTokens;
  if (opts.temperature != null) body.temperature = opts.temperature;
  return { url: buildChatCompletionsUrl(config.baseUrl), method: 'POST', headers, body: JSON.stringify(body) };
}

/** 从 chat/completions 响应提取文本；malformed → null（不把不可信输出当成功）。 */
export function extractChatCompletionText(json: unknown): string | null {
  if (!isRecord(json)) return null;
  const choices = json.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (!isRecord(first)) return null;
  const message = first.message;
  if (!isRecord(message)) return null;
  const content = message.content;
  if (typeof content === 'string') return content;
  // 部分 provider 返回 content parts 数组
  if (Array.isArray(content)) {
    const texts = content.filter((p): p is { type?: unknown; text?: unknown } => isRecord(p)).map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
    return texts !== '' ? texts : null;
  }
  return null;
}

/** 字面量脱敏 API key（与 redact.ts 一致风格）。 */
export function redactApiKey(text: string, apiKey: string | undefined): string {
  if (!text) return text;
  if (!apiKey || apiKey.trim() === '') return text;
  return text.split(apiKey).join('***');
}

/** 公开视图：**不含 key**。 */
export function toPublicLlmConfig(
  config: LlmConfig,
  status: { hasApiKey: boolean; secureStorageAvailable: boolean },
): PublicLlmConfig {
  return {
    enabled: config.enabled,
    baseUrl: config.baseUrl,
    model: config.model,
    apiStyle: config.apiStyle,
    hasApiKey: status.hasApiKey,
    secureStorageAvailable: status.secureStorageAvailable,
  };
}
