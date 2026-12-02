import { sendPreparedMessage } from '../engine/client.mjs';

export const DEFAULT_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export const GROQ_MODEL_PRESETS = [
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Default)', tier: 'strong' },
];

export const sendMessageToAI = (messages, apiKey, options = {}) =>
  sendPreparedMessage(messages, apiKey, {
    backendUrl: process.env.REACT_APP_BACKEND_URL || '',
    endpoint: options.endpoint || process.env.REACT_APP_API_URL || DEFAULT_ENDPOINT,
    model: options.model || process.env.REACT_APP_MODEL_NAME || 'openai/gpt-oss-120b',
    mode: options.mode || 'auto',
    customRules: options.customRules || '',
    boost: Boolean(options.boost),
    stream: Boolean(options.stream),
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.2,
    maxTokens: 3000,
    signal: options.signal,
    onToken: options.onToken,
    onPhase: options.onPhase,
    onMetadata: options.onMetadata,
  });
