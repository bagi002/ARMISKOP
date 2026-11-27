import { MAX_GOALS_PER_STATE } from '../../../../shared/government/nationalGoalPolicy.js';
import {
  addStateGoal,
  goalKindOptions,
  listStateGoals,
  removeStateGoal,
  updateStateGoal
} from '../../utils/mapScenarioGoalsUi';
import { listScenarioStateNames } from '../../utils/mapScenarioDraftUi';

// Kartica nacionalnih ciljeva po drzavi/clanici u Scenario koraku (REQ-SW-687).
function MapEditorScenarioGoalsCard({ target, draft, scenario, onScenarioChange }) {
  const goals = listStateGoals(scenario, target.name);
  const kinds = goalKindOptions();
  const stateNames = listScenarioStateNames(draft.statesForSubmit).filter((name) => name !== target.name);
  const cityNames = collectCityNames(draft, target.name);

  return (
    <article className="me-scenario-card me-scenario-goals">
      <h3>{target.name} — ciljevi</h3>
      <p className="muted-text">
        Nacionalni AI ciljevi (max {MAX_GOALS_PER_STATE}). Vide se u uredniku i GM-u; igraci ih ne vide.
      </p>
      {!goals.length ? (
        <p className="muted-text">Nema ciljeva.</p>
      ) : (
        <ul className="me-scenario-goal-list">
          {goals.map((goal, index) => (
            <li key={`${goal.kind}-${goal.priority}-${index}`} className="me-scenario-goal-row">
              <label className="me-field">
                Tip
                <select
                  value={goal.kind}
                  onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, { kind: event.target.value }))}
                >
                  {kinds.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label className="me-field">
                Prioritet
                <input
                  type="number"
                  min="1"
                  max={MAX_GOALS_PER_STATE}
                  value={goal.priority}
                  onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                    priority: Number(event.target.value) || 1
                  }))}
                />
              </label>
              {(goal.kind === 'unify_with' || goal.kind === 'alliance_with') ? (
                <label className="me-field">
                  Ciljna drzava
                  <select
                    value={goal.params?.stateName ?? ''}
                    onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                      params: { stateName: event.target.value }
                    }))}
                  >
                    <option value="">—</option>
                    {stateNames.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              {goal.kind === 'form_state' ? (
                <>
                  <label className="me-field">
                    Ime nove drzave
                    <input
                      type="text"
                      value={goal.params?.formedStateName ?? ''}
                      onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                        params: { ...goal.params, formedStateName: event.target.value }
                      }))}
                      placeholder="npr. Herceg Bosna"
                    />
                  </label>
                  <label className="me-field">
                    Host (KF / drzava)
                    <select
                      value={goal.params?.hostStateName ?? ''}
                      onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                        params: { ...goal.params, hostStateName: event.target.value }
                      }))}
                    >
                      <option value="">—</option>
                      {stateNames.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="me-field me-field-wide">
                    Fokus gradovi (zarez)
                    <input
                      type="text"
                      value={(goal.params?.cityNames ?? []).join(', ')}
                      onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                        params: {
                          ...goal.params,
                          cityNames: event.target.value.split(',').map((part) => part.trim()).filter(Boolean)
                        }
                      }))}
                      placeholder="Mostar"
                    />
                  </label>
                </>
              ) : null}
              {goal.kind === 'control_cities' ? (
                <label className="me-field me-field-wide">
                  Gradovi (zarez)
                  <input
                    type="text"
                    value={(goal.params?.cityNames ?? []).join(', ')}
                    onChange={(event) => onScenarioChange(updateStateGoal(scenario, target.name, index, {
                      params: {
                        cityNames: event.target.value.split(',').map((part) => part.trim()).filter(Boolean)
                      }
                    }))}
                    placeholder={cityNames.slice(0, 3).join(', ') || 'Ime grada'}
                  />
                </label>
              ) : null}
              <button type="button" className="ghost-button" onClick={() => onScenarioChange(removeStateGoal(scenario, target.name, index))}>
                Ukloni
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="ghost-button"
        disabled={goals.length >= MAX_GOALS_PER_STATE}
        onClick={() => onScenarioChange(addStateGoal(scenario, target.name))}
      >
        Dodaj cilj
      </button>
    </article>
  );
}

function collectCityNames(draft, stateName) {
  const names = [];
  (draft.states ?? []).forEach((state) => {
    if (state.name === stateName) {
      (state.cities ?? []).forEach((city) => names.push(city.name ?? city));
    }
    (state.memberStates ?? []).forEach((member) => {
      if (member.name === stateName) {
        (member.cities ?? []).forEach((city) => names.push(city.name ?? city));
      }
    });
  });
  return names.filter(Boolean);
}

export default MapEditorScenarioGoalsCard;
