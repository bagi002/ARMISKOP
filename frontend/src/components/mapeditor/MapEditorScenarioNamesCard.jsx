import { addNameChange, listNameChanges, nameEventOptions, removeNameChange, updateNameChange } from '../../utils/mapScenarioNamesUi';
import { GameButton } from '../ui';

// Istorijska imena drzave/clanice (REQ-SW-709): od godine i/ili posle dogadjaja, opciono i novo ime vojske.
function MapEditorScenarioNamesCard({ target, scenario, startYear, onScenarioChange, title = target.name }) {
  const changes = listNameChanges(scenario, target.name);
  const update = (index, patch) => onScenarioChange(updateNameChange(scenario, target.name, index, patch));
  return (
    <article className="me-scenario-card me-names-card">
      <header className="me-scenario-card-head">
        <div>
          <h3>{title}</h3>
          <p className="ui-muted">Važi zadnja stavka čije su sve uslove ispunjene; ručno ime igrača se ne mijenja.</p>
        </div>
      </header>
      {changes.length ? (
        <ul className="me-name-list">
          {changes.map((entry, index) => (
            <li key={`name-${index}`} className="me-goal-row">
              <label className="me-field">
                Od godine
                <input type="number" value={entry.fromYear ?? ''} placeholder="bilo kada"
                  onChange={(event) => update(index, { fromYear: event.target.value === '' ? '' : Number(event.target.value) })} />
              </label>
              <label className="me-field">
                Događaj
                <select value={entry.event ?? ''} onChange={(event) => update(index, { event: event.target.value })}>
                  <option value="">—</option>
                  {nameEventOptions().map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="me-field me-goal-wide">
                Novo ime
                <input type="text" maxLength={80} value={entry.name ?? ''} onChange={(event) => update(index, { name: event.target.value })} />
              </label>
              <label className="me-field me-goal-wide">
                Novo ime vojske
                <input type="text" maxLength={80} value={entry.armyName ?? ''} placeholder="ne mijenja se"
                  onChange={(event) => update(index, { armyName: event.target.value })} />
              </label>
              <label className="me-field me-goal-wide">
                Napomena
                <input type="text" maxLength={160} value={entry.note ?? ''} onChange={(event) => update(index, { note: event.target.value })} />
              </label>
              <GameButton size="small" variant="ghost" className="me-goal-remove"
                onClick={() => onScenarioChange(removeNameChange(scenario, target.name, index))}>Ukloni</GameButton>
            </li>
          ))}
        </ul>
      ) : <p className="ui-muted">Ime se ne mijenja tokom partije.</p>}
      <GameButton size="small" onClick={() => onScenarioChange(addNameChange(scenario, target.name, startYear))}>Dodaj promjenu imena</GameButton>
    </article>
  );
}

export default MapEditorScenarioNamesCard;
