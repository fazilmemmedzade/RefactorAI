import React, { useState } from 'react';
import {
  FaBars,
  FaBolt,
  FaCode,
  FaDownload,
  FaGithub,
  FaKey,
  FaSignOutAlt,
  FaSlidersH,
} from 'react-icons/fa';
import './Header.css';

function Header({
  onClearApiKey,
  onToggleSidebar,
  boost,
  onToggleBoost,
  onOpenSettings,
  onExportChat,
  hasMessages,
}) {
  const [showKeyMenu, setShowKeyMenu] = useState(false);

  return (
    <header className="header">
      <div className="header-left">
        <button
          className="header-icon-btn"
          onClick={onToggleSidebar}
          title="Söhbət tarixçəsi"
          aria-label="Söhbət tarixçəsi"
        >
          <FaBars />
        </button>
        <FaCode className="header-icon" />
        <h1>Refactor <span>AI</span></h1>
      </div>

      <div className="header-right">
        <button
          type="button"
          className={`boost-header-pill ${boost ? 'active' : ''}`}
          onClick={onToggleBoost}
          title="2-Pass Self-Critique: Cavabı göndərməzdən əvvəl 2-ci dəfə yoxlayıb gücləndirir"
        >
          <FaBolt /> <span>2-Pass</span>
        </button>

        {hasMessages && (
          <button
            className="header-icon-btn"
            onClick={onExportChat}
            title="Söhbəti Markdown (.md) kimi yüklə"
          >
            <FaDownload />
          </button>
        )}

        <button
          className="header-icon-btn"
          onClick={onOpenSettings}
          title="Ayarlar"
        >
          <FaSlidersH />
        </button>

        <div className="key-menu-wrapper">
          <button
            className="key-menu-btn"
            onClick={() => setShowKeyMenu(!showKeyMenu)}
            title="API Key"
          >
            <FaKey />
          </button>
          {showKeyMenu && (
            <div className="key-dropdown">
              <button
                onClick={() => {
                  setShowKeyMenu(false);
                  onClearApiKey();
                }}
                className="key-dropdown-item"
              >
                <FaSignOutAlt /> API Key-i dəyiş
              </button>
            </div>
          )}
        </div>

        <a
          href="https://github.com/fazilmemmedzade/RefactorAI"
          target="_blank"
          rel="noopener noreferrer"
          className="header-icon-btn"
          title="GitHub"
        >
          <FaGithub className="github-icon" />
        </a>
      </div>
    </header>
  );
}

export default Header;
