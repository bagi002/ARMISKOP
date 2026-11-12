// Prosireni detektori promena drzave izmedju dva izdanja hronike (REQ-SW-274, REQ-SW-279).
const TERRITORY_PERCENT = 5;
const ARMY_POINTS_STEP = 500;
const ARMY_PERCENT = 8;
const UNEMPLOYMENT_LOW_RATIO = 0.5;
const UNEMPLOYMENT_HIGH_RATIO = 2;

function event(turnNumber, type, subject, category, importance, payload) {
  return { key: `${type}:${subject}:${turnNumber}`, type, category, importance, payload };
}

function percentChange(before, after) {
  return before > 0 ? ((after - before) / before) * 100 : null;
}

function detectTerritory(prev, state, ref, turnNumber) {
  const percent = percentChange(Number(prev.territory), Number(state.territory));
  if (percent === null || Math.abs(percent) < TERRITORY_PERCENT) return [];
  return [event(turnNumber, 'territory_change', ref.id, 'politics', 40 + Math.min(20, Math.round(Math.abs(percent) / 2)), {
    state: ref, previous: prev.territory, value: state.territory, percent: Math.round(percent)
  })];
}

function detectBudget(prev, state, ref, turnNumber) {
  if (!Number.isFinite(prev.budget) || !Number.isFinite(state.budget)) return [];
  if (prev.budget >= 0 || state.budget < 0) return [];
  return [event(turnNumber, 'budget_recovered', ref.id, 'economy', 40, { state: ref, previous: prev.budget, value: state.budget })];
}

// Vojska: promena od bar 500 poena ili bar 8%, u oba smera.
function detectArmyChange(prev, state, ref, turnNumber) {
  const before = Number(prev.armyPoints) || 0;
  const delta = (Number(state.armyPoints) || 0) - before;
  const percent = before > 0 ? (delta / before) * 100 : null;
  if (delta === 0 || (Math.abs(delta) < ARMY_POINTS_STEP && (percent === null || Math.abs(percent) < ARMY_PERCENT))) return [];
  const type = delta > 0 ? 'army_growth' : 'army_decline';
  const weight = Math.max(Math.abs(delta) / ARMY_POINTS_STEP, Math.abs(percent ?? 0) / ARMY_PERCENT);
  return [event(turnNumber, type, ref.id, 'war', 35 + Math.min(20, Math.round(weight * 4)), {
    state: ref, previous: before, value: state.armyPoints, delta: Math.round(delta), percent: percent === null ? null : Math.round(percent)
  })];
}

function unemploymentStatus(value, average) {
  if (value === null || value === undefined || !(average > 0)) return null;
  if (value < average * UNEMPLOYMENT_LOW_RATIO) return 'low';
  if (value > average * UNEMPLOYMENT_HIGH_RATIO) return 'high';
  return 'normal';
}

// Nezaposlenost se poredi sa svetskim prosekom: ispod polovine proseka ili iznad dvostrukog proseka.
function detectUnemployment(prev, state, ref, turnNumber, world) {
  const before = unemploymentStatus(prev.unemployment, world.previousAverage);
  const after = unemploymentStatus(state.unemployment, world.average);
  if (!before || !after || before === after || after === 'normal') return [];
  return [event(turnNumber, after === 'low' ? 'unemployment_low' : 'unemployment_high', ref.id, 'economy', 40, {
    state: ref, value: state.unemployment, previous: prev.unemployment, worldAverage: world.average
  })];
}

function detectStateTrends(prev, state, ref, turnNumber, world) {
  return [
    ...detectTerritory(prev, state, ref, turnNumber),
    ...detectBudget(prev, state, ref, turnNumber),
    ...detectArmyChange(prev, state, ref, turnNumber),
    ...detectUnemployment(prev, state, ref, turnNumber, world)
  ];
}

export { detectStateTrends };
