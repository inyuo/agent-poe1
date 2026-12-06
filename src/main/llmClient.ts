// main 进程 LLM 客户端：**仅用户主动触发**；通用 OpenAI 兼容 POST；key 不进 url/body/日志；错误脱敏。
import {
  buildChatCompletionsRequest,
  extractChatCompletionText,
  redactApiKey,
  validateLlmBaseUrl,
  type ChatMessage,
  type LlmTestResult,
} from '../core/llmConfig.ts';
import type { LlmConfigStore } from '../core/llmConfigStore.ts';

/** AI 对话结果（message 脱敏；不含 key）。 */
export interface LlmCallResult {
  ok: boolean;
  text?: string;
  message: string;
  status: number | null;
}

const MAX_MESSAGE_LEN = 500;

/**
 * 连接测试：发送最小 ping（max_tokens=1），**不发送任何用户/项目数据**。
 * 返回 `LlmTestResult`；message 已对 key 脱敏并截断；**不回传 key**。
 */
export async function testLlmConnection(store: LlmConfigStore, opts: { timeoutMs?: number } = {}): Promise<LlmTestResult> {
  const cfg = store.getConfig();
  const apiKey = store.getApiKey();

  if (!validateLlmBaseUrl(cfg.baseUrl)) return { ok: false, status: null, message: 'baseUrl 非法（仅 http/https，不含账号密码/锚点）' };
  if (cfg.model.trim() === '') return { ok: false, status: null, message: '未配置 model' };

  const req = buildChatCompletionsRequest(cfg, apiKey, [{ role: 'user', content: 'ping' }], { maxTokens: 1 });
  try {
    const res = await fetch(req.url, {
      method: req.method,
      headers: req.headers,
      body: req.body,
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
    });
    const raw = await res.text();
    if (!res.ok) {
      return { ok: false, status: res.status, message: scrub(`HTTP ${res.status}: ${snippet(raw)}`, apiKey) };
    }
    let parsed: unknown = null;
    try { parsed = JSON.parse(raw); } catch { /* not json */ }
    const content = extractChatCompletionText(parsed);
    return { ok: true, status: res.status, message: scrub(content ? `连接成功：${snippet(content)}` : '连接成功（HTTP 200；响应无文本内容）', apiKey) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, status: null, message: scrub(`连接失败：${snippet(msg)}`, apiKey) };
  }
}

function snippet(s: string): string { return s.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LEN); }
function scrub(s: string, apiKey: string | undefined): string { return redactApiKey(s, apiKey); }

/**
 * **AI 对话（统一 `feature/llm-config`）**：仅用户主动；通用 OpenAI 兼容；key 不进 url/body/日志；错误脱敏；不回传 key。
 */
export async function callLlm(
  store: LlmConfigStore,
  input: { messages: ChatMessage[]; maxTokens?: number; temperature?: number },
  opts: { timeoutMs?: number } = {},
): Promise<LlmCallResult> {
  const cfg = store.getConfig();
  const apiKey = store.getApiKey();
  if (!cfg.enabled) return { ok: false, status: null, message: '大模型 API 未启用（请在「用户中心 → 大模型 API 配置」启用）' };
  if (!validateLlmBaseUrl(cfg.baseUrl)) return { ok: false, status: null, message: 'baseUrl 非法（仅 http/https，不含账号密码/锚点）' };
  if (cfg.model.trim() === '') return { ok: false, status: null, message: '未配置 model' };
  const messages = Array.isArray(input.messages) ? input.messages : [];
  if (messages.length === 0) return { ok: false, status: null, message: 'messages 为空' };

  const req = buildChatCompletionsRequest(cfg, apiKey, messages, {
    ...(input.maxTokens != null ? { maxTokens: input.maxTokens } : {}),
    ...(input.temperature != null ? { temperature: input.temperature } : {}),
  });
  try {
    const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body, signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000) });
    const raw = await res.text();
    if (!res.ok) return { ok: false, status: res.status, message: scrub(`HTTP ${res.status}: ${snippet(raw)}`, apiKey) };
    let parsed: unknown = null;
    try { parsed = JSON.parse(raw); } catch { /* not json */ }
    const text = extractChatCompletionText(parsed);
    if (text == null) return { ok: true, status: res.status, message: 'HTTP 200；响应无文本内容', text: '' };
    return { ok: true, status: res.status, message: 'ok', text: scrub(text, apiKey) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, status: null, message: scrub(`连接失败：${snippet(msg)}`, apiKey) };
  }
}
