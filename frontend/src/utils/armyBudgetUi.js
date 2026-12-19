// Pomocne funkcije prikaza budzeta vojski (REQ-SW-388).
const ARMY_BUDGET_COLORS = ['#e0705c', '#5b9bd5', '#e0a33a', '#9a7fe0', '#3fb6a8', '#d97fb0', '#8fbf5a', '#c9a27c'];
const UNASSIGNED_COLOR = '#6b7a74';

function resolveArmyColor(index) {
  return ARMY_BUDGET_COLORS[index % ARMY_BUDGET_COLORS.length];
}

function sharesDraftFromView(view) {
  return Object.fromEntries((view?.armies ?? []).map((army) => [army.armyId, String(army.percent)]));
}

// Jednaki dijelovi od 100; ostatak ide prvim vojskama.
function equalSharesDraft(view) {
  const armies = view?.armies ?? [];
  if (armies.length === 0) return {};
  const base = Math.floor(100 / armies.length);
  const extra = 100 - base * armies.length;
  return Object.fromEntries(armies.map((army, index) => [army.armyId, String(base + (index < extra ? 1 : 0))]));
}

function parseSharesDraft(draft) {
  return Object.fromEntries(Object.entries(draft).map(([armyId, value]) => [armyId, Math.round(Number(value) || 0)]));
}

function sumSharesDraft(draft) {
  return Object.values(draft).reduce((sum, value) => sum + (Math.round(Number(value) || 0)), 0);
}

function isSharesDraftDirty(draft, view) {
  return (view?.armies ?? []).some((army) => Math.round(Number(draft[army.armyId]) || 0) !== army.percent);
}

// Pokrivenost obaveza: broj poteza i popunjenost mjerila (3+ poteza = puno).
function describeCoverage(turns) {
  if (turns === null || turns === undefined) return { text: 'nema obaveza', tone: 'is-good', fill: 100 };
  if (turns <= 0) return { text: 'ne pokriva ni 1 potez', tone: 'is-bad', fill: 4 };
  const fill = Math.min(100, Math.round((turns / 3) * 100));
  if (turns < 3) return { text: `pokriva ${turns} ${turns === 1 ? 'potez' : 'poteza'}`, tone: 'is-warn', fill };
  return { text: `pokriva ${turns} poteza`, tone: 'is-good', fill };
}

function sumObligations(view) {
  return (view?.armies ?? []).reduce((sum, army) => sum + (army.obligations?.total ?? 0), 0);
}

const OBLIGATION_LABELS = [
  ['salary', 'Plate'],
  ['upkeep', 'Održavanje'],
  ['installments', 'Rate ugovora']
];

export {
  OBLIGATION_LABELS,
  UNASSIGNED_COLOR,
  describeCoverage,
  equalSharesDraft,
  isSharesDraftDirty,
  parseSharesDraft,
  resolveArmyColor,
  sharesDraftFromView,
  sumObligations,
  sumSharesDraft
};
