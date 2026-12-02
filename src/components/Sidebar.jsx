import React, { useState } from 'react';
import { FaPlus, FaTrash, FaSearch, FaComments, FaTimes } from 'react-icons/fa';
import './Sidebar.css';

function Sidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  isOpen,
  onClose,
}) {
  const [query, setQuery] = useState('');

  const filtered = sessions.filter(s =>
    s.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-top">
        <button className="new-chat-btn" onClick={onCreateSession} title="Yeni söhbət (Ctrl+K)">
          <FaPlus /> <span>Yeni Söhbət</span>
        </button>
        <button className="sidebar-close-btn" onClick={onClose} title="Paneli bağla">
          <FaTimes />
        </button>
      </div>

      <div className="sidebar-search">
        <FaSearch className="search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Söhbətlərdə axtar..."
        />
      </div>

      <div className="sidebar-list">
        {filtered.length === 0 ? (
          <div className="sidebar-empty">Nəticə tapılmadı</div>
        ) : (
          filtered.map(session => (
            <div
              key={session.id}
              className={`sidebar-item ${session.id === activeSessionId ? 'active' : ''}`}
              onClick={() => onSelectSession(session.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onSelectSession(session.id)}
            >
              <FaComments className="item-icon" />
              <div className="item-meta">
                <span className="item-title">{session.title}</span>
                <span className="item-sub">
                  {session.messages.length} mesaj · {new Date(session.updatedAt).toLocaleDateString()}
                </span>
              </div>
              <button
                className="item-delete"
                title="Söhbəti sil"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSession(session.id);
                }}
              >
                <FaTrash />
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
