import React, { useState, useRef, useEffect, useMemo } from 'react';
import { IoSend } from 'react-icons/io5';
import { FaFileCode, FaExclamationTriangle } from 'react-icons/fa';
import { ANALYSIS_MODES } from '../engine/modes.mjs';
import { analyzeCode } from '../engine/analyzer.mjs';
import './InputArea.css';

const EXT_TO_LANG = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  py: 'python',
  cs: 'csharp',
  sql: 'sql',
  go: 'go',
  rs: 'rust',
  java: 'java',
  json: 'json',
  css: 'css',
  html: 'html',
};

function InputArea({
  onSend,
  isLoading,
  mode,
  onChangeMode,
  draftInput,
  onClearDraft,
}) {
  const [input, setInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (draftInput) {
      setInput(draftInput);
      onClearDraft?.();
      textareaRef.current?.focus();
    }
  }, [draftInput, onClearDraft]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  const liveSignals = useMemo(() => {
    if (input.trim().length < 24) return [];
    return analyzeCode(input).signals;
  }, [input]);

  const handleSend = () => {
    if (input.trim() && !isLoading) {
      onSend(input.trim());
      setInput('');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const attachFile = async (file) => {
    if (!file || file.size > 120000) return;
    const text = await file.text();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const lang = EXT_TO_LANG[ext] || '';
    const snippet = `Fayl: \`${file.name}\`\n\`\`\`${lang}\n${text.trim()}\n\`\`\``;
    setInput(prev => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
  };

  return (
    <div
      className={`input-area ${isDragging ? 'dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) attachFile(file);
      }}
    >
      {liveSignals.length > 0 && (
        <div className="signal-hint" title={liveSignals.join('\n')}>
          <FaExclamationTriangle />
          <span>{liveSignals.length} statik siqnal: {liveSignals[0]}</span>
        </div>
      )}

      <div className="input-wrapper">
        <select
          className="mode-select-compact"
          value={mode}
          onChange={(e) => onChangeMode(e.target.value)}
          disabled={isLoading}
          title="Analiz rejimi"
        >
          {Object.values(ANALYSIS_MODES).map((m) => (
            <option key={m.id} value={m.id}>{m.shortLabel}</option>
          ))}
        </select>

        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept=".js,.mjs,.jsx,.ts,.tsx,.py,.cs,.sql,.go,.rs,.java,.json,.css,.html,.txt,.md"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) attachFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileInputRef.current?.click()}
          title="Kod faylı əlavə et (və ya sürüşdürüb burax)"
          disabled={isLoading}
        >
          <FaFileCode />
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Kodunu yapışdır, fayl burax, ya da sual ver..."
          rows={1}
          disabled={isLoading}
        />

        <button
          type="button"
          className={`send-btn ${input.trim() && !isLoading ? 'active' : ''}`}
          onClick={handleSend}
          disabled={!input.trim() || isLoading}
          title="Göndər (Enter)"
        >
          <IoSend />
        </button>
      </div>
    </div>
  );
}

export default InputArea;
