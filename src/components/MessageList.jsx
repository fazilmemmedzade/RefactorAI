import React, { useRef, useEffect } from 'react';
import MessageItem from './MessageItem';
import { FaBolt, FaStop } from 'react-icons/fa';
import './MessageList.css';

const QUICK_TEMPLATES = [
  {
    label: 'Kodu analiz və refactor et',
    mode: 'refactor',
    prompt:
      'Bu kodu analiz et və davranışını pozmadan təmiz şəkildə refactor et:\n```javascript\nasync function loadUsers(ids) {\n  var res = [];\n  for (var i = 0; i < ids.length; i++) {\n    try {\n      const r = await fetch("/api/users/" + ids[i]);\n      res.push(await r.json());\n    } catch (e) {}\n  }\n  return res;\n}\n```',
  },
  {
    label: 'Təhlükəsizlik yoxla',
    mode: 'security',
    prompt:
      'Bu kodda təhlükəsizlik boşluqlarını tap və düzəldilmiş versiyanı yaz:\n```javascript\napp.get("/user", async (req, res) => {\n  const q = "SELECT * FROM users WHERE name = \'" + req.query.name + "\'";\n  const rows = await db.query(q);\n  res.send("<div>" + rows[0].bio + "</div>");\n});\n```',
  },
  {
    label: 'Bug tap və düzəlt',
    mode: 'debug',
    prompt:
      'Bu Python funksiyasında bug haradadır və necə düzəldək?\n```python\ndef add_item(item, bucket=[]):\n    bucket.append(item)\n    return bucket\n```',
  },
  {
    label: 'Performans optimallaşdır',
    mode: 'performance',
    prompt:
      'Bu funksiyanın Big-O mürəkkəbliyini azalt və optimallaşdır:\n```javascript\nfunction findDuplicates(a, b) {\n  const out = [];\n  for (const x of a) {\n    for (const y of b) {\n      if (x == y && !out.includes(x)) out.push(x);\n    }\n  }\n  return out;\n}\n```',
  },
];

const PHASE_LABELS = {
  analyzing: '1/3 Statik kod analizi və bilik bazası hazırlanır...',
  drafting: '2/3 Model cavabı yaradır...',
  critiquing: '3/3 2-Pass Self-Critique zəif nöqtələri yoxlayır...',
};

function MessageList({
  messages,
  isLoading,
  phase,
  onStop,
  onQuickTemplate,
  onFollowUp,
  onOpenDiff,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, phase]);

  const lastAssistantIdx = messages.reduce(
    (acc, m, idx) => (m.role === 'assistant' ? idx : acc),
    -1
  );

  return (
    <div className="message-list">
      {messages.length === 0 ? (
        <div className="empty-state">
          <FaBolt className="empty-icon" />
          <h3>Refactor AI Studio</h3>
          <p>Statik analiz, 2-Pass Self-Critique və Diff müqayisəsi ilə daha güclü kod nəticələri.</p>
          <div className="quick-actions">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => onQuickTemplate?.(tpl.prompt, tpl.mode)}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        messages.map((msg, idx) => (
          <MessageItem
            key={msg.id || idx}
            message={msg}
            isLastAssistant={idx === lastAssistantIdx}
            isLoading={isLoading}
            onFollowUp={onFollowUp}
            onOpenDiff={onOpenDiff}
          />
        ))
      )}

      {isLoading && (
        <div className="phase-banner">
          <span className="phase-dot" />
          <span className="phase-text">{PHASE_LABELS[phase] || 'İşlənir...'}</span>
          {onStop && (
            <button type="button" className="stop-btn" onClick={onStop}>
              <FaStop /> Dayandır
            </button>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}

export default MessageList;
