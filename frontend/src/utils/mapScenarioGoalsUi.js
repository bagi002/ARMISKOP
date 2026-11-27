import { NATIONAL_GOAL_KINDS, MAX_GOALS_PER_STATE } from '../../../shared/government/nationalGoalPolicy.js';
import { emptyScenario } from './mapScenarioDraftUi.js';

// UI helperi za nacionalne ciljeve u Scenario koraku (REQ-SW-687).

function listStateGoals(scenario, stateName) {
  return Array.isArray(scenario?.stateGoals?.[stateName]) ? scenario.stateGoals[stateName] : [];
}

function withStateGoals(scenario, stateName, goals) {
  const base = scenario && typeof scenario === 'object' ? scenario : emptyScenario();
  const stateGoals = { ...(base.stateGoals ?? {}) };
  if (!goals.length) delete stateGoals[stateName];
  else stateGoals[stateName] = goals;
  return { ...base, stateGoals };
}

function emptyGoalParams(kind) {
  if (kind === 'unify_with' || kind === 'alliance_with') return { stateName: '' };
  if (kind === 'independence') return {};
  if (kind === 'control_cities') return { cityNames: [] };
  if (kind === 'form_state') return { formedStateName: '', hostStateName: '', cityNames: [] };
  return {};
}

function addStateGoal(scenario, stateName) {
  const current = listStateGoals(scenario, stateName);
  if (current.length >= MAX_GOALS_PER_STATE) return scenario;
  const used = new Set(current.map((goal) => goal.priority));
  let priority = 1;
  while (used.has(priority) && priority <= MAX_GOALS_PER_STATE) priority += 1;
  return withStateGoals(scenario, stateName, [
    ...current,
    { kind: 'status_quo', priority, params: {} }
  ]);
}

function updateStateGoal(scenario, stateName, index, patch) {
  const list = listStateGoals(scenario, stateName).map((goal, position) => {
    if (position !== index) return goal;
    const next = { ...goal, ...patch };
    if (patch.kind && patch.kind !== goal.kind) next.params = emptyGoalParams(patch.kind);
    return next;
  });
  return withStateGoals(scenario, stateName, list);
}

function removeStateGoal(scenario, stateName, index) {
  return withStateGoals(
    scenario,
    stateName,
    listStateGoals(scenario, stateName).filter((_, position) => position !== index)
  );
}

function goalKindOptions() {
  return NATIONAL_GOAL_KINDS.map((entry) => ({ value: entry.key, label: entry.label }));
}

export {
  addStateGoal,
  goalKindOptions,
  listStateGoals,
  removeStateGoal,
  updateStateGoal,
  withStateGoals
};
