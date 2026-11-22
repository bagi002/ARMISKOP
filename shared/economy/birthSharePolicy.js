import { INFRASTRUCTURE_COST_PER_RESIDENT, INFRASTRUCTURE_MIN_COST_POPULATION } from './infrastructurePolicy.js';

// Shema rodjenih grada (REQ-SW-642): Map(nationalityId -> procenat), zbir 100.
const BIRTH_SHARE_COST_MULTIPLIER = 2;
const MAX_BIRTH_SHARE_POINTS_PER_ACTION = 100;
const SHARE_EPSILON = 0.0001;
const CITY_STEP = 0.7548776662466927;
const TURN_STEP = 0.6180339887498949;

// Rodjeni po shemi: cijeli dio svakome, a ostatak se bira pomjerajem koji se mijenja po potezu i gradu,
// pa i manjina u malom gradu dugorocno dobija tacno svoj udio (najveci ostatak bi je uvijek preskakao).
function allocateBirths(births, shares, { turnNumber = 0, cityId = 0 } = {}) {
  const count = Math.max(0, Math.floor(Number(births) || 0));
  const entries = [...(shares ?? [])].filter(([, percent]) => percent > 0).sort((left, right) => left[0] - right[0]);
  const total = entries.reduce((sum, [, percent]) => sum + percent, 0);
  const born = new Map();
  if (count === 0 || total <= 0) return born;
  const exact = entries.map(([, percent]) => (count * percent) / total);
  let left = count - exact.reduce((sum, value) => sum + Math.floor(value), 0);
  let threshold = (turnNumber * TURN_STEP + cityId * CITY_STEP) % 1;
  let cursor = 0;
  entries.forEach(([nationality], index) => {
    let amount = Math.floor(exact[index]);
    cursor += exact[index] - amount;
    if (left > 0 && (threshold < cursor || index === entries.length - 1)) {
      const extra = index === entries.length - 1 ? left : 1;
      amount += extra;
      left -= extra;
      threshold += extra;
    }
    if (amount > 0) born.set(nationality, amount);
  });
  return born;
}

function resolveBirthShareDelta(current, points) {
  return Math.max(0, Math.min(Number(points) || 0, 100 - (Number(current) || 0)));
}

// Cijena procentnog poena: 0,2 x max(P, 1000) x (1 + udio / 100), zbir po stvarno dobijenom udjelu.
function resolveBirthShareInvestmentCost(current, population, points) {
  const share = Number(current) || 0;
  const delta = resolveBirthShareDelta(share, points);
  const base = INFRASTRUCTURE_COST_PER_RESIDENT * BIRTH_SHARE_COST_MULTIPLIER
    * Math.max(INFRASTRUCTURE_MIN_COST_POPULATION, Number(population) || 0);
  return base * delta * (1 + (share + delta / 2) / 100);
}

// Udio nacionalnosti raste, ostali se smanjuju srazmjerno.
function raiseBirthShare(shares, nationalityId, points) {
  const current = Number(shares.get(nationalityId) ?? 0);
  const raised = current + resolveBirthShareDelta(current, points);
  if (raised >= 100 - SHARE_EPSILON) return new Map([[nationalityId, 100]]);
  const othersTotal = [...shares].reduce((sum, [id, percent]) => sum + (id === nationalityId ? 0 : percent), 0);
  const next = new Map();
  shares.forEach((percent, id) => {
    if (id === nationalityId || othersTotal <= 0) return;
    const value = (percent * (100 - raised)) / othersTotal;
    if (value > SHARE_EPSILON) next.set(id, value);
  });
  next.set(nationalityId, 100 - [...next.values()].reduce((sum, value) => sum + value, 0));
  return next;
}

export {
  BIRTH_SHARE_COST_MULTIPLIER,
  MAX_BIRTH_SHARE_POINTS_PER_ACTION,
  allocateBirths,
  raiseBirthShare,
  resolveBirthShareDelta,
  resolveBirthShareInvestmentCost
};
