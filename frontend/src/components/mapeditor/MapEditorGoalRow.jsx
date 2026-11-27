import { MAX_GOALS_PER_STATE } from '../../../../shared/government/nationalGoalPolicy.js';
import { goalKindOptions } from '../../utils/mapScenarioGoalsUi';
import { GameButton } from '../ui';

const splitNames = (value) => value.split(',').map((part) => part.trim()).filter(Boolean);

function StateSelect({ label, value, stateNames, onChange }) {
  return (
    <label className="me-field">
      {label}
      <select value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <option value="">—</option>
        {stateNames.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </label>
  );
}

// Jedan nacionalni cilj: tip, prioritet i parametri po tipu (REQ-SW-687).
function MapEditorGoalRow({ goal, stateNames, cityHint, onChange, onRemove }) {
  const params = goal.params ?? {};
  const setParams = (patch) => onChange({ params: { ...params, ...patch } });
  return (
    <li className="me-goal-row">
      <label className="me-field">
        Tip
        <select value={goal.kind} onChange={(event) => onChange({ kind: event.target.value })}>
          {goalKindOptions().map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="me-field me-goal-priority">
        Prioritet
        <input type="number" min="1" max={MAX_GOALS_PER_STATE} value={goal.priority}
          onChange={(event) => onChange({ priority: Number(event.target.value) || 1 })} />
      </label>
      {goal.kind === 'unify_with' || goal.kind === 'alliance_with' ? (
        <StateSelect label="Ciljna drzava" value={params.stateName} stateNames={stateNames} onChange={(stateName) => onChange({ params: { stateName } })} />
      ) : null}
      {goal.kind === 'independence' ? (
        <StateSelect label="Iz konfederacije" value={params.confederationName} stateNames={stateNames} onChange={(confederationName) => setParams({ confederationName })} />
      ) : null}
      {goal.kind === 'form_state' ? (
        <>
          <label className="me-field">
            Ime nove drzave
            <input type="text" value={params.formedStateName ?? ''} placeholder="npr. Herceg Bosna" onChange={(event) => setParams({ formedStateName: event.target.value })} />
          </label>
          <StateSelect label="Drzava domacin" value={params.hostStateName} stateNames={stateNames} onChange={(hostStateName) => setParams({ hostStateName })} />
        </>
      ) : null}
      {goal.kind === 'form_state' || goal.kind === 'control_cities' ? (
        <label className="me-field me-goal-wide">
          {goal.kind === 'form_state' ? 'Fokus gradovi (zarez)' : 'Gradovi (zarez)'}
          <input type="text" value={(params.cityNames ?? []).join(', ')} placeholder={cityHint}
            onChange={(event) => setParams({ cityNames: splitNames(event.target.value) })} />
        </label>
      ) : null}
      <GameButton size="small" variant="ghost" className="me-goal-remove" onClick={onRemove}>Ukloni</GameButton>
    </li>
  );
}

export default MapEditorGoalRow;
