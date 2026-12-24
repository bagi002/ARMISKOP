import { resolveFactoryLevelThreshold } from './economyEngine.js';

// Klizač ulaganja (REQ-SW-1453): zajednički račun za fabriku, univerzitet i infrastrukturu.
const MAX_TICKS = 40;
const NEXT_LEVELS = 3;

// Najviše poena koje kasa može platiti u jednoj radnji. Cijena raste sa brojem poena, ali ne mora biti srazmjerna.
function resolveAffordablePoints({ max, budget, costOf }) {
  let low = 0;
  let high = Math.max(0, Math.floor(Number(max) || 0));
  const money = Number(budget) || 0;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (costOf(middle) <= money) low = middle;
    else high = middle - 1;
  }
  return low;
}

// Nivoi do kojih se stiže sa najviše `limit` poena: { level, points }.
function listReachableLevels(xp, level, limit) {
  const reachable = [];
  for (let next = level + 1; ; next += 1) {
    const points = Math.ceil(resolveFactoryLevelThreshold(next) - xp);
    if (points > limit) return reachable;
    reachable.push({ level: next, points });
  }
}

// Oznake na klizaču su svi nivoi (prorijeđeni ako ih je previše), a dugmad vode na nekoliko sljedećih i na najviši.
function buildLevelMarks(xp, level, limit) {
  const levels = listReachableLevels(xp, level, limit);
  const step = Math.ceil(levels.length / MAX_TICKS) || 1;
  const nearest = levels.slice(0, NEXT_LEVELS);
  const last = levels.at(-1);
  return {
    ticks: levels.filter((_, index) => index % step === 0),
    jumps: last && !nearest.includes(last) ? [...nearest, last] : nearest
  };
}

export { MAX_TICKS, buildLevelMarks, listReachableLevels, resolveAffordablePoints };
