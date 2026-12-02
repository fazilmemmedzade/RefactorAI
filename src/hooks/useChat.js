import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_ENDPOINT, sendMessageToAI } from '../services/openaiService';

const SESSIONS_KEY = 'refactor_sessions_v1';
const SETTINGS_KEY = 'refactor_settings_v3';

const DEFAULT_SETTINGS = {
  model: 'openai/gpt-oss-120b',
  endpoint: DEFAULT_ENDPOINT,
  mode: 'auto',
  boost: false,
  stream: true,
  temperature: 0.2,
  customRules: '',
};

function createEmptySession(mode = 'auto') {
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'Yeni Söhbət',
    updatedAt: Date.now(),
    mode,
    messages: [],
  };
}

function deriveTitle(text) {
  const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Kod Analizi';
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSessions() {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [createEmptySession()];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : [createEmptySession()];
  } catch {
    return [createEmptySession()];
  }
}

function useChat(apiKey, onInvalidApiKey) {
  const [settings, setSettings] = useState(loadSettings);
  const [sessions, setSessions] = useState(loadSessions);
  const [activeSessionId, setActiveSessionId] = useState(() => loadSessions()[0].id);
  const [isLoading, setIsLoading] = useState(false);
  const [phase, setPhase] = useState('');
  const pending = useRef(false);
  const abortRef = useRef(null);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || [];

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions]);

  const updateSettings = useCallback((patch) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const updateSessionMessages = useCallback((sessionId, updater) => {
    setSessions(prev => prev.map(s => {
      if (s.id !== sessionId) return s;
      const nextMessages = typeof updater === 'function' ? updater(s.messages) : updater;
      const firstUser = nextMessages.find(m => m.role === 'user');
      return {
        ...s,
        messages: nextMessages,
        title: s.title === 'Yeni Söhbət' && firstUser ? deriveTitle(firstUser.content) : s.title,
        updatedAt: Date.now(),
      };
    }));
  }, []);

  const createSession = useCallback(() => {
    if (pending.current) return;
    const fresh = createEmptySession(settings.mode);
    setSessions(prev => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
  }, [settings.mode]);

  const selectSession = useCallback((id) => {
    if (pending.current) return;
    setActiveSessionId(id);
  }, []);

  const deleteSession = useCallback((id) => {
    if (pending.current) return;
    setSessions(prev => {
      const remaining = prev.filter(s => s.id !== id);
      const next = remaining.length ? remaining : [createEmptySession(settings.mode)];
      if (id === activeSessionId) setActiveSessionId(next[0].id);
      return next;
    });
  }, [activeSessionId, settings.mode]);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const sendMessage = useCallback(async (content, overrides = {}) => {
    if (pending.current || typeof content !== 'string' || !content.trim()) return;
    if (!apiKey) {
      onInvalidApiKey?.();
      return;
    }

    const targetSessionId = activeSession.id;
    const trimmed = content.trim();
    const effectiveMode = overrides.mode || settings.mode;
    const shouldBoost = (overrides.boost !== undefined ? overrides.boost : settings.boost) && trimmed.length >= 40;
    const userMessage = { role: 'user', content: trimmed, mode: effectiveMode };

    // Exclude failed turns (both the error reply and the preceding failed user prompt)
    const validPairs = [];
    for (let i = 0; i < messages.length; i++) {
      const cur = messages[i];
      const next = messages[i + 1];
      if (cur.isError) continue;
      if (cur.role === 'user' && next?.isError) continue;
      validPairs.push(cur);
    }
    const cleanHistory = [...validPairs, userMessage];
    const placeholderId = `msg_${Date.now()}`;

    pending.current = true;
    setIsLoading(true);
    setPhase('analyzing');

    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = performance.now();
    let capturedMeta = null;

    updateSessionMessages(targetSessionId, prev => [
      ...prev,
      userMessage,
      {
        id: placeholderId,
        role: 'assistant',
        content: '',
        isStreaming: true,
      },
    ]);

    try {
      const reply = await sendMessageToAI(
        cleanHistory.map(({ role, content: text }) => ({ role, content: text })),
        apiKey,
        {
          model: settings.model,
          endpoint: settings.endpoint,
          mode: effectiveMode,
          boost: shouldBoost,
          stream: settings.stream,
          temperature: settings.temperature,
          customRules: settings.customRules,
          signal: controller.signal,
          onPhase: setPhase,
          onMetadata: (meta) => { capturedMeta = meta; },
          onToken: (partial) => {
            updateSessionMessages(targetSessionId, prev =>
              prev.map(m => (m.id === placeholderId ? { ...m, content: partial } : m))
            );
          },
        }
      );

      const durationMs = Math.round(performance.now() - startedAt);
      updateSessionMessages(targetSessionId, prev =>
        prev.map(m => (m.id === placeholderId ? {
          ...m,
          content: reply,
          isStreaming: false,
          meta: {
            model: settings.model,
            mode: effectiveMode,
            boosted: shouldBoost,
            knowledgeIds: capturedMeta?.knowledgeIds || [],
            signals: capturedMeta?.analysis?.signals || [],
            durationMs,
            sourcePrompt: trimmed,
          },
        } : m))
      );
    } catch (error) {
      if (error.status === 401) {
        onInvalidApiKey?.();
      }
      updateSessionMessages(targetSessionId, prev =>
        prev.map(m => (m.id === placeholderId ? {
          ...m,
          isStreaming: false,
          isError: true,
          content: m.content
            ? `${m.content}\n\n---\n*${error.message || 'Xəta baş verdi.'}*`
            : (error.message || 'Xəta baş verdi. Yenidən cəhd edin.'),
        } : m))
      );
    } finally {
      pending.current = false;
      abortRef.current = null;
      setIsLoading(false);
      setPhase('');
    }
  }, [activeSession, apiKey, messages, onInvalidApiKey, settings, updateSessionMessages]);

  return {
    sessions,
    activeSession,
    messages,
    settings,
    updateSettings,
    sendMessage,
    stopGeneration,
    createSession,
    selectSession,
    deleteSession,
    isLoading,
    phase,
  };
}

export default useChat;
