import { NATIONAL_GOAL_KINDS, MAX_GOALS_PER_STATE } from '../../../shared/government/nationalGoalPolicy.js';
import { emptyScenario } from './mapScenarioDraftUi.js';
import { renameInGoalEntry } from './mapScenarioGoalRename.js';

// UI helperi za nacionalne ciljeve u Scenario koraku (REQ-SW-687, REQ-SW-704).
// Zapis drzave je lista ciljeva (stari format) ili { goals, goalSchedule: [{ fromYear, toYear?, note?, goals }] }.
// band = null znaci ciljeve van rasporeda, inace indeks raspona; raspored se nikad ne gubi pri izmjeni.

function readGoalEntry(scenario, stateName) {
  const raw = scenario?.stateGoals?.[stateName];
  if (Array.isArray(raw)) return { goals: raw, goalSchedule: [] };
  if (raw && typeof raw === 'object') {
    return { goals: Array.isArray(raw.goals) ? raw.goals : [], goalSchedule: Array.isArray(raw.goalSchedule) ? raw.goalSchedule : [] };
  }
  return { goals: [], goalSchedule: [] };
}

function writeGoalEntry(scenario, stateName, entry) {
  const base = scenario && typeof scenario === 'object' ? scenario : emptyScenario();
  const stateGoals = { ...(base.stateGoals ?? {}) };
  if (entry.goalSchedule.length) stateGoals[stateName] = { goals: entry.goals, goalSchedule: entry.goalSchedule };
  else if (entry.goals.length) stateGoals[stateName] = entry.goals;
  else delete stateGoals[stateName];
  return { ...base, stateGoals };
}

function listStateGoals(scenario, stateName, band = null) {
  const entry = readGoalEntry(scenario, stateName);
  return band === null ? entry.goals : (entry.goalSchedule[band]?.goals ?? []);
}

function withStateGoals(scenario, stateName, goals, band = null) {
  const entry = readGoalEntry(scenario, stateName);
  if (band === null) return writeGoalEntry(scenario, stateName, { ...entry, goals });
  const goalSchedule = entry.goalSchedule.map((item, index) => (index === band ? { ...item, goals } : item));
  return writeGoalEntry(scenario, stateName, { ...entry, goalSchedule });
}

function emptyGoalParams(kind) {
  if (kind === 'unify_with' || kind === 'alliance_with') return { stateName: '' };
  if (kind === 'control_cities') return { cityNames: [] };
  if (kind === 'form_state') return { formedStateName: '', hostStateName: '', cityNames: [] };
  return {};
}

function addStateGoal(scenario, stateName, band = null) {
  const current = listStateGoals(scenario, stateName, band);
  if (current.length >= MAX_GOALS_PER_STATE) return scenario;
  const used = new Set(current.map((goal) => goal.priority));
  let priority = 1;
  while (used.has(priority) && priority <= MAX_GOALS_PER_STATE) priority += 1;
  return withStateGoals(scenario, stateName, [...current, { kind: 'status_quo', priority, params: {} }], band);
}

function updateStateGoal(scenario, stateName, index, patch, band = null) {
  const list = listStateGoals(scenario, stateName, band).map((goal, position) => {
    if (position !== index) return goal;
    const next = { ...goal, ...patch };
    if (patch.kind && patch.kind !== goal.kind) next.params = emptyGoalParams(patch.kind);
    return next;
  });
  return withStateGoals(scenario, stateName, list, band);
}

function removeStateGoal(scenario, stateName, index, band = null) {
  return withStateGoals(scenario, stateName, listStateGoals(scenario, stateName, band).filter((_, position) => position !== index), band);
}

function listGoalBands(scenario, stateName) {
  return readGoalEntry(scenario, stateName).goalSchedule;
}

// Novi raspon pocinje godinu posle prethodnog (ili startYear) i kopira njegove ciljeve kao polaziste.
function addGoalBand(scenario, stateName, startYear = 1950) {
  const entry = readGoalEntry(scenario, stateName);
  const last = entry.goalSchedule[entry.goalSchedule.length - 1] ?? null;
  const goalSchedule = entry.goalSchedule.map((item, index) => (
    index === entry.goalSchedule.length - 1 && item.toYear == null ? { ...item, toYear: item.fromYear + 9 } : item
  ));
  const previousEnd = goalSchedule[goalSchedule.length - 1]?.toYear ?? null;
  const fromYear = previousEnd !== null ? previousEnd + 1 : Number(startYear) || 1950;
  const goals = (last?.goals ?? entry.goals).map((goal) => ({ ...goal, params: { ...(goal.params ?? {}) } }));
  return writeGoalEntry(scenario, stateName, {
    ...entry,
    goalSchedule: [...goalSchedule, { fromYear, toYear: null, goals: goals.length ? goals : [{ kind: 'status_quo', priority: 1, params: {} }] }]
  });
}

function updateGoalBand(scenario, stateName, band, patch) {
  const entry = readGoalEntry(scenario, stateName);
  const goalSchedule = entry.goalSchedule.map((item, index) => (index === band ? { ...item, ...patch } : item));
  return writeGoalEntry(scenario, stateName, { ...entry, goalSchedule });
}

function removeGoalBand(scenario, stateName, band) {
  const entry = readGoalEntry(scenario, stateName);
  return writeGoalEntry(scenario, stateName, { ...entry, goalSchedule: entry.goalSchedule.filter((_, index) => index !== band) });
}

function describeBandYears(band) {
  return band.toYear == null ? `od ${band.fromYear}.` : `${band.fromYear}–${band.toYear}.`;
}

function goalKindOptions() {
  return NATIONAL_GOAL_KINDS.map((entry) => ({ value: entry.key, label: entry.label }));
}

export {
  addGoalBand,
  addStateGoal,
  describeBandYears,
  goalKindOptions,
  listGoalBands,
  listStateGoals,
  readGoalEntry,
  removeGoalBand,
  removeStateGoal,
  renameInGoalEntry,
  updateGoalBand,
  updateStateGoal,
  withStateGoals
};
