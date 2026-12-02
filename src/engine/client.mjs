import { prepareRequest, redact, RequestError } from './pipeline.mjs';
import { buildCritiqueMessages } from './modes.mjs';

function mapHttpError(status, detail = '', apiKey = '') {
  if (status === 401) return 'API key etibarsızdır.';
  if (status === 429) return 'API limiti aşılıb. Bir qədər sonra yenidən cəhd edin.';
  let safe = typeof detail === 'string' ? redact(detail).trim() : '';
  if (apiKey && safe.includes(apiKey.trim())) safe = safe.split(apiKey.trim()).join('[REDACTED]');
  if (safe.length > 180) safe = `${safe.slice(0, 180)}…`;
  return safe
    ? `Model xətası (${status}): ${safe}`
    : 'Model xidməti sorğunu tamamlaya bilmədi.';
}

async function readStreamResponse(response, onToken) {
  const reader = response.body?.getReader?.();
  if (!reader) {
    const data = await response.json();
    return data?.choices?.[0]?.message?.content || '';
  }
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload);
        const delta = json?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta.length > 0) {
          fullText += delta;
          onToken?.(redact(fullText));
        }
      } catch {
        // Ignore partial or non-JSON SSE keepalive lines
      }
    }
  }
  return fullText;
}

async function invokeModel({
  url,
  apiKey,
  body,
  fetchImpl,
  signal,
  stream = false,
  onToken,
}) {
  const response = await fetchImpl(url.href, {
    method: 'POST',
    redirect: 'error',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(stream ? { ...body, stream: true } : body),
  });

  if (!response.ok) {
    let detail = '';
    try {
      const errJson = await response.json?.();
      detail = errJson?.error?.message || errJson?.message || '';
    } catch {
      // Ignore non-JSON error body
    }
    throw new RequestError(mapHttpError(response.status, detail, apiKey), response.status);
  }

  if (stream) {
    const streamed = await readStreamResponse(response, onToken);
    if (typeof streamed !== 'string' || !streamed.trim()) {
      throw new RequestError('Model boş cavab qaytardı.', 502);
    }
    return streamed;
  }

  const data = await response.json();
  return data;
}

export async function sendPreparedMessage(messages, apiKey, {
  backendUrl = '',
  endpoint = 'https://api.groq.com/openai/v1/chat/completions',
  model = 'openai/gpt-oss-120b',
  mode = 'auto',
  customRules = '',
  boost = false,
  stream = false,
  temperature = 0.2,
  maxTokens = 3000,
  signal: externalSignal,
  onToken,
  onPhase,
  onMetadata,
  fetchImpl = fetch,
} = {}) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) throw new RequestError('API key tələb olunur', 401);

  onPhase?.('analyzing');
  // Always prepare before any network request. A configured backend processes it
  // again server-side; never silently fall back when that backend is unavailable.
  const prepared = prepareRequest(messages, { mode, customRules });
  onMetadata?.(prepared.metadata);

  const destination = backendUrl || endpoint;
  const url = new URL(destination, globalThis.location?.origin || 'http://localhost');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new RequestError('API ünvanı HTTPS olmalıdır.');
  }

  const controller = new AbortController();
  const abortFromExternal = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener('abort', abortFromExternal, { once: true });
  }
  const timeoutMs = boost ? 95000 : 55000;
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);

  try {
    if (backendUrl) {
      onPhase?.('drafting');
      const data = await invokeModel({
        url,
        apiKey,
        fetchImpl,
        signal: controller.signal,
        body: {
          messages: prepared.messages.filter(m => m.role !== 'system'),
          mode,
        },
      });
      const content = data?.content;
      if (typeof content !== 'string' || !content.trim()) throw new RequestError('Model boş cavab qaytardı.', 502);
      return redact(content);
    }

    onPhase?.('drafting');
    const useStreamPass1 = Boolean(stream && !boost);
    const pass1Result = await invokeModel({
      url,
      apiKey,
      fetchImpl,
      signal: controller.signal,
      stream: useStreamPass1,
      onToken: useStreamPass1 ? onToken : undefined,
      body: {
        model,
        messages: prepared.messages,
        temperature,
        max_tokens: maxTokens,
      },
    });

    const draftContent = useStreamPass1
      ? pass1Result
      : pass1Result?.choices?.[0]?.message?.content;

    if (typeof draftContent !== 'string' || !draftContent.trim()) {
      throw new RequestError('Model boş cavab qaytardı.', 502);
    }

    if (!boost) {
      return redact(draftContent);
    }

    // Pass 2: Weak-Model Self-Critique & Strengthening
    onPhase?.('critiquing');
    const critiqueMessages = buildCritiqueMessages({
      originalUserPrompt: prepared.messages.at(-1).content,
      draftResponse: draftContent,
      analysis: prepared.metadata.analysis,
      mode,
    });

    const useStreamPass2 = Boolean(stream);
    const pass2Result = await invokeModel({
      url,
      apiKey,
      fetchImpl,
      signal: controller.signal,
      stream: useStreamPass2,
      onToken: useStreamPass2 ? onToken : undefined,
      body: {
        model,
        messages: critiqueMessages,
        temperature: Math.min(temperature, 0.2),
        max_tokens: maxTokens,
      },
    });

    const finalContent = useStreamPass2
      ? pass2Result
      : pass2Result?.choices?.[0]?.message?.content;

    if (typeof finalContent !== 'string' || !finalContent.trim()) {
      return redact(draftContent);
    }
    return redact(finalContent);
  } catch (error) {
    if (error.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw new RequestError('Cavab generasiyası dayandırıldı.', 499);
      }
      throw new RequestError('Cavab müddəti bitdi. Yenidən cəhd edin.', 504);
    }
    if (error instanceof RequestError) throw error;
    throw new RequestError('Şəbəkə xətası. Bağlantını yoxlayıb yenidən cəhd edin.', 502);
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', abortFromExternal);
  }
}
