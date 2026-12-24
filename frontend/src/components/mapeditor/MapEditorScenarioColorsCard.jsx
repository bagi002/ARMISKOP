import { addColorChange, colorEventOptions, listColorChanges, removeColorChange, updateColorChange } from '../../utils/mapScenarioColorsUi';
import { GameButton } from '../ui';

// Promjena boje drzave/clanice na mapi (REQ-SW-743): od godine i/ili posle dogadjaja.
function MapEditorScenarioColorsCard({ target, scenario, startYear, onScenarioChange, title = target.name }) {
  const changes = listColorChanges(scenario, target.name);
  const update = (index, patch) => onScenarioChange(updateColorChange(scenario, target.name, index, patch));
  return (
    <article className="me-scenario-card me-colors-card">
      <header className="me-scenario-card-head">
        <div>
          <h3>{title}</h3>
          <p className="ui-muted">Važi zadnja stavka čije su sve uslove ispunjene; ručno odabrana boja igrača se ne mijenja.</p>
        </div>
      </header>
      {changes.length ? (
        <ul className="me-name-list">
          {changes.map((entry, index) => (
            <li key={`color-${index}`} className="me-goal-row">
              <label className="me-field">
                Od godine
                <input type="number" value={entry.fromYear ?? ''} placeholder="bilo kada"
                  onChange={(event) => update(index, { fromYear: event.target.value === '' ? '' : Number(event.target.value) })} />
              </label>
              <label className="me-field">
                Događaj
                <select value={entry.event ?? ''} onChange={(event) => update(index, { event: event.target.value })}>
                  <option value="">—</option>
                  {colorEventOptions().map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="me-field">
                Nova boja
                <input type="color" value={entry.color ?? '#000000'} onChange={(event) => update(index, { color: event.target.value })} />
              </label>
              <label className="me-field me-goal-wide">
                Napomena
                <input type="text" maxLength={160} value={entry.note ?? ''} onChange={(event) => update(index, { note: event.target.value })} />
              </label>
              <GameButton size="small" variant="ghost" className="me-goal-remove"
                onClick={() => onScenarioChange(removeColorChange(scenario, target.name, index))}>Ukloni</GameButton>
            </li>
          ))}
        </ul>
      ) : <p className="ui-muted">Boja se ne mijenja tokom partije.</p>}
      <GameButton size="small" onClick={() => onScenarioChange(addColorChange(scenario, target.name, startYear))}>Dodaj promjenu boje</GameButton>
    </article>
  );
}

export default MapEditorScenarioColorsCard;
