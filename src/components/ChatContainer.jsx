import React, { useState } from 'react';
import MessageList from './MessageList';
import InputArea from './InputArea';
import DiffModal from './DiffModal';
import './ChatContainer.css';

function ChatContainer({
  messages,
  sendMessage,
  stopGeneration,
  isLoading,
  phase,
  settings,
  updateSettings,
}) {
  const [draftInput, setDraftInput] = useState('');
  const [diffState, setDiffState] = useState(null);

  const handleQuickTemplate = (prompt, mode) => {
    updateSettings({ mode });
    setDraftInput(prompt);
  };

  const handleFollowUp = (prompt, mode) => {
    if (mode) updateSettings({ mode });
    sendMessage(prompt, { mode });
  };

  return (
    <div className="chat-container">
      <MessageList
        messages={messages}
        isLoading={isLoading}
        phase={phase}
        onStop={stopGeneration}
        onQuickTemplate={handleQuickTemplate}
        onFollowUp={handleFollowUp}
        onOpenDiff={(beforeCode, afterCode, language) =>
          setDiffState({ beforeCode, afterCode, language })
        }
      />

      <InputArea
        onSend={sendMessage}
        isLoading={isLoading}
        mode={settings.mode}
        onChangeMode={(mode) => updateSettings({ mode })}
        draftInput={draftInput}
        onClearDraft={() => setDraftInput('')}
      />

      {diffState && (
        <DiffModal
          beforeCode={diffState.beforeCode}
          afterCode={diffState.afterCode}
          language={diffState.language}
          onClose={() => setDiffState(null)}
        />
      )}
    </div>
  );
}

export default ChatContainer;
