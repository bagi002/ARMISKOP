import { useState } from 'react';
import { GOAL_FIELDS, goalDraft, goalParamsFromDraft } from '../../../utils/armyGeneralUi';
import { GameButton } from '../../ui';


const NUMBER_FIELDS = Object.freeze({
  reserveSharePercent: { label: 'Rezerva', unit: '%', min: 0, max: 80 },
  radiusKm: { label: 'Poluprecnik zone', unit: 'km', min: 20, max: 300 },
  maxTerritoryPercent: { label: 'Najvise teritorije mete', unit: '%', min: 1, max: 100 },
  sharePercent: { label: 'Najvise snaga za pomoc', unit: '%', min: 5, max: 100 }
});

const SELECT_LABELS = Object.freeze({ targetStateId: 'Drzava', allyStateId: 'Saveznik', cityId: 'Grad zone (umjesto granice)' });

// Forma cilja generala: nova vrsta ili izmjena parametara postojeceg (REQ-SW-390, REQ-SW-401).
function GeneralGoalForm({ choices, ownStateId, goal = null, busy, onSubmit, onCancel }) {
  const [draft, setDraft] = useState(() => goalDraft(goal?.kind ?? 'defend_state', goal?.params));
  const states = choices.states.filter((state) => state.id !== ownStateId);
  const set = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  const renderField = (field) => {
    if (NUMBER_FIELDS[field]) {
      const spec = NUMBER_FIELDS[field];
      return (
        <label key={field} className="general-param">
          <span>{spec.label}</span>
          <span className="general-param-input">
            <input type="number" min={spec.min} max={spec.max} value={draft[field]} onChange={(event) => set(field, event.target.value)} />
            <small>{spec.unit}</small>
          </span>
        </label>
      );
    }
    if (field === 'cityIds') {
      return (
        <label key={field} className="general-param general-param-wide">
          <span>Gradovi (Ctrl za vise)</span>
          <select multiple size={6} value={draft.cityIds.map(String)}
            onChange={(event) => set('cityIds', [...event.target.selectedOptions].map((option) => Number(option.value)))}>
            {choices.cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
          </select>
        </label>
      );
    }
    const options = field === 'cityId' ? choices.cities : states;
    return (
      <label key={field} className="general-param">
        <span>{SELECT_LABELS[field]}</span>
        <select value={draft[field] ?? ''} onChange={(event) => set(field, event.target.value)}>
          <option value="">-</option>
          {options.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
    );
  };

  return (
    <form className="general-goal-form" onSubmit={(event) => {
      event.preventDefault();
      onSubmit({ kind: draft.kind, params: goalParamsFromDraft(draft) });
    }}>
      {goal ? null : (
        <label className="general-param general-param-wide">
          <span>Vrsta cilja</span>
          <select value={draft.kind} onChange={(event) => setDraft(goalDraft(event.target.value))}>
            {choices.kinds.map((kind) => <option key={kind.key} value={kind.key}>{kind.label}</option>)}
          </select>
        </label>
      )}
      {(GOAL_FIELDS[draft.kind] ?? []).map(renderField)}
      <div className="general-params-actions">
        <GameButton variant="ghost" onClick={onCancel}>Odustani</GameButton>
        <GameButton type="submit" disabled={busy}>{goal ? 'Sacuvaj cilj' : 'Dodaj cilj'}</GameButton>
      </div>
    </form>
  );
}

export default GeneralGoalForm;
