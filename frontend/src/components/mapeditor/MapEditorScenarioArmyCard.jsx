import { GameButton } from '../ui';
import {
  addArmy,
  listArmies,
  removeArmy,
  resolveArmyMode,
  setArmyMode,
  updateArmyField
} from '../../utils/mapScenarioDraftUi';

const MODES = Object.freeze([
  { value: 'default', label: 'Podrazumijevano', hint: 'Pri kreiranju partije dobija jednu vojsku "Vojska <ime>".' },
  { value: 'none', label: 'Bez vojske', hint: 'Država počinje bez vojske (npr. republika u konfederaciji).' },
  { value: 'custom', label: 'Zadate vojske', hint: 'Tačan spisak vojski sa imenima i opcionim udjelom budžeta.' }
]);

// Jedna drzava/clanica: rezim vojski i lista imena (REQ-SW-607).
function MapEditorScenarioArmyCard({ target, scenario, onScenarioChange }) {
  const mode = resolveArmyMode(scenario, target.name);
  const armies = listArmies(scenario, target.name);
  return (
    <article className="me-scenario-card">
      <header className="me-scenario-card-head">
        <div>
          <h3>{target.name}</h3>
          <p className="muted-text">
            {target.kind === 'confederation' ? 'Konfederacija' : target.kind === 'member' ? `Članica · ${target.confederationName}` : 'Država'}
          </p>
        </div>
        <label className="me-field me-scenario-mode">
          Vojske
          <select
            value={mode}
            onChange={(event) => onScenarioChange(setArmyMode(scenario, target.name, event.target.value))}
          >
            {MODES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </label>
      </header>
      <p className="muted-text me-scenario-mode-hint">{MODES.find((entry) => entry.value === mode)?.hint}</p>
      {mode === 'custom' ? (
        <div className="me-scenario-armies">
          {armies.map((army, index) => (
            <div key={`army-${index}`} className="me-scenario-army-row">
              <label className="me-field">
                Ime vojske
                <input
                  type="text"
                  maxLength={60}
                  value={army.name ?? ''}
                  onChange={(event) => onScenarioChange(updateArmyField(scenario, target.name, index, 'name', event.target.value))}
                  placeholder="npr. 1. armija"
                />
              </label>
              <label className="me-field">
                Udio budžeta %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={army.budgetSharePercent ?? ''}
                  onChange={(event) => onScenarioChange(updateArmyField(scenario, target.name, index, 'budgetSharePercent', event.target.value === '' ? '' : Number(event.target.value)))}
                  placeholder="opcioni"
                />
              </label>
              <GameButton variant="ghost" onClick={() => onScenarioChange(removeArmy(scenario, target.name, index))}>
                Ukloni
              </GameButton>
            </div>
          ))}
          <GameButton onClick={() => onScenarioChange(addArmy(scenario, target.name))}>
            Dodaj vojsku
          </GameButton>
        </div>
      ) : null}
    </article>
  );
}

export default MapEditorScenarioArmyCard;
