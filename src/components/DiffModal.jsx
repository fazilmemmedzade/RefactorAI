import React, { useMemo } from 'react';
import { FaTimes, FaCodeBranch } from 'react-icons/fa';
import { computeLineDiff } from '../engine/diff.mjs';
import './DiffModal.css';

function DiffModal({ beforeCode, afterCode, language, onClose }) {
  const { hunks, added, removed } = useMemo(
    () => computeLineDiff(beforeCode, afterCode),
    [beforeCode, afterCode]
  );

  return (
    <div className="diff-modal-overlay" onClick={onClose}>
      <div className="diff-modal" onClick={(e) => e.stopPropagation()}>
        <div className="diff-modal-header">
          <div className="diff-title">
            <FaCodeBranch />
            <span>Kod Diff Müqayisəsi</span>
            {language && <span className="diff-lang">{language}</span>}
          </div>
          <div className="diff-stats">
            <span className="stat-add">+{added}</span>
            <span className="stat-rem">-{removed}</span>
            <button className="diff-close" onClick={onClose} aria-label="Bağla">
              <FaTimes />
            </button>
          </div>
        </div>

        <div className="diff-body">
          {hunks.map((hunk, idx) => (
            <div key={idx} className={`diff-line ${hunk.type}`}>
              <span className="line-num">{hunk.oldLine ?? ''}</span>
              <span className="line-num">{hunk.newLine ?? ''}</span>
              <span className="line-sign">
                {hunk.type === 'add' ? '+' : hunk.type === 'remove' ? '-' : ' '}
              </span>
              <pre className="line-code">{hunk.line || ' '}</pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DiffModal;
