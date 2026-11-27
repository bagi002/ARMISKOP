import { useState } from 'react';
import {
  deleteStatePreset, MAX_NAME_LENGTH, readStatePresets, resolvePresetStateIds, saveStatePreset
} from '../utils/statisticsStatesPresetsUi';
import { GameButton } from './ui';

// Imenovane konfiguracije izbora drzava (REQ-SW-716): sacuvaj / izaberi / obrisi.
function StatisticsStatesPresets({ simulationId, states, selectedIds, onApply }) {
  const [presets, setPresets] = useState(() => readStatePresets(simulationId));
  const [activeId, setActiveId] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [draftOpen, setDraftOpen] = useState(false);

  const applyPreset = (presetId) => {
    setActiveId(presetId);
    setError('');
    if (!presetId) return;
    const preset = presets.find((entry) => entry.id === presetId);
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
    setActiveId(result.preset.id);
    setName('');
    setDraftOpen(false);
    setError('');
  };

  const removeActive = () => {
    if (!activeId) return;
    const next = deleteStatePreset(simulationId, activeId);
    setPresets(next);
    setActiveId('');
    setError('');
  };

  return (
    <div className="stats-presets">
      <label className="stats-select stats-presets-pick">
        <span className="stats-control-label">Konfiguracije</span>
        <select
          value={activeId}
          aria-label="Sacuvane konfiguracije drzava"
          onChange={(event) => applyPreset(event.target.value)}
        >
          <option value="">— izaberi —</option>
          {presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name} ({preset.stateIds.length})
            </option>
          ))}
        </select>
      </label>
      <div className="stats-presets-actions">
        <GameButton variant="ghost" onClick={() => { setDraftOpen((open) => !open); setError(''); }}>
          {draftOpen ? 'Otkazi' : 'Sacuvaj kao…'}
        </GameButton>
        {activeId ? (
          <GameButton variant="ghost" onClick={removeActive}>Obrisi</GameButton>
        ) : null}
      </div>
      {draftOpen ? (
        <div className="stats-presets-draft">
          <input
            className="dossier-input"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="npr. Republike SFRJ"
            aria-label="Ime konfiguracije"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                saveCurrent();
              }
            }}
          />
          <GameButton variant="ghost" disabled={!name.trim() || selectedIds.length === 0} onClick={saveCurrent}>
            Sacuvaj
          </GameButton>
        </div>
      ) : null}
      {error ? <p className="stats-presets-error">{error}</p> : null}
      <p className="stats-presets-hint ui-muted">
        Sacuvaj vise skupova drzava (npr. republike SFRJ, pa SFRJ + susjedi) i biraj ih iz liste.
      </p>
    </div>
  );
}

export default StatisticsStatesPresets;
