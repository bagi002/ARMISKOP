import { RATIONAL_MAX_LEVEL, RATIONAL_RAISE_LEVEL } from './infrastructureCeilingPolicy.js';

// Premijer racuna ciljeve infrastrukture iz stanja gradova i stila (REQ-SW-1121): nije fiksni prag.
// Cilj raste sa prosjekom samo do racionalne granice (REQ-SW-759): inace svako ulaganje dize i sam cilj bez kraja.
// raise_low = iznad prosjeka (i iznad najslabijeg + catch-up), births = raise_low + dodatak po stilu.
const RAISE_STEP = 5;
const CATCH_UP = 25;
const TARGET_MIN = 30;
const TARGET_MAX = RATIONAL_RAISE_LEVEL;
const BIRTHS_MAX = RATIONAL_MAX_LEVEL;

const STYLE_GAPS = Object.freeze({
  keeper: null,
  balanced: { aboveAvg: 15, birthsExtra: 30 },
  builder: { aboveAvg: 25, birthsExtra: 40 }
});

function moneyLevel(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function roundUpStep(value, step = RAISE_STEP) {
  return Math.ceil(Math.max(0, value) / step) * step;
}

function clampTarget(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// cities: [{ infrastructure, isOccupied? }]; okupirani se ne racunaju.
function summarizeInfrastructureLevels(cities = []) {
  const levels = cities
    .filter((city) => !city.isOccupied)
    .map((city) => moneyLevel(city.infrastructure))
    .filter((level) => level >= 0);
  if (!levels.length) {
    return { count: 0, min: 0, avg: 0, max: 0 };
  }
  const sum = levels.reduce((total, level) => total + level, 0);
  return {
    count: levels.length,
    min: Math.min(...levels),
    avg: sum / levels.length,
    max: Math.max(...levels)
  };
}

// style: stil mandata infrastrukture; levels: summarizeInfrastructureLevels.
// Vraca { raise_low, births } ili null kada stil ne dize infrastrukturu / nema gradova.
function resolveInfrastructureTargets(levels, style = 'balanced') {
  const gaps = STYLE_GAPS[style] ?? STYLE_GAPS.balanced;
  if (!gaps || !levels?.count) return null;
  const fromAvg = levels.avg + gaps.aboveAvg;
  const fromWeak = levels.min + CATCH_UP;
  const raiseLow = clampTarget(roundUpStep(Math.max(fromAvg, fromWeak)), TARGET_MIN, TARGET_MAX);
  const births = clampTarget(raiseLow + gaps.birthsExtra, raiseLow + RAISE_STEP, BIRTHS_MAX);
  return { raise_low: raiseLow, births };
}

function applyInfrastructureTargets(params, targets) {
  if (!targets) return { params, changed: false };
  let changed = false;
  const goals = (params.goals ?? []).map((goal) => {
    if (goal.key === 'raise_low' && goal.enabled && Number(goal.threshold) !== targets.raise_low) {
      changed = true;
      return { ...goal, threshold: targets.raise_low };
    }
    if (goal.key === 'births' && goal.enabled && Number(goal.threshold) !== targets.births) {
      changed = true;
      return { ...goal, threshold: targets.births };
    }
    return goal;
  });
  return { params: changed ? { ...params, goals } : params, changed };
}

export {
  BIRTHS_MAX,
  CATCH_UP,
  STYLE_GAPS,
  TARGET_MAX,
  TARGET_MIN,
  applyInfrastructureTargets,
  resolveInfrastructureTargets,
  summarizeInfrastructureLevels
};
