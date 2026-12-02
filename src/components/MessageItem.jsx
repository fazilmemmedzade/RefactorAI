import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  FaUser,
  FaRobot,
  FaCopy,
  FaCheck,
  FaCodeBranch,
  FaBolt,
} from 'react-icons/fa';
import remarkGfm from 'remark-gfm';
import { extractCodeBlocks } from '../engine/analyzer.mjs';
import './MessageItem.css';

function CodeBlock({ language, codeText, sourceCode, onOpenDiff }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="code-block-wrapper">
      <div className="code-block-bar">
        <span className="code-lang">{language || 'code'}</span>
        <div className="code-actions">
          {sourceCode && onOpenDiff && (
            <button
              type="button"
              className="code-action-btn"
              onClick={() => onOpenDiff(sourceCode, codeText, language)}
              title="Orijinal kodla fərqi (Diff) göstər"
            >
              <FaCodeBranch /> Diff
            </button>
          )}
          <button
            type="button"
            className="code-action-btn"
            onClick={handleCopy}
            title="Kodu kopyala"
          >
            {copied ? <><FaCheck /> Kopyalandı</> : <><FaCopy /> Kopyala</>}
          </button>
        </div>
      </div>
      <SyntaxHighlighter
        style={vscDarkPlus}
        language={language || 'text'}
        PreTag="div"
        customStyle={{ margin: 0, borderRadius: '0 0 10px 10px', background: '#0c0c0f' }}
      >
        {codeText}
      </SyntaxHighlighter>
    </div>
  );
}

function MessageItem({ message, isLastAssistant, isLoading, onFollowUp, onOpenDiff }) {
  const isUser = message.role === 'user';
  const meta = message.meta;

  const sourceCode = React.useMemo(() => {
    if (!meta?.sourcePrompt) return '';
    const blocks = extractCodeBlocks(meta.sourcePrompt);
    if (blocks.length) return blocks.map(b => b.code).join('\n');
    return meta.sourcePrompt.includes('\n') ? meta.sourcePrompt : '';
  }, [meta?.sourcePrompt]);

  return (
    <div className={`message-item ${isUser ? 'user' : 'assistant'} ${message.isError ? 'error-msg' : ''}`}>
      <div className="avatar">{isUser ? <FaUser /> : <FaRobot />}</div>
      <div className="message-content">
        {isUser ? (
          <div className="user-text">{message.content}</div>
        ) : (
          <>
            {!message.content && message.isStreaming ? (
              <div className="typing-indicator inline">
                <span></span><span></span><span></span>
              </div>
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  pre({ children }) {
                    return <>{children}</>;
                  },
                  code({ inline, className, children, ...props }) {
                    const match = /language-([^\s]+)/.exec(className || '');
                    const rawText = String(children).replace(/\n$/, '');
                    const isBlock = !inline && (match || rawText.includes('\n'));
                    if (isBlock) {
                      return (
                        <CodeBlock
                          language={match?.[1] || ''}
                          codeText={rawText}
                          sourceCode={sourceCode}
                          onOpenDiff={onOpenDiff}
                        />
                      );
                    }
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                  table({ children }) {
                    return <table className="markdown-table">{children}</table>;
                  },
                  thead({ children }) {
                    return <thead>{children}</thead>;
                  },
                  tbody({ children }) {
                    return <tbody>{children}</tbody>;
                  },
                  tr({ children }) {
                    return <tr className="markdown-tr">{children}</tr>;
                  },
                  th({ children }) {
                    return <th className="markdown-th">{children}</th>;
                  },
                  td({ children }) {
                    return <td className="markdown-td">{children}</td>;
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            )}

            {meta && !message.isStreaming && (
              <div className="message-meta-bar">
                {meta.boosted && (
                  <span className="meta-pill boost">
                    <FaBolt /> 2-Pass Boost
                  </span>
                )}
                {meta.mode && meta.mode !== 'auto' && (
                  <span className="meta-pill mode">{meta.mode}</span>
                )}
                {meta.durationMs && (
                  <span className="meta-time">{(meta.durationMs / 1000).toFixed(1)}s</span>
                )}
              </div>
            )}

            {isLastAssistant && !isLoading && !message.isError && onFollowUp && (
              <div className="followup-chips">
                <button type="button" onClick={() => onFollowUp('Bu kod üçün edge case-ləri əhatə edən unit testlər yaz.', 'tests')}>
                  Unit test yaz
                </button>
                <button type="button" onClick={() => onFollowUp('Bu həlldə mümkün edge case və error hallarını yoxla.', 'debug')}>
                  Edge case yoxla
                </button>
                <button type="button" onClick={() => onFollowUp('Zaman və yaddaş mürəkkəbliyini (Big-O) optimallaşdır.', 'performance')}>
                  Performansı artır
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default MessageItem;
