import { useState } from 'react';
import {
  deleteStatePreset, isPresetActive, MAX_NAME_LENGTH, readStatePresets, resolvePresetStateIds, saveStatePreset
} from '../utils/statisticsStatesPresetsUi';
import { GameButton } from './ui';

// Imenovane konfiguracije izbora drzava (REQ-SW-716): kvadratici kao kod drzava, bez posebnog izbornika.
// Klik primjenjuje konfiguraciju, × je brise, "+ Sacuvaj izbor" pamti trenutno oznacene drzave.
function StatisticsStatesPresets({ simulationId, states, selectedIds, onApply }) {
  const [presets, setPresets] = useState(() => readStatePresets(simulationId));
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [draftOpen, setDraftOpen] = useState(false);

  const applyPreset = (preset) => {
    setError('');
    const ids = resolvePresetStateIds(states, preset);
    if (!ids) {
      setError('Ta konfiguracija nema vise vazecih drzava.');
      return;
    }
    onApply(ids);
  };

  const saveCurrent = () => {
    const result = saveStatePreset(simulationId, name, selectedIds);
    setPresets(result.presets);
    if (result.error) {
      setError(result.error);
      return;
    }
    setName('');
    setDraftOpen(false);
    setError('');
  };

  const removePreset = (preset) => {
    setPresets(deleteStatePreset(simulationId, preset.id));
    setError('');
  };

  return (
    <div className="stats-presets">
      <span className="stats-control-label">Konfiguracije</span>
      <div className="stats-picker-chips stats-presets-chips">
        {presets.map((preset) => {
          const active = isPresetActive(selectedIds, preset);
          return (
            <span key={preset.id} className={`stats-chip stats-preset-chip ${active ? 'active' : ''}`}>
              <button
                type="button"
                className="stats-preset-apply"
                aria-pressed={active}
                title={`${preset.stateIds.length} drzava`}
                onClick={() => applyPreset(preset)}
              >
                <i aria-hidden="true" />
                {preset.name}
              </button>
              <button
                type="button"
                className="stats-preset-remove"
                aria-label={`Obrisi konfiguraciju ${preset.name}`}
                title="Obrisi konfiguraciju"
                onClick={() => removePreset(preset)}
              >
                ×
              </button>
            </span>
          );
        })}
        {draftOpen ? (
          <span className="stats-presets-draft">
            <input
              className="dossier-input"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              placeholder="npr. Republike SFRJ"
              aria-label="Ime konfiguracije"
              autoFocus
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveCurrent();
                }
                if (event.key === 'Escape') setDraftOpen(false);
              }}
            />
            <GameButton variant="ghost" disabled={!name.trim() || selectedIds.length === 0} onClick={saveCurrent}>Sacuvaj</GameButton>
            <GameButton variant="ghost" onClick={() => { setDraftOpen(false); setError(''); }}>Otkazi</GameButton>
          </span>
        ) : (
          <button
            type="button"
            className="stats-chip stats-preset-add"
            disabled={selectedIds.length === 0}
            title="Sacuvaj trenutno oznacene drzave kao konfiguraciju"
            onClick={() => { setDraftOpen(true); setError(''); }}
          >
            + Sacuvaj izbor
          </button>
        )}
      </div>
      {error ? <p className="stats-presets-error">{error}</p> : null}
    </div>
  );
}

export default StatisticsStatesPresets;
