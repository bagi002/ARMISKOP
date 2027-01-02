import { useState } from 'react';
import { describeCity } from '../../../utils/ministryDirectiveUi';
import DirectiveSwitch from './DirectiveSwitch';
import { matchesSearch } from '../../../utils/searchText';

const MODES = Object.freeze([
  { key: 'normal', label: 'Normalno' },
  { key: 'priority', label: 'Prvo ovdje' },
  { key: 'excluded', label: 'Nikad' }
]);

function cityMode(draft, cityId) {
  if (draft.priorityCityIds.includes(cityId)) return 'priority';
  if (draft.excludedCityIds.includes(cityId)) return 'excluded';
  return 'normal';
}

function autoSkipReason(ministry, draft, city) {
  if (city.isOccupied && (draft.skipOccupied || ministry === 'education')) return 'okupiran';
  if (draft.skipUprisingRisk && city.ownSharePercent < draft.uprisingRiskPercent) return 'malo naših';
  return '';
}

// Gradovi: automatski filteri kao prekidaci i za svaki grad "Normalno / Prvo ovde / Nikad".
function DirectiveCitiesTab({ ministry, draft, cities, plan, canEdit, onChange }) {
  const [query, setQuery] = useState('');
  const setMode = (cityId, mode) => onChange({
    priorityCityIds: mode === 'priority' ? [...draft.priorityCityIds, cityId] : draft.priorityCityIds.filter((id) => id !== cityId),
    excludedCityIds: mode === 'excluded' ? [...draft.excludedCityIds, cityId] : draft.excludedCityIds.filter((id) => id !== cityId)
  });
  const visible = cities.filter((city) => matchesSearch(query, city.name));

  return (
    <div className="dir-tab-body">
      <p className="dir-money-summary">
        <span>Ulaze u <strong>{plan?.eligibleCityCount ?? cities.length}</strong> od <strong>{cities.length}</strong> gradova</span>
      </p>
      {ministry === 'education' ? <p className="dir-hint">U okupiranim gradovima univerziteti i centri ne rade, pa se tamo ne ulaže.</p> : (
        <DirectiveSwitch checked={draft.skipOccupied} disabled={!canEdit} onChange={(skipOccupied) => onChange({ skipOccupied })}
          title="Preskoči okupirane gradove" description="Okupirani gradovi trpe kaznu i mogu se izgubiti." />
      )}
      <DirectiveSwitch checked={draft.skipUprisingRisk} disabled={!canEdit} onChange={(skipUprisingRisk) => onChange({ skipUprisingRisk })}
        title="Preskoči gradove sa malo naših stanovnika">
        <span className="dir-inline-number">
          manje od
          <input type="number" min="1" max="99" value={draft.uprisingRiskPercent} disabled={!canEdit || !draft.skipUprisingRisk}
            onChange={(event) => onChange({ uprisingRiskPercent: Number(event.target.value) })} />% naše nacionalnosti
        </span>
      </DirectiveSwitch>
      {cities.length > 6 ? <input type="search" className="dir-search" placeholder="Traži grad" value={query} onChange={(event) => setQuery(event.target.value)} /> : null}
      <ul className="dir-cities">
        {visible.map((city) => {
          const mode = cityMode(draft, city.id);
          const skip = autoSkipReason(ministry, draft, city);
          return (
            <li key={city.id} className={`dir-city mode-${mode} ${skip ? 'auto-skip' : ''}`}>
              <span className="dir-city-name">
                <strong>{city.name}{city.isCapital ? ' ★' : ''}</strong>
                <small>{describeCity(ministry, city)}{skip ? ` · preskače se (${skip})` : ''}</small>
              </span>
              <span className="dir-city-modes" role="radiogroup" aria-label={`Režim za ${city.name}`}>
                {MODES.map((option) => (
                  <button key={option.key} type="button" role="radio" aria-checked={mode === option.key} disabled={!canEdit}
                    className={mode === option.key ? `selected ${option.key}` : ''} onClick={() => setMode(city.id, option.key)}>
                    {option.label}
                  </button>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default DirectiveCitiesTab;
