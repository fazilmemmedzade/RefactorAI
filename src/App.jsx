import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ChatContainer from './components/ChatContainer';
import ApiKeyModal from './components/ApiKeyModal';
import SettingsModal from './components/SettingsModal';
import useChat from './hooks/useChat';
import './App.css';

function App() {
  const [apiKey, setApiKey] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    const savedKey = localStorage.getItem('refactor_api_key');
    if (savedKey) {
      setApiKey(savedKey);
      setIsModalOpen(false);
    }
  }, []);

  const handleClearApiKey = useCallback(() => {
    localStorage.removeItem('refactor_api_key');
    setApiKey(null);
    setIsModalOpen(true);
  }, []);

  const {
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
  } = useChat(apiKey, handleClearApiKey);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        createSession();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createSession]);

  const handleSaveApiKey = (key) => {
    localStorage.setItem('refactor_api_key', key);
    setApiKey(key);
    setIsModalOpen(false);
  };

  const handleExportChat = () => {
    if (!messages.length) return;
    const md = [
      `# ${activeSession?.title || 'RefactorAI Chat'}`,
      `Model: \`${settings.model}\` | Exported: ${new Date().toISOString()}`,
      '',
      ...messages.map(m => `## ${m.role === 'user' ? 'User' : 'RefactorAI'}\n\n${m.content}`),
    ].join('\n\n---\n\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `refactorai-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app">
      {isModalOpen && <ApiKeyModal onSave={handleSaveApiKey} />}
      {isSettingsOpen && (
        <SettingsModal
          settings={settings}
          onSave={updateSettings}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      <Header
        onClearApiKey={handleClearApiKey}
        onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
        boost={settings.boost}
        onToggleBoost={() => updateSettings({ boost: !settings.boost })}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onExportChat={handleExportChat}
        hasMessages={messages.length > 0}
      />

      <div className="workspace-body">
        <Sidebar
          sessions={sessions}
          activeSessionId={activeSession?.id}
          onSelectSession={(id) => {
            selectSession(id);
            if (window.innerWidth <= 900) setIsSidebarOpen(false);
          }}
          onCreateSession={createSession}
          onDeleteSession={deleteSession}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="main-content">
          <ChatContainer
            messages={messages}
            sendMessage={sendMessage}
            stopGeneration={stopGeneration}
            isLoading={isLoading}
            phase={phase}
            settings={settings}
            updateSettings={updateSettings}
          />
        </main>
      </div>
    </div>
  );
}

export default App;
