import React, { useState } from 'react';
import { FaTimes, FaSlidersH, FaUndo } from 'react-icons/fa';
import { DEFAULT_ENDPOINT } from '../services/openaiService';
import './SettingsModal.css';

function SettingsModal({ settings, onSave, onClose }) {
  const [model, setModel] = useState(settings.model);
  const [endpoint, setEndpoint] = useState(settings.endpoint);
  const [temperature, setTemperature] = useState(settings.temperature);
  const [customRules, setCustomRules] = useState(settings.customRules);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      model: model.trim() || settings.model,
      endpoint: endpoint.trim() || DEFAULT_ENDPOINT,
      temperature: Number(temperature),
      customRules: customRules.trim(),
    });
    onClose();
  };

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <div className="settings-title">
            <FaSlidersH />
            <span>Model &amp; Mühərrik Ayarları</span>
          </div>
          <button className="settings-close" onClick={onClose} aria-label="Bağla">
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="settings-form">
          <label className="settings-field">
            <span>Model ID (Groq / OpenAI-compatible)</span>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="məs: llama-3.1-8b-instant"
            />
          </label>

          <label className="settings-field">
            <div className="field-row">
              <span>API Endpoint</span>
              <button
                type="button"
                className="reset-link"
                onClick={() => setEndpoint(DEFAULT_ENDPOINT)}
              >
                <FaUndo /> Groq Default
              </button>
            </div>
            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="https://api.groq.com/openai/v1/chat/completions"
            />
            <small>HTTPS və ya lokal `http://localhost:...` (Ollama/LM Studio) dəstəklənir.</small>
          </label>

          <label className="settings-field">
            <div className="field-row">
              <span>Temperature: <strong>{temperature}</strong></span>
              <small>Aşağı (0.1–0.2) zəif modellərdə daha dəqiq kod verir</small>
            </div>
            <input
              type="range"
              min="0"
              max="0.8"
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
            />
          </label>

          <label className="settings-field">
            <span>Əlavə İstifadəçi Qaydaları (Custom Rules)</span>
            <textarea
              rows={3}
              value={customRules}
              onChange={(e) => setCustomRules(e.target.value)}
              placeholder="Məs: Cavabları Azərbaycan dilində ver. Həmişə TypeScript strict tiplər istifadə et."
            />
          </label>

          <div className="settings-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Ləğv et
            </button>
            <button type="submit" className="btn-primary">
              Yadda saxla
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SettingsModal;
