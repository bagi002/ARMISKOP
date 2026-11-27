import { MAX_GOALS_PER_STATE, isNationalGoalKind } from './nationalGoalPolicy.js';

// Raspored nacionalnih ciljeva po godinama (REQ-SW-704).
// goalSchedule: [{ fromYear, toYear?, goals: [{ kind, priority, params }], note? }]
// Aktivni raspon zamjenjuje listu ciljeva drzave; teznja (npr. independence od 1980)
// ne znaci da je cilj odmah ispunjen — samo AI bias dok se uslovi ne steknu.

const MAX_SCHEDULE_ENTRIES = 12;
const YEAR_RANGE = Object.freeze({ min: 1, max: 9999 });

function readYear(value, label) {
  if (value === undefined || value === null || value === '') return { year: null };
  const year = Number(value);
  if (!Number.isInteger(year) || year < YEAR_RANGE.min || year > YEAR_RANGE.max) {
    return { error: `${label} mora biti cijela godina.` };
  }
  return { year };
}

function overlaps(left, right) {
  const leftEnd = left.toYear ?? YEAR_RANGE.max;
  const rightEnd = right.toYear ?? YEAR_RANGE.max;
  return left.fromYear <= rightEnd && right.fromYear <= leftEnd;
}

function normalizeBandGoals(rawGoals, label, normalizeGoalList) {
  if (!Array.isArray(rawGoals)) return { error: `${label}: goals mora biti lista.` };
  return normalizeGoalList(rawGoals, label);
}

// normalizeGoalList(rawList, stateLabel) -> { goals } | { error } — injektuje mapScenarioStateGoals.
function normalizeGoalSchedule(raw, normalizeGoalList) {
  if (raw === undefined || raw === null) return { schedule: [] };
  if (!Array.isArray(raw)) return { error: 'Raspored ciljeva mora biti lista raspona godina.' };
  if (raw.length > MAX_SCHEDULE_ENTRIES) {
    return { error: `Raspored ciljeva ima najvise ${MAX_SCHEDULE_ENTRIES} raspona.` };
  }
  const schedule = [];
  for (const [index, entry] of raw.entries()) {
    const label = `Raspored ciljeva, raspon ${index + 1}`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { error: `${label} je neispravan.` };
    }
    const from = readYear(entry.fromYear, `${label}: fromYear`);
    if (from.error) return from;
    const to = readYear(entry.toYear, `${label}: toYear`);
    if (to.error) return to;
    if (from.year === null) return { error: `${label}: fromYear je obavezan.` };
    if (to.year !== null && to.year < from.year) return { error: `${label}: toYear je prije fromYear.` };
    const goals = normalizeBandGoals(entry.goals, label, normalizeGoalList);
    if (goals.error) return goals;
    if (!goals.goals.length) return { error: `${label}: bar jedan cilj.` };
    const band = { fromYear: from.year, toYear: to.year, goals: goals.goals };
    if (typeof entry.note === 'string' && entry.note.trim()) {
      band.note = entry.note.trim().slice(0, 160);
    }
    schedule.push(band);
  }
  schedule.sort((left, right) => left.fromYear - right.fromYear);
  for (let index = 1; index < schedule.length; index += 1) {
    if (overlaps(schedule[index - 1], schedule[index])) {
      return {
        error: `Raspored ciljeva: rasponi od ${schedule[index - 1].fromYear} i ${schedule[index].fromYear} se preklapaju.`
      };
    }
  }
  return { schedule };
}

function parseStoredGoalSchedule(text) {
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry) => entry && Number.isInteger(entry.fromYear) && Array.isArray(entry.goals));
  } catch {
    return [];
  }
}

function findActiveGoalScheduleEntry(schedule, year) {
  const value = Number(year);
  if (!Number.isFinite(value)) return null;
  return (schedule ?? []).find((entry) => entry.fromYear <= value
    && (entry.toYear === null || entry.toYear === undefined || value <= entry.toYear)) ?? null;
}

// Redoslijed kao u bazi (prioritet), da isti raspon ne izgleda kao promjena.
function goalsSignature(goals = []) {
  const ordered = [...(goals ?? [])].sort((left, right) => left.priority - right.priority || String(left.kind).localeCompare(String(right.kind)));
  return JSON.stringify(ordered.map((goal) => ({
    kind: goal.kind,
    priority: goal.priority,
    params: goal.params ?? {}
  })));
}

// Vraca { goals, changed, entry } — goals iz aktivnog raspona ili null ako nema raspona.
function resolveGoalsAtSchedule(schedule, year, currentGoals = []) {
  const entry = findActiveGoalScheduleEntry(schedule, year);
  if (!entry) return { goals: null, changed: false, entry: null };
  const next = entry.goals;
  const changed = goalsSignature(currentGoals) !== goalsSignature(next);
  return { goals: next, changed, entry };
}

function assertGoalKinds(goals) {
  return (goals ?? []).every((goal) => isNationalGoalKind(goal.kind) && goal.priority >= 1
    && goal.priority <= MAX_GOALS_PER_STATE);
}

export {
  MAX_SCHEDULE_ENTRIES,
  findActiveGoalScheduleEntry,
  goalsSignature,
  normalizeGoalSchedule,
  parseStoredGoalSchedule,
  resolveGoalsAtSchedule,
  assertGoalKinds
};
