// Thin wrapper around the Groq SDK: configuration checks, error mapping,
// and robust parsing of model output. All Groq calls go through here.
import Groq from 'groq-sdk';
import { config } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

let client = null;

export function assertAiConfigured() {
  if (!config.ai.enabled) {
    throw new ApiError(503, 'AI features are not configured on the server. The rest of the app works normally.', {
      error: 'ai_not_configured: set GROQ_API_KEY and GROQ_MODEL in server/.env',
    });
  }
}

function getClient() {
  assertAiConfigured();
  if (!client) {
    // The SDK retries 429 / 5xx / connection errors with backoff.
    client = new Groq({ apiKey: config.ai.apiKey, timeout: config.ai.timeoutMs, maxRetries: 2 });
  }
  return client;
}

/** Translate SDK/network errors into user-safe ApiErrors. */
export function mapGroqError(err) {
  if (err instanceof ApiError) return err;
  if (err instanceof Groq.APIConnectionTimeoutError) {
    return new ApiError(504, 'The AI service took too long to respond. Please try again.', { error: 'ai_timeout' });
  }
  if (err instanceof Groq.APIConnectionError) {
    return new ApiError(503, 'Could not reach the AI service. Check your connection and try again.', { error: 'ai_unreachable' });
  }
  if (err instanceof Groq.RateLimitError) {
    return new ApiError(429, 'The AI service is busy (rate limit reached). Please wait a moment and try again.', {
      error: 'ai_rate_limited',
    });
  }
  if (err instanceof Groq.AuthenticationError || err instanceof Groq.PermissionDeniedError) {
    return new ApiError(502, 'The AI service rejected the server credentials.', { error: 'ai_auth_failed: check GROQ_API_KEY' });
  }
  if (err instanceof Groq.NotFoundError || err instanceof Groq.BadRequestError) {
    return new ApiError(502, 'The AI service rejected the request.', {
      error: `ai_bad_request: check GROQ_MODEL is a model your Groq account can use (${err.status})`,
    });
  }
  if (err instanceof Groq.APIError) {
    return new ApiError(502, 'The AI service returned an error. Please try again later.', { error: `ai_api_error_${err.status ?? 'unknown'}` });
  }
  return new ApiError(502, 'The AI service failed unexpectedly. Please try again later.', { error: 'ai_unknown_error' });
}

/** Some reasoning models emit <think>…</think> blocks; never show those. */
export function stripReasoning(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/** Extra request options for model families that need them. */
function modelOptions(model = '') {
  // gpt-oss models reason before answering; keep reasoning short so the
  // token budget goes to the actual answer.
  if (/gpt-oss/i.test(model)) return { reasoning_effort: 'low' };
  return {};
}

const RETRYABLE = new Set(['ai_invalid_json', 'ai_invalid_shape', 'ai_empty_response', 'ai_truncated']);
const isRetryable = (err) => err instanceof ApiError && RETRYABLE.has(err.error);

export async function createChatCompletion({ messages, json = false, maxTokens = config.ai.maxTokens, temperature = config.ai.temperature }) {
  const groq = getClient();
  let completion;
  try {
    completion = await groq.chat.completions.create({
      model: config.ai.model,
      messages,
      temperature,
      max_completion_tokens: maxTokens,
      ...modelOptions(config.ai.model),
      ...(json && { response_format: { type: 'json_object' } }),
    });
  } catch (err) {
    // Groq rejects JSON-mode output that isn't valid JSON with a 400.
    if (json && err instanceof Groq.BadRequestError && /json_validate_failed|failed to generate json/i.test(String(err.message))) {
      throw new ApiError(502, 'The AI service returned an invalid response. Please try again.', { error: 'ai_invalid_json' });
    }
    throw mapGroqError(err);
  }

  const choice = completion?.choices?.[0];
  const raw = choice?.message?.content;
  const content = typeof raw === 'string' ? stripReasoning(raw) : '';
  if (!content) {
    const truncated = choice?.finish_reason === 'length';
    throw new ApiError(502, 'The AI service returned an empty response. Please try again.', {
      error: truncated ? 'ai_truncated' : 'ai_empty_response',
    });
  }
  return content;
}

/** Plain-text completion; retries once with a larger budget if the reply came back empty. */
export async function completeText({ messages, maxTokens = config.ai.maxTokens, temperature }) {
  try {
    return await createChatCompletion({ messages, maxTokens, temperature });
  } catch (err) {
    if (!isRetryable(err)) throw err;
    return createChatCompletion({ messages, maxTokens: Math.min(maxTokens * 2, 8000), temperature });
  }
}

/**
 * JSON completion validated with a Zod schema. First attempt uses Groq JSON
 * mode; if the output is invalid, empty or cut off, retries once without JSON
 * mode (some models handle that better), with a larger budget and a strict
 * reminder, then parses leniently.
 */
export async function completeJson({ messages, schema, maxTokens = config.ai.maxTokens, temperature }) {
  try {
    const content = await createChatCompletion({ messages, json: true, maxTokens, temperature });
    return parseJsonResponse(content, schema);
  } catch (err) {
    if (!isRetryable(err)) throw err;
    const retryMessages = [
      ...messages,
      { role: 'system', content: 'Reply with ONLY a single valid JSON object matching the requested shape. No prose, no markdown fences.' },
    ];
    const content = await createChatCompletion({ messages: retryMessages, maxTokens: Math.min(maxTokens * 2, 8000), temperature });
    return parseJsonResponse(content, schema);
  }
}

/** Parse a JSON reply (tolerating fences / surrounding text) and validate it with a Zod schema. */
export function parseJsonResponse(content, schema) {
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  let value;
  try {
    value = JSON.parse(cleaned);
  } catch {
    // Fall back to the outermost {...} block if the model added text around it.
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    try {
      if (start === -1 || end <= start) throw new Error('no object');
      value = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      throw new ApiError(502, 'The AI service returned an invalid response. Please try again.', { error: 'ai_invalid_json' });
    }
  }
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(502, 'The AI service returned an unexpected response format. Please try again.', {
      error: 'ai_invalid_shape',
    });
  }
  return result.data;
}
